import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../utils/ApiError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie-based auth: every state-changing request must carry a
 * custom header. Browsers won't let another site's form or script add it without
 * passing our CORS check, so forged cross-site requests are rejected.
 */
export function requireCsrfHeader(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.get('X-Requested-With') !== 'RoomMatch') {
    return next(new ApiError(403, 'Request blocked: missing security header.'));
  }
  next();
}

/** Limits how fast one IP can create, edit or delete listings (spam protection). */
export const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'You’re doing that too often. Please wait a few minutes and try again.')),
});

/** Likes and passes: generous, since swiping is fast, but stops scripted mass-liking. */
export const likeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'Slow down a little. Please try again in a few minutes.')),
});

/** Chat messages: about one per second sustained. */
export const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'You’re sending messages too fast. Please wait a moment.')),
});

/** Photo uploads: a full listing (10 photos) plus a profile photo and some retries. */
export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'You’ve uploaded a lot of photos. Please wait a few minutes and try again.')),
});

/** Slows down password guessing on login/registration. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'Too many attempts. Please wait a few minutes and try again.')),
});
