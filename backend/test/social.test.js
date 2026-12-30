import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import { emitToUser } from '../realtime/socket.js';
import { as, clearTestDb, connectTestDb, createUser, disconnectTestDb, makeMatch } from './helpers.js';

// No real Socket.IO server in tests: record the events the API would send instead.
vi.mock('../realtime/socket.js', () => ({ emitToUser: vi.fn(), initSocket: vi.fn() }));

beforeAll(connectTestDb);
afterEach(async () => {
  vi.restoreAllMocks();
  vi.mocked(emitToUser).mockClear();
  await clearTestDb();
});
afterAll(disconnectTestDb);

const eventsNamed = (name) => vi.mocked(emitToUser).mock.calls.filter(([, event]) => event === name);

describe('likes and matches', () => {
  it('a like becomes a match (with a conversation) only when it is mutual', async () => {
    const a = await createUser();
    const b = await createUser();

    const first = await as(a).post('/api/likes').send({ userId: b.id });
    expect(first.status).toBe(201);
    expect(first.body.match).toBeNull();
    expect(await Match.countDocuments()).toBe(0);
    expect(eventsNamed('like:received').map(([to]) => to.toString())).toEqual([b.id]);

    const second = await as(b).post('/api/likes').send({ userId: a.id });
    expect(second.status).toBe(201);
    expect(second.body.match).toMatchObject({ user: { id: a.id } });
    expect(second.body.match.conversationId).toBeTruthy();

    const conversation = await Conversation.findById(second.body.match.conversationId);
    expect(conversation.participants.map(String).sort()).toEqual([a.id, b.id].sort());
    expect(eventsNamed('match:new').map(([to]) => to.toString())).toEqual([a.id]);

    const state = await as(a).get('/api/likes/state');
    expect(state.body.likedUserIds).toEqual([b.id]);
    expect(state.body.matches).toEqual([
      { matchId: second.body.match.id, userId: b.id, conversationId: second.body.match.conversationId },
    ]);
  });

  it('needs a completed profile to like someone', async () => {
    const newbie = await createUser({ profileCompleted: false });
    const b = await createUser();
    expect((await as(newbie).post('/api/likes').send({ userId: b.id })).status).toBe(403);
  });

  it('two people liking each other at the same moment create exactly one match', async () => {
    for (let round = 0; round < 5; round += 1) {
      const a = await createUser();
      const b = await createUser();

      const [ra, rb] = await Promise.all([
        as(a).post('/api/likes').send({ userId: b.id }),
        as(b).post('/api/likes').send({ userId: a.id }),
      ]);
      expect([ra.status, rb.status]).toEqual([201, 201]);

      const matches = await Match.find({ pairKey: Match.pairKeyFor(a._id, b._id) });
      expect(matches).toHaveLength(1);
      expect(await Conversation.countDocuments({ matchId: matches[0]._id })).toBe(1);
      // At least one of the two requests saw the other like; both agree on the same match.
      const returned = [ra.body.match, rb.body.match].filter(Boolean);
      expect(returned.length).toBeGreaterThan(0);
      for (const m of returned) expect(m.id).toBe(matches[0].id);
    }
  });

  it('the database itself refuses a second match for the same pair (the safety net for that race)', async () => {
    // The race above is hard to trigger on purpose, so also check the unique key that makes it safe.
    const a = await createUser();
    const b = await createUser();
    await Match.create({ pairKey: Match.pairKeyFor(a._id, b._id), users: [a._id, b._id] });
    await expect(Match.create({ pairKey: Match.pairKeyFor(b._id, a._id), users: [b._id, a._id] })).rejects.toMatchObject({
      code: 11000,
    });
  });
});

describe('chat', () => {
  it('is only open to the two matched people; anyone else gets 404', async () => {
    const a = await createUser();
    const b = await createUser();
    const outsider = await createUser();
    const { conversationId } = await makeMatch(a, b);

    expect((await as(outsider).get(`/api/conversations/${conversationId}`)).status).toBe(404);
    expect((await as(outsider).get(`/api/conversations/${conversationId}/messages`)).status).toBe(404);
    expect((await as(outsider).post(`/api/conversations/${conversationId}/messages`).send({ text: 'hi' })).status).toBe(404);
    expect((await as(outsider).post(`/api/conversations/${conversationId}/read`)).status).toBe(404);
    expect(await Message.countDocuments()).toBe(0);

    expect((await as(a).get(`/api/conversations/${conversationId}`)).status).toBe(200);
    expect((await as(a).post(`/api/conversations/${conversationId}/messages`).send({ text: 'hi' })).status).toBe(201);
  });

  it('counts unread messages until the chat is read', async () => {
    const a = await createUser();
    const b = await createUser();
    const { conversationId } = await makeMatch(a, b);

    await as(a).post(`/api/conversations/${conversationId}/messages`).send({ text: 'Hi!' });
    await as(a).post(`/api/conversations/${conversationId}/messages`).send({ text: 'Is the room still free?' });

    expect((await as(b).get('/api/likes/state')).body.unreadCount).toBe(2);
    const inbox = await as(b).get('/api/matches');
    expect(inbox.body.items[0]).toMatchObject({ unreadCount: 2, lastMessage: { text: 'Is the room still free?', mine: false } });
    expect((await as(a).get('/api/likes/state')).body.unreadCount).toBe(0); // your own messages aren't unread

    expect((await as(b).post(`/api/conversations/${conversationId}/read`)).status).toBe(200);
    expect((await as(b).get('/api/likes/state')).body.unreadCount).toBe(0);
    expect((await as(b).get('/api/matches')).body.items[0].unreadCount).toBe(0);
  });
});

describe('DELETE /api/matches/:id (unmatch)', () => {
  async function matchedPairWithMessages() {
    const a = await createUser();
    const b = await createUser();
    const match = await makeMatch(a, b);
    await as(a).post(`/api/conversations/${match.conversationId}/messages`).send({ text: 'Hi' });
    await as(b).post(`/api/conversations/${match.conversationId}/messages`).send({ text: 'Hello' });
    vi.mocked(emitToUser).mockClear();
    return { a, b, match };
  }

  it('removes the match, the chat and its messages for both people, then tells both', async () => {
    const { a, b, match } = await matchedPairWithMessages();
    const outsider = await createUser();

    expect((await as(outsider).delete(`/api/matches/${match.id}`)).status).toBe(404);
    expect(await Match.exists({ _id: match.id })).toBeTruthy();

    expect((await as(a).delete(`/api/matches/${match.id}`)).status).toBe(200);
    expect(await Match.countDocuments()).toBe(0);
    expect(await Conversation.countDocuments()).toBe(0);
    expect(await Message.countDocuments()).toBe(0);
    // The person who unmatched now counts as "not interested"; the other person's like is kept.
    expect((await Like.findOne({ senderId: a._id, receiverId: b._id })).status).toBe('PASSED');
    expect((await Like.findOne({ senderId: b._id, receiverId: a._id })).status).toBe('LIKED');

    const payload = { matchId: match.id, conversationId: match.conversationId };
    expect(eventsNamed('match:removed').map(([to, , data]) => [to.toString(), data])).toEqual([
      [b.id, payload],
      [a.id, payload],
    ]);
    expect((await as(b).get('/api/matches')).body.items).toEqual([]);
  });

  it('is all-or-nothing: when a step fails, nothing is deleted and nobody is notified', async () => {
    const { a, match } = await matchedPairWithMessages();
    vi.spyOn(console, 'error').mockImplementation(() => {}); // the error handler logs the 500
    vi.spyOn(Like, 'updateOne').mockRejectedValueOnce(new Error('simulated failure in the last step'));

    expect((await as(a).delete(`/api/matches/${match.id}`)).status).toBe(500);
    expect(await Match.exists({ _id: match.id })).toBeTruthy();
    expect(await Conversation.exists({ _id: match.conversationId })).toBeTruthy();
    expect(await Message.countDocuments({ conversationId: match.conversationId })).toBe(2);
    expect(eventsNamed('match:removed')).toEqual([]);
  });
});
