import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import Listing from '../models/Listing.js';
import User from '../models/User.js';
import { AUTH_COOKIE, signToken } from '../utils/authToken.js';

// ── Database: a fresh database per test file, inside the in-memory replica set ──

export async function connectTestDb() {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: `test-${randomUUID()}` });
  await mongoose.connection.syncIndexes(); // unique indexes stop duplicate likes and matches
}

export async function clearTestDb() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

export async function disconnectTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

// ── Requests ──

/** Supertest requests as `user` (or as a guest), with the CSRF header the API requires. */
export function as(user) {
  const cookie = user ? `${AUTH_COOKIE}=${signToken(user._id)}` : null;
  const make = (method) => (url) => {
    const req = request(app)[method](url).set('X-Requested-With', 'RoomMatch');
    return cookie ? req.set('Cookie', cookie) : req;
  };
  return { get: make('get'), post: make('post'), put: make('put'), patch: make('patch'), delete: make('delete') };
}

// ── Test data ──

// Users made with insertMany skip the bcrypt "save" hook, so give them a ready-made (cheap) hash.
const PASSWORD_HASH = bcrypt.hashSync('password123', 4);
let counter = 0;

/** A user with a completed profile, created straight in the database. */
export async function createUser(overrides = {}) {
  counter += 1;
  const [user] = await User.insertMany([
    {
      name: `Person ${counter}`,
      email: `person${counter}-${randomUUID().slice(0, 8)}@example.com`,
      password: PASSWORD_HASH,
      age: 25,
      occupation: 'Engineer',
      city: 'Pune',
      preferences: [],
      profileCompleted: true,
      ...overrides,
    },
  ]);
  return user;
}

const inAWeek = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

export function createRoomListing(owner, { address, ...overrides } = {}) {
  return Listing.create({
    userId: owner._id,
    listingType: 'HAVE_ROOM',
    city: 'Pune',
    locality: 'Baner',
    moveInDate: inAWeek(),
    rent: { perPerson: 12000 },
    propertyDetails: { propertyType: '2 BHK Apartment', furnished: 'Furnished', availableRooms: 1, address },
    ...overrides,
  });
}

export function createNeedListing(owner, overrides = {}) {
  return Listing.create({
    userId: owner._id,
    listingType: 'NEED_ROOM',
    city: 'Pune',
    locality: 'Aundh',
    preferredLocalities: ['Aundh'],
    accommodationType: 'Private room',
    budget: { max: 15000 },
    moveInDate: inAWeek(),
    ...overrides,
  });
}

/** Request body for POST/PUT /api/listings (HAVE_ROOM). */
export const roomBody = (overrides = {}) => ({
  listingType: 'HAVE_ROOM',
  city: 'Pune',
  locality: 'Baner',
  propertyType: '2 BHK Apartment',
  furnished: 'Furnished',
  rentPerPerson: 12000,
  moveInDate: inAWeek().toISOString().slice(0, 10),
  ...overrides,
});

/** Both people like each other through the API; returns the match ({ id, conversationId, … }). */
export async function makeMatch(a, b) {
  await as(a).post('/api/likes').send({ userId: b.id });
  const res = await as(b).post('/api/likes').send({ userId: a.id });
  return res.body.match;
}
