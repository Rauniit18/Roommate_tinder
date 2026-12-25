import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { GENDERS, PREFERENCE_IDS } from '../utils/constants.js';

const BCRYPT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Invalid email address'],
    },
    // Never returned by queries unless explicitly selected with .select('+password').
    password: { type: String, required: true, minlength: 8, select: false },

    age: { type: Number, min: 18, max: 99 },
    gender: { type: String, enum: GENDERS },
    profilePhoto: { type: String, trim: true, maxlength: 500 },
    occupation: { type: String, trim: true, maxlength: 80 },
    bio: { type: String, trim: true, maxlength: 500 },
    phone: { type: String, trim: true, maxlength: 20 }, // private — never in public output
    city: { type: String, trim: true, maxlength: 60 },
    locality: { type: String, trim: true, maxlength: 80 },
    preferences: {
      type: [{ type: String, enum: PREFERENCE_IDS }],
      default: [],
      validate: [(arr) => arr.length <= PREFERENCE_IDS.length, 'Too many preferences'],
    },
    profileCompleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

/** A profile counts as complete once the fields needed for matching are filled in. */
userSchema.methods.refreshCompletion = function refreshCompletion() {
  this.profileCompleted = Boolean(this.name && this.age && this.occupation && this.city);
};

/** Everything the owner may see about themselves. */
userSchema.methods.toPrivateJSON = function toPrivateJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    age: this.age ?? null,
    gender: this.gender ?? null,
    profilePhoto: this.profilePhoto ?? null,
    occupation: this.occupation ?? '',
    bio: this.bio ?? '',
    phone: this.phone ?? '',
    city: this.city ?? '',
    locality: this.locality ?? '',
    preferences: this.preferences,
    profileCompleted: this.profileCompleted,
    createdAt: this.createdAt,
  };
};

/** What other users may see — no email, no phone. */
userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    age: this.age ?? null,
    gender: this.gender ?? null,
    profilePhoto: this.profilePhoto ?? null,
    occupation: this.occupation ?? '',
    bio: this.bio ?? '',
    city: this.city ?? '',
    locality: this.locality ?? '',
    preferences: this.preferences,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);
