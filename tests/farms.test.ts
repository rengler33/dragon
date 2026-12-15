import { expect, it } from 'vitest';
import { crops, farmHeight, meadowFarmAt, villagePlots } from '../src/world/farms';
import { groundAt, villageAt } from '../src/world/terrain';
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
