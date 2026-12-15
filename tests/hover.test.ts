import { expect,it } from 'vitest';
import { createFlightState, FLIGHT, stepFlight } from '../src/game/flight';
import { airshipPose, avoidAirship } from '../src/world/airship';

const hold={steerX:0,steerY:-1,boost:1,fastTravel:true,hover:true};
const flat=()=>0;

it('holds position during a boosted dive, levels out and accelerates on release',()=>{
  const s=createFlightState(42,100,-53,1);
  Object.assign(s,{speed:FLIGHT.travelSpeed,pitch:-.5,roll:.5,yawRate:.8});
  for(let i=0;i<240;i++) stepFlight(s,hold,1/30,flat);
  expect([s.x,s.y,s.z,s.speed]).toEqual([42,100,-53,0]);
  expect(s.pitch).toBeCloseTo(0);
  expect(s.roll).toBeCloseTo(0);
  expect(s.yaw).toBeCloseTo(1);
  const release={steerX:0,steerY:0,boost:0};
  stepFlight(s,release,1/60,flat);
  expect(s.speed).toBeGreaterThan(0);
  expect(s.speed).toBeLessThan(2);
  for(let i=0;i<300;i++) stepFlight(s,release,1/60,flat);
  expect(s.speed).toBeCloseTo(FLIGHT.cruiseSpeed,0);
  expect(s.z).toBeLessThan(-100);
});

it('turns in place without forward motion',()=>{
  const s=createFlightState(0,50,9);
  stepFlight(s,{...hold,steerX:1},.2,flat);
  expect(s.yaw).toBeLessThan(0);
  expect([s.x,s.y,s.z]).toEqual([0,50,9]);
});

it('retains full wing clearance when a moving airship reaches a hovering dragon',()=>{
  const ship=airshipPose(2860,2060,0);
  const s=createFlightState(ship.x,ship.y,ship.z+49);
  stepFlight(s,hold,.1,flat,undefined,(p,t,d)=>avoidAirship(p,t,d,flat));
  expect(s.z-ship.z).toBeGreaterThan(55);
});
