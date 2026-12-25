import { Server } from 'socket.io';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import Conversation from '../models/Conversation.js';
import User from '../models/User.js';
import { AUTH_COOKIE, verifyToken } from '../utils/authToken.js';

/**
 * Real-time layer. Clients only *receive* events here (new messages, matches,
 * read receipts); everything that changes data goes through the REST API, so
 * validation, auth, CSRF checks and rate limits live in one place.
 * The one exception is the ephemeral "typing" signal.
 */
let io = null;

const roomFor = (userId) => `user:${userId}`;

const readCookie = (header = '', name) => {
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
};

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.clientOrigins, credentials: true },
    // Browsers always send Origin on WebSocket upgrades; reject other sites.
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      callback(null, !origin || env.clientOrigins.includes(origin));
    },
    maxHttpBufferSize: 10_000,
  });

  // Same session cookie as the REST API.
  io.use(async (socket, next) => {
    try {
      const token = readCookie(socket.handshake.headers.cookie, AUTH_COOKIE);
      if (!token) return next(new Error('unauthorized'));
      const { sub } = verifyToken(token);
      const user = await User.findById(sub).select('_id');
      if (!user) return next(new Error('unauthorized'));
      socket.data.userId = user._id.toString();
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    socket.join(roomFor(userId));

    // "typing…" indicator. Only forwarded to the other participant of a conversation you belong to.
    let lastTyping = 0;
    socket.on('typing', async (payload) => {
      const conversationId = payload?.conversationId;
      if (typeof conversationId !== 'string' || !mongoose.isValidObjectId(conversationId)) return;
      const now = Date.now();
      if (now - lastTyping < 1500) return; // throttle
      lastTyping = now;
      const convo = await Conversation.findOne({ _id: conversationId, participants: userId }).select('participants').lean();
      if (!convo) return;
      const other = convo.participants.find((p) => p.toString() !== userId);
      if (other) io.to(roomFor(other.toString())).emit('typing', { conversationId });
    });
  });

  return io;
}

/** Sends an event to every open tab of a user. Safe to call before init (no-op). */
export function emitToUser(userId, event, data) {
  io?.to(roomFor(userId.toString())).emit(event, data);
}
