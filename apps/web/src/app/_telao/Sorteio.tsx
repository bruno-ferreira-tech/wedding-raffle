'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import estilo from './sorteio.module.css';

/*
 * O sorteio no telão (guia/telas/telao-tipografico.md, com tempos pensados pela skill emil-design-eng):
 * a roleta de 4 casas que desacelera casa a casa, a última quase parando; um suspense curto;
 * a cortina com o tecido da gravata fecha e, ao abrir, revela o nome sob dois holofotes,
 * com uma chuva de pedaços da gravata. Tudo uma vez só, sem loop, e só transform e opacity.
 *
 * Linha do tempo, desde a chegada do vencedor:
 *   0 a 1,2 s   abertura (prêmio na tela, casas paradas)
 *   2,4 / 3,8 / 5,4 / 8,7 s   cada casa trava, a última arrastando os últimos dígitos
 *   8,7 a 9,5 s suspense com os 4 dígitos acesos
 *   9,5 a 10,3 s a cortina fecha
 *   10,3 s      o nome aparece: a cortina abre, os holofotes varrem e os pedaços caem
 */

export const ABERTURA_MS = 1200;
export const PARADAS_MS = [2400, 3800, 5400, 8700] as const;
export const SUSPENSE_MS = 800;
export const CORTINA_FECHA_MS = 800;

/** Altura de cada dígito no rolo, a mesma da casa (px do palco). */
const ALTURA = 280;
/** Quantas voltas completas cada rolo dá antes de parar: mais voltas, mais tempo girando. */
const VOLTAS = [3, 5, 7, 9];

function movimentoReduzido(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Uma casa da roleta: uma fita de dígitos que gira e desacelera até o dígito sorteado,
 * passa um pouco e volta (o tranco de quem trava). Com movimento reduzido, o dígito só aparece.
 */
export function Rolo({ digito, indice, travado, inicio }: { digito: string; indice: number; travado: boolean; inicio: number }) {
  const fita = useRef<HTMLSpanElement>(null);
  const alvo = Number(digito);
  const sequencia = useMemo(() => {
    const voltas = Array.from({ length: (VOLTAS[indice] ?? 3) * 10 }, (_, k) => k % 10);
    return [...voltas, ...Array.from({ length: alvo + 1 }, (_, k) => k)];
  }, [indice, alvo]);

  useLayoutEffect(() => {
    const el = fita.current;
    if (!el || movimentoReduzido() || typeof el.animate !== 'function') return;
    const fim = -(sequencia.length - 1) * ALTURA;
    // A última casa passa mais do alvo e volta com mais peso: é o momento de suspense
    const passa = indice === 3 ? ALTURA * 0.14 : ALTURA * 0.06;
    const animacao = el.animate(
      [
        // Desaceleração forte: rápido no começo, arrastando no fim (a última, mais ainda)
        { transform: 'translateY(0)', easing: indice === 3 ? 'cubic-bezier(0.3, 0.45, 0.35, 1)' : 'cubic-bezier(0.25, 0.7, 0.2, 1)' },
        { transform: `translateY(${fim - passa}px)`, offset: 0.93, easing: 'cubic-bezier(0.34, 0, 0.3, 1)' },
        { transform: `translateY(${fim}px)` },
      ],
      { duration: PARADAS_MS[indice] - ABERTURA_MS, delay: ABERTURA_MS, fill: 'backwards' },
    );
    // A posição final fica fixada no elemento e a animação segue o relógio do sorteio:
    // se o rolo for recriado no meio, continua de onde estava em vez de voltar ao zero
    el.style.transform = `translateY(${fim}px)`;
    animacao.currentTime = Math.max(0, Date.now() - inicio);
    return () => animacao.cancel();
  }, [indice, sequencia, inicio]);

  if (movimentoReduzido()) {
    return (
      <span className={estilo.casa} data-travado={travado ? '' : undefined} data-reduzido="">
        <span className={estilo.estatico}>{travado ? digito : ''}</span>
      </span>
    );
  }

  return (
    <span className={estilo.casa} data-travado={travado ? '' : undefined}>
      <span ref={fita} className={estilo.fita} aria-hidden="true">
        {sequencia.map((n, k) => (
          <span key={k}>{n}</span>
        ))}
      </span>
    </span>
  );
}

/** A cortina com o tecido da gravata: fecha sobre a roleta e abre revelando o vencedor. */
export function Cortina({ abrindo }: { abrindo: boolean }) {
  return (
    <div className={estilo.cortina} data-abrindo={abrindo ? '' : undefined} aria-hidden="true">
      <span className={estilo.cortinaEsquerda} />
      <span className={estilo.cortinaDireita} />
    </div>
  );
}

/** Dois holofotes dourados que acendem atrás da cortina, cruzam a tela e param sobre o nome. */
export function Holofotes() {
  return (
    <div className={estilo.holofotes} aria-hidden="true">
      <span data-lado="esquerda" />
      <span data-lado="direita" />
    </div>
  );
}

/** Uma salva de pedaços da gravata caindo, no lugar de confete colorido. */
export function ChuvaDePedacos() {
  return (
    <div className={estilo.chuva} aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => (
        <span
          key={i}
          style={
            {
              left: `${3 + ((i * 37) % 94)}%`,
              animationDelay: `${0.35 + (i % 6) * 0.22 + Math.floor(i / 6) * 0.15}s`,
              ['--tamanho' as string]: `${0.75 + (i % 4) * 0.18}`,
              ['--giro' as string]: `${(i % 2 ? 1 : -1) * (120 + (i % 5) * 70)}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
