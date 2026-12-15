import {expect,it} from 'vitest';
import {Mesh,Raycaster,Vector3} from 'three';
import {createFlightState,stepFlight} from '../src/game/flight';
import {Sanctuaries} from '../src/world/sanctuaries';
import {skirtIslands} from '../src/world/islands';
import {flightFloor} from '../src/world/terrain';

it('keeps the centre of the sandstone valley open at full speed',()=>{
  const valley=new Sanctuaries();
  for(const x of [-4000,12000,-20000]){
    valley.update(x,4000,0);
    valley.group.updateMatrixWorld(true);
    const pillars=valley.group.children[0].children.filter(obj=>obj instanceof Mesh);
    expect(pillars.length).toBeGreaterThan(40);
    for(const offset of [-26,0,26]){
      const ray=new Raycaster(new Vector3(x+offset,166,4800),new Vector3(0,0,-1),0,1600);
      expect(ray.intersectObjects(pillars).length).toBe(0);
    }
    const rider=createFlightState(x,166,4800);
    for(let i=0;i<780;i++){
      stepFlight(rider,{steerX:0,steerY:0,boost:1,fastTravel:true},1/60,flightFloor,skirtIslands);
      if(rider.scraping)throw new Error('Blocked sandstone passage');
    }
    expect(rider.z).toBeLessThan(3200);
    expect(Math.abs(rider.x-x)).toBeLessThan(24);
  }
});
