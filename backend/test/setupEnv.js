import { inject } from 'vitest';

// Runs before each test file, before config/env.js is imported. dotenv never overrides
// variables that are already set, and DOTENV_PATH points at a file that doesn't exist,
// so values from backend/.env (like the Atlas URI) can't leak into tests.
process.env.DOTENV_PATH = './test/.env.does-not-exist';
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = inject('mongoUri');
process.env.JWT_SECRET = 'test-only-jwt-secret-that-is-long-enough-1234567890';
process.env.JWT_EXPIRES_IN = '1h';
process.env.CLIENT_URL = 'http://localhost:5173';
delete process.env.RENDER_EXTERNAL_URL;
delete process.env.COOKIE_SAMESITE;
// Real Cloudinary keys from the shell must never reach tests (uploads.test.js uses a fake).
for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'CLOUDINARY_URL']) delete process.env[key];
