import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import { emitToUser } from '../realtime/socket.js';
import { ApiError } from '../utils/ApiError.js';
import { countUnread, latestListingIds, matchView } from '../utils/social.js';
import { objectIdSchema } from '../utils/validators.js';

const isDuplicateKey = (err) => err?.code === 11000;

/** Upsert that tolerates the rare race where two requests insert the same key at once. */
async function upsertOnce(Model, filter, insert) {
  const run = () =>
    Model.findOneAndUpdate(filter, { $setOnInsert: insert }, { upsert: true, returnDocument: 'after', includeResultMetadata: true });
  try {
    return await run();
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return run();
  }
}

/** Validates the target user for a like/pass. */
async function loadTarget(req) {
  if (!req.user.profileCompleted) throw new ApiError(403, 'Complete your profile before liking people.');
  const targetId = req.body.userId;
  if (targetId === req.user._id.toString()) throw new ApiError(400, 'You can’t like yourself.');
  const target = await User.findById(targetId);
  if (!target) throw new ApiError(404, 'That person’s account no longer exists.');
  return target;
}

// GET /api/likes/state — everything the UI needs to draw like buttons and badges.
export async function getLikeState(req, res) {
  const me = req.user._id;
  const [mine, matches, conversations, likedMe] = await Promise.all([
    Like.find({ senderId: me, status: 'LIKED' }).select('receiverId').lean(),
    Match.find({ users: me }).select('users').lean(),
    Conversation.find({ participants: me }).select('matchId readAt'),
    Like.find({ receiverId: me, status: 'LIKED' }).select('senderId').lean(),
  ]);

  const convoByMatch = new Map(conversations.map((c) => [c.matchId.toString(), c]));
  const matchList = matches.map((m) => ({
    matchId: m._id.toString(),
    userId: m.users.find((u) => !u.equals(me)).toString(),
    conversationId: convoByMatch.get(m._id.toString())?._id.toString() ?? null,
  }));

  // "Liked you" = they liked me and I haven't answered (liked back or passed).
  const answered = new Set(
    (await Like.find({ senderId: me }).select('receiverId').lean()).map((l) => l.receiverId.toString()),
  );
  const receivedCount = likedMe.filter((l) => !answered.has(l.senderId.toString())).length;
  const unread = await Promise.all(conversations.map((c) => countUnread(c, me)));

  res.json({
    success: true,
    likedUserIds: mine.map((l) => l.receiverId.toString()),
    matches: matchList,
    receivedCount,
    unreadCount: unread.reduce((a, b) => a + b, 0),
  });
}

// POST /api/likes { userId } — like a person. A like in both directions creates a match + conversation.
export async function likeUser(req, res) {
  const me = req.user;
  const target = await loadTarget(req);

  await Like.findOneAndUpdate(
    { senderId: me._id, receiverId: target._id },
    { $set: { status: 'LIKED' } },
    { upsert: true, setDefaultsOnInsert: true },
  );

  const likedBack = await Like.exists({ senderId: target._id, receiverId: me._id, status: 'LIKED' });
  if (!likedBack) {
    emitToUser(target._id, 'like:received', {});
    return res.status(201).json({ success: true, liked: true, match: null });
  }

  const pairKey = Match.pairKeyFor(me._id, target._id);
  const matchResult = await upsertOnce(Match, { pairKey }, { pairKey, users: [me._id, target._id] });
  const match = matchResult.value;
  const isNew = !matchResult.lastErrorObject?.updatedExisting;
  const conversation = (
    await upsertOnce(Conversation, { matchId: match._id }, { matchId: match._id, participants: [me._id, target._id] })
  ).value;

  const listings = await latestListingIds([me._id, target._id]);
  const mine = matchView({ match, conversation, other: target, listingId: listings.get(target._id.toString()) ?? null, meId: me._id });

  if (isNew) {
    const unreadForThem = await countUnread(conversation, target._id);
    emitToUser(target._id, 'match:new', {
      match: matchView({
        match,
        conversation,
        other: me,
        listingId: listings.get(me._id.toString()) ?? null,
        unreadCount: unreadForThem,
        meId: target._id,
      }),
    });
  }
  res.status(201).json({ success: true, liked: true, match: mine });
}

// POST /api/likes/pass { userId } — "not interested": hides them from your "Liked you" list.
export async function passUser(req, res) {
  const target = await loadTarget(req);
  const existingMatch = await Match.exists({ pairKey: Match.pairKeyFor(req.user._id, target._id) });
  if (existingMatch) throw new ApiError(409, 'You’re already matched. Unmatch from your Matches page instead.');

  await Like.findOneAndUpdate(
    { senderId: req.user._id, receiverId: target._id },
    { $set: { status: 'PASSED' } },
    { upsert: true, setDefaultsOnInsert: true },
  );
  res.json({ success: true });
}

// DELETE /api/likes/:userId — take back a like (only before you've matched).
export async function unlikeUser(req, res) {
  const parsed = objectIdSchema.safeParse(req.params.userId);
  if (!parsed.success) throw new ApiError(404, 'Like not found.');
  const otherId = parsed.data;

  if (await Match.exists({ pairKey: Match.pairKeyFor(req.user._id, otherId) })) {
    throw new ApiError(409, 'You’re matched with this person. To undo it, unmatch from your Matches page.');
  }
  await Like.deleteOne({ senderId: req.user._id, receiverId: otherId, status: 'LIKED' });
  res.json({ success: true });
}

// GET /api/likes/received — people who liked you that you haven't answered yet.
export async function getReceivedLikes(req, res) {
  const me = req.user._id;
  const [likedMe, answered] = await Promise.all([
    Like.find({ receiverId: me, status: 'LIKED' }).sort({ updatedAt: -1 }).limit(100).lean(),
    Like.find({ senderId: me }).select('receiverId').lean(),
  ]);
  const answeredIds = new Set(answered.map((l) => l.receiverId.toString()));
  const pending = likedMe.filter((l) => !answeredIds.has(l.senderId.toString()));

  const users = await User.find({ _id: { $in: pending.map((l) => l.senderId) } });
  const byId = new Map(users.map((u) => [u._id.toString(), u]));
  const listings = await latestListingIds(users.map((u) => u._id));

  res.json({
    success: true,
    items: pending
      .filter((l) => byId.has(l.senderId.toString()))
      .map((l) => ({
        user: byId.get(l.senderId.toString()).toPublicJSON(),
        listingId: listings.get(l.senderId.toString()) ?? null,
        likedAt: l.updatedAt,
      })),
  });
}
