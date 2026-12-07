export type SendPixTransferInput = {
  amountCents: number;
  pixKey: string;
  pixKeyType: string;
  description: string;
  /** Id do saque: chave de idempotência para o provedor real. */
  payoutId: number;
};

export type SendPixTransferResult = {
  transferId: string;
  /**
   * pending: registrado, mas a transferência ainda vai acontecer (manual ou
   * assíncrona). O valor continua reservado no saldo.
   */
  status: 'completed' | 'failed' | 'pending';
  failureReason?: string;
};

export interface PayoutTransferProvider {
  sendPixTransfer(input: SendPixTransferInput): Promise<SendPixTransferResult>;
}

/** Simula transferência concluída. Só para desenvolvimento e testes. */
export class FakePayoutTransferProvider implements PayoutTransferProvider {
  sendPixTransfer(input: SendPixTransferInput): Promise<SendPixTransferResult> {
    return Promise.resolve({
      transferId: `tr_fake_${input.payoutId}`,
      status: 'completed',
    });
  }
}

/**
 * Sem integração de transferência automática: o saque fica pendente para a
 * equipe pagar manualmente. Usado sempre que o pagamento é real, para nunca
 * marcar como "Transferido" um dinheiro que não saiu.
 */
export class ManualPayoutTransferProvider implements PayoutTransferProvider {
  sendPixTransfer(input: SendPixTransferInput): Promise<SendPixTransferResult> {
    return Promise.resolve({
      transferId: `manual_${input.payoutId}`,
      status: 'pending',
    });
  }
}

export function createPayoutTransferProvider(): PayoutTransferProvider {
  return process.env.PAYMENT_PROVIDER === 'fake'
    ? new FakePayoutTransferProvider()
    : new ManualPayoutTransferProvider();
}

export const PAYOUT_TRANSFER_PROVIDER = Symbol('PAYOUT_TRANSFER_PROVIDER');
