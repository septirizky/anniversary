import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const serverTarget = 'http://localhost:5000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: serverTarget,
        changeOrigin: true,
      },
      '/socket.io': {
        target: serverTarget,
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
