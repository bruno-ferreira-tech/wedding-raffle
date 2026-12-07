'use client';

import { useEffect, useRef, useState } from 'react';

/** Interpola um número até o valor novo em 400 ms (saída exponencial). */
export function useInterpolado(valor: number, duracao = 400): number {
  const [exibido, setExibido] = useState(valor);
  const atualRef = useRef(valor);

  useEffect(() => {
    const inicio = atualRef.current;
    if (inicio === valor) return;
    const reduzido =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduzido || typeof requestAnimationFrame === 'undefined') {
      atualRef.current = valor;
      setExibido(valor);
      return;
    }
    let quadro = 0;
    const t0 = performance.now();
    const passo = (agora: number) => {
      const p = Math.min(1, (agora - t0) / duracao);
      const e = 1 - Math.pow(2, -10 * p);
      const v = inicio + (valor - inicio) * (p === 1 ? 1 : e);
      atualRef.current = v;
      setExibido(v);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, duracao]);

  return exibido;
}
