import { api } from './client';
import { GOOGLE_CLIENT_ID, getWorkspaceId } from './auth';

/**
 * Google Drive auto-backup — browser-side only.
 *
 * Flow: Google Identity Services (GIS) popup → access token (scope `drive.file`,
 * so the app can only ever see files IT created) → a "Rhythm & Reflection" folder
 * at the Drive root → one rolling `Rhythm Reflection Backup.json`.
 *
 * The token never touches our server. It lives in localStorage (1h expiry) and is
 * refreshed silently (`prompt: ''`) while the standing consent holds; if Google
 * requires interaction again, status flips to `reauth` and the user clicks
 * "Sign in with Google" once (a user gesture) to re-grant.
 *
 * Setup (client ID): see CONTEXT.md — `VITE_GOOGLE_CLIENT_ID` in `client/.env`.
 * The client id comes from api/auth.ts (single source of truth with sign-in).
 */

export { GOOGLE_CLIENT_ID };

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER_NAME = 'Rhythm & Reflection';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FILE_NAME = 'Rhythm Reflection Backup.json';
const AUTH_KEY = 'rr-gdrive-auth';
const STATE_KEY = 'rr-gdrive';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

export type DriveErrorKind = 'no-client-id' | 'auth-required' | 'no-backup' | 'http' | 'network';

export class DriveError extends Error {
  readonly kind: DriveErrorKind;

  constructor(kind: DriveErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

/** Human-readable message for toasts. */
export function driveMessage(err: unknown): string {
  if (err instanceof DriveError) {
    switch (err.kind) {
      case 'no-client-id':
        return 'Google Drive is not configured yet (missing VITE_GOOGLE_CLIENT_ID)';
      case 'auth-required':
        return 'Google sign-in needed — please connect again';
      case 'no-backup':
        return 'No backup found in your Drive folder yet';
      default:
        return err.message;
    }
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}

/* ------------------------------------------------------------------ */
/* Status store — Settings page renders from this (useSyncExternalStore) */
/* ------------------------------------------------------------------ */

export type DrivePhase = 'disabled' | 'disconnected' | 'idle' | 'saving' | 'saved' | 'error' | 'reauth';

export type DriveStatus = {
  phase: DrivePhase;
  /** epoch ms of the last successful upload (persisted across reloads) */
  lastSavedAt: number | null;
  error: string | null;
};

type DriveState = { lastHash: string | null; lastSavedAt: number | null };

function readState(): DriveState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return { lastHash: parsed?.lastHash ?? null, lastSavedAt: parsed?.lastSavedAt ?? null };
  } catch {
    return { lastHash: null, lastSavedAt: null };
  }
}

function writeState(next: DriveState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(next));
  } catch {
    /* storage full/blocked — state is a cache, safe to lose */
  }
}

let state: DriveState = readState();

type Auth = { token: string; expiresAt: number };

function readAuth(): Auth | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.token !== 'string' || typeof parsed?.expiresAt !== 'number') return null;
    return parsed as Auth;
  } catch {
    return null;
  }
}

function writeAuth(auth: Auth) {
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  } catch {
    /* ignore */
  }
}

let status: DriveStatus = {
  phase: !GOOGLE_CLIENT_ID ? 'disabled' : readAuth() ? (state.lastSavedAt ? 'saved' : 'idle') : 'disconnected',
  lastSavedAt: state.lastSavedAt,
  error: null,
};

const listeners = new Set<() => void>();

function setStatus(patch: Partial<DriveStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((listener) => listener());
}

export function subscribeDriveStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDriveStatus(): DriveStatus {
  return status;
}

/** Auto-save bookkeeping (used by the connect flow to detect a fresh browser). */
export function getDriveState(): DriveState {
  return { ...state };
}

/* ------------------------------------------------------------------ */
/* Google Identity Services                                           */
/* ------------------------------------------------------------------ */

type Gis = any;

let gisPromise: Promise<Gis> | null = null;

/** Loads the Google Identity Services script (shared by sign-in and Drive). */
export function loadGis(): Promise<Gis> {
  const w = window as any;
  if (w.google?.accounts?.oauth2) return Promise.resolve(w.google);
  if (!gisPromise) {
    gisPromise = new Promise<Gis>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => {
        const g = (window as any).google;
        if (g?.accounts?.oauth2) resolve(g);
        else {
          gisPromise = null;
          reject(new DriveError('network', 'Google sign-in script loaded without its API'));
        }
      };
      script.onerror = () => {
        gisPromise = null;
        reject(new DriveError('network', 'Could not load Google sign-in (offline?)'));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
}

/** Requests an access token. `prompt: ''` = silent while consent stands; no UI unless Google insists. */
function requestToken(): Promise<Auth> {
  return loadGis().then(
    (google) =>
      new Promise<Auth>((resolve, reject) => {
        const client = google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: SCOPE,
          callback: (resp: any) => {
            if (resp?.access_token) {
              const auth: Auth = {
                token: resp.access_token,
                expiresAt: Date.now() + Number(resp.expires_in ?? 3600) * 1000,
              };
              writeAuth(auth);
              resolve(auth);
            } else {
              reject(new DriveError('auth-required', resp?.error_description || resp?.error || 'Google denied access'));
            }
          },
          error_callback: (err: any) => {
            reject(new DriveError('auth-required', err?.message || err?.type || 'Google sign-in was interrupted'));
          },
        });
        client.requestAccessToken({ prompt: '' });
      }),
  );
}

/** Sign in (must be called from a click). */
export async function connectGoogle(): Promise<void> {
  if (!GOOGLE_CLIENT_ID) throw new DriveError('no-client-id', 'VITE_GOOGLE_CLIENT_ID is not set');
  await requestToken();
  setStatus({ phase: 'idle', error: null });
}

export function disconnectGoogle(): void {
  try {
    localStorage.removeItem(AUTH_KEY);
  } catch {
    /* ignore */
  }
  setStatus({ phase: 'disconnected', error: null });
}

/** Valid token, refreshed silently when within 60s of expiry. */
async function getAccessToken(): Promise<string> {
  if (!GOOGLE_CLIENT_ID) throw new DriveError('no-client-id', 'VITE_GOOGLE_CLIENT_ID is not set');
  const auth = readAuth();
  if (!auth) throw new DriveError('auth-required', 'Not connected to Google Drive');
  if (auth.expiresAt - Date.now() > 60_000) return auth.token;
  const refreshed = await requestToken();
  return refreshed.token;
}

/* ------------------------------------------------------------------ */
/* Drive REST (folder + one rolling backup file)                       */
/* ------------------------------------------------------------------ */

async function driveFetch(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { ...((init.headers as Record<string, string>) ?? {}), Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new DriveError('network', 'Could not reach Google Drive (offline?)');
  }
  if (!res.ok) {
    if (res.status === 401) throw new DriveError('auth-required', 'Google session expired');
    throw new DriveError('http', `Google Drive request failed (${res.status})`);
  }
  return res;
}

async function ensureFolder(token: string): Promise<string> {
  const q = encodeURIComponent(`mimeType='${FOLDER_MIME}' and name='${FOLDER_NAME}' and trashed=false`);
  const res = await driveFetch(token, `${DRIVE_API}/files?q=${q}&fields=files(id)&pageSize=1`);
  const files = (await res.json()).files ?? [];
  if (files[0]) return files[0].id;
  // First save: create our folder at the Drive root (drive.file scope keeps it app-visible only).
  const created = await driveFetch(token, `${DRIVE_API}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME }),
  });
  return (await created.json()).id;
}

type BackupFileInfo = { id: string; size: string | null; modifiedTime: string | null };

async function findBackupFile(token: string, folderId: string): Promise<BackupFileInfo | null> {
  const q = encodeURIComponent(`'${folderId}' in parents and name='${FILE_NAME}' and trashed=false`);
  const res = await driveFetch(token, `${DRIVE_API}/files?q=${q}&fields=files(id,size,modifiedTime)&pageSize=1`);
  const files = (await res.json()).files ?? [];
  return files[0] ?? null;
}

/** Uploads the full backup payload (creates the file on first save). */
async function uploadBackup(payload: unknown): Promise<void> {
  const token = await getAccessToken();
  const folderId = await ensureFolder(token);
  const existing = await findBackupFile(token, folderId);
  const json = JSON.stringify(payload);
  if (existing) {
    await driveFetch(token, `${DRIVE_UPLOAD}/files/${existing.id}?uploadType=media`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: json,
    });
    return;
  }
  const meta = await driveFetch(token, `${DRIVE_API}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FILE_NAME, mimeType: 'application/json', parents: [folderId] }),
  });
  const { id } = await meta.json();
  await driveFetch(token, `${DRIVE_UPLOAD}/files/${id}?uploadType=media`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: json,
  });
}

export type LoadedBackup = { payload: any; exportedAt: string | null };

/** True when a backup file already exists in our folder (used right after connecting). */
export async function inspectDriveBackup(): Promise<boolean> {
  const token = await getAccessToken();
  const folderId = await ensureFolder(token);
  return !!(await findBackupFile(token, folderId));
}

/** Downloads + parses the Drive backup. Throws `no-backup` when the folder is empty. */
export async function loadBackupFromDrive(): Promise<LoadedBackup> {
  const token = await getAccessToken();
  const folderId = await ensureFolder(token);
  const file = await findBackupFile(token, folderId);
  if (!file) throw new DriveError('no-backup', 'No backup file found in the Rhythm & Reflection folder yet');
  const res = await driveFetch(token, `${DRIVE_API}/files/${file.id}?alt=media`);
  const text = await res.text();
  let payload: any;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new DriveError('http', 'Backup file is not valid JSON');
  }
  if (payload?.schemaVersion !== 1 || !payload?.data) {
    throw new DriveError('http', 'Backup file has an unexpected format');
  }
  return { payload, exportedAt: (typeof payload.exportedAt === 'string' && payload.exportedAt) || file.modifiedTime };
}

/* ------------------------------------------------------------------ */
/* Auto-save orchestrator                                              */
/* ------------------------------------------------------------------ */

let inFlight = false;
let queued = false;
let debounceTimer: number | null = null;

/** Debounced re-check — called after any successful mutation / window focus. */
export function scheduleBackupCheck(delayMs = 15_000): void {
  if (!GOOGLE_CLIENT_ID || !readAuth()) return;
  if (debounceTimer) window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(
    () => {
      debounceTimer = null;
      void runBackupCheck();
    },
    delayMs,
  );
}

/**
 * Snapshot local data and upload it when it differs from what Drive already has.
 * Unchanged data never touches Google (hash of `payload.data` — `exportedAt` is excluded).
 * `force` skips the comparison (used right after connecting to seed the file).
 */
export async function runBackupCheck(force = false): Promise<void> {
  if (!GOOGLE_CLIENT_ID || !readAuth()) return;
  if (inFlight) {
    queued = true;
    return;
  }
  inFlight = true;
  try {
    const payload: any = await api.get('/backup/export');
    // Hash includes the workspace id so switching users marks the new user's
    // data dirty (each user's Drive backup lives in their own account anyway).
    const hash = JSON.stringify(payload.data) + '|' + (getWorkspaceId() ?? '');
    if (!force && hash === state.lastHash) {
      setStatus({ phase: 'idle' });
      return;
    }
    await getAccessToken(); // silent refresh if expiring — before flipping to 'saving'
    setStatus({ phase: 'saving' });
    await uploadBackup(payload);
    state = { lastHash: hash, lastSavedAt: Date.now() };
    writeState(state);
    setStatus({ phase: 'saved', lastSavedAt: state.lastSavedAt, error: null });
  } catch (err) {
    if (err instanceof DriveError && (err.kind === 'auth-required' || err.kind === 'no-client-id')) {
      setStatus({ phase: 'reauth', error: err.message });
    } else {
      setStatus({ phase: 'error', error: err instanceof Error ? err.message : 'Backup failed' });
    }
  } finally {
    inFlight = false;
    if (queued) {
      queued = false;
      window.setTimeout(() => void runBackupCheck(), 500);
    }
  }
}
