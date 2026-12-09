'use client';

import Link from 'next/link';
import { type ChangeEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ApiError,
  fetchChallenges,
  fetchPhotoStatus,
  submitChallengePhoto,
  type Challenge,
  type EventPublicData,
  type PhotoStatus,
} from '@/lib/api';
import { descreverFalha } from '@/lib/falha';
import { SimboloFaixas } from '../_landing/AberturaMesa';
import { avisar } from '@/lib/avisos';
import acesso from '../_acesso/acesso.module.css';
import { CameraAoVivo } from './CameraAoVivo';
import {
  FOTO_QUALIDADE,
  cameraDisponivel,
  dimensoesReduzidas,
  guardarBonus,
  guardarMinhasFotos,
  guardarNome,
  idDoCelular,
  meusBonus,
  minhasFotos,
  nomeGuardado,
  situacaoDoDesafio,
  type MinhaFoto,
  type OrigemFoto,
} from './desafios';
import estilo from './desafios.module.css';

/*
 * Desafios da festa, lado do convidado (guia/telas/desafios.md).
 * Lista dos desafios com a situação de cada um neste celular; ao tocar, a câmera abre
 * dentro da página, sem galeria (foto antiga não entra). Se a câmera não abrir, dá para
 * escolher do celular, e a foto vai marcada "da galeria" para o padrinho. A foto é
 * reduzida no celular antes de subir; o padrinho (ou a IA) decide; a aprovada
 * vira 1 pedaço bônus na próxima compra. O bônus fica guardado neste celular.
 */

type Rascunho = { desafio: Challenge; dataUrl: string; origem: OrigemFoto };

const ROTULO: Record<string, string> = {
  enviar: 'Tirar a foto',
  analise: 'O padrinho vai olhar',
  telao: 'No telão',
  recusada: 'Essa não entrou. Tentar outra?',
};

/** Lê o arquivo escolhido no celular, reduz e devolve um JPEG em data URL. */
async function prepararFoto(arquivo: File): Promise<string> {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const { largura, altura } = dimensoesReduzidas(bitmap.width, bitmap.height);
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext('2d');
  if (!ctx) throw new Error('sem canvas');
  ctx.drawImage(bitmap, 0, 0, largura, altura);
  bitmap.close();
  return tela.toDataURL('image/jpeg', FOTO_QUALIDADE);
}

export function DesafiosConvidado({ event }: { event: EventPublicData }) {
  const slug = event.slug;
  const nomeId = useId();
  const seletor = useRef<HTMLInputElement>(null);
  const escolhido = useRef<Challenge | null>(null);

  const [desafios, setDesafios] = useState<Challenge[] | null>(null);
  const [bonusAberto, setBonusAberto] = useState(false);
  const [falha, setFalha] = useState(false);
  const [minhas, setMinhas] = useState<MinhaFoto[]>([]);
  const [status, setStatus] = useState<Record<number, PhotoStatus>>({});
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [nome, setNome] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [preparando, setPreparando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [cameraDe, setCameraDe] = useState<Challenge | null>(null);
  const [semCamera, setSemCamera] = useState<{ desafio: Challenge; motivo: string } | null>(null);

  useEffect(() => {
    setMinhas(minhasFotos(slug));
    setNome(nomeGuardado(slug));
  }, [slug]);

  const carregar = useCallback(() => {
    setFalha(false);
    fetchChallenges(slug)
      .then((r) => {
        setDesafios(r.challenges);
        setBonusAberto(r.bonusOpen);
      })
      .catch(() => setFalha(true));
  }, [slug]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Situação das fotos deste celular; enquanto alguma espera, confere a cada 5 s
  const conferir = useCallback(async (fotos: MinhaFoto[]) => {
    const lidas = await Promise.all(
      fotos.map((f) => fetchPhotoStatus(f.id, f.token).then((s) => [f.id, s] as const).catch(() => null)),
    );
    const novos: Record<number, PhotoStatus> = {};
    for (const par of lidas) if (par) novos[par[0]] = par[1];
    setStatus((atual) => ({ ...atual, ...novos }));
    const codigos = Object.values(novos)
      .filter((s) => s.bonus?.usable)
      .map((s) => s.bonus!.code);
    if (codigos.length > 0) guardarBonus(slug, [...meusBonus(slug), ...codigos]);
  }, [slug]);

  const esperando = minhas.some((f) => !status[f.id] || status[f.id].status === 'pendente');
  useEffect(() => {
    if (minhas.length === 0) return;
    void conferir(minhas);
    if (!esperando) return;
    const id = window.setInterval(() => void conferir(minhas), 5000);
    return () => window.clearInterval(id);
  }, [minhas, esperando, conferir]);

  function abrirCamera(desafio: Challenge) {
    setErro(null);
    setSemCamera(null);
    if (cameraDisponivel()) setCameraDe(desafio);
    else setSemCamera({ desafio, motivo: 'A câmera não abriu neste navegador.' });
  }

  // A câmera falhou depois de pedir permissão: fecha e oferece a galeria
  const cameraAberta = useRef<Challenge | null>(null);
  cameraAberta.current = cameraDe;
  const aoFalharCamera = useCallback((motivo: string) => {
    const desafio = cameraAberta.current;
    setCameraDe(null);
    if (desafio) setSemCamera({ desafio, motivo });
  }, []);

  function escolherDoCelular(desafio: Challenge) {
    escolhido.current = desafio;
    setErro(null);
    seletor.current?.click();
  }

  async function aoEscolherArquivo(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    const desafio = escolhido.current;
    if (!arquivo || !desafio) return;
    setPreparando(true);
    try {
      setRascunho({ desafio, dataUrl: await prepararFoto(arquivo), origem: 'galeria' });
      setSemCamera(null);
    } catch {
      setErro('Não deu para abrir essa foto. Tente tirar outra.');
    } finally {
      setPreparando(false);
    }
  }

  async function enviar() {
    if (!rascunho) return;
    if (!nome.trim()) {
      setErro('Escreva o nome que vai aparecer no telão.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const r = await submitChallengePhoto(slug, {
        challengeId: rascunho.desafio.id,
        guestName: nome.trim(),
        deviceId: idDoCelular(),
        image: rascunho.dataUrl,
        source: rascunho.origem,
      });
      guardarNome(slug, nome);
      const novas = [...minhas, { id: r.id, token: r.token, challengeId: rascunho.desafio.id }];
      guardarMinhasFotos(slug, novas);
      setMinhas(novas);
      setRascunho(null);
      avisar('Foto enviada.', 'Ela passa por uma conferência antes de ir para o telão.');
    } catch (err) {
      setErro(
        err instanceof ApiError && err.status === 429
          ? 'Muitas fotos seguidas. Espere uns minutos e tente de novo.'
          : err instanceof ApiError && (err.status === 400 || err.status === 409)
            ? err.message
            : descreverFalha(err, 'A foto não foi enviada.'),
      );
    } finally {
      setEnviando(false);
    }
  }

  const codigos = Object.values(status)
    .filter((s) => s.bonus?.usable)
    .map((s) => s.bonus!.code);

  return (
    <div className={acesso.pagina}>
      <header className={acesso.barra}>
        <Link href={`/e/${slug}`} className={acesso.marca} aria-label="Voltar para a festa">
          <SimboloFaixas className={acesso.simbolo} />
          <span>Corta-Gravata</span>
        </Link>
        <Link href={`/e/${slug}`} className={estilo.voltar}>
          Voltar à festa
        </Link>
      </header>

      <input
        ref={seletor}
        type="file"
        accept="image/*"
        capture="environment"
        className={estilo.escondido}
        onChange={(e) => void aoEscolherArquivo(e)}
        tabIndex={-1}
        aria-hidden="true"
      />

      {cameraDe ? (
        <CameraAoVivo
          desafio={cameraDe.text}
          onFoto={(dataUrl) => {
            setRascunho({ desafio: cameraDe, dataUrl, origem: 'camera' });
            setCameraDe(null);
          }}
          onSemCamera={aoFalharCamera}
          onCancelar={() => setCameraDe(null)}
        />
      ) : null}

      {rascunho ? (
        <main className={estilo.coluna}>
          <p className={estilo.rotulo}>{rascunho.desafio.text}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={rascunho.dataUrl} alt="A foto que você tirou" className={estilo.previa} />
          <div className={acesso.campo}>
            <label htmlFor={nomeId} className={acesso.rotulo}>
              Seu nome
            </label>
            <input
              id={nomeId}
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
          <p className={estilo.consentimento}>
            Ao mandar, você concorda que a foto pode aparecer no telão da festa. Ela passa por uma checagem
            automática e é apagada 30 dias depois da festa.
          </p>
          {erro ? (
            <p className={acesso.alerta} role="alert">
              {erro}
            </p>
          ) : null}
          <div className={estilo.acoes}>
            <button type="button" className={acesso.botao} disabled={enviando} aria-busy={enviando} onClick={() => void enviar()}>
              {enviando ? 'Mandando…' : 'Mandar a foto'}
            </button>
            <button
              type="button"
              className={estilo.secundario}
              disabled={enviando}
              onClick={() =>
                rascunho.origem === 'camera' ? abrirCamera(rascunho.desafio) : escolherDoCelular(rascunho.desafio)
              }
            >
              {rascunho.origem === 'camera' ? 'Tirar outra' : 'Escolher outra'}
            </button>
            <button type="button" className={estilo.secundario} disabled={enviando} onClick={() => setRascunho(null)}>
              Cancelar
            </button>
          </div>
        </main>
      ) : (
        <main className={estilo.coluna}>
          <h1 className={estilo.titulo}>Desafios da festa</h1>
          <p className={acesso.apoio}>
            Cumpra um desafio, mande a foto e ela aparece no telão.
            {bonusAberto ? ' Cada desafio aprovado vale 1 pedaço bônus na próxima compra.' : ''}
          </p>

          {codigos.length > 0 ? (
            <section className={estilo.bonus} aria-label="Seu pedaço bônus">
              <p className={estilo.bonusTitulo}>
                {codigos.length === 1 ? 'Você ganhou 1 pedaço bônus' : `Você ganhou ${codigos.length} pedaços bônus`}
              </p>
              <p className={estilo.bonusTexto}>
                Vale na próxima compra de 2 pedaços ou mais, neste celular. Em outro celular, use o código{' '}
                <strong className={estilo.codigo}>{codigos[0]}</strong>.
              </p>
              <Link href={`/e/${slug}`} className={acesso.botao}>
                Escolher pedaços
              </Link>
            </section>
          ) : null}

          {semCamera ? (
            <section className={estilo.semCamera} aria-live="polite">
              <p>
                <strong>{semCamera.motivo}</strong> Se preferir, escolha uma foto do celular para &quot;
                {semCamera.desafio.text}&quot;. Ela vai marcada como foto do celular.
              </p>
              <button type="button" className={acesso.botao} onClick={() => escolherDoCelular(semCamera.desafio)}>
                Escolher do celular
              </button>
              <button type="button" className={estilo.secundario} onClick={() => abrirCamera(semCamera.desafio)}>
                Tentar a câmera de novo
              </button>
            </section>
          ) : null}

          {preparando ? <p className={estilo.suave}>Preparando a foto…</p> : null}
          {erro ? (
            <p className={acesso.alerta} role="alert">
              {erro}
            </p>
          ) : null}

          {falha ? (
            <div className={estilo.vazio}>
              <p>Não conseguimos abrir os desafios.</p>
              <button type="button" className={acesso.botao} onClick={carregar}>
                Tentar de novo
              </button>
            </div>
          ) : !desafios ? (
            <p className={estilo.suave} aria-busy="true">
              Carregando os desafios…
            </p>
          ) : desafios.length === 0 ? (
            <div className={estilo.vazio}>
              <p>Os noivos ainda não abriram os desafios.</p>
            </div>
          ) : (
            <ul className={estilo.lista}>
              {desafios.map((d) => {
                const situacao = situacaoDoDesafio(
                  d.id,
                  minhas,
                  Object.fromEntries(Object.entries(status).map(([id, s]) => [id, s.status])),
                );
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      className={estilo.desafio}
                      data-situacao={situacao}
                      disabled={situacao === 'analise' || situacao === 'telao' || preparando}
                      onClick={() => abrirCamera(d)}
                    >
                      <span className={estilo.desafioTexto}>{d.text}</span>
                      <span className={estilo.situacao}>{ROTULO[situacao]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </main>
      )}
    </div>
  );
}
