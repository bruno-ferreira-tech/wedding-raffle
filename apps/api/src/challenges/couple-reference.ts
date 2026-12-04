/**
 * Foto de referência dos noivos: os desafios que falam da noiva, do noivo ou
 * do nome deles mandam essa foto junto para a IA comparar com a do convidado.
 */

/** Palavras que, sozinhas, apontam para os noivos. */
const PALAVRAS_DO_CASAL = new Set([
  'noiva',
  'noivas',
  'noivo',
  'noivos',
  'casal',
  'casados',
  'marido',
  'esposa',
]);

/** Minúsculas, sem acento e só letras: "Recém-casados!" vira "recem casados". */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim();
}

/** Primeiros nomes do casal ("Bruno & Carol" → bruno, carol). Nomes de 1 ou 2 letras são ignorados. */
export function nomesDoCasal(coupleNames: string): string[] {
  return coupleNames
    .split(/\s*(?:&|,|\/|\+|\be\b)\s*/i)
    .map((parte) => normalizar(parte).split(' ')[0] ?? '')
    .filter((nome) => nome.length >= 3);
}

/** O desafio fala dos noivos? Então a foto de referência ajuda a IA. */
export function usesCouplePhoto(
  challengeText: string,
  coupleNames: string,
): boolean {
  const palavras = new Set(normalizar(challengeText).split(' '));
  for (const p of palavras) if (PALAVRAS_DO_CASAL.has(p)) return true;
  return nomesDoCasal(coupleNames).some((nome) => palavras.has(nome));
}
