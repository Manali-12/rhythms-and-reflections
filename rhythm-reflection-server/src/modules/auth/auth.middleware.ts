import type { NextFunction, Request, Response } from 'express';
import { verifySession, type SessionClaims } from './jwt.js';
import { runWithWorkspace } from '../../database/workspace-context.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      session?: SessionClaims;
    }
  }
}

/** Routes that never require a session (health checks, sign-in, CORS preflight). */
const PUBLIC_PREFIXES = ['/health', '/auth'];

function isPublic(path: string): boolean {
  return PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

function unauthorized(res: Response, message: string): void {
  res.status(401).json({ statusCode: 401, message, error: 'Unauthorized' });
}

/**
 * Session middleware — the backbone of per-user data isolation.
 *
 * Verifies `Authorization: Bearer <JWT>` and runs the ENTIRE downstream request
 * (controller + services + Prisma queries) inside `runWithWorkspace(ws, …)`,
 * so every `workspaceId()` call downstream resolves to the signed-in user's
 * workspace (see src/database/workspace-context.ts). Calling `next()` inside
 * the AsyncLocalStorage scope is what makes the context propagate through the
 * whole async request lifecycle.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const path = req.path.startsWith('/api/v1') ? req.path.slice('/api/v1'.length) : req.path;
  if (req.method === 'OPTIONS') return next();

  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

  if (token) {
    let claims: SessionClaims;
    try {
      claims = verifySession(token);
    } catch (err) {
      // Broken token on a public route → just continue anonymously;
      // anywhere else it's a hard 401.
      if (isPublic(path)) return next();
      return unauthorized(res, err instanceof Error ? err.message : 'Invalid session');
    }
    req.session = claims;
    // Public routes (e.g. /auth/me) also benefit from the scope — they read
    // req.session. Running them inside the ALS context is harmless.
    return runWithWorkspace(claims.ws, () => next());
  }

  // No token: public routes continue (controllers decide if they need one),
  // everything else requires a session.
  if (isPublic(path)) return next();
  return unauthorized(res, 'Sign in required');
}
