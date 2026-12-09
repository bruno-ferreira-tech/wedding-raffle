'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  confirmFakePayment,
  confirmFakePaymentByToken,
  fetchOrder,
  fetchOrderByToken,
  isFakePaymentProvider,
  type OrderResponse,
} from '@/lib/api';
import { Check, Copy } from 'lucide-react';
import { formatBRL, formatRaffleNumber } from '@/lib/money';
import { dataHoraBrasilia, pedacos } from '@/lib/texto';
import { useCopiar } from '@/lib/useCopiar';
import { SimboloFaixas } from '../_landing/AberturaMesa';
import acesso from '../_acesso/acesso.module.css';
import { Ornamento, convite } from '../_convite/Convite';
import estilo from './pedido.module.css';

/*
 * Pedido do convidado (guia/telas/pedido.md e escolhas.md): o PIX direto ao ponto
 * e, depois de pago, um canhoto de ingresso com o selo "Pago".
 * Consulta o servidor a cada 2 s só enquanto aguarda o pagamento e pausa com a aba oculta.
 */

const plural = pedacos;

function relogio(ms: number) {
  if (ms <= 0) return '00:00';
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function PedidoConvidado({
  orderToken,
  orderId,
  slug,
  token: tokenDaUrl,
  backHref,
  coupleNames,
}: {
  /** Token aleatório do pedido (URL padrão /pedido/<token>). */
  orderToken?: string;
  /** ID numérico legado (só funciona acompanhado de ?t=<token>). */
  orderId?: number;
  slug?: string;
  /** Segredo do pedido em links legados (?t=). Sem fallback local. */
  token?: string;
  backHref: string;
  coupleNames?: string;
}) {
  const [pedido, setPedido] = useState<OrderResponse | null>(null);
  const [falhaInicial, setFalhaInicial] = useState(false);
  const [semConexao, setSemConexao] = useState(false);
  const { copiado: chaveCopiada, copiar: copiarTexto } = useCopiar(3000);
  const copiado = chaveCopiada === 'pix';
  const [simulando, setSimulando] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const [anuncio, setAnuncio] = useState('');
  const titulo = useRef<HTMLHeadingElement>(null);
  const statusAnterior = useRef<string | null>(null);

  // Já carregou uma vez? Falha depois disso não tira o PIX da tela, só avisa
  const jaCarregou = useRef(false);
  const buscar = useCallback(async () => {
    try {
      const p = orderToken
        ? await fetchOrderByToken(orderToken, slug)
        : orderId !== undefined
          ? await fetchOrder(orderId, tokenDaUrl, slug)
          : null;
      if (!p) {
        setFalhaInicial(true);
        return;
      }
      jaCarregou.current = true;
      setPedido(p);
      setSemConexao(false);
      setFalhaInicial(false);
    } catch {
      if (jaCarregou.current) setSemConexao(true);
      else setFalhaInicial(true);
    }
  }, [orderToken, orderId, slug, tokenDaUrl]);

  useEffect(() => {
    void buscar();
  }, [buscar]);

  const aguardando = pedido?.status === 'pending';
  const vence = pedido?.expiresAt ? new Date(pedido.expiresAt).getTime() : null;
  const restante = vence ? vence - agora : null;
  const venceuAgora = aguardando && restante !== null && restante <= 0;
  const status = venceuAgora ? 'expired' : pedido?.status;

  // Enquanto aguarda: consulta a cada 2 s, pausa com a aba oculta e retoma ao voltar
  useEffect(() => {
    if (!aguardando) return;
    let id = window.setInterval(() => {
      if (!document.hidden) void buscar();
    }, 2000);
    const aoVoltar = () => {
      if (!document.hidden) void buscar();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      window.clearInterval(id);
      id = 0;
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [aguardando, buscar]);

  // Contagem de 1 em 1 s, só enquanto aguarda
  useEffect(() => {
    if (!aguardando) return;
    const id = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [aguardando]);

  // Mudou de estado: anuncia e leva o foco para o título novo
  useEffect(() => {
    if (!status) return;
    if (statusAnterior.current && statusAnterior.current !== status) {
      setAnuncio(
        status === 'paid' ? 'Pagamento confirmado.' : status === 'expired' ? 'O prazo do PIX acabou.' : 'O pedido mudou de estado.',
      );
      titulo.current?.focus();
    }
    statusAnterior.current = status;
  }, [status]);

  async function copiar() {
    if (!pedido?.pixCopyPaste) return;
    // O toast já é anunciado ao leitor de tela; não repete no aviso da página.
    await copiarTexto(pedido.pixCopyPaste, 'pix', {
      sucesso: 'Código PIX copiado. Agora é colar no app do banco.',
      falha: 'Não deu para copiar. Toque em “Ver o código” e copie à mão.',
    });
  }

  async function simular() {
    setSimulando(true);
    try {
      if (orderToken) {
        setPedido(await confirmFakePaymentByToken(orderToken, slug));
      } else if (orderId !== undefined) {
        setPedido(await confirmFakePayment(orderId, tokenDaUrl, slug));
      }
    } finally {
      setSimulando(false);
    }
  }

  const n = pedido?.numberIds.length ?? 0;
  // Pedidos antigos só dizem se teve bônus; os novos dizem quantos
  const gratis = pedido?.bonusCount ?? (pedido?.bonus ? 1 : 0);
  const pagoEm = pedido?.paidAt
    ? dataHoraBrasilia(pedido.paidAt)
    : null;

  return (
    <div className={acesso.pagina}>
      <header className={acesso.barra}>
        <Link href="/" className={acesso.marca} aria-label="Corta-Gravata, página inicial">
          <SimboloFaixas className={acesso.simbolo} />
          <span>Corta-Gravata</span>
        </Link>
        <p className={acesso.topoLink}>
          <Link href={backHref}>Voltar à festa</Link>
        </p>
      </header>

      {semConexao ? <p className={estilo.semConexao}>Sem conexão, tentando de novo. O código PIX continua valendo.</p> : null}

      <main className={estilo.coluna}>
        {!pedido && !falhaInicial ? (
          <div className={estilo.esqueleto} aria-busy="true" aria-label="Carregando o pedido">
            <span style={{ height: 36 }} />
            <span style={{ height: 96 }} />
            <span style={{ height: 280 }} />
          </div>
        ) : null}

        {!pedido && falhaInicial ? (
          <section className={estilo.bloco}>
            <h1 className={estilo.titulo}>Não conseguimos abrir o seu pedido.</h1>
            <p className={acesso.apoio}>Pode ser a conexão. Tente de novo em alguns segundos.</p>
            <button type="button" className={acesso.botao} onClick={() => void buscar()}>
              Tentar de novo
            </button>
          </section>
        ) : null}

        {pedido ? (
          <>
            <p className={estilo.linhaPedido}>
              Pedido {pedido.id} de {pedido.buyerName}
              {status === 'pending' ? <span className={estilo.etiqueta}>Aguardando pagamento</span> : null}
            </p>

            {status === 'pending' ? (
              <section className={estilo.bloco} aria-labelledby="pedido-titulo">
                <h1 id="pedido-titulo" ref={titulo} tabIndex={-1} className={estilo.titulo}>
                  Falta só o PIX.
                </h1>
                <p className={acesso.apoio}>
                  Pagamento de {plural(n)}
                  {gratis === 1 ? ', com 1 de graça pelo bônus do desafio' : gratis > 1 ? `, com ${gratis} de graça pelos bônus dos desafios` : ''}.
                </p>
                <div className={`${convite.papel} ${estilo.cartaoPix}`}>
                <p className={convite.sobrescrito}>valor do PIX</p>
                <p className={estilo.valorGrande}>{formatBRL(pedido.totalCents)}</p>
                <Ornamento largura={120} />

                <button type="button" className={acesso.botao} onClick={copiar} disabled={!pedido.pixCopyPaste}>
                  {copiado ? <Check aria-hidden="true" size={18} /> : <Copy aria-hidden="true" size={18} />}
                  {copiado ? 'Código copiado' : 'Copiar código PIX'}
                </button>
                <p className={estilo.instrucao}>Abra o app do banco, escolha PIX copia e cola e cole o código.</p>

                {restante !== null ? (
                  <p className={estilo.contagem} data-urgente={restante < 120000 ? '' : undefined}>
                    {restante < 120000 ? 'Falta pouco: o prazo termina em ' : 'Vale por mais '}
                    <strong>{relogio(restante)}</strong>
                  </p>
                ) : null}

                {pedido.pixQrBase64 ? (
                  <figure className={estilo.qr}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`data:image/png;base64,${pedido.pixQrBase64}`} alt="QR Code do PIX" width={208} height={208} />
                    <figcaption>Ou leia com outro celular</figcaption>
                  </figure>
                ) : null}

                {pedido.pixCopyPaste ? (
                  <details className={estilo.codigo}>
                    <summary>Ver o código</summary>
                    <code>{pedido.pixCopyPaste}</code>
                  </details>
                ) : null}
                </div>

                <Resumo pedido={pedido} />

                {isFakePaymentProvider(pedido.pixCopyPaste) ? (
                  <button type="button" className={estilo.simular} onClick={simular} disabled={simulando} aria-busy={simulando}>
                    {simulando ? 'Simulando…' : 'Simular PIX (teste)'}
                  </button>
                ) : null}
              </section>
            ) : null}

            {status === 'paid' ? (
              <section className={estilo.bloco} aria-labelledby="pedido-titulo">
                <div className={estilo.selo} aria-hidden="true">
                  <span>Pago</span>
                </div>
                <h1 id="pedido-titulo" ref={titulo} tabIndex={-1} className={estilo.titulo}>
                  Pagamento confirmado.
                </h1>
                <p className={acesso.apoio}>Seus pedaços já concorrem ao sorteio do prêmio.</p>

                {/* O canhoto: o comprovante tem a forma de um ingresso picotado */}
                <article className={`${convite.papel} ${estilo.canhoto}`} aria-label="Comprovante">
                  <div className={estilo.canhotoTopo}>
                    <span>Pedido {pedido.id}</span>
                    <span>{coupleNames ?? 'Corta-Gravata'}</span>
                  </div>
                  <Ornamento largura={140} />
                  <div className={estilo.canhotoCorpo}>
                    <p className={estilo.canhotoNome}>{pedido.buyerName}</p>
                    <ul className={estilo.chips}>
                      {pedido.numberIds.map((id) => (
                        <li key={id}>{formatRaffleNumber(id)}</li>
                      ))}
                    </ul>
                    <div className={estilo.canhotoLinha}>
                      <span>{plural(n)}</span>
                      <strong>{formatBRL(pedido.totalCents)}</strong>
                    </div>
                    {pagoEm ? <p className={estilo.canhotoData}>Pago em {pagoEm}</p> : null}
                  </div>
                </article>

                <div className={estilo.acoes}>
                  <Link href={backHref} className={estilo.botaoClaro}>
                    Voltar à festa
                  </Link>
                </div>
              </section>
            ) : null}

            {status === 'expired' || status === 'cancelled' ? (
              <section className={estilo.bloco} aria-labelledby="pedido-titulo">
                {status === 'expired' ? (
                  <div className={estilo.selo} data-apagado="" aria-hidden="true">
                    <span>Expirado</span>
                  </div>
                ) : null}
                <h1 id="pedido-titulo" ref={titulo} tabIndex={-1} className={estilo.titulo}>
                  {status === 'expired' ? 'O prazo do PIX acabou.' : 'Este pedido foi cancelado.'}
                </h1>
                <p className={acesso.apoio}>
                  {status === 'expired'
                    ? 'Os pedaços voltaram para a gravata e podem ter sido escolhidos por outra pessoa. Se você pagou nesse intervalo, fale com os noivos.'
                    : 'Você pode escolher outros pedaços quando quiser.'}
                </p>
                <Resumo pedido={pedido} apagado />
                <div className={estilo.acoes}>
                  <Link href={backHref} className={estilo.botaoClaro}>
                    Escolher pedaços de novo
                  </Link>
                </div>
              </section>
            ) : null}
          </>
        ) : null}

        <p className={estilo.somenteLeitor} aria-live="polite">
          {anuncio}
        </p>
      </main>
    </div>
  );
}

function Resumo({ pedido, apagado }: { pedido: OrderResponse; apagado?: boolean }) {
  return (
    <div className={estilo.resumo} data-apagado={apagado ? '' : undefined}>
      <div className={estilo.resumoTopo}>
        <span>{plural(pedido.numberIds.length)}</span>
        <strong>{formatBRL(pedido.totalCents)}</strong>
      </div>
      <ul className={estilo.chips}>
        {pedido.numberIds.map((id) => (
          <li key={id}>{formatRaffleNumber(id)}</li>
        ))}
      </ul>
    </div>
  );
}
