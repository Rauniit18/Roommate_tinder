import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import app from '../app.js';
import { connectTestDb, disconnectTestDb } from './helpers.js';

beforeAll(connectTestDb);

describe('GET /api/health', () => {
  it('is 200 and says the database is connected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, status: 'ok', database: 'connected' });
  });

  it('is 503 once the database connection is gone', async () => {
    await disconnectTestDb();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ success: false, status: 'unavailable', database: 'disconnected' });
  });
});
