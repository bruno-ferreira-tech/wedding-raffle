import type {
  ChargeStatus,
  CreatePixInput,
  CreatePixResult,
  PaymentProvider,
} from './types';
import { PROVIDER_TIMEOUT_MS } from './types';

const MP_API = 'https://api.mercadopago.com';

/**
 * A API pede data com fuso explícito (`2026-12-01T20:15:00.000-03:00`).
 * Mandamos sempre em UTC, no formato `+00:00` em vez de `Z`.
 */
export function toMercadoPagoDate(date: Date): string {
  return date.toISOString().replace('Z', '+00:00');
}

/**
 * O PIX exige e-mail do pagador, mas o convidado não informa e-mail. Por
 * padrão geramos um por pedido; MERCADO_PAGO_PAYER_EMAIL permite trocar o
 * modelo (use `{id}` para o número do pedido). Não use o e-mail da própria
 * conta do Mercado Pago: a API recusa pagador igual ao recebedor.
 */
export function payerEmail(orderId: number, template?: string): string {
  const model = template?.trim() || 'convidado+pedido{id}@corta-gravata.com.br';
  return model.replace('{id}', String(orderId));
}

/**
 * Mercado Pago PIX via /v1/payments.
 */
export class MercadoPagoPixPaymentProvider implements PaymentProvider {
  constructor(
    private readonly accessToken: string,
    /** URL pública da API, para o Mercado Pago chamar o webhook. */
    private readonly publicApiUrl?: string,
    private readonly payerEmailTemplate?: string,
  ) {}

  async createPixCharge(input: CreatePixInput): Promise<CreatePixResult> {
    if (!this.accessToken) {
      throw new Error('MERCADO_PAGO_ACCESS_TOKEN is required');
    }

    const amountInReais = Number((input.amountCents / 100).toFixed(2));
    const body: Record<string, unknown> = {
      transaction_amount: amountInReais,
      description: `Corta-Gravata - Pedido #${input.orderId}`,
      payment_method_id: 'pix',
      external_reference: String(input.orderId),
      payer: {
        email: payerEmail(input.orderId, this.payerEmailTemplate),
        first_name: input.buyerName,
      },
      date_of_expiration: toMercadoPagoDate(input.expiresAt),
      metadata: {
        order_id: input.orderId,
      },
    };
    if (this.publicApiUrl) {
      body.notification_url = `${this.publicApiUrl.replace(/\/$/, '')}/webhooks/mercadopago`;
    }

    const response = await fetch(`${MP_API}/v1/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        // Estável por pedido: se a chamada for repetida (timeout, retry), o
        // Mercado Pago devolve a MESMA cobrança em vez de criar outra.
        'X-Idempotency-Key': `wr-order-${input.orderId}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Mercado Pago Payment creation failed (${response.status}): ${errorText.slice(0, 500)}`,
      );
    }

    const data = (await response.json()) as {
      id: number | string;
      point_of_interaction?: {
        transaction_data?: {
          qr_code?: string;
          qr_code_base64?: string;
        };
      };
    };

    const copyPaste = data.point_of_interaction?.transaction_data?.qr_code;
    const qrBase64 =
      data.point_of_interaction?.transaction_data?.qr_code_base64;

    if (!copyPaste) {
      throw new Error(
        'Mercado Pago PIX payment was created but qr_code was missing from transaction_data',
      );
    }

    return {
      provider: 'mercadopago',
      providerChargeId: String(data.id),
      copyPaste,
      qrBase64: qrBase64 ? `data:image/png;base64,${qrBase64}` : undefined,
    };
  }

  async getChargeStatus(providerChargeId: string): Promise<ChargeStatus> {
    if (!/^\d{1,20}$/.test(providerChargeId)) {
      return { status: 'unknown' };
    }

    const response = await fetch(`${MP_API}/v1/payments/${providerChargeId}`, {
      headers: { Authorization: `Bearer ${this.accessToken}` },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });

    if (response.status === 404) return { status: 'unknown' };
    if (!response.ok) {
      throw new Error(
        `Mercado Pago payment lookup failed (${response.status})`,
      );
    }

    const payment = (await response.json()) as {
      status?: string;
      transaction_amount?: number;
    };

    const amountCents =
      typeof payment.transaction_amount === 'number'
        ? Math.round(payment.transaction_amount * 100)
        : undefined;

    switch (payment.status) {
      case 'approved':
        return { status: 'paid', amountCents };
      case 'pending':
      case 'in_process':
      case 'authorized':
        return { status: 'pending', amountCents };
      case 'rejected':
      case 'cancelled':
      case 'refunded':
      case 'charged_back':
        return { status: 'failed', amountCents };
      default:
        return { status: 'unknown', amountCents };
    }
  }
}
