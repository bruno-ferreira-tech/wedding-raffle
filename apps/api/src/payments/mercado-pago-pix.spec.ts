import {
  MercadoPagoPixPaymentProvider,
  parseAmountCents,
  payerEmail,
  pixExpirationTime,
  toAmountString,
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

function orderBody(status: string, paid?: string) {
  return {
    id: 'ORD01ABC',
    status,
    total_amount: '40.00',
    ...(paid === undefined ? {} : { total_paid_amount: paid }),
  };
}

describe('MercadoPagoPixPaymentProvider (API de Orders)', () => {
  const expiresAt = new Date(Date.now() + 15 * 60_000);

  it('cria a order PIX com idempotência, valor em texto e referência do pedido', async () => {
    const m = mockFetch([
      {
        status: 201,
        body: {
          id: 'ORD01JQ4S4KY8HWQ6NA5PXB65B3D3',
          status: 'action_required',
          status_detail: 'waiting_transfer',
          transactions: {
            payments: [
              {
                id: 'PAY01JQ4S4KY8HWQ6NA5PXB65B3D3',
                payment_method: {
                  id: 'pix',
                  type: 'bank_transfer',
                  qr_code: '000201...',
                  qr_code_base64: 'QUJD',
                },
              },
            ],
          },
        },
      },
    ]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      const result = await provider.createPixCharge({
        orderId: 42,
        amountCents: 4000,
        buyerName: 'Ana',
        expiresAt,
      });

      expect(result).toEqual({
        provider: 'mercadopago',
        providerChargeId: 'ORD01JQ4S4KY8HWQ6NA5PXB65B3D3',
        copyPaste: '000201...',
        qrBase64: 'data:image/png;base64,QUJD',
      });

      const [call] = m.calls;
      expect(call.url).toBe('https://api.mercadopago.com/v1/orders');
      const headers = call.init.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer TEST-token');
      expect(headers['X-Idempotency-Key']).toBe(
        `wr-order-42-${expiresAt.getTime()}`,
      );
      const body = JSON.parse(call.init.body as string) as Record<
        string,
        unknown
      >;
      expect(body).toMatchObject({
        type: 'online',
        processing_mode: 'automatic',
        total_amount: '40.00',
        external_reference: '42',
        payer: { email: 'convidado+pedido42@corta-gravata.com.br' },
        transactions: {
          payments: [
            {
              amount: '40.00',
              payment_method: { id: 'pix', type: 'bank_transfer' },
              // Reserva de 15 min, mas o Mercado Pago exige no mínimo 30.
              expiration_time: 'PT30M',
            },
          ],
        },
      });
      expect(body).not.toHaveProperty('notification_url');
    } finally {
      m.restore();
    }
  });

  it('erro da API vira exceção com o status (o serviço libera os números)', async () => {
    const m = mockFetch([{ status: 400, body: { errors: [] } }]);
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

  it('order criada sem QR Code é tratada como falha', async () => {
    const m = mockFetch([{ status: 201, body: { id: 'ORD01X' } }]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      await expect(
        provider.createPixCharge({
          orderId: 1,
          amountCents: 2000,
          buyerName: 'X',
          expiresAt,
        }),
      ).rejects.toThrow(/qr_code/);
    } finally {
      m.restore();
    }
  });

  it('traduz o status da order e o valor pago em centavos', async () => {
    const m = mockFetch([
      { status: 200, body: orderBody('processed', '40.00') },
      { status: 200, body: orderBody('action_required') },
      { status: 200, body: orderBody('canceled') },
      { status: 200, body: orderBody('failed') },
      { status: 404, body: {} },
    ]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      expect(await provider.getChargeStatus('ORD1')).toEqual({
        status: 'paid',
        amountCents: 4000,
      });
      expect(await provider.getChargeStatus('ORD2')).toEqual({
        status: 'pending',
        amountCents: 4000,
      });
      expect((await provider.getChargeStatus('ORD3')).status).toBe('failed');
      expect((await provider.getChargeStatus('ORD4')).status).toBe('failed');
      expect((await provider.getChargeStatus('ORD5')).status).toBe('unknown');
      expect(m.calls[0].url).toBe('https://api.mercadopago.com/v1/orders/ORD1');
    } finally {
      m.restore();
    }
  });

  it('valor pago diferente do total aparece na consulta', async () => {
    const m = mockFetch([
      { status: 200, body: orderBody('processed', '39.00') },
    ]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      expect(await provider.getChargeStatus('ORD1')).toEqual({
        status: 'paid',
        amountCents: 3900,
      });
    } finally {
      m.restore();
    }
  });

  it('não consulta nem cancela ids que podem mudar a URL', async () => {
    const m = mockFetch([]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      expect(await provider.getChargeStatus('../../v1/users/me')).toEqual({
        status: 'unknown',
      });
      await provider.cancelCharge('ORD1/../x');
      expect(m.calls).toHaveLength(0);
    } finally {
      m.restore();
    }
  });

  it('cancela a order com chave de idempotência e acusa erro do provedor', async () => {
    const m = mockFetch([
      { status: 200, body: orderBody('canceled') },
      { status: 409, body: { errors: [] } },
    ]);
    try {
      const provider = new MercadoPagoPixPaymentProvider('TEST-token');
      await provider.cancelCharge('ORD1');
      expect(m.calls[0].url).toBe(
        'https://api.mercadopago.com/v1/orders/ORD1/cancel',
      );
      expect(m.calls[0].init.method).toBe('POST');
      const headers = m.calls[0].init.headers as Record<string, string>;
      expect(headers['X-Idempotency-Key']).toBe('wr-cancel-ORD1');
      await expect(provider.cancelCharge('ORD2')).rejects.toThrow(/409/);
    } finally {
      m.restore();
    }
  });

  it('prazo do PIX respeita o mínimo de 30 min e o máximo de 30 dias', () => {
    const now = new Date('2026-12-01T20:00:00.000Z');
    const at = (min: number) => new Date(now.getTime() + min * 60_000);
    expect(pixExpirationTime(at(15), now)).toBe('PT30M');
    expect(pixExpirationTime(at(45), now)).toBe('PT45M');
    expect(pixExpirationTime(at(44.2), now)).toBe('PT45M');
    expect(pixExpirationTime(at(60 * 24 * 40), now)).toBe('PT43200M');
  });

  it('formata valores e e-mail do pagador', () => {
    expect(toAmountString(4000)).toBe('40.00');
    expect(toAmountString(105)).toBe('1.05');
    expect(parseAmountCents('40.00')).toBe(4000);
    expect(parseAmountCents(1.05)).toBe(105);
    expect(parseAmountCents('')).toBeUndefined();
    expect(parseAmountCents(undefined)).toBeUndefined();
    expect(payerEmail(7)).toBe('convidado+pedido7@corta-gravata.com.br');
    expect(payerEmail(7, 'pix+{id}@meudominio.com')).toBe(
      'pix+7@meudominio.com',
    );
  });
});
