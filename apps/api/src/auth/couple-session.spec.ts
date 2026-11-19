import {
  hashPassword,
  verifyPassword,
  createCoupleSession,
  verifyCoupleSession,
  hashPasswordAsync,
  verifyPasswordAsync,
  SESSION_TTL_MS,
} from './couple-session';

describe('couple-session', () => {
  const originalSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    process.env.SESSION_SECRET =
      'test-session-secret-at-least-32-characters-long';
  });

  afterEach(() => {
    process.env.SESSION_SECRET = originalSecret;
  });

  it('hashes and correctly verifies passwords', () => {
    const password = 'MinhaSenhaSegura123';
    const hash = hashPassword(password);

    expect(hash).toContain(':');
    expect(verifyPassword(password, hash)).toBe(true);
    expect(verifyPassword('SenhaIncorreta', hash)).toBe(false);
  });

  it('creates and verifies couple session token', () => {
    const token = createCoupleSession(42, 'noivos@exemplo.com');
    const session = verifyCoupleSession(token);

    expect(session).toEqual({
      userId: 42,
      email: 'noivos@exemplo.com',
    });
  });

  it('rejects tampered couple session token', () => {
    const token = createCoupleSession(42, 'noivos@exemplo.com');
    expect(verifyCoupleSession(`${token}tampered`)).toBeNull();
  });
});

describe('couple-session expiração e senha assíncrona', () => {
  beforeEach(() => {
    process.env.SESSION_SECRET =
      'test-session-secret-at-least-32-characters-long';
  });

  it('rejeita sessão vencida', () => {
    const issuedAt = Date.now() - SESSION_TTL_MS - 1000;
    const token = createCoupleSession(1, 'a@b.com', issuedAt);
    expect(verifyCoupleSession(token)).toBeNull();
  });

  it('aceita sessão dentro da validade', () => {
    const token = createCoupleSession(1, 'a@b.com');
    expect(verifyCoupleSession(token)).toEqual({ userId: 1, email: 'a@b.com' });
  });

  it('hash assíncrono é compatível com o síncrono', async () => {
    const hash = await hashPasswordAsync('segredo123');
    expect(verifyPassword('segredo123', hash)).toBe(true);
    expect(await verifyPasswordAsync('segredo123', hash)).toBe(true);
    expect(await verifyPasswordAsync('errada', hash)).toBe(false);
    expect(await verifyPasswordAsync('qualquer', undefined)).toBe(false);
  });
});
