import { createHmac, timingSafeEqual } from 'node:crypto';

export type SessionRole = 'padrinho' | 'admin';

export const SESSION_COOKIE_NAME = 'wr_session';
/** Sessões de padrinho/admin legadas valem 24h. */
export const ROLE_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function requireSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error('SESSION_SECRET is required');
  }
  return secret;
}

function sign(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return timingSafeEqual(aBuf, bBuf);
}

/** Formato: role.expiraEm.assinatura. Antes não expirava nunca. */
export function createSessionCookie(
  role: SessionRole,
  now: number = Date.now(),
): string {
  const secret = requireSessionSecret();
  const value = `${role}.${now + ROLE_SESSION_TTL_MS}`;
  return `${value}.${sign(value, secret)}`;
}

export function verifySessionCookie(
  cookie: string | undefined,
  now: number = Date.now(),
): SessionRole | null {
  const secret = requireSessionSecret();
  if (!cookie || cookie.length > 512) {
    return null;
  }

  const parts = cookie.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [role, expRaw, signature] = parts;
  if (role !== 'padrinho' && role !== 'admin') {
    return null;
  }

  const expected = sign(`${role}.${expRaw}`, secret);
  if (!safeEqual(signature, expected)) {
    return null;
  }

  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp <= now) {
    return null;
  }

  return role;
}

export function sessionCookieOptions(
  maxAge: number = 7 * 24 * 60 * 60 * 1000,
): {
  httpOnly: true;
  sameSite: 'lax' | 'none' | 'strict';
  secure: boolean;
  path: '/';
  maxAge: number;
} {
  const isProd = process.env.NODE_ENV === 'production';
  const forceSecure = process.env.COOKIE_SECURE === 'true';
  const sameSiteEnv =
    (process.env.COOKIE_SAME_SITE as 'lax' | 'none' | 'strict') || 'lax';

  return {
    httpOnly: true,
    sameSite: sameSiteEnv,
    // SameSite=None exige Secure; em produção o padrão é Secure.
    secure:
      forceSecure ||
      sameSiteEnv === 'none' ||
      (isProd && process.env.COOKIE_SECURE !== 'false'),
    path: '/',
    maxAge,
  };
}
