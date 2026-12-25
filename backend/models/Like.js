import mongoose from 'mongoose';

const likeSchema = new mongoose.Schema(
  {
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    receiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['LIKED', 'PASSED'], default: 'LIKED' },
  },
  { timestamps: true },
);

// One decision per sender → receiver pair (prevents duplicate likes).
likeSchema.index({ senderId: 1, receiverId: 1 }, { unique: true });
// Fast lookup of "who liked me" for mutual-match detection.
likeSchema.index({ receiverId: 1, status: 1 });

likeSchema.pre('validate', function noSelfLike() {
  if (this.senderId && this.receiverId && this.senderId.equals(this.receiverId)) {
    this.invalidate('receiverId', 'You cannot like yourself');
  }
});

export default mongoose.model('Like', likeSchema);
