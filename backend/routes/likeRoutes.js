import { Router } from 'express';
import { getLikeState, getReceivedLikes, likeUser, passUser, unlikeUser } from '../controllers/likeController.js';
import { requireAuth } from '../middleware/auth.js';
import { likeLimiter } from '../middleware/security.js';
import { validateBody } from '../middleware/validate.js';
import { likeSchema } from '../utils/validators.js';

const router = Router();
router.use(requireAuth);

router.get('/state', getLikeState);
router.get('/received', getReceivedLikes);
router.post('/', likeLimiter, validateBody(likeSchema), likeUser);
router.post('/pass', likeLimiter, validateBody(likeSchema), passUser);
router.delete('/:userId', likeLimiter, unlikeUser);

export default router;
