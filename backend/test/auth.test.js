import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../app.js';
import Listing from '../models/Listing.js';
import User from '../models/User.js';
import { AUTH_COOKIE, signToken } from '../utils/authToken.js';
import { as, clearTestDb, connectTestDb, createRoomListing, createUser, disconnectTestDb } from './helpers.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const CSRF = { 'X-Requested-With': 'RoomMatch' };
const asha = { name: 'Asha Rao', email: 'Asha@Example.com', password: 'password123', confirmPassword: 'password123' };

const signup = (body = asha) => request(app).post('/api/auth/register').set(CSRF).send(body);

describe('POST /api/auth/register', () => {
  it('creates the account, sets an httpOnly session cookie and never returns the password', async () => {
    const res = await signup();

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', profileCompleted: false });
    expect(res.body.user).not.toHaveProperty('password');

    const cookie = res.headers['set-cookie'].join('; ');
    expect(cookie).toMatch(/rm_token=/);
    expect(cookie).toMatch(/HttpOnly/i);

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    expect(stored.password).not.toBe('password123');
    expect(stored.password).toMatch(/^\$2[aby]\$12\$/); // bcrypt, cost 12
  });

  it('refuses a second account with the same email', async () => {
    await signup();
    const res = await signup({ ...asha, email: 'asha@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.errors.email).toBeTruthy();
  });

  it('validates the body', async () => {
    const res = await signup({ ...asha, confirmPassword: 'different1' });
    expect(res.status).toBe(422);
    expect(res.body.errors).toHaveProperty('confirmPassword');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right password, and the cookie works for /api/auth/me', async () => {
    await signup();
    const agent = request.agent(app); // keeps cookies between requests, like a browser

    const res = await agent.post('/api/auth/login').set(CSRF).send({ email: 'asha@example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('asha@example.com');

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe('Asha Rao');
  });

  it('rejects a wrong password with a generic message and no cookie', async () => {
    await signup();
    const res = await request(app).post('/api/auth/login').set(CSRF).send({ email: 'asha@example.com', password: 'wrongpass1' });

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, message: 'Incorrect email or password.' });
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('gives the same answer for an email that does not exist', async () => {
    const res = await request(app).post('/api/auth/login').set(CSRF).send({ email: 'nobody@example.com', password: 'password123' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Incorrect email or password.');
  });

  it('requires a session for /api/auth/me', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
  });
});

describe('CSRF header', () => {
  it('blocks a state-changing request without X-Requested-With', async () => {
    await signup();
    const res = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'password123' });

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/missing security header/i);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('blocks it even with a valid session cookie, and changes nothing', async () => {
    const owner = await createUser();
    const listing = await createRoomListing(owner);
    const withoutHeader = await request(app)
      .delete(`/api/listings/${listing.id}`)
      .set('Cookie', `${AUTH_COOKIE}=${signToken(owner._id)}`);
    expect(withoutHeader.status).toBe(403);
    expect(await Listing.exists({ _id: listing._id })).toBeTruthy();

    const withHeader = await as(owner).delete(`/api/listings/${listing.id}`);
    expect(withHeader.status).toBe(200);
  });

  it('lets safe GET requests through without the header', async () => {
    const res = await request(app).get('/api/listings');
    expect(res.status).toBe(200);
  });
});
