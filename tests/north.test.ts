import { expect, it } from 'vitest';
import { arrive, destinations } from '../src/game/destinations';
import * as T from 'three';
import { createFlightState, stepFlight } from '../src/game/flight';
import { districtAt } from '../src/world/districts';
import { forge } from '../src/world/forge';
import { skirtIslands } from '../src/world/islands';
import { inHalls, portal, summit } from '../src/world/mountain';
import { flightFloor } from '../src/world/terrain';

const zone=districtAt(8000,4000)!.zone;

it.each([1,-1])('crosses all three halls from side %i at cruise and travel speed',side=>{
  for(const boost of [0,1]){
    const state=side===1 ? arrive(destinations.find(d=>d.name==='Dwarven Halls')!)
      : createFlightState(zone.x,100,zone.z-920,Math.PI);
    const altitude=state.y;
    let visited=0;
    for(let i=0;i<4200 && side*(state.z-zone.z)>-810;i++){
      stepFlight(state,{steerX:0,steerY:0,boost,fastTravel:!!boost},1/60,flightFloor,skirtIslands);
      if(inHalls(state)) visited++;
    }
    expect(visited).toBeGreaterThan(50);
    expect(side*(state.z-zone.z)).toBeLessThanOrEqual(-810);
    expect(state.x).toBeCloseTo(zone.x);
    expect(Math.abs(state.y-altitude)).toBeLessThan(2);
  }
});

it('keeps a full wingspan clear through the actual gate and gallery meshes',()=>{
  const group=new T.Group();
  forge(group,zone);
  for(const x of [-28,0,28]){
    const ray=new T.Raycaster(new T.Vector3(x,100,portal+80),new T.Vector3(0,0,-1));
    expect(ray.intersectObjects(group.children.filter(c=>c instanceof T.Mesh))).toHaveLength(0);
  }
});

it('keeps a climbing turn inside the mountain and overflight above it',()=>{
  const rider=createFlightState(zone.x,100,zone.z);
  for(let i=0;i<600;i++){
    stepFlight(rider,{steerX:1,steerY:1,boost:0},1/60,flightFloor,skirtIslands);
    if(!inHalls(rider)) throw new Error('Left the vault during a turn');
  }
  expect(rider.y).toBeGreaterThan(120);
  const top=createFlightState(zone.x,398,zone.z+680);
  for(let i=0;i<1300;i++){
    skirtIslands(top,0,0,-1);
    if(Math.abs(top.z-zone.z)<=portal) expect(top.y).toBeGreaterThan(summit(zone,0,top.z-zone.z));
  }
  expect(top.z).toBeLessThan(zone.z-400);
});

it('leaves the fjord open from the harbour through the enchanted birches',()=>{
  const rider=arrive(destinations.find(d=>d.name==='Frostfjord')!);
  for(let i=0;i<2100 && rider.z>7250;i++)
    stepFlight(rider,{steerX:0,steerY:0,boost:1},1/60,flightFloor,skirtIslands);
  expect(rider.z).toBeLessThanOrEqual(7250);
  expect(rider.x).toBeCloseTo(4000);
});
