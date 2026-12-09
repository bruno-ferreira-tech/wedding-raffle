import { client, registerCouple, startApp, type TestApp } from './helpers';

// PNG de 1x1 pixel: o menor arquivo que passa na conferência de tipo
const PNG_1PX =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/**
 * Bônus de desafio usado numa venda em dinheiro pelo padrinho: o convidado cumpre o desafio,
 * o padrinho aprova a foto, o convidado recebe o código e o padrinho vende com ele.
 * O telão recebe o valor realmente pago (com 1 pedaço de graça), não pedaços × preço.
 */
describe('Bônus na venda do padrinho', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;
  let slug: string;
  let pin: string;
  let codigo: string;
  const preco = 2000;

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
    const auth = await registerCouple(t.base, 'bonus-padrinho');
    const created = await api(
      'POST',
      '/dashboard/events',
      {
        coupleNames: 'Rita & Caio',
        totalNumbers: 200,
        ticketPriceCents: preco,
      },
      { headers: auth },
    );
    expect(created.status).toBe(201);
    slug = created.json.slug;
    pin = created.json.padrinhoPin;

    // O convidado cumpre um desafio
    const lista = await api('GET', `/events/by-slug/${slug}/challenges`);
    const desafio = lista.json.challenges[0];
    const foto = await api(
      'POST',
      `/events/by-slug/${slug}/challenges/photos`,
      {
        challengeId: desafio.id,
        guestName: 'Bia',
        deviceId: 'celular-da-bia-0000000001',
        image: PNG_1PX,
        source: 'camera',
      },
    );
    expect(foto.status).toBe(201);

    // O padrinho aprova e o bônus nasce
    const decisao = await api(
      'POST',
      `/events/by-slug/${slug}/padrinho/photos/${foto.json.id}/decision`,
      { pin, approve: true },
    );
    expect(decisao.status).toBeLessThan(300);

    const status = await api(
      'GET',
      `/challenges/photos/${foto.json.id}?token=${foto.json.token}`,
    );
    codigo = status.json.bonus?.code;
    expect(codigo).toMatch(/^[A-Z]{6}$/);
  });

  afterAll(async () => {
    await t.close();
  });

  it('com 1 pedaço só, recusa o bônus', async () => {
    const r = await api('POST', `/events/by-slug/${slug}/padrinho/mark-paid`, {
      pin,
      buyerName: 'Bia',
      quantity: 1,
      bonusCode: codigo,
    });
    expect(r.status).toBe(400);
  });

  it('vende 3 pedaços cobrando 2 e o código não passa de novo', async () => {
    const r = await api('POST', `/events/by-slug/${slug}/padrinho/mark-paid`, {
      pin,
      buyerName: 'Bia',
      quantity: 3,
      bonusCode: codigo,
    });
    expect(r.status).toBe(201);
    expect(r.json.totalCents).toBe(2 * preco);
    expect(r.json.numberIds).toHaveLength(3);

    const deNovo = await api(
      'POST',
      `/events/by-slug/${slug}/padrinho/mark-paid`,
      { pin, buyerName: 'Bia', quantity: 3, bonusCode: codigo },
    );
    expect(deNovo.status).toBe(409);
  });

  it('o telão recebe o valor pago e a marca de bônus', async () => {
    const r = await api('GET', `/state?slug=${slug}`);
    expect(r.status).toBe(200);
    const daBia = r.json.recentSales.filter(
      (v: { buyerName: string }) => v.buyerName === 'Bia',
    );
    expect(daBia).toHaveLength(3);
    for (const v of daBia) {
      expect(v.paidCents).toBe(2 * preco);
      expect(v.bonus).toBe(true);
      expect(v.orderId).toEqual(daBia[0].orderId);
    }
    // O total arrecadado também conta só o que foi pago
    expect(r.json.arrecadadoCents).toBe(2 * preco);
  });
});
