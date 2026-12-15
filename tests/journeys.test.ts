import { railDistance,railLength,railPose,stations,trainAt,roundTrip } from '../src/world/railway';
import { castleAt,villageAt } from '../src/world/terrain';
import { it, expect } from 'vitest';
import { restore } from '../src/game/resume';
import { createFlightState,stepFlight } from '../src/game/flight';
import { caveAt, caveBend,caveDepth } from '../src/world/discoveries';
import { districtAt,districts } from '../src/world/districts';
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

it('places all repeatable regions on the map with no generic landmarks in the middle',()=>{
  for(const zone of districts){
    expect(districtAt(zone.x-16000,zone.z+16000)?.zone.kind).toBe(zone.kind);
    expect(landmarkAt(zone.x,zone.z)).toBeNull();
    const icons=mapFeatures(Math.floor(zone.x/MAP_TILE),Math.floor(zone.z/MAP_TILE));
    expect(icons.filter(f=>f.icon===zone.kind)).toHaveLength(1);
  }
});

it('beds the track on land, bridges water and keeps low flights clear',()=>{
  let land=0,grounded=0,water=0;
  for(let d=0;d<railLength;d+=8){
    const {x,y,z}=railPose(d).point;
    expect(railDistance(x,z)).toBeLessThan(.2);
    const ground=groundAt(x,z);
    const gap=y-ground;
    expect(gap).toBeGreaterThan(1.3);
    if(ground>0){
      land++;
      if(gap<2)grounded++;
    }else{
      water++;
      expect(gap).toBeGreaterThan(6);
    }
    expect(flightFloor(x,z)).toBeGreaterThan(y+12);
  }
  expect(water).toBeGreaterThan(100);
  expect(grounded/land).toBeGreaterThan(.75);
});

it('holds all seven cars level alongside each station',()=>{
  for(const {distance,z} of stations){
    const y=railPose(distance).point.y;
    for(let i=-70;i<=70;i+=10){
      const p=railPose(distance+i).point;
      expect(p.y).toBeCloseTo(y,2);
      expect(p.z).toBeCloseTo(z,2);
    }
  }
});

it('serves the capital, two villages and the hill keep in both directions',()=>{
  const sites=[castleAt(0,0),villageAt(-640,367),villageAt(-702,2342),castleAt(-1917,2442)];
  stations.forEach(({x,z},i)=>{
    const site=sites[i]!;
    expect(Math.hypot(site.x-x,site.z-z)).toBeLessThan(i===0?410:250);
    expect(mapFeatures(Math.floor(x/MAP_TILE),Math.floor(z/MAP_TILE))).toContainEqual({icon:'rail',x,z});
  });
  const visits:number[]=[];
  let previous=trainAt(0).distance;
  for(let t=0;t<=roundTrip;t+=.25){
    const {distance}=trainAt(t);
    expect(Math.abs(distance-previous)).toBeLessThanOrEqual(8.26);
    const index=stations.findIndex(s=>s.distance===distance);
    if(index>=0 && visits.at(-1)!==index) visits.push(index);
    previous=distance;
  }
  expect(visits).toEqual([0,1,2,3,2,1]);
  expect(trainAt(roundTrip)).toEqual(trainAt(0));
});
