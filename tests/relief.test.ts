import { describe, expect, it } from 'vitest';
import { createFlightState, stepFlight } from '../src/game/flight';
import { buildChunkData, CHUNK_VERTS, surface, terrainColor } from '../src/world/chunkData';
import { climateAt } from '../src/world/climate';
import { skirtIslands } from '../src/world/islands';
import { hash01 } from '../src/world/noise';
import { regionAt, wildZone } from '../src/world/regions';
import { canyonProfile, frontier, mountains, riverDistance, riverStrength, RIVER_BED } from '../src/world/relief';
import { flightFloor, groundAt, heightAt, land } from '../src/world/terrain';

const spots = (n: number, span: number, seed: number) =>
  Array.from({ length: n }, (_, k) => [(hash01(k, 1, seed) - 0.5) * span, (hash01(k, 2, seed) - 0.5) * span] as const);

describe('relief', () => {
  it('gives the same land whatever order the world is visited in', () => {
    const points = spots(400, 120_000, 41);
    const first = points.map(([x, z]) => heightAt(x, z));
    // Fill every cache with other places, then come back the other way round.
    for (const [x, z] of spots(30_000, 900_000, 42)) heightAt(x, z);
    const again = [...points].reverse().map(([x, z]) => heightAt(x, z)).reverse();
    expect(again).toEqual(first);
  });

  it('leaves the home valley as it was', () => {
    expect(frontier(0, 375)).toBe(0);
    for (const [x, z] of spots(300, 3600, 43)) {
      if (Math.hypot(x, z) > 2000) continue;
      heightAt(x, z);
      expect(land).toEqual({ cut: 0, peaks: 0, granite: 0, dome: 0, plateau: 0 });
    }
  });

  it('raises long, narrow mountain ranges rather than round hills', () => {
    let ranges = 0, long = 0;
    for (const [x, z] of spots(6000, 80_000, 44)) {
      if (climateAt(x, z) !== 0 || mountains(x, z, 0) < 400) continue;
      // How far the high ground runs along each of eight lines through the point.
      const reach = Array.from({ length: 8 }, (_, k) => {
        const dx = Math.cos(k * Math.PI / 8), dz = Math.sin(k * Math.PI / 8);
        let d = 0;
        for (const side of [-1, 1]) for (let t = 100; t <= 12_000 && mountains(x + side * dx * t, z + side * dz * t, 0) > 120; t += 100) d += 100;
        return d;
      });
      ranges++;
      if (Math.max(...reach) >= 3 * Math.min(...reach)) long++;
    }
    expect(ranges).toBeGreaterThan(20);
    expect(long / ranges).toBeGreaterThan(0.8);
  });

  it('spreads the land over lowlands, plateaus and high peaks', () => {
    let low = 0, shelf = 0, high = 0, n = 0;
    for (const [x, z] of spots(20_000, 80_000, 45)) {
      const h = heightAt(x, z);
      if (h < 0) continue;
      n++;
      if (h < 45) low++;
      else if (h > 110 && h < 260) shelf++;
      else if (h > 400) high++;
    }
    expect(low / n).toBeGreaterThan(0.2);
    expect(shelf / n).toBeGreaterThan(0.12);
    expect(high / n).toBeGreaterThan(0.03);
  });

  it('cuts stepped canyons down to a river', () => {
    expect(canyonProfile(0)).toBe(RIVER_BED);
    let cliffs = 0, benches = 0;
    for (let d = 60; d < 400; d += 2) {
      const slope = (canyonProfile(d + 2) - canyonProfile(d)) / 2;
      expect(slope).toBeGreaterThan(0);
      if (slope > 1.8) cliffs++;
      if (slope < 0.6) benches++;
    }
    expect(cliffs).toBeGreaterThan(20);
    expect(benches).toBeGreaterThan(40);

    let canyons = 0, walled = 0, wet = 0;
    for (const [x, z] of spots(60_000, 60_000, 46)) {
      if (riverStrength(x, z, Math.max(0, climateAt(x, z))) < 0.99 || riverDistance(x, z) > 12) continue;
      const bed = heightAt(x, z), cut = land.cut;
      if (cut < 120 || wildZone(x, z, 400)) continue;
      // A high wall close by, and nearly always water in the bottom (rivers fade out
      // in the mountains, and roads ford them). Most canyons are walled on both sides;
      // the rest run along the edge of high ground.
      if (bed < 0) wet++;
      const ring = (r: number) => Array.from({ length: 8 }, (_, k) => heightAt(x + r * Math.cos(k * Math.PI / 4), z + r * Math.sin(k * Math.PI / 4)));
      const rim = ring(320);
      expect(Math.max(...rim, ...ring(160)) - bed).toBeGreaterThan(90);
      if ([0, 1, 2, 3].some(k => rim[k] > 90 && rim[k + 4] > 90)) walled++;
      canyons++;
    }
    expect(canyons).toBeGreaterThan(10);
    expect(walled / canyons).toBeGreaterThan(0.5);
    expect(wet / canyons).toBeGreaterThan(0.85);
  });

  it('has large areas of bare, pale granite with domes', () => {
    let granite = 0, domes = 0, n = 0;
    for (const [x, z] of spots(20_000, 80_000, 47)) {
      const h = heightAt(x, z), shape = { ...land };
      n++;
      if (shape.granite > 0.5) granite++;
      if (shape.dome < 120 || shape.granite < 0.95 || h < 5 || h > 380 || climateAt(x, z) > 0.05 || regionAt(x, z) !== 'meadow') continue;
      domes++;
      const [r, g, b] = terrainColor(x, z, h, 0.9, shape);
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(0.1); // grey, a little warm
      expect(r).toBeGreaterThan(0.3); // pale
      expect(surface.speckle).toBeGreaterThan(0.9);
      expect(surface.strata).toBeLessThan(0.1);
    }
    expect(granite / n).toBeGreaterThan(0.04);
    expect(granite / n).toBeLessThan(0.2);
    expect(domes).toBeGreaterThan(20);
  });

  it('marks cliffs for rock layers and leaves grass plain', () => {
    terrainColor(100, 400, 14, 1);
    expect(surface).toEqual({ strata: 0, speckle: 0 });
    terrainColor(100, 400, 14, 0.5);
    expect(surface.strata).toBe(1);
    const chunk = buildChunkData(-12, -12);
    expect(chunk.surfaces).toHaveLength(CHUNK_VERTS * CHUNK_VERTS * 2);
    expect(chunk.surfaces.every(v => v >= 0 && v <= 1)).toBe(true);
    expect(buildChunkData(-12, -12).surfaces).toEqual(chunk.surfaces);
  });

  it('lets a boosted dragon dive across the new country almost without touching it', () => {
    let steps = 0, scraped = 0;
    for (let k = 0; k < 40; k++) {
      const [x, z] = spots(40, 60_000, 48)[k];
      const s = createFlightState(x, groundAt(x, z) + 60, z, hash01(k, 3, 48) * 6.283);
      for (let i = 0; i < 60 * 40; i++) {
        stepFlight(s, { steerX: 0, steerY: -1, boost: 1, fastTravel: k % 2 === 0 }, 1 / 60, flightFloor, skirtIslands);
        steps++;
        if (s.scraping) scraped++;
      }
    }
    expect(scraped / steps).toBeLessThan(0.002);
  });
});
