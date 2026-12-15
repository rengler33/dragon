import { expect, it } from 'vitest';
import { arrive, destinations } from '../src/game/destinations';
import { FLIGHT, stepFlight } from '../src/game/flight';
import { flightFloor } from '../src/world/terrain';
import { skirtIslands } from '../src/world/islands';

it('offers the capital first and aims straight at the castle', () => {
  const home = arrive(destinations[0]);
  expect(home.x).toBe(-82);
  expect(home.z).toBeGreaterThan(100);
  expect(home.yaw).toBe(0);
});

it.each(destinations)('arrives above $name with room to fly', place => {
  const state = arrive(place);
  expect(state.y).toBeGreaterThan(flightFloor(state.x,state.z)+FLIGHT.minClearance);
  expect(state.y).toBeLessThan(FLIGHT.ceiling);
  for (let i=0;i<180;i++) {
    stepFlight(state,{steerX:0,steerY:0,boost:0},1/60,flightFloor,skirtIslands);
    expect(state.scraping).toBe(false);
  }
  expect(state.z).toBeLessThan(place.z-80);
});
