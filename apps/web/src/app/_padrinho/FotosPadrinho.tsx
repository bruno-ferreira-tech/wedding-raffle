'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ApiError,
  decidePadrinhoPhoto,
  fetchPadrinhoPhotos,
  photoSrc,
  removePadrinhoPhoto,
  type ChallengePhoto,
  type PadrinhoPhotos,
} from '@/lib/api';
import { descreverFalha } from '@/lib/falha';
import acesso from '../_acesso/acesso.module.css';
import estilo from './fotos.module.css';

/*
 * Aba "Fotos" do modo padrinho (guia/telas/desafios.md).
 * Fila: uma foto por vez, grande, com a leitura da IA e dois botões.
 * Barradas: o que a IA segurou; o padrinho pode liberar.
 * No telão: o que já está passando; o padrinho pode tirar.
 */

type Lista = 'fila' | 'barradas' | 'telao';

const LEITURA_DESAFIO: Record<string, string> = {
  cumpre: 'Parece cumprir o desafio.',
  nao_cumpre: 'Não parece cumprir o desafio.',
  nao_da_para_saber: 'Não deu para conferir o desafio pela foto.',
};

function leituraDaIa(foto: ChallengePhoto): string | null {
  if (!foto.ai) return null;
  if (!foto.ai.decision) return foto.ai.reason ?? 'A IA não conseguiu ler a foto.';
  const desafio = foto.ai.challenge ? LEITURA_DESAFIO[foto.ai.challenge] : null;
  if (foto.ai.decision === 'barrar') return foto.ai.reason;
  // Em dúvida: o padrinho precisa saber o porquê para decidir rápido
  if (foto.ai.decision === 'duvida') return `ficou em dúvida, ${foto.ai.reason ?? 'sem motivo'}`;
  return desafio;
}

export function FotosPadrinho({
  slug,
  pin,
  versao,
  onPendentes,
  onPinInvalido,
}: {
  slug: string;
  pin: string;
  /** Muda a cada aviso de foto nova ou decidida: recarrega as listas. */
  versao: number;
  onPendentes: (n: number) => void;
  onPinInvalido: () => void;
}) {
  const [dados, setDados] = useState<PadrinhoPhotos | null>(null);
  const [lista, setLista] = useState<Lista>('fila');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aberta, setAberta] = useState<ChallengePhoto | null>(null);
  const [confirmarTirar, setConfirmarTirar] = useState(false);

  const tratarErro = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onPinInvalido();
        return;
      }
      if (err instanceof ApiError && err.status === 409) {
        setErro('Outra pessoa já decidiu essa foto.');
        return;
      }
      setErro(descreverFalha(err, 'Nada mudou.'));
    },
    [onPinInvalido],
  );

  const carregar = useCallback(async () => {
    try {
      const novos = await fetchPadrinhoPhotos(slug, pin);
      setDados(novos);
      onPendentes(novos.pending);
    } catch (err) {
      tratarErro(err);
    }
  }, [slug, pin, onPendentes, tratarErro]);

  useEffect(() => {
    void carregar();
  }, [carregar, versao]);

  // O aviso some sozinho
  useEffect(() => {
    if (!aviso) return;
    const id = window.setTimeout(() => setAviso(null), 2600);
    return () => window.clearTimeout(id);
  }, [aviso]);

  async function agir(foto: ChallengePhoto, acao: 'aprovar' | 'recusar' | 'tirar') {
    setOcupado(true);
    setErro(null);
    try {
      const res =
        acao === 'tirar'
          ? await removePadrinhoPhoto(slug, foto.id, pin)
          : await decidePadrinhoPhoto(slug, foto.id, { pin, approve: acao === 'aprovar' });
      setAviso(
        acao === 'tirar'
          ? 'Saiu do telão.'
          : acao === 'recusar'
            ? 'Não vai para o telão.'
            : res.bonusGranted
              ? `Foi pro telão. ${foto.guestName} ganhou 1 pedaço bônus.`
              : 'Foi pro telão.',
      );
      setAberta(null);
      setConfirmarTirar(false);
    } catch (err) {
      tratarErro(err);
    } finally {
      setOcupado(false);
      void carregar();
    }
  }

  if (!dados) {
    return (
      <main className={estilo.coluna}>
        <h1 className={estilo.titulo}>Fotos</h1>
        {erro ? (
          <p className={acesso.alerta} role="alert">
            {erro}
          </p>
        ) : (
          <p className={estilo.suave}>Carregando as fotos…</p>
        )}
      </main>
    );
  }

  const atual = dados.photos[0] ?? null;
  const contagem: Record<Lista, number> = {
    fila: dados.pending,
    barradas: dados.blocked.length,
    telao: dados.onScreen.length,
  };
  const rotulos: Record<Lista, string> = { fila: 'Fila', barradas: 'Barradas', telao: 'No telão' };
  const listas: Lista[] = dados.moderationMode === 'padrinho' ? ['fila', 'telao'] : ['fila', 'barradas', 'telao'];

  return (
    <main className={estilo.coluna}>
      <div className={`${acesso.segmentos} ${estilo.listas}`} role="group" aria-label="Listas de fotos">
        {listas.map((l) => (
          <button
            key={l}
            type="button"
            className={acesso.segmento}
            aria-pressed={lista === l}
            onClick={() => {
              setLista(l);
              setAberta(null);
              setConfirmarTirar(false);
            }}
          >
            {rotulos[l]} {contagem[l] > 0 ? `(${contagem[l]})` : ''}
          </button>
        ))}
      </div>

      <p className={estilo.aviso} role="status" aria-live="polite">
        {aviso ?? ''}
      </p>
      {erro ? (
        <p className={acesso.alerta} role="alert">
          {erro}
        </p>
      ) : null}

      {lista === 'fila' ? (
        atual ? (
          <>
            <Foto foto={atual} grande />
            {dados.pending > 1 ? <p className={estilo.suave}>mais {dados.pending - 1} na fila</p> : null}
            <div className={estilo.decisao}>
              <button
                type="button"
                className={estilo.nao}
                disabled={ocupado}
                onClick={() => void agir(atual, 'recusar')}
              >
                Não
              </button>
              <button
                type="button"
                className={estilo.sim}
                disabled={ocupado}
                onClick={() => void agir(atual, 'aprovar')}
              >
                Vai pro telão
              </button>
            </div>
          </>
        ) : (
          <div className={estilo.vazio}>
            <p className={estilo.vazioTitulo}>Nenhuma foto esperando.</p>
            <p className={estilo.suave}>
              {dados.moderationMode === 'ia'
                ? 'A IA está aprovando sozinha. Vocês podem tirar fotos do telão na aba "No telão".'
                : 'Quando um convidado mandar uma foto, ela aparece aqui.'}
            </p>
          </div>
        )
      ) : aberta ? (
        <>
          <Foto foto={aberta} grande />
          <div className={estilo.decisao}>
            <button
              type="button"
              className={estilo.nao}
              disabled={ocupado}
              onClick={() => {
                setAberta(null);
                setConfirmarTirar(false);
              }}
            >
              Voltar
            </button>
            {lista === 'barradas' ? (
              <button
                type="button"
                className={estilo.sim}
                disabled={ocupado}
                onClick={() => void agir(aberta, 'aprovar')}
              >
                Liberar pro telão
              </button>
            ) : (
              <button
                type="button"
                className={estilo.tirar}
                data-confirmar={confirmarTirar ? '' : undefined}
                disabled={ocupado}
                onClick={() => (confirmarTirar ? void agir(aberta, 'tirar') : setConfirmarTirar(true))}
              >
                {confirmarTirar ? 'Tirar mesmo?' : 'Tirar do telão'}
              </button>
            )}
          </div>
        </>
      ) : (
        <Grade
          fotos={lista === 'barradas' ? dados.blocked : dados.onScreen}
          vazio={lista === 'barradas' ? 'A IA não barrou nenhuma foto.' : 'Nenhuma foto no telão ainda.'}
          mostrarMotivo={lista === 'barradas'}
          onAbrir={(f) => {
            setAberta(f);
            setConfirmarTirar(false);
          }}
        />
      )}
    </main>
  );
}

function Foto({ foto, grande = false }: { foto: ChallengePhoto; grande?: boolean }) {
  const leitura = leituraDaIa(foto);
  return (
    <figure className={estilo.foto} data-grande={grande ? '' : undefined}>
      <Imagem src={photoSrc(foto.imageUrl)} alt={`Foto de ${foto.guestName}: ${foto.challengeText}`} />
      <figcaption className={estilo.legenda}>
        <span className={estilo.nome}>
          {foto.guestName}
          {/* Escolhida no celular, não tirada na câmera da página: pode ser foto antiga */}
          {foto.source === 'galeria' ? <span className={estilo.origem}>Da galeria</span> : null}
        </span>
        <span className={estilo.desafio}>{foto.challengeText}</span>
        {leitura ? (
          <span className={estilo.leitura} data-barrada={foto.ai?.decision === 'barrar' ? '' : undefined}>
            IA: {leitura}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}

/** A foto, ou um aviso no lugar quando ela não carrega (sem conexão ou apagada). */
function Imagem({ src, alt, preguicosa = false }: { src: string; alt: string; preguicosa?: boolean }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) {
    return (
      <span className={estilo.semImagem} role="img" aria-label={alt || 'Foto indisponível'}>
        Foto indisponível
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={preguicosa ? 'lazy' : undefined}
      className={estilo.imagem}
      onError={() => setFalhou(true)}
    />
  );
}

function Grade({
  fotos,
  vazio,
  mostrarMotivo,
  onAbrir,
}: {
  fotos: ChallengePhoto[];
  vazio: string;
  mostrarMotivo: boolean;
  onAbrir: (f: ChallengePhoto) => void;
}) {
  if (fotos.length === 0) {
    return (
      <div className={estilo.vazio}>
        <p className={estilo.vazioTitulo}>{vazio}</p>
      </div>
    );
  }
  return (
    <ul className={estilo.grade}>
      {fotos.map((f) => (
        <li key={f.id}>
          <button type="button" className={estilo.miniatura} onClick={() => onAbrir(f)}>
            <Imagem src={photoSrc(f.imageUrl)} alt="" preguicosa />
            <span className={estilo.miniLegenda}>
              <span className={estilo.nome}>{f.guestName}</span>
              {mostrarMotivo && f.ai?.reason ? <span className={estilo.motivo}>{f.ai.reason}</span> : null}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
