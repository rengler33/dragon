import { basins } from '../src/world/naturalSites';
import { clearWindows,windows } from '../src/world/sandstone';
import { Group,InstancedMesh,Mesh,Raycaster,Vector3 } from 'three';
import { expect,it } from 'vitest';
import { arrive,destinations } from '../src/game/destinations';
import { createFlightState,stepFlight } from '../src/game/flight';
import { districtAt,nearestProvince } from '../src/world/districts';
import { skirtIslands } from '../src/world/islands';
import { natureReserve } from '../src/world/natureReserve';
import { flightFloor,heightAt } from '../src/world/terrain';
import { mapFeatures, MAP_TILE } from '../src/world/mapTile';

const places=['Redwood Creek','Sky Pillars','Pearl Springs','Basalt Sound','Dragon Isle',
  'Moon Dunes','Sunset Arches','Blue Glacier','Baobab Lane','Flamingo Lake',
  'Aurora River','Thunder Falls','Golden Steps','Prism Basin','Heart Reef'];
it.each(places)('gives %s a mapped, unobstructed route at full speed',name=>{
  const state=arrive(destinations.find(d=>d.name===name)!);
  const zone=nearestProvince(state.x,state.z)!;
  expect(districtAt(state.x,state.z)?.zone).toEqual(zone);
  expect(mapFeatures(Math.floor(zone.x/MAP_TILE),Math.floor(zone.z/MAP_TILE)))
    .toContainEqual({x:zone.x,z:zone.z,icon:zone.kind});
  const site=natureReserve(new Group(),zone);
  try{
    site.update(10);
    site.group.updateMatrixWorld(true);
    const solid=site.group.children.filter(m=>m instanceof Mesh && !m.material.transparent);
    expect(solid.length).toBeGreaterThan(0);
    for(const x of [-27,0,27]){
      const ray=new Raycaster(new Vector3(x,state.y,state.z-zone.z),new Vector3(0,0,-1),0,1470);
      expect(ray.intersectObjects(solid)).toHaveLength(0);
    }
    for(let k=0;k<900 && state.z>zone.z-700;k++){
      stepFlight(state,{steerX:0,steerY:0,boost:1,fastTravel:true},1/60,flightFloor,skirtIslands);
      if(state.scraping)throw Error('Blocked approach');
    }
    expect(state.z).toBeLessThanOrEqual(zone.z-700);
    expect(state.x).toBeCloseTo(zone.x);
  }finally{site.dispose();}
});

it('guides the rider below the arch roof or above the stone',()=>{
  const zone=districtAt(20000,-16000)!.zone;
  for(const a of windows)for(const sign of [-1,1]){
    const p={x:zone.x+a.x,y:a.h+sign*a.r,z:zone.z+a.z};
    clearWindows(p,zone,13);
    expect((p.y-a.h)*sign).toBeGreaterThan(a.r+12);
  }
});

it('moves the airborne flamingos and beats their wings independently',()=>{
  const zone=districtAt(4000,32000)!.zone;
  const site=natureReserve(new Group(),zone);
  try{
    const moving=site.group.children.filter(m=>m instanceof InstancedMesh && m.boundingSphere);
    site.update(0);
    const before=moving.map(m=>(m as InstancedMesh).instanceMatrix.array.slice(0,16));
    site.update(1);
    expect(moving.length).toBeGreaterThanOrEqual(2);
    for(const [i,m] of moving.entries()){
      expect((m as InstancedMesh).instanceMatrix.array.slice(0,16)).not.toEqual(before[i]);
    }
  }finally{site.dispose();}
});

it('keeps every geyser vent in water and the heart lagoon deeper than its rim',()=>{
  for(const basin of basins){
    expect(heightAt(4000+basin.x,-32000+basin.z)).toBeLessThan(-12);
  }
  expect(heightAt(20000,32080)).toBeLessThan(-85);
  for(const side of [-1,1])expect(heightAt(20000,32080+186*side)).toBeGreaterThan(-12);
});

it('lifts low flights over the sheet of water and its upper river',()=>{
  const state=createFlightState(-28000,33,-15320);
  for(let i=0;i<1300&&state.z>-16610;i++){
    stepFlight(state,{steerX:0,steerY:0,boost:1,fastTravel:true},1/60,flightFloor,skirtIslands);
    if(state.z<=-15920)expect(state.y).toBeGreaterThan(174);
  }
  expect(state.z).toBeLessThanOrEqual(-16610);
});
