import { createServer } from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './realtime/socket.js';
import { uploadsConfigured } from './utils/cloudinary.js';

// Starts the real server: database first, then HTTP + Socket.IO on one port.
await connectDB();
const server = createServer(app);
const io = initSocket(server);
server.listen(env.port, () => {
  console.log(`RoomMatch API running on http://localhost:${env.port} (${env.nodeEnv})`);
  if (!uploadsConfigured()) {
    console.warn('⚠ Cloudinary isn’t configured (CLOUDINARY_CLOUD_NAME, _API_KEY, _API_SECRET): photo uploads are off.');
  }
});

// ── Graceful shutdown ──
// Hosts like Render send SIGTERM before stopping or replacing an instance (Ctrl+C sends SIGINT).
// Stop taking new connections, let open requests finish, close sockets and the database, then exit.
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received: shutting down…`);
  // Safety net if something hangs. Render waits 30 s before it force-kills the process.
  setTimeout(() => {
    console.error('Shutdown is taking too long; forcing exit.');
    process.exit(1);
  }, 10_000).unref();

  try {
    await io.close(); // disconnects Socket.IO clients, then closes the HTTP server
    await mongoose.connection.close();
    console.log('Shutdown complete.');
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown:', err);
    process.exit(1);
  }
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
