import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the build works at any URL, including the
  // GitHub Pages project path (/dragon/).
  base: './',
  server: { port: 5199, strictPort: true },
});
