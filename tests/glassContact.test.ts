import { examples } from './generatedSites';
import {expect,it} from 'vitest';
import {Box3,Fog,Mesh,Vector3} from 'three';
import {GlassGarden} from '../src/world/glassGarden';
import {createFlightState,stepFlight} from '../src/game/flight';
import {flightFloor} from '../src/world/terrain';
import {skirtIslands} from '../src/world/islands';

const garden=new GlassGarden(new Fog(0,200,1664));
function fly(x:number,y:number,z:number,yaw:number,frames:number,boost:number){
  const s=createFlightState(x,y,z,yaw);
  garden.update(x,z,0);
  for(let i=0;i<frames;i++){
    stepFlight(s,{steerX:0,steerY:0,boost,fastTravel:!!boost},1/60,flightFloor,skirtIslands,
      (p,t,step)=>garden.avoid(p,i/60+t,step,p.yaw,flightFloor));
  }
  return s;
}

it('preserves the straight flight through the arches at cruise and travel speed',()=>{
  for(const boost of [0,1]){
    const s=fly(0,155,5850,0,boost?650:2750,boost);
    expect(s.z).toBeLessThan(4610);
    expect(Math.abs(s.x)).toBeLessThan(35);
    expect(s.y).toBeGreaterThan(80);
  }
});

it('steers around the cascade and flowers on direct approaches',()=>{
  for(const boost of [0,1]){
    const s=fly(25,100,5415,-Math.PI/2,boost?600:3000,boost);
    expect(s.x).toBeGreaterThan(800);
    expect(Math.abs(s.z-5415)).toBeGreaterThan(45);
  }
});

it('keeps the rider outside moving bells while hovering',()=>{
  garden.update(0,5200,0);
  const bell=garden.group.children.at(-4)!;
  const p=bell.position.clone().add(garden.group.position);
  garden.avoid(p,0,0,0,flightFloor);
  expect(p.distanceTo(bell.position.clone().add(garden.group.position))).toBeGreaterThan(15);
});

it('corrects contact at the rendered glass in rotated gardens',()=>{
  for(const {x,z} of examples('glass',3)){
    garden.update(x,z,5);
    garden.group.updateMatrixWorld(true);
    for(const obj of garden.group.children.slice(1)){
      if(!(obj instanceof Mesh))continue;
      const vertices=obj.geometry.getAttribute('position');
      const p=new Vector3().fromBufferAttribute(vertices,Math.floor(vertices.count*.34)).applyMatrix4(obj.matrixWorld);
      const before=p.clone();
      garden.avoid(p,5,0,0,flightFloor);
      expect(p.distanceTo(before)).toBeGreaterThan(8);
    }
  }
});

it('keeps the full jellyfish meshes clear of the glass and each other through a complete rotation cycle',()=>{
  const site=new GlassGarden(new Fog(0,200,1664));
  for(const {x,z} of examples('glass',5)){
    site.update(x,z,0);
    site.group.updateMatrixWorld(true);
    const objects=site.group.children.slice(1);
    const glass=objects.slice(0,-8).map(m=>new Box3().setFromObject(m,true));
    const jellies=objects.slice(-8);
    if(x===0)for(const jelly of jellies)expect(jelly.position.y).toBeLessThan(260);
    // Five bobs and three turns return the entire mesh to its starting pose.
    for(let k=0;k<120;k++){
      site.update(x,z,k*10*Math.PI/(120*.35));
      site.group.updateMatrixWorld(true);
      const bounds=glass.slice();
      for(const jelly of jellies){
        const box=new Box3().setFromObject(jelly,true).expandByScalar(2);
        if(bounds.some(other=>other.intersectsBox(box)))throw new Error('Jellyfish crossed glass');
        bounds.push(box);
      }
    }
  }
});
