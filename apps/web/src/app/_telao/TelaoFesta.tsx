'use client';

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  fetchChallengeWall,
  fetchState,
  getEventsUrl,
  photoSrc,
  type DrawResult,
  type EventPublicData,
  type MaiorCorte,
  type RecentSale,
  type StateSnapshot,
  type WallPhoto,
} from '@/lib/api';
import { formatBRL, formatRaffleNumber } from '@/lib/money';
import { realezaDoPix } from '@/lib/realeza';
import { parseRealtimeEvent } from '@/lib/sse';
import {
  FOTO_MS,
  MURAL_OCIOSO_MS,
  abrir,
  muralVazio,
  proxima,
  puxarDoMural,
  receber,
  remover,
  terminar,
  type Mural,
} from './mural';
import { prepararSom, tocarFanfarra } from './fanfarra';
import { cortesNovos, duracaoAviso, enfileirar } from './fila';
import { CORTINA_FECHA_MS, ChuvaDePedacos, Cortina, Holofotes, PARADAS_MS, Rolo, SUSPENSE_MS } from './Sorteio';
import estilo from './telao.module.css';

/*
 * Telão da festa, versão tipográfica (guia/telas/telao-tipografico.md e telao-referencias.md).
 * Palco de 1920x1080 escalado inteiro para a tela. O fundo é a seda da gravata com as listras
 * douradas; cada PIX vira uma faixa de papel de convite que cruza a tela com o nome e, ao sair,
 * é cortada na diagonal.
 */

/** roleta: as casas giram e travam; cortina: fecha sobre a roleta; vencedor: abre no nome. */
type Sorteio = { fase: 'roleta' | 'cortina' | 'vencedor'; resultado: DrawResult; travados: number; inicio: number };

/** Quando um corte passa o maior da noite: o valor e de quem ele tomou o lugar. */
type Lideranca = { totalCents: number; passou: string | null };

/** Um pedido pago: os pedaços dele mudam de estado no mesmo instante. */
/** Um pedido pago. valorCents é o que foi pago de fato (com bônus, 1 pedaço sai de graça). */
type Corte = {
  chave: string;
  nome: string;
  pedacos: number;
  valorCents: number | null;
  /** Quantos pedaços saíram de graça por bônus de desafio. */
  bonus: number;
  /** Presente quando este corte tomou o posto de Rei do PIX. */
  lider?: Lideranca;
};

/** O corte que está na tela: grande (faixa que cruza o palco) ou compacto (aviso por cima da foto). */
type Momento = Corte & { cortada: boolean; modo: 'grande' | 'compacto'; duracao: number };

/** De quanto em quanto tempo o rodapé alterna entre os últimos cortes e os prêmios. */
const REVEZA_MS = 15000;

const PALCO_L = 1920;
const PALCO_A = 1080;
const DIGITOS = 4;
const VENCEDOR_MS = 60000;

/** Agrupa as vendas recentes em cortes (um por pedido), do mais novo para o mais antigo. */
function agruparCortes(vendas: RecentSale[]): Corte[] {
  const cortes: Corte[] = [];
  for (const v of vendas) {
    // Com o pedido na venda, junta por ele; sem (API antiga), pelo instante e o nome
    const chave = v.orderId ? `pedido-${v.orderId}` : `${v.updatedAt.slice(0, 19)}|${v.buyerName}`;
    const ultimo = cortes[cortes.length - 1];
    if (ultimo && ultimo.chave === chave) ultimo.pedacos += 1;
    else cortes.push({ chave, nome: v.buyerName, pedacos: 1, valorCents: v.paidCents ?? null, bonus: v.bonusCount ?? (v.bonus ? 1 : 0) });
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

/** Coroa dourada que fica pendurada, de lado, no canto do destaque do Rei do PIX. */
function Coroa({ className = estilo.coroa }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 50" aria-hidden="true">
      <g fill="none" stroke="#d9b56a" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M7 37 L10 14 L21.5 27 L32 9 L42.5 27 L54 14 L57 37 Z" fill="rgb(231 205 140 / 0.16)" />
        <path d="M7 37 H57 V44 H7 Z" fill="rgb(231 205 140 / 0.1)" />
        <path d="M18 40.5 H22 M30 40.5 H34 M42 40.5 H46" strokeWidth="2" />
      </g>
      <g fill="#e7cd8c">
        <circle cx="10" cy="12" r="2.6" />
        <circle cx="32" cy="7" r="2.8" />
        <circle cx="54" cy="12" r="2.6" />
      </g>
    </svg>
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
      if (t < 1) {
        id = requestAnimationFrame(passo);
        return;
      }
      // Só quando o valor sobe: o brilho é a venda chegando ao total
      if (cents > de) {
        el.animate(
          [{ backgroundPosition: '160% 0, 0 0' }, { backgroundPosition: '-60% 0, 0 0' }],
          { duration: 1700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
        el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.012)' }, { transform: 'scale(1)' }], {
          duration: 900,
          easing: 'ease-in-out',
        });
      }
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
function Faixa({
  rotulo,
  nome,
  apoio,
  cortada,
  rei = false,
}: {
  rotulo: string;
  nome: string;
  apoio: React.ReactNode;
  cortada: boolean;
  rei?: boolean;
}) {
  const miolo = (
    <div className={estilo.faixaMiolo}>
      {rei ? <Coroa className={estilo.coroaRei} /> : <Ornamento claro />}
      <p className={estilo.faixaRotulo}>{rotulo}</p>
      <p className={estilo.faixaNome} style={{ fontSize: tamanhoNome(nome, rei ? 168 : 200) }}>
        {nome}
      </p>
      <p className={estilo.faixaApoio}>{apoio}</p>
      <Ornamento claro />
    </div>
  );
  return (
    <div className={estilo.faixa} data-cortada={cortada ? '' : undefined} data-rei={rei ? '' : undefined} role="status" aria-live="assertive">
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
  const [momento, setMomento] = useState<Momento | null>(null);
  // Total e Rei do PIX mostrados no repouso; seguram o valor antigo enquanto a faixa está na tela
  const [repouso, setRepouso] = useState<{ cents: number; rei: MaiorCorte | null } | null>(null);
  // Cortes esperando a vez: vários PIX ao mesmo tempo aparecem um depois do outro
  const [fila, setFila] = useState<Corte[]>([]);
  const fotoNaTela = useRef(false);
  const fanfarraTocada = useRef<string | null>(null);
  // Quem tem o maior corte agora; undefined antes da primeira leitura
  const lider = useRef<MaiorCorte | null | undefined>(undefined);
  const [mouse, setMouse] = useState(false);
  const [escala, setEscala] = useState(1);
  const espera = useRef<number>(0);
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
    // Todo corte novo entra na fila, do mais antigo para o mais novo; a primeira leitura só marca o que já existia
    const grupos = agruparCortes(est.recentSales);
    // Troca de liderança: o corte que chegou agora passou o maior da noite
    const maior = est.maiorCorte ?? null;
    const anterior = lider.current;
    const tomouaFrente = anterior !== undefined && maior !== null && maior.orderId !== anterior?.orderId;
    lider.current = maior;
    if (vistos.current) {
      const novos = cortesNovos(grupos, vistos.current);
      if (novos.length > 0) {
        // O corte do novo líder; sem como identificar, é o mais recente
        const doLider = tomouaFrente
          ? (novos.find((c) => maior.orderId !== undefined && c.chave === `pedido-${maior.orderId}`) ?? novos[novos.length - 1])
          : null;
        const itens = novos.map((c) =>
          c === doLider
            ? {
                ...c,
                lider: {
                  totalCents: maior!.totalCents,
                  // Passar a si mesmo não vira manchete
                  passou: anterior && anterior.buyerName !== maior!.buyerName ? anterior.buyerName : null,
                },
              }
            : c,
        );
        setFila((f) => enfileirar(f, itens));
      }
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

  // Libera o som da fanfarra no primeiro toque ou tecla (regra dos navegadores)
  useEffect(() => prepararSom(), []);

  // Sorteio no ar: o aviso em andamento volta para o começo da fila e nada novo aparece até o fim
  useEffect(() => {
    if (!sorteio || !momento) return;
    // Os campos de exibição (cortada, modo, duracao) são refeitos quando o corte voltar à tela
    setFila((f) => [momento, ...f]);
    setMomento(null);
  }, [sorteio, momento]);

  // Próximo da fila, só fora do sorteio e quando a tela está livre
  useEffect(() => {
    if (sorteio || momento || fila.length === 0) return;
    const [proximo, ...resto] = fila;
    const compacto = !proximo.lider && fotoNaTela.current;
    setFila(resto);
    setMomento({
      ...proximo,
      cortada: false,
      modo: compacto ? 'compacto' : 'grande',
      duracao: duracaoAviso({ chave: proximo.chave, rei: !!proximo.lider }, resto.length, compacto),
    });
  }, [sorteio, momento, fila]);

  // O aviso sai (corte ou recuo) pouco antes de acabar; o Rei do PIX ganha a fanfarra
  const chaveMomento = momento?.chave;
  useEffect(() => {
    if (!momento) return;
    const { duracao, modo, lider: rei } = momento;
    if (rei && fanfarraTocada.current !== momento.chave) {
      fanfarraTocada.current = momento.chave;
      tocarFanfarra();
    }
    const saida = modo === 'compacto' ? 600 : 900;
    const ids = [
      window.setTimeout(() => setMomento((m) => (m ? { ...m, cortada: true } : m)), duracao - saida),
      window.setTimeout(() => setMomento(null), duracao),
    ];
    return () => ids.forEach((id) => window.clearTimeout(id));
    // Só reinicia quando troca o corte, não a cada mudança de `cortada`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveMomento]);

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
          inicio: Date.now(),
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
        // O aviso do corte aparece junto da foto, sem tirá-la da tela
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

  // Sorteio (Sorteio.tsx): cada casa trava no seu tempo, suspense, a cortina fecha e abre no nome;
  // o vencedor fica até avançarem ou 60 s. Os tempos só dependem da fase, não de cada trava.
  const faseSorteio = sorteio?.fase;
  const resultadoSorteio = sorteio?.resultado;
  useEffect(() => {
    if (!faseSorteio) return;
    const ids: number[] = [];
    if (faseSorteio === 'roleta') {
      PARADAS_MS.forEach((ms, i) =>
        ids.push(window.setTimeout(() => setSorteio((s) => (s && s.fase === 'roleta' ? { ...s, travados: i + 1 } : s)), ms)),
      );
      ids.push(
        window.setTimeout(
          () => setSorteio((s) => (s ? { ...s, fase: 'cortina' } : s)),
          PARADAS_MS[PARADAS_MS.length - 1] + SUSPENSE_MS,
        ),
      );
    } else if (faseSorteio === 'cortina') {
      ids.push(window.setTimeout(() => setSorteio((s) => (s ? { ...s, fase: 'vencedor' } : s)), CORTINA_FECHA_MS));
    } else {
      ids.push(window.setTimeout(() => setSorteio(null), VENCEDOR_MS));
    }
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [faseSorteio, resultadoSorteio]);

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

  useEffect(() => {
    if (estado && !momento) setRepouso({ cents: estado.arrecadadoCents, rei: estado.maiorCorte ?? null });
  }, [estado, momento]);

  // Rodapé: alterna cortes e prêmios. Cada venda nova volta para os cortes e reinicia a contagem.
  const [rodape, setRodape] = useState<'cortes' | 'premios'>('cortes');
  const temPremios = event.prizes.length > 0;
  const chaveVenda = momento?.chave;
  useEffect(() => {
    setRodape('cortes');
    if (!temPremios) return;
    const id = window.setInterval(() => setRodape((v) => (v === 'cortes' ? 'premios' : 'cortes')), REVEZA_MS);
    return () => window.clearInterval(id);
  }, [temPremios, chaveVenda]);

  const origem = typeof window !== 'undefined' ? window.location.origin : '';
  const urlFesta = `${origem}/e/${slug}`;
  const urlCurta = urlFesta.replace(/^https?:\/\//, '');
  const vendidos = estado?.counts.pago ?? 0;
  const fechadas = estado?.salesStatus === 'closed';
  const resultados = estado?.drawResults ?? [];
  const premios = event.prizes;
  const acabou = fechadas && premios.length > 0 && resultados.length >= premios.length && !sorteio;
  const ultimosCortes = estado ? agruparCortes(estado.recentSales).slice(0, 5) : [];
  // Fotos só entre as vendas: nunca no sorteio, na faixa grande do corte nem na tela final.
  // O aviso compacto de quem cortou convive com a foto.
  const podeMostrarFoto = !!estado && !sorteio && !acabou && momento?.modo !== 'grande';
  const fotoAtual = podeMostrarFoto && mural.atual ? fotos[mural.atual.id] : undefined;
  useEffect(() => {
    fotoNaTela.current = !!fotoAtual;
  }, [fotoAtual]);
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
  let avisoCompacto: React.ReactNode = null;

  if (fotoAtual) {
    cena = (
      <section className={estilo.cenaFoto} key={fotoAtual.id} aria-live="polite" data-aviso={momento?.modo === 'compacto' ? '' : undefined}>
        <div className={estilo.fotoMoldura}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoSrc(fotoAtual.imageUrl)}
            alt={`Foto de ${fotoAtual.guestName}: ${fotoAtual.challengeText}`}
            className={estilo.fotoImagem}
          />
        </div>
        <div className={estilo.fotoLegenda}>
          <p className={estilo.rotulo}>Desafio cumprido · {fotoAtual.challengeText}</p>
          <p className={estilo.fotoNome}>{fotoAtual.guestName}</p>
        </div>
        <span className={estilo.fotoTempo} style={{ animationDuration: `${FOTO_MS}ms` }} aria-hidden="true" />
      </section>
    );
  } else if (sorteio && sorteio.fase !== 'vencedor') {
    const digitos = formatRaffleNumber(sorteio.resultado.numberId).padStart(DIGITOS, '0').split('');
    cena = (
      <section className={estilo.centro} aria-live="polite">
        <p className={estilo.rotulo}>
          {/* prizeIndex da API começa em 1 */}
          Sorteando {premios.length > 1 ? `o prêmio ${sorteio.resultado.prizeIndex} de ${premios.length}` : 'o prêmio'}
        </p>
        <h1 className={estilo.premioDaVez}>{sorteio.resultado.prizeLabel}</h1>
        <div className={estilo.roleta} aria-label="Sorteando o pedaço">
          {digitos.map((d, i) => (
            <Rolo key={`${sorteio.resultado.numberId}-${i}`} digito={d} indice={i} travado={i < sorteio.travados} inicio={sorteio.inicio} />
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
        <p className={estilo.frase}>Abrindo o telão…</p>
      </section>
    );
  } else if (acabou) {
    cena = (
      <section className={estilo.centro}>
        <h1 className={estilo.obrigado}>Obrigado.</h1>
        <p className={estilo.rotulo}>Arrecadado no corte da gravata de {event.coupleNames}</p>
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
        <p className={estilo.rotulo}>Vendas encerradas · o sorteio vai começar</p>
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
    // Antes da primeira venda a tela pode ficar no ar a noite toda: ela explica a brincadeira
    // e mostra o que está em jogo, sem inventar movimento.
    const principal = premios[0]?.label;
    const outrosPremios = premios.length - 1;
    cena = (
      <section className={`${estilo.centro} ${estilo.convite}`}>
        <h1 className={estilo.casalConvite}>
          <Casal nomes={event.coupleNames} />
        </h1>
        <Ornamento />
        <p className={estilo.frase}>O corte da gravata vai começar.</p>
        <div className={estilo.conviteCorpo}>
          <div className={estilo.conviteQr}>
            <QrFesta url={urlFesta} tamanho={280} />
            <span className={estilo.url}>{urlCurta}</span>
          </div>
          <ol className={estilo.passos}>
            <li>
              <span className={estilo.passoNumero}>1</span>
              Apontem a câmera para o QR Code
            </li>
            <li>
              <span className={estilo.passoNumero}>2</span>
              Escolham quantos pedaços querem cortar
            </li>
            <li>
              <span className={estilo.passoNumero}>3</span>
              Paguem no PIX e concorram ao sorteio
            </li>
          </ol>
        </div>
        <p className={estilo.emJogo}>
          <b>{formatBRL(event.ticketPriceCents)}</b> cada pedaço
          {principal ? (
            <>
              <span className={estilo.losangoTexto} aria-hidden="true" />
              prêmio: <b>{principal}</b>
              {outrosPremios > 0 ? ` e mais ${outrosPremios}` : ''}
            </>
          ) : null}
        </p>
      </section>
    );
  } else {
    const rei = repouso ? repouso.rei : (estado.maiorCorte ?? null);
    cena = (
      <section className={estilo.repouso}>
        <div className={estilo.centroRepouso}>
          <p className={estilo.rotulo}>Arrecadado no corte da gravata</p>
          <Total cents={repouso?.cents ?? estado.arrecadadoCents} className={estilo.total} />
          <Ornamento />
          <p className={estilo.contagem}>
            {pedacosTexto(vendidos)} {vendidos === 1 ? 'cortado' : 'cortados'}
            {estado.counts.reservado > 0 ? <span className={estilo.aCaminho}>
                {' '}
                · <span className={estilo.pontoPix} aria-hidden="true" />
                {estado.counts.reservado} PIX a caminho
              </span> : null}
          </p>
          {rei ? (
            // A chave muda quando muda quem reina: o bloco entra de novo e a coroa chega balançando
            <p key={rei.orderId} className={estilo.maiorCorte}>
              <Coroa />
              <span className={estilo.maiorCorteRotulo}>{realezaDoPix(rei.buyerName).titulo}</span>
              <span className={estilo.maiorCorteNome}>{nomeCurto(rei.buyerName)}</span>
              <span className={estilo.maiorCorteValor}>{formatBRL(rei.totalCents)}</span>
            </p>
          ) : null}
        </div>
        <footer className={estilo.rodape}>
          {/* Canto esquerdo reveza: últimos cortes (o mais novo em destaque) e prêmios */}
          <div className={estilo.revezamento}>
            <div className={estilo.ultimos} data-visivel={rodape === 'cortes' ? '' : undefined} aria-hidden={rodape !== 'cortes'}>
              <p className={estilo.ultimosRotulo}>Últimos cortes</p>
              <ol className={estilo.ultimosNomes}>
                {ultimosCortes.map((c) => (
                  <li key={c.chave}>
                    <span className={estilo.ultimoNome}>{nomeCurto(c.nome)}</span>
                    <span className={estilo.ultimoValor}>
                      {formatBRL(c.valorCents ?? c.pedacos * event.ticketPriceCents)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            {premios.length > 0 ? (
              <div className={estilo.ultimos} data-visivel={rodape === 'premios' ? '' : undefined} aria-hidden={rodape !== 'premios'}>
                <p className={estilo.ultimosRotulo}>{premios.length === 1 ? 'Prêmio do sorteio' : 'Prêmios do sorteio'}</p>
                <ol className={estilo.premiosRodape}>
                  {premios.map((p, i) => (
                    <li key={p.id ?? i} data-principal={i === 0 ? '' : undefined}>
                      {p.label}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
          {/* O endereço vai como legenda do QR, centralizado embaixo dele */}
          <figure className={estilo.qrLegendado}>
            <QrFesta url={urlFesta} tamanho={184} />
            <figcaption className={estilo.qrLegenda}>{urlCurta}</figcaption>
          </figure>
        </footer>
      </section>
    );
  }

  if (sorteio?.fase === 'vencedor') {
    cena = null;
    faixa = (
      <div onClick={() => setSorteio(null)}>
        <Faixa
          rotulo={`Ganhou ${sorteio.resultado.prizeLabel}`}
          nome={sorteio.resultado.buyerName}
          apoio={<>Pedaço <b>{formatRaffleNumber(sorteio.resultado.numberId)}</b></>}
          cortada={false}
        />
        {mouse ? (
          <button type="button" className={estilo.avancar} onClick={() => setSorteio(null)}>
            Avançar
          </button>
        ) : null}
      </div>
    );
  } else if (momento && !sorteio && momento.modo === 'compacto') {
    avisoCompacto = (
      <div
        key={momento.chave}
        className={estilo.aviso}
        data-saindo={momento.cortada ? '' : undefined}
        role="status"
        aria-live="polite"
      >
        <span className={estilo.avisoRotulo}>Acabou de cortar a gravata</span>
        <span className={estilo.avisoNome}>{momento.nome}</span>
        <span className={estilo.avisoApoio}>
          {pedacosTexto(momento.pedacos)} · <b>{formatBRL(momento.valorCents ?? momento.pedacos * event.ticketPriceCents)}</b>
          {momento.bonus ? ` · ${momento.bonus} de bônus` : ''}
        </span>
        {fila.length > 0 ? <span className={estilo.avisoFila}>+{fila.length}</span> : null}
      </div>
    );
  } else if (momento && !sorteio) {
    faixa = (
      <Faixa
        key={momento.chave}
        rei={!!momento.lider}
        rotulo={momento.lider ? realezaDoPix(momento.nome).novo : 'Acabou de cortar a gravata'}
        nome={momento.nome}
        apoio={
          momento.lider ? (
            <>
              <b>{formatBRL(momento.lider.totalCents)}</b>
              {momento.lider.passou ? ` · passou ${nomeCurto(momento.lider.passou)}` : ` · ${pedacosTexto(momento.pedacos)}`}
            </>
          ) : (
            <>
              {pedacosTexto(momento.pedacos)} ·{' '}
              <b>{formatBRL(momento.valorCents ?? momento.pedacos * event.ticketPriceCents)}</b>
              {momento.bonus ? ` · ${momento.bonus} de bônus` : ''}
            </>
          )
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
            <span className={estilo.aoVivo} data-fechada={fechadas ? '' : undefined}>
              {fechadas ? 'Vendas encerradas' : 'Vendas abertas'}
            </span>
          </header>
        ) : null}
        <div className={estilo.cena}>{cena}</div>
        {sorteio?.fase === 'vencedor' ? <Holofotes key={`luz-${sorteio.resultado.numberId}`} /> : null}
        {momento?.lider && !sorteio ? (
          <>
            <div key={`raios-${momento.chave}`} className={estilo.raios} aria-hidden="true" />
            <ChuvaDePedacos key={`rei-${momento.chave}`} />
          </>
        ) : null}
        {faixa}
        {avisoCompacto}
        {sorteio?.fase === 'cortina' ? <Cortina abrindo={false} /> : null}
        {sorteio?.fase === 'vencedor' ? (
          <>
            <Cortina key={`cortina-${sorteio.resultado.numberId}`} abrindo />
            <ChuvaDePedacos key={`chuva-${sorteio.resultado.numberId}`} />
          </>
        ) : null}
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
