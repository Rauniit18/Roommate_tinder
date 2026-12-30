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
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { requireCsrfHeader } from './middleware/security.js';
import { ApiError } from './utils/ApiError.js';

/**
 * The Express app: middleware and routes only. It doesn't connect to MongoDB or
 * listen on a port (server.js does that), so tests can import it directly.
 */
const app = express();

// Behind a hosting proxy (Render, Railway…) so rate limiting sees real client IPs.
if (isProduction) app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use(helmet());
app.use(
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

app.use(notFound);
app.use(errorHandler);

export default app;
