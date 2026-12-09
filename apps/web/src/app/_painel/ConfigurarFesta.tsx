'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useState, useTransition } from 'react';
import {
  ApiError,
  fetchDashboardEvent,
  fetchDashboardEvents,
  updateDashboardEvent,
  type EventDetail,
} from '@/lib/api';
import { paraEndereco } from '@/lib/endereco';
import { atributosChavePix } from '@/lib/pix';
import { avisar } from '@/lib/avisos';
import acesso from '../_acesso/acesso.module.css';
import { PreviaFesta } from '../_acesso/PreviaFesta';
import { VALORES_SUGERIDOS, VALOR_MAXIMO, VALOR_MINIMO, erroDoPin, erroDoValor } from '../_acesso/regras';
import { BarraPainel } from './BarraPainel';
import estilo from './painel.module.css';
import config from './configurar.module.css';

/*
 * "A festa" no painel (guia/telas/painel.md): o formulário do casal, da gravata, dos padrinhos,
 * do saque e dos prêmios, com a prévia do telão fixa ao lado (a mesma do cadastro).
 * O tamanho da gravata é definido na criação e aparece só para leitura.
 */

const TIPOS_DE_CHAVE = [
  { id: 'cpf', nome: 'CPF' },
  { id: 'cnpj', nome: 'CNPJ' },
  { id: 'email', nome: 'E-mail' },
  { id: 'phone', nome: 'Telefone' },
  { id: 'random', nome: 'Aleatória' },
];

type Premio = { prizeIndex: number; label: string };

export function ConfigurarFesta() {
  const router = useRouter();
  const [festa, setFesta] = useState<EventDetail | null>(null);
  const [fase, setFase] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [casal, setCasal] = useState('');
  const [endereco, setEndereco] = useState('');
  const [dominio, setDominio] = useState('');
  const [data, setData] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [valor, setValor] = useState(20);
  const [outro, setOutro] = useState('');
  const [pin, setPin] = useState('');
  const [tipoChave, setTipoChave] = useState('cpf');
  const [chave, setChave] = useState('');
  const [premios, setPremios] = useState<Premio[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [salvando, iniciar] = useTransition();

  const carregar = useCallback(async () => {
    try {
      const lista = await fetchDashboardEvents();
      if (lista.length === 0) {
        router.push('/dashboard');
        return;
      }
      const f = await fetchDashboardEvent(lista[0].id);
      setFesta(f);
      setCasal(f.coupleNames);
      setEndereco(f.slug);
      setData(f.eventDate ? f.eventDate.slice(0, 10) : '');
      setMensagem(f.welcomeMessage ?? '');
      const reais = Math.round(f.ticketPriceCents / 100);
      if ((VALORES_SUGERIDOS as readonly number[]).includes(reais)) {
        setValor(reais);
        setOutro('');
      } else {
        setOutro(String(reais));
      }
      setPin(f.padrinhoPin);
      setTipoChave(f.pixKeyType ?? 'cpf');
      setChave(f.pixKey ?? '');
      setPremios(f.prizes.map((p, i) => ({ prizeIndex: i, label: p.label })));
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

  useEffect(() => {
    setDominio(window.location.host);
  }, []);

  const valorEscolhido = outro ? Number(outro) || 0 : valor;
  const enderecoEditavel = festa?.slugEditable !== false;
  const enderecoFinal = paraEndereco(endereco);
  const enderecoDoNome = paraEndereco(casal);

  function salvar(e: FormEvent) {
    e.preventDefault();
    if (!festa) return;
    setErro(null);
    setSalvo(false);
    if (!casal.trim()) return setErro('Escrevam o nome de vocês dois.');
    const ev = erroDoValor(valorEscolhido);
    if (ev) return setErro(ev);
    const ep = erroDoPin(pin);
    if (ep) return setErro(`PIN dos padrinhos: ${ep}`);
    const mudouEndereco = enderecoEditavel && enderecoFinal !== festa.slug;
    if (mudouEndereco && enderecoFinal.length < 3) {
      return setErro('O endereço da festa precisa de pelo menos 3 letras ou números.');
    }
    iniciar(async () => {
      try {
        await updateDashboardEvent(festa.id, {
          ...(mudouEndereco ? { slug: enderecoFinal } : {}),
          coupleNames: casal.trim(),
          title: `Casamento de ${casal.trim()}`,
          eventDate: data ? new Date(`${data}T12:00:00`).toISOString() : null,
          welcomeMessage: mensagem.trim() || null,
          ticketPriceCents: valorEscolhido * 100,
          padrinhoPin: pin,
          pixKey: chave.trim() || null,
          pixKeyType: tipoChave,
          prizes: premios.filter((p) => p.label.trim()).map((p, i) => ({ prizeIndex: i, label: p.label.trim() })),
        });
        setSalvo(true);
        avisar('A festa foi salva.');
        await carregar();
      } catch (err) {
        setErro(err instanceof Error ? err.message : 'Não foi possível salvar agora.');
      }
    });
  }

  if (fase !== 'pronto' || !festa) {
    return (
      <div className={acesso.pagina}>
        <BarraPainel atual="festa" />
        <main className={estilo.estreita} aria-busy={fase === 'carregando'}>
          {fase === 'erro' ? (
            <>
              <h1 className={estilo.titulo}>Não conseguimos abrir a festa.</h1>
              <button type="button" className={acesso.botao} onClick={() => void carregar()}>
                Tentar de novo
              </button>
            </>
          ) : (
            <div className={estilo.esqueleto} style={{ height: 420 }} />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className={acesso.pagina}>
      <BarraPainel atual="festa" />
      <div className={config.grade}>
        <form onSubmit={salvar} className={config.form} noValidate>
          <h1 className={estilo.titulo}>A festa</h1>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>O casal</legend>
            <div className={acesso.linhaDupla}>
              <div className={acesso.campo}>
                <label htmlFor="cfg-casal" className={acesso.rotulo}>
                  Nomes do casal
                </label>
                <input id="cfg-casal" className={acesso.entrada} value={casal} onChange={(e) => setCasal(e.target.value)} />
              </div>
              <div className={acesso.campo}>
                <label htmlFor="cfg-data" className={acesso.rotulo}>
                  Data da festa
                </label>
                <input id="cfg-data" type="date" className={acesso.entrada} value={data} onChange={(e) => setData(e.target.value)} />
              </div>
            </div>
            <div className={acesso.campo}>
              <label htmlFor="cfg-endereco" className={acesso.rotulo}>
                Endereço da festa
              </label>
              <div className={config.endereco}>
                <span className={config.enderecoPrefixo} aria-hidden="true">
                  {dominio ? `${dominio}/e/` : '/e/'}
                </span>
                <input
                  id="cfg-endereco"
                  className={acesso.entrada}
                  value={endereco}
                  readOnly={!enderecoEditavel}
                  aria-describedby="cfg-endereco-dica"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={80}
                  onChange={(e) => setEndereco(e.target.value)}
                  onBlur={() => setEndereco((v) => paraEndereco(v) || v)}
                />
              </div>
              <p id="cfg-endereco-dica" className={acesso.dica}>
                {enderecoEditavel
                  ? 'É o link e o QR Code que os convidados usam. Pode mudar até a primeira venda; depois fica fixo.'
                  : 'Fixo desde a primeira venda: já está no QR Code das mesas e nos links dos convidados.'}
              </p>
              {enderecoEditavel && enderecoDoNome.length >= 3 && enderecoDoNome !== enderecoFinal ? (
                <button type="button" className={config.sugestao} onClick={() => setEndereco(enderecoDoNome)}>
                  Usar {enderecoDoNome}
                </button>
              ) : null}
            </div>
            <div className={acesso.campo}>
              <label htmlFor="cfg-mensagem" className={acesso.rotulo}>
                Recado para os convidados (opcional)
              </label>
              <textarea
                id="cfg-mensagem"
                className={`${acesso.entrada} ${config.texto}`}
                rows={3}
                maxLength={280}
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
                placeholder="Aparece no alto da página da festa."
              />
            </div>
          </fieldset>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>A gravata</legend>
            <div className={acesso.campo}>
              <span className={acesso.rotulo}>Valor de cada pedaço</span>
              <div className={acesso.segmentos} role="group" aria-label="Valor de cada pedaço">
                {VALORES_SUGERIDOS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={acesso.segmento}
                    aria-pressed={!outro && valor === v}
                    onClick={() => {
                      setValor(v);
                      setOutro('');
                    }}
                  >
                    R$ {v}
                  </button>
                ))}
              </div>
              <div className={config.outro}>
                <label htmlFor="cfg-outro" className={acesso.dica}>
                  ou outro valor, em reais
                </label>
                <input
                  id="cfg-outro"
                  className={acesso.entrada}
                  inputMode="numeric"
                  placeholder={`${VALOR_MINIMO} a ${VALOR_MAXIMO}`}
                  value={outro}
                  onChange={(e) => setOutro(e.target.value.replace(/\D/g, '').slice(0, 3))}
                />
              </div>
            </div>
            <p className={acesso.dica}>
              A gravata tem {festa.totalNumbers.toLocaleString('pt-BR')} pedaços, definidos quando ela foi criada.
            </p>
          </fieldset>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>Padrinhos</legend>
            <div className={acesso.campo}>
              <label htmlFor="cfg-pin" className={acesso.rotulo}>
                PIN dos padrinhos
              </label>
              <input
                id="cfg-pin"
                className={`${acesso.entrada} ${config.curto}`}
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <p className={acesso.dica}>Os padrinhos usam esse PIN para registrar quem paga em dinheiro vivo.</p>
            </div>
          </fieldset>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>Para onde vai o saque</legend>
            <div className={acesso.segmentos} role="group" aria-label="Tipo de chave PIX">
              {TIPOS_DE_CHAVE.map((t) => (
                <button key={t.id} type="button" className={acesso.segmento} aria-pressed={tipoChave === t.id} onClick={() => setTipoChave(t.id)}>
                  {t.nome}
                </button>
              ))}
            </div>
            <div className={acesso.campo}>
              <label htmlFor="cfg-chave" className={acesso.rotulo}>
                Chave PIX
              </label>
              <input id="cfg-chave" className={acesso.entrada} {...atributosChavePix(tipoChave)} value={chave} onChange={(e) => setChave(e.target.value)} />
            </div>
          </fieldset>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>Prêmios do sorteio</legend>
            {premios.length === 0 ? <p className={acesso.dica}>Nenhum prêmio ainda.</p> : null}
            <ol className={config.premios}>
              {premios.map((p, i) => (
                <li key={i}>
                  <label htmlFor={`cfg-premio-${i}`} className={config.premioNumero}>
                    {i === 0 ? 'Principal' : `${i + 1}º`}
                  </label>
                  <input
                    id={`cfg-premio-${i}`}
                    className={acesso.entrada}
                    value={p.label}
                    placeholder="Ex.: um fim de semana na serra"
                    onChange={(e) => setPremios((lista) => lista.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    className={estilo.botaoLinha}
                    aria-label={`Tirar o prêmio ${i + 1}`}
                    onClick={() => setPremios((lista) => lista.filter((_, j) => j !== i))}
                  >
                    Tirar
                  </button>
                </li>
              ))}
            </ol>
            <button
              type="button"
              className={estilo.botaoLinha}
              onClick={() => setPremios((lista) => [...lista, { prizeIndex: lista.length, label: '' }])}
            >
              Acrescentar prêmio
            </button>
          </fieldset>

          <div className={config.salvar}>
            {erro ? (
              <p className={acesso.alerta} role="alert">
                {erro}
              </p>
            ) : null}
            {salvo ? (
              <p className={config.salvo} role="status">
                Tudo salvo.
              </p>
            ) : null}
            <button type="submit" className={acesso.botao} disabled={salvando} aria-busy={salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>

        <aside className={config.previa} aria-label="Prévia do telão">
          {/* No painel, deixar claro que os números da prévia não são as vendas reais */}
          <p className={config.exemplo}>Prévia com compras de exemplo. As vendas reais estão na visão geral.</p>
          <PreviaFesta casal={casal} valor={valorEscolhido > 0 ? valorEscolhido : valor} tamanho={festa.totalNumbers} />
        </aside>
      </div>
    </div>
  );
}
