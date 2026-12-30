import { createServer } from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './realtime/socket.js';

// Starts the real server: database first, then HTTP + Socket.IO on one port.
await connectDB();
const server = createServer(app);
initSocket(server);
server.listen(env.port, () => {
  console.log(`RoomMatch API running on http://localhost:${env.port} (${env.nodeEnv})`);
});
