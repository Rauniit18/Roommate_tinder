import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

/**
 * Photo storage on Cloudinary. Photos are uploaded by our server (the API secret never
 * reaches the browser) into the uploader's own folder, roommatch/<userId>/. From a photo's
 * URL the server can then tell who uploaded it: users may only save their own photos on
 * their profile and listings, and only their own photos are ever deleted.
 */
const ROOT_FOLDER = 'roommatch';

export const uploadsConfigured = () => {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  return Boolean(cloudName && apiKey && apiSecret);
};

function client() {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return cloudinary;
}

/** Uploads one image (a Buffer) into the user's folder. Resolves to its https URL. */
export function uploadPhoto(buffer, userId) {
  return new Promise((resolve, reject) => {
    client()
      .uploader.upload_stream(
        {
          public_id: `${ROOT_FOLDER}/${userId}/${randomUUID()}`,
          resource_type: 'image',
          allowed_formats: ['jpg', 'png', 'webp'],
          overwrite: false,
          // Stored at most 1600 px on the longest side: sharp enough for the app, small on the free plan.
          transformation: [{ width: 1600, height: 1600, crop: 'limit' }],
        },
        (err, result) => {
          if (!err) return resolve(result.secure_url);
          // Cloudinary answers 400 when the file isn't a real image or isn't an allowed format.
          if (err.http_code === 400) {
            return reject(new ApiError(400, 'That file isn’t a photo we can use. Try a JPG, PNG or WebP image.'));
          }
          console.error('Cloudinary upload failed:', err.message ?? err);
          reject(new ApiError(502, 'Couldn’t upload the photo right now. Please try again.'));
        },
      )
      .end(buffer);
  });
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The Cloudinary public id of a photo `userId` uploaded through RoomMatch, or null for any other URL. */
export function ownPhotoId(url, userId) {
  const { cloudName } = env.cloudinary;
  if (!cloudName || typeof url !== 'string') return null;
  const match = new RegExp(
    `^https://res\\.cloudinary\\.com/${escapeRegExp(cloudName)}/image/upload/(?:v\\d+/)?` +
      `(${ROOT_FOLDER}/${userId}/[\\w-]+)\\.(?:jpg|png|webp)$`,
  ).exec(url);
  return match ? match[1] : null;
}

/**
 * Photos a user may save: ones they uploaded through RoomMatch, plus ones the record already
 * has (photos added as links before uploads existed keep showing until they're removed).
 * Anything else (a link to another site, someone else's photo) is a 422 on `field`.
 */
export function assertOwnPhotos(urls, { userId, current = [], field }) {
  if (urls.some((url) => !current.includes(url) && !ownPhotoId(url, userId))) {
    throw new ApiError(422, 'Please fix the highlighted fields.', {
      [field]: 'Upload your photos here. Links and other people’s photos can’t be used.',
    });
  }
}

/**
 * Deletes the user's own Cloudinary photos that were in `before` but aren't in `after`
 * (replaced, removed, or their listing was deleted). Runs in the background: a failure is
 * logged and never blocks or fails the save.
 */
export function deleteRemovedPhotos(before, after, userId) {
  const ids = before.filter((url) => url && !after.includes(url)).map((url) => ownPhotoId(url, userId)).filter(Boolean);
  if (!ids.length || !uploadsConfigured()) return Promise.resolve();

  const api = client();
  return Promise.allSettled(ids.map((id) => api.uploader.destroy(id, { invalidate: true }))).then((results) => {
    for (const r of results) {
      if (r.status === 'rejected') console.error('Cloudinary delete failed:', r.reason?.message ?? r.reason);
    }
  });
}
