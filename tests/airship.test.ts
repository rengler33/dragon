import { expect,it } from 'vitest';
import { createFlightState,stepFlight } from '../src/game/flight';
import { airshipPose,avoidAirship } from '../src/world/airship';
import { flightFloor } from '../src/world/terrain';
import { skirtIslands } from '../src/world/islands';

it('slides past the moving hull from either end, the sides and below at all speeds',()=>{
  for(const speed of [30,55,150]) for(const yaw of [0,Math.PI,Math.PI/2,-Math.PI/2]){
    for(const height of [0,-32,23]){
      const t=134,ship=airshipPose(2860,2060,t);
      const s=createFlightState(ship.x+220*Math.sin(yaw),ship.y+height,ship.z+220*Math.cos(yaw),yaw);
      s.speed=speed;
      const start=t-220/speed;
      let nearest=Infinity;
      for(let frame=0;frame<Math.ceil(600/speed*10);frame++){
        const now=start+frame/10;
        stepFlight(s,{steerX:0,steerY:0,boost:speed>30?1:0,fastTravel:speed===150},.1,flightFloor,skirtIslands,
          (p,elapsed,step)=>{
            avoidAirship(p,now+elapsed,step,flightFloor);
            const q=airshipPose(p.x,p.z,now+elapsed);
            const x=p.x-q.x,z=p.z-q.z,c=Math.cos(q.yaw),v=Math.sin(q.yaw);
            const u=x*c-z*v;
            nearest=Math.min(nearest,Math.hypot(Math.max(0,u-64,-82-u),x*v+z*c,p.y-q.y+3));
          });
      }
      expect(nearest).toBeGreaterThan(55.99);
      expect((ship.x-s.x)*Math.sin(yaw)+(ship.z-s.z)*Math.cos(yaw)).toBeGreaterThan(0);
    }
  }
});

it('clears a save inside a distant copy and leaves open sky alone',()=>{
  const q=airshipPose(18860,-13940,45);
  const p={x:q.x,y:q.y-3,z:q.z};
  avoidAirship(p,45,1);
  expect(p.y).toBeGreaterThan(q.y+50);
  const free={x:q.x+300,y:q.y,z:q.z};
  const before={...free};
  avoidAirship(free,45,1);
  expect(free).toEqual(before);
});
