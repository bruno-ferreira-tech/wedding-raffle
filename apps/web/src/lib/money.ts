export const PRICE_CENTS = 2000;
export const MIN_NUMBER_ID = 1;
export const MAX_NUMBER_ID = 2000;

export function parseNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n < MIN_NUMBER_ID || n > MAX_NUMBER_ID) {
    return null;
  }
  return n;
}

export function formatRaffleNumber(id: number): string {
  return String(id).padStart(4, '0');
}

export function formatBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

/**
 * Lê um valor digitado em pt-BR ("1.234,56", "1234,5", "R$ 50") e devolve centavos.
 * Sem vírgula, um ponto seguido de exatamente três dígitos é milhar ("1.234");
 * caso contrário é decimal ("12.5"). Texto inválido devolve 0.
 */
export function parseBRLToCents(texto: string): number {
  let limpo = texto.replace(/[R$\s ]/g, '');
  if (!limpo) return 0;
  if (limpo.includes(',')) {
    limpo = limpo.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    limpo = limpo.replace(/\./g, '');
  }
  if (!/^\d+(\.\d*)?$/.test(limpo)) return 0;
  return Math.round(Number(limpo) * 100) || 0;
}

/** Valor em reais sem o símbolo, para placeholders: 123456 vira "1.234,56". */
export function formatReais(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
}

export function totalCents(count: number, unitPriceCents: number = PRICE_CENTS): number {
  return count * unitPriceCents;
}
