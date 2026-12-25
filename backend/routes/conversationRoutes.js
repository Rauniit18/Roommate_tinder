import { Router } from 'express';
import { getConversation, getMessages, markRead, sendMessage } from '../controllers/matchController.js';
import { requireAuth } from '../middleware/auth.js';
import { messageLimiter } from '../middleware/security.js';
import { validateBody } from '../middleware/validate.js';
import { messageSchema } from '../utils/validators.js';

const router = Router();
router.use(requireAuth);

router.get('/:id', getConversation);
router.get('/:id/messages', getMessages);
router.post('/:id/messages', messageLimiter, validateBody(messageSchema), sendMessage);
router.post('/:id/read', markRead);

export default router;
