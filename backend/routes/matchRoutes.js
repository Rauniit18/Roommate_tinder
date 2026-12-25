import { Router } from 'express';
import { getMatches, unmatch } from '../controllers/matchController.js';
import { requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/security.js';

const router = Router();
router.use(requireAuth);

router.get('/', getMatches);
router.delete('/:id', writeLimiter, unmatch);

export default router;
