import {expect,it} from 'vitest';
import { Group,InstancedMesh,Raycaster,Vector3 } from 'three';
import {arrive,destinations} from '../src/game/destinations';
import {createFlightState,stepFlight} from '../src/game/flight';
import {districtAt} from '../src/world/districts';
import {layout} from '../src/world/districtLayout';
import {fireflyWood} from '../src/world/fireflyWood';
import {skirtIslands} from '../src/world/islands';
import {flightFloor} from '../src/world/terrain';

const zone=districtAt(0,8000)!.zone;

it('keeps the dragon and both wingtips clear of roots and boughs on the main trail',()=>{
  expect(layout(zone).length).toBeGreaterThan(110);
  const site=fireflyWood(new Group(),zone);
  site.group.updateMatrixWorld(true);
  try{
    for(const x of [-27,0,27]){
      const ray=new Raycaster(new Vector3(x,73,760),new Vector3(0,0,-1),0,1520);
      const trees=site.group.children.filter(m=>m instanceof InstancedMesh && !m.material.transparent);
      expect(ray.intersectObjects(trees).length).toBe(0);
    }
  }finally{site.dispose();}
});

it.each([0,1,2])('allows northbound and westbound flight under the trees at speed %i',mode=>{
  for(const cross of [false,true]){
    const s=cross?createFlightState(720,106,8000,Math.PI/2):arrive(destinations.find(d=>d.name==='Firefly Wood')!);
    const remaining=()=>cross?s.x:s.z-8000;
    for(let i=0;i<3900 && remaining()>-720;i++){
      stepFlight(s,{steerX:0,steerY:0,boost:mode?1:0,fastTravel:mode===2},1/60,flightFloor,skirtIslands);
      if(s.scraping)throw new Error('Blocked forest trail');
    }
    expect(remaining()).toBeLessThanOrEqual(-720);
    expect(cross?s.z-8000:s.x).toBeCloseTo(0);
    expect(s.y).toBeLessThan(140);
  }
});
