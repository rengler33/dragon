import { expect, it } from 'vitest';
import { crops, farmHeight, meadowFarmAt, villagePlots } from '../src/world/farms';
import { flightFloor, groundAt, villageAt } from '../src/world/terrain';
import { buildChunkData } from '../src/world/chunkData';
import { sceneryGeometry } from '../src/world/scenery';
import { roadDistance } from '../src/world/roads';
import { railDistance } from '../src/world/railway';
import { regionAt } from '../src/world/regions';
import { districtAt } from '../src/world/districts';

it('grows all five crops by the home windmills, outside the houses',()=>{
  for(const [x,z] of [[-640,367],[640,96]]){
    const v=villageAt(x,z)!;
    const plots=villagePlots(v.x,v.z,v.seed);
    expect(new Set(plots.flatMap(p=>p.beds))).toEqual(new Set(crops));
    for(const p of plots){
      expect(Math.min(Math.abs(p.z-z),Math.abs(p.z+p.depth-z))).toBeGreaterThan(96);
      expect(p.x%4===0 && p.z%4===0).toBe(true);
    }
  }
});

it('keeps small farms dry, clear of transport and on the terrain after regeneration',()=>{
  const directions=new Set<boolean>();
  let count=0;
  const first=meadowFarmAt(-1,1);
  expect(first).toBeTruthy();
  for(let cx=-30;cx<=30;cx++) for(let cz=-30;cz<=30;cz++){
    const f=meadowFarmAt(cx,cz);
    if(!f) continue;
    count++;
    directions.add(f.across);
    expect(Math.min(f.x-cx*256,f.z-cz*256,(cx+1)*256-f.x-f.width,(cz+1)*256-f.z-f.depth)).toBeGreaterThan(12);
    let error=0,road=Infinity,rail=Infinity;
    for(let u=0;u<=f.width;u+=4) for(let v=0;v<=f.depth;v+=4){
      const x=f.x+u,z=f.z+v;
      error=Math.max(error,Math.abs(farmHeight(f,u,v)-groundAt(x,z)));
      road=Math.min(road,roadDistance(x,z));
      rail=Math.min(rail,railDistance(x,z));
    }
    expect(error).toBeLessThan(.00002);
    expect(Math.min(...f.heights)).toBeGreaterThan(1);
    expect(road).toBeGreaterThan(6);
    expect(rail).toBeGreaterThan(16);
    expect(regionAt(f.x,f.z)).toBe('meadow');
    expect(districtAt(f.x,f.z)).toBeUndefined();
  }
  expect(count).toBeGreaterThan(20);
  expect(directions.size).toBe(2);
  expect(meadowFarmAt(-1,1)).toEqual(first);
});

it('gives every field a small hut by its edge, on level ground and under the flight floor',()=>{
  const farms=[];
  for(let cx=-30;cx<=30;cx++) for(let cz=-30;cz<=30;cz++){
    const f=meadowFarmAt(cx,cz);
    if(f) farms.push({f,cx,cz,meadow:true});
  }
  for(const [x,z] of [[-640,367],[640,96]]){
    const v=villageAt(x,z)!;
    for(const f of villagePlots(v.x,v.z,v.seed)) farms.push({f,cx:Math.floor(f.hut.x/256),cz:Math.floor(f.hut.z/256),meadow:false});
  }
  expect(farms.length).toBeGreaterThan(24);
  for(const {f,cx,cz,meadow} of farms){
    const {x,y,z}=f.hut;
    // Outside the fence, but near enough to belong to the field.
    const gap=Math.max(f.x-x,x-f.x-f.width,f.z-z,z-f.z-f.depth);
    expect(gap).toBeGreaterThan(4);
    expect(gap).toBeLessThan(16);
    let low=Infinity,high=-Infinity;
    for(const dx of [-5,0,5]) for(const dz of [-5,0,5]){
      const h=groundAt(x+dx,z+dz);
      low=Math.min(low,h); high=Math.max(high,h);
      expect(roadDistance(x+dx,z+dz)).toBeGreaterThan(4);
    }
    expect(low).toBeGreaterThan(1.5); // dry
    expect(high-low).toBeLessThan(2.5); // level
    expect(y).toBeGreaterThanOrEqual(high);
    expect(y).toBeLessThan(high+.5);
    // The ridge is about 9.5 m up, and the dragon keeps 4 m above the floor.
    expect(flightFloor(x,z)+4).toBeGreaterThan(y+11);
    if(!meadow) continue;
    // Meadow fields own their hut and keep the forest off it.
    expect(Math.floor(x/256)===cx && Math.floor(z/256)===cz).toBe(true);
    const trees=buildChunkData(cx,cz).treePositions;
    for(let i=0;i<trees.length;i+=3) expect(Math.hypot(trees[i]+cx*256-x,trees[i+2]+cz*256-z)).toBeGreaterThan(7);
  }
});

it('builds the hut with a roof, the same every time',()=>{
  const f=meadowFarmAt(-1,1)!;
  const near=()=>{
    const p=sceneryGeometry(-1,1)!.getAttribute('position');
    const points:number[]=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)-256,z=p.getZ(i)+256;
      if(Math.abs(x-f.hut.x)<8 && Math.abs(z-f.hut.z)<8 && p.getY(i)>f.hut.y+3) points.push(x,p.getY(i),z);
    }
    return points;
  };
  const points=near();
  expect(points.length).toBeGreaterThan(600);
  let top=-Infinity;
  for(let i=0;i<points.length;i+=3){
    top=Math.max(top,points[i+1]);
    expect(points[i+1]).toBeLessThan(flightFloor(points[i],points[i+2])+4);
  }
  expect(top-f.hut.y).toBeGreaterThan(8);
  expect(top-f.hut.y).toBeLessThan(11);
  expect(near()).toEqual(points);
});
