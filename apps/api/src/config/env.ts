/**
 * Configuração centralizada e validada no boot.
 *
 * Tudo que a API lê de process.env passa por aqui, para que um erro de
 * configuração derrube o processo na subida e não no meio do casamento.
 */

export type NodeEnv = 'development' | 'test' | 'production';

function readInt(
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(
      `${name} deve ser inteiro entre ${min} e ${max} (recebido: ${raw})`,
    );
  }
  return value;
}

function readFloat(
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(
      `${name} deve ser número entre ${min} e ${max} (recebido: ${raw})`,
    );
  }
  return value;
}

export function nodeEnv(): NodeEnv {
  const raw = process.env.NODE_ENV;
  if (raw === 'production' || raw === 'test') return raw;
  return 'development';
}

export function isProduction(): boolean {
  return nodeEnv() === 'production';
}

/** Aceita os dois nomes que já circularam no projeto. */
export function mercadoPagoAccessToken(): string | undefined {
  return (
    process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() ||
    process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() ||
    undefined
  );
}

/** Chave secreta dos webhooks (painel do Mercado Pago > Webhooks). */
export function mercadoPagoWebhookSecret(): string | undefined {
  return process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim() || undefined;
}

export function platformFeePercent(): number {
  return readFloat('PLATFORM_FEE_PERCENT', 4.9, 0, 50);
}

export function dbPoolMax(): number {
  return readInt('DB_POOL_MAX', 20, 2, 200);
}

export function reservationMinutes(): number {
  return readInt('RESERVATION_MINUTES', 15, 2, 120);
}

export function maxNumbersPerOrder(): number {
  return readInt('MAX_NUMBERS_PER_ORDER', 5000, 1, 5000);
}

export function maxSseConnections(): number {
  return readInt('MAX_SSE_CONNECTIONS', 5000, 10, 100_000);
}

/**
 * GET /orders/:id exige ?token= (o publicToken devolvido na criação): sem ele,
 * quem troca o número na URL abriria o pedido de outra pessoa. Ligado por
 * padrão; só desliga com REQUIRE_ORDER_TOKEN=false (testes e legado).
 */
export function requireOrderToken(): boolean {
  return process.env.REQUIRE_ORDER_TOKEN !== 'false';
}

/**
 * Evento usado pelas rotas legadas que não informam slug (/telao e
 * /padrinho). Em desenvolvimento cai no evento 1 do seed; em produção só existe
 * se for configurado explicitamente.
 */
export function defaultEventId(): number | null {
  const raw = process.env.DEFAULT_EVENT_ID;
  if (raw === undefined || raw.trim() === '') {
    return isProduction() ? null : 1;
  }
  if (raw.trim() === 'none') return null;
  return readInt('DEFAULT_EVENT_ID', 1, 1, Number.MAX_SAFE_INTEGER);
}

export function realtimeDriver(): 'memory' | 'postgres' {
  const raw = process.env.REALTIME_DRIVER?.trim() || 'memory';
  if (raw !== 'memory' && raw !== 'postgres') {
    throw new Error(
      `REALTIME_DRIVER deve ser memory ou postgres (recebido: ${raw})`,
    );
  }
  return raw;
}

export function trustProxy(): number | boolean {
  const raw = process.env.TRUST_PROXY?.trim();
  if (!raw) return isProduction() ? 1 : false;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return readInt('TRUST_PROXY', 1, 0, 10);
}

/**
 * Valida o ambiente inteiro de uma vez. Chamado no bootstrap antes do Nest
 * subir, para falhar cedo com uma mensagem legível.
 */
export function validateEnv(): void {
  const errors: string[] = [];
  const prod = isProduction();

  if (!process.env.DATABASE_URL) errors.push('DATABASE_URL é obrigatório');

  const secret = process.env.SESSION_SECRET ?? '';
  if (!secret) {
    errors.push('SESSION_SECRET é obrigatório');
  } else if (prod && secret.length < 32) {
    errors.push(
      'SESSION_SECRET precisa de pelo menos 32 caracteres em produção',
    );
  }

  const provider = process.env.PAYMENT_PROVIDER;
  if (
    provider !== 'fake' &&
    provider !== 'stripe' &&
    provider !== 'mercadopago'
  ) {
    errors.push('PAYMENT_PROVIDER deve ser fake, stripe ou mercadopago');
  }
  if (provider === 'stripe') {
    if (!process.env.STRIPE_SECRET_KEY)
      errors.push(
        'STRIPE_SECRET_KEY é obrigatório com PAYMENT_PROVIDER=stripe',
      );
    if (!process.env.STRIPE_WEBHOOK_SECRET)
      errors.push(
        'STRIPE_WEBHOOK_SECRET é obrigatório com PAYMENT_PROVIDER=stripe',
      );
  }
  if (provider === 'mercadopago' && !mercadoPagoAccessToken()) {
    errors.push(
      'MERCADO_PAGO_ACCESS_TOKEN é obrigatório com PAYMENT_PROVIDER=mercadopago',
    );
  }
  if (
    prod &&
    provider === 'fake' &&
    process.env.ALLOW_FAKE_PAYMENTS !== 'true'
  ) {
    errors.push(
      'PAYMENT_PROVIDER=fake em produção exige ALLOW_FAKE_PAYMENTS=true (proteção contra deploy errado)',
    );
  }

  for (const check of [
    () => platformFeePercent(),
    () => dbPoolMax(),
    () => reservationMinutes(),
    () => maxNumbersPerOrder(),
    () => maxSseConnections(),
    () => defaultEventId(),
    () => realtimeDriver(),
    () => trustProxy(),
  ]) {
    try {
      check();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (errors.length > 0) {
    throw new Error(`Configuração inválida:\n - ${errors.join('\n - ')}`);
  }
}
