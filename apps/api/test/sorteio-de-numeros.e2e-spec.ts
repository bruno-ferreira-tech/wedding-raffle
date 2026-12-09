import {
  client,
  has5xx,
  registerCouple,
  startApp,
  type TestApp,
} from './helpers';

type Created = { id: number; slug: string };
type OrderJson = { id: number; numberIds: number[]; totalCents: number };

/**
 * Convidado pede só a quantidade; a API sorteia os números livres dentro do
 * banco. Cartelas de 50 números (o mínimo) para esgotar rápido.
 */
describe('Pedido por quantidade (a API sorteia os números)', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;

  async function createEvent(): Promise<Created> {
    const auth = await registerCouple(
      t.base,
      `sorteio-${Math.random().toString(36).slice(2, 7)}`,
    );
    const r = await api(
      'POST',
      '/dashboard/events',
      { coupleNames: 'Ana & Rui', totalNumbers: 50 },
      { headers: auth },
    );
    expect(r.status).toBe(201);
    return r.json as Created;
  }

  function buy(slug: string, quantity: number, buyerName = 'Convidado') {
    return api('POST', '/orders', { slug, buyerName, quantity });
  }

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
  });

  afterAll(async () => {
    await t.close();
  });

  it('reserva a quantidade pedida com números livres da cartela', async () => {
    const e = await createEvent();
    const r = await buy(e.slug, 3, 'Ana');
    expect(r.status).toBe(201);
    const order = r.json as OrderJson;
    expect(order.numberIds).toHaveLength(3);
    expect(new Set(order.numberIds).size).toBe(3);
    for (const n of order.numberIds) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(50);
    }

    const rows = await t.sql<{ status: string; order_id: number }[]>`
      select status, order_id from raffle_numbers
      where event_id = ${e.id} and id in ${t.sql(order.numberIds)}`;
    expect(rows).toHaveLength(3);
    expect(rows.every((x) => x.status === 'reservado')).toBe(true);
    expect(rows.every((x) => x.order_id === order.id)).toBe(true);
  });

  it('25 convidados ao mesmo tempo esgotam a gravata sem erro e sem número repetido', async () => {
    const e = await createEvent();
    const results = await Promise.all(
      Array.from({ length: 25 }, (_, i) => buy(e.slug, 2, `Convidado ${i}`)),
    );

    expect(has5xx(results)).toBe(false);
    expect(results.map((r) => r.status)).toEqual(Array(25).fill(201));

    const all = results.flatMap((r) => (r.json as OrderJson).numberIds);
    expect(all).toHaveLength(50);
    expect(new Set(all).size).toBe(50);

    const [{ n }] = await t.sql<{ n: number }[]>`
      select count(*)::int as n from raffle_numbers
      where event_id = ${e.id} and status = 'disponivel'`;
    expect(n).toBe(0);

    const late = await buy(e.slug, 1);
    expect(late.status).toBe(409);
    expect(late.json.message).toMatch(/Todos os pedaços/);
  });

  it('pedido maior que o que sobrou diz quantos restam e não reserva nada', async () => {
    const e = await createEvent();
    expect((await buy(e.slug, 49)).status).toBe(201);

    const r = await buy(e.slug, 3);
    expect(r.status).toBe(409);
    expect(r.json.message).toBe('Restam só 1 pedaço.');
    expect(r.json.available).toBe(1);

    const [{ n }] = await t.sql<{ n: number }[]>`
      select count(*)::int as n from raffle_numbers
      where event_id = ${e.id} and status = 'disponivel'`;
    expect(n).toBe(1);
  });

  it('gravata cheia com reserva vencida: libera a reserva e atende o pedido novo', async () => {
    const e = await createEvent();
    const first = await buy(e.slug, 50);
    expect(first.status).toBe(201);
    const firstId = (first.json as OrderJson).id;
    await t.sql`update orders set expires_at = now() - interval '5 minutes'
      where id = ${firstId}`;

    const r = await buy(e.slug, 2);
    expect(r.status).toBe(201);
    expect((r.json as OrderJson).numberIds).toHaveLength(2);

    const [old] = await t.sql<{ status: string }[]>`
      select status from orders where id = ${firstId}`;
    expect(old.status).toBe('expired');
  });

  it('valida a quantidade', async () => {
    const e = await createEvent();
    for (const quantity of [0, -2, 1.5, '3']) {
      expect((await buy(e.slug, quantity as number)).status).toBe(400);
    }
    expect((await buy(e.slug, 51)).status).toBe(400);
    const both = await api('POST', '/orders', {
      slug: e.slug,
      buyerName: 'X',
      quantity: 2,
      numberIds: [1, 2],
    });
    expect(both.status).toBe(400);
  });

  it('valor do pedido é quantidade vezes o preço do pedaço', async () => {
    const e = await createEvent();
    const [{ price }] = await t.sql<{ price: number }[]>`
      select ticket_price_cents as price from events where id = ${e.id}`;
    const r = await buy(e.slug, 4);
    expect(r.status).toBe(201);
    expect((r.json as OrderJson).totalCents).toBe(price * 4);
  });
});
