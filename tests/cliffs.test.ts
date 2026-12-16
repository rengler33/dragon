import { describe, expect, it } from 'vitest';
import { createFlightState, stepFlight } from '../src/game/flight';
import { islandsAt, skirtIslands } from '../src/world/islands';
import { landmarkAt } from '../src/world/landmarks';
import { regionAt } from '../src/world/regions';
import { landmarkGeometry } from '../src/world/scenery';
import { flightFloor, heightAt } from '../src/world/terrain';
import { cascadeCourse, waterfallGeometry } from '../src/world/waterfalls';

type Site = NonNullable<ReturnType<typeof landmarkAt>>;
// Every landmark of one kind in a block of country well away from home.
function sites(kind: string, limit: number) {
  const found: { site: Site; cx: number; cz: number }[] = [];
  for (let cx = -160; cx < 160 && found.length < limit; cx++) for (let cz = -160; cz < 160 && found.length < limit; cz++) {
    const site = landmarkAt(cx * 256, cz * 256);
    if (site?.kind === kind) found.push({ site, cx, cz });
  }
  return found;
}

describe('cliff dwellings', () => {
  const dwellings = sites('dwelling', 40);

  it('cling to tall, steep faces and nowhere else', () => {
    expect(dwellings).toHaveLength(40);
    for (const { site } of dwellings) {
      let low = Infinity, high = -Infinity;
      for (let k = 0; k < 12; k++) {
        const h = heightAt(site.x + 60 * Math.cos(k * Math.PI / 6), site.z + 60 * Math.sin(k * Math.PI / 6));
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
      expect(high - low).toBeGreaterThan(55);
      expect(['volcano', 'glass']).not.toContain(regionAt(site.x, site.z));
    }
  });

  it('are built the same way twice, on the rock and under the flight clearance', () => {
    dwellings.slice(0, 16).forEach(({ site, cx, cz }, i) => {
      const geometry = landmarkGeometry(cx, cz)!;
      const p = geometry.getAttribute('position');
      expect(p.count).toBeGreaterThan(2000); // a village, not a hut
      if (i < 3) {
        const again = landmarkGeometry(cx, cz)!;
        expect(again.getAttribute('position').array).toEqual(p.array);
        again.dispose();
      }
      // Triangle corners often share a footprint. Query its flight floor once
      // and check the worst margins across every vertex in this village.
      const floors = new Map<number, Map<number, number>>();
      let low = Infinity, high = -Infinity, radius = 0, clearance = Infinity;
      for (let n = 0; n < p.count; n++) {
        const x = p.getX(n) + cx * 256, y = p.getY(n), z = p.getZ(n) + cz * 256;
        let row = floors.get(x);
        if (!row) floors.set(x, row = new Map());
        let floor = row.get(z);
        if (floor === undefined) {
          floor = flightFloor(x, z);
          row.set(z, floor);
        }
        radius = Math.max(radius, Math.hypot(x - site.x, z - site.z));
        clearance = Math.min(clearance, floor + 4 - y);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
      expect(radius).toBeLessThan(100);
      expect(clearance).toBeGreaterThan(0);
      expect(low).toBeGreaterThan(0); // nothing stands in the river
      // Houses step up the face rather than sitting in one row.
      expect(high - low).toBeGreaterThan(30);
      geometry.dispose();
    });
  });

  it('use adobe in the desert and whitewash in the hills', () => {
    const colours = (where: (zone: string) => boolean) => {
      const { cx, cz } = dwellings.find(d => where(regionAt(d.site.x, d.site.z)))!;
      const c = landmarkGeometry(cx, cz)!.getAttribute('color');
      let white = 0;
      for (let n = 0; n < c.count; n++) if (Math.min(c.getX(n), c.getY(n), c.getZ(n)) > 0.6) white++;
      return white / c.count;
    };
    expect(colours(zone => zone === 'desert')).toBe(0);
    expect(colours(zone => zone === 'meadow')).toBeGreaterThan(0.05);
  });

  it('can be flown at from any side without scraping the rock', () => {
    let steps = 0, scraped = 0;
    dwellings.slice(0, 12).forEach(({ site }, i) => {
      for (let k = 0; k < 4; k++) {
        // The dragon flies toward (-sin yaw, -cos yaw), so start that far back.
        const yaw = k * Math.PI / 2 + i, s = createFlightState(site.x + 420 * Math.sin(yaw), site.y + 70, site.z + 420 * Math.cos(yaw), yaw);
        let nearest = Infinity;
        for (let n = 0; n < 60 * 20; n++) {
          stepFlight(s, { steerX: 0, steerY: -0.6, boost: 0, fastTravel: false }, 1 / 60, flightFloor, skirtIslands);
          steps++;
          if (s.scraping) scraped++;
          expect(s.y).toBeGreaterThanOrEqual(flightFloor(s.x, s.z) + 3.9);
          nearest = Math.min(nearest, Math.hypot(s.x - site.x, s.z - site.z));
        }
        expect(nearest).toBeLessThan(100); // it really did cross the village
      }
    });
    expect(scraped / steps).toBeLessThan(0.01);
  });
});

describe('waterfalls', () => {
  const falls = sites('waterfall', 40);

  it('run downhill from the lip of a cliff to level ground or water', () => {
    expect(falls).toHaveLength(40);
    let tall = 0;
    for (const { site } of falls) {
      const course = cascadeCourse(site.x, site.z);
      for (let k = 1; k < course.length; k++) expect(course[k].y).toBeLessThanOrEqual(course[k - 1].y + 1.5);
      const drop = course[0].y - course[course.length - 1].y;
      if (drop > 30) tall++;
      // The water comes down a face beside the landmark.
      expect(Math.min(...course.map(p => Math.hypot(p.x - site.x, p.z - site.z)))).toBeLessThan(120);
    }
    expect(tall / falls.length).toBeGreaterThan(0.85);
  });

  it('lay a ribbon of moving water on the ground, the same every time', () => {
    let built = 0;
    // Leave out chunks that also hold a floating rock, which pours its own stream.
    const plain = falls.filter(({ cx, cz }) => !islandsAt(cx * 256, cz * 256).some(r => Math.floor(r.x / 256) === cx && Math.floor(r.z / 256) === cz));
    plain.slice(0, 16).forEach(({ cx, cz }, i) => {
      const geometry = waterfallGeometry(cx, cz);
      if (!geometry) return;
      built++;
      const p = geometry.getAttribute('position'), uv = geometry.getAttribute('uv'), look = geometry.getAttribute('look');
      expect(uv.count).toBe(p.count);
      expect(look.count).toBe(p.count);
      let length = 0;
      for (let n = 0; n < p.count; n++) {
        const x = p.getX(n) + cx * 256, y = p.getY(n), z = p.getZ(n) + cz * 256, ground = Math.max(0, heightAt(x, z));
        // On the surface: never buried deep, never floating, and far below the dragon.
        expect(y).toBeGreaterThan(ground - 4);
        expect(y).toBeLessThan(ground + 6);
        length = Math.max(length, uv.getY(n));
      }
      expect(length).toBeGreaterThan(30); // the streaks scroll along the whole fall
      if (i < 3) expect(waterfallGeometry(cx, cz)!.getAttribute('position').array).toEqual(p.array);
      geometry.dispose();
    });
    expect(built).toBeGreaterThan(13);
  });

  it('pour off half of the floating rocks, starting at the rim and fading to mist', () => {
    let plumes = 0, rocks = 0;
    for (let cx = -24; cx < 24; cx++) for (let cz = -24; cz < 24; cz++) {
      const owned = islandsAt(cx * 256, cz * 256).filter(r => Math.floor(r.x / 256) === cx && Math.floor(r.z / 256) === cz);
      if (!owned.length || landmarkAt(cx * 256, cz * 256)?.kind === 'waterfall') continue;
      rocks += owned.length;
      const wet = owned.filter(r => r.seed % 2 === 0);
      const geometry = waterfallGeometry(cx, cz);
      if (!wet.length) continue;
      const p = geometry!.getAttribute('position'), look = geometry!.getAttribute('look');
      plumes += wet.length;
      for (const rock of wet) {
        let top = -Infinity, bottom = Infinity, fadeTop = 1, fadeBottom = 1;
        for (let n = 0; n < p.count; n++) {
          if (Math.hypot(p.getX(n) + cx * 256 - rock.x, p.getZ(n) + cz * 256 - rock.z) > rock.radius + 20) continue;
          const y = p.getY(n);
          if (y > top) { top = y; fadeTop = look.getX(n); }
          if (y < bottom) { bottom = y; fadeBottom = look.getX(n); }
        }
        expect(Math.abs(top - rock.y)).toBeLessThan(6);
        expect(top - bottom).toBeGreaterThan(rock.radius * 2);
        expect(fadeTop).toBe(0);
        expect(fadeBottom).toBe(0);
      }
    }
    expect(rocks).toBeGreaterThan(10);
    expect(plumes).toBeGreaterThan(3);
    expect(plumes).toBeLessThan(rocks);
  });
});
