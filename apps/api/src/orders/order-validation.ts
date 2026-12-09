import { cleanText } from '../common/text';

/** Mantido para compatibilidade; o valor efetivo vem de RESERVATION_MINUTES no env. */
export const RESERVATION_MINUTES = 15;
export const MIN_NUMBER_ID = 1;
/** Maior cartela que um casamento pode ter (ver EventsService.create). */
export const MAX_NUMBER_ID = 5000;
export const MAX_BUYER_NAME_LENGTH = 80;
export const DEFAULT_MAX_NUMBERS_PER_ORDER = MAX_NUMBER_ID;

/**
 * Pedido validado. `quantity` é sempre preenchido. `numberIds` só existe
 * quando o cliente escolheu números específicos (modo antigo, ainda usado
 * pela venda do padrinho); sem ele, a API sorteia os números livres.
 */
export type CreateOrderInput = {
  buyerName: string;
  quantity: number;
  numberIds?: number[];
};

export type CreateOrderLimits = {
  /** Maior número existente na cartela deste casamento. */
  maxNumberId?: number;
  /** Quantos números um pedido pode levar de uma vez. */
  maxCount?: number;
};

/**
 * Valida o corpo de um pedido. Os números saem ordenados: reservar sempre na
 * mesma ordem evita deadlock entre dois pedidos que disputam números em comum.
 */
export function parseCreateOrderInput(
  raw: { buyerName?: unknown; numberIds?: unknown; quantity?: unknown },
  limits: CreateOrderLimits = {},
): CreateOrderInput {
  const maxNumberId = limits.maxNumberId ?? MAX_NUMBER_ID;
  const maxCount = limits.maxCount ?? DEFAULT_MAX_NUMBERS_PER_ORDER;

  const buyerName = cleanText(raw.buyerName, MAX_BUYER_NAME_LENGTH);
  if (!buyerName) {
    throw new Error('Nome do comprador é obrigatório');
  }

  const hasQuantity = raw.quantity !== undefined && raw.quantity !== null;
  const hasNumbers = raw.numberIds !== undefined && raw.numberIds !== null;
  if (hasQuantity && hasNumbers) {
    throw new Error('Envie a quantidade ou os números, não os dois');
  }

  if (hasQuantity) {
    const quantity = raw.quantity;
    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      throw new Error('Quantidade inválida');
    }
    if (quantity > maxCount) {
      throw new Error(`Máximo de ${maxCount} números por pedido`);
    }
    if (quantity > maxNumberId) {
      throw new Error('Quantidade maior que a gravata');
    }
    return { buyerName, quantity };
  }

  if (!Array.isArray(raw.numberIds) || raw.numberIds.length === 0) {
    throw new Error('Selecione ao menos um número');
  }

  if (raw.numberIds.length > maxCount) {
    throw new Error(`Máximo de ${maxCount} números por pedido`);
  }

  const seen = new Set<number>();

  for (const value of raw.numberIds) {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      throw new Error('Número(s) inválido(s)');
    }
    if (value < MIN_NUMBER_ID || value > maxNumberId) {
      throw new Error('Número(s) inválido(s)');
    }
    if (seen.has(value)) {
      throw new Error('Número(s) duplicado(s)');
    }
    seen.add(value);
  }

  const numberIds = [...seen].sort((a, b) => a - b);
  return { buyerName, quantity: numberIds.length, numberIds };
}

export function reservationExpiresAt(
  now: Date = new Date(),
  minutes: number = RESERVATION_MINUTES,
): Date {
  return new Date(now.getTime() + minutes * 60_000);
}
