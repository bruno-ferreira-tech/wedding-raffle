/*
 * Fila de cortes no telão. Quando várias pessoas cortam ao mesmo tempo, todas entram na fila e
 * aparecem uma por vez, na ordem em que pagaram. Funções puras; o componente guarda a fila.
 */

export type ItemFila = { chave: string; rei?: boolean };

/** Quanto cada aviso fica na tela. O do Rei do PIX é mais longo e mais solene. */
export const AVISO_MS = 4500;
export const AVISO_REI_MS = 8000;
export const CORTE_GRANDE_MS = 6500;
/** Com fila grande, os avisos comuns encurtam para a fila não passar de uns segundos além da conta. */
export const AVISO_PRESSA_MS = 3000;
export const FILA_PRESSA = 3;

/** Cortes ainda não vistos, do mais antigo para o mais novo. A entrada vem do mais novo para o mais antigo. */
export function cortesNovos<T extends { chave: string }>(maisNovoPrimeiro: T[], vistos: ReadonlySet<string>): T[] {
  return maisNovoPrimeiro.filter((c) => !vistos.has(c.chave)).reverse();
}

/** Acrescenta ao fim da fila sem repetir quem já está nela. */
export function enfileirar<T extends { chave: string }>(fila: T[], novos: T[]): T[] {
  const ja = new Set(fila.map((c) => c.chave));
  return [...fila, ...novos.filter((c) => !ja.has(c.chave))];
}

/** Duração de um aviso: o Rei do PIX sempre ganha o tempo todo; os outros encurtam com a fila cheia. */
export function duracaoAviso(item: ItemFila, restantes: number, compacto: boolean): number {
  if (item.rei) return AVISO_REI_MS;
  const pressa = restantes >= FILA_PRESSA;
  if (compacto) return pressa ? AVISO_PRESSA_MS : AVISO_MS;
  return pressa ? AVISO_MS : CORTE_GRANDE_MS;
}