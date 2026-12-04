import {
  MercadoPagoPixPaymentProvider,
  payerEmail,
  toMercadoPagoDate,
} from './mercado-pago-pix';

type FetchCall = { url: string; init: RequestInit };

function mockFetch(responses: Array<{ status: number; body: unknown }>) {
  const calls: FetchCall[] = [];
  const original = global.fetch;
  global.fetch = (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = responses.shift() ?? { status: 500, body: {} };
    return Promise.resolve(
      new Response(JSON.stringify(next.body), { status: next.status }),
    );
  };
  return { calls, restore: () => (global.fetch = original) };
}

describe('MercadoPagoPixPaymentProvider', () => {
  const expiresAt = new Date('2026-12-01T23:15:00.000Z');

  it('cria o PIX com idempotência, referência do pedido e webhook', async () => {
    const m = mockFetch([
      {
        status: 201,
        body: {
          id: 1234567890,
          point_of_interaction: {
            transaction_data: { qr_code: '000201...', qr_code_base64: 'QUJD' },
          },
        },
      },
    ]);
    try {
      const provider = new MercadoPagoPixPaymentProvider(
        'TEST-token',
        'https://api.exemplo.com/',
      );
      const result = await provider.createPixCharge({
        orderId: 42,
        amountCents: 4000,
        buyerName: 'Ana',
        expiresAt,
      });

      expect(result).toEqual({
        provider: 'mercadopago',
        providerChargeId: '1234567890',
        copyPaste: '000201...',
        qrBase64: 'data:image/png;base64,QUJD',
      });

      const [call] = m.calls;
      expect(call.url).toBe('https://api.mercadopago.com/v1/payments');
      const headers = call.init.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer TEST-token');
      expect(headers['X-Idempotency-Key']).toBe('wr-order-42');
      const body = JSON.parse(call.init.body as string) as Record<
        string,
        unknown
      >;
      expect(body).toMatchObject({
        transaction_amount: 40,
        payment_method_id: 'pix',
        external_reference: '42',
        notification_url: 'https://api.exemplo.com/webhooks/mercadopago',
        date_of_expiration: '2026-12-01T23:15:00.000+00:00',
      });
    } finally {
      m.restore();
    }
  });

  it('erro da API vira exceção com o status (o serviço libera os números)', async () => {
    const m = mockFetch([{ status: 400, body: { message: 'invalid' } }]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      await expect(
        provider.createPixCharge({
          orderId: 1,
          amountCents: 2000,
          buyerName: 'X',
          expiresAt,
        }),
      ).rejects.toThrow(/400/);
    } finally {
      m.restore();
    }
  });

  it('traduz o status do pagamento e o valor em centavos', async () => {
    const m = mockFetch([
      { status: 200, body: { status: 'approved', transaction_amount: 40 } },
      { status: 200, body: { status: 'pending', transaction_amount: 40 } },
      { status: 200, body: { status: 'rejected', transaction_amount: 40 } },
      { status: 404, body: {} },
    ]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      expect(await provider.getChargeStatus('1')).toEqual({
        status: 'paid',
        amountCents: 4000,
      });
      expect((await provider.getChargeStatus('2')).status).toBe('pending');
      expect((await provider.getChargeStatus('3')).status).toBe('failed');
      expect((await provider.getChargeStatus('4')).status).toBe('unknown');
    } finally {
      m.restore();
    }
  });

  it('não consulta ids que não são numéricos', async () => {
    const m = mockFetch([]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      expect(await provider.getChargeStatus('../../v1/users/me')).toEqual({
        status: 'unknown',
      });
      expect(m.calls).toHaveLength(0);
    } finally {
      m.restore();
    }
  });

  it('formata data e e-mail do pagador', () => {
    expect(toMercadoPagoDate(expiresAt)).toBe('2026-12-01T23:15:00.000+00:00');
    expect(payerEmail(7)).toBe('convidado+pedido7@corta-gravata.com.br');
    expect(payerEmail(7, 'pix+{id}@meudominio.com')).toBe(
      'pix+7@meudominio.com',
    );
  });
});
