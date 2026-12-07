import { createHmac } from 'node:crypto';
import { OrdersMaintenance } from '../src/orders/orders-maintenance.service';
import {
  PAYMENT_PROVIDER,
  type ChargeStatus,
  type CreatePixInput,
  type CreatePixResult,
  type PaymentProvider,
} from '../src/payments/types';
import { client, startApp, type TestApp } from './helpers';

/**
 * Dublê do Mercado Pago: guarda as cobranças em memória e deixa o teste
 * decidir o status de cada uma, como se o convidado tivesse pago no app do
 * banco. Assim o fluxo inteiro (pedido, webhook, reconciliador) roda sem rede.
 */
class FakeMercadoPago implements PaymentProvider {
  private seq = 900_000;
  readonly charges = new Map<string, ChargeStatus>();
  readonly canceled: string[] = [];
  down = false;

  createPixCharge(input: CreatePixInput): Promise<CreatePixResult> {
    const id = `ORD01TESTE${++this.seq}`;
    this.charges.set(id, { status: 'pending', amountCents: input.amountCents });
    return Promise.resolve({
      provider: 'mercadopago',
      providerChargeId: id,
      copyPaste: `00020126-MP-${id}`,
    });
  }

  getChargeStatus(id: string): Promise<ChargeStatus> {
    if (this.down) return Promise.reject(new Error('Mercado Pago fora do ar'));
    return Promise.resolve(this.charges.get(id) ?? { status: 'unknown' });
  }

  cancelCharge(id: string): Promise<void> {
    this.canceled.push(id);
    this.charges.set(id, { status: 'failed' });
    return Promise.resolve();
  }

  pay(id: string, amountCents?: number): void {
    const current = this.charges.get(id);
    this.charges.set(id, {
      status: 'paid',
      amountCents: amountCents ?? current?.amountCents,
    });
  }
}

const SECRET = 'segredo-webhook-e2e';

function signedHeaders(dataId: string, requestId = `req-${dataId}`) {
  const ts = String(Date.now());
  // Como o Mercado Pago faz: id alfanumérico entra em minúsculas no manifesto.
  const v1 = createHmac('sha256', SECRET)
    .update(`id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`)
    .digest('hex');
  return { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': requestId };
}

describe('Mercado Pago (provedor simulado)', () => {
  const mp = new FakeMercadoPago();
  let t: TestApp;
  let api: ReturnType<typeof client>;
  const originalEnv = { ...process.env };

  async function webhook(
    dataId: string,
    headers: Record<string, string>,
    type = 'order',
  ) {
    return fetch(
      `${t.base}/webhooks/mercadopago?data.id=${dataId}&type=${type}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify({
          type,
          action: `${type}.processed`,
          data: { id: dataId },
        }),
      },
    );
  }

  async function order(numberId: number) {
    const r = await api('POST', '/orders', {
      slug: 'demo',
      buyerName: 'Convidado MP',
      numberIds: [numberId],
    });
    expect(r.status).toBe(201);
    return r.json as { id: number; totalCents: number };
  }

  async function chargeIdOf(orderId: number): Promise<string> {
    const [row] = await t.sql<{ provider_charge_id: string }[]>`
      select provider_charge_id from orders where id = ${orderId}`;
    return row.provider_charge_id;
  }

  async function statusOf(orderId: number): Promise<string> {
    const [row] = await t.sql<
      { status: string }[]
    >`select status from orders where id = ${orderId}`;
    return row.status;
  }

  beforeAll(async () => {
    process.env.PAYMENT_PROVIDER = 'mercadopago';
    process.env.MERCADO_PAGO_ACCESS_TOKEN = 'TEST-dummy';
    process.env.MERCADO_PAGO_WEBHOOK_SECRET = SECRET;
    t = await startApp((b) =>
      b.overrideProvider(PAYMENT_PROVIDER).useValue(mp),
    );
    api = client(t.base);
    await t.sql`update events set sales_status='open' where id=1`;
    await t.sql`update raffle_numbers set status='disponivel', order_id=null, buyer_name=null
      where event_id=1 and id between 1800 and 1899`;
  });

  afterAll(async () => {
    await t.close();
    process.env = originalEnv;
  });

  it('pedido gera PIX do Mercado Pago e webhook assinado confirma', async () => {
    const o = await order(1800);
    const chargeId = await chargeIdOf(o.id);
    expect(chargeId).toMatch(/^ORD01/);

    mp.pay(chargeId);
    const res = await webhook(chargeId, signedHeaders(chargeId));
    expect(res.status).toBe(200);
    expect(await statusOf(o.id)).toBe('paid');

    // Webhook repetido (o Mercado Pago reenvia) não muda nada.
    const again = await webhook(
      chargeId,
      signedHeaders(chargeId, 'req-repetida'),
    );
    expect(again.status).toBe(200);
    expect(await statusOf(o.id)).toBe('paid');
  });

  it('webhook sem assinatura válida é recusado com 401', async () => {
    const o = await order(1801);
    const chargeId = await chargeIdOf(o.id);
    mp.pay(chargeId);

    const forged = await webhook(chargeId, {
      'x-signature': `ts=1,v1=${'0'.repeat(64)}`,
      'x-request-id': 'x',
    });
    expect(forged.status).toBe(401);
    const missing = await webhook(chargeId, {});
    expect(missing.status).toBe(401);
    expect(await statusOf(o.id)).toBe('pending');
  });

  it('aviso de order desconhecida (ex.: teste do painel) responde 200 sem efeito', async () => {
    const res = await webhook(
      'ORD01DESCONHECIDA',
      signedHeaders('ORD01DESCONHECIDA'),
    );
    expect(res.status).toBe(200);
  });

  it('aviso da API antiga (type=payment) é ignorado com 200', async () => {
    const o = await order(1806);
    const chargeId = await chargeIdOf(o.id);
    mp.pay(chargeId);
    const res = await webhook(chargeId, signedHeaders(chargeId), 'payment');
    expect(res.status).toBe(200);
    expect(await statusOf(o.id)).toBe('pending');
  });

  it('reserva vencida sem pagamento: cancela o PIX no Mercado Pago e libera o número', async () => {
    const o = await order(1807);
    const chargeId = await chargeIdOf(o.id);
    await t.sql`update orders set expires_at = now() - interval '5 minutes' where id = ${o.id}`;

    await t.app.get(OrdersMaintenance).tick();
    expect(await statusOf(o.id)).toBe('expired');
    expect(mp.canceled).toContain(chargeId);
    const [n] = await t.sql<{ status: string }[]>`
      select status from raffle_numbers where event_id = 1 and id = 1807`;
    expect(n.status).toBe('disponivel');
  });

  it('Mercado Pago fora do ar: responde 503 para ele reenviar', async () => {
    const o = await order(1802);
    const chargeId = await chargeIdOf(o.id);
    mp.down = true;
    try {
      const res = await webhook(chargeId, signedHeaders(chargeId));
      expect(res.status).toBe(503);
      expect(await statusOf(o.id)).toBe('pending');
    } finally {
      mp.down = false;
    }
  });

  it('webhook que nunca chega: o reconciliador confirma sozinho', async () => {
    const o = await order(1803);
    const chargeId = await chargeIdOf(o.id);
    mp.pay(chargeId);
    // O reconciliador só olha pedidos com mais de 1 minuto de vida.
    await t.sql`update orders set created_at = now() - interval '5 minutes' where id = ${o.id}`;

    await t.app.get(OrdersMaintenance).tick();
    expect(await statusOf(o.id)).toBe('paid');
  });

  it('valor pago diferente do pedido vira refund_required', async () => {
    const o = await order(1804);
    const chargeId = await chargeIdOf(o.id);
    mp.pay(chargeId, o.totalCents - 100);

    await webhook(chargeId, signedHeaders(chargeId));
    expect(await statusOf(o.id)).toBe('refund_required');
  });

  it('PIX pago depois do vencimento: confirmado antes de expirar a reserva', async () => {
    const o = await order(1805);
    const chargeId = await chargeIdOf(o.id);
    mp.pay(chargeId);
    await t.sql`update orders set expires_at = now() - interval '5 minutes' where id = ${o.id}`;

    // A limpeza pergunta ao Mercado Pago antes de liberar os números.
    await t.app.get(OrdersMaintenance).tick();
    expect(await statusOf(o.id)).toBe('paid');
  });
});
