'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import {
  ApiError,
  drawDashboardEvent,
  fetchDashboardEvent,
  fetchDashboardEvents,
  fetchState,
  setDashboardSalesStatus,
  type DrawResult,
  type EventDetail,
  type StateSnapshot,
} from '@/lib/api';
import { avisar } from '@/lib/avisos';
import { formatRaffleNumber } from '@/lib/money';
import acesso from '../_acesso/acesso.module.css';
import { BarraPainel } from './BarraPainel';
import estilo from './painel.module.css';
import sorteio from './sorteio.module.css';

/*
 * Sorteio no painel (guia/telas/painel.md): três passos.
 * 1. Fechar as vendas (dá para reabrir; por isso não é vermelho).
 * 2. Sortear: pede confirmação, porque sortear não se desfaz.
 * 3. Resultado: os vencedores, na ordem.
 */

export function SorteioNoivos() {
  const router = useRouter();
  const [festa, setFesta] = useState<EventDetail | null>(null);
  const [estado, setEstado] = useState<StateSnapshot | null>(null);
  const [fase, setFase] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [premio, setPremio] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<DrawResult | null>(null);
  const [mudandoVendas, iniciarVendas] = useTransition();
  const [sorteando, iniciarSorteio] = useTransition();
  const confirmar = useRef<HTMLDialogElement>(null);

  const carregar = useCallback(async () => {
    try {
      const lista = await fetchDashboardEvents();
      if (lista.length === 0) {
        router.push('/dashboard');
        return;
      }
      const detalhe = await fetchDashboardEvent(lista[0].id);
      const est = await fetchState({ eventId: detalhe.id });
      setFesta(detalhe);
      setEstado(est);
      const feitos = est.drawResults.length;
      setPremio(detalhe.prizes[feitos]?.label ?? `${feitos + 1}º prêmio`);
      setFase('pronto');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push('/login');
        return;
      }
      setFase('erro');
    }
  }, [router]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function mudarVendas(fechar: boolean) {
    if (!festa) return;
    setErro(null);
    iniciarVendas(async () => {
      try {
        await setDashboardSalesStatus(festa.id, fechar ? 'closed' : 'open');
        avisar(fechar ? 'Vendas fechadas.' : 'Vendas reabertas.', fechar ? 'Ninguém compra mais até vocês reabrirem.' : undefined);
        await carregar();
      } catch (err) {
        setErro(err instanceof Error ? err.message : 'Não foi possível mudar as vendas agora.');
      }
    });
  }

  function sortear() {
    if (!festa) return;
    confirmar.current?.close();
    setErro(null);
    iniciarSorteio(async () => {
      try {
        const vencedor = await drawDashboardEvent(festa.id, premio.trim() || undefined);
        setUltimo(vencedor);
        avisar(`${vencedor.buyerName} ganhou!`, `${vencedor.prizeLabel} · pedaço ${formatRaffleNumber(vencedor.numberId)}`);
        await carregar();
      } catch (err) {
        setErro(err instanceof Error ? err.message : 'Não foi possível sortear agora.');
      }
    });
  }

  if (fase !== 'pronto' || !festa || !estado) {
    return (
      <div className={acesso.pagina}>
        <BarraPainel atual="sorteio" />
        <main className={estilo.estreita} aria-busy={fase === 'carregando'}>
          {fase === 'erro' ? (
            <>
              <h1 className={estilo.titulo}>Não conseguimos abrir o sorteio.</h1>
              <button type="button" className={acesso.botao} onClick={() => void carregar()}>
                Tentar de novo
              </button>
            </>
          ) : (
            <div className={estilo.esqueleto} style={{ height: 320 }} />
          )}
        </main>
      </div>
    );
  }

  const fechadas = estado.salesStatus === 'closed';
  const elegiveis = estado.counts.pago;
  const resultados = estado.drawResults;

  return (
    <div className={acesso.pagina}>
      <BarraPainel atual="sorteio" />
      <main className={sorteio.coluna}>
        <h1 className={estilo.titulo}>Sorteio</h1>
        <p className={acesso.apoio}>
          Concorrem só os pedaços pagos. Hoje são {elegiveis.toLocaleString('pt-BR')}.
        </p>

        <ol className={sorteio.passos}>
          {/* 1. Vendas */}
          <li className={sorteio.passo} data-feito={fechadas ? '' : undefined}>
            <span className={sorteio.numero} aria-hidden="true">
              {fechadas ? '✓' : 1}
            </span>
            <div className={sorteio.corpo}>
              <h2 className={estilo.secaoTitulo}>Fechar as vendas</h2>
              <p className={estilo.suave}>
                {fechadas
                  ? 'As vendas estão fechadas. Os convidados não compram mais pedaços.'
                  : 'Antes de sortear, fechem as vendas para ninguém comprar no meio do sorteio. Dá para reabrir.'}
              </p>
              <button
                type="button"
                className={fechadas ? estilo.botaoLinha : acesso.botao}
                disabled={mudandoVendas || (fechadas && resultados.length > 0)}
                onClick={() => mudarVendas(!fechadas)}
              >
                {mudandoVendas ? 'Mudando…' : fechadas ? 'Reabrir as vendas' : 'Fechar as vendas'}
              </button>
              {fechadas && resultados.length > 0 ? (
                <p className={estilo.suave}>Depois do primeiro vencedor, as vendas não reabrem.</p>
              ) : null}
            </div>
          </li>

          {/* 2. Sortear */}
          <li className={sorteio.passo} data-bloqueado={!fechadas ? '' : undefined}>
            <span className={sorteio.numero} aria-hidden="true">
              2
            </span>
            <div className={sorteio.corpo}>
              <h2 className={estilo.secaoTitulo}>Sortear</h2>
              <div className={acesso.campo}>
                <label htmlFor="sorteio-premio" className={acesso.rotulo}>
                  Prêmio deste sorteio
                </label>
                <input
                  id="sorteio-premio"
                  className={acesso.entrada}
                  value={premio}
                  disabled={!fechadas}
                  onChange={(e) => setPremio(e.target.value)}
                />
              </div>
              <button
                type="button"
                className={acesso.botao}
                disabled={!fechadas || elegiveis === 0 || sorteando}
                onClick={() => confirmar.current?.showModal()}
              >
                {sorteando ? 'Sorteando…' : 'Sortear o vencedor'}
              </button>
              {!fechadas ? <p className={estilo.suave}>Fechem as vendas primeiro.</p> : null}
              {fechadas && elegiveis === 0 ? <p className={estilo.suave}>Ainda não há pedaço pago para sortear.</p> : null}
            </div>
          </li>

          {/* 3. Resultado */}
          <li className={sorteio.passo} data-bloqueado={resultados.length === 0 ? '' : undefined}>
            <span className={sorteio.numero} aria-hidden="true">
              3
            </span>
            <div className={sorteio.corpo}>
              <h2 className={estilo.secaoTitulo}>Vencedores</h2>
              {ultimo ? (
                <div className={sorteio.vencedor} role="status">
                  <p className={estilo.rotulo}>{ultimo.prizeLabel}</p>
                  <p className={sorteio.vencedorNome}>{ultimo.buyerName}</p>
                  <p className={sorteio.vencedorPedaco}>pedaço {formatRaffleNumber(ultimo.numberId)}</p>
                </div>
              ) : null}
              {resultados.length === 0 ? (
                <p className={estilo.suave}>Os vencedores aparecem aqui e no telão.</p>
              ) : (
                <ol className={estilo.premios}>
                  {resultados.map((r) => (
                    <li key={`${r.prizeIndex}-${r.numberId}`}>
                      <span className={estilo.suave}>{r.prizeLabel}</span>
                      <span>
                        {r.buyerName} · pedaço {formatRaffleNumber(r.numberId)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </li>
        </ol>

        {erro ? (
          <p className={acesso.alerta} role="alert">
            {erro}
          </p>
        ) : null}

        <dialog ref={confirmar} className={estilo.dialogo} aria-labelledby="confirmar-titulo">
          <div className={estilo.dialogoCorpo}>
            <h2 id="confirmar-titulo" className={estilo.secaoTitulo}>
              Sortear agora?
            </h2>
            <p className={acesso.apoio}>
              Vai sortear “{premio.trim() || 'o prêmio'}” entre {elegiveis.toLocaleString('pt-BR')} pedaços pagos. O resultado fica
              registrado e não dá para desfazer.
            </p>
            <button type="button" className={acesso.botao} onClick={sortear}>
              Sortear
            </button>
            <button type="button" className={estilo.botaoLinha} onClick={() => confirmar.current?.close()}>
              Ainda não
            </button>
          </div>
        </dialog>
      </main>
    </div>
  );
}
