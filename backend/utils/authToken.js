import jwt from 'jsonwebtoken';
import { env, isProduction } from '../config/env.js';

export const AUTH_COOKIE = 'rm_token';

const DAY_MS = 24 * 60 * 60 * 1000;
const parseDurationMs = (value) => {
  const m = /^(\d+)([smhd])$/.exec(value);
  if (!m) return 7 * DAY_MS;
  return Number(m[1]) * { s: 1000, m: 60000, h: 3600000, d: DAY_MS }[m[2]];
};

const cookieOptions = () => ({
  httpOnly: true, // not readable from JavaScript → protects the token from XSS theft
  secure: isProduction || env.cookieSameSite === 'none',
  sameSite: env.cookieSameSite,
  path: '/',
});

export function signToken(userId) {
  return jwt.sign({ sub: userId.toString() }, env.jwtSecret, { expiresIn: env.jwtExpiresIn, algorithm: 'HS256' });
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
}

export function setAuthCookie(res, userId) {
  res.cookie(AUTH_COOKIE, signToken(userId), { ...cookieOptions(), maxAge: parseDurationMs(env.jwtExpiresIn) });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions());
}
