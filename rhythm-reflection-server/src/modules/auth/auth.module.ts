import { Body, Controller, Get, HttpCode, Module, Post, Req, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { DEFAULT_WORKSPACE_ID } from '../../database/workspace.js';
import { signSession } from './jwt.js';
import { verifyGoogleIdToken } from './google.js';
import type { Request } from 'express';

/**
 * Google sign-in + session issuing.
 *
 * The client gets a Google ID token (Google Identity Services, scope
 * `openid email profile`), we verify it with Google and mint our own 30-day
 * session JWT containing `{sub, ws}` — the ws claim is what scopes every
 * request to that user's workspace.
 *
 * Workspace assignment:
 *  - first-ever login adopts the seeded `default-workspace` (keeps the
 *    original single-user data with the first account),
 *  - every later login gets a brand-new empty workspace.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('login')
  @HttpCode(200)
  async login(@Body() body: { idToken?: string }) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!body?.idToken) throw new UnauthorizedException('Missing Google ID token');

    const identity = await verifyGoogleIdToken(body.idToken, clientId ?? '');

    const existing = await this.prisma.user.findUnique({ where: { googleSub: identity.sub } });

    let user;
    if (existing) {
      user = await this.prisma.user.update({
        where: { id: existing.id },
        data: { email: identity.email, name: identity.name ?? existing.name, picture: identity.picture ?? existing.picture },
      });
    } else {
      user = await this.createUser(identity);
    }

    const token = signSession({ sub: user.id, ws: user.workspaceId, email: user.email, name: user.name });
    return {
      token,
      user: { id: user.id, email: user.email, name: user.name, picture: user.picture, workspaceId: user.workspaceId },
    };
  }

  @Get('me')
  me(@Req() req: Request) {
    const claims = req.session;
    if (!claims) throw new UnauthorizedException('Sign in required');
    return { id: claims.sub, email: claims.email, name: claims.name, workspaceId: claims.ws };
  }

  private async createUser(identity: { sub: string; email: string; name: string | null; picture: string | null }) {
    // First login ever → adopt the seeded default workspace so existing data
    // stays with the first account. Any later signup gets a fresh workspace.
    const defaultTaken = !!(await this.prisma.user.findFirst({ where: { workspaceId: DEFAULT_WORKSPACE_ID } }));

    if (!defaultTaken) {
      try {
        return await this.prisma.user.create({
          data: {
            googleSub: identity.sub,
            email: identity.email,
            name: identity.name,
            picture: identity.picture,
            workspaceId: DEFAULT_WORKSPACE_ID,
          },
        });
      } catch {
        // Lost a race with another first login — fall through to a fresh workspace.
      }
    }

    const workspace = await this.prisma.workspace.create({ data: { name: `${identity.email}'s space` } });
    return this.prisma.user.create({
      data: {
        googleSub: identity.sub,
        email: identity.email,
        name: identity.name,
        picture: identity.picture,
        workspaceId: workspace.id,
      },
    });
  }
}

@Module({ controllers: [AuthController] })
export class AuthModule {}
