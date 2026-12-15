import { FLIGHT } from '../src/game/flight';
import { describe, expect, it } from 'vitest';
import { buildChunkData, CHUNK_SEGMENTS, CHUNK_SIZE, CHUNK_VERTS } from '../src/world/chunkData';
import { fbm, hash01, simplex2 } from '../src/world/noise';
import { heightAt } from '../src/world/terrain';

describe('noise', () => {
  it('stays in range and is centred on zero', () => {
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    const n = 200_000;
    for (let i = 0; i < n; i++) {
      const v = simplex2(i * 0.3713 - 9000, i * 0.1931 + 4000, 7);
      min = Math.min(min, v);
      max = Math.max(max, v);
      sum += v;
    }
    expect(min).toBeGreaterThanOrEqual(-1.001);
    expect(max).toBeLessThanOrEqual(1.001);
    expect(max).toBeGreaterThan(0.8);
    expect(min).toBeLessThan(-0.8);
    expect(Math.abs(sum / n)).toBeLessThan(0.02);
  });

  it('is continuous', () => {
    for (let i = 0; i < 20_000; i++) {
      const x = i * 0.0517;
      const y = i * 0.0291;
      expect(Math.abs(simplex2(x + 1e-4, y, 3) - simplex2(x, y, 3))).toBeLessThan(0.01);
    }
  });

  it('gives a different field for a different seed', () => {
    expect(fbm(12.3, 45.6, 4, 1)).not.toBe(fbm(12.3, 45.6, 4, 2));
    expect(hash01(5, 9, 1)).not.toBe(hash01(5, 9, 2));
  });
});

describe('terrain', () => {
  it('is a pure function of position', () => {
    for (const [x, z] of [[0, 0], [1234.5, -987.25], [-5e5, 7e5], [3e7, -2e7]]) {
      expect(heightAt(x, z)).toBe(heightAt(x, z));
      expect(Number.isFinite(heightAt(x, z))).toBe(true);
    }
  });

  it('has a gentle dry meadow at the start', () => {
    for (let x = -200; x <= 200; x += 20) {
      for (let z = 250; z <= 500; z += 20) {
        const h = heightAt(x, z);
        expect(h).toBeGreaterThan(5);
        expect(h).toBeLessThan(25);
      }
    }
  });

  it('has varied terrain away from the start: water, hills and mountains', () => {
    let water = 0;
    let high = 0;
    let n = 0;
    let max = -Infinity;
    for (let x = -40_000; x <= 40_000; x += 400) {
      for (let z = -40_000; z <= 40_000; z += 400) {
        const h = heightAt(x, z);
        if (h < 0) water++;
        if (h > 120) high++;
        max = Math.max(max, h);
        n++;
      }
    }
    expect(water / n).toBeGreaterThan(0.08);
    expect(water / n).toBeLessThan(0.45);
    expect(high / n).toBeGreaterThan(0.02);
    expect(max).toBeGreaterThan(800);
    expect(max).toBeLessThan(FLIGHT.ceiling - 150); // must stay well under the flight ceiling
  });
});

describe('chunks', () => {
  it('builds the same chunk every time', () => {
    const a = buildChunkData(3, -2);
    const b = buildChunkData(3, -2);
    expect(a.positions).toEqual(b.positions);
    expect(a.normals).toEqual(b.normals);
    expect(a.colors).toEqual(b.colors);
    expect(a.treePositions).toEqual(b.treePositions);
  });

  it('matches its neighbours exactly along every seam', () => {
    const edge = (data: ReturnType<typeof buildChunkData>, attr: 'positions' | 'normals', i: number, j: number) => {
      const o = (j * CHUNK_VERTS + i) * 3;
      // Compare height and the full normal; x and z are chunk-local.
      return attr === 'positions' ? [data.positions[o + 1]] : [...data.normals.slice(o, o + 3)];
    };
    for (const [cx, cz] of [[0, 0], [-1, 5], [40_000, -40_000]]) {
      const here = buildChunkData(cx, cz);
      const east = buildChunkData(cx + 1, cz);
      const south = buildChunkData(cx, cz + 1);
      for (let k = 0; k < CHUNK_VERTS; k++) {
        for (const attr of ['positions', 'normals'] as const) {
          expect(edge(here, attr, CHUNK_SEGMENTS, k)).toEqual(edge(east, attr, 0, k));
          expect(edge(here, attr, k, CHUNK_SEGMENTS)).toEqual(edge(south, attr, k, 0));
        }
      }
    }
  });

  it('keeps geometry chunk-local, even very far from the start', () => {
    const far = buildChunkData(2_000_000, -2_000_000);
    for (let i = 0; i < far.positions.length; i += 3) {
      expect(far.positions[i]).toBeGreaterThanOrEqual(0);
      expect(far.positions[i]).toBeLessThanOrEqual(CHUNK_SIZE);
      expect(far.positions[i + 2]).toBeGreaterThanOrEqual(0);
      expect(far.positions[i + 2]).toBeLessThanOrEqual(CHUNK_SIZE);
      expect(Number.isFinite(far.positions[i + 1])).toBe(true);
    }
  });

  it('grows forests in some places and leaves others open', () => {
    let withTrees = 0;
    let without = 0;
    for (let cx = -12; cx < 12; cx++) {
      for (let cz = -12; cz < 12; cz++) {
        if (buildChunkData(cx * 3, cz * 3).treeCount > 20) withTrees++;
        else without++;
      }
    }
    expect(withTrees).toBeGreaterThan(40);
    expect(without).toBeGreaterThan(40);
  });
});
