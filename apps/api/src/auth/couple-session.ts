import {
  createHmac,
  randomBytes,
  scrypt,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

export const COUPLE_SESSION_COOKIE = 'wr_couple_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Senha maior que isso só serve para gastar CPU do servidor. */
export const MAX_PASSWORD_LENGTH = 200;

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error('SESSION_SECRET is required');
  }
  return secret;
}

/** Versão síncrona: só para seed e scripts. Na API use hashPasswordAsync. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

/** Versão síncrona: só para scripts e testes. Na API use verifyPasswordAsync. */
export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;

  const keyBuffer = Buffer.from(key, 'hex');
  const derivedKey = scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedKey.length) return false;

  return timingSafeEqual(keyBuffer, derivedKey);
}

/**
 * scrypt assíncrono roda no threadpool do libuv. A versão síncrona bloqueava
 * o event loop por dezenas de ms a cada login: com várias pessoas entrando ao
 * mesmo tempo, TODAS as requisições da API (inclusive o telão) travavam.
 */
export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = await scryptAsync(password, salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

/** Hash fixo usado quando o e-mail não existe, para o tempo de resposta não denunciar isso. */
const DUMMY_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export async function verifyPasswordAsync(
  password: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  const [salt, key] = (storedHash ?? DUMMY_HASH).split(':');
  if (!salt || !key) {
    await scryptAsync(password, '0'.repeat(32), 64);
    return false;
  }
  const keyBuffer = Buffer.from(key, 'hex');
  const derivedKey = await scryptAsync(password, salt, 64);
  if (keyBuffer.length !== derivedKey.length) return false;
  const ok = timingSafeEqual(keyBuffer, derivedKey);
  return storedHash ? ok : false;
}

export type CoupleSessionPayload = {
  userId: number;
  email: string;
};

export function createCoupleSession(
  userId: number,
  email: string,
  now: number = Date.now(),
): string {
  const secret = getSessionSecret();
  const payload = Buffer.from(
    JSON.stringify({ userId, email, exp: now + SESSION_TTL_MS }),
  ).toString('base64url');
  const signature = createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyCoupleSession(
  token: string | undefined,
  now: number = Date.now(),
): CoupleSessionPayload | null {
  if (!token || token.length > 2048) return null;
  const separator = token.lastIndexOf('.');
  if (separator <= 0) return null;

  const payloadStr = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const secret = getSessionSecret();

  const expectedSig = createHmac('sha256', secret)
    .update(payloadStr)
    .digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);

  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const json = Buffer.from(payloadStr, 'base64url').toString('utf-8');
    const parsed = JSON.parse(json) as CoupleSessionPayload & { exp?: unknown };
    if (
      typeof parsed.userId === 'number' &&
      typeof parsed.email === 'string' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > now
    ) {
      return { userId: parsed.userId, email: parsed.email };
    }
  } catch {
    return null;
  }

  return null;
}
