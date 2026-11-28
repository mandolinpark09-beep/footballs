import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages project site: https://mandolinpark09-beep.github.io/tactiq/
// The base can be overridden (e.g. VITE_BASE=/ for a root-hosted deploy).
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE ?? '/tactiq/',
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1500,
  },
});
