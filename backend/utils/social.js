import Listing from '../models/Listing.js';
import Message from '../models/Message.js';

/** userId → id of that user's newest active listing (to link a person to a page). */
export async function latestListingIds(userIds) {
  if (!userIds.length) return new Map();
  const listings = await Listing.find({ userId: { $in: userIds }, isActive: true })
    .sort({ createdAt: -1 })
    .select('_id userId')
    .lean();
  const map = new Map();
  for (const l of listings) {
    const key = l.userId.toString();
    if (!map.has(key)) map.set(key, l._id.toString());
  }
  return map;
}

/** Messages from the other person that arrived after `userId` last read the conversation. */
export function countUnread(conversation, userId) {
  const since = conversation.readAt?.get?.(userId.toString()) ?? new Date(0);
  return Message.countDocuments({ conversationId: conversation._id, senderId: { $ne: userId }, createdAt: { $gt: since } });
}

export const messageView = (m) => ({
  id: m._id.toString(),
  conversationId: m.conversationId.toString(),
  senderId: m.senderId.toString(),
  text: m.text,
  createdAt: m.createdAt,
});

/** A match as seen by `meId`. */
export function matchView({ match, conversation, other, listingId = null, unreadCount = 0, meId }) {
  const last = conversation?.lastMessage?.text ? conversation.lastMessage : null;
  return {
    id: match._id.toString(),
    conversationId: conversation?._id.toString() ?? null,
    createdAt: match.createdAt,
    user: other.toPublicJSON(),
    listingId,
    lastMessage: last
      ? { text: last.text, createdAt: last.createdAt, mine: last.senderId?.toString() === meId.toString() }
      : null,
    unreadCount,
    updatedAt: conversation?.updatedAt ?? match.createdAt,
  };
}
