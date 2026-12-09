import { client, registerCouple, startApp, type TestApp } from './helpers';

// Duas fotos de 16x16 com desenhos diferentes (metade clara na vertical e na horizontal):
// a festa recusa a mesma foto, ou uma quase igual, duas vezes
const FOTOS = [
  'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFUlEQVR4nGP4jwMw4AKjGkY1DF8NAMhlfpAY9TnUAAAAAElFTkSuQmCC',
  'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFUlEQVR4nGP4TyJgGNVAEw2jYFAAAMSCfpD2XUiZAAAAAElFTkSuQmCC',
];

/**
 * Dois desafios cumpridos, uma compra só: os dois códigos entram no mesmo PIX,
 * cada um deixa 1 pedaço de graça e pelo menos 1 pedaço é pago.
 */
describe('Vários bônus na mesma compra', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;
  let slug: string;
  let pin: string;
  const codigos: string[] = [];
  const preco = 2000;

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
    const auth = await registerCouple(t.base, 'varios-bonus');
    const created = await api(
      'POST',
      '/dashboard/events',
      { coupleNames: 'Lia & Davi', totalNumbers: 200, ticketPriceCents: preco },
      { headers: auth },
    );
    expect(created.status).toBe(201);
    slug = created.json.slug;
    pin = created.json.padrinhoPin;

    const lista = await api('GET', `/events/by-slug/${slug}/challenges`);
    for (const [i, desafio] of lista.json.challenges.slice(0, 2).entries()) {
      const foto = await api(
        'POST',
        `/events/by-slug/${slug}/challenges/photos`,
        {
          challengeId: desafio.id,
          guestName: 'Nina',
          deviceId: 'celular-da-nina-000000001',
          image: FOTOS[i],
          source: 'camera',
        },
      );
      expect(foto.status).toBe(201);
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
      codigos.push(status.json.bonus?.code);
    }
    expect(codigos).toHaveLength(2);
    expect(codigos[0]).not.toBe(codigos[1]);
  });

  afterAll(async () => {
    await t.close();
  });

  it('com 2 bônus, exige pelo menos 3 pedaços', async () => {
    const r = await api('POST', '/orders', {
      slug,
      buyerName: 'Nina',
      quantity: 2,
      bonusCodes: codigos,
    });
    expect(r.status).toBe(400);
  });

  it('um PIX só leva os dois bônus e cobra 1 pedaço de 3', async () => {
    const r = await api('POST', '/orders', {
      slug,
      buyerName: 'Nina',
      quantity: 3,
      bonusCodes: codigos,
    });
    expect(r.status).toBe(201);
    expect(r.json.totalCents).toBe(preco);
    expect(r.json.bonusCount).toBe(2);

    // Com o PIX em aberto, nenhum dos dois códigos vale em outra compra
    for (const codigo of codigos) {
      const outra = await api(
        'POST',
        `/events/by-slug/${slug}/padrinho/mark-paid`,
        { pin, buyerName: 'Nina', quantity: 2, bonusCode: codigo },
      );
      expect(outra.status).toBe(409);
    }

    // Pago o PIX, o telão recebe os 3 pedaços com 2 de bônus
    const pago = await api('POST', `/orders/${r.json.id}/confirm-fake?token=${r.json.publicToken}&slug=${slug}`, {});
    expect(pago.status).toBeLessThan(300);
    const estado = await api('GET', `/state?slug=${slug}`);
    const daNina = estado.json.recentSales.filter(
      (v: { buyerName: string }) => v.buyerName === 'Nina',
    );
    expect(daNina).toHaveLength(3);
    for (const v of daNina) {
      expect(v.paidCents).toBe(preco);
      expect(v.bonusCount).toBe(2);
    }
  });
});
