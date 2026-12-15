import { expect, it } from 'vitest';
import { createFlightState } from '../src/game/flight';
import { Flyby, PASS_SECONDS, planPass } from '../src/game/flyby';
import { roster } from '../src/game/roster';
import { boatAt, MOORING } from '../src/world/boats';
import { bridgeSpans, roadDistance, routesFrom } from '../src/world/roads';
import { flightFloor, forestAt, heightAt, REGION } from '../src/world/terrain';

it('connects both home gates and keeps the routes dry and clear across region boundaries', () => {
  expect(routesFrom(0,0)).toHaveLength(2);
  let crossRegion = 0;
  for (let i=-4;i<=4;i++) for (let j=-4;j<=4;j++) {
    for (const path of routesFrom(i,j)) {
      if (Math.abs(path[0].x-i*REGION)>REGION/2 || Math.abs(path[0].z-j*REGION)>REGION/2) crossRegion++;
      for (const {x,z} of path) {
        expect(roadDistance(x,z)).toBeCloseTo(0);
        if(heightAt(x,z)<=0) {
          const spans=[];
          for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++)
            spans.push(...bridgeSpans((Math.floor(x/256)+i)*256,(Math.floor(z/256)+j)*256,256));
          expect(spans.some(s=>Math.hypot(s.mx-x,s.mz-z)<10 && Math.min(s.start,s.end)>=8)).toBe(true);
        }
        expect(forestAt(x,z)).toBe(0);
      }
    }
  }
  expect(crossRegion).toBeGreaterThan(0);
});

it('places sailboats in open water and lifts the dragon above the mast', () => {
  let count=0;
  for (let i=-12;i<=12;i++) for (let j=-12;j<=12;j++) {
    const boat=boatAt(i*MOORING,j*MOORING);
    if (!boat) continue;
    count++;
    expect(flightFloor(boat.x,boat.z)).toBeGreaterThan(28);
    for (let dx=-16;dx<=16;dx+=4) for (let dz=-16;dz<=16;dz+=4) {
      expect(heightAt(boat.x+dx,boat.z+dz)).toBeLessThan(0);
    }
  }
  expect(count).toBeGreaterThan(8);
  expect(boatAt(0,0)).toBeNull();
});

it('crosses ahead in open sky and waits when the castle is in the way', () => {
  const s=createFlightState(0,430,280);
  for (const sign of [-1,1]) {
    const p=planPass(s,sign)!;
    expect(p.x+5*p.vx).toBeCloseTo(s.x);
    expect(p.z+5*p.vz).toBeCloseTo(s.z-s.speed*5-57);
    expect(p.y).toBeGreaterThan(s.y);
  }
  expect(planPass(createFlightState(-82,65,-70),1)).toBeNull();
});

it('leaves long intervals of empty sky between solo dragon visits', () => {
  const s=createFlightState(0,430,280);
  const visits=new Flyby();
  const starts: number[]=[];
  let visible=false;
  for (let t=0;t<650;t++) {
    visits.update(1,s,roster[0]);
    const count=visits.group.children.length;
    expect(count).toBeLessThanOrEqual(1);
    if (count && !visible) starts.push(t);
    visible=count>0;
  }
  expect(starts.length).toBeGreaterThanOrEqual(3);
  for (let i=1;i<starts.length;i++) {
    expect(starts[i]-starts[i-1]).toBeGreaterThanOrEqual(100+PASS_SECONDS-1);
  }
});
