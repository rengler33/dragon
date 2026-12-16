import { ChaseCamera } from '../src/game/camera';
import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { advanceHour, DAY_SECONDS, daylight, illuminate, skyDome } from '../src/world/daylight';
import { createFlightState } from '../src/game/flight';
import { restore } from '../src/game/resume';

describe('world clock', () => {
  it('wraps through midnight and returns to the same hour after a full day', () => {
    expect(advanceHour(23, 600)).toBeCloseTo(1);
    expect(advanceHour(9.5, 7200)).toBeCloseTo(9.5);
  });

  it('reserves the planet for deep night and distinguishes the two twilights', () => {
    expect(daylight(0)).toMatchObject({ night: 1, planet: 1 });
    expect(daylight(12)).toMatchObject({ night: 0, planet: 0 });
    expect(daylight(6)).toMatchObject({ twilight: 1, dusk: 0, planet: 0 });
    expect(daylight(18)).toMatchObject({ twilight: 1, dusk: 1, planet: 0 });
  });

  it('keeps local night skies independent of the clock', () => {
    for (const hour of [0, 6, 12, 18]) {
      expect(daylight(hour, 1)).toMatchObject({ night: 1, planet: 0, twilight: 0 });
    }
  });

  it('restores midnight separately from animation time and accepts older flights', () => {
    const flight = { ...createFlightState(0, 600, 0), time: 50 };
    expect(restore(JSON.stringify({ ...flight, hour: 0 }))).toMatchObject({ time: 50, hour: 0 });
    expect(restore(JSON.stringify(flight))).toMatchObject({ time: 50, hour: undefined });
    expect(restore(JSON.stringify({ ...flight, hour: 25 }))?.hour).toBeUndefined();
  });
});

describe('sky motion', () => {
  const sky = skyDome(new Color(), new Color());
  const sun = new DirectionalLight();
  const fill = new HemisphereLight();
  function directions(hour: number, time = 0) {
    illuminate(sky, sun, fill, daylight(hour), 0, 0, time);
    const u = sky.material.uniforms;
    return { sun: u.sunDir.value.clone(), moon: u.moonDir.value.clone(), planet: u.orbit.value.clone() };
  }

  it('moves the sun across the day and the moon across the night', () => {
    expect(directions(6).sun.y).toBeCloseTo(0);
    expect(directions(6).sun.x).toBeCloseTo(1);
    expect(directions(12).sun.z).toBeLessThan(-.9);
    expect(directions(18).sun.x).toBeCloseTo(-1);
    expect(directions(6).sun.dot(directions(18).sun)).toBeCloseTo(-1);
    expect(directions(18).moon.x).toBeCloseTo(1);
    expect(directions(0).moon.y).toBeGreaterThan(.2);
    expect(directions(6).moon.x).toBeCloseTo(-1);
    expect(directions(12).moon.y).toBeLessThan(0);
  });

  it('keeps the whole sun in the level chase camera when facing it during the day', () => {
    for (const hour of [6.5, 8, 10, 11.5, 12, 14, 16, 17.55]) {
      const {sun} = directions(hour);
      const state = createFlightState(0, 150, 0, Math.atan2(-sun.x, -sun.z));
      const camera = new PerspectiveCamera(60, 16 / 9, .5, 3000);
      new ChaseCamera(camera, state).update(0, state, () => 0);
      camera.updateMatrixWorld();
      expect(sun.y).toBeGreaterThan(.04);
      const top = sun.clone();
      top.y += .04;
      const screen = top.multiplyScalar(1000).add(camera.position).project(camera);
      expect(screen.x).toBeCloseTo(0);
      expect(screen.y).toBeGreaterThan(0);
      expect(screen.y).toBeLessThan(1);
    }
  });

  it('keeps the planet on its own course across time jumps and successive nights', () => {
    const start = directions(0).planet;
    expect(start.distanceTo(directions(12).planet)).toBeCloseTo(0);
    expect(start.distanceTo(directions(0, DAY_SECONDS).planet)).toBeGreaterThan(1);
    expect(start.distanceTo(directions(0, 21600).planet)).toBeCloseTo(0);
  });
});
