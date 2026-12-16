import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

// Pages supplies the revision automatically, even between numbered releases.
const revision = process.env.GITHUB_SHA?.slice(0, 7);

export default defineConfig({
  // Relative asset paths, so the build works at any URL, including the
  // GitHub Pages project path (/dragon/).
  base: './',
  plugins: [{
    name: 'game-version',
    transformIndexHtml(html, context) {
      const build = context.server ? 'dev' : revision;
      return html.replace('__GAME_VERSION__', 'v' + pkg.version + (build ? ' · ' + build : ''));
    },
  }],
  server: { port: 5199, strictPort: true },
  test: {
    // CI runners are about three times slower than a laptop, and the world
    // and flight soak tests do real work.
    testTimeout: 30_000,
  },
});
