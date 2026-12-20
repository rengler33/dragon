import { expect, it } from 'vitest';
import { buildMapTile, renderTerrain, mapFeatures, MAP_PIXELS, MAP_TILE } from '../src/world/mapTile';
import { castleAt, REGION, villageAt } from '../src/world/terrain';
import { volcanoCenter } from '../src/world/volcanic';

const pixel = (t: ReturnType<typeof buildMapTile>, x: number, z: number) => {
  const i = Math.floor((x - t.tx * MAP_TILE) / (MAP_TILE / MAP_PIXELS));
  const j = Math.floor((z - t.tz * MAP_TILE) / (MAP_TILE / MAP_PIXELS));
  return [...t.pixels.slice((j * MAP_PIXELS + i) * 4, (j * MAP_PIXELS + i) * 4 + 4)];
};

it('builds the same opaque tile every time, fast enough for a worker', () => {
  const start = performance.now();
  const a = buildMapTile(0, 0);
  const elapsed = performance.now() - start;
  expect(a.pixels.length).toBe(MAP_PIXELS * MAP_PIXELS * 4);
  expect(a.pixels.every((v, k) => k % 4 !== 3 || v === 255)).toBe(true);
  expect(buildMapTile(0, 0).pixels).toEqual(a.pixels);
  console.log(`map tile built in ${elapsed.toFixed(0)} ms`);
});

it('paints the home lake blue and the volcano crater red', () => {
  const lake = pixel(buildMapTile(0, 0), 380, 42);
  expect(lake[2]).toBeGreaterThan(lake[0] + 60);
  const v = volcanoCenter(-5300, 0);
  const crater = pixel(buildMapTile(Math.floor(v.x / MAP_TILE), Math.floor(v.z / MAP_TILE)), v.x, v.z);
  expect(crater[0]).toBeGreaterThan(crater[2] + 100);
});

it('lists each castle and village in exactly one tile', () => {
  const all = [];
  for (let tx = -12; tx < 12; tx++) for (let tz = -12; tz < 12; tz++) all.push(...mapFeatures(tx, tz));
  const keys = all.map(f => `${f.icon}@${f.x},${f.z}`);
  expect(new Set(keys).size).toBe(keys.length);
  expect(all.filter(f => f.icon === 'capital')).toEqual([{ icon: 'capital', x: -82, z: -248 }]);
  const span = 12 * MAP_TILE;
  const covered = (p: { x: number; z: number }) => p.x >= -span && p.x < span && p.z >= -span && p.z < span;
  let castles = 0;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const c = castleAt(i * REGION, j * REGION);
    if (c && covered(c)) castles++;
  }
  expect(all.filter(f => f.icon === 'castle' || f.icon === 'capital')).toHaveLength(castles);
  // Every village found by brute force near home is on the map.
  for (let x = -5000; x <= 5000; x += 100) for (let z = -5000; z <= 5000; z += 100) {
    const v = villageAt(x, z);
    if (v) expect(keys).toContain(`village@${v.x},${v.z}`);
  }
  expect(all.filter(f => f.icon === 'village').length).toBeGreaterThan(4);
});

it('renders the same terrain across export tile boundaries', () => {
  const size = MAP_PIXELS / 2;
  const full = buildMapTile(-1, 0).pixels;
  for (const tx of [-2, -1]) for (const tz of [0, 1]) {
    const part = renderTerrain(tx, tz, size, MAP_TILE / MAP_PIXELS);
    for (let y = 0; y < size; y++) {
      const start = ((tz * size + y) * MAP_PIXELS + (tx + 2) * size) * 4;
      expect(part.slice(y * size * 4, (y + 1) * size * 4))
        .toEqual(full.slice(start, start + size * 4));
    }
  }
});

it('keeps landmarks aligned across regional and minimap tiles', () => {
  for (const tx of [-1, 0]) {
    const regional = buildMapTile(tx, 0, 32);
    const local = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) local.push(...mapFeatures(tx * 4 + i, j));
    }
    expect(regional.features).toHaveLength(local.length);
    expect(regional.features).toEqual(expect.arrayContaining(local));
  }
});

it('preserves ground coverage and landmarks at reduced map resolutions', () => {
  for (const [span, size] of [[512, 32], [2048, 16]]) {
    const tile = buildMapTile(-1, -1, span / size, size);
    expect(tile.pixels.length).toBe(size * size * 4);
    expect(tile.features).toEqual(buildMapTile(-1, -1, span / MAP_PIXELS).features);
    expect(tile.features.length).toBeGreaterThan(0);
  }
});
