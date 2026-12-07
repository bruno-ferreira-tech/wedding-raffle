import { client, registerCouple, startApp, type TestApp } from './helpers';

type Created = { id: number; slug: string };

function pgCode(err: unknown): string | undefined {
  return (err as { code?: string }).code;
}

/**
 * Casamentos não se misturam: nem pelo endereço, nem pelo código, nem
 * direto no banco.
 */
describe('Isolamento entre casamentos', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;
  let a: Created;
  let b: Created;

  async function createEvent(names: string): Promise<Created> {
    const auth = await registerCouple(
      t.base,
      `iso-${Math.random().toString(36).slice(2, 7)}`,
    );
    const r = await api(
      'POST',
      '/dashboard/events',
      { coupleNames: names, totalNumbers: 50 },
      { headers: auth },
    );
    expect(r.status).toBe(201);
    return r.json as Created;
  }

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
    a = await createEvent('Lia & Teo');
    b = await createEvent('Lia & Teo');
  });

  afterAll(async () => {
    await t.close();
  });

  it('dois casais com o mesmo nome ganham endereços diferentes', () => {
    expect(a.slug).toBe('lia-e-teo');
    expect(b.slug).not.toBe(a.slug);
    expect(b.slug.startsWith('lia-e-teo-')).toBe(true);
  });

  it('cadastros simultâneos com o mesmo nome não colidem', async () => {
    const created = await Promise.all(
      Array.from({ length: 5 }, () => createEvent('Rui & Bia')),
    );
    expect(new Set(created.map((e) => e.slug)).size).toBe(5);
  });

  it('o número 7 de um casamento é independente do número 7 do outro', async () => {
    const [ra, rb] = await Promise.all([
      api('POST', '/orders', {
        slug: a.slug,
        buyerName: 'Convidado A',
        numberIds: [7],
      }),
      api('POST', '/orders', {
        slug: b.slug,
        buyerName: 'Convidado B',
        numberIds: [7],
      }),
    ]);
    expect([ra.status, rb.status]).toEqual([201, 201]);

    const rows = await t.sql<{ event_id: number; order_id: number }[]>`
      select event_id, order_id from raffle_numbers
      where id = 7 and event_id in (${a.id}, ${b.id}) order by event_id`;
    expect(rows).toEqual([
      { event_id: a.id, order_id: ra.json.id },
      { event_id: b.id, order_id: rb.json.id },
    ]);
  });

  it('pedido aberto pelo endereço de outra festa responde 404', async () => {
    const r = await api('POST', '/orders', {
      slug: a.slug,
      buyerName: 'Só da A',
      numberIds: [8],
    });
    const id = r.json.id as number;

    expect((await api('GET', `/orders/${id}?slug=${a.slug}`)).status).toBe(200);
    expect((await api('GET', `/orders/${id}?slug=${b.slug}`)).status).toBe(404);
    expect((await api('GET', `/orders/${id}?slug=nao-existe`)).status).toBe(
      404,
    );
    expect(
      (await api('POST', `/orders/${id}/confirm-fake?slug=${b.slug}`, {}))
        .status,
    ).toBe(404);
    // Sem casamento informado continua funcionando (compatibilidade).
    expect((await api('GET', `/orders/${id}`)).status).toBe(200);
  });

  describe('o banco recusa mistura mesmo se o código errar', () => {
    it('número sem casamento informado não é aceito', async () => {
      let code: string | undefined;
      try {
        await t.sql`insert into raffle_numbers (id) values (9999)`;
      } catch (err) {
        code = pgCode(err);
      }
      expect(code).toBe('23502'); // not_null_violation
    });

    it('número de um casamento não pode apontar para pedido de outro', async () => {
      const r = await api('POST', '/orders', {
        slug: a.slug,
        buyerName: 'Pedido A',
        numberIds: [9],
      });
      let code: string | undefined;
      try {
        await t.sql`update raffle_numbers set order_id = ${r.json.id}
          where event_id = ${b.id} and id = 9`;
      } catch (err) {
        code = pgCode(err);
      }
      expect(code).toBe('23503'); // foreign_key_violation
    });

    it('sorteio não pode registrar número que não existe na cartela do casamento', async () => {
      let code: string | undefined;
      try {
        // Os casamentos de teste têm 50 números; o 4999 não existe.
        await t.sql`insert into draw_results (event_id, prize_index, prize_label, number_id, buyer_name)
          values (${a.id}, 99, 'x', 4999, 'x')`;
      } catch (err) {
        code = pgCode(err);
      }
      expect(code).toBe('23503');
    });
  });
});
