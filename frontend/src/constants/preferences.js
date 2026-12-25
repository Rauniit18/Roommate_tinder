// Lifestyle preference catalogue. The `id` values are what gets stored in the
// database (Phase 2+); labels are only for display.
export const PREFERENCE_GROUPS = [
  {
    key: 'smoking',
    label: 'Smoking',
    options: [
      { id: 'non-smoker', label: 'Non-smoker' },
      { id: 'smoking-ok', label: 'Comfortable with smoking' },
      { id: 'smoker', label: 'Smoker' },
    ],
  },
  {
    key: 'sleep',
    label: 'Sleeping habits',
    options: [
      { id: 'early-sleeper', label: 'Early sleeper' },
      { id: 'night-owl', label: 'Night owl' },
      { id: 'flexible-schedule', label: 'Flexible schedule' },
    ],
  },
  {
    key: 'cleanliness',
    label: 'Cleanliness',
    options: [
      { id: 'very-clean', label: 'Very clean' },
      { id: 'moderately-clean', label: 'Moderately clean' },
      { id: 'relaxed-clean', label: 'Relaxed' },
    ],
  },
  {
    key: 'pets',
    label: 'Pets',
    options: [
      { id: 'no-pets', label: 'No pets' },
      { id: 'pet-friendly', label: 'Pet friendly' },
      { id: 'has-pets', label: 'Has pets' },
    ],
  },
  {
    key: 'food',
    label: 'Food',
    options: [
      { id: 'vegetarian', label: 'Vegetarian' },
      { id: 'non-vegetarian', label: 'Non-vegetarian' },
      { id: 'vegan', label: 'Vegan' },
      { id: 'food-any', label: 'No preference' },
    ],
  },
  {
    key: 'lifestyle',
    label: 'Lifestyle',
    options: [
      { id: 'introvert', label: 'Introvert' },
      { id: 'extrovert', label: 'Extrovert' },
      { id: 'social', label: 'Social' },
      { id: 'quiet', label: 'Quiet environment' },
      { id: 'party-friendly', label: 'Party friendly' },
    ],
  },
  {
    key: 'other',
    label: 'Other',
    options: [
      { id: 'student', label: 'Student' },
      { id: 'working-professional', label: 'Working professional' },
      { id: 'wfh', label: 'Work from home' },
      { id: 'traveller', label: 'Frequent traveller' },
    ],
  },
];

const LABELS = Object.fromEntries(
  PREFERENCE_GROUPS.flatMap((group) => group.options.map((o) => [o.id, o.label])),
);

export const preferenceLabel = (id) => LABELS[id] ?? id;

export const LISTING_TYPES = {
  HAVE_ROOM: 'HAVE_ROOM',
  NEED_ROOM: 'NEED_ROOM',
};

export const CITIES = ['Bengaluru', 'Mumbai', 'Pune', 'Delhi', 'Hyderabad', 'Chennai'];
