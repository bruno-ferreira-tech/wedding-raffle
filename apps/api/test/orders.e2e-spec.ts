import { client, has5xx, startApp, tally, type TestApp } from './helpers';

/**
 * Compra, confirmação e expiração sob concorrência real (Postgres de verdade,
 * requisições simultâneas). Usa o casamento demo (id 1) do seed.
 */
describe('Pedidos sob concorrência', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
    await t.sql`update raffle_numbers set status='disponivel', order_id=null, buyer_name=null where event_id=1`;
    await t.sql`update events set sales_status='open' where id=1`;
    await t.sql`delete from draw_results where event_id=1`;
    await t.sql`delete from orders where event_id=1`;
  });

  afterAll(async () => {
    await t.close();
  });

  it('100 convidados no mesmo número: exatamente 1 vence, 99 recebem 409', async () => {
    const rs = await Promise.all(
      Array.from({ length: 100 }, (_, i) =>
        api('POST', '/orders', {
          slug: 'demo',
          buyerName: `Convidado ${i}`,
          numberIds: [7],
        }),
      ),
    );
    expect(tally(rs)).toEqual({ 201: 1, 409: 99 });
    const [{ n }] = await t.sql<{ n: number }[]>`
      select count(*)::int n from raffle_numbers where event_id=1 and id=7 and status='reservado'`;
    expect(n).toBe(1);
  });

  it('pedidos com números sobrepostos nunca vendem o mesmo número duas vezes', async () => {
    const rs = await Promise.all(
      Array.from({ length: 100 }, (_, i) => {
        const base = 100 + ((i * 7) % 38);
        return api('POST', '/orders', {
          slug: 'demo',
          buyerName: `B${i}`,
          numberIds: [base, base + 1, base + 2],
        });
      }),
    );
    expect(has5xx(rs)).toBe(false);

    const won = rs.filter((r) => r.status === 201).map((r) => r.json);
    const claimed = won.flatMap((o: { numberIds: number[] }) => o.numberIds);
    expect(new Set(claimed).size).toBe(claimed.length);

    const [{ n }] = await t.sql<{ n: number }[]>`
      select count(*)::int n from raffle_numbers
      where event_id=1 and status='reservado' and id between 100 and 142`;
    expect(n).toBe(claimed.length);

    const conflict = rs.find((r) => r.status === 409);
    expect(Array.isArray(conflict?.json?.unavailable)).toBe(true);

    // Confirmação repetida (3x em paralelo, como webhook duplicado).
    const confirms = await Promise.all(
      won.flatMap((o: { id: number }) =>
        [1, 2, 3].map(() => api('POST', `/orders/${o.id}/confirm-fake`, {})),
      ),
    );
    expect(confirms.every((r) => r.status < 300)).toBe(true);

    const [{ paid }] = await t.sql<{ paid: number }[]>`
      select count(*)::int paid from orders where event_id=1 and status='paid'`;
    expect(paid).toBe(won.length);

    const state = (await api('GET', '/state?slug=demo')).json;
    const expected = won.reduce(
      (s: number, o: { totalCents: number }) => s + o.totalCents,
      0,
    );
    expect(state.arrecadadoCents).toBe(expected);
  });

  it('reserva vencida libera o número e PIX atrasado é tratado', async () => {
    const first = await api('POST', '/orders', {
      slug: 'demo',
      buyerName: 'Lento',
      numberIds: [900],
    });
    await t.sql`update orders set expires_at = now() - interval '5 minutes' where id = ${first.json.id}`;

    const second = await api('POST', '/orders', {
      slug: 'demo',
      buyerName: 'Rápido',
      numberIds: [900],
    });
    expect(second.status).toBe(201);
    const [o] = await t.sql<
      { status: string }[]
    >`select status from orders where id=${first.json.id}`;
    expect(o.status).toBe('expired');

    // Número já revendido: dinheiro entrou, precisa estornar.
    const late = await api('POST', `/orders/${first.json.id}/confirm-fake`, {});
    expect(late.json.status).toBe('refund_required');

    // Número ainda livre: recupera.
    const solo = await api('POST', '/orders', {
      slug: 'demo',
      buyerName: 'Solo',
      numberIds: [901],
    });
    await t.sql`update orders set expires_at = now() - interval '5 minutes' where id = ${solo.json.id}`;
    await api('GET', `/orders/${solo.json.id}`);
    const recovered = await api(
      'POST',
      `/orders/${solo.json.id}/confirm-fake`,
      {},
    );
    expect(recovered.json.status).toBe('paid');
  });

  it('datas do pedido saem coerentes (reserva = criação + 15 min)', async () => {
    const r = await api('POST', '/orders', {
      slug: 'demo',
      buyerName: 'Fuso',
      numberIds: [1999],
    });
    const diff = Date.parse(r.json.expiresAt) - Date.parse(r.json.createdAt);
    expect(Math.abs(diff - 15 * 60_000)).toBeLessThan(5_000);
  });

  it('compra com vendas fechadas dá 409 e o /admin antigo não existe mais', async () => {
    const admin = await fetch(`${t.base}/admin/sales`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'closed' }),
    });
    expect(admin.status).toBe(404);

    await t.sql`update events set sales_status='closed' where id=1`;
    const r = await api('POST', '/orders', {
      slug: 'demo',
      buyerName: 'Tarde',
      numberIds: [960],
    });
    expect(r.status).toBe(409);
    await t.sql`update events set sales_status='open' where id=1`;
  });

  it('entradas inválidas respondem 4xx, nunca 5xx', async () => {
    const rs = await Promise.all([
      api('POST', '/orders', {
        slug: 'demo',
        buyerName: 'x',
        numberIds: [99999],
      }),
      api('POST', '/orders', { slug: 'demo', buyerName: '', numberIds: [1] }),
      api('POST', '/orders', {
        slug: 'demo',
        buyerName: 'x',
        numberIds: Array.from({ length: 101 }, (_, i) => i + 1),
      }),
      api('GET', '/orders/abc'),
      api('GET', '/numbers/check?slug=demo&ids=1,a'),
      api('GET', '/state?slug=nao-existe'),
    ]);
    expect(rs.map((r) => r.status)).toEqual([400, 400, 400, 400, 400, 404]);

    const broken = await fetch(`${t.base}/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{quebrado',
    });
    expect(broken.status).toBe(400);

    const huge = await fetch(`${t.base}/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ buyerName: 'x'.repeat(200_000) }),
    });
    expect(huge.status).toBe(413);
  });

  describe('token público do pedido', () => {
    const original = process.env.REQUIRE_ORDER_TOKEN;
    afterEach(() => {
      process.env.REQUIRE_ORDER_TOKEN = original;
    });

    it('criação devolve o token; consulta sem token não o revela', async () => {
      const r = await api('POST', '/orders', {
        slug: 'demo',
        buyerName: 'Token',
        numberIds: [1500],
      });
      expect(typeof r.json.publicToken).toBe('string');
      expect(r.json.publicToken.length).toBeGreaterThanOrEqual(32);

      const anon = await api('GET', `/orders/${r.json.id}`);
      expect(anon.status).toBe(200);
      expect(anon.json.publicToken).toBeUndefined();

      const withToken = await api(
        'GET',
        `/orders/${r.json.id}?token=${r.json.publicToken}`,
      );
      expect(withToken.status).toBe(200);
      expect(withToken.json.publicToken).toBe(r.json.publicToken);
    });

    it('token errado dá 404; com REQUIRE_ORDER_TOKEN=true, sem token também', async () => {
      const r = await api('POST', '/orders', {
        slug: 'demo',
        buyerName: 'Token2',
        numberIds: [1501],
      });
      expect(
        (await api('GET', `/orders/${r.json.id}?token=errado`)).status,
      ).toBe(404);

      process.env.REQUIRE_ORDER_TOKEN = 'true';
      expect((await api('GET', `/orders/${r.json.id}`)).status).toBe(404);
      expect(
        (await api('POST', `/orders/${r.json.id}/confirm-fake`, {})).status,
      ).toBe(404);
      const ok = await api(
        'POST',
        `/orders/${r.json.id}/confirm-fake?token=${r.json.publicToken}`,
        {},
      );
      expect(ok.json.status).toBe('paid');
    });
  });
});
