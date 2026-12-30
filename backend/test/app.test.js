import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { env } from '../config/env.js';

describe('app', () => {
  it('runs against the local in-memory test database, never Atlas or backend/.env', () => {
    expect(env.mongoUri).toMatch(/^mongodb:\/\/127\.0\.0\.1:\d+\//);
    expect(env.jwtSecret).toBe(process.env.JWT_SECRET);
    expect(env.jwtSecret).toMatch(/^test-only-/);
  });

  it('answers unknown API routes with a JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toMatchObject({ success: false, message: 'Route not found: GET /api/does-not-exist' });
  });

  it('rejects origins that are not allowed by CORS', async () => {
    const res = await request(app).get('/api/listings').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows the configured frontend origin', async () => {
    const res = await request(app).get('/api/does-not-exist').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});
