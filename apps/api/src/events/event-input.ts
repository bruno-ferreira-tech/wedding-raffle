import { randomInt } from 'node:crypto';
import { cleanText, stripControlChars } from '../common/text';
import { slugify } from './slug';

/**
 * Validação dos dados do casamento. Funções puras para serem testadas sem
 * banco. Toda mensagem de erro é para o casal ler.
 */

export type PrizeInput = { prizeIndex: number; label: string };

export const LIMITS = {
  minNumbers: 50,
  maxNumbers: 5000,
  minPriceCents: 100,
  maxPriceCents: 1_000_000,
  maxPrizes: 30,
  maxPrizeLabel: 120,
  maxTitle: 120,
  maxCoupleNames: 120,
  maxWelcome: 1000,
  maxUrl: 500,
  maxPixKey: 140,
} as const;

export class EventInputError extends Error {}

export const SLUG_MIN = 3;
export const SLUG_MAX = 60;

/**
 * Endereço da festa escolhido pelo casal. Aceita texto livre ("Bruno & Cris")
 * e devolve o formato de endereço ("bruno-e-cris").
 */
export function parseSlug(value: unknown): string {
  if (typeof value !== 'string') {
    throw new EventInputError('Endereço inválido.');
  }
  const slug = slugify(value).slice(0, SLUG_MAX).replace(/-+$/, '');
  if (slug.length < SLUG_MIN) {
    throw new EventInputError(
      `O endereço precisa de pelo menos ${SLUG_MIN} letras ou números.`,
    );
  }
  return slug;
}

export function generatePadrinhoPin(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export function parsePin(value: unknown): string {
  const pin =
    typeof value === 'string'
      ? value.trim()
      : typeof value === 'number'
        ? String(value)
        : '';
  if (!/^\d{4,8}$/.test(pin)) {
    throw new EventInputError('O PIN do padrinho deve ter de 4 a 8 dígitos.');
  }
  return pin;
}

export function parseTotalNumbers(value: unknown): number {
  if (value === undefined || value === null || value === '') return 1000;
  const n = Number(value);
  if (!Number.isInteger(n)) {
    throw new EventInputError('Quantidade de números inválida.');
  }
  return Math.max(LIMITS.minNumbers, Math.min(LIMITS.maxNumbers, n));
}

export function parsePriceCents(value: unknown): number {
  const n = Number(value);
  if (
    !Number.isInteger(n) ||
    n < LIMITS.minPriceCents ||
    n > LIMITS.maxPriceCents
  ) {
    throw new EventInputError(
      'Valor do número deve ficar entre R$ 1,00 e R$ 10.000,00.',
    );
  }
  return n;
}

export function parseThemeId(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-z0-9-]{2,40}$/.test(value)) {
    throw new EventInputError('Tema inválido.');
  }
  return value;
}

export function parseOptionalDate(value: unknown): Date | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new EventInputError('Data do casamento inválida.');
  }
  const d = new Date(value);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() < 2000 ||
    d.getFullYear() > 2200
  ) {
    throw new EventInputError('Data do casamento inválida.');
  }
  return d;
}

export function parseOptionalUrl(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > LIMITS.maxUrl) {
    throw new EventInputError('URL da imagem inválida.');
  }
  // Aceita caminho relativo do próprio site (ex.: /capas/a.jpg) ou http(s).
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:')
      throw new Error();
    return url.toString();
  } catch {
    throw new EventInputError('URL da imagem inválida.');
  }
}

export function parseOptionalText(value: unknown, max: number): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new EventInputError('Texto inválido.');
  const trimmed = value.trim();
  if (trimmed === '') return null;
  // Mensagem de boas-vindas pode ter quebra de linha; só remove controles.

  return stripControlChars(trimmed, '', '\n\r\t').slice(0, max);
}

export function parsePixKey(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string')
    throw new EventInputError('Chave PIX inválida.');
  const key = value.trim();
  if (key === '') return null;
  if (key.length > LIMITS.maxPixKey)
    throw new EventInputError('Chave PIX longa demais.');
  return key;
}

export function parsePixKeyType(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^[a-z_]{2,20}$/i.test(value.trim())) {
    throw new EventInputError('Tipo de chave PIX inválido.');
  }
  return value.trim().toLowerCase();
}

export function parsePrizes(value: unknown): PrizeInput[] {
  if (!Array.isArray(value)) {
    throw new EventInputError('Lista de prêmios inválida.');
  }
  if (value.length > LIMITS.maxPrizes) {
    throw new EventInputError(`No máximo ${LIMITS.maxPrizes} prêmios.`);
  }
  const prizes: PrizeInput[] = [];
  for (const raw of value) {
    const item = (raw ?? {}) as { prizeIndex?: unknown; label?: unknown };
    const label = cleanText(item.label, LIMITS.maxPrizeLabel);
    if (!label) continue; // linha vazia no formulário: ignora
    prizes.push({ prizeIndex: Number(item.prizeIndex), label });
  }
  // Reindexa 1..N na ordem recebida (ordenada pelo índice original quando válido).
  prizes.sort((a, b) =>
    Number.isFinite(a.prizeIndex) && Number.isFinite(b.prizeIndex)
      ? a.prizeIndex - b.prizeIndex
      : 0,
  );
  return prizes.map((p, i) => ({ prizeIndex: i + 1, label: p.label }));
}

export function requireText(
  value: unknown,
  max: number,
  message: string,
): string {
  const text = cleanText(value, max);
  if (!text) throw new EventInputError(message);
  return text;
}
