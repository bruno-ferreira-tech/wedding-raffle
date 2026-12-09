'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useRef, useState, useTransition } from 'react';
import {
  ApiError,
  createDashboardEvent,
  fetchDashboardEvent,
  fetchDashboardEvents,
  fetchEventBalance,
  fetchMe,
  fetchState,
  getEventsUrl,
  listEventPayouts,
  requestEventPayout,
  type BalanceSummary,
  type EventDetail,
  type Payout,
  type StateSnapshot,
  type User,
} from '@/lib/api';
import { formatBRL, formatRaffleNumber, formatReais, parseBRLToCents } from '@/lib/money';
import { atributosChavePix } from '@/lib/pix';
import { parseRealtimeEvent } from '@/lib/sse';
import { useCopiar } from '@/lib/useCopiar';
import { avisar } from '@/lib/avisos';
import acesso from '../_acesso/acesso.module.css';
import { Casal, Ornamento, convite } from '../_convite/Convite';
import { TAMANHOS, VALORES_SUGERIDOS, erroDoPin } from '../_acesso/regras';
import estilo from './painel.module.css';
import { BarraPainel } from './BarraPainel';
import { ProximosPassos } from './ProximosPassos';

/*
 * Painel dos noivos (guia/telas/painel.md e escolhas.md): fundo noite; o telão em miniatura
 * com os números reais da festa ao lado da carteira (saldo e "Sacar por PIX");
 * números do dia, links para convidados, telão e padrinhos, prêmios e saques.
 * Sem festa: formulário curto para criar a gravata (nunca mais o PIN 1234 automático).
 * Falha de carga: mensagem e "Tentar de novo" (nunca um saldo de R$ 0,00 falso).
 */

const TIPOS_DE_CHAVE = [
  { id: 'cpf', nome: 'CPF', exemplo: '000.000.000-00' },
  { id: 'cnpj', nome: 'CNPJ', exemplo: '00.000.000/0000-00' },
  { id: 'email', nome: 'E-mail', exemplo: 'voces@exemplo.com' },
  { id: 'phone', nome: 'Telefone', exemplo: '(11) 99999-9999' },
  { id: 'random', nome: 'Aleatória', exemplo: 'Chave aleatória' },
];

const centavos = parseBRLToCents;

export function PainelNoivos() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<User | null>(null);
  const [festa, setFesta] = useState<EventDetail | null>(null);
  const [saldo, setSaldo] = useState<BalanceSummary | null>(null);
  const [estado, setEstado] = useState<StateSnapshot | null>(null);
  const [saques, setSaques] = useState<Payout[]>([]);
  const [fase, setFase] = useState<'carregando' | 'pronto' | 'sem-festa' | 'erro'>('carregando');
  const { copiado, copiar: copiarTexto } = useCopiar();

  const carregar = useCallback(async () => {
    try {
      const eu = await fetchMe();
      setUsuario(eu.user);
      const lista = await fetchDashboardEvents();
      if (lista.length === 0) {
        setFase('sem-festa');
        return;
      }
      const detalhe = await fetchDashboardEvent(lista[0].id);
      const [bal, hist, est] = await Promise.all([
        fetchEventBalance(detalhe.id),
        listEventPayouts(detalhe.id),
        fetchState({ eventId: detalhe.id }),
      ]);
      setFesta(detalhe);
      setSaldo(bal);
      setSaques(hist);
      setEstado(est);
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

  // Ao vivo: cada venda atualiza o telão e a carteira
  const festaId = festa?.id;
  useEffect(() => {
    if (!festaId) return;
    const es = new EventSource(getEventsUrl({ eventId: festaId }));
    es.onmessage = (msg) => {
      const dado = parseRealtimeEvent(msg.data);
      if (dado && (dado.type === 'sale.completed' || dado.type === 'order.reserved' || dado.type === 'sales.updated')) {
        void Promise.all([fetchState({ eventId: festaId }), fetchEventBalance(festaId)])
          .then(([est, bal]) => {
            setEstado(est);
            setSaldo(bal);
          })
          .catch(() => undefined);
      }
    };
    return () => es.close();
  }, [festaId]);

  function copiar(texto: string, nome: string) {
    void copiarTexto(texto, nome, { sucesso: 'Link copiado.', falha: 'Não deu para copiar. Toquem em "Abrir" e copiem da barra de endereço.' });
  }

  const barra = <BarraPainel atual="geral" />;

  if (fase === 'carregando') {
    return (
      <div className={acesso.pagina}>
        {barra}
        <main className={estilo.grade} aria-busy="true" aria-label="Carregando o painel">
          <div className={estilo.esqueleto} style={{ height: 380 }} />
          <div className={estilo.esqueleto} style={{ height: 380 }} />
        </main>
      </div>
    );
  }

  if (fase === 'erro') {
    return (
      <div className={acesso.pagina}>
        {barra}
        <main className={estilo.estreita}>
          <h1 className={estilo.titulo}>Não conseguimos carregar o painel.</h1>
          <p className={acesso.apoio}>O saldo e as vendas não foram lidos agora. Nada mudou na conta de vocês.</p>
          <button type="button" className={acesso.botao} onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </main>
      </div>
    );
  }

  if (fase === 'sem-festa') {
    return (
      <div className={acesso.pagina}>
        {barra}
        <CriarGravata nomeSugerido={usuario?.name ?? ''} aoCriar={() => void carregar()} />
      </div>
    );
  }

  if (!festa || !saldo || !estado) return null;

  const total = festa.totalNumbers;
  const vendidos = estado.counts.pago;
  const origem = typeof window !== 'undefined' ? window.location.origin : '';
  const links = [
    { id: 'convidados', nome: 'Para os convidados', descricao: 'O QR Code das mesas abre este link.', url: `${origem}/e/${festa.slug}` },
    { id: 'telao', nome: 'Para o telão', descricao: 'Abram no notebook ligado ao projetor.', url: `${origem}/e/${festa.slug}/telao` },
    { id: 'padrinhos', nome: 'Para os padrinhos', descricao: 'Registram quem paga em dinheiro, com o PIN.', url: `${origem}/e/${festa.slug}/padrinho` },
  ];

  return (
    <div className={acesso.pagina}>
      {barra}
      <main className={estilo.conteudo}>
        <div className={estilo.cabecalho}>
          <div>
            {/* Sem o nome da conta: ele vem do cadastro e não é editável; o do casal, logo abaixo, é */}
            <p className={convite.sobrescrito}>Olá! O corte da gravata de</p>
            <h1 className={estilo.titulo}>
              <Casal nomes={festa.coupleNames} />
            </h1>
          </div>
          <span className={estilo.situacao} data-fechada={festa.salesStatus === 'closed' ? '' : undefined}>
            {festa.salesStatus === 'closed' ? 'Vendas fechadas para o sorteio' : 'Vendas abertas'}
          </span>
        </div>

        <ProximosPassos festa={festa} />

        <div className={estilo.grade}>
          {/* O telão em miniatura, com os números reais */}
          <figure className={estilo.tela} aria-label="Telão da festa agora">
            <div className={estilo.telaTopo}>
              <span>{festa.coupleNames}</span>
              <span className={estilo.aoVivo} data-fechada={festa.salesStatus === 'closed' ? '' : undefined}>
                {festa.salesStatus === 'closed' ? 'Vendas encerradas' : 'Vendas abertas'}
              </span>
            </div>
            <div className={estilo.telaCentro}>
              <p className={estilo.telaRotulo}>arrecadado no corte da gravata</p>
              <p className={estilo.telaTotal}>{formatBRL(estado.arrecadadoCents)}</p>
              <Ornamento largura={150} />
              <p className={estilo.telaContagem}>
                {vendidos.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')} pedaços cortados
              </p>
            </div>
            {estado.recentSales.length > 0 ? (
              <ul className={estilo.compras} aria-label="Últimos PIX">
                {estado.recentSales.slice(0, 4).map((v) => (
                  <li key={`${v.numberId}-${v.updatedAt}`}>
                    <span>{v.buyerName}</span>
                    <span className={estilo.suave}>pedaço {formatRaffleNumber(v.numberId)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={estilo.vazio}>Os PIX aparecem aqui assim que os convidados começarem a comprar.</p>
            )}
          </figure>

          {/* A carteira */}
          <section className={`${convite.papel} ${estilo.carteira}`} aria-labelledby="carteira-titulo">
            <p id="carteira-titulo" className={convite.sobrescrito}>
              saldo para sacar
            </p>
            <p className={estilo.saldo}>{formatBRL(saldo.availableBalanceCents)}</p>
            <Saque festa={festa} saldo={saldo} aoSacar={() => void carregar()} />
            <dl className={estilo.contas}>
              <div>
                <dt>Arrecadado</dt>
                <dd>{formatBRL(saldo.grossRevenueCents)}</dd>
              </div>
              <div>
                <dt>Taxa do Corta-Gravata, {saldo.platformFeePercent.toLocaleString('pt-BR')}%</dt>
                <dd>− {formatBRL(saldo.platformFeeCents)}</dd>
              </div>
              <div>
                <dt>Já transferido</dt>
                <dd>{formatBRL(saldo.totalWithdrawnCents)}</dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Números do dia */}
        <section className={estilo.numeros} aria-label="Números da festa">
          <div>
            <p className={estilo.rotulo}>Pedaços vendidos</p>
            <p className={estilo.numero}>{vendidos.toLocaleString('pt-BR')}</p>
            <p className={estilo.suave}>{total ? Math.round((vendidos / total) * 100) : 0}% da gravata</p>
          </div>
          <div>
            <p className={estilo.rotulo}>Reservados agora</p>
            <p className={estilo.numero}>{estado.counts.reservado.toLocaleString('pt-BR')}</p>
            <p className={estilo.suave}>aguardando o PIX</p>
          </div>
          <div>
            <p className={estilo.rotulo}>Livres</p>
            <p className={estilo.numero}>{estado.counts.disponivel.toLocaleString('pt-BR')}</p>
            <p className={estilo.suave}>de {formatBRL(festa.ticketPriceCents)} cada</p>
          </div>
        </section>

        {/* Links */}
        <section className={estilo.secao} aria-labelledby="links-titulo">
          <h2 id="links-titulo" className={estilo.secaoTitulo}>
            Os links da festa
          </h2>
          <ul className={estilo.links}>
            {links.map((l, i) => (
              <li key={l.id} className={estilo.link} data-principal={i === 0 ? '' : undefined}>
                <div>
                  <p className={estilo.linkNome}>{l.nome}</p>
                  <p className={estilo.suave}>{l.descricao}</p>
                  <p className={estilo.url}>{l.url}</p>
                </div>
                <div className={estilo.linkAcoes}>
                  <button type="button" className={estilo.botaoLinha} onClick={() => copiar(l.url, l.id)}>
                    {copiado === l.id ? 'Copiado ✓' : 'Copiar'}
                  </button>
                  <a className={estilo.botaoLinha} href={l.url} target="_blank" rel="noopener noreferrer">
                    Abrir
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className={estilo.duasColunas}>
          {/* Prêmios */}
          <section className={estilo.secao} aria-labelledby="premios-titulo">
            <h2 id="premios-titulo" className={estilo.secaoTitulo}>
              Prêmio do sorteio
            </h2>
            {festa.prizes.length > 0 ? (
              <ol className={estilo.premios}>
                {festa.prizes.map((p, i) => (
                  <li key={p.prizeIndex ?? i}>
                    <span className={estilo.suave}>{i === 0 ? 'Principal' : `${i + 1}º`}</span>
                    {p.label}
                  </li>
                ))}
              </ol>
            ) : (
              <p className={estilo.vazio}>Nenhum prêmio ainda. Um prêmio anima os convidados a comprar mais pedaços.</p>
            )}
            <Link href="/dashboard/configurar" className={estilo.botaoLinha}>
              {festa.prizes.length > 0 ? 'Mudar prêmios' : 'Cadastrar prêmio'}
            </Link>
          </section>

          {/* Saques */}
          <section className={estilo.secao} aria-labelledby="saques-titulo">
            <h2 id="saques-titulo" className={estilo.secaoTitulo}>
              Saques
            </h2>
            {saques.length === 0 ? (
              <p className={estilo.vazio}>Nenhum saque ainda.</p>
            ) : (
              <ul className={estilo.saques}>
                {saques.map((s) => (
                  <li key={s.id}>
                    <div>
                      <p>{formatBRL(s.amountCents)}</p>
                      <p className={estilo.suave}>
                        {new Date(s.createdAt).toLocaleDateString('pt-BR')} · chave {s.pixKey}
                      </p>
                    </div>
                    <span className={estilo.situacaoSaque}>{s.status === 'completed' ? 'Transferido' : 'Em andamento'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

/** Saque por PIX num diálogo nativo (foco preso, Esc fecha, título ligado). */
function Saque({ festa, saldo, aoSacar }: { festa: EventDetail; saldo: BalanceSummary; aoSacar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [tipo, setTipo] = useState(saldo.pixKeyType || festa.pixKeyType || 'cpf');
  const [chave, setChave] = useState(saldo.pixKey || festa.pixKey || '');
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const disponivel = saldo.availableBalanceCents;
  const pedido = valor ? centavos(valor) : disponivel;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!chave.trim()) return setErro('Informem a chave PIX.');
    if (pedido <= 0 || pedido > disponivel) return setErro(`O valor vai de ${formatBRL(1)} até ${formatBRL(disponivel)}.`);
    iniciar(async () => {
      try {
        await requestEventPayout(festa.id, { amountCents: valor ? pedido : undefined, pixKey: chave.trim(), pixKeyType: tipo });
        dialogo.current?.close();
        setValor('');
        avisar('Saque pedido.', `${formatBRL(pedido)} para a chave final ${chave.trim().slice(-4)}.`);
        aoSacar();
      } catch (err) {
        setErro(err instanceof Error ? err.message : 'Não foi possível pedir o saque agora.');
      }
    });
  }

  return (
    <>
      <button
        type="button"
        className={acesso.botao}
        disabled={disponivel <= 0}
        onClick={() => dialogo.current?.showModal()}
      >
        Sacar por PIX
      </button>
      {disponivel <= 0 ? <p className={estilo.suave}>O saldo aparece aqui quando o primeiro PIX for confirmado.</p> : null}

      <dialog ref={dialogo} className={estilo.dialogo} aria-labelledby="saque-titulo">
        <form onSubmit={enviar} className={estilo.dialogoCorpo}>
          <div className={estilo.dialogoTopo}>
            <h2 id="saque-titulo" className={estilo.secaoTitulo}>
              Sacar por PIX
            </h2>
            <button type="button" className={estilo.fechar} aria-label="Fechar" onClick={() => dialogo.current?.close()}>
              ×
            </button>
          </div>
          <p className={estilo.rotulo}>Disponível</p>
          <p className={estilo.saldoDialogo}>{formatBRL(disponivel)}</p>

          <fieldset className={acesso.campo}>
            <legend className={acesso.rotulo}>Tipo de chave</legend>
            <div className={acesso.segmentos}>
              {TIPOS_DE_CHAVE.map((t) => (
                <button key={t.id} type="button" className={acesso.segmento} aria-pressed={tipo === t.id} onClick={() => setTipo(t.id)}>
                  {t.nome}
                </button>
              ))}
            </div>
          </fieldset>
          <div className={acesso.campo}>
            <label htmlFor="saque-chave" className={acesso.rotulo}>
              Chave PIX
            </label>
            <input
              id="saque-chave"
              className={acesso.entrada}
              {...atributosChavePix(tipo)}
              value={chave}
              placeholder={TIPOS_DE_CHAVE.find((t) => t.id === tipo)?.exemplo}
              onChange={(e) => setChave(e.target.value)}
            />
          </div>
          <div className={acesso.campo}>
            <label htmlFor="saque-valor" className={acesso.rotulo}>
              Valor
            </label>
            <div className={estilo.valorLinha}>
              <input
                id="saque-valor"
                className={acesso.entrada}
                inputMode="decimal"
                placeholder={formatReais(disponivel)}
                value={valor}
                onChange={(e) => setValor(e.target.value.replace(/[^\d,.]/g, ''))}
              />
              <button type="button" className={estilo.botaoLinha} onClick={() => setValor('')}>
                Tudo
              </button>
            </div>
            <p className={acesso.dica}>Em branco, saca o saldo todo.</p>
          </div>

          {erro ? (
            <p className={acesso.alerta} role="alert">
              {erro}
            </p>
          ) : null}

          <button type="submit" className={acesso.botao} disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Pedindo o saque…' : `Transferir ${formatBRL(pedido > 0 ? pedido : 0)}`}
          </button>
        </form>
      </dialog>
    </>
  );
}

/** Painel sem festa: o casal cria a gravata com valor, tamanho e PIN próprios. */
function CriarGravata({ nomeSugerido, aoCriar }: { nomeSugerido: string; aoCriar: () => void }) {
  const [casal, setCasal] = useState(nomeSugerido);
  const [valor, setValor] = useState<number>(20);
  const [tamanho, setTamanho] = useState<number>(500);
  const [pin, setPin] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  function criar(e: FormEvent) {
    e.preventDefault();
    if (!casal.trim()) return setErro('Escrevam o nome de vocês dois.');
    const ep = erroDoPin(pin);
    if (ep) return setErro(ep);
    setErro(null);
    iniciar(async () => {
      try {
        await createDashboardEvent({
          coupleNames: casal.trim(),
          title: `Casamento de ${casal.trim()}`,
          ticketPriceCents: valor * 100,
          totalNumbers: tamanho,
          themeId: 'champagne-navy',
          padrinhoPin: pin,
        });
        aoCriar();
      } catch (err) {
        setErro(err instanceof Error ? err.message : 'Não foi possível criar a gravata agora.');
      }
    });
  }

  return (
    <main className={estilo.estreita}>
      <h1 className={estilo.titulo}>Falta criar a gravata de vocês.</h1>
      <p className={acesso.apoio}>Escolham o valor, o tamanho e o PIN dos padrinhos. Dá para mudar depois em “A festa”.</p>
      <form onSubmit={criar} className={acesso.campos}>
        <div className={acesso.campo}>
          <label htmlFor="criar-casal" className={acesso.rotulo}>
            Nomes do casal
          </label>
          <input id="criar-casal" className={acesso.entrada} value={casal} onChange={(e) => setCasal(e.target.value)} />
        </div>
        <fieldset className={acesso.campo}>
          <legend className={acesso.rotulo}>Valor de cada pedaço</legend>
          <div className={acesso.segmentos}>
            {VALORES_SUGERIDOS.map((v) => (
              <button key={v} type="button" className={acesso.segmento} aria-pressed={valor === v} onClick={() => setValor(v)}>
                R$ {v}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className={acesso.campo}>
          <legend className={acesso.rotulo}>De quantos pedaços é a gravata</legend>
          <div className={acesso.segmentos}>
            {TAMANHOS.map((t) => (
              <button key={t} type="button" className={acesso.segmento} aria-pressed={tamanho === t} onClick={() => setTamanho(t)}>
                {t.toLocaleString('pt-BR')}
              </button>
            ))}
          </div>
        </fieldset>
        <div className={acesso.campo}>
          <label htmlFor="criar-pin" className={acesso.rotulo}>
            PIN dos padrinhos
          </label>
          <input
            id="criar-pin"
            className={acesso.entrada}
            inputMode="numeric"
            maxLength={4}
            placeholder="4 números"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </div>
        {erro ? (
          <p className={acesso.alerta} role="alert">
            {erro}
          </p>
        ) : null}
        <button type="submit" className={acesso.botao} disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Criando a gravata…' : 'Criar a gravata'}
        </button>
      </form>
    </main>
  );
}
