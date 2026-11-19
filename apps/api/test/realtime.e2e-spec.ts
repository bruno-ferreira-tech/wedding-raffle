import { EventSource } from 'eventsource';
import { client, registerCouple, startApp, type TestApp } from './helpers';

type Conn = { es: EventSource; got: Array<{ type: string; orderId?: number }> };

function open(url: string): Promise<Conn> {
  return new Promise((resolve, reject) => {
    const es = new EventSource(url);
    const conn: Conn = { es, got: [] };
    es.onmessage = (m) => {
      conn.got.push(JSON.parse(m.data as string));
      if (conn.got.length === 1) resolve(conn);
    };
    es.onerror = (e) =>
      reject(
        new Error(String((e as { message?: string }).message ?? 'erro SSE')),
      );
  });
}

describe('Tempo real (SSE) isolado por casamento', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await startApp();
    await t.sql`update events set sales_status='open' where id=1`;
  });

  afterAll(async () => {
    await t.close();
  });

  it('100 telas de um casamento recebem a venda; nenhuma tela de outro casamento recebe', async () => {
    const api = client(t.base);
    const auth = await registerCouple(t.base, 'sse');
    const other = await api(
      'POST',
      '/dashboard/events',
      { coupleNames: 'Outro Casal', totalNumbers: 100 },
      { headers: auth },
    );
    expect(other.status).toBe(201);

    const demo = await Promise.all(
      Array.from({ length: 100 }, () => open(`${t.base}/events?slug=demo`)),
    );
    const others = await Promise.all(
      Array.from({ length: 20 }, () =>
        open(`${t.base}/events?slug=${other.json.slug}`),
      ),
    );

    const sale = await api('POST', '/orders', {
      slug: 'demo',
      buyerName: 'SSE',
      numberIds: [1700],
    });
    expect(sale.status).toBe(201);
    await new Promise((r) => setTimeout(r, 500));

    const received = demo.filter((c) =>
      c.got.some(
        (e) => e.type === 'order.reserved' && e.orderId === sale.json.id,
      ),
    );
    const leaked = others.filter((c) =>
      c.got.some((e) => e.type === 'order.reserved'),
    );
    [...demo, ...others].forEach((c) => c.es.close());

    expect(received).toHaveLength(100);
    expect(leaked).toHaveLength(0);
  });

  it('slug inexistente responde 404 em vez de assinar todos os casamentos', async () => {
    const res = await fetch(`${t.base}/events?slug=nao-existe`);
    expect(res.status).toBe(404);
  });
});
