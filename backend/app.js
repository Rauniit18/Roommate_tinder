import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env, isProduction } from './config/env.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import listingRoutes from './routes/listingRoutes.js';
import likeRoutes from './routes/likeRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { requireCsrfHeader } from './middleware/security.js';
import { ApiError } from './utils/ApiError.js';

/**
 * The Express app: middleware and routes only. It doesn't connect to MongoDB or
 * listen on a port (server.js does that), so tests can import it directly.
 * In production it also serves the built React app, so everything runs on one origin.
 */
const app = express();

// Behind a hosting proxy (Render, Railway…) so rate limiting sees real client IPs.
if (isProduction) app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      // Helmet's default policy stays on (scripts only from this site, no plugins, no framing…).
      // Photos are served by Cloudinary (res.cloudinary.com), and listings made before uploads
      // existed may still show https:// links to other sites, so images may come from any https:
      // URL (and data: URIs). Uploads go through our own API, so connect-src stays 'self'.
      // Google Fonts already fit the defaults
      // (style-src and font-src allow https:), and Socket.IO is same-origin ('self').
      directives: {
        'img-src': ["'self'", 'https:', 'data:'],
      },
    },
  }),
);
// CORS only matters for the API; the frontend's own files are always same-origin.
app.use(
  '/api',
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server requests (no Origin header) and listed frontends.
      if (!origin || env.clientOrigins.includes(origin)) return callback(null, true);
      return callback(new ApiError(403, `Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', requireCsrfHeader);

// ── Routes ──
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/likes', likeRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/uploads', uploadRoutes);
// Unknown API routes get a JSON 404, never the React page.
app.use('/api', notFound);

// ── Frontend (production): one server, one origin ──
if (isProduction) {
  const indexHtml = path.join(env.clientDist, 'index.html');
  if (!existsSync(indexHtml)) console.warn(`⚠ Frontend build not found at ${indexHtml}. Run "npm run build" first.`);

  // Vite puts a content hash in asset file names, so browsers may cache them for a long time.
  app.use('/assets', express.static(path.join(env.clientDist, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(env.clientDist));
  // Every other GET (e.g. /discover, /matches/123) is a React Router page: send index.html,
  // so refreshing or opening a deep link works. A missing file (has an extension) stays a 404.
  app.get('/{*path}', (req, res, next) => {
    if (path.extname(req.path)) return next();
    res.sendFile(indexHtml);
  });
}

app.use(notFound);
app.use(errorHandler);

export default app;
