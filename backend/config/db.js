import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  try {
    const conn = await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
    // Log only the host, never the credentials in the URI.
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (err) {
    console.error(`\n✖ Could not connect to MongoDB: ${err.message}`);
    console.error('  Check MONGODB_URI in backend/.env and that your IP is allowed in Atlas → Network Access.\n');
    process.exit(1);
  }

  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
}
