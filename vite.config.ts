import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: { popup: resolve(import.meta.dirname, 'popup.html') },
      output: { entryFileNames: 'assets/[name]-[hash].js' },
    },
  },
});
