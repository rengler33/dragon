# Dragon

A dragon-flying game for a three-year-old. Fly over an endless, always-the-same
world of castles, villages, forests, deserts, mountains, volcanoes and floating
islands. You can't crash: the dragon steers itself over anything in its way.

**Play:** https://rengler33.github.io/dragon/

## Install on an iPad

Open the game in Safari, tap Share, then **Add to Home Screen**. The Dragon
icon opens the game full screen with no address bar, and it keeps working
offline. It updates itself the next time it is opened online after a new
release.

To stop a child leaving the game, turn on **Settings → Accessibility → Guided
Access**, open Dragon, and triple-click the top (or Home) button to lock the
iPad to it. Triple-click again and enter the passcode to leave.

The installed game keeps its own saved dragon and position, separate from
Safari's.

## Controls

| | Xbox controller | Keyboard | Touch |
|---|---|---|---|
| Steer | Left stick or d-pad | Arrow keys or WASD | Drag anywhere |
| Fly fast | A or right trigger | Space | |
| Hover | Hold X | Hold H | Press and hold the dragon |
| Choose a dragon | Y | C | Dragon button |
| Jump from dragon selector | X | J | Jump button |
| Pick a place | D-pad or stick, then A | Arrows, then Enter | Tap a place |
| Back to dragons | B | Escape | Back |

Release to fly again. While hovering, steer left or right to look around.
Dragging on the dragon switches back to flying and steering.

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

## Export a terrain map

Run `pnpm map 15` from the project root to save a north-up PNG in
`maps/dragon-15min.png`. The number is minutes of level flight at normal
cruise speed **from spawn to each edge**. At 90 m/s, 15 minutes covers
81 km each way, making the full image 162 km across.

```sh
pnpm map             # defaults to 15 minutes
pnpm map 5           # 27 km each way
pnpm map --km 12.5   # 12.5 km each way
pnpm map --help
```

The exporter uses the minimap's terrain and shading without icons. Images
are capped at 8,100 pixels per side, so larger distances show less detail.
Running the same distance again replaces that PNG. The game doesn't need
to be running.
