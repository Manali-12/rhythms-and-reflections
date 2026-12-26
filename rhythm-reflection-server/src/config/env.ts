export function validateEnv(config: Record<string, unknown>) {
  const required = ['DATABASE_URL', 'PORT', 'CORS_ORIGIN', 'UPLOAD_DIR', 'GOOGLE_CLIENT_ID'];
  const missing = required.filter((key) => !config[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  return {
    DATABASE_URL: String(config.DATABASE_URL),
    PORT: Number(config.PORT ?? 4000),
    CORS_ORIGIN: String(config.CORS_ORIGIN),
    UPLOAD_DIR: String(config.UPLOAD_DIR),
    NODE_ENV: String(config.NODE_ENV ?? 'development'),
    // Web OAuth client ID (Google sign-in + Drive backup). Shared config, not a secret.
    GOOGLE_CLIENT_ID: String(config.GOOGLE_CLIENT_ID),
  };
}

export type AppEnv = ReturnType<typeof validateEnv>;
