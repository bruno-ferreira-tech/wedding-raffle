import { client, registerCouple, startApp, type TestApp } from './helpers';

// PNG de 1x1 pixel: o menor arquivo que passa na conferência de tipo
const PNG_1PX =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** Foto de referência dos noivos para a IA conferir os desafios que falam deles. */
describe('Foto dos noivos', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;
  let auth: Record<string, string>;
  let outro: Record<string, string>;
  let eventId: number;

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
    auth = await registerCouple(t.base, 'foto-noivos');
    outro = await registerCouple(t.base, 'foto-intruso');
    const created = await api(
      'POST',
      '/dashboard/events',
      { coupleNames: 'Lia & Davi', totalNumbers: 100, ticketPriceCents: 1000 },
      { headers: auth },
    );
    expect(created.status).toBe(201);
    eventId = created.json.id;
  });

  afterAll(async () => {
    await t.close();
  });

  it('sem foto: o painel diz que não tem e marca os desafios que falam dos noivos', async () => {
    const r = await api(
      'GET',
      `/dashboard/events/${eventId}/challenges`,
      undefined,
      {
        headers: auth,
      },
    );
    expect(r.status).toBe(200);
    expect(r.json.couplePhoto).toEqual({ has: false, updatedAt: null });
    const comNoiva = r.json.challenges.find((c: { text: string }) =>
      /noiva/i.test(c.text),
    );
    expect(comNoiva?.usesCouplePhoto).toBe(true);
  });

  it('recusa a foto sem o aceite dos noivos', async () => {
    const r = await api(
      'PUT',
      `/dashboard/events/${eventId}/couple-photo`,
      { image: PNG_1PX },
      { headers: auth },
    );
    expect(r.status).toBe(400);
  });

  it('recusa arquivo que não é imagem', async () => {
    const r = await api(
      'PUT',
      `/dashboard/events/${eventId}/couple-photo`,
      { image: Buffer.from('não sou foto').toString('base64'), consent: true },
      { headers: auth },
    );
    expect(r.status).toBe(400);
  });

  it('guarda a foto com o aceite e só o dono vê a imagem', async () => {
    const r = await api(
      'PUT',
      `/dashboard/events/${eventId}/couple-photo`,
      { image: PNG_1PX, consent: true },
      { headers: auth },
    );
    expect(r.status).toBe(200);
    expect(r.json.couplePhoto.has).toBe(true);

    const imagem = await fetch(
      `${t.base}/dashboard/events/${eventId}/couple-photo`,
      {
        headers: auth,
      },
    );
    expect(imagem.status).toBe(200);
    expect(imagem.headers.get('content-type')).toBe('image/png');

    const intruso = await fetch(
      `${t.base}/dashboard/events/${eventId}/couple-photo`,
      {
        headers: outro,
      },
    );
    expect([403, 404]).toContain(intruso.status);

    const anonimo = await fetch(
      `${t.base}/dashboard/events/${eventId}/couple-photo`,
    );
    expect(anonimo.status).toBe(401);
  });

  it('tira a foto', async () => {
    const r = await api(
      'DELETE',
      `/dashboard/events/${eventId}/couple-photo`,
      undefined,
      {
        headers: auth,
      },
    );
    expect(r.status).toBe(200);
    expect(r.json.couplePhoto.has).toBe(false);
    const imagem = await fetch(
      `${t.base}/dashboard/events/${eventId}/couple-photo`,
      {
        headers: auth,
      },
    );
    expect(imagem.status).toBe(404);
  });
});
