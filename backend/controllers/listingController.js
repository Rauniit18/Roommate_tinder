import Listing from '../models/Listing.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { listingQuerySchema, objectIdSchema } from '../utils/validators.js';

const MAX_LISTINGS_PER_USER = 10;
const OWNER_FIELDS = 'name age gender occupation profilePhoto bio';

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  priceLow: { priceMin: 1, _id: -1 },
  priceHigh: { priceMax: -1, _id: -1 },
  moveIn: { moveInDate: 1, _id: -1 },
};

/** Case-insensitive "contains" match for user-typed text (regex characters escaped). */
const contains = (text) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

/** Validated request body → Listing document fields. Fields of the other type are cleared. */
function toListingFields(d) {
  const common = {
    listingType: d.listingType,
    city: d.city,
    description: d.description,
    moveInDate: d.moveInDate,
    preferences: d.preferences,
  };

  if (d.listingType === 'HAVE_ROOM') {
    return {
      ...common,
      locality: d.locality,
      rent: { perPerson: d.rentPerPerson, total: d.totalRent },
      propertyDetails: {
        propertyType: d.propertyType,
        furnished: d.furnished,
        availableRooms: d.availableRooms,
        address: d.address,
      },
      propertyPhotos: d.propertyPhotos,
      budget: undefined,
      preferredLocalities: [],
      accommodationType: undefined,
    };
  }
  return {
    ...common,
    locality: d.preferredLocalities[0],
    preferredLocalities: d.preferredLocalities,
    accommodationType: d.accommodationType,
    budget: { min: d.budgetMin, max: d.budgetMax },
    rent: undefined,
    propertyDetails: undefined,
    propertyPhotos: [],
  };
}

/** Loads a listing owned by the logged-in user. Someone else's listing is reported as not found. */
async function findOwnListing(req) {
  const parsed = objectIdSchema.safeParse(req.params.id);
  if (!parsed.success) throw new ApiError(404, 'Listing not found.');
  const listing = await Listing.findById(parsed.data);
  if (!listing || !listing.userId.equals(req.user._id)) throw new ApiError(404, 'Listing not found.');
  return listing;
}

// GET /api/listings — public discovery with filters, sorting and pagination.
export async function searchListings(req, res) {
  const parsed = listingQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const errors = Object.fromEntries(parsed.error.issues.map((i) => [i.path[0] ?? 'query', i.message]));
    throw new ApiError(400, 'Some filters are not valid.', errors);
  }
  const q = parsed.data;

  const filter = { isActive: true };
  if (q.type) filter.listingType = q.type;
  if (q.city) filter.city = contains(q.city);
  if (q.locality) filter.$or = [{ locality: contains(q.locality) }, { preferredLocalities: contains(q.locality) }];
  // Budget overlap: the listing's price range must intersect the requested range.
  if (q.minBudget != null) filter.priceMax = { $gte: q.minBudget };
  if (q.maxBudget != null) filter.priceMin = { $lte: q.maxBudget };
  // Available / moving in on or before the end of the given day.
  if (q.moveInBy) filter.moveInDate = { $lte: new Date(`${q.moveInBy}T23:59:59.999Z`) };
  if (q.prefs.length) filter.preferences = { $all: q.prefs };
  if (q.occupation) {
    filter.userId = { $in: await User.find({ occupation: contains(q.occupation) }).distinct('_id') };
  }

  const total = await Listing.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / q.limit));
  const page = Math.min(q.page, pages);

  const listings = await Listing.find(filter)
    .sort(SORTS[q.sort])
    .skip((page - 1) * q.limit)
    .limit(q.limit)
    .populate('userId', OWNER_FIELDS);

  res.json({
    success: true,
    items: listings.filter((l) => l.userId).map((l) => l.toPublicJSON(l.userId)),
    total,
    page,
    pages,
  });
}

// GET /api/listings/mine — the logged-in user's listings, including paused ones.
export async function getMyListings(req, res) {
  const listings = await Listing.find({ userId: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, items: listings.map((l) => l.toPublicJSON(req.user)), max: MAX_LISTINGS_PER_USER });
}

// GET /api/listings/:id — public; a paused listing is visible only to its owner.
export async function getListing(req, res) {
  const parsed = objectIdSchema.safeParse(req.params.id);
  if (!parsed.success) throw new ApiError(404, 'Listing not found.');

  const listing = await Listing.findById(parsed.data).populate('userId', OWNER_FIELDS);
  const isOwner = Boolean(req.user && listing?.userId?._id.equals(req.user._id));
  if (!listing || !listing.userId || (!listing.isActive && !isOwner)) throw new ApiError(404, 'Listing not found.');

  res.json({ success: true, listing: listing.toPublicJSON(listing.userId), isOwner });
}

// POST /api/listings
export async function createListing(req, res) {
  if (!req.user.profileCompleted) {
    throw new ApiError(403, 'Complete your profile before posting a listing.');
  }
  const count = await Listing.countDocuments({ userId: req.user._id });
  if (count >= MAX_LISTINGS_PER_USER) {
    throw new ApiError(409, `You can have up to ${MAX_LISTINGS_PER_USER} listings. Delete an old one to post a new one.`);
  }

  const listing = await Listing.create({ ...toListingFields(req.body), userId: req.user._id });
  res.status(201).json({ success: true, listing: listing.toPublicJSON(req.user) });
}

// PUT /api/listings/:id — full update by the owner. The listing type can't change.
export async function updateListing(req, res) {
  const listing = await findOwnListing(req);
  if (req.body.listingType !== listing.listingType) {
    throw new ApiError(422, 'Please fix the highlighted fields.', {
      listingType: 'You can’t change the type of an existing listing. Create a new one instead.',
    });
  }

  listing.set(toListingFields(req.body));
  await listing.save();
  res.json({ success: true, listing: listing.toPublicJSON(req.user) });
}

// PATCH /api/listings/:id/status — pause or re-activate.
export async function setListingStatus(req, res) {
  const listing = await findOwnListing(req);
  listing.isActive = req.body.isActive;
  await listing.save();
  res.json({ success: true, listing: listing.toPublicJSON(req.user) });
}

// DELETE /api/listings/:id
export async function deleteListing(req, res) {
  const listing = await findOwnListing(req);
  await listing.deleteOne();
  res.json({ success: true });
}
