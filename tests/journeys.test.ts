import { it, expect } from 'vitest';
import { restore } from '../src/game/resume';
import { createFlightState,stepFlight } from '../src/game/flight';
import { caveAt, caveBend,caveDepth } from '../src/world/discoveries';
import { districtAt,districts,trackAt } from '../src/world/districts';
import { flightFloor,groundAt } from '../src/world/terrain';
import { skirtIslands } from '../src/world/islands';
import { landmarkAt } from '../src/world/landmarks';
import { wonders } from '../src/world/wonders';
import { mapFeatures,MAP_TILE } from '../src/world/mapTile';

it('restores the flight and clock, rejects invalid data and clears changed terrain',()=>{
  const state=createFlightState(332,540,-100,1.9);
  expect(restore(JSON.stringify({...state,time:55}))).toEqual({state,time:55});
  expect(restore('bad')).toBeUndefined();
  expect(restore('{}')).toBeUndefined();
  expect(restore(JSON.stringify({...state,y:-14,time:12}))!.state.y).toBeGreaterThan(flightFloor(state.x,state.z));
});

it('keeps both directions of the long tunnel clear while boosting through the bends',()=>{
  const c=caveAt(1775,668)!;
  const depth=caveDepth(c);
  expect(depth).toBeGreaterThan(400);
  for(const side of [-1,1]){
    const s=createFlightState(c.x,c.y,c.z+side*(depth+120),side===1?0:Math.PI);
    let deviation=0,turn=0;
    for(let i=0;i<720 && (s.z-c.z)*side> -depth-120;i++){
      stepFlight(s,{steerX:0,steerY:0,boost:1,fastTravel:true},1/60,flightFloor,skirtIslands);
      if(Math.abs(s.z-c.z)<depth){
        deviation=Math.max(deviation,Math.hypot(s.y-c.y,s.x-c.x-caveBend(c,s.z-c.z)));
        turn=Math.max(turn,Math.abs(s.x-c.x));
      }
    }
    expect(turn).toBeGreaterThan(50);
    expect(deviation).toBeLessThan(40);
    expect((s.z-c.z)*side).toBeLessThan(-depth);
  }
});

it('leaves a passage under the mountain arch and raises rainbow clouds',()=>{
  const arch=landmarkAt(663,-5772)!;
  expect(arch.kind).toBe('arch');
  expect(flightFloor(arch.x,arch.z)).toBeLessThan(arch.top-100);
  const w=wonders(0,-1).find(w=>w.kind==='rainbow')!;
  expect(w.y-groundAt(w.x,w.z)).toBeGreaterThan(210);
});

it('places all five repeatable regions on the map with no generic landmarks in the middle',()=>{
  for(const zone of districts){
    expect(districtAt(zone.x-16000,zone.z+16000)?.zone.kind).toBe(zone.kind);
    expect(landmarkAt(zone.x,zone.z)).toBeNull();
    const icons=mapFeatures(Math.floor(zone.x/MAP_TILE),Math.floor(zone.z/MAP_TILE));
    expect(icons.filter(f=>f.icon===zone.kind)).toHaveLength(1);
  }
});

it('keeps the train above terrain and the low flying path above the train',()=>{
  for(let a=0;a<6.29;a+=.1){
    const x=-2450+465*Math.sin(a),z=1500+308*Math.cos(a);
    expect(trackAt(x,z)).toBeCloseTo(1);
    expect(groundAt(x,z)).toBeLessThan(40);
    expect(flightFloor(x,z)).toBeGreaterThan(54);
  }
});
