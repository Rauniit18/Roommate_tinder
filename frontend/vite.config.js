import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Forward API and Socket.IO traffic to the Express backend during development.
    proxy: {
      '/api': 'http://localhost:5000',
      // Socket.IO (real-time chat & match notifications), including the WebSocket upgrade.
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
});
