import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { emitToUser } from '../realtime/socket.js';
import { ApiError } from '../utils/ApiError.js';
import { countUnread, latestListingIds, matchView, messageView } from '../utils/social.js';
import { objectIdSchema } from '../utils/validators.js';

const PAGE_SIZE = 30;

const parseId = (value, what) => {
  const parsed = objectIdSchema.safeParse(value);
  if (!parsed.success) throw new ApiError(404, `${what} not found.`);
  return parsed.data;
};

/** A conversation the logged-in user takes part in, or 404. */
async function loadConversation(req) {
  const id = parseId(req.params.id, 'Conversation');
  const conversation = await Conversation.findOne({ _id: id, participants: req.user._id });
  if (!conversation) throw new ApiError(404, 'Conversation not found.');
  return conversation;
}

const otherParticipant = (conversation, meId) => conversation.participants.find((p) => !p.equals(meId));

// GET /api/matches — newest activity first.
export async function getMatches(req, res) {
  const me = req.user._id;
  const matches = await Match.find({ users: me }).lean();
  if (!matches.length) return res.json({ success: true, items: [] });

  const otherIds = matches.map((m) => m.users.find((u) => !u.equals(me)));
  const [users, conversations, listings] = await Promise.all([
    User.find({ _id: { $in: otherIds } }),
    Conversation.find({ matchId: { $in: matches.map((m) => m._id) } }),
    latestListingIds(otherIds),
  ]);
  const userById = new Map(users.map((u) => [u._id.toString(), u]));
  const convoByMatch = new Map(conversations.map((c) => [c.matchId.toString(), c]));

  const items = await Promise.all(
    matches.map(async (match) => {
      const otherId = match.users.find((u) => !u.equals(me)).toString();
      const other = userById.get(otherId);
      if (!other) return null;
      const conversation = convoByMatch.get(match._id.toString());
      return matchView({
        match,
        conversation,
        other,
        listingId: listings.get(otherId) ?? null,
        unreadCount: conversation ? await countUnread(conversation, me) : 0,
        meId: me,
      });
    }),
  );

  res.json({
    success: true,
    items: items.filter(Boolean).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)),
  });
}

// DELETE /api/matches/:id — unmatch: removes the match and the chat for both people.
// All database changes happen in one transaction: either everything is removed or nothing is.
export async function unmatch(req, res) {
  const id = parseId(req.params.id, 'Match');
  const me = req.user._id;
  let matchId = null;
  let other = null;
  let conversationId = null;

  await mongoose.connection.transaction(async (session) => {
    const match = await Match.findOne({ _id: id, users: me }).session(session);
    if (!match) throw new ApiError(404, 'Match not found.');

    matchId = match._id.toString();
    other = match.users.find((u) => !u.equals(me));
    const conversation = await Conversation.findOne({ matchId: match._id }).select('_id').session(session);
    conversationId = conversation?._id.toString() ?? null;
    if (conversation) {
      await Message.deleteMany({ conversationId: conversation._id }, { session });
      await Conversation.deleteOne({ _id: conversation._id }, { session });
    }
    await Match.deleteOne({ _id: match._id }, { session });
    // Recorded as "not interested": they won't reappear in your "Liked you" list, and you
    // only match again if you like them again yourself.
    await Like.updateOne({ senderId: me, receiverId: other }, { $set: { status: 'PASSED' } }, { session });
  });

  // Only after the transaction has committed.
  const payload = { matchId, conversationId };
  emitToUser(other, 'match:removed', payload);
  emitToUser(me, 'match:removed', payload);
  res.json({ success: true });
}

// GET /api/conversations/:id — header info for the chat screen.
export async function getConversation(req, res) {
  const conversation = await loadConversation(req);
  const [match, other] = await Promise.all([
    Match.findById(conversation.matchId),
    User.findById(otherParticipant(conversation, req.user._id)),
  ]);
  if (!match || !other) throw new ApiError(404, 'Conversation not found.');
  const listings = await latestListingIds([other._id]);

  res.json({
    success: true,
    conversation: matchView({
      match,
      conversation,
      other,
      listingId: listings.get(other._id.toString()) ?? null,
      meId: req.user._id,
    }),
    // When the other person last read the chat (for "Seen").
    otherReadAt: conversation.readAt?.get(other._id.toString()) ?? null,
  });
}

// GET /api/conversations/:id/messages?before=<messageId> — 30 at a time, oldest first.
export async function getMessages(req, res) {
  const conversation = await loadConversation(req);
  const filter = { conversationId: conversation._id };
  if (req.query.before !== undefined) filter._id = { $lt: parseId(req.query.before, 'Message') };

  const page = await Message.find(filter).sort({ _id: -1 }).limit(PAGE_SIZE + 1).lean();
  const hasMore = page.length > PAGE_SIZE;
  res.json({ success: true, items: page.slice(0, PAGE_SIZE).reverse().map(messageView), hasMore });
}

// POST /api/conversations/:id/messages { text }
export async function sendMessage(req, res) {
  const conversation = await loadConversation(req);
  const me = req.user._id;

  const message = await Message.create({ conversationId: conversation._id, senderId: me, text: req.body.text });
  conversation.lastMessage = { text: message.text.slice(0, 2000), senderId: me, createdAt: message.createdAt };
  conversation.readAt.set(me.toString(), message.createdAt); // sending means you've seen the chat
  await conversation.save();

  const view = messageView(message);
  emitToUser(otherParticipant(conversation, me), 'message:new', { message: view });
  emitToUser(me, 'message:new', { message: view }); // your other tabs
  res.status(201).json({ success: true, message: view });
}

// POST /api/conversations/:id/read — mark everything as read.
export async function markRead(req, res) {
  const conversation = await loadConversation(req);
  const now = new Date();
  conversation.readAt.set(req.user._id.toString(), now);
  await conversation.save({ timestamps: false }); // reading shouldn't reorder the inbox

  const payload = { conversationId: conversation._id.toString(), userId: req.user._id.toString(), readAt: now };
  emitToUser(req.user._id, 'conversation:read', payload);
  emitToUser(otherParticipant(conversation, req.user._id), 'conversation:read', payload);
  res.json({ success: true });
}
