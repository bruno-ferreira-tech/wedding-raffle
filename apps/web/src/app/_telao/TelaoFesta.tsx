'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchChallengeWall,
  fetchState,
  getEventsUrl,
  photoSrc,
  type DrawResult,
  type EventPublicData,
  type StateSnapshot,
  type WallPhoto,
} from '@/lib/api';
import { formatBRL, formatRaffleNumber } from '@/lib/money';
import { parseRealtimeEvent } from '@/lib/sse';
import {
  FOTO_MS,
  MURAL_OCIOSO_MS,
  abrir,
  interromper,
  muralVazio,
  proxima,
  puxarDoMural,
  receber,
  remover,
  terminar,
  type Mural,
} from './mural';
import estilo from './telao.module.css';

/*
 * Telão da festa (guia/telas/telao.md e escolhas.md), lido a 5 a 15 m num projetor 1920x1080.
 * Cenas: aguardando, vendendo, vendas fechadas, sorteio (roleta de dígitos), vencedor, final
 * e sem conexão. Fundo noite liso; ouro só para dinheiro e venda; nada abaixo de ~32 px a 1080p.
 * Tamanhos em vw/vh para escalar com a tela.
 */

type Sorteio = { fase: 'roleta' | 'vencedor'; resultado: DrawResult; travados: number };

const DIGITOS = 4;
const TRAVA_MS = 700;
const VENCEDOR_MS = 60000;

/** QR da festa. Hoje vem de um serviço externo; trocar por geração local exige instalar uma biblioteca. */
function QrFesta({ url, tamanho }: { url: string; tamanho: number }) {
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=${tamanho * 2}x${tamanho * 2}&margin=0&data=${encodeURIComponent(url)}`;
  return (
    <span className={estilo.qr}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="QR Code para entrar na festa pelo celular" width={tamanho} height={tamanho} />
    </span>
  );
}

function Confete() {
  const pecas = Array.from({ length: 70 }, (_, i) => i);
  const cores = ['var(--cg-papel-claro)', 'var(--cg-ouro-claro)', 'var(--cg-ouro)', '#2a3f7a'];
  return (
    <div className={estilo.confete} aria-hidden="true">
      {pecas.map((i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: cores[i % cores.length],
            animationDelay: `${(i % 14) * 0.12}s`,
            ['--giro' as string]: `${(i % 2 ? 1 : -1) * (180 + (i % 5) * 90)}deg`,
            ['--desvio' as string]: `${((i % 7) - 3) * 3}vw`,
          }}
        />
      ))}
    </div>
  );
}

export function TelaoFesta({ event }: { event: EventPublicData }) {
  const slug = event.slug;
  const [estado, setEstado] = useState<StateSnapshot | null>(null);
  const [semConexao, setSemConexao] = useState(false);
  const [ultimaLeitura, setUltimaLeitura] = useState<Date | null>(null);
  const [sorteio, setSorteio] = useState<Sorteio | null>(null);
  const [novo, setNovo] = useState<string | null>(null);
  const [mouse, setMouse] = useState(false);
  const espera = useRef<number>(0);
  const vistos = useRef<Set<string>>(new Set());
  // Fotos dos desafios
  const [mural, setMural] = useState<Mural>(muralVazio);
  const [fotos, setFotos] = useState<Record<number, WallPhoto>>({});
  const muralAberto = useRef(false);

  const lerMural = useCallback(async () => {
    const lista = await fetchChallengeWall(slug);
    setFotos(Object.fromEntries(lista.map((f) => [f.id, f])));
    const ids = lista.map((f) => f.id);
    if (!muralAberto.current) {
      muralAberto.current = true;
      setMural(abrir(ids));
      return;
    }
    // Carrega as novas antes de mostrar, para não aparecerem pela metade
    for (const f of lista) new window.Image().src = photoSrc(f.imageUrl);
    setMural((m) => receber(m, ids));
  }, [slug]);

  useEffect(() => {
    void lerMural().catch(() => undefined);
  }, [lerMural]);

  const ler = useCallback(async () => {
    const est = await fetchState({ slug });
    setEstado(est);
    setUltimaLeitura(new Date());
    setSemConexao(false);
    // A venda mais nova ganha destaque por 3 s
    const chave = est.recentSales[0] ? `${est.recentSales[0].numberId}-${est.recentSales[0].updatedAt}` : null;
    if (chave && vistos.current.size > 0 && !vistos.current.has(chave)) {
      setNovo(chave);
      window.setTimeout(() => setNovo(null), 3000);
    }
    est.recentSales.forEach((v) => vistos.current.add(`${v.numberId}-${v.updatedAt}`));
  }, [slug]);

  // Agrupa vendas que chegam juntas: uma leitura a cada 1,5 s no máximo
  const agendar = useCallback(() => {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => void ler().catch(() => setSemConexao(true)), 1500);
  }, [ler]);

  useEffect(() => {
    void ler().catch(() => setSemConexao(true));
  }, [ler]);

  // Tempo real; se cair, tenta ler de novo a cada 5 s com o último valor na tela
  useEffect(() => {
    const es = new EventSource(getEventsUrl({ slug }));
    es.onopen = () => setSemConexao(false);
    es.onerror = () => setSemConexao(true);
    es.onmessage = (msg) => {
      const dado = parseRealtimeEvent(msg.data);
      if (!dado) return;
      if (dado.type === 'draw.winner') {
        setSorteio({
          fase: 'roleta',
          travados: 0,
          resultado: {
            prizeIndex: dado.prizeIndex,
            prizeLabel: dado.prizeLabel,
            numberId: dado.numberId,
            buyerName: dado.buyerName,
            drawnAt: new Date().toISOString(),
          },
        });
        agendar();
      } else if (dado.type === 'sale.completed' || dado.type === 'order.reserved' || dado.type === 'sales.updated') {
        // Venda nova tem prioridade sobre a foto
        if (dado.type === 'sale.completed') setMural((m) => interromper(m, Date.now()));
        agendar();
      } else if (dado.type === 'challenge.approved') {
        void lerMural().catch(() => undefined);
      } else if (dado.type === 'challenge.removed') {
        setMural((m) => remover(m, dado.photoId));
      }
    };
    return () => es.close();
  }, [agendar, lerMural, slug]);

  useEffect(() => {
    if (!semConexao) return;
    const id = window.setInterval(() => void ler().catch(() => undefined), 5000);
    return () => window.clearInterval(id);
  }, [semConexao, ler]);

  // Roleta: cada coluna trava em sequência; depois, o vencedor fica até avançarem ou 60 s
  useEffect(() => {
    if (!sorteio) return;
    if (sorteio.fase === 'roleta') {
      const id = window.setTimeout(() => {
        setSorteio((s) =>
          !s ? s : s.travados + 1 >= DIGITOS ? { ...s, travados: DIGITOS, fase: 'vencedor' } : { ...s, travados: s.travados + 1 },
        );
      }, sorteio.travados === 0 ? 1600 : TRAVA_MS);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => setSorteio(null), VENCEDOR_MS);
    return () => window.clearTimeout(id);
  }, [sorteio]);

  // Tela sempre acesa durante a festa (quando o navegador permite)
  useEffect(() => {
    let trava: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock
      ?.request('screen')
      .then((t) => (trava = t))
      .catch(() => undefined);
    return () => void trava?.release();
  }, []);

  // Cursor some depois de 3 s parado
  useEffect(() => {
    let id = 0;
    const mexeu = () => {
      setMouse(true);
      window.clearTimeout(id);
      id = window.setTimeout(() => setMouse(false), 3000);
    };
    window.addEventListener('mousemove', mexeu);
    return () => {
      window.removeEventListener('mousemove', mexeu);
      window.clearTimeout(id);
    };
  }, []);

  const origem = typeof window !== 'undefined' ? window.location.origin : '';
  const urlFesta = `${origem}/e/${slug}`;
  const urlCurta = urlFesta.replace(/^https?:\/\//, '');
  const total = event.totalNumbers;
  const vendidos = estado?.counts.pago ?? 0;
  const resta = total ? 1 - vendidos / total : 1;
  const fechadas = estado?.salesStatus === 'closed';
  const resultados = estado?.drawResults ?? [];
  const premios = event.prizes;
  const acabou = fechadas && premios.length > 0 && resultados.length >= premios.length && !sorteio;
  // Fotos só entre as vendas: nunca no sorteio nem na tela final
  const podeMostrarFoto = !!estado && !sorteio && !acabou;
  const fotoAtual = podeMostrarFoto && mural.atual ? fotos[mural.atual.id] : undefined;
  const idsMural = Object.keys(fotos).map(Number);
  const temFila = mural.fila.length > 0;
  const atualId = mural.atual?.id ?? null;

  // Próxima foto da fila
  useEffect(() => {
    if (podeMostrarFoto && atualId === null && temFila) setMural((m) => proxima(m, Date.now()));
  }, [podeMostrarFoto, atualId, temFila]);

  // Cada foto fica 8 s
  useEffect(() => {
    if (atualId === null) return;
    const id = window.setTimeout(() => setMural((m) => terminar(m, Date.now())), FOTO_MS);
    return () => window.clearTimeout(id);
  }, [atualId]);

  // Telão parado: de vez em quando volta uma foto antiga
  useEffect(() => {
    if (!podeMostrarFoto || atualId !== null || temFila || idsMural.length === 0) return;
    const id = window.setTimeout(() => setMural((m) => puxarDoMural(m, idsMural, Date.now())), MURAL_OCIOSO_MS);
    return () => window.clearTimeout(id);
  }, [podeMostrarFoto, atualId, temFila, idsMural.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const cabecalho = (
    <header className={estilo.cabecalho}>
      <span className={estilo.casal}>{event.coupleNames}</span>
      <span className={estilo.aoVivo}>ao vivo</span>
    </header>
  );

  const gravata = (
    <div className={estilo.gravataBloco} aria-hidden="true">
      <div className={estilo.gravata}>
        <div className={estilo.gravataSombra}>
          <Image src="/landing/gravata.webp" alt="" width={453} height={2169} sizes="30vw" priority className={estilo.gravataFoto} />
        </div>
        <div className={estilo.gravataResta} style={{ clipPath: `inset(0 ${((1 - resta) * 86).toFixed(2)}% 0 0)` }}>
          <Image src="/landing/gravata.webp" alt="" width={453} height={2169} sizes="30vw" priority className={estilo.gravataFoto} />
        </div>
      </div>
      <div className={estilo.fita} style={{ ['--vendido' as string]: `${(1 - resta) * 100}%` }} />
    </div>
  );

  let cena: React.ReactNode;

  if (fotoAtual) {
    cena = (
      <section className={estilo.cenaFoto} aria-live="polite" key={fotoAtual.id}>
        <div className={estilo.fotoMoldura}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoSrc(fotoAtual.imageUrl)}
            alt={`Foto de ${fotoAtual.guestName}: ${fotoAtual.challengeText}`}
            className={estilo.fotoImagem}
          />
        </div>
        <div className={estilo.fotoTexto}>
          <p className={estilo.fotoRotulo}>Desafio cumprido</p>
          <p className={estilo.fotoDesafio}>{fotoAtual.challengeText}</p>
          <h1 className={estilo.fotoNome}>{fotoAtual.guestName}</h1>
          <div className={estilo.fotoConvite}>
            <QrFesta url={urlFesta} tamanho={160} />
            <p>
              Mandem a de vocês pelo celular
              <span className={estilo.url}>{urlCurta}</span>
            </p>
          </div>
        </div>
        <span className={estilo.fotoTempo} style={{ animationDuration: `${FOTO_MS}ms` }} aria-hidden="true" />
      </section>
    );
  } else if (sorteio) {
    const digitos = formatRaffleNumber(sorteio.resultado.numberId).padStart(DIGITOS, '0').split('');
    cena =
      sorteio.fase === 'roleta' ? (
        <section className={estilo.cenaCentro} aria-live="polite">
          <p className={estilo.apoio}>
            Sorteando {premios.length > 1 ? `o prêmio ${sorteio.resultado.prizeIndex + 1} de ${premios.length}` : 'o prêmio'}
          </p>
          <h1 className={estilo.premioDaVez}>{sorteio.resultado.prizeLabel}</h1>
          <div className={estilo.roleta} aria-label="Sorteando o pedaço">
            {digitos.map((d, i) => (
              <span key={i} className={estilo.digito} data-travado={i < sorteio.travados ? '' : undefined}>
                <span className={estilo.digitoGira} aria-hidden={i >= sorteio.travados}>
                  {i < sorteio.travados ? d : '0123456789'.split('').map((n) => <span key={n}>{n}</span>)}
                </span>
              </span>
            ))}
          </div>
        </section>
      ) : (
        <section className={estilo.cenaCentro} aria-live="assertive" onClick={() => setSorteio(null)}>
          <Confete />
          <p className={estilo.apoio}>{sorteio.resultado.prizeLabel}</p>
          <h1 className={estilo.vencedor}>{sorteio.resultado.buyerName}</h1>
          <p className={estilo.vencedorPedaco}>pedaço {formatRaffleNumber(sorteio.resultado.numberId)}</p>
          {mouse ? (
            <button type="button" className={estilo.avancar} onClick={() => setSorteio(null)}>
              Avançar
            </button>
          ) : null}
        </section>
      );
  } else if (!estado) {
    cena = (
      <section className={estilo.cenaCentro}>
        <h1 className={estilo.frase}>Abrindo o telão…</h1>
      </section>
    );
  } else if (acabou) {
    cena = (
      <section className={estilo.cenaCentro}>
        <h1 className={estilo.frase}>Obrigado.</h1>
        <p className={estilo.totalFinal}>{formatBRL(estado.arrecadadoCents)}</p>
        <ol className={estilo.podio}>
          {resultados.map((r) => (
            <li key={`${r.prizeIndex}-${r.numberId}`}>
              <span className={estilo.podioPremio}>{r.prizeLabel}</span>
              <span className={estilo.podioNome}>{r.buyerName}</span>
              <span className={estilo.podioPedaco}>pedaço {formatRaffleNumber(r.numberId)}</span>
            </li>
          ))}
        </ol>
      </section>
    );
  } else if (fechadas) {
    cena = (
      <section className={estilo.cenaCentro}>
        <h1 className={estilo.frase}>Vendas encerradas.</h1>
        <p className={estilo.totalFinal}>{formatBRL(estado.arrecadadoCents)}</p>
        <p className={estilo.apoio}>{vendidos.toLocaleString('pt-BR')} pedaços concorrendo ao prêmio.</p>
        {premios.length > 0 ? (
          <ul className={estilo.listaPremios}>
            {premios.map((p, i) => {
              const r = resultados.find((x) => x.prizeIndex === i);
              return (
                <li key={i}>
                  <span>{p.label}</span>
                  {r ? <span className={estilo.ganhou}>{r.buyerName}</span> : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        {gravata}
      </section>
    );
  } else if (vendidos === 0) {
    cena = (
      <section className={estilo.cenaAguardando}>
        <div>
          <h1 className={estilo.frase}>O corte da gravata vai começar.</h1>
          <p className={estilo.apoio}>Apontem a câmera e escolham seus pedaços.</p>
          {premios[0] ? <p className={estilo.premioLinha}>Prêmio: {premios[0].label}</p> : null}
          {gravata}
        </div>
        <div className={estilo.qrBloco}>
          <QrFesta url={urlFesta} tamanho={400} />
          <p className={estilo.url}>{urlCurta}</p>
        </div>
      </section>
    );
  } else {
    cena = (
      <section className={estilo.cenaVendendo}>
        <div className={estilo.colunaTotal}>
          <p className={estilo.rotulo}>Arrecadado na festa</p>
          <p className={estilo.total}>{formatBRL(estado.arrecadadoCents)}</p>
          <p className={estilo.contagem}>
            {vendidos.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')} pedaços
          </p>
          {gravata}
          {estado.counts.reservado > 0 ? <p className={estilo.aCaminho}>{estado.counts.reservado} PIX a caminho</p> : null}
        </div>
        <div className={estilo.colunaLado}>
          <div className={estilo.qrLinha}>
            <QrFesta url={urlFesta} tamanho={220} />
            <div>
              <p className={estilo.entrem}>Entrem pelo celular</p>
              <p className={estilo.url}>{urlCurta}</p>
            </div>
          </div>
          <ul className={estilo.feed} aria-label="Últimos PIX">
            {estado.recentSales.slice(0, 5).map((v) => {
              const chave = `${v.numberId}-${v.updatedAt}`;
              return (
                <li key={chave} data-novo={chave === novo ? '' : undefined}>
                  <span className={estilo.feedNome}>{v.buyerName}</span>
                  <span className={estilo.feedPedaco}>pedaço {formatRaffleNumber(v.numberId)}</span>
                </li>
              );
            })}
          </ul>
        </div>
        {premios[0] ? <p className={estilo.faixaPremio}>Prêmio do sorteio: {premios[0].label}</p> : null}
      </section>
    );
  }

  return (
    <div className={estilo.telao} data-mouse={mouse ? '' : undefined}>
      {semConexao ? (
        <p className={estilo.semConexao}>
          Sem conexão, tentando de novo.
          {ultimaLeitura
            ? ` Dados de ${ultimaLeitura.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`
            : ''}
        </p>
      ) : null}
      {sorteio ? null : cabecalho}
      {cena}
    </div>
  );
}
