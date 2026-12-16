import { expect,it,vi } from 'vitest';
import { createFlightState,stepFlight } from '../src/game/flight';
import { DragonNests } from '../src/world/dragonNests';
import { NEST_SPACING,nestSite,type NestSite } from '../src/world/nestSites';
import { flightFloor,heightAt } from '../src/world/terrain';
import { skirtIslands } from '../src/world/islands';

it('reserves rare, well separated summits and regenerates them after eviction',()=>{
  const first=nestSite(2,0);
  const found:NestSite[]=[];
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
    const n=nestSite(i,j);
    if(!n)continue;
    expect(n.y).toBe(heightAt(n.x,n.z));
    expect(n.y).toBeGreaterThanOrEqual(440);
    for(const other of found)expect(Math.hypot(other.x-n.x,other.z-n.z)).toBeGreaterThanOrEqual(NEST_SPACING);
    found.push(n);
  }
  expect(found.length).toBeGreaterThan(4);
  expect(found.length).toBeLessThan(32);
  expect(nestSite(2,0)).toEqual(first);
});

it('reveals nearby eggs and remembers a close visit after a reload',()=>{
  const site=nestSite(2,0)!;
  const saved=new Map<string,string>();
  vi.stubGlobal('localStorage',{getItem:(k:string)=>saved.get(k),setItem:(k:string,v:string)=>saved.set(k,v)});
  try{
    const nests=new DragonNests();
    nests.update(site.x,site.y+70,site.z+800,0);
    expect(nests.hints).toHaveLength(0);
    nests.update(site.x,site.y+70,site.z+430,1);
    expect(nests.hints).toContainEqual(site);
    expect(saved.size).toBe(0);
    nests.update(site.x,site.y+70,site.z,2);
    expect(saved.size).toBe(1);
    nests.update(0,100,0,3);
    expect(nests.hints).toHaveLength(0);
    const again=new DragonNests();
    again.update(site.x,site.y+70,site.z+800,4);
    expect(again.hints).toContainEqual(site);
  }finally{vi.unstubAllGlobals();}
});

it('carries a diving dragon safely above the eggs at full speed',()=>{
  const n=nestSite(2,0)!;
  const s=createFlightState(n.x,n.y+60,n.z+450);
  for(let i=0;i<420 && s.z>n.z-60;i++){
    stepFlight(s,{steerX:0,steerY:-1,boost:1,fastTravel:true},1/60,flightFloor,skirtIslands);
    if(Math.abs(s.z-n.z)<40)expect(s.y).toBeGreaterThan(n.y+33);
  }
  expect(s.z).toBeLessThan(n.z-40);
});
