import { z } from 'zod';
import { ACCOMMODATION_TYPES, FURNISHING, GENDERS, LISTING_TYPES, PREFERENCE_IDS, PROPERTY_TYPES } from './constants.js';

const email = z.string({ error: 'Email is required' }).trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254));

const password = z
  .string({ error: 'Password is required' })
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters') // bcrypt only uses the first 72 bytes
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

export const registerSchema = z
  .object({
    name: z.string({ error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters').max(60),
    email,
    password,
    confirmPassword: z.string({ error: 'Please confirm your password' }),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords don’t match' });

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(200),
});

// Empty strings from forms mean "not provided".
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .optional()
    .transform((v) => (v ? v : undefined));

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  age: z.coerce.number({ error: 'Age is required' }).int('Age must be a whole number').min(18, 'You must be 18 or older').max(99),
  gender: z.enum(GENDERS).optional().or(z.literal('').transform(() => undefined)),
  occupation: z.string().trim().min(2, 'Occupation is required').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^$|^\+?[0-9][0-9\s-]{8,18}$/, 'Enter a valid phone number')
    .optional()
    .transform((v) => (v ? v : undefined)),
  bio: optionalText(500),
  city: z.string().trim().min(2, 'City is required').max(60),
  locality: optionalText(80),
  profilePhoto: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || /^https:\/\/\S+$/i.test(v), 'That photo address isn’t valid')
    .optional()
    .transform((v) => (v ? v : undefined)),
  preferences: z.array(z.enum(PREFERENCE_IDS, 'Unknown preference')).max(PREFERENCE_IDS.length).default([])
    .transform((arr) => [...new Set(arr)]),
});

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

// ───────────────────────── Listings ─────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RENT = 1_000_000;
const blankToUndefined = (v) => (v === '' || v === null ? undefined : v);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 'YYYY-MM-DD' → Date at UTC midnight. Within the last year or the next two. */
const dateOnly = (requiredMsg) =>
  z
    .string({ error: requiredMsg })
    .regex(DATE_RE, requiredMsg)
    .transform((s) => new Date(`${s}T00:00:00.000Z`))
    .refine((d) => !Number.isNaN(d.getTime()), 'Pick a valid date')
    .refine((d) => d.getTime() <= Date.now() + 2 * 365 * DAY_MS, 'Pick a date within the next two years')
    .refine((d) => d.getTime() >= Date.now() - 365 * DAY_MS, 'That date is more than a year ago');

const amount = (label) =>
  z.coerce
    .number({ error: `${label} is required` })
    .int('Use a whole number of rupees')
    .min(500, `${label} must be at least ₹500`)
    .max(MAX_RENT, `${label} looks too high`);
const requiredAmount = (label) => z.preprocess(blankToUndefined, amount(label));
const optionalAmount = (label) => z.preprocess(blankToUndefined, amount(label).optional());

const preferenceList = z
  .array(z.enum(PREFERENCE_IDS, 'Unknown preference'))
  .max(PREFERENCE_IDS.length)
  .default([])
  .transform((arr) => [...new Set(arr)]);

// Photo URLs come from our upload endpoint; the controller checks they're the user's own uploads.
const photoUrl = z.string().trim().max(500).regex(/^https:\/\/\S+$/i, 'That photo address isn’t valid');

const listingCommon = {
  city: z.string({ error: 'City is required' }).trim().min(2, 'City is required').max(60),
  description: optionalText(1000),
  preferences: preferenceList,
};

const haveRoomSchema = z
  .object({
    listingType: z.literal('HAVE_ROOM'),
    ...listingCommon,
    locality: z.string({ error: 'Locality is required' }).trim().min(2, 'Locality is required').max(80),
    address: optionalText(200),
    propertyType: z.enum(PROPERTY_TYPES, 'Pick a property type'),
    furnished: z.enum(FURNISHING, 'Pick a furnishing option'),
    availableRooms: z.preprocess(
      blankToUndefined,
      z.coerce.number().int('Use a whole number').min(1, 'At least 1 room').max(10, 'At most 10 rooms').default(1),
    ),
    rentPerPerson: requiredAmount('Rent per person'),
    totalRent: optionalAmount('Total rent'),
    moveInDate: dateOnly('Pick the date the room is available from'),
    propertyPhotos: z
      .array(photoUrl)
      .max(10, 'Add at most 10 photos')
      .default([])
      .transform((arr) => [...new Set(arr)]),
  })
  .refine((d) => d.totalRent == null || d.totalRent >= d.rentPerPerson, {
    path: ['totalRent'],
    message: 'Total rent can’t be less than rent per person',
  });

const needRoomSchema = z
  .object({
    listingType: z.literal('NEED_ROOM'),
    ...listingCommon,
    preferredLocalities: z
      .array(z.string().trim().min(2, 'Each locality needs at least 2 characters').max(80))
      .max(5, 'List at most 5 localities')
      .default([])
      .transform((arr) => [...new Set(arr)]),
    accommodationType: z.enum(ACCOMMODATION_TYPES, 'Pick what you’re looking for'),
    budgetMin: optionalAmount('Minimum budget'),
    budgetMax: requiredAmount('Maximum budget'),
    moveInDate: dateOnly('Pick your move-in date'),
  })
  .refine((d) => d.budgetMin == null || d.budgetMin <= d.budgetMax, {
    path: ['budgetMin'],
    message: 'Minimum budget must not be more than the maximum',
  });

/** Create / full update of a listing. The listing type decides which fields apply. */
export const listingSchema = z.discriminatedUnion('listingType', [haveRoomSchema, needRoomSchema], {
  error: 'Choose “I have a room” or “I need a room”',
});

export const listingStatusSchema = z.object({
  isActive: z.boolean({ error: 'isActive must be true or false' }),
});

const optionalQueryText = (max) => z.preprocess(blankToUndefined, z.string().trim().max(max).optional());
const optionalQueryNumber = z.preprocess(blankToUndefined, z.coerce.number().min(0).max(100 * MAX_RENT).optional());

export const LISTING_SORTS = ['newest', 'priceLow', 'priceHigh', 'moveIn'];

/** GET /api/listings query string. */
export const listingQuerySchema = z.object({
  type: z.preprocess(blankToUndefined, z.enum(LISTING_TYPES).optional()),
  city: optionalQueryText(60),
  locality: optionalQueryText(80),
  occupation: optionalQueryText(80),
  minBudget: optionalQueryNumber,
  maxBudget: optionalQueryNumber,
  moveInBy: z.preprocess(blankToUndefined, z.string().regex(DATE_RE, 'Use YYYY-MM-DD').optional()),
  prefs: z
    .string()
    .optional()
    .transform((s) => (s ? [...new Set(s.split(',').filter(Boolean))] : []))
    .pipe(z.array(z.enum(PREFERENCE_IDS, 'Unknown preference')).max(PREFERENCE_IDS.length)),
  sort: z.preprocess(blankToUndefined, z.enum(LISTING_SORTS).default('newest')),
  // 'answered' (swipe deck): also hide people you already liked or matched with. Ignored for guests.
  exclude: z.preprocess(blankToUndefined, z.enum(['answered']).optional()),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(1000).default(1)),
  limit: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(24).default(12)),
});

// ───────────────────────── Likes & messages ─────────────────────────

export const likeSchema = z.object({
  userId: objectIdSchema,
});

export const messageSchema = z.object({
  text: z
    .string({ error: 'Message cannot be empty' })
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Keep messages under 2000 characters'),
});
