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

/** Parentes e conhecidos: em "o pai da noiva" a foto é do pai, não da noiva. */
const PARENTESCO = new Set([
  'pai',
  'mae',
  'pais',
  'avo',
  'avos',
  'irmao',
  'irma',
  'irmaos',
  'irmas',
  'tio',
  'tia',
  'tios',
  'tias',
  'primo',
  'prima',
  'primos',
  'primas',
  'sogro',
  'sogra',
  'sogros',
  'cunhado',
  'cunhada',
  'cunhados',
  'sobrinho',
  'sobrinha',
  'sobrinhos',
  'filho',
  'filha',
  'filhos',
  'padrinho',
  'madrinha',
  'padrinhos',
  'madrinhas',
  'amigo',
  'amiga',
  'amigos',
  'amigas',
  'colega',
  'colegas',
  'chefe',
  'vizinho',
  'vizinha',
  'familia',
  'ex',
]);
const DE_ARTIGO = new Set(['de', 'da', 'do', 'das', 'dos']);

/**
 * O desafio fala dos noivos? Então a foto de referência ajuda a IA. Não conta
 * quando a palavra só identifica outra pessoa ("pai da noiva", "irmã da Carol").
 * A mesma regra está em apps/web/src/app/_painel/fotoNoivos.ts.
 */
export function usesCouplePhoto(
  challengeText: string,
  coupleNames: string,
): boolean {
  const palavras = normalizar(challengeText).split(' ');
  const nomes = new Set(nomesDoCasal(coupleNames));
  return palavras.some((p, i) => {
    if (!PALAVRAS_DO_CASAL.has(p) && !nomes.has(p)) return false;
    const deParente =
      DE_ARTIGO.has(palavras[i - 1] ?? '') &&
      PARENTESCO.has(palavras[i - 2] ?? '');
    return !deParente;
  });
}
