export type BalanceInputs = {
  grossRevenueCents: number;
  platformFeeCents: number;
  completedPayoutsCents: number;
  pendingPayoutsCents: number;
};

export type EventBalance = {
  grossRevenueCents: number;
  platformFeeCents: number;
  netRevenueCents: number;
  totalWithdrawnCents: number;
  availableBalanceCents: number;
};

/**
 * Saldo disponível = líquido − já sacado − saques em andamento.
 * Saques pendentes contam como reservados para não permitir sacar duas vezes
 * o mesmo dinheiro enquanto a transferência não termina.
 */
export function computeBalance(i: BalanceInputs): EventBalance {
  const netRevenueCents = i.grossRevenueCents - i.platformFeeCents;
  return {
    grossRevenueCents: i.grossRevenueCents,
    platformFeeCents: i.platformFeeCents,
    netRevenueCents,
    totalWithdrawnCents: i.completedPayoutsCents,
    availableBalanceCents: Math.max(
      0,
      netRevenueCents - i.completedPayoutsCents - i.pendingPayoutsCents,
    ),
  };
}

export function parsePayoutAmount(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0 || n > 1_000_000_000) {
    throw new Error('Valor de saque inválido.');
  }
  return n;
}

/** Compara chaves PIX ignorando espaços e maiúsculas (e-mail, aleatória). */
function sameKey(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * Destino do saque: sempre a chave cadastrada no casamento.
 *
 * O painel ainda envia a chave no corpo; ela é aceita só se for a mesma
 * cadastrada (confirmação). Qualquer outra é recusada. O tipo enviado é
 * ignorado: vale o tipo cadastrado junto com a chave.
 */
export function resolvePayoutDestination(
  registeredKey: string | null | undefined,
  registeredType: string | null | undefined,
  requestedKey?: string | null,
): { pixKey: string; pixKeyType: string } {
  const key = registeredKey?.trim();
  if (!key) {
    throw new Error(
      'Cadastre a chave PIX do casamento em Configurar antes de sacar.',
    );
  }
  if (requestedKey && !sameKey(requestedKey, key)) {
    throw new Error(
      'O saque só pode ir para a chave PIX cadastrada. Para usar outra, altere a chave em Configurar.',
    );
  }
  return { pixKey: key, pixKeyType: registeredType?.trim() || 'cpf' };
}
