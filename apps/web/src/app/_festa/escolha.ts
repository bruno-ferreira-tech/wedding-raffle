import type { NumberBoardCell } from '@/lib/api';

/*
 * Regras de escolha de pedaços na página da festa (guia/telas/festa.md).
 * Puras e sem React, para serem testadas sozinhas.
 */

export const TAMANHO_DA_FAIXA = 100;
export const ATALHOS_DE_QUANTIDADE = [1, 3, 5, 10] as const;

export type Faixa = { inicio: number; fim: number; livres: number };

/** Ids livres, sem os que a pessoa já escolheu. */
export function livresFora(celulas: NumberBoardCell[], escolhidos: number[]): number[] {
  const ja = new Set(escolhidos);
  return celulas.filter((c) => c.status === 'disponivel' && !ja.has(c.id)).map((c) => c.id);
}

/**
 * Sorteia `quantidade` pedaços livres que ainda não foram escolhidos.
 * `aleatorio` é injetável para os testes; devolve em ordem crescente.
 */
export function sortearPedacos(
  celulas: NumberBoardCell[],
  quantidade: number,
  escolhidos: number[] = [],
  aleatorio: () => number = Math.random,
): number[] {
  const pool = livresFora(celulas, escolhidos);
  const n = Math.max(0, Math.min(quantidade, pool.length));
  // Fisher-Yates parcial: só as n primeiras posições
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(aleatorio() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n).sort((a, b) => a - b);
}

/** Troca um pedaço escolhido por outro livre; devolve null se não houver livre. */
export function trocarPedaco(
  celulas: NumberBoardCell[],
  escolhidos: number[],
  sai: number,
  aleatorio: () => number = Math.random,
): number[] | null {
  const [novo] = sortearPedacos(celulas, 1, escolhidos, aleatorio);
  if (novo === undefined) return null;
  return escolhidos.map((id) => (id === sai ? novo : id)).sort((a, b) => a - b);
}

/** Faixas de 100 pedaços com a contagem de livres de cada uma. */
export function faixas(celulas: NumberBoardCell[], tamanho = TAMANHO_DA_FAIXA): Faixa[] {
  if (celulas.length === 0) return [];
  const maior = celulas.reduce((m, c) => Math.max(m, c.id), 0);
  const lista: Faixa[] = [];
  for (let inicio = 1; inicio <= maior; inicio += tamanho) {
    const fim = Math.min(maior, inicio + tamanho - 1);
    const livres = celulas.filter((c) => c.id >= inicio && c.id <= fim && c.status === 'disponivel').length;
    lista.push({ inicio, fim, livres });
  }
  return lista;
}

/** Os `n` pedaços livres mais próximos de `id` (para "já foi, os mais perto são..."). */
export function vizinhosLivres(celulas: NumberBoardCell[], id: number, n = 2): number[] {
  return celulas
    .filter((c) => c.status === 'disponivel' && c.id !== id)
    .map((c) => c.id)
    .sort((a, b) => Math.abs(a - id) - Math.abs(b - id) || a - b)
    .slice(0, n)
    .sort((a, b) => a - b);
}

/** Pedaços escolhidos que deixaram de estar livres (alguém comprou antes). */
export function perdidos(celulas: NumberBoardCell[], escolhidos: number[]): number[] {
  const status = new Map(celulas.map((c) => [c.id, c.status]));
  return escolhidos.filter((id) => status.get(id) !== 'disponivel');
}
