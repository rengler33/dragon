import { it,expect } from 'vitest';
import { arrive,destinations } from '../src/game/destinations';
import { stepFlight } from '../src/game/flight';
import { skirtIslands } from '../src/world/islands';
import { flightFloor,groundAt } from '../src/world/terrain';
import { roof,ridge } from '../src/world/craterFlight';
import { districtAt } from '../src/world/districts';

const jump=destinations.find(d=>d.name==='Crater Lake')!;
const zone=districtAt(jump.x,jump.z)!.zone;

it.each([0,1,2])('flies through the vent and out of the crater at speed setting %i',speed=>{
  for(const climb of [0,1]){
    const s=arrive(jump);
    let clearance=Infinity,headroom=Infinity,overLake=false;
    for(let i=0;i<5400 && s.z>zone.z-750;i++){
      const z=s.z-zone.z;
      stepFlight(s,{steerX:0,steerY:z<360?climb:0,boost:speed?1:0,fastTravel:speed===2},1/60,flightFloor,skirtIslands);
      if(z>400 && z<740)headroom=Math.min(headroom,roof(0,z)-s.y);
      if(Math.abs(z)<20 && groundAt(s.x,s.z)===0)overLake=true;
      clearance=Math.min(clearance,s.y-groundAt(s.x,s.z));
    }
    expect(headroom).toBeGreaterThan(30);
    expect(overLake).toBe(true);
    expect(s.z).toBeLessThanOrEqual(zone.z-750);
    expect(s.y).toBeGreaterThan(300);
    expect(clearance).toBeGreaterThan(9);
  }
});

it('lets a dragon fly over the intact roof',()=>{
  const s=arrive(jump);
  s.y=650;
  for(let i=0;i<900;i++){
    skirtIslands(s,0,0,-1);
    const z=s.z-zone.z;
    if(z>=400 && z<=740)expect(s.y).toBeGreaterThan(ridge(zone,0,z));
  }
  expect(s.y).toBe(650);
});
