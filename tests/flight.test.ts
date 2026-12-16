import { describe, expect, it } from 'vitest';
import { createFlightState, FLIGHT, stepFlight, type FlightInput, type GroundFn } from '../src/game/flight';
import { applyDeadzone } from '../src/game/input';
import { hash01 } from '../src/world/noise';
import { islandsAt, skirtIslands } from '../src/world/islands';
import { flightFloor, groundAt } from '../src/world/terrain';

const flat: GroundFn = () => 0;
const HANDS_OFF: FlightInput = { steerX: 0, steerY: 0, boost: 0 };

function fly(s: ReturnType<typeof createFlightState>, input: FlightInput, seconds: number, ground: GroundFn = flat) {
  for (let t = 0; t < seconds; t += 1 / 60) stepFlight(s, input, 1 / 60, ground);
}

describe('controls', () => {
  it('stick up climbs, stick down descends', () => {
    const up = createFlightState(0, 100, 0);
    fly(up, { steerX: 0, steerY: 1, boost: 0 }, 2);
    expect(up.y).toBeGreaterThan(110);

    const down = createFlightState(0, 100, 0);
    fly(down, { steerX: 0, steerY: -1, boost: 0 }, 2);
    expect(down.y).toBeLessThan(90);
  });

  it('stick right turns right and banks right', () => {
    const s = createFlightState(0, 100, 0); // facing -Z, so right is +X
    fly(s, { steerX: 1, steerY: 0, boost: 0 }, 1.5);
    expect(s.x).toBeGreaterThan(5);
    expect(s.roll).toBeLessThan(-0.3); // negative roll drops the right wing
  });

  it('levels out and holds altitude when the stick is released', () => {
    const s = createFlightState(0, 200, 0);
    fly(s, { steerX: 1, steerY: 1, boost: 1 }, 2);
    fly(s, HANDS_OFF, 4);
    expect(Math.abs(s.pitch)).toBeLessThan(0.01);
    expect(Math.abs(s.roll)).toBeLessThan(0.01);
    const y = s.y;
    const yaw = s.yaw;
    fly(s, HANDS_OFF, 5);
    expect(Math.abs(s.y - y)).toBeLessThan(0.5);
    expect(Math.abs(s.yaw - yaw)).toBeLessThan(0.001);
  });

  it('cruises at 60 metres per second without input', () => {
    const s = createFlightState(0, 200, 0);
    for (let i = 0; i < 60; i++) stepFlight(s, HANDS_OFF, 1 / 60, flat);
    expect(s.z).toBeCloseTo(-60);
    expect(FLIGHT.boostSpeed).toBeGreaterThan(s.speed);
    expect(FLIGHT.travelSpeed).toBe(150);
  });

  it('boost flies faster', () => {
    const s = createFlightState(0, 200, 0);
    fly(s, { steerX: 0, steerY: 0, boost: 1 }, 5);
    expect(s.speed).toBeGreaterThan(FLIGHT.boostSpeed - 2);
  });
});

describe('cannot fail', () => {
  it('holding the stick down skims the ground without touching it', () => {
    const s = createFlightState(0, 150, 0);
    let scraped = 0;
    for (let i = 0; i < 60 * 20; i++) {
      stepFlight(s, { steerX: 0, steerY: -1, boost: 1 }, 1 / 60, flat);
      if (s.scraping) scraped++;
    }
    expect(scraped).toBe(0);
    expect(s.y).toBeGreaterThan(FLIGHT.minClearance);
    expect(s.y).toBeLessThan(FLIGHT.skimHeight + 3);
  });

  it('holding the stick up stops at the ceiling', () => {
    const s = createFlightState(0, 100, 0);
    fly(s, { steerX: 0, steerY: 1, boost: 1 }, 120);
    expect(s.y).toBeLessThanOrEqual(FLIGHT.ceiling);
    expect(s.y).toBeGreaterThan(FLIGHT.ceiling - 20);
  });

  it('climbs over a cliff instead of flying into it', () => {
    const cliff = (_x: number, z: number) => (z < -300 ? 200 : 0);
    const s = createFlightState(0, 20, 0);
    fly(s, { steerX: 0, steerY: -1, boost: 0 }, 30, cliff);
    expect(s.z).toBeLessThan(-600);
    expect(s.y).toBeGreaterThanOrEqual(200 + FLIGHT.minClearance);
  });

  it('survives bad input and bad frame times', () => {
    const s = createFlightState(0, 100, 0);
    stepFlight(s, { steerX: NaN, steerY: Infinity, boost: -5 }, 1 / 60, flat);
    stepFlight(s, HANDS_OFF, NaN, flat);
    stepFlight(s, HANDS_OFF, -1, flat);
    stepFlight(s, HANDS_OFF, 30, flat); // tab was in the background
    for (const v of [s.x, s.y, s.z, s.yaw, s.pitch, s.roll, s.speed]) expect(Number.isFinite(v)).toBe(true);
    expect(s.z).toBeGreaterThan(-FLIGHT.boostSpeed); // one long frame moves at most a fraction of a second
  });

  // A three-year-old is a fuzzer: random stick positions held for random times,
  // over the real terrain, at uneven frame rates.
  it('ten minutes of random input over the real world never breaks a rule', () => {
    for (const seed of [1, 2, 3, 4]) {
      let n = 0;
      const rand = () => hash01(n++, seed, 99);
      const s = createFlightState(0, groundAt(0, 0) + 45, 0);
      let input: FlightInput = HANDS_OFF;
      let hold = 0;
      let scrapedSteps = 0;
      let steps = 0;
      const violations: string[] = [];

      for (let t = 0; t < 600; ) {
        if (hold <= 0) {
          hold = 0.1 + rand() * 6;
          const mode = rand();
          input =
            mode < 0.15
              ? HANDS_OFF
              : mode < 0.45
                ? { steerX: rand() < 0.5 ? -1 : 1, steerY: -1, boost: rand() < 0.5 ? 1 : 0 } // jammed down
                : { steerX: rand() * 2 - 1, steerY: rand() * 2 - 1, boost: rand() < 0.3 ? 1 : 0 };
        }
        const dt = rand() < 0.02 ? 0.2 : 1 / 120 + rand() / 40;
        stepFlight(s, input, dt, flightFloor, skirtIslands);
        t += dt;
        hold -= dt;
        steps++;
        if (s.scraping) scrapedSteps++;

        // Check every step, but only call expect once at the end: tens of
        // thousands of expect calls are what make this test slow.
        const ground = flightFloor(s.x, s.z);
        const broken = [
          !Number.isFinite(s.x + s.y + s.z + s.yaw + s.pitch + s.roll + s.speed) && 'non-finite state',
          s.y < ground + FLIGHT.minClearance - 1e-6 && 'below minimum clearance',
          s.y > Math.max(FLIGHT.ceiling, ground + 150) + 1e-6 && 'above ceiling',
          Math.abs(s.pitch) > FLIGHT.assistMaxPitch + 1e-6 && 'pitch out of range',
          Math.abs(s.roll) > FLIGHT.maxRoll + 1e-6 && 'roll out of range',
          !(s.speed >= FLIGHT.cruiseSpeed - FLIGHT.pitchSpeedGain && s.speed <= FLIGHT.boostSpeed + FLIGHT.pitchSpeedGain) && 'speed out of range',
        ].filter(Boolean);
        if (broken.length && violations.length < 5) {
          violations.push(`seed ${seed} t=${t.toFixed(2)}s: ${broken.join(', ')} ${JSON.stringify(s)}`);
        }
      }
      expect(violations).toEqual([]);
      // The assist should make touching the ground rare, even with the stick jammed down.
      expect(scrapedSteps / steps).toBeLessThan(0.01);
    }
  });
});

describe('deadzone', () => {
  it('ignores stick drift', () => {
    expect(applyDeadzone(0.1, -0.1)).toEqual([0, 0]);
    expect(applyDeadzone(NaN, 0)).toEqual([0, 0]);
  });

  it('reaches full deflection and never exceeds it', () => {
    expect(applyDeadzone(1, 0)[0]).toBeCloseTo(1);
    const [x, y] = applyDeadzone(1, 1);
    expect(Math.hypot(x, y)).toBeCloseTo(1);
  });

  it('keeps the direction of the stick', () => {
    const [x, y] = applyDeadzone(0.3, -0.6);
    expect(y / x).toBeCloseTo(-2);
  });
});

describe('landmark approaches', () => {
  it('slides out of a head-on approach to a floating cliff', () => {
    const rock = islandsAt(0, 0)[1];
    const s = createFlightState(rock.x, rock.y - rock.radius * 0.52, rock.z + 200);
    for (let i = 0; i < 600; i++) {
      stepFlight(s, { ...HANDS_OFF, boost: 1 }, 1 / 60, flightFloor, skirtIslands);
      expect(Math.hypot(s.x - rock.x, s.z - rock.z)).toBeGreaterThan(rock.radius + 7);
    }
    expect(s.z).toBeLessThan(rock.z - 60);
  });

  it('clears the home spire even when diving at full boost', () => {
    const s = createFlightState(-82, 150, 375);
    while (s.z > -255) {
      stepFlight(s, { steerY: -1, steerX: 0, boost: 1 }, 1 / 60, flightFloor, skirtIslands);
      expect(s.scraping).toBe(false);
    }
    expect(s.y).toBeGreaterThan(70 + 73 * 2.45);
  });
});

it('ramps up for long trips, then slows down on release', () => {
  const s = createFlightState(0, 100, 0);
  fly(s, { ...HANDS_OFF, boost: 1, fastTravel: true }, 5);
  expect(s.speed).toBeCloseTo(FLIGHT.travelSpeed, 0);
  expect(-s.z).toBeGreaterThan(640);
  fly(s, HANDS_OFF, 2);
  expect(s.speed).toBeLessThan(FLIGHT.cruiseSpeed + 5);
});

it('travels through the first cave and over distant terrain at high speed', () => {
  const s = createFlightState(0, 147, 375);
  let tunnel = false;
  for (let i = 0; i < 1800; i++) {
    stepFlight(s, { ...HANDS_OFF, fastTravel: true, boost: 1 }, 1/30, flightFloor, skirtIslands);
    expect(s.y).toBeGreaterThanOrEqual(flightFloor(s.x,s.z) + FLIGHT.minClearance);
    if (Math.abs(s.z+1380)<3 && Math.hypot(s.x,s.y-238)<42) tunnel = true;
  }
  expect(tunnel).toBe(true);
  expect(s.z).toBeLessThan(-7500);
});
