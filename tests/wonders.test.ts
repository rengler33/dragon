import { it, expect } from 'vitest';
import { wonders, treeAt } from '../src/world/wonders';
import { createFlightState, stepFlight } from '../src/game/flight';
import { flightFloor, groundAt } from '../src/world/terrain';
import { skirtIslands } from '../src/world/islands';
import { crossedRainbow, Magic } from '../src/world/magic';

it('restores the same great trees after distant visits and leaves the castle route open',()=>{
  const home = treeAt(660,-333)!;
  expect(home.y).toBe(groundAt(home.x,home.z));
  for (let i=-50;i<=50;i++) wonders(i,4);
  expect(treeAt(660,-333)).toEqual(home);
  expect(home.x).toBeGreaterThan(400);
});

it('guides the dragon around the trunk under the canopy at both speeds',()=>{
  const tree=treeAt(660,-333)!;
  for (const fastTravel of [true,false]) {
    const s=createFlightState(tree.x,tree.y+120,tree.z+330);
    for (let frame=0;frame<900 && s.z>tree.z-160;frame++) {
      stepFlight(s,{steerX:0,steerY:0,boost:fastTravel ? 1 : 0,fastTravel},1/30,flightFloor,skirtIslands);
      expect(Math.hypot(s.x-tree.x,s.z-tree.z)).toBeGreaterThan(55);
      expect(s.y).toBeLessThan(tree.y+180);
    }
    expect(s.z).toBeLessThan(tree.z-155);
  }
});

it('reaches the rainbow hands-off and recognises crossings in either direction',()=>{
  const w=wonders(0,-1).find(w=>w.kind==='rainbow')!;
  const s=createFlightState(0,147,375);
  let hits=0;
  for(let frame=0;frame<2700;frame++) {
    const z=s.z;
    stepFlight(s,{steerX:0,steerY:0,boost:0},1/30,flightFloor,skirtIslands);
    if(crossedRainbow(w,s,z)) hits++;
  }
  expect(hits).toBe(1);
  const reverse=createFlightState(w.x,w.y+50,w.z+1);
  expect(crossedRainbow(w,reverse,w.z-1)).toBe(true);
  reverse.x+=300;
  expect(crossedRainbow(w,reverse,w.z-1)).toBe(false);
});

it('streams and removes the animated landmarks on a round trip',()=>{
  const magic=new Magic();
  const s=createFlightState(0,147,375);
  magic.update(0,0,s);
  const n=magic.group.children.length;
  expect(n).toBeGreaterThan(1);
  const nearby=magic.group.children.slice(1);
  magic.update(0.1,1,{...s,x:5e6,z:-5e6});
  expect(nearby.every(node=>!node.parent)).toBe(true);
  magic.update(0.1,2,s);
  expect(magic.group.children).toHaveLength(n);
});

it('holds rainbow clouds above both sides of a valley',()=>{
  for(let i=-5;i<=5;i++) for(let j=-5;j<=5;j++){
    for(const w of wonders(i,j)) if(w.kind==='rainbow'){
      for(const side of [-1,1]) for(const r of [113,157,201,245])
        expect(w.y-groundAt(w.x+side*r,w.z)).toBeGreaterThan(55);
    }
  }
});
