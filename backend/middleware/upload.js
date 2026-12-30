import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { uploadsConfigured } from '../utils/cloudinary.js';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// The photo stays in memory (5 MB at most) only until it's passed on to Cloudinary; nothing is written to disk.
const parseOnePhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0 },
  fileFilter(req, file, cb) {
    if (PHOTO_TYPES.has(file.mimetype)) cb(null, true);
    else cb(new ApiError(415, 'Upload a JPG, PNG or WebP photo.'));
  },
}).single('photo');

/** Answers 503 with a clear message when Cloudinary isn't configured, before reading any file. */
export function requireUploads(req, res, next) {
  if (!uploadsConfigured()) return next(new ApiError(503, 'Photo uploads aren’t set up on this server yet.'));
  next();
}

/** Reads one photo from the multipart field "photo" into req.file, with friendly errors. */
export function photoUpload(req, res, next) {
  parseOnePhoto(req, res, (err) => {
    if (!err || err instanceof ApiError) return next(err);
    if (err.code === 'LIMIT_FILE_SIZE') return next(new ApiError(413, 'That photo is too big. The limit is 5 MB.'));
    // Any other multipart problem (wrong field name, extra files or fields, a broken form) is a bad request.
    next(new ApiError(400, 'Send one photo in the "photo" field.'));
  });
}
