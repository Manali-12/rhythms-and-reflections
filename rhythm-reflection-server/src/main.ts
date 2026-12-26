// NOTE: env vars are loaded once at boot (dotenv) — restart this service
// after editing server/.env (the watch mode only reloads on source changes).
import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { json } from 'express';
import { join } from 'path';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.js';
import { authMiddleware } from './modules/auth/auth.middleware.js';
import { validateEnv } from './config/env.js';

async function bootstrap() {
  const env = validateEnv(process.env as Record<string, unknown>);
  // bodyParser off → we install express.json ourselves with a limit that fits
  // 📸 photo-of-the-day data-URLs and full Drive backups (default 100kb is too small).
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  app.use(json({ limit: '25mb' }));

  app.setGlobalPrefix('api/v1');
  // Per-user isolation: verifies the session JWT and scopes the request to the
  // signed-in user's workspace (runs before controllers; /health + /auth are public).
  app.use(authMiddleware);
  const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
  // Also accept local-network origins (127.0.0.1, LAN IPs on any port) so the app works when opened
  // via 127.0.0.1 or from a phone on the same network.
  const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?::\d+)?$/;
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || localOrigin.test(origin)) callback(null, true);
      else callback(null, false);
    },
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useStaticAssets(join(process.cwd(), env.UPLOAD_DIR), { prefix: '/uploads/' });

  await app.listen(env.PORT);
  console.log(`RR server listening on http://localhost:${env.PORT}/api/v1`);
}
bootstrap();
