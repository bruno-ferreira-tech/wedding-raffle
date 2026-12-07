export type CreatePixInput = {
  orderId: number;
  amountCents: number;
  buyerName: string;
  expiresAt: Date;
};

export type CreatePixResult = {
  provider: 'stripe' | 'mercadopago' | 'fake';
  providerChargeId: string;
  copyPaste: string;
  qrBase64?: string;
};

/** Situação de uma cobrança consultada direto no provedor. */
export type ChargeStatus = {
  status: 'paid' | 'pending' | 'failed' | 'unknown';
  /** Valor efetivamente cobrado, quando o provedor informa. */
  amountCents?: number;
};

export interface PaymentProvider {
  createPixCharge(input: CreatePixInput): Promise<CreatePixResult>;
  /**
   * Consulta a cobrança no provedor. Usado pelo reconciliador para confirmar
   * pagamentos cujo webhook se perdeu. Opcional: provedor sem consulta
   * depende só do webhook.
   */
  getChargeStatus?(providerChargeId: string): Promise<ChargeStatus>;
  /**
   * Cancela no provedor uma cobrança ainda não paga, quando a reserva vence.
   * Opcional: sem ele, o QR Code só para de aceitar pagamento no prazo do
   * próprio provedor.
   */
  cancelCharge?(providerChargeId: string): Promise<void>;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

/** Tempo máximo de espera por um provedor externo. */
export const PROVIDER_TIMEOUT_MS = 10_000;
