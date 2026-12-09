'use client';

import { useRouter } from 'next/navigation';
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useRef, useState, useTransition } from 'react';
import {
  ApiError,
  couplePhotoUrl,
  fetchDashboardChallenges,
  fetchDashboardEvents,
  removeCouplePhoto,
  saveDashboardChallenges,
  uploadCouplePhoto,
  type DashboardChallenges,
  type ModerationMode,
} from '@/lib/api';
import { avisar } from '@/lib/avisos';
import acesso from '../_acesso/acesso.module.css';
import { BarraPainel } from './BarraPainel';
import estilo from './painel.module.css';
import config from './configurar.module.css';
import desafios from './desafios.module.css';
import { prepararFotoDosNoivos, usaFotoDosNoivos } from './fotoNoivos';

/*
 * "Desafios" no painel (guia/telas/desafios.md): quais desafios valem na festa,
 * quem aprova as fotos (padrinho, IA + padrinho ou só IA) e o teto de pedaços bônus.
 * Ao lado, como os desafios estão indo.
 */

type Item = { id?: number; text: string; active: boolean };

const TEXTO_MAX = 60;
const LISTA_MAX = 12;
const TETO_MAX = 20;

const MODOS: { id: ModerationMode; nome: string; texto: string }[] = [
  {
    id: 'ia_padrinho',
    nome: 'A IA decide, o padrinho fica com as dúvidas',
    texto:
      'Foto que a IA tem certeza que está boa e cumpre o desafio vai direto ao telão. A imprópria é barrada. A duvidosa espera o padrinho, já com a leitura dela.',
  },
  {
    id: 'padrinho',
    nome: 'Só o padrinho',
    texto: 'Toda foto espera o padrinho aprovar no celular dele.',
  },
  {
    id: 'ia',
    nome: 'Só a IA',
    texto:
      'Para festa sem padrinho disponível. O que a IA aprova vai direto ao telão; o padrinho pode tirar depois pelo celular dele. A duvidosa é barrada.',
  },
];

export function DesafiosNoivos() {
  const router = useRouter();
  const [eventoId, setEventoId] = useState<number | null>(null);
  const [totalPedacos, setTotalPedacos] = useState(0);
  const [dados, setDados] = useState<DashboardChallenges | null>(null);
  const [fase, setFase] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [itens, setItens] = useState<Item[]>([]);
  const [modo, setModo] = useState<ModerationMode>('ia_padrinho');
  const [teto, setTeto] = useState(5);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [salvando, iniciar] = useTransition();
  // Foto de referência dos noivos
  const [casal, setCasal] = useState('');
  const [aceite, setAceite] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const seletorFoto = useRef<HTMLInputElement>(null);

  const aplicar = useCallback((d: DashboardChallenges) => {
    setDados(d);
    setItens(d.challenges.map((c) => ({ id: c.id, text: c.text, active: c.active })));
    setModo(d.moderationMode);
    setTeto(d.bonusCapPercent);
  }, []);

  const carregar = useCallback(async () => {
    try {
      const lista = await fetchDashboardEvents();
      if (lista.length === 0) {
        router.push('/dashboard');
        return;
      }
      const festa = lista[0];
      setEventoId(festa.id);
      setTotalPedacos(festa.totalNumbers);
      setCasal(festa.coupleNames);
      aplicar(await fetchDashboardChallenges(festa.id));
      setFase('pronto');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push('/login');
        return;
      }
      setFase('erro');
    }
  }, [router, aplicar]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const mudar = (i: number, parte: Partial<Item>) => {
    setSalvo(false);
    setItens((lista) => lista.map((x, j) => (j === i ? { ...x, ...parte } : x)));
  };

  // A foto vai na hora, sem esperar o "Salvar": não depende do resto do formulário
  async function escolherFoto(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo || eventoId === null) return;
    setErroFoto(null);
    setEnviandoFoto(true);
    try {
      const imagem = await prepararFotoDosNoivos(arquivo);
      setDados(await uploadCouplePhoto(eventoId, imagem));
      avisar('Foto de vocês enviada.', 'A IA já usa nos desafios que falam de vocês.');
    } catch (err) {
      setErroFoto(err instanceof ApiError ? err.message : 'Não deu para ler essa foto. Tentem outra, em JPG ou PNG.');
    } finally {
      setEnviandoFoto(false);
    }
  }

  async function tirarFoto() {
    if (eventoId === null) return;
    setErroFoto(null);
    setEnviandoFoto(true);
    try {
      setDados(await removeCouplePhoto(eventoId));
      avisar('Foto de vocês removida.');
      setAceite(false);
    } catch (err) {
      setErroFoto(err instanceof Error ? err.message : 'Não foi possível tirar a foto agora.');
    } finally {
      setEnviandoFoto(false);
    }
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    if (eventoId === null) return;
    setErro(null);
    setSalvo(false);
    const limpos = itens.map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text);
    if (!limpos.some((i) => i.active)) return setErro('Deixem pelo menos um desafio ligado.');
    iniciar(async () => {
      try {
        aplicar(await saveDashboardChallenges(eventoId, { challenges: limpos, moderationMode: modo, bonusCapPercent: teto }));
        setSalvo(true);
        avisar('Desafios salvos.');
      } catch (err) {
        setErro(err instanceof Error ? err.message : 'Não foi possível salvar agora.');
      }
    });
  }

  if (fase !== 'pronto' || !dados) {
    return (
      <div className={acesso.pagina}>
        <BarraPainel atual="desafios" />
        <main className={estilo.estreita} aria-busy={fase === 'carregando'}>
          {fase === 'erro' ? (
            <>
              <h1 className={estilo.titulo}>Não conseguimos abrir os desafios.</h1>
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

  const pedacosBonus = Math.floor((totalPedacos * teto) / 100);
  const temFoto = dados.couplePhoto.has;
  const desafiosDoCasal = itens.filter((i) => i.active && usaFotoDosNoivos(i.text, casal)).length;
  const ligados = itens.filter((i) => i.active && i.text.trim()).length;
  const f = dados.photos;
  const recebidas = f.pendente + f.aprovada + f.recusada + f.barrada;

  return (
    <div className={acesso.pagina}>
      <BarraPainel atual="desafios" />
      <div className={config.grade}>
        <form onSubmit={salvar} className={config.form} noValidate>
          <div>
            <h1 className={estilo.titulo}>Desafios</h1>
            <p className={acesso.apoio}>
              Os convidados cumprem um desafio, mandam a foto e ela aparece no telão. Cada desafio aprovado vale 1 pedaço
              bônus na próxima compra.
            </p>
          </div>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>Os desafios da festa</legend>
            <p className={acesso.dica}>
              {ligados} {ligados === 1 ? 'ligado' : 'ligados'}. Desliguem o que não combina com a festa de vocês.
            </p>
            <ul className={desafios.lista}>
              {itens.map((item, i) => (
                <li key={item.id ?? `novo-${i}`} className={desafios.item} data-desligado={item.active ? undefined : ''}>
                  <label className={desafios.chave}>
                    <input
                      type="checkbox"
                      checked={item.active}
                      onChange={(e) => mudar(i, { active: e.target.checked })}
                      aria-label={`Desafio ${item.text || i + 1} ${item.active ? 'ligado' : 'desligado'}`}
                    />
                    <span aria-hidden="true" />
                  </label>
                  <input
                    className={acesso.entrada}
                    value={item.text}
                    maxLength={TEXTO_MAX}
                    placeholder="Ex.: uma selfie com a avó da noiva"
                    aria-label={`Texto do desafio ${i + 1}`}
                    onChange={(e) => mudar(i, { text: e.target.value })}
                  />
                  {usaFotoDosNoivos(item.text, casal) ? (
                    <span className={desafios.selo} title="A IA compara a foto do convidado com a foto de vocês">
                      usa a foto de vocês
                    </span>
                  ) : null}
                  {item.id === undefined ? (
                    <button
                      type="button"
                      className={estilo.botaoLinha}
                      aria-label={`Tirar o desafio ${i + 1}`}
                      onClick={() => setItens((lista) => lista.filter((_, j) => j !== i))}
                    >
                      Tirar
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className={estilo.botaoLinha}
              disabled={itens.length >= LISTA_MAX}
              onClick={() => setItens((lista) => [...lista, { text: '', active: true }])}
            >
              {itens.length >= LISTA_MAX ? `No máximo ${LISTA_MAX} desafios` : 'Escrever um desafio de vocês'}
            </button>
          </fieldset>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>A foto de vocês dois</legend>
            <p className={acesso.dica}>
              Nos desafios marcados com <span className={desafios.selo}>usa a foto de vocês</span>, a IA compara a foto do
              convidado com esta para conferir se são mesmo vocês. Quando ela não tiver certeza, a foto vai para o padrinho.
            </p>
            <div className={desafios.fotoNoivos}>
              <div className={desafios.fotoQuadro}>
                {temFoto && eventoId !== null ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={couplePhotoUrl(eventoId, dados.couplePhoto.updatedAt)} alt="A foto de vocês cadastrada" />
                ) : (
                  <span>Sem foto ainda</span>
                )}
              </div>
              <div className={desafios.fotoAcoes}>
                <p className={desafios.fotoDica}>
                  Os dois juntos, de corpo inteiro e com a roupa da festa. Se puderem, tirem no dia, já arrumados: é a roupa
                  que a IA mais consegue comparar.
                </p>
                {!temFoto ? (
                  <label className={desafios.aceite}>
                    <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
                    <span>
                      Autorizamos o uso desta foto só para a IA conferir os desafios. Ela nunca aparece para os convidados e é
                      apagada 30 dias depois da festa.
                    </span>
                  </label>
                ) : null}
                <input
                  ref={seletorFoto}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => void escolherFoto(e)}
                />
                <div className={desafios.fotoBotoes}>
                  <button
                    type="button"
                    className={estilo.botaoLinha}
                    disabled={enviandoFoto || (!temFoto && !aceite)}
                    onClick={() => seletorFoto.current?.click()}
                  >
                    {enviandoFoto ? 'Enviando…' : temFoto ? 'Trocar a foto' : 'Escolher a foto'}
                  </button>
                  {temFoto ? (
                    <button type="button" className={estilo.botaoLinha} disabled={enviandoFoto} onClick={() => void tirarFoto()}>
                      Tirar a foto
                    </button>
                  ) : null}
                </div>
                {erroFoto ? (
                  <p className={acesso.alerta} role="alert">
                    {erroFoto}
                  </p>
                ) : null}
              </div>
            </div>
            {!temFoto && desafiosDoCasal > 0 ? (
              <p className={desafios.aviso}>
                {desafiosDoCasal === 1 ? '1 desafio fala' : `${desafiosDoCasal} desafios falam`} de vocês. Sem a foto, a IA confere
                só pela roupa (vestido de noiva, terno do noivo) e o que ela não tiver certeza vai para o padrinho.
              </p>
            ) : null}
          </fieldset>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>Quem aprova as fotos</legend>
            {!dados.aiAvailable ? (
              <p className={desafios.aviso}>
                A checagem por IA não está ligada. Enquanto isso, toda foto fica com o padrinho, seja qual for a escolha.
              </p>
            ) : null}
            <div className={desafios.modos} role="radiogroup" aria-label="Quem aprova as fotos">
              {MODOS.map((m) => (
                <label key={m.id} className={desafios.modo} data-escolhido={modo === m.id ? '' : undefined}>
                  <input
                    type="radio"
                    name="modo"
                    value={m.id}
                    checked={modo === m.id}
                    onChange={() => {
                      setModo(m.id);
                      setSalvo(false);
                    }}
                  />
                  <span className={desafios.modoNome}>{m.nome}</span>
                  <span className={desafios.modoTexto}>{m.texto}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className={config.bloco}>
            <legend className={estilo.secaoTitulo}>Pedaços bônus</legend>
            <div className={desafios.teto}>
              <button
                type="button"
                className={desafios.passo}
                aria-label="Menos bônus"
                disabled={teto <= 0}
                onClick={() => {
                  setTeto((t) => Math.max(0, t - 1));
                  setSalvo(false);
                }}
              >
                −
              </button>
              <p className={desafios.tetoValor} aria-live="polite">
                {teto}%
              </p>
              <button
                type="button"
                className={desafios.passo}
                aria-label="Mais bônus"
                disabled={teto >= TETO_MAX}
                onClick={() => {
                  setTeto((t) => Math.min(TETO_MAX, t + 1));
                  setSalvo(false);
                }}
              >
                +
              </button>
            </div>
            <p className={acesso.dica}>
              {teto === 0
                ? 'Sem bônus: os desafios só valem a foto no telão.'
                : `Até ${pedacosBonus.toLocaleString('pt-BR')} pedaços da gravata de ${totalPedacos.toLocaleString('pt-BR')} podem sair de graça. Cada bônus só vale junto com uma compra de 2 pedaços ou mais. Quando o teto acaba, os desafios continuam valendo a foto no telão.`}
            </p>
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

        <aside className={`${config.previa} ${desafios.painelLado}`} aria-label="Como os desafios estão indo">
          <h2 className={estilo.secaoTitulo}>Como está indo</h2>
          <dl className={desafios.numeros}>
            <div>
              <dt>Fotos recebidas</dt>
              <dd>{recebidas}</dd>
            </div>
            <div>
              <dt>No telão</dt>
              <dd>{f.aprovada}</dd>
            </div>
            <div>
              <dt>Esperando o padrinho</dt>
              <dd>{f.pendente}</dd>
            </div>
            <div>
              <dt>Barradas pela IA</dt>
              <dd>{f.barrada}</dd>
            </div>
            <div>
              <dt>Pedaços bônus dados</dt>
              <dd>
                {dados.bonusIssued}
                <span> de {dados.bonusCap}</span>
              </dd>
            </div>
            <div>
              <dt>Bônus já usados em compras</dt>
              <dd>{dados.bonusUsed}</dd>
            </div>
          </dl>
          <p className={acesso.dica}>
            As fotos são apagadas 30 dias depois da festa.
          </p>
        </aside>
      </div>
    </div>
  );
}
