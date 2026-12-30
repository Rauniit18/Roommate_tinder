// Client-side validation rules. The backend enforces the same rules;
// these exist for fast, friendly feedback, not for security.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateSignup({ name, email, password, confirmPassword }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Please enter your full name.';
  else if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters.';

  if (!email.trim()) errors.email = 'Please enter your email.';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address.';

  if (!password) errors.password = 'Please create a password.';
  else if (password.length < 8) errors.password = 'Use at least 8 characters.';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Include at least one letter and one number.';

  if (!confirmPassword) errors.confirmPassword = 'Please confirm your password.';
  else if (confirmPassword !== password) errors.confirmPassword = 'Passwords don’t match.';
  return errors;
}

export function validateLogin({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Please enter your email.';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Please enter your password.';
  return errors;
}

export function validateProfile(p) {
  const errors = {};
  if (!p.name.trim() || p.name.trim().length < 2) errors.name = 'Please enter your full name.';

  const age = Number(p.age);
  if (p.age === '' || p.age == null) errors.age = 'Please enter your age.';
  else if (!Number.isInteger(age)) errors.age = 'Age must be a whole number.';
  else if (age < 18) errors.age = 'You must be 18 or older to use RoomMatch.';
  else if (age > 99) errors.age = 'Please enter a valid age.';

  if (!p.occupation.trim() || p.occupation.trim().length < 2) errors.occupation = 'Tell people what you do.';
  if (!p.city.trim() || p.city.trim().length < 2) errors.city = 'Please enter your city.';
  if (p.phone.trim() && !/^\+?[0-9][0-9\s-]{8,18}$/.test(p.phone.trim())) errors.phone = 'Enter a valid phone number.';
  if (p.bio.length > 500) errors.bio = 'Keep your bio under 500 characters.';
  return errors;
}

// ───────────────────────── Photos ─────────────────────────

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PHOTO_MB = 5;

/** A picked photo file → an error message, or null if it can be uploaded. */
export function photoFileError(file) {
  if (!PHOTO_TYPES.includes(file.type)) return `“${file.name}” isn’t a JPG, PNG or WebP photo.`;
  if (file.size > MAX_PHOTO_MB * 1024 * 1024) return `“${file.name}” is bigger than ${MAX_PHOTO_MB} MB.`;
  return null;
}

// ───────────────────────── Listings ─────────────────────────

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_AMOUNT = 1_000_000;

/** "Baner, Aundh" or one per line → ['Baner', 'Aundh'] */
export const splitList = (text) =>
  [...new Set(text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean))];

function amountError(value, label, required) {
  if (String(value).trim() === '') return required ? `Enter the ${label.toLowerCase()}.` : null;
  const n = Number(value);
  if (!Number.isInteger(n)) return 'Use a whole number of rupees.';
  if (n < 500) return `${label} must be at least ₹500.`;
  if (n > MAX_AMOUNT) return `${label} looks too high.`;
  return null;
}

export function validateListing(v) {
  const errors = {};
  const isRoom = v.listingType === 'HAVE_ROOM';
  const add = (key, msg) => msg && !errors[key] && (errors[key] = msg);

  if (!v.listingType) errors.listingType = 'Choose whether you have a room or need one.';
  if (v.city.trim().length < 2) errors.city = 'Please enter the city.';

  if (!DATE_RE.test(v.moveInDate)) {
    errors.moveInDate = isRoom ? 'Pick the date the room is available from.' : 'Pick your move-in date.';
  } else {
    const t = new Date(`${v.moveInDate}T00:00:00Z`).getTime();
    if (t > Date.now() + 2 * 365 * DAY_MS) errors.moveInDate = 'Pick a date within the next two years.';
    else if (t < Date.now() - 365 * DAY_MS) errors.moveInDate = 'That date is more than a year ago.';
  }
  if (v.description.length > 1000) errors.description = 'Keep the description under 1000 characters.';

  if (isRoom) {
    if (v.locality.trim().length < 2) errors.locality = 'Please enter the locality.';
    if (!v.propertyType) errors.propertyType = 'Pick a property type.';
    if (!v.furnished) errors.furnished = 'Pick a furnishing option.';
    const rooms = Number(v.availableRooms);
    if (!Number.isInteger(rooms) || rooms < 1 || rooms > 10) errors.availableRooms = 'Enter a number from 1 to 10.';
    add('rentPerPerson', amountError(v.rentPerPerson, 'Rent per person', true));
    add('totalRent', amountError(v.totalRent, 'Total rent', false));
    if (!errors.rentPerPerson && !errors.totalRent && v.totalRent !== '' && Number(v.totalRent) < Number(v.rentPerPerson)) {
      errors.totalRent = 'Total rent can’t be less than rent per person.';
    }
    if (v.photos.length > 10) errors.propertyPhotos = 'Add at most 10 photos.';
  } else {
    if (!v.accommodationType) errors.accommodationType = 'Pick what you’re looking for.';
    add('budgetMax', amountError(v.budgetMax, 'Maximum budget', true));
    add('budgetMin', amountError(v.budgetMin, 'Minimum budget', false));
    if (!errors.budgetMin && !errors.budgetMax && v.budgetMin !== '' && Number(v.budgetMin) > Number(v.budgetMax)) {
      errors.budgetMin = 'Minimum can’t be more than the maximum.';
    }
    const places = splitList(v.preferredLocalities);
    if (places.length > 5) errors.preferredLocalities = 'List at most 5 localities.';
    else if (places.some((p) => p.length < 2 || p.length > 80)) errors.preferredLocalities = 'Each locality needs 2–80 characters.';
  }
  return errors;
}
