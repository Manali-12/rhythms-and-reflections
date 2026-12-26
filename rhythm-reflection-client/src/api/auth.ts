import { useSyncExternalStore } from 'react';

/**
 * Session store for Google sign-in.
 *
 * The server verifies the Google ID token and returns its own 30-day session
 * JWT (`{sub, ws}` — ws = the user's workspace, which scopes ALL data queries).
 * We keep `{token, user}` in localStorage; `api/client.ts` attaches it to every
 * request (see the `rr-session-expired` event → auto sign-out on 401).
 *
 * `VITE_GOOGLE_CLIENT_ID` values:
 *  - a real OAuth client id → official "Sign in with Google" button,
 *  - `dev-mock`            → local dev login (server must also be on `dev-mock`),
 *  - empty/unset           → setup instructions are shown instead.
 */

const RAW_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';

/** '' when unconfigured or dev-mock — Google sign-in can't run (Drive panel shows setup steps). */
export const GOOGLE_CLIENT_ID = RAW_CLIENT_ID === 'dev-mock' ? '' : RAW_CLIENT_ID;
/** True when the dev-only mock login should be offered (both .env files use `dev-mock`). */
export const DEV_LOGIN = RAW_CLIENT_ID === 'dev-mock';

const SESSION_KEY = 'rr-session';
const EXPIRED_EVENT = 'rr-session-expired';

export type SessionUser = { id: string; email: string; name: string | null; picture: string | null; workspaceId: string };
export type Session = { token: string; user: SessionUser };
export type SessionStatus = 'loading' | 'anonymous' | 'authed';

let session: Session | null = readSession();
let status: SessionStatus = session ? 'authed' : 'loading';

const listeners = new Set<() => void>();

function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.token !== 'string' || typeof parsed?.user?.id !== 'string') return null;
    return parsed as Session;
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

function setStatus(next: SessionStatus) {
  status = next;
  emit();
}

function saveSession(next: Session) {
  session = next;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  setStatus('authed');
}

function clearSession() {
  session = null;
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
  setStatus('anonymous');
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSession(): Session | null {
  return session;
}

export function getSessionStatus(): SessionStatus {
  return status;
}

/** Current workspace id (data scope) — used to key Drive backup hashes per user. */
export function getWorkspaceId(): string | null {
  return session?.user.workspaceId ?? null;
}

/** Used by api/client.ts when any request returns 401 (token revoked/expired). */
export function handleSessionExpired(): void {
  if (session) clearSession();
}

// api/client.ts announces expiry via a DOM event (avoids a circular import).
if (typeof window !== 'undefined') {
  window.addEventListener(EXPIRED_EVENT, handleSessionExpired);
}

/** Exchanges a Google ID token (or the dev-mock token) for our session JWT. */
export async function loginWithIdToken(idToken: string): Promise<void> {
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || defaultApiBase()}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || `Sign-in failed (${res.status})`);
  saveSession({ token: data.token, user: data.user });
}

function defaultApiBase(): string {
  const host = (typeof window !== 'undefined' && window.location.hostname) || 'localhost';
  const protocol = (typeof window !== 'undefined' && window.location.protocol) || 'http:';
  return `${protocol}//${host}:4000/api/v1`;
}

/**
 * Boot check: validates a stored token against `/auth/me`.
 * Resolves 'anonymous' (clears the session) when the token is no longer valid.
 */
export async function restoreSession(): Promise<void> {
  if (!session) {
    setStatus('anonymous');
    return;
  }
  try {
    const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || defaultApiBase()}/auth/me`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (res.ok) {
      const me = await res.json();
      session = { ...session, user: { ...session.user, ...me, workspaceId: me.workspaceId ?? session.user.workspaceId } };
      setStatus('authed');
    } else {
      clearSession();
    }
  } catch {
    // Offline with a stored session — keep it; the server will reject it if it's truly dead.
    setStatus('authed');
  }
}

export function signOut(): void {
  clearSession();
}

/** Live session (used by App to gate between AuthPage and the app). */
export function useSession() {
  return useSyncExternalStore(subscribeSession, getSessionStatus, getSessionStatus);
}

export function useSessionData() {
  return useSyncExternalStore(subscribeSession, getSession, getSession);
}
