import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
  return {
    base: process.env.VITE_BASE_PATH || './',
    // Keep root as project root so that user/, templates/, ui/ are all accessible relative to root
    root: '.',
    publicDir: 'public',
    server: {
      port: 5173,
      open: '/ui/index.html',
      fs: {
        allow: ['.']
      }
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: './ui/index.html'
        }
      }
    }
  };
});
