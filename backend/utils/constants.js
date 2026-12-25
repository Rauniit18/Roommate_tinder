// Allowed values shared by models and validators.
// Keep PREFERENCE_IDS in sync with frontend/src/constants/preferences.js.

export const PREFERENCE_IDS = [
  // Smoking
  'non-smoker', 'smoking-ok', 'smoker',
  // Sleeping habits
  'early-sleeper', 'night-owl', 'flexible-schedule',
  // Cleanliness
  'very-clean', 'moderately-clean', 'relaxed-clean',
  // Pets
  'no-pets', 'pet-friendly', 'has-pets',
  // Food
  'vegetarian', 'non-vegetarian', 'vegan', 'food-any',
  // Lifestyle
  'introvert', 'extrovert', 'social', 'quiet', 'party-friendly',
  // Other
  'student', 'working-professional', 'wfh', 'traveller',
];

export const LISTING_TYPES = ['HAVE_ROOM', 'NEED_ROOM'];
export const GENDERS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];
export const FURNISHING = ['Furnished', 'Semi-furnished', 'Unfurnished'];
export const PROPERTY_TYPES = ['1 RK', '1 BHK Apartment', '2 BHK Apartment', '3 BHK Apartment', '4+ BHK Apartment', 'Independent House', 'Builder Floor', 'PG / Co-living', 'Studio'];
export const ACCOMMODATION_TYPES = ['Private room', 'Shared room', 'Shared room or private room', 'Flat to share', 'Any'];
