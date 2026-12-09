import { client, registerCouple, startApp, type TestApp } from './helpers';

type Created = { id: number; slug: string };

/**
 * O casal pode trocar o endereço da festa (o slug) até a primeira venda.
 * Depois disso ele está no QR Code das mesas e nos links dos convidados.
 */
describe('Endereço da festa editável', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;

  async function createEvent(names: string) {
    const auth = await registerCouple(
      t.base,
      `slug-${Math.random().toString(36).slice(2, 7)}`,
    );
    const r = await api(
      'POST',
      '/dashboard/events',
      { coupleNames: names, totalNumbers: 50 },
      { headers: auth },
    );
    expect(r.status).toBe(201);
    return { event: r.json as Created, auth };
  }

  function rename(e: Created, auth: Record<string, string>, slug: unknown) {
    return api('PUT', `/dashboard/events/${e.id}`, { slug }, { headers: auth });
  }

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
  });

  afterAll(async () => {
    await t.close();
  });

  it('troca o endereço antes da primeira venda; o antigo deixa de existir na hora', async () => {
    const tag = Math.random().toString(36).slice(2, 6);
    const { event, auth } = await createEvent(`Runo ${tag} e Cris`);
    // Abre o endereço antigo uma vez para ele entrar no cache da API.
    expect((await api('GET', `/events/by-slug/${event.slug}`)).status).toBe(
      200,
    );

    const dash = await api('GET', `/dashboard/events/${event.id}`, undefined, {
      headers: auth,
    });
    expect(dash.json.slugEditable).toBe(true);

    const r = await rename(event, auth, `Bruno ${tag} & Cris`);
    expect(r.status).toBe(200);
    expect(r.json.slug).toBe(`bruno-${tag}-e-cris`);

    expect((await api('GET', `/events/by-slug/${event.slug}`)).status).toBe(
      404,
    );
    expect(
      (await api('GET', `/events/by-slug/bruno-${tag}-e-cris`)).status,
    ).toBe(200);
    // Compra pelo endereço novo funciona; pelo antigo, não.
    expect(
      (
        await api('POST', '/orders', {
          slug: event.slug,
          buyerName: 'X',
          quantity: 1,
        })
      ).status,
    ).toBe(404);
  });

  it('depois da primeira venda o endereço fica fixo', async () => {
    const { event, auth } = await createEvent('Nina e Otto');
    const order = await api('POST', '/orders', {
      slug: event.slug,
      buyerName: 'Primeiro',
      quantity: 1,
    });
    expect(order.status).toBe(201);

    const dash = await api('GET', `/dashboard/events/${event.id}`, undefined, {
      headers: auth,
    });
    expect(dash.json.slugEditable).toBe(false);

    const r = await rename(event, auth, 'outro-endereco-qualquer');
    expect(r.status).toBe(409);
    expect(r.json.message).toMatch(/antes da primeira venda/);

    // Mandar o mesmo endereço de volta (formulário inteiro) não é erro.
    expect((await rename(event, auth, event.slug)).status).toBe(200);
  });

  it('endereço já usado por outro casamento ou inválido é recusado', async () => {
    const a = await createEvent('Ana e Rui');
    const b = await createEvent('Ana e Rui');

    const taken = await rename(b.event, b.auth, a.event.slug);
    expect(taken.status).toBe(409);
    expect(taken.json.message).toMatch(/já está em uso/);

    expect((await rename(b.event, b.auth, '!!')).status).toBe(400);
    expect((await rename(b.event, b.auth, 42)).status).toBe(400);
  });

  it('casal não troca o endereço do casamento de outro casal', async () => {
    const a = await createEvent('Mia e Leo');
    const b = await createEvent('Bia e Davi');
    const r = await rename(a.event, b.auth, 'tomado-de-outro-casal');
    expect(r.status).toBe(404);
  });
});
