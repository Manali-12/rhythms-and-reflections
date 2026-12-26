const apiHost = (typeof window !== 'undefined' && window.location.hostname) || 'localhost';
const apiProtocol = (typeof window !== 'undefined' && window.location.protocol) || 'http:';
// Use the same host the app is opened from, so 127.0.0.1 / LAN / phone access works too.
const BASE_URL = import.meta.env.VITE_API_BASE_URL || `${apiProtocol}//${apiHost}:4000/api/v1`;

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

/** Session JWT from localStorage (read directly to keep this module dependency-free). */
function authHeader(): Record<string, string> {
  try {
    const raw = localStorage.getItem('rr-session');
    if (!raw) return {};
    const token = JSON.parse(raw)?.token;
    return typeof token === 'string' ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...authHeader(),
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    // Session died (expired/revoked) → drop it so the app shows the sign-in screen.
    // (api/auth.ts listens for this event; skipping /auth/* avoids loops during login.)
    if (res.status === 401 && !path.startsWith('/auth')) {
      window.dispatchEvent(new Event('rr-session-expired'));
    }
    const message = (data && (data.message || data.error)) || `Request failed (${res.status})`;
    throw new ApiError(res.status, Array.isArray(message) ? message.join(', ') : String(message), data);
  }
  return data as T;
}

export const API_ORIGIN = BASE_URL.replace(/\/api\/v1$/, '');

export function assetUrl(fileName: string): string {
  return `${API_ORIGIN}/uploads/${fileName}`;
}

/** Multipart upload — do not set Content-Type so the browser adds the boundary. */
async function uploadForm<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { ...authHeader() },
    body: form,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth')) {
      window.dispatchEvent(new Event('rr-session-expired'));
    }
    const message =
      (data && typeof data === 'object' && ((data as { message?: unknown }).message || (data as { error?: unknown }).error)) ||
      `Upload failed (${res.status})`;
    throw new ApiError(res.status, Array.isArray(message) ? message.join(', ') : String(message), data);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  /** Authenticated multipart POST (e.g. `/assets/upload`). */
  upload: <T>(path: string, form: FormData) => uploadForm<T>(path, form),
};
