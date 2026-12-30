import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Starts one in-memory MongoDB replica set (transactions need a replica set).
    globalSetup: ['./test/globalSetup.js'],
    // Points the app at that database before any app code is imported.
    setupFiles: ['./test/setupEnv.js'],
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
