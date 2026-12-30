import mongoose from 'mongoose';
import { isProduction } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/** Converts known library errors into clean API errors. */
function normalise(err) {
  if (err instanceof ApiError) return err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.fromEntries(Object.entries(err.errors).map(([path, e]) => [path, e.message]));
    return new ApiError(422, 'Please fix the highlighted fields.', details);
  }
  if (err instanceof mongoose.Error.CastError) return new ApiError(400, `Invalid value for ${err.path}.`);
  if (err.code === 11000) return new ApiError(409, 'That record already exists.');
  if (err.type === 'entity.parse.failed') return new ApiError(400, 'Request body is not valid JSON.');
  if (err.type === 'entity.too.large') return new ApiError(413, 'Request body is too large.');

  return new ApiError(err.statusCode ?? 500, err.message || 'Internal server error');
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const apiErr = normalise(err);
  const status = apiErr.statusCode;
  if (status >= 500) console.error(err);

  res.status(status).json({
    success: false,
    // Never leak internal error details to clients in production. Our own ApiErrors are
    // written for users (e.g. "Photo uploads aren't set up"), so those messages are kept.
    message: status >= 500 && isProduction && !(err instanceof ApiError) ? 'Something went wrong. Please try again.' : apiErr.message,
    ...(apiErr.details ? { errors: apiErr.details } : {}),
  });
}
