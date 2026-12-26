import { UnauthorizedException } from '@nestjs/common';

export type GoogleIdentity = { sub: string; email: string; name: string | null; picture: string | null };

/**
 * Local development bypass: when the server is configured with the fake
 * `dev-mock` client id (never a real deployment) and the request carries the
 * matching mock token, skip Google entirely. Used by the e2e sign-in test.
 */
const DEV_MOCK_CLIENT_ID = 'dev-mock';
const DEV_MOCK_TOKEN = 'dev-mock-login';

/**
 * Verifies a Google ID token by asking Google's tokeninfo endpoint (which
 * validates the signature), then checks it was issued for OUR client id,
 * by Google, and hasn't expired.
 */
export async function verifyGoogleIdToken(idToken: string, clientId: string): Promise<GoogleIdentity> {
  if (!clientId) throw new UnauthorizedException('Server is missing GOOGLE_CLIENT_ID (server/.env)');

  if (
    clientId === DEV_MOCK_CLIENT_ID &&
    idToken === DEV_MOCK_TOKEN &&
    process.env.NODE_ENV !== 'production'
  ) {
    return { sub: 'dev-user-1', email: 'dev@example.com', name: 'Dev User', picture: null };
  }

  let info: any;
  try {
    const res = await fetch(`https://www.googleapis.com/oauth2/v3/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!res.ok) throw new Error(`tokeninfo responded ${res.status}`);
    info = await res.json();
  } catch {
    throw new UnauthorizedException('Google could not verify this sign-in');
  }

  if (info.aud !== clientId) throw new UnauthorizedException('This sign-in was issued for a different app');
  if (info.iss !== 'https://accounts.google.com' && info.iss !== 'accounts.google.com') {
    throw new UnauthorizedException('Invalid token issuer');
  }
  if (!info.sub) throw new UnauthorizedException('Token has no subject');
  if (Number(info.exp) * 1000 < Date.now()) throw new UnauthorizedException('Sign-in expired — try again');

  return {
    sub: String(info.sub),
    email: String(info.email ?? ''),
    name: info.name ?? null,
    picture: info.picture ?? null,
  };
}
