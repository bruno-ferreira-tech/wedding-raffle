'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import {
  checkBonusCode,
  ApiError,
  fetchNumberBoard,
  fetchPadrinhoPhotos,
  getEventsUrl,
  padrinhoMarkPaid,
  verifyPadrinhoPin,
  type EventPublicData,
  type NumberBoardCell,
} from '@/lib/api';
import { descreverFalha } from '@/lib/falha';
import { avisar } from '@/lib/avisos';
import { formatBRL, formatRaffleNumber } from '@/lib/money';
import { pedacos } from '@/lib/texto';
import { parseRealtimeEvent } from '@/lib/sse';
import { SimboloFaixas } from '../_landing/AberturaMesa';
import acesso from '../_acesso/acesso.module.css';
import { convite } from '../_convite/Convite';
import { codigoNaMensagem, normalizarCodigo } from '../_festa/desafios';
import { livresFora, sortearPedacos } from '../_festa/escolha';
import { BoasVindasPadrinho } from './BoasVindasPadrinho';
import { FotosPadrinho } from './FotosPadrinho';
import estilo from './padrinho.module.css';

/*
 * Modo padrinho (guia/telas/padrinho.md e escolhas.md): no celular, no salão, com uma mão.
 * PIN num campo de verdade (abre o teclado numérico do celular; no notebook, digita direto); depois três toques: quantos pedaços, quem pagou, "Recebi o dinheiro".
 * Os pedaços são escolhidos entre os livres. Recibo na hora e a aba "Hoje" com as vendas
 * deste celular. Fundo noite e linguagem das telas de acesso.
 */

/** bonus (sim ou não) é das vendas antigas guardadas no aparelho; bonusCount diz quantos. */
type Venda = { nome: string; pedacos: number[]; centavos: number; hora: string; bonus?: boolean; bonusCount?: number };

const bonusDaVenda = (v: Venda) => v.bonusCount ?? (v.bonus ? 1 : 0);
type Passo = 'pin' | 'quantidade' | 'nome' | 'recibo';

const ATALHOS = [1, 2, 5];
const plural = pedacos;

export function PadrinhoFesta({ event }: { event: EventPublicData }) {
  const slug = event.slug;
  const valor = event.ticketPriceCents;
  const chaveHoje = `padrinho-hoje-${slug}`;

  const [passo, setPasso] = useState<Passo>('pin');
  const [aba, setAba] = useState<'vender' | 'fotos' | 'hoje'>('vender');
  const [pendentes, setPendentes] = useState(0);
  const [versaoFotos, setVersaoFotos] = useState(0);
  const [pin, setPin] = useState('');
  const [erroPin, setErroPin] = useState<string | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [celulas, setCelulas] = useState<NumberBoardCell[] | null>(null);
  const [semConexao, setSemConexao] = useState(false);
  const [quantidade, setQuantidade] = useState(1);
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  // Pedaço bônus de desafio, também para quem paga em dinheiro
  const [abrindoBonus, setAbrindoBonus] = useState(false);
  const [codigo, setCodigo] = useState('');
  // Vários desafios cumpridos, uma venda só: cada código deixa 1 pedaço de graça
  const [bonus, setBonus] = useState<string[]>([]);
  const [respostaBonus, setRespostaBonus] = useState<string | null>(null);
  const [conferindo, setConferindo] = useState(false);
  const [recibo, setRecibo] = useState<Venda | null>(null);
  const [hoje, setHoje] = useState<Venda[]>([]);
  const [registrando, iniciar] = useTransition();
  const [vendas, setVendas] = useState(event.salesStatus);
  const fechadas = vendas === 'closed';
  const nomeRef = useRef<HTMLInputElement>(null);

  // Vendas deste celular sobrevivem a recarregar a página (o PIN não fica guardado)
  useEffect(() => {
    try {
      const salvo = sessionStorage.getItem(chaveHoje);
      if (salvo) setHoje(JSON.parse(salvo) as Venda[]);
    } catch {
      // sem armazenamento: a aba "Hoje" começa vazia
    }
  }, [chaveHoje]);

  const guardarHoje = (lista: Venda[]) => {
    setHoje(lista);
    try {
      sessionStorage.setItem(chaveHoje, JSON.stringify(lista));
    } catch {
      // sem armazenamento: segue só na memória
    }
  };

  const carregar = useCallback(async () => {
    const cels = await fetchNumberBoard({ slug });
    setCelulas(cels);
    setSemConexao(false);
  }, [slug]);

  useEffect(() => {
    if (passo === 'pin') return;
    void carregar().catch(() => setSemConexao(true));
    const es = new EventSource(getEventsUrl({ slug }));
    es.onopen = () => setSemConexao(false);
    es.onerror = () => setSemConexao(true);
    es.onmessage = (msg) => {
      const dado = parseRealtimeEvent(msg.data);
      if (dado && (dado.type === 'sale.completed' || dado.type === 'order.reserved' || dado.type === 'sales.updated')) {
        void carregar().catch(() => undefined);
      }
      // Os noivos fecharam ou reabriram as vendas no painel: a tela de venda acompanha na hora
      if (dado?.type === 'sales.updated') setVendas(dado.salesStatus);
      // Fotos dos desafios: o contador da aba e a lista acompanham ao vivo
      if (dado?.type === 'challenge.submitted') setPendentes(dado.pending);
      if (dado?.type === 'challenge.submitted' || dado?.type === 'challenge.approved' || dado?.type === 'challenge.removed') {
        setVersaoFotos((v) => v + 1);
      }
    };
    return () => es.close();
  }, [passo, carregar, slug]);

  // Quantas fotos esperam, para o contador da aba já aparecer depois do PIN
  const passouDoPin = passo !== 'pin';
  useEffect(() => {
    if (!passouDoPin || !pin) return;
    fetchPadrinhoPhotos(slug, pin)
      .then((d) => setPendentes(d.pending))
      .catch(() => undefined);
  }, [passouDoPin, pin, slug]);

  const pedirPinDeNovo = useCallback(() => {
    setPin('');
    setErroPin('Digitem o PIN de novo para continuar.');
    setPasso('pin');
  }, []);

  // PIN: confirma sozinho no quarto dígito
  async function verificar(completo: string) {
    setVerificando(true);
    setErroPin(null);
    try {
      await verifyPadrinhoPin(slug, completo);
      setPasso('quantidade');
    } catch (err) {
      setPin('');
      setErroPin(
        err instanceof ApiError && err.status === 429
          ? 'Muitas tentativas. Esperem um pouco e peçam o PIN aos noivos.'
          : 'PIN errado. Confiram com os noivos.',
      );
    } finally {
      setVerificando(false);
    }
  }

  // O campo do PIN: só números, até 4; confere sozinho no quarto dígito
  const campoPin = useRef<HTMLInputElement>(null);
  const [pinFocado, setPinFocado] = useState(false);
  function digitarPin(texto: string) {
    if (verificando) return;
    const novo = texto.replace(/\D/g, '').slice(0, 4);
    setPin(novo);
    if (novo.length === 4) void verificar(novo);
  }

  // No notebook (mouse), o campo já abre focado para digitar direto; no celular espera o toque,
  // para o teclado não cobrir a tela antes de a pessoa ver o que é
  useEffect(() => {
    if (passo === 'pin' && window.matchMedia('(pointer: fine)').matches) campoPin.current?.focus();
  }, [passo]);

  const livres = celulas ? livresFora(celulas, []).length : null;
  const maximo = Math.max(0, Math.min(50, livres ?? 50));
  // Cada bônus deixa 1 pedaço de graça e 1 pedaço é sempre pago: mesma regra do PIX
  const gratis = Math.max(0, Math.min(bonus.length, quantidade - 1));
  const centavos = (quantidade - gratis) * valor;
  const ultimosNomes = [...new Set(hoje.map((v) => v.nome))].slice(0, 3);

  async function conferirBonus() {
    const c = normalizarCodigo(codigo);
    if (!c) return setRespostaBonus('O código tem 6 letras.');
    if (bonus.includes(c)) return setRespostaBonus('Esse código já está nesta venda.');
    setConferindo(true);
    setRespostaBonus(null);
    try {
      const r = await checkBonusCode(slug, c);
      if (!r.valid) {
        setRespostaBonus('Esse código não vale: já foi usado ou não existe.');
        return;
      }
      setBonus((atuais) => [...atuais, c]);
      setAbrindoBonus(false);
      setCodigo('');
    } catch {
      setRespostaBonus('Sem conexão para conferir. Tentem de novo.');
    } finally {
      setConferindo(false);
    }
  }

  function tirarBonus(c: string) {
    setBonus((atuais) => atuais.filter((b) => b !== c));
    setCodigo('');
    setRespostaBonus(null);
  }

  function registrar() {
    if (!celulas) return;
    setErro(null);
    const pedacos = sortearPedacos(celulas, quantidade);
    if (pedacos.length < quantidade) {
      setErro(`Só restam ${plural(pedacos.length)}.`);
      return;
    }
    iniciar(async () => {
      try {
        const usarBonus = bonus.slice(0, gratis);
        await padrinhoMarkPaid(slug, {
          pin,
          buyerName: nome.trim(),
          numberIds: pedacos,
          bonusCodes: usarBonus.length > 0 ? usarBonus : undefined,
        });
        const venda: Venda = {
          nome: nome.trim(),
          pedacos,
          centavos: (pedacos.length - usarBonus.length) * valor,
          hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          bonus: usarBonus.length > 0,
          bonusCount: usarBonus.length,
        };
        guardarHoje([venda, ...hoje]);
        setRecibo(venda);
        setPasso('recibo');
        avisar(
          usarBonus.length === 0
            ? 'Venda registrada.'
            : usarBonus.length === 1
              ? 'Venda registrada com bônus.'
              : `Venda registrada com ${usarBonus.length} bônus.`,
          `${venda.nome} · ${formatBRL(venda.centavos)}`,
        );
        setBonus([]);
        void carregar().catch(() => undefined);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setPin('');
          setErroPin('Digitem o PIN de novo para continuar. A venda não foi registrada.');
          setPasso('pin');
          return;
        }
        // Bônus usado por outra pessoa no meio do caminho: sai o que a API citou e pede para registrar de novo
        if (err instanceof ApiError && (err.status === 409 || err.status === 400) && /bônus/i.test(err.message)) {
          const usado = codigoNaMensagem(err.message);
          setBonus((atuais) => (usado ? atuais.filter((c) => c !== usado) : []));
          setErro('Um bônus já tinha sido usado e saiu da venda. O total foi refeito; toquem em "Recebi o dinheiro" de novo.');
          return;
        }
        // A API usa 409 tanto para "vendas encerradas" quanto para pedaço já vendido: a mensagem separa os dois
        if (err instanceof ApiError && err.status === 409 && /encerrad/i.test(err.message)) {
          setVendas('closed');
          setErro('A venda não foi registrada.');
          return;
        }
        if (err instanceof ApiError && err.status === 409) {
          setErro('Alguém comprou um desses pedaços agora. Toquem de novo para registrar com outros.');
          void carregar().catch(() => undefined);
          return;
        }
        setErro(descreverFalha(err, 'Nada foi registrado.'));
      }
    });
  }

  function novaVenda() {
    setQuantidade(1);
    setNome('');
    setBonus([]);
    setCodigo('');
    setRespostaBonus(null);
    setAbrindoBonus(false);
    setRecibo(null);
    setErro(null);
    setPasso('quantidade');
  }

  const totalHoje = hoje.reduce((s, v) => s + v.centavos, 0);

  const conteudoHoje = (
    <>
      <p className={estilo.totalHoje}>{formatBRL(totalHoje)}</p>
      <p className={acesso.apoio}>recebidos em dinheiro neste aparelho</p>
      {hoje.length === 0 ? (
        <p className={estilo.vazio}>Nenhuma venda ainda. Boa festa!</p>
      ) : (
        <ul className={estilo.historico}>
          {hoje.map((v, i) => (
            <li key={i}>
              <div>
                <p>{v.nome}</p>
                <p className={estilo.suave}>
                  {v.pedacos.map(formatRaffleNumber).join(', ')} · {v.hora}
                  {bonusDaVenda(v) > 0 ? ` · ${bonusDaVenda(v)} bônus` : ''}
                </p>
              </div>
              <strong>{formatBRL(v.centavos)}</strong>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <div className={`${acesso.pagina} ${estilo.pagina}`}>
      <BoasVindasPadrinho slug={slug} ativo={passo !== 'pin'} />
      <header className={estilo.barra}>
        <Link href="/" className={acesso.marca} aria-label="Corta-Gravata, página inicial">
          <SimboloFaixas className={acesso.simbolo} />
        </Link>
        <span className={estilo.casal}>{event.coupleNames}</span>
        {passo === 'pin' ? (
          <span />
        ) : (
          // Sem conexão o aviso de reconectar vem primeiro: a tela pode estar atrasada
          <span
            className={estilo.conexao}
            data-off={semConexao ? '' : undefined}
            data-fechada={!semConexao && fechadas ? '' : undefined}
          >
            {semConexao ? 'Reconectando' : fechadas ? 'Vendas encerradas' : 'Vendas abertas'}
          </span>
        )}
      </header>

      {passo === 'pin' ? (
        <main className={estilo.coluna}>
          <h1 className={estilo.titulo}>Modo padrinho</h1>
          <p className={acesso.apoio}>Digitem o PIN que os noivos passaram.</p>
          {/* Um campo só, por cima das quatro linhas: tocar abre o teclado numérico do celular */}
          <label className={estilo.caixasPin} data-erro={erroPin ? '' : undefined}>
            <span className={estilo.somenteLeitor}>PIN de 4 números</span>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={estilo.caixaPin}
                data-cheia={i < pin.length ? '' : undefined}
                data-atual={pinFocado && i === Math.min(pin.length, 3) ? '' : undefined}
                aria-hidden="true"
              >
                {i < pin.length ? '•' : ''}
              </span>
            ))}
            <input
              ref={campoPin}
              className={estilo.campoPin}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              enterKeyHint="done"
              maxLength={4}
              value={pin}
              disabled={verificando}
              onChange={(e) => digitarPin(e.target.value)}
              onFocus={() => setPinFocado(true)}
              onBlur={() => setPinFocado(false)}
            />
          </label>
          <p className={estilo.mensagemPin} role={erroPin ? 'alert' : undefined}>
            {verificando ? 'Conferindo…' : erroPin ?? (pinFocado ? '' : 'Toquem nas linhas ou digitem o PIN.')}
          </p>
        </main>
      ) : aba === 'fotos' ? (
        <FotosPadrinho
          slug={slug}
          pin={pin}
          versao={versaoFotos}
          onPendentes={setPendentes}
          onPinInvalido={pedirPinDeNovo}
        />
      ) : aba === 'hoje' ? (
        <main className={estilo.coluna}>
          <h1 className={estilo.titulo}>Hoje</h1>
          {conteudoHoje}
        </main>
      ) : (
        // No notebook a venda ganha ao lado o caixa do dia, sempre à vista (no celular fica na aba "Hoje")
        <div className={estilo.mesa}>
          {fechadas && passo !== 'recibo' ? (
            <main className={estilo.coluna}>
              <h1 className={estilo.titulo}>As vendas foram encerradas.</h1>
              <p className={acesso.apoio}>
                Os noivos fecharam as vendas para o sorteio, então não dá mais para registrar pedaços em dinheiro. Se
                alguém acabou de entregar dinheiro, devolvam ou avisem os noivos.
              </p>
              {erro ? (
                <p className={acesso.alerta} role="alert">
                  {erro}
                </p>
              ) : null}
            </main>
          ) : passo === 'quantidade' ? (
        <main className={estilo.coluna}>
          <p className={estilo.valorCada}>{formatBRL(valor)} cada</p>
          {livres === 0 ? (
            <h1 className={estilo.titulo}>Todos os pedaços foram vendidos.</h1>
          ) : (
            <>
              <h1 className={estilo.somenteLeitor}>Quantos pedaços</h1>
              <div className={estilo.seletor}>
                <button
                  type="button"
                  className={estilo.botaoGrande}
                  aria-label="Um pedaço a menos"
                  disabled={quantidade <= 1}
                  onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <p className={estilo.quantidade} aria-live="polite">
                  {quantidade}
                  <span className={estilo.somenteLeitor}> {quantidade === 1 ? 'pedaço' : 'pedaços'}, {formatBRL(centavos)}</span>
                </p>
                <button
                  type="button"
                  className={estilo.botaoGrande}
                  aria-label="Um pedaço a mais"
                  disabled={quantidade >= maximo}
                  onClick={() => setQuantidade((q) => Math.min(maximo, q + 1))}
                >
                  +
                </button>
              </div>
              <div className={estilo.atalhos}>
                {ATALHOS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={estilo.atalho}
                    disabled={quantidade + n > maximo}
                    onClick={() => setQuantidade((q) => Math.min(maximo, q + n))}
                  >
                    +{n}
                  </button>
                ))}
              </div>
              <p className={estilo.total}>{formatBRL(centavos)}</p>
              {livres !== null ? <p className={estilo.suave}>restam {plural(livres)}</p> : null}
            </>
          )}
          <div className={estilo.rodape}>
            <button
              type="button"
              className={estilo.principal}
              disabled={!livres}
              onClick={() => {
                setPasso('nome');
                window.setTimeout(() => nomeRef.current?.focus(), 50);
              }}
            >
              <span>Continuar</span>
              <span className={estilo.canhoto}>{plural(quantidade)}</span>
            </button>
          </div>
        </main>
          ) : passo === 'nome' ? (
        <main className={estilo.coluna}>
          <p className={estilo.valorCada}>
            {plural(quantidade)}, {formatBRL(centavos)}
            {gratis > 0 ? ` com ${gratis} de bônus` : ''}
          </p>
          <h1 className={estilo.titulo}>Quem está pagando?</h1>
          <div className={acesso.campo}>
            <label htmlFor="padrinho-nome" className={acesso.rotulo}>
              Nome
            </label>
            <input
              id="padrinho-nome"
              ref={nomeRef}
              className={`${acesso.entrada} ${estilo.entradaGrande}`}
              maxLength={40}
              autoCapitalize="words"
              enterKeyHint="done"
              autoComplete="off"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          {ultimosNomes.length > 0 ? (
            <div className={estilo.ultimos}>
              {ultimosNomes.map((n) => (
                <button key={n} type="button" className={estilo.atalho} onClick={() => setNome(n)}>
                  {n}
                </button>
              ))}
            </div>
          ) : null}
          <div className={estilo.bonus}>
            {bonus.map((c, i) => (
              <p key={c} className={estilo.bonusOk} role="status">
                <span>
                  Bônus <strong>{c}</strong>: {i < gratis ? '1 pedaço sai de graça.' : `vale com ${i + 2} pedaços ou mais.`}
                </span>
                <button type="button" className={estilo.linkBonus} onClick={() => tirarBonus(c)}>
                  Tirar
                </button>
              </p>
            ))}
            {abrindoBonus ? (
              <div className={estilo.codigoBonus}>
                <input
                  className={acesso.entrada}
                  aria-label="Código do pedaço bônus"
                  placeholder="Código de 6 letras"
                  autoCapitalize="characters"
                  autoComplete="off"
                  maxLength={6}
                  value={codigo}
                  onChange={(e) => {
                    setCodigo(e.target.value.toUpperCase());
                    setRespostaBonus(null);
                  }}
                />
                <button type="button" className={estilo.atalho} disabled={conferindo} onClick={() => void conferirBonus()}>
                  {conferindo ? 'Conferindo…' : 'Usar'}
                </button>
                {respostaBonus ? (
                  <p className={estilo.respostaBonus} role="status">
                    {respostaBonus}
                  </p>
                ) : null}
              </div>
            ) : (
              <button type="button" className={estilo.linkBonus} onClick={() => setAbrindoBonus(true)}>
                {bonus.length > 0 ? 'Tem outro código de bônus?' : 'O convidado tem um código de bônus?'}
              </button>
            )}
          </div>
          {erro ? (
            <p className={acesso.alerta} role="alert">
              {erro}
            </p>
          ) : null}
          <div className={estilo.rodape}>
            {!nome.trim() ? <p className={estilo.suave}>Falta o nome.</p> : null}
            <button
              type="button"
              className={estilo.principal}
              disabled={!nome.trim() || registrando || semConexao}
              onClick={registrar}
            >
              <span>{registrando ? 'Registrando…' : 'Recebi o dinheiro'}</span>
              <span className={estilo.canhoto}>{formatBRL(centavos)}</span>
            </button>
            <button type="button" className={estilo.voltar} onClick={() => setPasso('quantidade')}>
              Voltar
            </button>
          </div>
        </main>
          ) : recibo ? (
        <main className={estilo.coluna} aria-live="polite">
          <div className={estilo.recibo}>
            <span className={estilo.check} aria-hidden="true">
              ✓
            </span>
            <h1 className={estilo.titulo}>Registrado!</h1>
            <p className={estilo.reciboNome}>{recibo.nome}</p>
            <p className={estilo.reciboPedacos}>{recibo.pedacos.map(formatRaffleNumber).join(', ')}</p>
            <p className={estilo.total}>{formatBRL(recibo.centavos)}</p>
            {bonusDaVenda(recibo) === 1 ? <p className={estilo.suave}>com 1 pedaço bônus de desafio</p> : null}
            {bonusDaVenda(recibo) > 1 ? (
              <p className={estilo.suave}>com {bonusDaVenda(recibo)} pedaços bônus de desafio</p>
            ) : null}
            <p className={estilo.suave}>às {recibo.hora}</p>
          </div>
          <div className={estilo.rodape}>
            <button type="button" className={estilo.principal} onClick={novaVenda}>
              <span>Nova venda</span>
            </button>
          </div>
        </main>
          ) : null}
          <aside className={`${convite.papel} ${estilo.ladoHoje}`} aria-label="Vendas de hoje">
            <p className={convite.sobrescrito}>recebido em dinheiro hoje</p>
            {conteudoHoje}
          </aside>
        </div>
      )}

      {passo !== 'pin' ? (
        <nav className={estilo.abas} aria-label="Modo padrinho">
          <button type="button" aria-current={aba === 'vender' ? 'page' : undefined} onClick={() => setAba('vender')}>
            Vender
          </button>
          <button type="button" aria-current={aba === 'fotos' ? 'page' : undefined} onClick={() => setAba('fotos')}>
            Fotos
            {pendentes > 0 ? (
              <span className={estilo.selo} aria-label={`${pendentes} esperando`}>
                {pendentes}
              </span>
            ) : null}
          </button>
          <button type="button" data-aba="hoje" aria-current={aba === 'hoje' ? 'page' : undefined} onClick={() => setAba('hoje')}>
            Hoje {hoje.length > 0 ? `(${hoje.length})` : ''}
          </button>
        </nav>
      ) : null}
    </div>
  );
}
