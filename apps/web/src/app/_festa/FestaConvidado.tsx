'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useId, useRef, useState, useTransition } from 'react';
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
import { formatBRL } from '@/lib/money';
import { pedacos } from '@/lib/texto';
import { parseRealtimeEvent } from '@/lib/sse';
import { SimboloFaixas } from '../_landing/AberturaMesa';
import { Casal, Ornamento, convite } from '../_convite/Convite';
import { BoasVindasConvidado } from './BoasVindasConvidado';
import acesso from '../_acesso/acesso.module.css';
import { codigoNaMensagem, guardarBonus, guardarNome, meusBonus, nomeGuardado, normalizarCodigo, totalComBonus } from './desafios';
import estilo from './festa.module.css';
import { ATALHOS_DE_QUANTIDADE } from './escolha';

/*
 * Página da festa do convidado: topo com o convite e a fita de vendidos e um
 * cartão só com nome, quantidade e pagar. O convidado não escolhe números:
 * a API sorteia os pedaços livres na hora de reservar.
 */

const plural = pedacos;

function numerosDoSorteio(n: number): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? 'número' : 'números'}`;
}

/** "1 pedaço cortado", "43 pedaços cortados". */
function pedacosCortados(n: number): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pedaço cortado' : 'pedaços cortados'}`;
}

/** "A, B e C"; com mais de 4 prêmios, mostra os 4 primeiros e "e mais N". */
function listaDePremios(nomes: string[]): string {
  const MOSTRAR = 4;
  if (nomes.length <= 1) return nomes.join('');
  if (nomes.length <= MOSTRAR) return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
  return `${nomes.slice(0, MOSTRAR).join(', ')} e mais ${nomes.length - MOSTRAR}`;
}

export function FestaConvidado({ event }: { event: EventPublicData }) {
  const router = useRouter();
  const slug = event.slug;
  const valor = event.ticketPriceCents;
  const nomeId = useId();
  const dicaNomeId = useId();
  const quantidadeId = useId();
  const nomeRef = useRef<HTMLInputElement>(null);
  const pagandoRef = useRef(false);

  const [vendas, setVendas] = useState<SalesStatus>(event.salesStatus);
  const [celulas, setCelulas] = useState<NumberBoardCell[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [falhaCarga, setFalhaCarga] = useState(false);
  const [semTempoReal, setSemTempoReal] = useState(false);
  const [quantidade, setQuantidade] = useState(3);
  const [textoQuantidade, setTextoQuantidade] = useState('3');
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  // Pedaços bônus ganhos em desafios (guardados neste celular ou digitados): todos entram no mesmo PIX
  const [bonus, setBonus] = useState<string[]>([]);
  const [digitandoCodigo, setDigitandoCodigo] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [respostaCodigo, setRespostaCodigo] = useState<string | null>(null);

  useEffect(() => {
    const guardado = nomeGuardado(slug);
    if (guardado) setNome((n) => n || guardado);
    // Confere os bônus deste celular: todos os que ainda valem entram na compra
    let cancelado = false;
    (async () => {
      const validos: string[] = [];
      for (const c of meusBonus(slug)) {
        const r = await checkBonusCode(slug, c).catch(() => null);
        if (r === null || r.valid) validos.push(c);
      }
      if (cancelado) return;
      guardarBonus(slug, validos);
      setBonus([...new Set(validos)]);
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
    if (bonus.includes(c)) return setRespostaCodigo('Esse código já está na compra.');
    if (!r.valid) return setRespostaCodigo('Esse código não vale mais.');
    guardarBonus(slug, [c, ...meusBonus(slug)]);
    setBonus((atuais) => [...atuais, c]);
    setDigitandoCodigo(false);
    setCodigo('');
    setRespostaCodigo(null);
  }

  const carregar = useCallback(async () => {
    const [estado, cels] = await Promise.all([fetchState({ slug }), fetchNumberBoard({ slug })]);
    setVendas(estado.salesStatus);
    setCelulas(cels);
    setFalhaCarga(false);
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

  // Tempo real: a fita atualiza a cada venda; se a conexão cai, avisa sem travar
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

  const vendidos = celulas?.filter((c) => c.status === 'pago').length ?? 0;
  const livres = celulas ? celulas.filter((c) => c.status === 'disponivel').length : null;
  const fechadas = vendas === 'closed';
  const esgotado = livres === 0;
  const maxQuantidade = Math.max(1, livres ?? event.totalNumbers);
  const qtd = Math.min(quantidade, maxQuantidade);
  const conta = totalComBonus(qtd, valor, bonus.length);
  const semNome = !nome.trim();

  function alterarQuantidade(proximo: number) {
    const limitado = Math.max(1, Math.min(maxQuantidade, proximo));
    setQuantidade(limitado);
    setTextoQuantidade(String(limitado));
  }

  function digitarQuantidade(valorDigitado: string) {
    const digitos = valorDigitado.replace(/\D/g, '');
    if (!digitos) {
      setTextoQuantidade('');
      return;
    }
    const numero = Number.parseInt(digitos, 10);
    if (!Number.isFinite(numero) || numero < 1) {
      setTextoQuantidade('');
      return;
    }
    alterarQuantidade(numero);
  }

  function confirmarQuantidade() {
    setTextoQuantidade(String(qtd));
  }

  // Se a gravata esvaziou enquanto o convidado olhava, a quantidade acompanha
  useEffect(() => {
    if (quantidade > maxQuantidade) {
      setQuantidade(maxQuantidade);
      setTextoQuantidade(String(maxQuantidade));
    }
  }, [quantidade, maxQuantidade]);

  function pagar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (fechadas) return setErro('As vendas já foram fechadas.');
    if (semNome) {
      setErro('Escreva seu nome para pagar.');
      nomeRef.current?.focus();
      return;
    }
    // Trava síncrona: o disabled do botão só chega no próximo render, e um duplo toque
    // ou Enter rápido criaria dois pedidos e dois PIX. Fica travado após o sucesso,
    // enquanto a rota troca para o pedido.
    if (pagandoRef.current) return;
    pagandoRef.current = true;
    iniciar(async () => {
      try {
        const usarBonus = bonus.slice(0, conta.gratis);
        const pedido = await createOrder({
          buyerName: nome.trim(),
          quantity: qtd,
          slug,
          bonusCodes: usarBonus.length > 0 ? usarBonus : undefined,
        });
        guardarNome(slug, nome);
        // URL usa o token aleatório (sem ID sequencial) para ninguém abrir o pedido de outra pessoa
        const destino = pedido.publicToken ? encodeURIComponent(pedido.publicToken) : String(pedido.id);
        router.push(`/e/${slug}/pedido/${destino}`);
      } catch (err) {
        pagandoRef.current = false;
        if (bonus.length > 0 && err instanceof ApiError && err.status === 409 && /bônus/i.test(err.message)) {
          // Tira o bônus que a API citou; sem citação, tira todos e volta ao preço normal
          const usado = codigoNaMensagem(err.message);
          const restantes = usado ? bonus.filter((c) => c !== usado) : [];
          guardarBonus(slug, meusBonus(slug).filter((c) => restantes.includes(c) || !bonus.includes(c)));
          setBonus(restantes);
          setErro('Um bônus já tinha sido usado e saiu da compra. O total foi refeito; toque em pagar de novo.');
          return;
        }
        setErro(err instanceof ApiError || err instanceof Error ? err.message : 'Não foi possível gerar o PIX agora.');
        void carregar().catch(() => undefined);
      }
    });
  }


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
        <span className={estilo.aoVivo} data-fechada={fechadas ? '' : undefined}>
          {fechadas ? 'Vendas encerradas' : 'Vendas abertas'}
        </span>
      </header>

      <main className={estilo.coluna}>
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

          {/* A gravata inteira, sem parte vazia: mostra o que já aconteceu, nunca quanto falta.
              A cada pedaço novo um brilho corre pelas listras (a chave reinicia a animação). */}
          <div className={estilo.fitaSeda} role="img" aria-label={pedacosCortados(vendidos)}>
            <span className={estilo.sedaResta} />
            <span key={vendidos} className={estilo.sedaBrilho} aria-hidden="true" />
          </div>
          <p className={estilo.fitaTexto}>
            <span>{pedacosCortados(vendidos)}</span>
            <span className={estilo.valor}>{formatBRL(valor)} cada</span>
          </p>
          <p className={estilo.fatos}>
            Cada pedaço pago concorre ao sorteio na festa
            {event.prizes.length > 0 ? `: ${listaDePremios(event.prizes.map((p) => p.label))}.` : '.'}
          </p>
        </section>

        {semTempoReal && !falhaCarga ? (
          <button type="button" className={estilo.faixaAviso} onClick={tentar}>
            Sem conexão em tempo real. Toque para atualizar a gravata.
          </button>
        ) : null}

        {/* Estados que substituem a compra */}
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
          <form className={`${convite.papel} ${estilo.escolha} ${estilo.compra}`} onSubmit={pagar} aria-labelledby="compra-titulo" noValidate>
            <Ornamento largura={120} />
            <h2 id="compra-titulo" className={estilo.secaoTitulo}>
              Quantos pedaços você quer?
            </h2>

            <div className={estilo.painelModo}>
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
                  aria-describedby={dicaNomeId}
                  aria-invalid={erro !== null && semNome ? true : undefined}
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value);
                    setErro(null);
                  }}
                />
                <p id={dicaNomeId} className={acesso.dica}>
                  Se você ganhar, é esse nome que aparece no telão.
                </p>
              </div>

              <div className={estilo.quantidade}>
                <button
                  type="button"
                  className={estilo.passo}
                  aria-label="Um pedaço a menos"
                  disabled={qtd <= 1}
                  onClick={() => alterarQuantidade(qtd - 1)}
                >
                  −
                </button>
                <div className={estilo.quantidadeValor}>
                  <div className={estilo.quantidadeLinha}>
                    <input
                      id={quantidadeId}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      aria-label="Quantidade de pedaços"
                      className={estilo.quantidadeEntrada}
                      value={textoQuantidade}
                      style={{ width: `${Math.max(2, (textoQuantidade || '1').length) + 1}ch` }}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => digitarQuantidade(e.target.value)}
                      onBlur={confirmarQuantidade}
                    />
                    <label htmlFor={quantidadeId} className={estilo.quantidadeUnidade}>
                      {qtd === 1 ? 'pedaço' : 'pedaços'}
                    </label>
                  </div>
                  <span aria-live="polite">
                    {formatBRL(conta.centavos)}
                    {conta.gratis ? ` · ${conta.gratis} bônus` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className={estilo.passo}
                  aria-label="Um pedaço a mais"
                  disabled={qtd >= maxQuantidade}
                  onClick={() => alterarQuantidade(qtd + 1)}
                >
                  +
                </button>
              </div>
              <div className={estilo.atalhos} role="group" aria-label="Quantidades rápidas">
                {ATALHOS_DE_QUANTIDADE.filter((n) => n <= maxQuantidade).map((n) => (
                  <button key={n} type="button" className={estilo.atalho} aria-pressed={qtd === n} onClick={() => alterarQuantidade(n)}>
                    {n}
                  </button>
                ))}
                {maxQuantidade > 10 ? (
                  <button
                    type="button"
                    className={estilo.atalho}
                    aria-label="Adicionar 10 pedaços"
                    disabled={qtd >= maxQuantidade}
                    onClick={() => alterarQuantidade(qtd + 10)}
                  >
                    +10
                  </button>
                ) : null}
              </div>

              <p className={estilo.ganho}>
                Você ganha {numerosDoSorteio(qtd)} para o sorteio, escolhidos na hora.
                {livres !== null && livres < 10 ? ` Restam só ${plural(livres)}.` : ''}
              </p>

              {bonus.length > 0 ? (
                <p className={estilo.bonusLinha}>
                  {conta.gratis > 0
                    ? conta.gratis === 1
                      ? `+1 pedaço bônus do desafio: 1 dos ${qtd} sai de graça.`
                      : `+${conta.gratis} pedaços bônus dos desafios: ${conta.gratis} dos ${qtd} saem de graça.`
                    : bonus.length === 1
                      ? 'Você tem 1 pedaço bônus: com 2 pedaços ou mais, 1 sai de graça.'
                      : `Você tem ${bonus.length} pedaços bônus: com ${bonus.length + 1} pedaços, ${bonus.length} saem de graça.`}
                  {conta.gratis > 0 && bonus.length > conta.gratis
                    ? ` Com ${bonus.length + 1} pedaços, os ${bonus.length} bônus entram.`
                    : ''}
                </p>
              ) : null}
              {digitandoCodigo ? (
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
                  <button type="button" className={estilo.botaoSecundario} onClick={() => void usarCodigo()}>
                    Usar
                  </button>
                  {respostaCodigo ? <p className={acesso.dica}>{respostaCodigo}</p> : null}
                </div>
              ) : (
                <button type="button" className={estilo.linkCodigo} onClick={() => setDigitandoCodigo(true)}>
                  {bonus.length > 0 ? 'Tenho outro código de pedaço bônus' : 'Tenho um código de pedaço bônus'}
                </button>
              )}

              {erro ? (
                <p className={estilo.erroCompra} role="alert">
                  {erro}
                </p>
              ) : null}

              <div className={estilo.pagarFixo}>
                <button type="submit" className={`${acesso.botao} ${estilo.pagarCartao}`} disabled={enviando} aria-busy={enviando}>
                  {enviando ? 'Gerando o PIX…' : `Pagar ${formatBRL(conta.centavos)} com PIX`}
                </button>
              </div>
            </div>
          </form>
        )}

        {!fechadas ? (
          <Link href={`/e/${slug}/desafios`} className={estilo.cartaoDesafios}>
            <span className={estilo.cartaoDesafiosTitulo}>Desafios da festa</span>
            <span className={estilo.cartaoDesafiosTexto}>
              Tire uma foto, apareça no telão e ganhe 1 pedaço bônus.
            </span>
          </Link>
        ) : null}
      </main>
    </div>
  );
}
