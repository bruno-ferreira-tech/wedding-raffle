/**
 * Foto de referência dos noivos no painel. A regra de quais desafios usam a
 * foto é a mesma da API (apps/api/src/challenges/couple-reference.ts), repetida
 * aqui para o selo aparecer enquanto o casal ainda está digitando o desafio.
 */

const PALAVRAS_DO_CASAL = new Set(['noiva', 'noivas', 'noivo', 'noivos', 'casal', 'casados', 'marido', 'esposa']);

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim();
}

function nomesDoCasal(casal: string): string[] {
  return casal
    .split(/\s*(?:&|,|\/|\+|\be\b)\s*/i)
    .map((parte) => normalizar(parte).split(' ')[0] ?? '')
    .filter((nome) => nome.length >= 3);
}

/** Parentes e conhecidos: em "o pai da noiva" a foto é do pai, não da noiva. */
const PARENTESCO = new Set([
  'pai', 'mae', 'pais', 'avo', 'avos', 'irmao', 'irma', 'irmaos', 'irmas', 'tio', 'tia', 'tios', 'tias',
  'primo', 'prima', 'primos', 'primas', 'sogro', 'sogra', 'sogros', 'cunhado', 'cunhada', 'cunhados',
  'sobrinho', 'sobrinha', 'sobrinhos', 'filho', 'filha', 'filhos', 'padrinho', 'madrinha', 'padrinhos',
  'madrinhas', 'amigo', 'amiga', 'amigos', 'amigas', 'colega', 'colegas', 'chefe', 'vizinho', 'vizinha',
  'familia', 'ex',
]);
const DE_ARTIGO = new Set(['de', 'da', 'do', 'das', 'dos']);

/**
 * O desafio fala da noiva, do noivo ou do nome de um dos dois? Não conta quando a palavra
 * só identifica outra pessoa ("pai da noiva", "amigos dos noivos", "irmã da Carol").
 */
export function usaFotoDosNoivos(desafio: string, casal: string): boolean {
  const palavras = normalizar(desafio).split(' ');
  const nomes = new Set(nomesDoCasal(casal));
  return palavras.some((p, i) => {
    if (!PALAVRAS_DO_CASAL.has(p) && !nomes.has(p)) return false;
    const deParente = DE_ARTIGO.has(palavras[i - 1] ?? '') && PARENTESCO.has(palavras[i - 2] ?? '');
    return !deParente;
  });
}

/** Lado maior da foto depois de reduzida: sobra detalhe para a IA e fica bem abaixo dos 5 MB. */
export const LADO_MAXIMO = 1600;

export function dimensoesReduzidas(largura: number, altura: number): { largura: number; altura: number } {
  const maior = Math.max(largura, altura);
  if (maior <= LADO_MAXIMO) return { largura, altura };
  const fator = LADO_MAXIMO / maior;
  return { largura: Math.round(largura * fator), altura: Math.round(altura * fator) };
}

/** Lê o arquivo escolhido, reduz e devolve um JPEG em data URL. */
export async function prepararFotoDosNoivos(arquivo: File): Promise<string> {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const { largura, altura } = dimensoesReduzidas(bitmap.width, bitmap.height);
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext('2d');
  if (!ctx) throw new Error('sem canvas');
  ctx.drawImage(bitmap, 0, 0, largura, altura);
  bitmap.close();
  return tela.toDataURL('image/jpeg', 0.86);
}
