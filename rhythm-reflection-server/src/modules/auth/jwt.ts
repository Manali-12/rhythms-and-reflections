import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Minimal HS256 session JWT (no external dependency — the synced copy of this
 * repo doesn't share node_modules, so new deps would need installing twice).
 *
 * Claims: `sub` = user id, `ws` = workspace id (embedded so the auth middleware
 * can scope a request without a DB hit), plus display fields for `/auth/me`.
 */
export type SessionClaims = {
  sub: string;
  ws: string;
  email: string;
  name: string | null;
  iat: number;
  exp: number;
};

let warned = false;

function secret(): string {
  const value = process.env.AUTH_JWT_SECRET;
  if (value) return value;
  if (!warned && process.env.NODE_ENV !== 'production') {
    warned = true;
    // eslint-disable-next-line no-console
    console.warn('[auth] AUTH_JWT_SECRET is not set — using an insecure development secret. Set it in server/.env.');
  }
  return 'rr-development-secret-do-not-use-in-production';
}

const b64url = (input: Buffer | string): string => Buffer.from(input).toString('base64url');

function signature(data: string): string {
  return createHmac('sha256', secret()).update(data).digest('base64url');
}

export function signSession(
  claims: { sub: string; ws: string; email: string; name: string | null },
  days = 30,
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ ...claims, iat: now, exp: now + days * 86400 }));
  const data = `${header}.${payload}`;
  return `${data}.${signature(data)}`;
}

/** Throws on malformed/expired/badly-signed tokens. */
export function verifySession(token: string): SessionClaims {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed session token');
  const [header, payload, sig] = parts;
  const expected = Buffer.from(signature(`${header}.${payload}`));
  const actual = Buffer.from(sig);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new Error('Invalid session signature');
  }
  let claims: Partial<SessionClaims>;
  try {
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
  } catch {
    throw new Error('Malformed session payload');
  }
  if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) throw new Error('Session expired — sign in again');
  if (typeof claims.sub !== 'string' || typeof claims.ws !== 'string') throw new Error('Malformed session claims');
  return claims as SessionClaims;
}
