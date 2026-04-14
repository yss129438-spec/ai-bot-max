import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: resolve(__dirname, 'src/main.jsx'),
      name: 'AICXWidget',
      formats: ['iife'],
      fileName: () => 'widget.bundle.js',
    },
    outDir: 'dist',
    rollupOptions: {
      external: [],
      output: {
        globals: {},
      },
    },
    minify: 'terser',
    sourcemap: false,
  },
  server: {
    port: 5173,
    open: false,
  },
});
