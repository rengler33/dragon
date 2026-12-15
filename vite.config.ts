import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths, so the build works at any URL, including the
  // GitHub Pages project path (/dragon/).
  base: './',
  server: { port: 5199, strictPort: true },
  test: {
    // CI runners are about three times slower than a laptop, and the world
    // and flight soak tests do real work.
    testTimeout: 30_000,
  },
});
