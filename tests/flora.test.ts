import { describe, expect, it } from 'vitest';
import { buildChunkData } from '../src/world/chunkData';
import { climateAt } from '../src/world/climate';
import { biomeAt, CANOPY, DENSITY, speciesAt, type Species } from '../src/world/flora';
import { hash01 } from '../src/world/noise';
import { flightFloor, heightAt } from '../src/world/terrain';

const CONIFERS: Species[] = ['spruce', 'larch', 'pine'];
const BROADLEAF: Species[] = ['oak', 'beech', 'maple', 'birch', 'willow'];
const HOT: Species[] = ['acacia', 'baobab', 'palm', 'jungle', 'kapok', 'umbrella', 'cypress', 'olive'];

const spots = (n: number, span: number, seed: number) =>
  Array.from({ length: n }, (_, k) => [(hash01(k, 1, seed) - 0.5) * span, (hash01(k, 2, seed) - 0.5) * span] as const);
// A stand of trees at one place: the rolls a forest would give them.
const stand = (x: number, z: number, h: number, n = 40) =>
  Array.from({ length: n }, (_, k) => speciesAt(x, z, h, hash01(k, Math.floor(x), 7), hash01(k, Math.floor(z), 8)));
const share = (trees: Species[], of: Species[]) => trees.filter(t => of.includes(t)).length / trees.length;

describe('flora', () => {
  it('keeps the mild broadleaf woods around home', () => {
    expect(biomeAt(0, 375, 14)).toEqual({ warmth: 0.5, wet: 0.55 });
    const trees = spots(60, 3000, 61).flatMap(([x, z]) => stand(x, z, 20));
    expect(share(trees, [...BROADLEAF, 'pine'])).toBe(1);
    expect(share(trees, ['oak', 'beech', 'maple'])).toBeGreaterThan(0.7);
  });

  it('grows conifers in the cold and savanna, palms and jungle in the heat', () => {
    const cold: Species[] = [], hot: Species[] = [];
    for (const [x, z] of spots(8000, 160_000, 62)) {
      const { warmth } = biomeAt(x, z, 30);
      if (warmth < 0.15) cold.push(...stand(x, z, 30, 8));
      if (warmth > 0.8) hot.push(...stand(x, z, 30, 8));
    }
    expect(cold.length).toBeGreaterThan(400);
    expect(hot.length).toBeGreaterThan(400);
    expect(share(cold, [...CONIFERS, 'birch'])).toBe(1);
    expect(share(cold, CONIFERS)).toBeGreaterThan(0.8);
    expect(share(hot, HOT)).toBe(1);
  });

  it('puts acacias in dry heat and rainforest in wet heat', () => {
    const dry: Species[] = [], wet: Species[] = [];
    for (const [x, z] of spots(8000, 160_000, 63)) {
      const biome = biomeAt(x, z, 30);
      if (biome.warmth < 0.8) continue;
      if (biome.wet < 0.45) dry.push(...stand(x, z, 30, 8));
      if (biome.wet > 0.65) wet.push(...stand(x, z, 30, 8));
    }
    expect(dry.length).toBeGreaterThan(200);
    expect(wet.length).toBeGreaterThan(200);
    expect(share(dry, ['acacia', 'baobab'])).toBe(1);
    expect(share(wet, ['jungle', 'kapok', 'palm'])).toBe(1);
  });

  it('climbs a mountainside from broadleaf woods to conifers', () => {
    let slopes = 0;
    const foot: Species[] = [], top: Species[] = [];
    for (const [x, z] of spots(3000, 120_000, 64)) {
      const { warmth, wet } = biomeAt(x, z, 20);
      if (warmth < 0.42 || warmth > 0.56 || wet < 0.3) continue;
      slopes++;
      const low = stand(x, z, 20), high = stand(x, z, 390);
      expect(share(high, CONIFERS)).toBeGreaterThan(share(low, CONIFERS));
      expect(biomeAt(x, z, 390).warmth).toBeLessThan(warmth);
      foot.push(...low);
      top.push(...high);
    }
    expect(share(foot, CONIFERS)).toBeLessThan(0.3);
    expect(share(top, CONIFERS)).toBeGreaterThan(0.8);
    expect(slopes).toBeGreaterThan(100);
  });

  it('lines willows and palms along the water, and sequoias in granite country', () => {
    expect(share(stand(0, 375, 5, 200), ['willow'])).toBeGreaterThan(0.4);
    expect(share(stand(0, 375, 40, 200), ['willow'])).toBe(0);
    const granite = Array.from({ length: 200 }, (_, k) => speciesAt(0, 375, 40, hash01(k, 1, 7), hash01(k, 2, 7), 1));
    expect(share(granite, ['pine', 'sequoia', 'spruce'])).toBe(1);
    expect(share(granite, ['sequoia'])).toBeGreaterThan(0.15);
  });

  it('grows every kind of tree somewhere, each with a look of its own', () => {
    const seen = new Set<Species>();
    for (const [x, z] of spots(6000, 200_000, 65)) for (const h of [4, 30, 250]) for (const t of stand(x, z, h, 6)) seen.add(t);
    for (let k = 0; k < 50; k++) seen.add(speciesAt(0, 375, 40, k / 50, 0.5, 1));
    const all = Object.keys(DENSITY) as Species[];
    expect(all).toHaveLength(17);
    expect([...seen].sort()).toEqual([...all].sort());
    expect(new Set(Object.values(CANOPY)).size).toBe(17);
  });

  it('plants real forests of each climate, with every tree under the flight floor', () => {
    // One chunk each of home woods, the cold north, hot dry and hot wet country.
    const want: Record<string, (w: number, wet: number) => boolean> = {
      home: () => true,
      cold: w => w < 0.25,
      dry: (w, wet) => w > 0.78 && wet < 0.5,
      wet: (w, wet) => w > 0.78 && wet > 0.6,
    };
    const found: Record<string, [number, number]> = { home: [-2, 1] };
    for (const [x, z] of spots(6000, 160_000, 66)) {
      const cx = Math.floor(x / 256), cz = Math.floor(z / 256), h = heightAt(x, z);
      if (h < 12 || h > 120 || Math.abs(climateAt(x, z)) > 0.3) continue;
      const { warmth, wet } = biomeAt(x, z, h);
      for (const kind of ['cold', 'dry', 'wet']) if (!found[kind] && want[kind](warmth, wet) && buildChunkData(cx, cz).treeCount > 25) found[kind] = [cx, cz];
    }
    expect(Object.keys(found).sort()).toEqual(['cold', 'dry', 'home', 'wet']);
    for (const [cx, cz] of Object.values(found)) {
      const chunk = buildChunkData(cx, cz), p = chunk.treePositions;
      expect(chunk.treeCount).toBeGreaterThan(25);
      for (let k = 0; k < p.length; k += 3) {
        // The dragon never comes closer than 4 m to the floor. Crowns may hang over water.
        const x = p[k] + cx * 256, z = p[k + 2] + cz * 256;
        if (heightAt(x, z) >= 3) expect(p[k + 1]).toBeLessThan(flightFloor(x, z) + 6.5);
      }
    }
  });
});
