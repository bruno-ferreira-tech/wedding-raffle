'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useId, useMemo, useRef, useState, useTransition } from 'react';
import {
  ApiError,
  checkBonusCode,
  createOrder,
  fetchNumberBoard,
  fetchState,
  getEventsUrl,
  type EventPublicData,
  type NumberBoardCell,
  type SalesStatus,
} from '@/lib/api';
import { formatBRL, formatRaffleNumber, totalCents } from '@/lib/money';
import { pedacos } from '@/lib/texto';
import { parseRealtimeEvent } from '@/lib/sse';
import { SimboloFaixas } from '../_landing/AberturaMesa';
import { Casal, Ornamento, convite } from '../_convite/Convite';
import { BoasVindasConvidado } from './BoasVindasConvidado';
import acesso from '../_acesso/acesso.module.css';
import { guardarBonus, guardarNome, meusBonus, nomeGuardado, normalizarCodigo, totalComBonus } from './desafios';
import estilo from './festa.module.css';
import {
  ATALHOS_DE_QUANTIDADE,
  faixas,
  livresFora,
  perdidos,
  sortearPedacos,
  trocarPedaco,
  vizinhosLivres,
} from './escolha';

/*
 * Página da festa do convidado (guia/telas/festa.md e escolhas.md):
 * topo com a gravata e a fita de vendidos; três modos de escolher
 * ("Escolha para mim", "Escolher na gravata", "Meu pedaço");
 * gaveta fixa no rodapé com o resumo, o nome e o botão de pagar.
 * Fundo noite e linguagem das telas de acesso (acesso.module.css).
 */

type Modo = 'auto' | 'grade' | 'meu';
const MODOS: { id: Modo; nome: string }[] = [
  { id: 'auto', nome: 'Escolha para mim' },
  { id: 'grade', nome: 'Na gravata' },
  { id: 'meu', nome: 'Meu pedaço' },
];

const plural = pedacos;

export function FestaConvidado({ event }: { event: EventPublicData }) {
  const router = useRouter();
  const slug = event.slug;
  const valor = event.ticketPriceCents;
  const nomeId = useId();
  const nomeRef = useRef<HTMLInputElement>(null);
  const pagandoRef = useRef(false);

  const [vendas, setVendas] = useState<SalesStatus>(event.salesStatus);
  const [celulas, setCelulas] = useState<NumberBoardCell[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [falhaCarga, setFalhaCarga] = useState(false);
  const [semTempoReal, setSemTempoReal] = useState(false);
  const [escolhidos, setEscolhidos] = useState<number[]>([]);
  const [modo, setModo] = useState<Modo>('auto');
  const [quantidade, setQuantidade] = useState(3);
  const [faixaAtual, setFaixaAtual] = useState(1);
  const [busca, setBusca] = useState('');
  const [respostaBusca, setRespostaBusca] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const [enviando, iniciar] = useTransition();
  // Pedaço bônus ganho num desafio (guardado neste celular ou digitado)
  const [bonus, setBonus] = useState<string | null>(null);
  const [digitandoCodigo, setDigitandoCodigo] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [respostaCodigo, setRespostaCodigo] = useState<string | null>(null);

  useEffect(() => {
    const guardado = nomeGuardado(slug);
    if (guardado) setNome((n) => n || guardado);
    // Confere os bônus deste celular: o primeiro que ainda vale entra na compra
    let cancelado = false;
    (async () => {
      const validos: string[] = [];
      for (const c of meusBonus(slug)) {
        const r = await checkBonusCode(slug, c).catch(() => null);
        if (r === null || r.valid) validos.push(c);
      }
      if (cancelado) return;
      guardarBonus(slug, validos);
      setBonus(validos[0] ?? null);
    })();
    return () => {
      cancelado = true;
    };
  }, [slug]);

  async function usarCodigo() {
    const c = normalizarCodigo(codigo);
    if (!c) return setRespostaCodigo('O código tem 6 letras.');
    const r = await checkBonusCode(slug, c).catch(() => null);
    if (!r) return setRespostaCodigo('Sem conexão. Tente de novo.');
    if (!r.valid) return setRespostaCodigo('Esse código não vale mais.');
    guardarBonus(slug, [c, ...meusBonus(slug)]);
    setBonus(c);
    setDigitandoCodigo(false);
    setCodigo('');
    setRespostaCodigo(null);
  }
  const escolhidosRef = useRef<number[]>([]);
  useEffect(() => {
    escolhidosRef.current = escolhidos;
  }, [escolhidos]);

  const carregar = useCallback(async () => {
    const [estado, cels] = await Promise.all([fetchState({ slug }), fetchNumberBoard({ slug })]);
    setVendas(estado.salesStatus);
    setCelulas(cels);
    setFalhaCarga(false);
    // Pedaços escolhidos que alguém comprou antes: saem e o convidado é avisado
    const foram = perdidos(cels, escolhidosRef.current);
    if (foram.length > 0) {
      setEscolhidos((atual) => atual.filter((id) => !foram.includes(id)));
      setAviso(
        `${foram.length === 1 ? 'O pedaço' : 'Os pedaços'} ${foram.map(formatRaffleNumber).join(', ')} ${
          foram.length === 1 ? 'foi vendido' : 'foram vendidos'
        } agora. Escolha outro.`,
      );
    }
  }, [slug]);

  const tentar = useCallback(() => {
    setCarregando(true);
    carregar()
      .catch(() => setFalhaCarga(true))
      .finally(() => setCarregando(false));
  }, [carregar]);

  useEffect(() => {
    tentar();
  }, [tentar]);

  // Tempo real: a gravata atualiza a cada venda; se a conexão cai, avisa sem travar
  useEffect(() => {
    const es = new EventSource(getEventsUrl({ slug }));
    es.onopen = () => setSemTempoReal(false);
    es.onerror = () => setSemTempoReal(true);
    es.onmessage = (msg) => {
      const dado = parseRealtimeEvent(msg.data);
      if (!dado) return;
      if (dado.type === 'order.reserved' || dado.type === 'sale.completed' || dado.type === 'sales.updated') {
        void carregar().catch(() => undefined);
      }
    };
    return () => es.close();
  }, [carregar, slug]);

  const total = celulas?.length ?? event.totalNumbers;
  const vendidos = celulas?.filter((c) => c.status === 'pago').length ?? 0;
  const livres = celulas ? livresFora(celulas, []).length : null;
  const listaFaixas = useMemo(() => (celulas ? faixas(celulas) : []), [celulas]);
  const fechadas = vendas === 'closed';
  const esgotado = livres === 0;
  const maxQuantidade = Math.max(1, Math.min(20, livres ?? 20));

  function escolherAuto() {
    if (!celulas) return;
    const novos = sortearPedacos(celulas, quantidade, escolhidos);
    setEscolhidos((atual) => [...atual, ...novos].sort((a, b) => a - b));
    setErro(null);
    setAviso(`${plural(novos.length)} ${novos.length === 1 ? 'escolhido' : 'escolhidos'} para você.`);
  }

  function alternar(id: number) {
    if (!celulas) return;
    const cel = celulas.find((c) => c.id === id);
    if (!cel || cel.status !== 'disponivel') return;
    setErro(null);
    setEscolhidos((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id].sort((a, b) => a - b)));
  }

  function trocar(id: number) {
    if (!celulas) return;
    const nova = trocarPedaco(celulas, escolhidos, id);
    if (nova) setEscolhidos(nova);
  }

  function procurar(e: FormEvent) {
    e.preventDefault();
    if (!celulas) return;
    const id = Number(busca);
    const cel = celulas.find((c) => c.id === id);
    if (!cel) {
      setRespostaBusca(`Essa gravata vai do pedaço ${formatRaffleNumber(1)} ao ${formatRaffleNumber(total)}.`);
      return;
    }
    if (escolhidos.includes(id)) {
      setRespostaBusca(`O pedaço ${formatRaffleNumber(id)} já está com você.`);
      return;
    }
    if (cel.status === 'disponivel') {
      setEscolhidos((atual) => [...atual, id].sort((a, b) => a - b));
      setRespostaBusca(`O pedaço ${formatRaffleNumber(id)} é seu.`);
      setBusca('');
      return;
    }
    const perto = vizinhosLivres(celulas, id);
    setRespostaBusca(
      perto.length
        ? `O ${formatRaffleNumber(id)} já foi. Os livres mais perto são ${perto.map(formatRaffleNumber).join(' e ')}.`
        : `O ${formatRaffleNumber(id)} já foi, e não sobrou pedaço livre.`,
    );
  }

  function pagar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (fechadas) return setErro('As vendas já foram fechadas.');
    if (escolhidos.length === 0) return setErro('Escolha pelo menos um pedaço.');
    if (!nome.trim()) {
      setGavetaAberta(true);
      setErro('Escreva o nome de quem está comprando.');
      window.setTimeout(() => nomeRef.current?.focus(), 50);
      return;
    }
    // Trava síncrona: o disabled do botão só chega no próximo render, e um duplo toque
    // ou Enter rápido criaria dois pedidos e dois PIX. Fica travado após o sucesso,
    // enquanto a rota troca para o pedido.
    if (pagandoRef.current) return;
    pagandoRef.current = true;
    iniciar(async () => {
      try {
        const usarBonus = bonus && escolhidos.length >= 2 ? bonus : undefined;
        const pedido = await createOrder({ buyerName: nome.trim(), numberIds: escolhidos, slug, bonusCode: usarBonus });
        guardarNome(slug, nome);
        router.push(`/e/${slug}/pedido/${pedido.id}`);
      } catch (err) {
        pagandoRef.current = false;
        if (bonus && err instanceof ApiError && err.status === 409 && /bônus/i.test(err.message)) {
          guardarBonus(slug, meusBonus(slug).filter((c) => c !== bonus));
          setBonus(null);
          setErro('Esse bônus já foi usado. O total voltou ao preço normal; toque em pagar de novo.');
          return;
        }
        setErro(err instanceof ApiError || err instanceof Error ? err.message : 'Não foi possível gerar o PIX agora.');
        void carregar().catch(() => undefined);
      }
    });
  }

  const faixaMostrada = listaFaixas.find((f) => f.inicio === faixaAtual) ?? listaFaixas[0];
  const celulasDaFaixa = celulas && faixaMostrada ? celulas.filter((c) => c.id >= faixaMostrada.inicio && c.id <= faixaMostrada.fim) : [];
  const resta = total > 0 ? 1 - vendidos / total : 1;

  return (
    <div className={acesso.pagina}>
      <BoasVindasConvidado
        slug={slug}
        casal={event.coupleNames}
        valorCents={valor}
        premio={event.prizes[0]?.label}
        vendasAbertas={!fechadas}
      />
      <header className={acesso.barra}>
        <Link href="/" className={acesso.marca} aria-label="Corta-Gravata, página inicial">
          <SimboloFaixas className={acesso.simbolo} />
          <span>Corta-Gravata</span>
        </Link>
        <span className={estilo.aoVivo}>{fechadas ? 'vendas fechadas' : 'ao vivo'}</span>
      </header>

      <main className={estilo.coluna} data-com-gaveta={escolhidos.length > 0 ? '' : undefined}>
        {/* Topo: o convite da festa e a faixa de seda que encurta a cada pedaço vendido */}
        <section className={estilo.topo} aria-labelledby="festa-titulo">
          <p className={convite.sobrescrito}>o corte da gravata de</p>
          <h1 id="festa-titulo" className={estilo.casal}>
            <Casal nomes={event.coupleNames} />
          </h1>
          {event.eventDate ? (
            <p className={estilo.data}>
              {new Date(event.eventDate).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
            </p>
          ) : null}
          <Ornamento largura={170} className={estilo.ornamentoTopo} />
          {event.welcomeMessage ? <p className={estilo.mensagem}>{event.welcomeMessage}</p> : null}

          <div className={estilo.fitaSeda} role="img" aria-label={`${vendidos} de ${total} pedaços cortados`}>
            <span className={estilo.sedaResta} style={{ ['--resta' as string]: `${(Math.max(0.3, resta) * 100).toFixed(2)}%` }} />
          </div>
          <p className={estilo.fitaTexto}>
            <span>
              {vendidos.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')} pedaços cortados
            </span>
            <span className={estilo.valor}>{formatBRL(valor)} cada</span>
          </p>
          <p className={estilo.fatos}>
            Cada pedaço pago concorre ao sorteio na festa
            {event.prizes.length > 0 ? `: ${event.prizes.map((p) => p.label).join(', ')}.` : '.'}
          </p>
        </section>


        {semTempoReal && !falhaCarga ? (
          <button type="button" className={estilo.faixaAviso} onClick={tentar}>
            Sem conexão em tempo real. Toque para atualizar a gravata.
          </button>
        ) : null}

        {/* Estados que substituem a escolha */}
        {carregando && !celulas ? (
          <div className={estilo.esqueleto} aria-busy="true" aria-label="Carregando a gravata">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} />
            ))}
          </div>
        ) : falhaCarga && !celulas ? (
          <section className={estilo.estado}>
            <h2 className={estilo.estadoTitulo}>Não conseguimos abrir a gravata.</h2>
            <p className={acesso.apoio}>Confira a conexão e tente de novo.</p>
            <button type="button" className={acesso.botao} onClick={tentar}>
              Tentar de novo
            </button>
          </section>
        ) : fechadas ? (
          <section className={estilo.estado}>
            <h2 className={estilo.estadoTitulo}>O corte já começou.</h2>
            <p className={acesso.apoio}>As vendas foram fechadas para o sorteio. Acompanhe pelo telão da festa.</p>
          </section>
        ) : esgotado ? (
          <section className={estilo.estado}>
            <h2 className={estilo.estadoTitulo}>Todos os pedaços foram vendidos.</h2>
            <p className={acesso.apoio}>
              A gravata arrecadou {formatBRL(vendidos * valor)}. O sorteio acontece na festa.
            </p>
          </section>
        ) : (
          <section className={`${convite.papel} ${estilo.escolha}`} aria-labelledby="escolha-titulo">
            <Ornamento largura={120} />
            <h2 id="escolha-titulo" className={estilo.secaoTitulo}>
              Escolha seus pedaços
            </h2>
            <div className={`${acesso.segmentos} ${estilo.modos}`} role="group" aria-label="Como escolher">
              {MODOS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={acesso.segmento}
                  aria-pressed={modo === m.id}
                  onClick={() => setModo(m.id)}
                >
                  {m.nome}
                </button>
              ))}
            </div>

            {modo === 'auto' ? (
              <div className={estilo.painelModo}>
                <div className={estilo.quantidade}>
                  <button
                    type="button"
                    className={estilo.passo}
                    aria-label="Um pedaço a menos"
                    disabled={quantidade <= 1}
                    onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                  >
                    −
                  </button>
                  <p className={estilo.quantidadeValor} aria-live="polite">
                    <strong>{plural(quantidade)}</strong>
                    <span>{formatBRL(totalCents(quantidade, valor))}</span>
                  </p>
                  <button
                    type="button"
                    className={estilo.passo}
                    aria-label="Um pedaço a mais"
                    disabled={quantidade >= maxQuantidade}
                    onClick={() => setQuantidade((q) => Math.min(maxQuantidade, q + 1))}
                  >
                    +
                  </button>
                </div>
                <div className={estilo.atalhos}>
                  {ATALHOS_DE_QUANTIDADE.filter((n) => n <= maxQuantidade).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={estilo.atalho}
                      aria-pressed={quantidade === n}
                      onClick={() => setQuantidade(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {livres !== null && livres < 10 ? <p className={acesso.dica}>Restam só {plural(livres)}.</p> : null}
                <button type="button" className={estilo.botaoSecundario} onClick={escolherAuto}>
                  Separar {plural(quantidade)}
                </button>
              </div>
            ) : null}

            {modo === 'grade' ? (
              <div className={estilo.painelModo}>
                <div className={estilo.faixas} role="tablist" aria-label="Faixas da gravata">
                  {listaFaixas.map((f) => (
                    <button
                      key={f.inicio}
                      type="button"
                      role="tab"
                      aria-selected={faixaMostrada?.inicio === f.inicio}
                      className={estilo.faixa}
                      onClick={() => setFaixaAtual(f.inicio)}
                    >
                      <span>
                        {f.inicio} a {f.fim}
                      </span>
                      <small>{f.livres} livres</small>
                    </button>
                  ))}
                </div>
                <div className={estilo.grade} role="group" aria-label={`Pedaços de ${faixaMostrada?.inicio} a ${faixaMostrada?.fim}`}>
                  {celulasDaFaixa.map((c) => {
                    const meu = escolhidos.includes(c.id);
                    const estado = meu ? 'meu' : c.status;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className={estilo.celula}
                        data-estado={estado}
                        disabled={c.status !== 'disponivel' && !meu}
                        aria-pressed={meu}
                        aria-label={`Pedaço ${formatRaffleNumber(c.id)}${
                          c.status === 'pago' ? ', vendido' : c.status === 'reservado' ? ', reservado, pode voltar' : ''
                        }`}
                        onClick={() => alternar(c.id)}
                      >
                        {c.id}
                      </button>
                    );
                  })}
                </div>
                <p className={estilo.legenda}>
                  <span data-estado="disponivel">livre</span>
                  <span data-estado="meu">seus</span>
                  <span data-estado="reservado">reservado</span>
                  <span data-estado="pago">vendido</span>
                </p>
              </div>
            ) : null}

            {modo === 'meu' ? (
              <form className={estilo.painelModo} onSubmit={procurar}>
                <div className={estilo.busca}>
                  <div className={acesso.campo}>
                    <label htmlFor={`${nomeId}-busca`} className={acesso.rotulo}>
                      Número do pedaço
                    </label>
                    <input
                      id={`${nomeId}-busca`}
                      className={acesso.entrada}
                      inputMode="numeric"
                      placeholder={`1 a ${total}`}
                      value={busca}
                      onChange={(e) => {
                        setBusca(e.target.value.replace(/\D/g, '').slice(0, 4));
                        setRespostaBusca(null);
                      }}
                    />
                  </div>
                  <button type="submit" className={estilo.botaoSecundario} disabled={!busca}>
                    Quero esse
                  </button>
                </div>
                {respostaBusca ? (
                  <p className={acesso.dica} aria-live="polite">
                    {respostaBusca}
                  </p>
                ) : null}
              </form>
            ) : null}
          </section>
        )}

        <p className={estilo.somenteLeitor} aria-live="polite">
          {aviso}
        </p>
        {aviso ? <p className={estilo.avisoVisivel}>{aviso}</p> : null}
        {!fechadas ? (
          <Link href={`/e/${slug}/desafios`} className={estilo.cartaoDesafios}>
            <span className={estilo.cartaoDesafiosTitulo}>Desafios da festa</span>
            <span className={estilo.cartaoDesafiosTexto}>
              Tire uma foto, apareça no telão e ganhe 1 pedaço bônus.
            </span>
          </Link>
        ) : null}
      </main>

      {/* Gaveta fixa: o que já é do convidado, o nome e o PIX */}
      {escolhidos.length > 0 && !fechadas ? (
        <form className={estilo.gaveta} data-aberta={gavetaAberta ? '' : undefined} onSubmit={pagar} aria-label="Seus pedaços">
          <button
            type="button"
            className={estilo.alca}
            aria-expanded={gavetaAberta}
            aria-label={gavetaAberta ? 'Fechar seus pedaços' : 'Ver seus pedaços'}
            onClick={() => setGavetaAberta((a) => !a)}
          />
          {gavetaAberta ? (
            <div className={estilo.gavetaCorpo}>
              <ul className={estilo.fichas}>
                {escolhidos.map((id) => (
                  <li key={id} className={estilo.ficha}>
                    <span>{formatRaffleNumber(id)}</span>
                    <button type="button" aria-label={`Trocar o pedaço ${formatRaffleNumber(id)}`} onClick={() => trocar(id)}>
                      trocar
                    </button>
                    <button
                      type="button"
                      aria-label={`Tirar o pedaço ${formatRaffleNumber(id)}`}
                      onClick={() => setEscolhidos((a) => a.filter((x) => x !== id))}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              <div className={acesso.campo}>
                <label htmlFor={nomeId} className={acesso.rotulo}>
                  Seu nome
                </label>
                <input
                  id={nomeId}
                  ref={nomeRef}
                  className={acesso.entrada}
                  autoComplete="name"
                  autoCapitalize="words"
                  enterKeyHint="done"
                  maxLength={40}
                  placeholder="Como aparece no telão"
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value);
                    setErro(null);
                  }}
                />
              </div>
              {bonus ? (
                <p className={estilo.bonusLinha}>
                  {escolhidos.length >= 2
                    ? `+1 pedaço bônus do desafio: 1 dos ${escolhidos.length} sai de graça.`
                    : 'Você tem 1 pedaço bônus: com 2 pedaços ou mais, 1 sai de graça.'}
                </p>
              ) : digitandoCodigo ? (
                <div className={estilo.codigoBonus}>
                  <input
                    className={acesso.entrada}
                    aria-label="Código do pedaço bônus"
                    placeholder="Código de 6 letras"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={codigo}
                    onChange={(e) => {
                      setCodigo(e.target.value.toUpperCase());
                      setRespostaCodigo(null);
                    }}
                  />
                  <button type="button" className={acesso.botao} onClick={() => void usarCodigo()}>
                    Usar
                  </button>
                  {respostaCodigo ? <p className={acesso.dica}>{respostaCodigo}</p> : null}
                </div>
              ) : (
                <button type="button" className={estilo.linkCodigo} onClick={() => setDigitandoCodigo(true)}>
                  Tenho um código de pedaço bônus
                </button>
              )}
            </div>
          ) : null}
          {erro ? (
            <p className={estilo.erroGaveta} role="alert">
              {erro}
            </p>
          ) : null}
          <div className={estilo.gavetaBarra}>
            <button type="button" className={estilo.resumo} onClick={() => setGavetaAberta((a) => !a)}>
              <strong>{plural(escolhidos.length)}</strong>
              <span>
                {formatBRL(totalComBonus(escolhidos.length, valor, !!bonus).centavos)}
                {bonus && escolhidos.length >= 2 ? ' · 1 bônus' : ''}
              </span>
            </button>
            <button type="submit" className={`${acesso.botao} ${estilo.pagar}`} disabled={enviando} aria-busy={enviando}>
              {enviando ? 'Gerando o PIX…' : 'Pagar com PIX'}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
