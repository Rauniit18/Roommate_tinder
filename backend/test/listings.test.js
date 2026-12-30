import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import Listing from '../models/Listing.js';
import {
  as,
  clearTestDb,
  connectTestDb,
  createNeedListing,
  createRoomListing,
  createUser,
  disconnectTestDb,
  makeMatch,
  roomBody,
} from './helpers.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const ownerIds = (res) => res.body.items.map((l) => l.user.id).sort();
const idsOf = (...users) => users.map((u) => u.id).sort();

describe('listing owner checks', () => {
  it('needs a login and a completed profile to post', async () => {
    expect((await as(null).post('/api/listings').send(roomBody())).status).toBe(401);
    const newbie = await createUser({ profileCompleted: false });
    expect((await as(newbie).post('/api/listings').send(roomBody())).status).toBe(403);
  });

  it('lets only the owner edit, pause and delete; anyone else gets 404 and nothing changes', async () => {
    const owner = await createUser();
    const other = await createUser();
    const created = await as(owner).post('/api/listings').send(roomBody());
    expect(created.status).toBe(201);
    const id = created.body.listing.id;

    expect((await as(other).put(`/api/listings/${id}`).send(roomBody({ rentPerPerson: 1000 }))).status).toBe(404);
    expect((await as(other).patch(`/api/listings/${id}/status`).send({ isActive: false })).status).toBe(404);
    expect((await as(other).delete(`/api/listings/${id}`)).status).toBe(404);
    const unchanged = await Listing.findById(id);
    expect(unchanged.rent.perPerson).toBe(12000);
    expect(unchanged.isActive).toBe(true);

    const updated = await as(owner).put(`/api/listings/${id}`).send(roomBody({ rentPerPerson: 15000 }));
    expect(updated.status).toBe(200);
    expect(updated.body.listing.rentPerPerson).toBe(15000);

    expect((await as(owner).patch(`/api/listings/${id}/status`).send({ isActive: false })).status).toBe(200);
    expect((await as(other).get(`/api/listings/${id}`)).status).toBe(404); // paused: hidden from others
    const ownView = await as(owner).get(`/api/listings/${id}`);
    expect(ownView.status).toBe(200);
    expect(ownView.body.isOwner).toBe(true);

    expect((await as(owner).delete(`/api/listings/${id}`)).status).toBe(200);
    expect(await Listing.exists({ _id: id })).toBeNull();
  });
});

describe('GET /api/listings exclusions', () => {
  let me, liked, passed, matched, stranger;

  beforeEach(async () => {
    me = await createUser({ occupation: 'Software engineer' });
    liked = await createUser({ occupation: 'Engineer' });
    passed = await createUser({ occupation: 'Engineer' });
    matched = await createUser({ occupation: 'Designer' });
    stranger = await createUser({ occupation: 'Designer' });
    for (const u of [me, liked, passed, matched]) await createRoomListing(u);
    await createNeedListing(stranger);

    await as(me).post('/api/likes').send({ userId: liked.id });
    await as(me).post('/api/likes/pass').send({ userId: passed.id });
    await makeMatch(me, matched);
  });

  it('guests see every active listing', async () => {
    const res = await as(null).get('/api/listings');
    expect(ownerIds(res)).toEqual(idsOf(me, liked, passed, matched, stranger));
    expect(res.body.total).toBe(5);
  });

  it('Discover hides my own listings and people I passed, but keeps people I liked or matched', async () => {
    const res = await as(me).get('/api/listings');
    expect(ownerIds(res)).toEqual(idsOf(liked, matched, stranger));
    expect(res.body).toMatchObject({ total: 3, pages: 1, page: 1 });
  });

  it('the swipe deck (exclude=answered) also hides people I liked or matched', async () => {
    const res = await as(me).get('/api/listings?exclude=answered');
    expect(ownerIds(res)).toEqual(idsOf(stranger));
    expect(res.body.total).toBe(1);
  });

  it('works together with the occupation filter', async () => {
    let res = await as(me).get('/api/listings?occupation=engineer');
    expect(ownerIds(res)).toEqual(idsOf(liked)); // not me, not the person I passed
    expect(res.body.total).toBe(1);

    res = await as(me).get('/api/listings?occupation=designer&exclude=answered');
    expect(ownerIds(res)).toEqual(idsOf(stranger)); // not the person I matched with
    expect(res.body.total).toBe(1);
  });

  it('counts total and pages after the exclusions', async () => {
    const first = await as(me).get('/api/listings?limit=2');
    expect(first.body).toMatchObject({ total: 3, pages: 2, page: 1 });
    expect(first.body.items).toHaveLength(2);
    const second = await as(me).get('/api/listings?limit=2&page=2');
    expect(second.body.items).toHaveLength(1);
  });

  it('rejects an unknown exclude value', async () => {
    const res = await as(me).get('/api/listings?exclude=everyone');
    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty('exclude');
  });

  it('ignores exclude=answered for guests', async () => {
    const res = await as(null).get('/api/listings?exclude=answered');
    expect(res.body.total).toBe(5);
  });
});

describe('address privacy', () => {
  let owner, listing;
  const ADDRESS = 'Near 12th Main, Baner';

  beforeEach(async () => {
    owner = await createUser();
    listing = await createRoomListing(owner, { address: ADDRESS });
  });

  it('guests and people who have not matched see only locality and city', async () => {
    const outsider = await createUser();
    for (const viewer of [null, outsider]) {
      const res = await as(viewer).get(`/api/listings/${listing.id}`);
      expect(res.status).toBe(200);
      expect(res.body.listing).not.toHaveProperty('address');
      expect(res.body.listing).toMatchObject({ locality: 'Baner', city: 'Pune', addressHidden: true });
    }
  });

  it('the owner and a matched user see the address', async () => {
    expect((await as(owner).get(`/api/listings/${listing.id}`)).body.listing.address).toBe(ADDRESS);
    expect((await as(owner).get('/api/listings/mine')).body.items[0].address).toBe(ADDRESS);

    const friend = await createUser();
    await makeMatch(friend, owner);
    expect((await as(friend).get(`/api/listings/${listing.id}`)).body.listing.address).toBe(ADDRESS);
  });

  it('a one-sided like is not enough', async () => {
    const fan = await createUser();
    await as(fan).post('/api/likes').send({ userId: owner.id });
    expect((await as(fan).get(`/api/listings/${listing.id}`)).body.listing).not.toHaveProperty('address');
  });

  it('is never part of search results, even for a matched user', async () => {
    const friend = await createUser();
    await makeMatch(friend, owner);
    const res = await as(friend).get('/api/listings');
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).not.toHaveProperty('address');
  });
});

describe('compatibility score', () => {
  it('is shown to logged-in users and is null for guests, own listings and empty profiles', async () => {
    const me = await createUser({ preferences: ['non-smoker', 'night-owl', 'very-clean'] });
    const host = await createUser({ preferences: ['non-smoker', 'night-owl', 'vegan'] });
    const blank = await createUser({ preferences: [] });
    const hostListing = await createRoomListing(host);
    await createRoomListing(blank);
    const mine = await createRoomListing(me);

    const search = await as(me).get('/api/listings');
    const byOwner = Object.fromEntries(search.body.items.map((l) => [l.user.id, l.compatibility]));
    expect(byOwner).toEqual({ [host.id]: 50, [blank.id]: null }); // 2 shared / 4 different

    expect((await as(me).get(`/api/listings/${hostListing.id}`)).body.listing.compatibility).toBe(50);
    expect((await as(me).get(`/api/listings/${mine.id}`)).body.listing.compatibility).toBeNull();
    expect((await as(null).get(`/api/listings/${hostListing.id}`)).body.listing.compatibility).toBeNull();
    expect((await as(null).get('/api/listings')).body.items.every((l) => l.compatibility === null)).toBe(true);
  });
});
