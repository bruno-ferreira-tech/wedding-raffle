/*
 * Regras do convidado nos desafios (guia/telas/desafios.md). Funções puras e o
 * acesso ao armazenamento do celular, sempre protegido: sem armazenamento, tudo
 * continua funcionando só na memória.
 */

export const FOTO_LADO_MAX = 1600;
export const FOTO_QUALIDADE = 0.82;

export type MinhaFoto = { id: number; token: string; challengeId: number };
export type SituacaoDesafio = 'enviar' | 'analise' | 'telao' | 'recusada';

/** Reduz para no máximo `max` px no lado maior, mantendo a proporção. Nunca aumenta. */
export function dimensoesReduzidas(largura: number, altura: number, max = FOTO_LADO_MAX) {
  const maior = Math.max(largura, altura);
  if (maior <= max) return { largura, altura };
  const fator = max / maior;
  return { largura: Math.round(largura * fator), altura: Math.round(altura * fator) };
}

/** Situação de um desafio para este celular: a foto mais recente decide. */
export function situacaoDoDesafio(
  challengeId: number,
  minhas: MinhaFoto[],
  status: Record<number, 'pendente' | 'aprovada' | 'recusada' | undefined>,
): SituacaoDesafio {
  const fotos = minhas.filter((f) => f.challengeId === challengeId).sort((a, b) => b.id - a.id);
  if (fotos.length === 0) return 'enviar';
  // Uma aprovada vale mais que tentativas recusadas depois dela
  if (fotos.some((f) => status[f.id] === 'aprovada')) return 'telao';
  const s = status[fotos[0].id];
  if (s === 'recusada') return 'recusada';
  return 'analise';
}

/** Total da compra: com bônus e 2 pedaços ou mais, um sai de graça. */
/** Cada bônus deixa 1 pedaço de graça, mas 1 pedaço é sempre pago. */
export function totalComBonus(pedacos: number, valorCentavos: number, bonus: number | boolean) {
  const disponiveis = typeof bonus === 'number' ? bonus : bonus ? 1 : 0;
  const gratis = Math.max(0, Math.min(disponiveis, pedacos - 1));
  return { gratis, centavos: (pedacos - gratis) * valorCentavos };
}

/** O código de 6 letras citado numa mensagem de erro da API, se houver. */
export function codigoNaMensagem(mensagem: string): string | null {
  return /\b([A-Z]{6})\b/.exec(mensagem)?.[1] ?? null;
}

export function normalizarCodigo(valor: string): string | null {
  const codigo = valor.toUpperCase().replace(/[^A-Z]/g, '');
  return codigo.length === 6 ? codigo : null;
}

// ---------------------------------------------------------------------------
// Armazenamento do celular
// ---------------------------------------------------------------------------

const chaveFotos = (slug: string) => `cg-fotos-${slug}`;
const chaveBonus = (slug: string) => `cg-bonus-${slug}`;
const chaveNome = (slug: string) => `cg-nome-${slug}`;
const CHAVE_CELULAR = 'cg-celular';

function ler<T>(chave: string, padrao: T, valido: (v: unknown) => v is T): T {
  try {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return padrao;
    const v: unknown = JSON.parse(bruto);
    return valido(v) ? v : padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // sem armazenamento: segue só na memória
  }
}

const ehListaDeFotos = (v: unknown): v is MinhaFoto[] =>
  Array.isArray(v) &&
  v.every(
    (f) =>
      f && typeof f === 'object' && typeof f.id === 'number' && typeof f.token === 'string' && typeof f.challengeId === 'number',
  );
const ehListaDeTexto = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const ehTexto = (v: unknown): v is string => typeof v === 'string';

export const minhasFotos = (slug: string) => ler(chaveFotos(slug), [] as MinhaFoto[], ehListaDeFotos);
export const guardarMinhasFotos = (slug: string, fotos: MinhaFoto[]) => gravar(chaveFotos(slug), fotos.slice(-30));

export const meusBonus = (slug: string) => ler(chaveBonus(slug), [] as string[], ehListaDeTexto);
export function guardarBonus(slug: string, codigos: string[]) {
  gravar(chaveBonus(slug), [...new Set(codigos)].slice(-10));
}

export const nomeGuardado = (slug: string) => ler(chaveNome(slug), '', ehTexto);
export const guardarNome = (slug: string, nome: string) => gravar(chaveNome(slug), nome.trim().slice(0, 60));

/** Identificador aleatório deste celular: 1 bônus por celular em cada desafio. */
export function idDoCelular(): string {
  const atual = ler(CHAVE_CELULAR, '', ehTexto);
  if (/^[A-Za-z0-9_-]{16,64}$/.test(atual)) return atual;
  const novo = crypto.randomUUID().replace(/-/g, '');
  gravar(CHAVE_CELULAR, novo);
  return novo;
}

export type OrigemFoto = 'camera' | 'galeria';

/** O navegador deixa abrir a câmera aqui? (exige HTTPS ou localhost) */
export function cameraDisponivel(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
}

/** Por que a câmera não abriu, numa frase para o convidado. */
export function motivoSemCamera(erro: unknown): string {
  const nome = erro instanceof Error || (typeof DOMException !== 'undefined' && erro instanceof DOMException) ? erro.name : '';
  if (nome === 'NotAllowedError' || nome === 'SecurityError') {
    return 'O celular não deu acesso à câmera.';
  }
  if (nome === 'NotFoundError' || nome === 'OverconstrainedError') {
    return 'Não encontramos uma câmera neste aparelho.';
  }
  if (nome === 'NotReadableError' || nome === 'AbortError') {
    return 'A câmera está ocupada por outro aplicativo.';
  }
  return 'A câmera não abriu neste navegador.';
}
