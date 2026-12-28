import { defineConfig } from 'vitest/config';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import pkg from './package.json' with { type: 'json' };

// Pages supplies the revision automatically, even between numbered releases.
const revision = process.env.GITHUB_SHA?.slice(0, 7);

export default defineConfig({
  // Relative asset paths, so the build works at any URL, including the
  // GitHub Pages project path (/dragon/).
  base: './',
  plugins: [{
    // Fills public/sw.js with every built file and a hash of their contents,
    // so the installed game works offline and updates when a build changes.
    name: 'offline-worker',
    apply: 'build',
    writeBundle(options) {
      const dir = options.dir!;
      const walk = (d: string): string[] =>
        readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
      const files = walk(dir).map(f => relative(dir, f).split(sep).join('/')).filter(f => f !== 'sw.js').sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(dir, f)));
      const worker = join(dir, 'sw.js');
      writeFileSync(worker, readFileSync(worker, 'utf8')
        .replace('__BUILD_HASH__', hash.digest('hex').slice(0, 12))
        .replace('__BUILD_FILES__', JSON.stringify(['./', ...files])));
    },
  }, {
    name: 'game-version',
    transformIndexHtml(html, context) {
      const build = context.server ? 'dev' : revision;
      return html.replace('__GAME_VERSION__', 'v' + pkg.version + (build ? ' · ' + build : ''));
    },
  }],
  server: { port: Number(process.env.PORT ?? 20700), strictPort: true },
  preview: { port: 20702, strictPort: true },
  test: {
    // CI runners are about three times slower than a laptop, and the world
    // and flight soak tests do real work.
    testTimeout: 30_000,
  },
});
