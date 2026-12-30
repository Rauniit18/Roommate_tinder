import { ApiError } from '../utils/ApiError.js';
import { uploadPhoto as uploadToCloudinary } from '../utils/cloudinary.js';

// POST /api/uploads/photo — one image in the multipart field "photo".
// Returns its Cloudinary URL; the profile or listing form then saves that URL.
export async function uploadPhoto(req, res) {
  if (!req.file) throw new ApiError(400, 'Choose a photo to upload.');
  const url = await uploadToCloudinary(req.file.buffer, req.user._id);
  res.status(201).json({ success: true, url });
}
