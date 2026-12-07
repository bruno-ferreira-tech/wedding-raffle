'use client';

import Link from 'next/link';
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { SimboloFaixas } from '../_landing/AberturaMesa';
import estilo from './acesso.module.css';

/*
 * Telas de acesso (referências 4 e 6 do 21st.dev, escolhidas pelo usuário em 19/11/2026):
 * formulário à esquerda, com passos no topo; à direita, a prévia da festa num painel.
 * No celular, a prévia fica abaixo do formulário.
 */
export function Moldura({
  previa,
  link,
  children,
}: {
  previa: ReactNode;
  link: { href: string; pergunta: string; texto: string };
  children: ReactNode;
}) {
  return (
    <div className={estilo.pagina}>
      <header className={estilo.barra}>
        <Link href="/" className={estilo.marca} aria-label="Corta-Gravata, página inicial">
          <SimboloFaixas className={estilo.simbolo} />
          <span>Corta-Gravata</span>
        </Link>
        <p className={estilo.topoLink}>
          <span className={estilo.topoPergunta}>{link.pergunta}</span> <Link href={link.href}>{link.texto}</Link>
        </p>
      </header>
      <div className={estilo.grade}>
        <main className={estilo.formCol}>{children}</main>
        <aside className={estilo.previaCol}>{previa}</aside>
      </div>
    </div>
  );
}

/** Passos no topo do formulário: o atual em destaque, os anteriores marcados. */
export function Passos({ atual, nomes }: { atual: number; nomes: string[] }) {
  return (
    <ol className={estilo.passos} aria-label={`Passo ${atual} de ${nomes.length}`}>
      {nomes.map((nome, i) => {
        const n = i + 1;
        const estado = n < atual ? 'feito' : n === atual ? 'atual' : 'depois';
        return (
          <li key={nome} className={estilo.passoItem} data-estado={estado} aria-current={n === atual ? 'step' : undefined}>
            <span className={estilo.passoNumero} aria-hidden="true">
              {n < atual ? '✓' : n}
            </span>
            <span>{nome}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Botão de entrar com Google. Fica desativado até o servidor ter a rota do Google. */
export function BotaoGoogle({ ativo = false }: { ativo?: boolean }) {
  return (
    <button type="button" className={estilo.google} disabled={!ativo} aria-describedby={ativo ? undefined : 'google-em-breve'}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2a7 7 0 0 1-6.6-4.8H1.4v3.1A12 12 0 0 0 12 24Z" />
        <path fill="#FBBC05" d="M5.4 14.5a7.2 7.2 0 0 1 0-4.6V6.8H1.4a12 12 0 0 0 0 10.8l4-3.1Z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.8l4 3.1A7 7 0 0 1 12 4.8Z" />
      </svg>
      Continuar com Google
      {ativo ? null : (
        <span id="google-em-breve" className={estilo.emBreve}>
          em breve
        </span>
      )}
    </button>
  );
}

type CampoProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  rotulo: string;
  dica?: string;
  erro?: string | null;
  /** Campo de senha ganha o botão "mostrar". */
  senha?: boolean;
};

/** Rótulo, campo, dica e erro ligados por aria-describedby; o erro substitui a dica. */
export function Campo({ rotulo, dica, erro, senha, className, ...resto }: CampoProps) {
  const id = useId();
  const [visivel, setVisivel] = useState(false);
  const mostrarDica = Boolean(dica) && !erro;
  const descritores = [mostrarDica ? `${id}-dica` : null, erro ? `${id}-erro` : null].filter(Boolean).join(' ');
  const entrada = (
    <input
      {...resto}
      id={id}
      type={senha ? (visivel ? 'text' : 'password') : resto.type}
      className={[estilo.entrada, className].filter(Boolean).join(' ')}
      aria-invalid={erro ? true : undefined}
      aria-describedby={descritores || undefined}
    />
  );
  return (
    <div className={estilo.campo}>
      <label htmlFor={id} className={estilo.rotulo}>
        {rotulo}
      </label>
      {senha ? (
        <div className={estilo.comBotao}>
          {entrada}
          <button
            type="button"
            className={estilo.mostrar}
            aria-pressed={visivel}
            aria-label={visivel ? 'Esconder a senha' : 'Mostrar a senha'}
            onClick={() => setVisivel((v) => !v)}
          >
            {visivel ? 'esconder' : 'mostrar'}
          </button>
        </div>
      ) : (
        entrada
      )}
      {mostrarDica ? (
        <p id={`${id}-dica`} className={estilo.dica}>
          {dica}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className={estilo.erro}>
          {erro}
        </p>
      ) : null}
    </div>
  );
}

export { estilo };
