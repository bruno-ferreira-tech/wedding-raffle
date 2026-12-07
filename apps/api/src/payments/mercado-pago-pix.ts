import type {
  ChargeStatus,
  CreatePixInput,
  CreatePixResult,
  PaymentProvider,
} from './types';
import { PROVIDER_TIMEOUT_MS } from './types';

const MP_API = 'https://api.mercadopago.com';

/** Limites do prazo do PIX na API de Orders: de 30 minutos a 30 dias. */
const MIN_PIX_MINUTES = 30;
const MAX_PIX_MINUTES = 30 * 24 * 60;

/** Ids de order do Mercado Pago (`ORD01...`). Nada que mude o caminho da URL. */
const ORDER_ID_RE = /^[A-Za-z0-9]{1,64}$/;

export function isMercadoPagoOrderId(id: string): boolean {
  return ORDER_ID_RE.test(id);
}

/**
 * Prazo do PIX em duração ISO 8601 (`PT30M`). A API de Orders não aceita
 * menos de 30 minutos; se a nossa reserva for mais curta, o PIX dura 30
 * minutos e, quando a reserva vence, a API cancela a order no Mercado Pago
 * (ver `cancelCharge`).
 */
export function pixExpirationTime(expiresAt: Date, now = new Date()): string {
  const minutes = Math.ceil((expiresAt.getTime() - now.getTime()) / 60_000);
  const clamped = Math.min(MAX_PIX_MINUTES, Math.max(MIN_PIX_MINUTES, minutes));
  return `PT${clamped}M`;
}

/** Valor em reais no formato que a API de Orders exige: texto com 2 casas. */
export function toAmountString(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** "40.00" (ou 40) para 4000. Retorna undefined para o que não for número. */
export function parseAmountCents(value: unknown): number | undefined {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;
  return Number.isFinite(n) ? Math.round(n * 100) : undefined;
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

type MercadoPagoOrder = {
  id?: string;
  status?: string;
  status_detail?: string;
  total_amount?: string | number;
  total_paid_amount?: string | number;
  transactions?: {
    payments?: Array<{
      id?: string;
      status?: string;
      amount?: string | number;
      paid_amount?: string | number;
      payment_method?: {
        qr_code?: string;
        qr_code_base64?: string;
        ticket_url?: string;
      };
    }>;
  };
};

/**
 * Mercado Pago PIX pela API de Orders (`/v1/orders`), que substitui a antiga
 * `/v1/payments`. O webhook não vai no corpo da order: ele é configurado no
 * painel da aplicação (evento "Order").
 */
export class MercadoPagoPixPaymentProvider implements PaymentProvider {
  constructor(
    private readonly accessToken: string,
    private readonly payerEmailTemplate?: string,
  ) {}

  private headers(idempotencyKey?: string): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.accessToken}`,
      'Content-Type': 'application/json',
    };
    if (idempotencyKey) headers['X-Idempotency-Key'] = idempotencyKey;
    return headers;
  }

  async createPixCharge(input: CreatePixInput): Promise<CreatePixResult> {
    if (!this.accessToken) {
      throw new Error('MERCADO_PAGO_ACCESS_TOKEN is required');
    }

    const amount = toAmountString(input.amountCents);
    const body = {
      type: 'online',
      processing_mode: 'automatic',
      external_reference: String(input.orderId),
      description: `Corta-Gravata - Pedido #${input.orderId}`,
      total_amount: amount,
      payer: {
        email: payerEmail(input.orderId, this.payerEmailTemplate),
        first_name: input.buyerName.slice(0, 60),
      },
      transactions: {
        payments: [
          {
            amount,
            payment_method: { id: 'pix', type: 'bank_transfer' },
            expiration_time: pixExpirationTime(input.expiresAt),
          },
        ],
      },
    };

    const response = await fetch(`${MP_API}/v1/orders`, {
      method: 'POST',
      // Estável por pedido (o vencimento da reserva é único por pedido): se a
      // chamada for repetida, o Mercado Pago devolve a MESMA order. Incluir o
      // vencimento evita colisão quando o banco de teste é recriado e os
      // números de pedido se repetem.
      headers: this.headers(
        `wr-order-${input.orderId}-${input.expiresAt.getTime()}`,
      ),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Mercado Pago order creation failed (${response.status}): ${errorText.slice(0, 500)}`,
      );
    }

    const data = (await response.json()) as MercadoPagoOrder;
    const method = data.transactions?.payments?.[0]?.payment_method;
    const copyPaste = method?.qr_code;
    const qrBase64 = method?.qr_code_base64;

    if (!data.id || !isMercadoPagoOrderId(data.id)) {
      throw new Error('Mercado Pago order was created without a valid id');
    }
    if (!copyPaste) {
      throw new Error(
        `Mercado Pago order ${data.id} was created but qr_code was missing`,
      );
    }

    return {
      provider: 'mercadopago',
      providerChargeId: data.id,
      copyPaste,
      // Só o conteúdo da imagem: quem exibe monta o `data:image/png;base64,`.
      qrBase64: qrBase64
        ? qrBase64.replace(/^data:image\/\w+;base64,/, '')
        : undefined,
    };
  }

  async getChargeStatus(providerChargeId: string): Promise<ChargeStatus> {
    if (!isMercadoPagoOrderId(providerChargeId)) {
      return { status: 'unknown' };
    }

    const response = await fetch(`${MP_API}/v1/orders/${providerChargeId}`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });

    if (response.status === 404) return { status: 'unknown' };
    if (!response.ok) {
      throw new Error(`Mercado Pago order lookup failed (${response.status})`);
    }

    const order = (await response.json()) as MercadoPagoOrder;
    const payment = order.transactions?.payments?.[0];
    // Valor efetivamente pago; se a API não informar, cai no valor da order.
    const amountCents =
      parseAmountCents(order.total_paid_amount) ??
      parseAmountCents(payment?.paid_amount) ??
      parseAmountCents(order.total_amount);

    switch (order.status) {
      case 'processed':
        return { status: 'paid', amountCents };
      case 'created':
      case 'processing':
      case 'action_required':
        return { status: 'pending', amountCents };
      case 'canceled':
      case 'failed':
      case 'expired':
      case 'refunded':
      case 'charged_back':
        return { status: 'failed', amountCents };
      default:
        return { status: 'unknown', amountCents };
    }
  }

  /**
   * Cancela a order ainda não paga, para o QR Code deixar de aceitar
   * pagamento depois que a reserva venceu. Se o convidado pagar no exato
   * instante, o cancelamento falha e o pagamento atrasado segue o fluxo
   * normal (recupera os números ou marca para estorno).
   */
  async cancelCharge(providerChargeId: string): Promise<void> {
    if (!isMercadoPagoOrderId(providerChargeId)) return;

    const response = await fetch(
      `${MP_API}/v1/orders/${providerChargeId}/cancel`,
      {
        method: 'POST',
        headers: this.headers(`wr-cancel-${providerChargeId}`),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      },
    );
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Mercado Pago order cancel failed (${response.status}): ${errorText.slice(0, 300)}`,
      );
    }
  }
}
