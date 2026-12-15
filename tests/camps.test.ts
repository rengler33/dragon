import { expect, it } from 'vitest';
import { createFlightState, stepFlight } from '../src/game/flight';
import { skirtIslands } from '../src/world/islands';
import { landmarkAt } from '../src/world/landmarks';
import { regionAt } from '../src/world/regions';
import { landmarkGeometry } from '../src/world/scenery';
import { flightFloor, heightAt } from '../src/world/terrain';

type Site = NonNullable<ReturnType<typeof landmarkAt>>;

/** Every landmark in the first desert, east of home. */
function desertSites() {
  const sites: { site: Site; cx: number; cz: number }[] = [];
  for (let cx = 10; cx <= 40; cx++) {
    for (let cz = -14; cz <= 14; cz++) {
      const site = landmarkAt(cx * 256, cz * 256);
      if (site && regionAt(site.x, site.z) === 'desert') sites.push({ site, cx, cz });
    }
  }
  return sites;
}

it('pitches camps only on gentle desert sand, as a regular but not dominant sight', () => {
  const sites = desertSites();
  const camps = sites.filter((s) => s.site.kind === 'camp');
  expect(camps.length).toBeGreaterThan(10);
  expect(camps.length / sites.length).toBeGreaterThan(0.1);
  expect(camps.length / sites.length).toBeLessThan(0.4);
  for (const { site } of camps) {
    for (let k = 0; k < 8; k++) {
      const x = site.x + 52 * Math.cos((k * Math.PI) / 4);
      const z = site.z + 52 * Math.sin((k * Math.PI) / 4);
      expect(regionAt(x, z)).toBe('desert');
      expect(Math.abs(heightAt(x, z) - site.y)).toBeLessThan(9);
    }
  }
  // No camps outside the desert.
  for (let cx = -12; cx <= 12; cx++) {
    for (let cz = -12; cz <= 12; cz++) {
      expect(landmarkAt(cx * 256, cz * 256)?.kind).not.toBe('camp');
    }
  }
});

it('builds each camp the same way twice, inside its cleared ground and under its flight clearance', () => {
  const camps = desertSites().filter((s) => s.site.kind === 'camp');
  camps.forEach(({ site, cx, cz }, i) => {
    const geometry = landmarkGeometry(cx, cz)!;
    const p = geometry.getAttribute('position');
    expect(p.count).toBeGreaterThan(10_000); // tents, pavilion, palms, caravan
    if (i < 3) {
      const again = landmarkGeometry(cx, cz)!;
      expect(again.getAttribute('position').array).toEqual(p.array);
      again.dispose();
    }
    let top = -Infinity;
    let reach = 0;
    for (let n = 0; n < p.count; n++) {
      top = Math.max(top, p.getY(n));
      reach = Math.max(reach, Math.hypot(p.getX(n) + cx * 256 - site.x, p.getZ(n) + cz * 256 - site.z));
    }
    expect(top).toBeLessThan(site.top);
    // Cacti are kept 66 m away, so nothing may reach that far.
    expect(reach).toBeLessThan(66);
    geometry.dispose();
  });
});

it('flies over a camp without touching it, even diving at full boost', () => {
  const { site } = desertSites().find((s) => s.site.kind === 'camp')!;
  for (const fastTravel of [false, true]) {
    const s = createFlightState(site.x, site.y + 120, site.z + 500);
    let closest = Infinity;
    let lowest = Infinity;
    let scrapes = 0;
    for (let i = 0; i < 60 * 40 && s.z > site.z - 200; i++) {
      stepFlight(s, { steerX: 0, steerY: -1, boost: 1, fastTravel }, 1 / 60, flightFloor, skirtIslands);
      if (s.scraping) scrapes++;
      const d = Math.hypot(s.x - site.x, s.z - site.z);
      closest = Math.min(closest, d);
      if (d < 46) lowest = Math.min(lowest, s.y - site.top);
    }
    expect(closest).toBeLessThan(30); // it really did pass over the camp
    expect(lowest).toBeGreaterThan(0);
    expect(scrapes).toBe(0);
  }
});
