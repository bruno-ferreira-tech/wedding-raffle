'use client';

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import estilo from './onboarding.module.css';

/**
 * Diálogo de primeira vez (guia/telas/linguagem-das-telas.md): papel de convite sobre a noite,
 * aberto só uma vez por aparelho e por chave. Fecha pelo botão, por Esc ou tocando fora,
 * e em qualquer caso fica marcado como visto.
 */

/** Já viu? Sem localStorage (aba anônima bloqueada), mostra de novo: melhor que quebrar. */
export function jaViu(chave: string): boolean {
  try {
    return window.localStorage.getItem(chave) === '1';
  } catch {
    return false;
  }
}

export function marcarVisto(chave: string): void {
  try {
    window.localStorage.setItem(chave, '1');
  } catch {
    /* sem armazenamento: volta a aparecer, sem problema */
  }
}

/** Abre o diálogo na primeira visita; devolve se está aberto e como fechar. */
export function usePrimeiraVez(chave: string, ativo = true) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (ativo && !jaViu(chave)) setAberto(true);
  }, [chave, ativo]);
  const fechar = useCallback(() => {
    marcarVisto(chave);
    setAberto(false);
  }, [chave]);
  return { aberto, fechar };
}

export function DialogoPrimeiraVez({
  aberto,
  aoFechar,
  rotulo,
  children,
}: {
  aberto: boolean;
  aoFechar: () => void;
  /** Nome do diálogo para leitores de tela. */
  rotulo: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    // Navegador sem showModal (antigo, ou o jsdom dos testes): abre como diálogo comum
    if (aberto && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
    if (!aberto && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      className={estilo.dialogo}
      aria-label={rotulo}
      onClose={aoFechar}
      onCancel={aoFechar}
      // Tocar fora do papel fecha (o clique cai no próprio <dialog>, que é o fundo)
      onClick={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      <div className={estilo.papel}>{children}</div>
    </dialog>
  );
}

export { estilo as onboarding };
