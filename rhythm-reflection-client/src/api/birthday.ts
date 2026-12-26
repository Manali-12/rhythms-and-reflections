import { GOOGLE_CLIENT_ID } from './gdrive';

/**
 * Soft-fetch a birthday from the connected Google account (People API).
 * Returns `YYYY-MM-DD` or null. Fails silently when the scope isn't granted,
 * the account has no birthday, or Google isn't connected — callers keep the
 * editable date field as the fallback.
 */
export async function fetchAccountBirthday(accessToken?: string | null): Promise<string | null> {
  if (!GOOGLE_CLIENT_ID || !accessToken) return null;
  try {
    const url =
      'https://people.googleapis.com/v1/people/me?personFields=birthdays&sources=READ_SOURCE_TYPE_PROFILE,READ_SOURCE_TYPE_CONTACT';
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      birthdays?: { date?: { year?: number; month?: number; day?: number } }[];
    };
    const hit = data.birthdays?.find((b) => b.date?.month && b.date?.day);
    if (!hit?.date?.month || !hit.date.day) return null;
    const y = hit.date.year ?? 2000;
    const m = `${hit.date.month}`.padStart(2, '0');
    const d = `${hit.date.day}`.padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch {
    return null;
  }
}

/** Request a one-shot People birthday scope token via GIS (click-gesture only). */
export function requestBirthdayToken(): Promise<string | null> {
  if (!GOOGLE_CLIENT_ID) return Promise.resolve(null);
  return new Promise((resolve) => {
    const g = (window as unknown as { google?: any }).google;
    if (!g?.accounts?.oauth2) {
      resolve(null);
      return;
    }
    try {
      const client = g.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/user.birthday.read',
        callback: (resp: { access_token?: string }) => resolve(resp?.access_token ?? null),
        error_callback: () => resolve(null),
      });
      client.requestAccessToken({ prompt: 'consent' });
    } catch {
      resolve(null);
    }
  });
}
