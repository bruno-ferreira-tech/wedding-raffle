'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { formatBRL } from '@/lib/money';
import { useInterpolado } from '../_landing/useInterpolado';
import { PEDACOS } from './GravataPalco';
import { VARIANTES } from './variantes';

export const COTA_CENTAVOS = 2000;
export const TAXA = 0.049;

// A barra mostra só a rodada de que a página faz parte
function daMesmaRodada(atual: string) {
  const rodada = VARIANTES.find((v) => v.href === atual)?.rodada ?? 2;
  return VARIANTES.filter((v) => v.rodada === rodada);
}

/**
 * Símbolo da marca: a gravata com a ponta já cortada no picote dourado.
 * Desenhado para ler em 24 px; usa a cor do texto e o ouro do design system.
 */
export function Simbolo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 32" className={`palco-simbolo ${className ?? ''}`} aria-hidden="true">
      <path d="M8 1h8l-1.6 5.2H9.6z" fill="currentColor" />
      <path d="M9.6 6.8h4.8L18 21.4H6z" fill="currentColor" />
      <path d="M3 23.2h18" stroke="var(--cg-ouro, #c99a3f)" strokeWidth="1.6" strokeDasharray="2.2 1.8" />
      <path d="M6.6 25.2h10.8L12 31z" fill="currentColor" transform="rotate(9 12 27)" />
    </svg>
  );
}

/** Barra de cima das heros de comparação: marca, troca de variante e entrada. */export function BarraDoPalco({ atual, naComparacao = true }: { atual: string; naComparacao?: boolean }) {
  return (
    <header className="palco-barra">
      <Link href="/" className="palco-marca" aria-label="Corta-Gravata, página inicial">
        <Simbolo />
        <span>Corta-Gravata</span>
      </Link>
      {naComparacao ? (
        <nav aria-label="Versões da página inicial" className="palco-variantes">
          {daMesmaRodada(atual).map((v) => (
            <Link key={v.href} href={v.href} aria-current={v.href === atual ? 'page' : undefined}>
              {v.nome}
            </Link>
          ))}
        </nav>
      ) : null}
      <Link href="/login" className="palco-entrar">
        Entrar
      </Link>
    </header>
  );
}

export type Estouro = { id: number; x: number; y: number };

/** Estado comum das heros: pedaços cortados, total interpolado e os "+ R$ 20,00" que sobem. */
export function usePlacar() {
  const [cortados, setCortados] = useState(0);
  const [estouros, setEstouros] = useState<Estouro[]>([]);
  const total = useInterpolado(cortados * COTA_CENTAVOS, 500);
  const proximoId = useRef(0);

  const registrarCorte = useCallback((x?: number, y?: number) => {
    setCortados((c) => Math.min(PEDACOS, c + 1));
    if (x === undefined || y === undefined) return null;
    proximoId.current += 1;
    const id = proximoId.current;
    setEstouros((atual) => [...atual, { id, x, y }]);
    window.setTimeout(() => setEstouros((atual) => atual.filter((e) => e.id !== id)), 1300);
    return id;
  }, []);

  const zerar = useCallback(() => setCortados(0), []);

  return {
    cortados,
    acabou: cortados >= PEDACOS,
    total: formatBRL(Math.round(total)),
    estouros,
    registrarCorte,
    zerar,
  };
}

export const liquidoPorNumero = formatBRL(Math.round(COTA_CENTAVOS * (1 - TAXA)));
export const valorDaCota = formatBRL(COTA_CENTAVOS);
