import { Router } from 'express';
import {
  createListing,
  deleteListing,
  getListing,
  getMyListings,
  searchListings,
  setListingStatus,
  updateListing,
} from '../controllers/listingController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/security.js';
import { validateBody } from '../middleware/validate.js';
import { listingSchema, listingStatusSchema } from '../utils/validators.js';

const router = Router();

router.get('/', optionalAuth, searchListings);
router.get('/mine', requireAuth, getMyListings); // before /:id so "mine" isn't read as an id
router.get('/:id', optionalAuth, getListing);

router.post('/', requireAuth, writeLimiter, validateBody(listingSchema), createListing);
router.put('/:id', requireAuth, writeLimiter, validateBody(listingSchema), updateListing);
router.patch('/:id/status', requireAuth, writeLimiter, validateBody(listingStatusSchema), setListingStatus);
router.delete('/:id', requireAuth, writeLimiter, deleteListing);

export default router;
