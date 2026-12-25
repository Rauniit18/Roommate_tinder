import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { clearAuthCookie, setAuthCookie } from '../utils/authToken.js';

// Compared against when the email doesn't exist, so response time doesn't reveal
// which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('roommatch-timing-guard', 12);

// POST /api/auth/register
export async function register(req, res) {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) {
    throw new ApiError(409, 'An account with this email already exists.', { email: 'This email is already registered. Try logging in.' });
  }

  let user;
  try {
    user = await User.create({ name, email, password });
  } catch (err) {
    // Race: two sign-ups with the same email at the same moment.
    if (err.code === 11000) throw new ApiError(409, 'An account with this email already exists.', { email: 'This email is already registered.' });
    throw err;
  }

  setAuthCookie(res, user._id);
  res.status(201).json({ success: true, user: user.toPrivateJSON() });
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  const valid = user ? await user.comparePassword(password) : await bcrypt.compare(password, DUMMY_HASH).then(() => false);
  if (!valid) throw new ApiError(401, 'Incorrect email or password.');

  setAuthCookie(res, user._id);
  res.json({ success: true, user: user.toPrivateJSON() });
}

// POST /api/auth/logout
export function logout(req, res) {
  clearAuthCookie(res);
  res.json({ success: true });
}

// GET /api/auth/me
export function me(req, res) {
  res.json({ success: true, user: req.user.toPrivateJSON() });
}
