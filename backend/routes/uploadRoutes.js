import { Router } from 'express';
import { uploadPhoto } from '../controllers/uploadController.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/security.js';
import { photoUpload, requireUploads } from '../middleware/upload.js';

const router = Router();

// Logged-in users only (profile setup uploads a photo before the profile is complete).
router.post('/photo', requireAuth, requireUploads, uploadLimiter, photoUpload, uploadPhoto);

export default router;
