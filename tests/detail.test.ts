import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Pace } from '../src/game/pace';
import { pixelRatio } from '../src/game/resolution';
import { Batch, verticesWorthDrawing } from '../src/world/batch';
import { buildChunkData, buildChunkIndices, CHUNK_SEGMENTS, CHUNK_VERTS, LOD_STEPS } from '../src/world/chunkData';
import { GroundAtlas } from '../src/world/terrainMaterial';

const column = (index: number) => index % CHUNK_VERTS, row = (index: number) => Math.floor(index / CHUNK_VERTS);

describe('ground drawn with fewer triangles', () => {
  it('uses fewer triangles at each level', () => {
    const counts = LOD_STEPS.map(step => buildChunkIndices(step).length / 3);
    expect(counts[0]).toBe(CHUNK_SEGMENTS * CHUNK_SEGMENTS * 2);
    for (let k = 1; k < counts.length; k++) expect(counts[k]).toBeLessThan(counts[k - 1] * 0.55);
  });

  it('covers the whole chunk once, facing up, and keeps every vertex along its edge', () => {
    for (const step of LOD_STEPS) {
      const indices = buildChunkIndices(step);
      const edges = new Map<string, number>();
      let area = 0;
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
        expect(Math.max(a, b, c)).toBeLessThan(CHUNK_VERTS * CHUNK_VERTS);
        // Twice the signed area. Terrain triangles all turn the same way, so none faces down.
        const twice = (column(c) - column(a)) * (row(b) - row(a)) - (column(b) - column(a)) * (row(c) - row(a));
        expect(twice).toBeGreaterThan(0);
        area += twice / 2;
        for (const [p, q] of [[a, b], [b, c], [c, a]]) {
          const key = p < q ? `${p},${q}` : `${q},${p}`;
          edges.set(key, (edges.get(key) ?? 0) + 1);
        }
      }
      expect(area).toBe(CHUNK_SEGMENTS * CHUNK_SEGMENTS);
      // An edge with one triangle is an outside edge. Inside, an unmatched edge would be a crack.
      const outside = [...edges].filter(([, uses]) => uses === 1).map(([key]) => key.split(',').map(Number));
      expect(Math.max(...edges.values())).toBe(2);
      expect(outside.length).toBe(4 * CHUNK_SEGMENTS);
      for (const [p, q] of outside) {
        expect(Math.abs(column(p) - column(q)) + Math.abs(row(p) - row(q))).toBe(1);
        const onEdge = (n: number) => n === 0 || n === CHUNK_SEGMENTS;
        expect((onEdge(column(p)) && onEdge(column(q))) || (onEdge(row(p)) && onEdge(row(q)))).toBe(true);
      }
    }
  });

  it('strays from the full grid by no more than the chunk says', () => {
    // Hills by the home meadow, and steep country.
    for (const [cx, cz] of [[1, -2], [-47, 3], [-46, -59]]) {
      const { positions, lodError } = buildChunkData(cx, cz);
      const height = (i: number, j: number) => positions[(j * CHUNK_VERTS + i) * 3 + 1];
      LOD_STEPS.slice(1).forEach((step, level) => {
        const indices = buildChunkIndices(step);
        let worst = 0;
        for (let t = 0; t < indices.length; t += 3) {
          const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
          const ax = column(a), az = row(a), bx = column(b), bz = row(b), px = column(c), pz = row(c);
          const whole = (bx - ax) * (pz - az) - (px - ax) * (bz - az);
          for (let j = Math.min(az, bz, pz); j <= Math.max(az, bz, pz); j++) {
            for (let i = Math.min(ax, bx, px); i <= Math.max(ax, bx, px); i++) {
              // Weights of the three corners at this grid point. All are in 0..1 inside the triangle.
              const u = ((bx - i) * (pz - j) - (px - i) * (bz - j)) / whole;
              const v = ((px - i) * (az - j) - (ax - i) * (pz - j)) / whole;
              const w = 1 - u - v;
              if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
              const drawn = u * height(ax, az) + v * height(bx, bz) + w * height(px, pz);
              worst = Math.max(worst, Math.abs(drawn - height(i, j)));
            }
          }
        }
        expect(worst).toBeLessThanOrEqual(lodError[level] + 1e-3);
      });
    }
  });

  it('gives chunks that can be loaded together different places in the atlas', () => {
    const slots = new Set<number>();
    for (let cz = -9; cz <= 9; cz++) for (let cx = -9; cx <= 9; cx++) slots.add(GroundAtlas.slot(cx + 4000, cz - 7000));
    expect(slots.size).toBe(19 * 19);
  });
});

describe('trees for far chunks', () => {
  it('are the same trees with fewer triangles', () => {
    let seen = 0;
    for (let cx = -50; cx < -40 && seen < 3; cx++) {
      const chunk = buildChunkData(cx, 3);
      if (chunk.treeCount < 20) continue;
      seen++;
      const all = chunk.treePositions.length / 3, full = chunk.treeVertices;
      expect(all - full).toBeLessThan(full * 0.85);
      expect(all - full).toBeGreaterThan(full * 0.3);
      const span = (from: number, to: number) => {
        const box = new THREE.Box3();
        for (let i = from; i < to; i++) box.expandByPoint(new THREE.Vector3().fromArray(chunk.treePositions, i * 3));
        return box;
      };
      const near = span(0, full), far = span(full, all);
      expect(far.min.distanceTo(near.min)).toBeLessThan(1.5);
      expect(far.max.distanceTo(near.max)).toBeLessThan(1.5);
    }
    expect(seen).toBe(3);
  });
});

describe('scenery sorted by size', () => {
  const box = new THREE.BoxGeometry();
  const batch = () => {
    const b = new Batch(new Set([0xffee00]), true);
    b.add(box, 0x808080, 0, 0, 0, 0.2, 0.2, 0.2);
    b.add(box, 0xffee00, 5, 0, 0, 0.1, 0.1, 0.1);
    b.add(box, 0x808080, 9, 0, 0, 30, 30, 30);
    b.add(box, 0x808080, 0, 0, 9, 3, 3, 3);
    return b.build()!;
  };

  it('puts the largest pieces first and never drops a lit one', () => {
    const geometry = batch(), detail: number[] = geometry.userData.detail;
    const each = box.index!.count, x = (piece: number) => geometry.getAttribute('position').getX(piece * each);
    // The lit window is tiny, but a light shows from any distance, so it leads.
    expect(x(0)).toBeCloseTo(5, 0);
    expect(Math.abs(x(1) - 9)).toBeCloseTo(15, 3);
    expect(Math.abs(x(3))).toBeCloseTo(0.1, 3);
    expect(geometry.getAttribute('lamp').getX(0)).toBeGreaterThan(0);
    expect(geometry.getAttribute('lamp').getX(each)).toBe(0);
    expect(verticesWorthDrawing(detail, 0)).toBe(4 * each);
    expect(verticesWorthDrawing(detail, 1)).toBe(3 * each);
    expect(verticesWorthDrawing(detail, 10)).toBe(2 * each);
    expect(verticesWorthDrawing(detail, 1000)).toBe(each);
    for (const smallest of [0.01, 0.3, 2, 40, 90]) expect(verticesWorthDrawing(detail, smallest) % each).toBe(0);
  });

  it('keeps each lamp with its own piece', () => {
    const geometry = batch(), lamp = geometry.getAttribute('lamp'), color = geometry.getAttribute('color');
    for (let i = 0; i < lamp.count; i++) expect(lamp.getX(i) > 0).toBe(color.getZ(i) < 0.01);
  });
});

describe('frame pacing', () => {
  const drawn = (hz: number, wanted?: number) => {
    const pace = new Pace(wanted);
    let count = 0;
    for (let k = 0; k < hz * 4; k++) if (pace.draw(k * 1000 / hz) && k >= hz * 2) count++;
    return count / 2;
  };

  it('draws every frame on ordinary screens', () => {
    expect(drawn(60)).toBe(60);
    expect(drawn(50)).toBe(50);
    expect(drawn(30)).toBe(30);
  });

  it('halves fast screens, and never drops below sixty', () => {
    expect(drawn(120)).toBe(60);
    expect(drawn(144)).toBe(72);
    expect(drawn(240)).toBe(60);
    expect(drawn(90)).toBe(90);
  });

  it('can be asked for thirty', () => {
    expect(drawn(60, 30)).toBe(30);
    expect(drawn(120, 30)).toBe(30);
  });

  it('is not fooled by a few late frames', () => {
    const pace = new Pace();
    let count = 0, now = 0;
    for (let k = 0; k < 1200; k++) {
      now += (k % 17 === 0 ? 3 : 1) * 1000 / 120;
      if (pace.draw(now) && k >= 600) count++;
    }
    expect(count).toBeGreaterThan(280);
    expect(count).toBeLessThan(310);
  });
});

describe('drawing resolution', () => {
  it('draws a tablet at about one and a half pixels to the CSS pixel', () => {
    expect(pixelRatio(1180, 820, 2)).toBeCloseTo(1.5, 1);
    expect(pixelRatio(1366, 1024, 2)).toBe(1.5);
  });

  it('gives a phone a little more, and never more than the screen has', () => {
    expect(pixelRatio(852, 393, 3)).toBe(1.75);
    expect(pixelRatio(1920, 1080, 1)).toBe(1);
    expect(pixelRatio(852, 393, 1.25)).toBe(1.25);
  });
});
