import 'dotenv/config';

/**
 * Central place for configuration. Values come from environment variables
 * (see .env.example). Secrets are never hardcoded here.
 */
const required = ['MONGODB_URI', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]?.trim());
if (missing.length) {
  console.error(
    `\n✖ Missing required environment variable(s): ${missing.join(', ')}\n` +
      '  Add them to backend/.env (see backend/.env.example) and restart.\n',
  );
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
  console.error('\n✖ JWT_SECRET must be at least 32 characters long. Generate one with:\n  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"\n');
  process.exit(1);
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

export const env = {
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI.trim(),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // 'lax' works when the frontend and API share a site (dev proxy, or same domain in prod).
  // Use 'none' only if they are deployed on different sites (requires HTTPS).
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
  // Comma-separated list of allowed frontend origins.
  clientOrigins: (process.env.CLIENT_URL ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};

export const isProduction = nodeEnv === 'production';
