import { expect, it } from 'vitest';
import { Group, Raycaster, Vector3 } from 'three';
import { arrive, destinations } from '../src/game/destinations';
import { stepFlight } from '../src/game/flight';
import { districtAt } from '../src/world/districts';
import { skirtIslands } from '../src/world/islands';
import { pirateCove } from '../src/world/pirateCove';
import { flightFloor, heightAt } from '../src/world/terrain';

const jump = destinations.find(d => d.name === 'Pirate Cove')!;
const zone = districtAt(jump.x, jump.z)!.zone;

it.each([0, 1])('keeps the sea gate and northern outlet clear at boost %i', boost => {
  expect(zone.kind).toBe('cove');
  const s = arrive(jump);
  for (let i = 0; i < 1400 && s.z > zone.z - 830; i++) {
    stepFlight(s, {steerX:0, steerY:0, boost, fastTravel:!!boost}, 1/60, flightFloor, skirtIslands);
    expect(s.scraping).toBe(false);
    expect(s.x).toBeCloseTo(zone.x);
    expect(s.y).toBeCloseTo(jump.altitude);
  }
  expect(s.z).toBeLessThan(zone.z - 820);
});

it('clears a wingspan between the moving ships and under the stone teeth', () => {
  const site = pirateCove(new Group(), zone);
  const [, left, right] = site.group.children;
  const ray = new Raycaster();
  for (const time of [0, 5, 10, 15, 20, 25]) {
    site.update(time);
    site.group.updateMatrixWorld();
    for (const ship of [left, right]) {
      expect(heightAt(zone.x + ship.position.x, zone.z + ship.position.z)).toBeLessThan(-5);
    }
    for (const x of [-20, 0, 20]) {
      ray.set(new Vector3(x, jump.altitude, 900), new Vector3(0,0,-1));
      expect(ray.intersectObjects(site.group.children)).toHaveLength(0);
    }
  }
  site.dispose();
});
