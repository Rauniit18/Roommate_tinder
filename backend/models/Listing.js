import mongoose from 'mongoose';
import { ACCOMMODATION_TYPES, FURNISHING, LISTING_TYPES, PREFERENCE_IDS, PROPERTY_TYPES } from '../utils/constants.js';

/**
 * A roommate post. A user may own several posts, including both types at once
 * (e.g. offering a room in one city while looking for a room in another).
 */
const listingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    listingType: { type: String, enum: LISTING_TYPES, required: true },

    city: { type: String, required: [true, 'City is required'], trim: true, maxlength: 60 },
    locality: { type: String, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 1000 },
    moveInDate: { type: Date, required: [true, 'Move-in / available-from date is required'] },
    preferences: { type: [{ type: String, enum: PREFERENCE_IDS }], default: [] },

    // NEED_ROOM
    budget: {
      min: { type: Number, min: 0 },
      max: { type: Number, min: 0 },
    },
    preferredLocalities: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
    accommodationType: { type: String, enum: ACCOMMODATION_TYPES },

    // HAVE_ROOM
    rent: {
      total: { type: Number, min: 0 },
      perPerson: { type: Number, min: 0 },
    },
    propertyDetails: {
      propertyType: { type: String, enum: PROPERTY_TYPES },
      furnished: { type: String, enum: FURNISHING },
      availableRooms: { type: Number, min: 1, max: 10 },
      address: { type: String, trim: true, maxlength: 200 }, // approximate location only
    },
    propertyPhotos: {
      type: [{ type: String, trim: true, maxlength: 500 }],
      default: [],
      validate: [(arr) => arr.length <= 10, 'At most 10 property photos'],
    },

    isActive: { type: Boolean, default: true },

    // Derived price range (rent per person, or the budget range) so budget
    // filters and price sorting work the same way for both listing types.
    priceMin: { type: Number, min: 0 },
    priceMax: { type: Number, min: 0 },
  },
  { timestamps: true },
);

// Type-specific requirements, then the derived price range.
listingSchema.pre('validate', function validateByType() {
  if (this.listingType === 'HAVE_ROOM') {
    if (this.rent?.perPerson == null) this.invalidate('rent.perPerson', 'Rent per person is required');
    if (!this.propertyDetails?.propertyType) this.invalidate('propertyDetails.propertyType', 'Property type is required');
    this.priceMin = this.rent?.perPerson;
    this.priceMax = this.rent?.perPerson;
  } else if (this.listingType === 'NEED_ROOM') {
    if (this.budget?.max == null) this.invalidate('budget.max', 'Maximum budget is required');
    if (this.budget?.min != null && this.budget?.max != null && this.budget.min > this.budget.max) {
      this.invalidate('budget.min', 'Minimum budget must not exceed maximum');
    }
    this.priceMin = this.budget?.min ?? 0;
    this.priceMax = this.budget?.max;
  }
});

/**
 * What anyone browsing may see. `owner` is the populated User (or req.user).
 * Never includes the owner's email or phone. The address is included only when
 * the caller has checked that the viewer is the owner or matched with them.
 */
listingSchema.methods.toPublicJSON = function toPublicJSON(owner, { showAddress = false } = {}) {
  const isRoom = this.listingType === 'HAVE_ROOM';
  const base = {
    id: this._id.toString(),
    listingType: this.listingType,
    user: owner
      ? {
          id: owner._id.toString(),
          name: owner.name,
          age: owner.age ?? null,
          gender: owner.gender ?? null,
          occupation: owner.occupation ?? '',
          photo: owner.profilePhoto ?? null,
          bio: owner.bio ?? '',
        }
      : null,
    description: this.description ?? '',
    city: this.city,
    locality: this.locality ?? '',
    moveInDate: this.moveInDate,
    preferences: this.preferences,
    isActive: this.isActive,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };

  if (isRoom) {
    return {
      ...base,
      availableFrom: this.moveInDate,
      rentPerPerson: this.rent?.perPerson ?? null,
      totalRent: this.rent?.total ?? null,
      propertyType: this.propertyDetails?.propertyType ?? '',
      furnished: this.propertyDetails?.furnished ?? '',
      availableRooms: this.propertyDetails?.availableRooms ?? 1,
      // Everyone else sees only locality + city, and whether there is more to see after a match.
      ...(showAddress
        ? { address: this.propertyDetails?.address ?? '' }
        : { addressHidden: Boolean(this.propertyDetails?.address) }),
      propertyPhotos: this.propertyPhotos,
    };
  }
  return {
    ...base,
    budgetMin: this.budget?.min ?? null,
    budgetMax: this.budget?.max ?? null,
    preferredLocalities: this.preferredLocalities,
    accommodationType: this.accommodationType ?? '',
  };
};

// Discovery queries filter by type + city and sort by newest.
listingSchema.index({ listingType: 1, isActive: 1, city: 1, createdAt: -1 });
listingSchema.index({ isActive: 1, priceMin: 1 });

export default mongoose.model('Listing', listingSchema);
