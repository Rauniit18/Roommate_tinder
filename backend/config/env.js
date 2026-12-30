import 'dotenv/config';
import { fileURLToPath } from 'node:url';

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
const production = nodeEnv === 'production';

export const env = {
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI.trim(),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // 'lax' works when the frontend and API share a site (dev proxy, or same domain in prod).
  // Use 'none' only if they are deployed on different sites (requires HTTPS).
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
  // Allowed frontend origins (CORS + Socket.IO): CLIENT_URL is a comma-separated list
  // (the Vite dev server by default in development). On Render the app's own public URL
  // (RENDER_EXTERNAL_URL, set by Render) is added, because there the API serves the frontend.
  clientOrigins: [
    ...(process.env.CLIENT_URL ?? (production ? '' : 'http://localhost:5173')).split(','),
    process.env.RENDER_EXTERNAL_URL ?? '',
  ]
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  // Built React app that Express serves in production (`npm run build` in frontend/).
  clientDist: process.env.CLIENT_DIST_DIR || fileURLToPath(new URL('../../frontend/dist', import.meta.url)),
  // Cloudinary stores profile and room photos. Without these the app still runs,
  // but photo uploads answer 503 ("not set up").
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() ?? '',
    apiKey: process.env.CLOUDINARY_API_KEY?.trim() ?? '',
    apiSecret: process.env.CLOUDINARY_API_SECRET?.trim() ?? '',
  },
};

export const isProduction = production;
