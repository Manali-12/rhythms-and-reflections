import { AsyncLocalStorage } from 'node:async_hooks';
import { DEFAULT_WORKSPACE_ID } from './workspace.js';

/**
 * Per-request workspace scope (multi-user isolation).
 *
 * The auth middleware verifies the session JWT and wraps the whole downstream
 * request in `runWithWorkspace(...)`, so every controller/service that calls
 * `workspaceId()` sees the signed-in user's workspace — no signature churn
 * across modules.
 *
 * Outside a request (unit tests) it falls back to the seeded default workspace;
 * anywhere else it THROWS rather than silently falling back, because a silent
 * fallback would leak the shared default workspace across users.
 */
type WorkspaceStore = { workspaceId: string };

const storage = new AsyncLocalStorage<WorkspaceStore>();

export function runWithWorkspace<T>(workspaceId: string, fn: () => T): T {
  return storage.run({ workspaceId }, fn);
}

export function workspaceId(): string {
  const store = storage.getStore();
  if (store) return store.workspaceId;
  if (process.env.NODE_ENV === 'test') return DEFAULT_WORKSPACE_ID;
  throw new Error('workspaceId() called outside a request context');
}
