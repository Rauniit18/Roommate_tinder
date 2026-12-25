import { Router } from 'express';
import { getPublicProfile, updateMyProfile } from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { profileSchema } from '../utils/validators.js';

const router = Router();

router.put('/me', requireAuth, validateBody(profileSchema), updateMyProfile);
router.get('/:id', requireAuth, getPublicProfile);

export default router;
