import { expect,it } from 'vitest';
import { boatAt } from '../src/world/boats';
import { caveAt } from '../src/world/discoveries';
import { islandsAt, skirtIslands } from '../src/world/islands';
import { landmarkAt } from '../src/world/landmarks';
import { bridgeSpans } from '../src/world/roads';
import { castleAt, flightFloor, groundAt, REGION, villageAt } from '../src/world/terrain';
import { heatAt, lavaAt } from '../src/world/volcanic';
import { shower } from '../src/world/weather';
import { wonders } from '../src/world/wonders';
import { createFlightState, stepFlight } from '../src/game/flight';

it('keeps a variety of discoveries with breathing room across 81 regions',()=>{
  let existing=0,added=0,groves=0;
  const types=new Set<string>();
  for(let i=-4;i<=4;i++) for(let j=-4;j<=4;j++) {
    const x=i*REGION,z=j*REGION;
    const sites=wonders(i,j);
    const trees=sites.filter(w=>w.kind==='tree');
    if(trees.length>1) groves++;
    // Count entire clusters once, and include every boat and great-tree site
    // in the comparison group. Bridges and volcanoes are extra.
    existing+=[castleAt(x,z),villageAt(x-700,z+260),villageAt(x+700,z+260),
      caveAt(x,z),islandsAt(x,z).length,trees.length,...sites.filter(w=>w.kind!=='tree')].filter(Boolean).length;
    for(let u=-4;u<4;u++) for(let v=-4;v<4;v++){
      const px=x+256*u,pz=z+256*v;
      if(boatAt(px,pz)) existing++;
      const site=landmarkAt(px,pz);
      if(site) { added++; types.add(site.kind); }
    }
  }
  expect(added).toBeGreaterThan(100);
  expect(added+existing).toBeLessThan(1000);
  // Pagodas now belong to river towns exclusively.
  expect(types.has('pagoda')).toBe(false);
  expect(types.size).toBe(19);
  expect(types.has('dwelling') && types.has('waterfall')).toBe(true);
  expect(groves).toBeGreaterThan(3);
  expect(groves).toBeLessThan(13);
});

it('has a bridge over open water and connected treehouses near home',()=>{
  const trees=wonders(0,0).filter(w=>w.kind==='tree');
  expect(trees.length).toBeGreaterThanOrEqual(2);
  const spans=[...bridgeSpans(256,0,256)];
  expect(spans.filter(s=>groundAt(s.mx,s.mz)===0).length).toBeGreaterThan(4);
});

it('keeps sunwings rare and away from the starting route',()=>{
  let sightings=0;
  for(let i=-20;i<=20;i++) for(let j=-20;j<=20;j++){
    if(!wonders(i,j).some(w=>w.kind==='sunwing')) continue;
    expect(Math.hypot(i,j)).toBeGreaterThan(2);
    sightings++;
  }
  expect(sightings).toBeGreaterThan(0);
  expect(sightings).toBeLessThan(50);
});

it('leaves long clear spells around passing rain',()=>{
  expect(shower(0)).toBe(0);
  expect(shower(67)).toBeCloseTo(0.5);
  expect(shower(80)).toBe(1);
  expect(shower(100)).toBe(0);
  expect(shower(234)).toBe(1);
});

it('clears the active crater even during a boosted dive',()=>{
  expect(heatAt(-5300,0)).toBe(1);
  expect(lavaAt(-5300,0)).toBe(1);
  expect(groundAt(-5300,0)).toBeLessThan(groundAt(-5300,180));
  const s=createFlightState(-5300,180,1500);
  let scrapes=0;
  for(let i=0;i<1500;i++){
    stepFlight(s,{steerX:0,steerY:-1,boost:1,fastTravel:true},1/60,flightFloor,skirtIslands);
    if(s.scraping) scrapes++;
  }
  expect(s.z).toBeLessThan(-1400);
  expect(scrapes).toBe(0);
});
