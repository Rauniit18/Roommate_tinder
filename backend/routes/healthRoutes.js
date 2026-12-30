import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

// Used by Render's health check: 200 when the app can serve requests, 503 when MongoDB is
// not connected (Render then stops sending traffic to this instance until it recovers).
router.get('/', (req, res) => {
  const database = mongoose.STATES[mongoose.connection.readyState] ?? 'unknown'; // connected, connecting, disconnected…
  const ok = database === 'connected';
  res.status(ok ? 200 : 503).json({
    success: ok,
    status: ok ? 'ok' : 'unavailable',
    database,
    uptime: Math.round(process.uptime()),
  });
});

export default router;
