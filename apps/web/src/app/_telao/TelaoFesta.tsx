'use client';

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  fetchChallengeWall,
  fetchState,
  getEventsUrl,
  photoSrc,
  type DrawResult,
  type EventPublicData,
  type RecentSale,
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
 * Telão da festa, versão tipográfica (guia/telas/telao-tipografico.md e telao-referencias.md).
 * Palco de 1920x1080 escalado inteiro para a tela. O fundo é a seda da gravata com as listras
 * douradas; cada PIX vira uma faixa de papel de convite que cruza a tela com o nome e, ao sair,
 * é cortada na diagonal.
 */

type Sorteio = { fase: 'roleta' | 'vencedor'; resultado: DrawResult; travados: number };

/** Um pedido pago: os pedaços dele mudam de estado no mesmo instante. */
type Corte = { chave: string; nome: string; pedacos: number };

const PALCO_L = 1920;
const PALCO_A = 1080;
const DIGITOS = 4;
const TRAVA_MS = 700;
const VENCEDOR_MS = 60000;
const MOMENTO_MS = 6500;
const CORTE_MS = 5600;

/** Agrupa as vendas recentes em cortes (um por pedido), do mais novo para o mais antigo. */
function agruparCortes(vendas: RecentSale[]): Corte[] {
  const cortes: Corte[] = [];
  for (const v of vendas) {
    const chave = `${v.updatedAt.slice(0, 19)}|${v.buyerName}`;
    const ultimo = cortes[cortes.length - 1];
    if (ultimo && ultimo.chave === chave) ultimo.pedacos += 1;
    else cortes.push({ chave, nome: v.buyerName, pedacos: 1 });
  }
  return cortes;
}

/** Tamanho do nome em px para caber na faixa, em no máximo duas linhas. */
function tamanhoNome(nome: string, maximo: number): number {
  const n = nome.length;
  if (n <= 14) return maximo;
  if (n <= 20) return Math.round(maximo * 0.85);
  if (n <= 28) return Math.round(maximo * 0.66);
  return Math.round(maximo * 0.52);
}

/** Nome curto para a lista: "Rafael Monteiro" vira "Rafael M."; nomes curtos ficam inteiros. */
function nomeCurto(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  if (nome.length <= 12 || partes.length < 2) return nome;
  return `${partes[0]} ${partes[partes.length - 1][0].toUpperCase()}.`;
}

function movimentoReduzido(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** "Bruno & Carol" com o "&" em itálico dourado, como em convite. */
function Casal({ nomes }: { nomes: string }) {
  const partes = nomes.split(/\s+(?:&|e)\s+/);
  if (partes.length !== 2) return <>{nomes}</>;
  return (
    <>
      {partes[0]} <span className={estilo.e}>&amp;</span> {partes[1]}
    </>
  );
}

/** Filetes dourados com um losango no meio. */
function Ornamento({ claro = false }: { claro?: boolean }) {
  return <span className={estilo.ornamento} data-claro={claro ? '' : undefined} aria-hidden="true" />;
}

/** QR da festa. Hoje vem de um serviço externo; trocar por geração local exige instalar uma biblioteca. */
function QrFesta({ url, tamanho }: { url: string; tamanho: number }) {
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=${tamanho * 2}x${tamanho * 2}&margin=0&color=0b1730&data=${encodeURIComponent(url)}`;
  return (
    <span className={estilo.qr}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="QR Code para entrar na festa pelo celular" width={tamanho} height={tamanho} />
    </span>
  );
}

/** Total em reais que conta até o valor novo, escrevendo direto no texto (sem re-render). */
function Total({ cents, className }: { cents: number; className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const atual = useRef(cents);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const de = atual.current;
    atual.current = cents;
    if (de === cents || movimentoReduzido()) {
      el.textContent = formatBRL(cents);
      return;
    }
    const inicio = performance.now();
    let id = 0;
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / 1400);
      const suave = 1 - Math.pow(1 - t, 3);
      el.textContent = formatBRL(Math.round(de + (cents - de) * suave));
      if (t < 1) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [cents]);
  return (
    <span ref={ref} className={className}>
      {formatBRL(cents)}
    </span>
  );
}

/**
 * A faixa de papel de convite que cruza a tela. É desenhada duas vezes, cada metade recortada
 * na diagonal; quando `cortada`, as metades se afastam como se a tesoura tivesse passado.
 */
function Faixa({ rotulo, nome, apoio, cortada }: { rotulo: string; nome: string; apoio: React.ReactNode; cortada: boolean }) {
  const miolo = (
    <div className={estilo.faixaMiolo}>
      <Ornamento claro />
      <p className={estilo.faixaRotulo}>{rotulo}</p>
      <p className={estilo.faixaNome} style={{ fontSize: tamanhoNome(nome, 200) }}>
        {nome}
      </p>
      <p className={estilo.faixaApoio}>{apoio}</p>
      <Ornamento claro />
    </div>
  );
  return (
    <div className={estilo.faixa} data-cortada={cortada ? '' : undefined} role="status" aria-live="assertive">
      <div className={estilo.faixaMetade} data-lado="a">
        {miolo}
      </div>
      <div className={estilo.faixaMetade} data-lado="b" aria-hidden="true">
        {miolo}
      </div>
      <span className={estilo.faixaRisco} aria-hidden="true" />
    </div>
  );
}

export function TelaoFesta({ event }: { event: EventPublicData }) {
  const slug = event.slug;
  const [estado, setEstado] = useState<StateSnapshot | null>(null);
  const [semConexao, setSemConexao] = useState(false);
  const [ultimaLeitura, setUltimaLeitura] = useState<Date | null>(null);
  const [sorteio, setSorteio] = useState<Sorteio | null>(null);
  const [momento, setMomento] = useState<(Corte & { cortada: boolean }) | null>(null);
  const [mouse, setMouse] = useState(false);
  const [escala, setEscala] = useState(1);
  const espera = useRef<number>(0);
  const tempos = useRef<number[]>([]);
  const vistos = useRef<Set<string> | null>(null);
  // Fotos dos desafios
  const [mural, setMural] = useState<Mural>(muralVazio);
  const [fotos, setFotos] = useState<Record<number, WallPhoto>>({});
  const muralAberto = useRef(false);

  // O palco de 1920x1080 cabe inteiro na janela
  useLayoutEffect(() => {
    const medir = () => setEscala(Math.min(window.innerWidth / PALCO_L, window.innerHeight / PALCO_A));
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);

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
    // O corte mais novo vira o momento da tela; a primeira leitura só marca o que já existia
    const grupos = agruparCortes(est.recentSales);
    const novo = grupos[0];
    if (vistos.current && novo && !vistos.current.has(novo.chave)) {
      tempos.current.forEach((t) => window.clearTimeout(t));
      setMomento({ ...novo, cortada: false });
      tempos.current = [
        window.setTimeout(() => setMomento((m) => (m ? { ...m, cortada: true } : m)), CORTE_MS),
        window.setTimeout(() => setMomento(null), MOMENTO_MS),
      ];
    }
    vistos.current ??= new Set();
    for (const g of grupos) vistos.current.add(g.chave);
  }, [slug]);

  // Agrupa vendas que chegam juntas: uma leitura a cada 1,5 s no máximo
  const agendar = useCallback(() => {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => void ler().catch(() => setSemConexao(true)), 1500);
  }, [ler]);

  useEffect(() => {
    void ler().catch(() => setSemConexao(true));
  }, [ler]);

  useEffect(() => () => tempos.current.forEach((t) => window.clearTimeout(t)), []);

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
  const fechadas = estado?.salesStatus === 'closed';
  const resultados = estado?.drawResults ?? [];
  const premios = event.prizes;
  const acabou = fechadas && premios.length > 0 && resultados.length >= premios.length && !sorteio;
  const ultimosCortes = estado ? agruparCortes(estado.recentSales).slice(0, 3) : [];
  // Fotos só entre as vendas: nunca no sorteio, no momento do corte nem na tela final
  const podeMostrarFoto = !!estado && !sorteio && !acabou && !momento;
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

  const pedacosTexto = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pedaço' : 'pedaços'}`;

  // ---------- A cena de fundo (o que fica quando nada acontece) ----------
  let cena: React.ReactNode;
  let faixa: React.ReactNode = null;

  if (fotoAtual) {
    cena = (
      <section className={estilo.cenaFoto} key={fotoAtual.id} aria-live="polite">
        <div className={estilo.fotoMoldura}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoSrc(fotoAtual.imageUrl)}
            alt={`Foto de ${fotoAtual.guestName}: ${fotoAtual.challengeText}`}
            className={estilo.fotoImagem}
          />
        </div>
        <div className={estilo.fotoLegenda}>
          <p className={estilo.rotulo}>desafio cumprido · {fotoAtual.challengeText}</p>
          <p className={estilo.fotoNome}>{fotoAtual.guestName}</p>
        </div>
        <span className={estilo.fotoTempo} style={{ animationDuration: `${FOTO_MS}ms` }} aria-hidden="true" />
      </section>
    );
  } else if (sorteio?.fase === 'roleta') {
    const digitos = formatRaffleNumber(sorteio.resultado.numberId).padStart(DIGITOS, '0').split('');
    cena = (
      <section className={estilo.centro} aria-live="polite">
        <p className={estilo.rotulo}>
          {/* prizeIndex da API começa em 1 */}
          sorteando {premios.length > 1 ? `o prêmio ${sorteio.resultado.prizeIndex} de ${premios.length}` : 'o prêmio'}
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
    );
  } else if (!estado) {
    cena = (
      <section className={estilo.centro}>
        <h1 className={estilo.casalGrande}>
          <Casal nomes={event.coupleNames} />
        </h1>
        <Ornamento />
        <p className={estilo.frase}>abrindo o telão…</p>
      </section>
    );
  } else if (acabou) {
    cena = (
      <section className={estilo.centro}>
        <h1 className={estilo.obrigado}>Obrigado.</h1>
        <p className={estilo.rotulo}>arrecadado no corte da gravata de {event.coupleNames}</p>
        <Total cents={estado.arrecadadoCents} className={estilo.totalMedio} />
        <Ornamento />
        <ol className={estilo.linhaNomes}>
          {resultados.map((r, i) => (
            <Fragment key={`${r.prizeIndex}-${r.numberId}`}>
              {i > 0 ? <li className={estilo.losango} aria-hidden="true" /> : null}
              <li>
                <span className={estilo.linhaNome}>{r.buyerName}</span>
                <span className={estilo.linhaApoio}>{r.prizeLabel}</span>
              </li>
            </Fragment>
          ))}
        </ol>
      </section>
    );
  } else if (fechadas) {
    cena = (
      <section className={estilo.centro}>
        <p className={estilo.rotulo}>vendas encerradas · o sorteio vai começar</p>
        <Total cents={estado.arrecadadoCents} className={estilo.total} />
        <Ornamento />
        <p className={estilo.contagem}>{pedacosTexto(vendidos)} concorrendo</p>
        {premios.length > 0 ? (
          <ul className={estilo.linhaNomes} data-espaco="">
            {premios.map((p, i) => {
              const r = resultados.find((x) => x.prizeIndex === i + 1);
              return (
                <Fragment key={i}>
                  {i > 0 ? <li className={estilo.losango} aria-hidden="true" /> : null}
                  <li>
                    <span className={estilo.linhaNome}>{p.label}</span>
                    {r ? <span className={estilo.linhaApoio}>{r.buyerName}</span> : null}
                  </li>
                </Fragment>
              );
            })}
          </ul>
        ) : null}
      </section>
    );
  } else if (vendidos === 0) {
    cena = (
      <section className={estilo.centro}>
        <h1 className={estilo.casalGrande}>
          <Casal nomes={event.coupleNames} />
        </h1>
        <Ornamento />
        <p className={estilo.frase}>O corte da gravata vai começar.</p>
        <div className={estilo.qrCentral}>
          <QrFesta url={urlFesta} tamanho={260} />
          <p className={estilo.qrTexto}>
            Apontem a câmera
            <span className={estilo.url}>{urlCurta}</span>
          </p>
        </div>
      </section>
    );
  } else {
    cena = (
      <section className={estilo.repouso}>
        <div className={estilo.centroRepouso}>
          <p className={estilo.rotulo}>arrecadado no corte da gravata</p>
          <Total cents={estado.arrecadadoCents} className={estilo.total} />
          <Ornamento />
          <p className={estilo.contagem}>
            {vendidos.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')} pedaços cortados
            {estado.counts.reservado > 0 ? <span className={estilo.aCaminho}> · {estado.counts.reservado} PIX a caminho</span> : null}
          </p>
        </div>
        <footer className={estilo.rodape}>
          <div>
            <p className={estilo.rotuloPequeno}>últimos cortes</p>
            <ul className={estilo.linhaNomes} data-esquerda="">
              {ultimosCortes.map((c, i) => (
                <Fragment key={c.chave}>
                  {i > 0 ? <li className={estilo.losango} aria-hidden="true" /> : null}
                  <li>
                    <span className={estilo.linhaNome}>{nomeCurto(c.nome)}</span>
                    <span className={estilo.linhaApoio}>{pedacosTexto(c.pedacos)}</span>
                  </li>
                </Fragment>
              ))}
            </ul>
          </div>
          <div className={estilo.qrCanto}>
            <p className={estilo.qrTexto}>
              Cortem também
              <span className={estilo.url}>{urlCurta}</span>
            </p>
            <QrFesta url={urlFesta} tamanho={168} />
          </div>
        </footer>
      </section>
    );
  }

  if (sorteio?.fase === 'vencedor') {
    cena = null;
    faixa = (
      <div onClick={() => setSorteio(null)}>
        <Faixa
          rotulo={`ganhou ${sorteio.resultado.prizeLabel}`}
          nome={sorteio.resultado.buyerName}
          apoio={<>pedaço <b>{formatRaffleNumber(sorteio.resultado.numberId)}</b></>}
          cortada={false}
        />
        {mouse ? (
          <button type="button" className={estilo.avancar} onClick={() => setSorteio(null)}>
            Avançar
          </button>
        ) : null}
      </div>
    );
  } else if (momento && !sorteio) {
    faixa = (
      <Faixa
        key={momento.chave}
        rotulo="acabou de cortar a gravata"
        nome={momento.nome}
        apoio={
          <>
            {pedacosTexto(momento.pedacos)} · <b>{formatBRL(momento.pedacos * event.ticketPriceCents)}</b>
          </>
        }
        cortada={momento.cortada}
      />
    );
  }

  const destaque = !!faixa;
  const mostrarCabecalho = !fotoAtual && !sorteio && !!estado && vendidos > 0 && !acabou;

  return (
    <div className={estilo.telao} data-mouse={mouse ? '' : undefined}>
      <div className={estilo.palco} style={{ ['--escala' as string]: escala }} data-destaque={destaque ? '' : undefined}>
        <div className={estilo.seda} aria-hidden="true" />
        <div className={estilo.listras} aria-hidden="true" />
        <div className={estilo.grao} aria-hidden="true" />
        {mostrarCabecalho ? (
          <header className={estilo.cabecalho}>
            <span className={estilo.casalPequeno}>
              <Casal nomes={event.coupleNames} />
            </span>
            <span className={estilo.aoVivo}>ao vivo</span>
          </header>
        ) : null}
        <div className={estilo.cena}>{cena}</div>
        {faixa}
        {semConexao ? (
          <p className={estilo.semConexao}>
            Sem conexão, tentando de novo.
            {ultimaLeitura
              ? ` Dados de ${ultimaLeitura.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`
              : ''}
          </p>
        ) : null}
      </div>
    </div>
  );
}
