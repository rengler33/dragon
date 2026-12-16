import { examples } from './generatedSites';
import { expect, it } from 'vitest';
import { houses, rows, villageFloor } from '../src/world/terraces';
import { coast } from '../src/world/coasts';
import { flightFloor } from '../src/world/terrain';

it('builds dense streets with one bell tower and clearance above the roofs',()=>{
  for(const seed of [0,1,98,762,298071]){
    const sites=houses(seed);
    expect(sites).toEqual(houses(seed));
    expect(sites.filter(p=>p.variant===8)).toHaveLength(1);
    for(let i=0;i<rows;i++){
      const street=sites.filter(p=>p.row===i);
      expect(street.length).toBeGreaterThan(4);
      for(const [j,p] of street.entries()){
        const roof=p.variant===8?64:(p.row===0?5:0)+(p.variant%3===1?27:18)+9;
        expect(villageFloor(p.x,p.z)).toBeGreaterThan(p.y+roof*p.scale);
        if(j){
          const previous=street[j-1];
          const gap=Math.hypot(p.x-previous.x,p.z-previous.z)-(p.width+previous.width)/2;
          expect(gap).toBeGreaterThan(1);
          expect(gap).toBeLessThan(11);
        }
      }
    }
  }
});

it('protects the harbour from low approaches over water',()=>{
  const [zone]=examples('bay',1,d=>coast(d)==='terrace');
  for(const p of houses(zone.seed)){
    expect(flightFloor(zone.x+p.x,zone.z+p.z)).toBeGreaterThan(p.y+38);
  }
});
