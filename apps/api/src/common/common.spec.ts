import { mapPgError } from './all-exceptions.filter';
import { AttemptLimiter } from './attempt-limiter';
import { CoalescingCache } from './coalescing-cache';
import { cleanText } from './text';

describe('CoalescingCache', () => {
  it('requisições simultâneas compartilham uma única carga', async () => {
    const cache = new CoalescingCache<number>(1_000);
    let calls = 0;
    const load = () =>
      new Promise<number>((resolve) => {
        calls += 1;
        setTimeout(() => resolve(42), 10);
      });

    const results = await Promise.all(
      Array.from({ length: 100 }, () => cache.get('e1', load)),
    );

    expect(calls).toBe(1);
    expect(new Set(results)).toEqual(new Set([42]));
  });

  it('serve do cache dentro do TTL e recarrega depois', async () => {
    const cache = new CoalescingCache<number>(50);
    let calls = 0;
    const load = () => Promise.resolve(++calls);

    expect(await cache.get('k', load, 0)).toBe(1);
    expect(await cache.get('k', load, 10)).toBe(1);
    expect(await cache.get('k', load, Date.now() + 1_000)).toBe(2);
  });

  it('invalidate força nova carga e descarta resultado antigo em voo', async () => {
    const cache = new CoalescingCache<string>(10_000);
    let resolveSlow: (v: string) => void = () => undefined;
    const slow = cache.get(
      'k',
      () => new Promise<string>((r) => (resolveSlow = r)),
    );

    cache.invalidate('k');
    const fresh = await cache.get('k', () => Promise.resolve('novo'));
    resolveSlow('velho');
    await slow;

    expect(fresh).toBe('novo');
    expect(await cache.get('k', () => Promise.resolve('outro'))).toBe('novo');
  });

  it('erro na carga não fica preso no cache', async () => {
    const cache = new CoalescingCache<number>(1_000);
    await expect(
      cache.get('k', () => Promise.reject(new Error('db'))),
    ).rejects.toThrow('db');
    expect(await cache.get('k', () => Promise.resolve(7))).toBe(7);
  });
});

describe('AttemptLimiter', () => {
  it('bloqueia depois do limite de falhas e libera ao fim da janela', () => {
    const limiter = new AttemptLimiter(3, 1_000);
    for (let i = 0; i < 3; i++) limiter.recordFailure('ip', 100 + i);
    expect(limiter.retryAfterMs('ip', 200)).toBeGreaterThan(0);
    expect(limiter.retryAfterMs('ip', 1_200)).toBe(0);
  });

  it('reset limpa as falhas', () => {
    const limiter = new AttemptLimiter(1, 1_000);
    limiter.recordFailure('ip', 0);
    limiter.reset('ip');
    expect(limiter.retryAfterMs('ip', 1)).toBe(0);
  });

  it('não cresce sem limite de memória', () => {
    const limiter = new AttemptLimiter(5, 60_000, 10);
    for (let i = 0; i < 100; i++) limiter.recordFailure(`k${i}`, 0);
    // Só as chaves mais recentes sobrevivem.
    expect(limiter.retryAfterMs('k99', 1)).toBe(0);
  });
});

describe('mapPgError', () => {
  it('traduz violação de unicidade em 409', () => {
    expect(mapPgError({ code: '23505' })?.status).toBe(409);
  });

  it('encontra o código dentro de cause (como o Drizzle embrulha)', () => {
    expect(mapPgError({ message: 'x', cause: { code: '40P01' } })?.status).toBe(
      409,
    );
  });

  it('ignora erros que não são do Postgres', () => {
    expect(mapPgError(new Error('qualquer'))).toBeNull();
  });
});

describe('cleanText', () => {
  it('remove controles, junta espaços e corta', () => {
    expect(cleanText('  a\u0000\tb  ', 10)).toBe('a b');
    expect(cleanText('abcdef', 3)).toBe('abc');
    expect(cleanText('   ', 10)).toBeNull();
    expect(cleanText(123, 10)).toBeNull();
  });
});
