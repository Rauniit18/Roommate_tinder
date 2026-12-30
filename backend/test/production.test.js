import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

// Runs the app the way it runs on Render: NODE_ENV=production, serving a built frontend
// (here a tiny fake build in a temp folder) and allowing its own Render URL.
const dist = mkdtempSync(path.join(tmpdir(), 'roommatch-dist-'));
mkdirSync(path.join(dist, 'assets'));
writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>RoomMatch</title><div id="root"></div>');
writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log("app");');

process.env.NODE_ENV = 'production';
process.env.CLIENT_DIST_DIR = dist;
process.env.RENDER_EXTERNAL_URL = 'https://roommatch.onrender.com';
delete process.env.CLIENT_URL;
// Imported only now, so config/env.js reads the values above.
const { default: app } = await import('../app.js');

afterAll(() => rmSync(dist, { recursive: true, force: true }));

/** "img-src 'self' https: data:; …" → { 'img-src': ["'self'", 'https:', 'data:'], … } */
const parseCsp = (header) =>
  Object.fromEntries(
    header
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...values]) => [name, values]),
  );

describe('production: one server, one origin', () => {
  it('answers React routes with index.html, so a refresh on /discover works', async () => {
    for (const url of ['/', '/discover', '/discover?type=NEED_ROOM', '/matches/6650f0c2a1b2c3d4e5f60718']) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/html/);
      expect(res.text).toContain('<div id="root"></div>');
    }
  });

  it('serves built assets, cached long-term because their names contain a hash', async () => {
    const res = await request(app).get('/assets/index-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/javascript/);
    expect(res.headers['cache-control']).toMatch(/max-age=31536000/);
    expect(res.headers['cache-control']).toMatch(/immutable/);
  });

  it('keeps JSON 404s for unknown API routes and missing files', async () => {
    for (const url of ['/api/nope', '/api/listings/mine/extra/path', '/assets/missing.js', '/favicon-missing.png']) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(404);
      expect(res.headers['content-type'], url).toMatch(/application\/json/);
      expect(res.body.success).toBe(false);
    }
  });

  it('keeps the Content-Security-Policy on, and allows https: and data: images', async () => {
    const csp = parseCsp((await request(app).get('/discover')).headers['content-security-policy']);
    expect(csp['img-src']).toEqual(["'self'", 'https:', 'data:']);
    expect(csp['default-src']).toEqual(["'self'"]); // fetch + Socket.IO: same origin only
    expect(csp['script-src']).toEqual(["'self'"]);
    expect(csp['object-src']).toEqual(["'none'"]);
    expect(csp['style-src']).toContain('https:'); // Google Fonts stylesheet
    expect(csp['font-src']).toContain('https:'); // Google Fonts files
  });

  it('allows API calls from its own Render URL, and no other origin', async () => {
    const own = await request(app).get('/api/nope').set('Origin', 'https://roommatch.onrender.com');
    expect(own.headers['access-control-allow-origin']).toBe('https://roommatch.onrender.com');

    const devServer = await request(app).get('/api/nope').set('Origin', 'http://localhost:5173');
    expect(devServer.status).toBe(403); // the dev default is not allowed in production
  });

  it('reports 503 from /api/health while the database is not connected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ success: false, database: 'disconnected' });
  });
});
