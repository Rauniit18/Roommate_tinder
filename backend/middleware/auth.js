import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { AUTH_COOKIE, clearAuthCookie, verifyToken } from '../utils/authToken.js';

/** Requires a valid session cookie; attaches the user document as req.user. */
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return next(new ApiError(401, 'Please log in to continue.'));

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    clearAuthCookie(res);
    return next(new ApiError(401, 'Your session has expired. Please log in again.'));
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    clearAuthCookie(res);
    return next(new ApiError(401, 'Account not found. Please log in again.'));
  }
  req.user = user;
  next();
}

/** Like requireAuth, but never rejects: sets req.user when a valid session exists. */
export async function optionalAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return next();
  try {
    const payload = verifyToken(token);
    req.user = (await User.findById(payload.sub)) ?? undefined;
  } catch {
    // Invalid/expired token: continue as a guest.
  }
  next();
}
