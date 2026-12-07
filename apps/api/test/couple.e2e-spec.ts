import {
  client,
  has5xx,
  registerCouple,
  startApp,
  tally,
  type TestApp,
} from './helpers';

/** Padrinho, saque e sorteio: os pontos onde há dinheiro ou prêmio em jogo. */
describe('Fluxos do casal e do padrinho', () => {
  let t: TestApp;
  let api: ReturnType<typeof client>;
  let auth: Record<string, string>;
  let event: { id: number; slug: string; padrinhoPin: string };

  beforeAll(async () => {
    t = await startApp();
    api = client(t.base);
    auth = await registerCouple(t.base, 'fluxos');
    const created = await api(
      'POST',
      '/dashboard/events',
      {
        coupleNames: 'Ana & Beto',
        totalNumbers: 300,
        ticketPriceCents: 1500,
        pixKey: 'chave@teste.local',
        pixKeyType: 'email',
        prizes: [
          { prizeIndex: 1, label: 'Jantar' },
          { prizeIndex: 2, label: '' },
        ],
      },
      { headers: auth },
    );
    expect(created.status).toBe(201);
    event = created.json;
  });

  afterAll(async () => {
    await t.close();
  });

  it('PIN gerado tem 6 dígitos quando o casal não define', () => {
    expect(event.padrinhoPin).toMatch(/^\d{6}$/);
  });

  it('força bruta no PIN: 429 depois de 8 falhas, mesmo com o PIN certo', async () => {
    const attacker = '203.0.113.9';
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const r = await api(
        'POST',
        `/events/by-slug/${event.slug}/verify-padrinho`,
        { pin: String(100000 + i) },
        { ip: attacker },
      );
      statuses.push(r.status);
    }
    expect(statuses.slice(0, 8).every((s) => s === 403)).toBe(true);
    expect(statuses.slice(8).every((s) => s === 429)).toBe(true);

    const blocked = await api(
      'POST',
      `/events/by-slug/${event.slug}/verify-padrinho`,
      { pin: event.padrinhoPin },
      { ip: attacker },
    );
    expect(blocked.status).toBe(429);

    const legit = await api(
      'POST',
      `/events/by-slug/${event.slug}/verify-padrinho`,
      { pin: event.padrinhoPin },
      { ip: '198.51.100.20' },
    );
    expect(legit.status).toBe(201);
  });

  it('10 cliques simultâneos em "Sacar": só 1 saque, nunca o dobro do saldo', async () => {
    const padIp = '198.51.100.21';
    const sales = await Promise.all(
      [[1, 2], [3, 4], [5]].map((ids, i) =>
        api(
          'POST',
          `/events/by-slug/${event.slug}/padrinho/mark-paid`,
          { pin: event.padrinhoPin, buyerName: `P${i}`, numberIds: ids },
          { ip: padIp },
        ),
      ),
    );
    expect(sales.map((s) => s.status)).toEqual([201, 201, 201]);

    const balance = (
      await api('GET', `/dashboard/events/${event.id}/balance`, undefined, {
        headers: auth,
      })
    ).json;
    expect(balance.availableBalanceCents).toBeGreaterThan(0);
    expect(balance).toHaveProperty('platformFeePercent');
    expect(balance).toHaveProperty('lastPayoutAt');
    expect(balance.pixKey).toBe('chave@teste.local');

    const rs = await Promise.all(
      Array.from({ length: 10 }, () =>
        api(
          'POST',
          `/dashboard/events/${event.id}/payouts`,
          { pixKey: 'chave@teste.local', pixKeyType: 'email' },
          { headers: auth },
        ),
      ),
    );
    expect(tally(rs)).toEqual({ 201: 1, 400: 9 });

    const [{ total }] = await t.sql<{ total: number }[]>`
      select coalesce(sum(amount_cents),0)::int total from payouts where event_id=${event.id}`;
    expect(total).toBe(balance.availableBalanceCents);

    const [payout] = await t.sql<{ pix_key: string; pix_key_type: string }[]>`
      select pix_key, pix_key_type from payouts where event_id=${event.id}`;
    expect(payout).toEqual({
      pix_key: 'chave@teste.local',
      pix_key_type: 'email',
    });
  });

  it('saque para chave diferente da cadastrada é recusado sem criar saque', async () => {
    // Casamento novo com saldo, para isolar do teste anterior.
    const created = await api(
      'POST',
      '/dashboard/events',
      {
        coupleNames: 'Caio & Duda',
        totalNumbers: 100,
        pixKey: 'certa@teste.local',
        pixKeyType: 'email',
      },
      { headers: auth },
    );
    const ev = created.json;
    const sale = await api(
      'POST',
      `/events/by-slug/${ev.slug}/padrinho/mark-paid`,
      { pin: ev.padrinhoPin, buyerName: 'X', numberIds: [1] },
      { ip: '198.51.100.30' },
    );
    expect(sale.status).toBe(201);

    const stolen = await api(
      'POST',
      `/dashboard/events/${ev.id}/payouts`,
      { pixKey: 'ladrao@golpe.local', pixKeyType: 'email' },
      { headers: auth },
    );
    expect(stolen.status).toBe(400);
    expect(stolen.json.message).toMatch(/cadastrada/);

    const [{ n }] = await t.sql<{ n: number }[]>`
      select count(*)::int n from payouts where event_id=${ev.id}`;
    expect(n).toBe(0);

    // Sem chave no corpo, vai para a cadastrada.
    const ok = await api(
      'POST',
      `/dashboard/events/${ev.id}/payouts`,
      {},
      { headers: auth },
    );
    expect(ok.status).toBe(201);
    expect(ok.json.pixKey).toBe('certa@teste.local');
  });

  it('casamento sem chave PIX cadastrada não saca', async () => {
    const created = await api(
      'POST',
      '/dashboard/events',
      { coupleNames: 'Sem Chave', totalNumbers: 100 },
      { headers: auth },
    );
    const r = await api(
      'POST',
      `/dashboard/events/${created.json.id}/payouts`,
      { pixKey: 'qualquer@teste.local' },
      { headers: auth },
    );
    expect(r.status).toBe(400);
    expect(r.json.message).toMatch(/Cadastre/);
  });

  it('5 cliques simultâneos em "Sortear": prêmios e números distintos', async () => {
    const bad = await api(
      'POST',
      `/dashboard/events/${event.id}/sales-status`,
      { status: 'qualquer' },
      { headers: auth },
    );
    expect(bad.status).toBe(400);

    const closed = await api(
      'POST',
      `/dashboard/events/${event.id}/sales-status`,
      { status: 'closed' },
      { headers: auth },
    );
    expect(closed.status).toBe(201);

    const rs = await Promise.all(
      Array.from({ length: 5 }, () =>
        api(
          'POST',
          `/dashboard/events/${event.id}/draw`,
          {},
          { headers: auth },
        ),
      ),
    );
    expect(has5xx(rs)).toBe(false);
    const winners = rs.filter((r) => r.status === 201).map((r) => r.json);
    expect(winners).toHaveLength(5);
    expect(new Set(winners.map((w) => w.numberId)).size).toBe(5);
    expect(new Set(winners.map((w) => w.prizeIndex)).size).toBe(5);
    expect(winners.find((w) => w.prizeIndex === 1)?.prizeLabel).toBe('Jantar');

    // Só 5 números pagos: o sexto sorteio não tem quem sortear.
    const sixth = await api(
      'POST',
      `/dashboard/events/${event.id}/draw`,
      {},
      { headers: auth },
    );
    expect(sixth.status).toBe(409);
  });

  it('outro casal não enxerga nem mexe neste casamento', async () => {
    const intruder = await registerCouple(t.base, 'intruso');
    const read = await api('GET', `/dashboard/events/${event.id}`, undefined, {
      headers: intruder,
    });
    const pay = await api(
      'POST',
      `/dashboard/events/${event.id}/payouts`,
      {},
      { headers: intruder },
    );
    const draw = await api(
      'POST',
      `/dashboard/events/${event.id}/draw`,
      {},
      { headers: intruder },
    );
    expect([read.status, pay.status, draw.status]).toEqual([404, 404, 404]);
  });
});
