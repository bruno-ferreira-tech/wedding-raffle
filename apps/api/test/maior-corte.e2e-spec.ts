import { client, registerCouple, startApp, type TestApp } from './helpers';

/**
 * O telão destaca o maior pedido pago da noite. Pedido pendente não conta,
 * e em empate fica quem pagou primeiro.
 */
describe('Maior corte da noite', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
  });

  afterAll(async () => {
    await t.close();
  });

  it('segue o maior pedido pago, ignora pendentes e mantém o primeiro no empate', async () => {
    const auth = await registerCouple(
      t.base,
      `maior-${Math.random().toString(36).slice(2, 7)}`,
    );
    const created = await api(
      'POST',
      '/dashboard/events',
      { coupleNames: 'Teo e Lia', totalNumbers: 50, ticketPriceCents: 1000 },
      { headers: auth },
    );
    const ev = created.json as {
      id: number;
      slug: string;
      padrinhoPin: string;
    };
    const ip = '198.51.100.77';
    const vender = (buyerName: string, quantity: number) =>
      api(
        'POST',
        `/events/by-slug/${ev.slug}/padrinho/mark-paid`,
        { pin: ev.padrinhoPin, buyerName, quantity },
        { ip },
      );
    const maior = async () =>
      (await api('GET', `/state?slug=${ev.slug}`)).json.maiorCorte;

    expect(await maior()).toBeNull();

    expect((await vender('Ana', 2)).status).toBe(201);
    expect(await maior()).toMatchObject({
      buyerName: 'Ana',
      totalCents: 2000,
      pedacos: 2,
    });

    // Pendente (PIX ainda não pago) não toma o lugar
    const pendente = await api('POST', '/orders', {
      slug: ev.slug,
      buyerName: 'Rui',
      quantity: 10,
    });
    expect(pendente.status).toBe(201);
    expect((await maior()).buyerName).toBe('Ana');

    // Empatar não basta
    expect((await vender('Bia', 2)).status).toBe(201);
    expect((await maior()).buyerName).toBe('Ana');

    // Passar, sim
    expect((await vender('Caio', 5)).status).toBe(201);
    expect(await maior()).toMatchObject({
      buyerName: 'Caio',
      totalCents: 5000,
      pedacos: 5,
    });
  });
});
