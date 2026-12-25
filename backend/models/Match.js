import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    users: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: [(arr) => arr.length === 2, 'A match has exactly two users'],
      required: true,
    },
    // Sorted "idA:idB" — a unique key that makes duplicate matches impossible
    // regardless of who liked first.
    pairKey: { type: String, required: true, unique: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

matchSchema.index({ users: 1 });

matchSchema.statics.pairKeyFor = (a, b) => [a.toString(), b.toString()].sort().join(':');

export default mongoose.model('Match', matchSchema);
