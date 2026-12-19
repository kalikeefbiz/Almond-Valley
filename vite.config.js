import { defineConfig } from 'vite';

// Production is served from https://kalikeefbiz.github.io/Almond-Valley/
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/Almond-Valley/' : '/',
  build: {
    target: 'es2019',
    chunkSizeWarningLimit: 900,
    // Keep the 3D runtime cacheable across gameplay-only updates.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
        },
      },
    },
  },
}));
