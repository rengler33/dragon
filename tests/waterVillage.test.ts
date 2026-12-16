import { expect,it } from 'vitest';
import { Group,Raycaster,Vector3 } from 'three';
import { arrive,destinations } from '../src/game/destinations';
import { stepFlight } from '../src/game/flight';
import { districtAt,nearestProvince } from '../src/world/districts';
import { skirtIslands } from '../src/world/islands';
import { MAP_TILE,mapFeatures } from '../src/world/mapTile';
import { flightFloor,heightAt } from '../src/world/terrain';
import { clearRoots,lagoonPlan } from '../src/world/tidewater';
import { waterVillage } from '../src/world/waterVillage';

const jump=destinations.find(d=>d.name==='Tideweave Village')!;
const zone=nearestProvince(jump.x,jump.z)!;

it.each([0,1])('has a clear flight through Tideweave at boost %i',boost=>{
  const state=arrive(jump);
  expect(districtAt(state.x,state.z)?.zone.kind).toBe('lagoon');
  for(let i=0;i<1350 && state.z>zone.z-760;i++){
    stepFlight(state,{steerX:0,steerY:0,boost,fastTravel:!!boost},1/60,flightFloor,skirtIslands);
    expect(state.x).toBeCloseTo(zone.x);
    expect(state.y).toBeCloseTo(jump.altitude);
  }
  expect(state.z).toBeLessThan(zone.z-750);
});

it('leaves room for the wings below the roots, and the boats stay afloat',()=>{
  expect(mapFeatures(Math.floor(zone.x/MAP_TILE),Math.floor(zone.z/MAP_TILE)))
    .toContainEqual({x:zone.x,z:zone.z,icon:'lagoon'});
  const site=waterVillage(new Group(),zone);
  try{
    site.update(0);
    site.group.updateMatrixWorld(true);
    for(const x of [-32,0,32]){
      const ray=new Raycaster(new Vector3(x,jump.altitude,jump.z-zone.z),new Vector3(0,0,-1));
      expect(ray.intersectObjects(site.group.children)).toHaveLength(0);
    }
    const boats=site.group.children.slice(-7);
    const initial=boats.map(b=>b.position.clone());
    for(let t=1;t<60;t+=3){
      site.update(t);
      boats.forEach(({position:p},i)=>{
        expect(p.distanceTo(initial[i])).toBeGreaterThan(.1);
        expect(heightAt(zone.x+p.x,zone.z+p.z)).toBeLessThan(-3);
      });
    }
  }finally{site.dispose();}
});

it('keeps the dragon clear of the wood when approaching a high arch',()=>{
  const root=lagoonPlan(zone).roots.find(r=>r.path[0][0]*r.path.at(-1)![0]<0)!;
  const [x,y,z]=root.path[11];
  const rider={x:zone.x+x,y:y-2,z:zone.z+z};
  clearRoots(rider,zone,12);
  expect(Math.hypot(rider.x-zone.x-x,rider.y-y,rider.z-zone.z-z)).toBeGreaterThan(root.size+10);
});
