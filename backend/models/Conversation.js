import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    participants: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: [(arr) => arr.length === 2, 'A conversation has exactly two participants'],
      required: true,
    },
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, unique: true },
    lastMessage: {
      text: { type: String, maxlength: 2000 },
      senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      createdAt: Date,
    },
    // userId → when that participant last read the conversation (for unread counts).
    readAt: { type: Map, of: Date, default: {} },
  },
  { timestamps: true },
);

conversationSchema.index({ participants: 1, updatedAt: -1 });

export default mongoose.model('Conversation', conversationSchema);
