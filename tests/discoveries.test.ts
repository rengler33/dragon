import { expect, it } from 'vitest';
import { createFlightState, FLIGHT, stepFlight } from '../src/game/flight';
import { caveAt, FIRST_CAVE, guideCave, TUNNEL } from '../src/world/discoveries';
import { skirtIslands } from '../src/world/islands';
import { flightFloor, forestAt, heightAt, villageAt } from '../src/world/terrain';

it('flies from the normal start through both mouths without steering', () => {
  const s = createFlightState(0,heightAt(0,375)+135,375);
  let distanceInside = 0;
  for (let k=0;k<4200;k++) {
    const before = s.z;
    stepFlight(s,{steerX:0,steerY:0,boost:0},1/60,flightFloor,skirtIslands);
    if (Math.abs(s.z-FIRST_CAVE.z)<TUNNEL.halfLength) {
      distanceInside += before - s.z;
      expect(Math.hypot(s.x,s.y-FIRST_CAVE.y)).toBeLessThan(40);
    }
  }
  expect(distanceInside).toBeGreaterThan(2 * TUNNEL.halfLength - 2);
  expect(s.z).toBeLessThan(FIRST_CAVE.z-180);
});

it('guides off-centre approaches through either portal at boost speed', () => {
  for (const sign of [-1,1]) for (const x of [-109,-61,0,64,109]) {
    const s = createFlightState(x,FIRST_CAVE.y,FIRST_CAVE.z+sign*320,sign>0 ? 0 : Math.PI);
    for (let k=0;k<960;k++) {
      const before = { ...s };
      stepFlight(s,{steerX:0,steerY:0,boost:1},1/60,flightFloor,skirtIslands);
      // Allow the same 13% margin for lateral guidance at the portal.
      expect(Math.hypot(s.x-before.x,s.y-before.y,s.z-before.z)).toBeLessThan(FLIGHT.boostSpeed * 1.13 / 60);
      if (Math.abs(s.z-FIRST_CAVE.z)<TUNNEL.halfLength) {
        expect(Math.hypot(s.x,s.y-FIRST_CAVE.y)).toBeLessThan(43);
      }
    }
    expect((s.z-FIRST_CAVE.z)*sign).toBeLessThan(-220);
  }
});

it('slides along the tunnel when steering directly into the wall', () => {
  const pos = {x:0,y:FIRST_CAVE.y,z:FIRST_CAVE.z};
  for (let k=0;k<800 && Math.abs(pos.z-FIRST_CAVE.z)<TUNNEL.halfLength;k++) {
    guideCave(pos,0.75,0,0);
    expect(pos.x).toBeLessThan(43);
  }
  expect(Math.abs(pos.z-FIRST_CAVE.z)).toBeGreaterThanOrEqual(TUNNEL.halfLength);
});

it('keeps the mill clear and regenerates the same villages and caves', () => {
  const mill = villageAt(640,96)!;
  expect(mill.y).toBeGreaterThan(0);
  expect(flightFloor(640,96)-mill.y).toBeGreaterThan(42);
  expect(forestAt(640,96)).toBe(0);
  expect(heightAt(721,96)).toBeCloseTo(mill.y);
  const far = caveAt(2048*314,-1380+2048*38);
  expect(caveAt(0,-1380)).toEqual(FIRST_CAVE);
  expect(caveAt(2048*314,-1380+2048*38)).toEqual(far);
});
