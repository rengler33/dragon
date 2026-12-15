import { Group } from 'three';
import { districts,riverBend,riverBridges } from '../src/world/districts';
import { riverTown } from '../src/world/riverTown';
import { expect,it } from 'vitest';
import { boatAt, MOORING, vessels } from '../src/world/boats';
import { flightFloor,heightAt } from '../src/world/terrain';
import { sailLocal,sailFleet,vessel } from '../src/world/vessels';

it('heads into each turn and keeps the entire local voyage on water under flight clearance',()=>{
  const seen=new Set<string>();
  for(let i=-18;i<=18;i++)for(let j=-18;j<=18;j++){
    const b=boatAt(i*MOORING,j*MOORING);
    if(!b||seen.has(b.kind))continue;
    seen.add(b.kind);
    const ship=vessel(b.kind,b.paint);
    for(let t=0;t<100;t+=1.3){
      sailLocal(ship,b,t);
      const {x,z}=ship.position,yaw=ship.rotation.y;
      for(const offset of [-18,0,18]){
        const u=x+offset*Math.sin(yaw),v=z+offset*Math.cos(yaw);
        expect(heightAt(u,v)).toBeLessThan(0);
        expect(flightFloor(u,v)).toBeGreaterThan(29);
      }
      sailLocal(ship,b,t+.001);
      const delta=ship.position.clone().sub({x,y:0,z}).normalize();
      expect(delta.x*Math.sin(yaw)+delta.z*Math.cos(yaw)).toBeGreaterThan(.999);
    }
  }
  expect(seen).toEqual(new Set(vessels));
});

it('keeps room for all three ships even as the fleet changes pace',()=>{
  const ships=[vessel('brig',0),vessel('trawler',1),vessel('sloop',3)];
  for(let t=0;t<630;t+=.5){
    ships.forEach((ship,i)=>sailFleet(ship,i,1,t));
    for(const [i,ship] of ships.entries()){
      expect(ship.position.length()).toBeLessThan(126);
      expect(ship.position.distanceTo(ships[(i+1)%3].position)).toBeGreaterThan(48);
    }
  }
});

it('keeps skiffs moving in the channel between bridges even in narrow towns',()=>{
  const river=districts.find(d=>d.kind==='river')!;
  for(const phase of [Math.PI/2,-Math.PI/2]){
    const zone={...river,phase};
    const group=new Group();
    const steer=riverTown(group,zone);
    const bridges=riverBridges(zone);
    steer(0);
    const starts=group.children.map(obj=>obj.position.clone());
    steer(4);
    const boats=group.children.filter((obj,i)=>obj.position.distanceTo(starts[i])>1);
    expect(boats).toHaveLength(4);
    for(let t=0;t<125;t+=2){
      steer(t);
      for(const {position:{x,z}} of boats){
        expect(Math.abs(x-riverBend(zone,z))).toBeLessThan(28);
        for(const bridge of bridges)expect(Math.abs(z-bridge.z)).toBeGreaterThan(35);
      }
    }
  }
});
