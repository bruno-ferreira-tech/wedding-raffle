import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Validação da assinatura dos webhooks do Mercado Pago.
 *
 * O cabeçalho `x-signature` vem como `ts=<timestamp>,v1=<hmac>`. O HMAC é
 * SHA-256 em hexadecimal, com a chave secreta da aplicação, sobre o manifesto
 * `id:<data.id da URL>;request-id:<x-request-id>;ts:<ts>;`. Partes ausentes
 * são omitidas do manifesto, como manda a documentação.
 *
 * https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
 */
export type MercadoPagoSignatureInput = {
  signatureHeader: string | undefined;
  requestId: string | undefined;
  /** `data.id` da query string da notificação. */
  dataId: string | undefined;
  secret: string;
};

export function parseSignatureHeader(
  header: string | undefined,
): { ts: string; v1: string } | null {
  if (!header || header.length > 512) return null;
  let ts = '';
  let v1 = '';
  for (const part of header.split(',')) {
    const [rawKey, ...rest] = part.split('=');
    const key = rawKey?.trim();
    const value = rest.join('=').trim();
    if (key === 'ts') ts = value;
    if (key === 'v1') v1 = value;
  }
  if (!ts || !/^[0-9a-f]{64}$/i.test(v1)) return null;
  return { ts, v1: v1.toLowerCase() };
}

export function buildManifest(
  dataId: string | undefined,
  requestId: string | undefined,
  ts: string,
): string {
  let manifest = '';
  if (dataId) {
    // Ids alfanuméricos vão em minúsculas, como manda a documentação: a
    // order `ORD01ABC` entra no manifesto como `ord01abc`.
    const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
    manifest += `id:${id};`;
  }
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;
  return manifest;
}

export function verifyMercadoPagoSignature(
  input: MercadoPagoSignatureInput,
): boolean {
  const parsed = parseSignatureHeader(input.signatureHeader);
  if (!parsed || !input.secret) return false;

  const manifest = buildManifest(input.dataId, input.requestId, parsed.ts);
  const expected = createHmac('sha256', input.secret)
    .update(manifest)
    .digest('hex');

  const a = Buffer.from(expected);
  const b = Buffer.from(parsed.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
