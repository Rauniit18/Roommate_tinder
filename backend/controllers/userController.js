import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { assertOwnPhotos, deleteRemovedPhotos } from '../utils/cloudinary.js';
import { objectIdSchema } from '../utils/validators.js';

const OPTIONAL_FIELDS = ['gender', 'phone', 'bio', 'locality', 'profilePhoto'];

// PUT /api/users/me — create or update the logged-in user's profile.
export async function updateMyProfile(req, res) {
  const user = req.user;
  const data = req.body; // already validated + whitelisted by profileSchema
  const previousPhoto = user.profilePhoto;
  // A new photo must be one this user uploaded; their current photo may stay as it is.
  assertOwnPhotos(data.profilePhoto ? [data.profilePhoto] : [], {
    userId: user._id,
    current: previousPhoto ? [previousPhoto] : [],
    field: 'profilePhoto',
  });

  user.set({
    name: data.name,
    age: data.age,
    occupation: data.occupation,
    city: data.city,
    preferences: data.preferences,
  });
  // Optional fields: a blank value clears what was there before.
  for (const field of OPTIONAL_FIELDS) user.set(field, data[field] ?? undefined);

  user.refreshCompletion();
  await user.save();
  deleteRemovedPhotos([previousPhoto], [user.profilePhoto], user._id); // a replaced or removed photo
  res.json({ success: true, user: user.toPrivateJSON() });
}

// GET /api/users/:id — public profile (no email, no phone).
export async function getPublicProfile(req, res) {
  const parsed = objectIdSchema.safeParse(req.params.id);
  if (!parsed.success) throw new ApiError(404, 'User not found.');

  const user = await User.findById(parsed.data);
  if (!user) throw new ApiError(404, 'User not found.');
  res.json({ success: true, user: user.toPublicJSON() });
}
