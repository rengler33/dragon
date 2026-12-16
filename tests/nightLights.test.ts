import { expect, it } from 'vitest';
import { lanternHalos, lighthouseLight, updateLights } from '../src/world/nightLights';
import { sceneryGeometry } from '../src/world/scenery';

it('batches the home tree village lanterns and masks only luminous surfaces', () => {
  const lamps:number[]=[];
  const scenery=sceneryGeometry(2,-2,lamps)!;
  const mask=scenery.getAttribute('lamp');
  expect(mask.count).toBe(scenery.getAttribute('position').count);
  expect(mask.array.some(v=>v>0)).toBe(true);
  expect(mask.array.some(v=>v===0)).toBe(true);
  const halos=lanternHalos(lamps);
  expect(halos.geometry.getAttribute('position').count).toBeGreaterThan(24);
  expect(lamps.every(Number.isFinite)).toBe(true);
  halos.geometry.dispose();
  scenery.dispose();
});

it('fades new beacons and existing lanterns together at dusk and dawn', () => {
  const halos=lanternHalos([0,0,0,10]);
  updateLights(0,12,900);
  expect(halos.material.uniforms.brightness.value).toBe(0);
  updateLights(.4,24,900);
  const beacon=lighthouseLight(0,60,0);
  const dusk=beacon.material.uniforms.brightness.value;
  expect(dusk).toBeGreaterThan(0);
  expect(dusk).toBeLessThan(1);
  updateLights(1,36,900);
  expect(halos.material.uniforms.brightness.value).toBe(1);
  expect(beacon.material.uniforms.clock.value).toBe(36);
  updateLights(0,48,900);
  expect(beacon.material.uniforms.brightness.value).toBe(0);
  halos.geometry.dispose();
});
