import Like from '../models/Like.js';
import Listing from '../models/Listing.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { assertOwnPhotos, deleteRemovedPhotos } from '../utils/cloudinary.js';
import { compatibilityScore } from '../utils/compatibility.js';
import { listingQuerySchema, objectIdSchema } from '../utils/validators.js';

const MAX_LISTINGS_PER_USER = 10;
// `preferences` is only used for the compatibility score; it isn't copied into the listing JSON.
const OWNER_FIELDS = 'name age gender occupation profilePhoto bio preferences';

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  priceLow: { priceMin: 1, _id: -1 },
  priceHigh: { priceMax: -1, _id: -1 },
  moveIn: { moveInDate: 1, _id: -1 },
};

/** Case-insensitive "contains" match for user-typed text (regex characters escaped). */
const contains = (text) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

/** Lifestyle match between the logged-in viewer and a listing's owner; null for guests and your own listings. */
const compatibilityWith = (viewer, owner) =>
  viewer && !owner._id.equals(viewer._id) ? compatibilityScore(viewer.preferences, owner.preferences) : null;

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

/**
 * People a logged-in user shouldn't see in search: themselves and everyone they passed.
 * With `answered` (the swipe deck), also everyone they liked or matched with.
 */
async function hiddenUserIds(me, { answered }) {
  const [decided, matches] = await Promise.all([
    Like.find(answered ? { senderId: me } : { senderId: me, status: 'PASSED' }).distinct('receiverId'),
    answered ? Match.find({ users: me }).select('users').lean() : [],
  ]);
  const matchedIds = matches.flatMap((m) => m.users.filter((u) => !u.equals(me)));
  return [me, ...decided, ...matchedIds];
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
// Logged in: your own listings and people you passed are hidden (see hiddenUserIds).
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
  // Same `userId` condition as the occupation filter, so count and pages stay correct.
  if (req.user) {
    filter.userId = { ...filter.userId, $nin: await hiddenUserIds(req.user._id, { answered: q.exclude === 'answered' }) };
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
    items: listings
      .filter((l) => l.userId)
      .map((l) => ({ ...l.toPublicJSON(l.userId), compatibility: compatibilityWith(req.user, l.userId) })),
    total,
    page,
    pages,
  });
}

// GET /api/listings/mine — the logged-in user's listings, including paused ones.
export async function getMyListings(req, res) {
  const listings = await Listing.find({ userId: req.user._id }).sort({ createdAt: -1 });
  res.json({
    success: true,
    items: listings.map((l) => l.toPublicJSON(req.user, { showAddress: true })),
    max: MAX_LISTINGS_PER_USER,
  });
}

// GET /api/listings/:id — public; a paused listing is visible only to its owner.
export async function getListing(req, res) {
  const parsed = objectIdSchema.safeParse(req.params.id);
  if (!parsed.success) throw new ApiError(404, 'Listing not found.');

  const listing = await Listing.findById(parsed.data).populate('userId', OWNER_FIELDS);
  const isOwner = Boolean(req.user && listing?.userId?._id.equals(req.user._id));
  if (!listing || !listing.userId || (!listing.isActive && !isOwner)) throw new ApiError(404, 'Listing not found.');

  // The address is only for the owner and people they've matched with.
  const showAddress =
    isOwner || Boolean(req.user && (await Match.exists({ pairKey: Match.pairKeyFor(req.user._id, listing.userId._id) })));

  res.json({
    success: true,
    listing: { ...listing.toPublicJSON(listing.userId, { showAddress }), compatibility: compatibilityWith(req.user, listing.userId) },
    isOwner,
  });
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
  assertOwnPhotos(req.body.propertyPhotos ?? [], { userId: req.user._id, field: 'propertyPhotos' });

  const listing = await Listing.create({ ...toListingFields(req.body), userId: req.user._id });
  res.status(201).json({ success: true, listing: listing.toPublicJSON(req.user, { showAddress: true }) });
}

// PUT /api/listings/:id — full update by the owner. The listing type can't change.
export async function updateListing(req, res) {
  const listing = await findOwnListing(req);
  if (req.body.listingType !== listing.listingType) {
    throw new ApiError(422, 'Please fix the highlighted fields.', {
      listingType: 'You can’t change the type of an existing listing. Create a new one instead.',
    });
  }
  // New photos must be the owner's uploads; photos already on the listing may stay.
  const previousPhotos = [...listing.propertyPhotos];
  assertOwnPhotos(req.body.propertyPhotos ?? [], { userId: req.user._id, current: previousPhotos, field: 'propertyPhotos' });

  listing.set(toListingFields(req.body));
  await listing.save();
  deleteRemovedPhotos(previousPhotos, listing.propertyPhotos, req.user._id);
  res.json({ success: true, listing: listing.toPublicJSON(req.user, { showAddress: true }) });
}

// PATCH /api/listings/:id/status — pause or re-activate.
export async function setListingStatus(req, res) {
  const listing = await findOwnListing(req);
  listing.isActive = req.body.isActive;
  await listing.save();
  res.json({ success: true, listing: listing.toPublicJSON(req.user, { showAddress: true }) });
}

// DELETE /api/listings/:id
export async function deleteListing(req, res) {
  const listing = await findOwnListing(req);
  await listing.deleteOne();
  deleteRemovedPhotos([...listing.propertyPhotos], [], req.user._id);
  res.json({ success: true });
}
