# Dragon

A dragon-flying game for a three-year-old. Fly over an endless, always-the-same
world of castles, villages, forests, deserts, mountains, volcanoes and floating
islands. You can't crash: the dragon steers itself over anything in its way.

**Play:** https://rengler33.github.io/dragon/

## Controls

| | Xbox controller | Keyboard | Touch |
|---|---|---|---|
| Steer | Left stick or d-pad | Arrow keys or WASD | Drag anywhere |
| Fly fast | A or right trigger | Space | |
| Choose a dragon | Y | C | Dragon button |

Press any controller button once after the page loads so the browser notices
the controller.

URL options: `?debug` shows frame rate and position; `?x=…&z=…&y=…` starts
somewhere else in the world.

## Development

```sh
pnpm install
pnpm dev        # http://localhost:5199
pnpm test
pnpm build
```

Every push to `main` is tested, built and deployed to GitHub Pages by
`.github/workflows/pages.yml`.
