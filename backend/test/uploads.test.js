import request from 'supertest';
import { v2 as cloudinary } from 'cloudinary';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../app.js';
import { env } from '../config/env.js';
import Listing from '../models/Listing.js';
import User from '../models/User.js';
import { AUTH_COOKIE, signToken } from '../utils/authToken.js';
import { as, clearTestDb, connectTestDb, createRoomListing, createUser, disconnectTestDb, roomBody } from './helpers.js';

// A fake Cloudinary: tests never talk to the real service. upload_stream collects the bytes and
// answers like Cloudinary does (or with `cloud.nextError`); destroy just records its calls.
const cloud = vi.hoisted(() => ({ nextError: null }));
vi.mock('cloudinary', async () => {
  const { Writable } = await import('node:stream');
  const uploader = {
    upload_stream: vi.fn((options, callback) => {
      const chunks = [];
      return new Writable({
        write(chunk, _encoding, done) {
          chunks.push(chunk);
          done();
        },
        final(done) {
          const err = cloud.nextError;
          cloud.nextError = null;
          if (err) callback(err);
          else {
            callback(null, {
              public_id: options.public_id,
              bytes: Buffer.concat(chunks).length,
              secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1700000000/${options.public_id}.jpg`,
            });
          }
          done();
        },
      });
    }),
    destroy: vi.fn(async () => ({ result: 'ok' })),
  };
  return { v2: { config: vi.fn(), uploader } };
});

const CLOUD = { cloudName: 'test-cloud', apiKey: 'test-key', apiSecret: 'test-only-cloudinary-secret' };
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]); // a JPEG header is enough for the fake
const uploadAs = (user, file = JPEG, { filename = 'room.jpg', contentType = 'image/jpeg', field = 'photo' } = {}) =>
  as(user).post('/api/uploads/photo').attach(field, file, { filename, contentType });

/** URL of a photo `user` uploaded (what the upload endpoint returns). */
const photoOf = (user, name = 'a1b2c3') =>
  `https://res.cloudinary.com/test-cloud/image/upload/v1700000000/roommatch/${user._id}/${name}.jpg`;
const LINK = 'https://images.example.com/room.jpg';
const profileBody = (overrides = {}) => ({ name: 'Asha Rao', age: 27, occupation: 'Designer', city: 'Pune', preferences: [], ...overrides });

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(async () => {
  await clearTestDb();
  Object.assign(env.cloudinary, CLOUD);
  cloud.nextError = null;
  vi.clearAllMocks();
});
afterEach(() => Object.assign(env.cloudinary, CLOUD));

describe('POST /api/uploads/photo', () => {
  it('uploads a photo into the user’s own Cloudinary folder and returns its URL', async () => {
    const user = await createUser();
    const res = await uploadAs(user);

    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(new RegExp(`^https://res\\.cloudinary\\.com/test-cloud/image/upload/v\\d+/roommatch/${user._id}/[\\w-]+\\.jpg$`));
    const [options] = cloudinary.uploader.upload_stream.mock.calls[0];
    expect(options).toMatchObject({ resource_type: 'image', allowed_formats: ['jpg', 'png', 'webp'], overwrite: false });
    expect(options.public_id).toMatch(new RegExp(`^roommatch/${user._id}/`));
    expect(options.transformation).toEqual([{ width: 1600, height: 1600, crop: 'limit' }]);
  });

  it('works during profile setup, before the profile is complete', async () => {
    const newcomer = await createUser({ profileCompleted: false });
    expect((await uploadAs(newcomer)).status).toBe(201);
  });

  it('needs a login and the CSRF header', async () => {
    const user = await createUser();
    expect((await uploadAs(null)).status).toBe(401);

    const noHeader = await request(app)
      .post('/api/uploads/photo')
      .set('Cookie', `${AUTH_COOKIE}=${signToken(user._id)}`)
      .attach('photo', JPEG, { filename: 'room.jpg', contentType: 'image/jpeg' });
    expect(noHeader.status).toBe(403);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it('accepts only JPG, PNG or WebP files up to 5 MB', async () => {
    const user = await createUser();

    const svg = await uploadAs(user, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), { filename: 'x.svg', contentType: 'image/svg+xml' });
    expect(svg.status).toBe(415);
    expect(svg.body.message).toBe('Upload a JPG, PNG or WebP photo.');

    const tooBig = await uploadAs(user, Buffer.alloc(5 * 1024 * 1024 + 1));
    expect(tooBig.status).toBe(413);
    expect(tooBig.body.message).toBe('That photo is too big. The limit is 5 MB.');

    expect((await uploadAs(user, JPEG, { filename: 'room.png', contentType: 'image/png' })).status).toBe(201);
    expect((await uploadAs(user, JPEG, { filename: 'room.webp', contentType: 'image/webp' })).status).toBe(201);
    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledTimes(2);
  });

  it('answers 400 for a missing file or the wrong field', async () => {
    const user = await createUser();
    const empty = await as(user).post('/api/uploads/photo');
    expect(empty.status).toBe(400);
    expect(empty.body.message).toBe('Choose a photo to upload.');

    const wrongField = await uploadAs(user, JPEG, { field: 'file' });
    expect(wrongField.status).toBe(400);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it('turns Cloudinary errors into clear messages', async () => {
    const user = await createUser();
    vi.spyOn(console, 'error').mockImplementation(() => {});

    cloud.nextError = { http_code: 400, message: 'Invalid image file' };
    const notAnImage = await uploadAs(user);
    expect(notAnImage.status).toBe(400);
    expect(notAnImage.body.message).toBe('That file isn’t a photo we can use. Try a JPG, PNG or WebP image.');

    cloud.nextError = { http_code: 500, message: 'Server error' };
    const down = await uploadAs(user);
    expect(down.status).toBe(502);
    expect(down.body.message).toBe('Couldn’t upload the photo right now. Please try again.');
    vi.mocked(console.error).mockRestore();
  });

  it('says uploads aren’t set up when Cloudinary isn’t configured', async () => {
    const user = await createUser();
    Object.assign(env.cloudinary, { cloudName: '', apiKey: '', apiSecret: '' });
    vi.spyOn(console, 'error').mockImplementation(() => {}); // the error handler logs 5xx answers

    const res = await uploadAs(user);
    expect(res.status).toBe(503);
    expect(res.body.message).toBe('Photo uploads aren’t set up on this server yet.');
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    vi.mocked(console.error).mockRestore();
  });
});

describe('profile photo', () => {
  it('accepts the user’s own upload and rejects links and other people’s photos', async () => {
    const [asha, bala] = await Promise.all([createUser(), createUser()]);

    const link = await as(asha).put('/api/users/me').send(profileBody({ profilePhoto: LINK }));
    expect(link.status).toBe(422);
    expect(link.body.errors.profilePhoto).toMatch(/Upload your photos here/);

    const stolen = await as(asha).put('/api/users/me').send(profileBody({ profilePhoto: photoOf(bala) }));
    expect(stolen.status).toBe(422);

    const own = await as(asha).put('/api/users/me').send(profileBody({ profilePhoto: photoOf(asha) }));
    expect(own.status).toBe(200);
    expect(own.body.user.profilePhoto).toBe(photoOf(asha));
  });

  it('deletes the old photo from Cloudinary when it is replaced or removed', async () => {
    const asha = await createUser();
    await User.updateOne({ _id: asha._id }, { profilePhoto: photoOf(asha, 'old') });
    const me = () => User.findById(asha._id);

    // Saving with the same photo keeps it.
    expect((await as(await me()).put('/api/users/me').send(profileBody({ profilePhoto: photoOf(asha, 'old') }))).status).toBe(200);
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();

    // Replacing it deletes the old one.
    expect((await as(await me()).put('/api/users/me').send(profileBody({ profilePhoto: photoOf(asha, 'new') }))).status).toBe(200);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(`roommatch/${asha._id}/old`, { invalidate: true });

    // Removing it (blank) deletes it too.
    expect((await as(await me()).put('/api/users/me').send(profileBody({ profilePhoto: '' }))).status).toBe(200);
    expect(cloudinary.uploader.destroy).toHaveBeenLastCalledWith(`roommatch/${asha._id}/new`, { invalidate: true });
    expect((await me()).profilePhoto).toBeUndefined();
  });

  it('keeps an old link photo from before uploads, and never tries to delete it from Cloudinary', async () => {
    const asha = await createUser({ profilePhoto: LINK });
    expect((await as(asha).put('/api/users/me').send(profileBody({ profilePhoto: LINK }))).status).toBe(200);

    const replaced = await as(await User.findById(asha._id)).put('/api/users/me').send(profileBody({ profilePhoto: photoOf(asha) }));
    expect(replaced.status).toBe(200);
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });
});

describe('listing photos', () => {
  it('a new listing accepts only the owner’s uploads', async () => {
    const [asha, bala] = await Promise.all([createUser(), createUser()]);

    const link = await as(asha).post('/api/listings').send(roomBody({ propertyPhotos: [photoOf(asha), LINK] }));
    expect(link.status).toBe(422);
    expect(link.body.errors.propertyPhotos).toMatch(/Upload your photos here/);

    const stolen = await as(asha).post('/api/listings').send(roomBody({ propertyPhotos: [photoOf(bala)] }));
    expect(stolen.status).toBe(422);
    expect(await Listing.countDocuments()).toBe(0);

    const own = await as(asha).post('/api/listings').send(roomBody({ propertyPhotos: [photoOf(asha, 'p1'), photoOf(asha, 'p2')] }));
    expect(own.status).toBe(201);
    expect(own.body.listing.propertyPhotos).toEqual([photoOf(asha, 'p1'), photoOf(asha, 'p2')]);
  });

  it('editing keeps old link photos, rejects new links and deletes removed uploads', async () => {
    const asha = await createUser();
    const listing = await createRoomListing(asha, { propertyPhotos: [LINK, photoOf(asha, 'p1'), photoOf(asha, 'p2')] });
    const url = `/api/listings/${listing.id}`;

    const newLink = await as(asha).put(url).send(roomBody({ propertyPhotos: [LINK, 'https://elsewhere.example.com/x.jpg'] }));
    expect(newLink.status).toBe(422);

    // Keep the old link and p2, drop p1, add p3 as the new cover.
    const res = await as(asha).put(url).send(roomBody({ propertyPhotos: [photoOf(asha, 'p3'), LINK, photoOf(asha, 'p2')] }));
    expect(res.status).toBe(200);
    expect(res.body.listing.propertyPhotos).toEqual([photoOf(asha, 'p3'), LINK, photoOf(asha, 'p2')]);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledTimes(1);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(`roommatch/${asha._id}/p1`, { invalidate: true });
  });

  it('deleting a listing deletes its uploaded photos (not old links)', async () => {
    const asha = await createUser();
    const listing = await createRoomListing(asha, { propertyPhotos: [photoOf(asha, 'p1'), LINK] });

    expect((await as(asha).delete(`/api/listings/${listing.id}`)).status).toBe(200);
    expect(cloudinary.uploader.destroy.mock.calls).toEqual([[`roommatch/${asha._id}/p1`, { invalidate: true }]]);
  });

  it('a failed Cloudinary delete is logged and doesn’t fail the save', async () => {
    const asha = await createUser();
    const listing = await createRoomListing(asha, { propertyPhotos: [photoOf(asha, 'p1')] });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    cloudinary.uploader.destroy.mockRejectedValueOnce(new Error('Cloudinary is down'));

    const res = await as(asha).put(`/api/listings/${listing.id}`).send(roomBody({ propertyPhotos: [] }));
    expect(res.status).toBe(200);
    await vi.waitFor(() => expect(logged).toHaveBeenCalledWith('Cloudinary delete failed:', 'Cloudinary is down'));
    logged.mockRestore();
  });
});
