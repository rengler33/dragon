import { expect,it } from 'vitest';
import { highBridge,palace } from '../src/world/elven';
import { arrive,destinations } from '../src/game/destinations';
import { stepFlight } from '../src/game/flight';
import { flightFloor } from '../src/world/terrain';
import { skirtIslands } from '../src/world/islands';
import { districts } from '../src/world/districts';
import { layout } from '../src/world/districtLayout';

it('keeps all three palace silhouettes inside the steering volumes',()=>{
  const zone=districts.find(d=>d.kind==='spire')!;
  const sites=layout(zone).filter(p=>p.kind==='tower');
  for(const variant of new Set(sites.map(s=>s.variant))){
    const site=sites.find(s=>s.variant===variant)!;
    const model=palace(variant);
    const pos=model.geometry.getAttribute('position');
    let top=-Infinity,radius=0;
    for(let i=0;i<pos.count;i++){
      top=Math.max(top,pos.getY(i));
      radius=Math.max(radius,Math.hypot(pos.getX(i),pos.getZ(i)));
    }
    expect(top*site.scale).toBeLessThanOrEqual(site.height);
    expect(radius*site.scale).toBeLessThanOrEqual(site.radius);
    model.geometry.dispose();
  }
});

it('flies straight from the Elven jump point beneath both spans',()=>{
  const state=arrive(destinations.find(d=>d.name==='Elven Valley')!);
  const bridge=highBridge();
  const pos=bridge.geometry.getAttribute('position');
  let clearance=Infinity;
  for(let i=0;i<pos.count;i++) if(Math.abs(pos.getX(i))<30) clearance=Math.min(clearance,pos.getY(i));
  expect(clearance).toBeLessThan(245);
  for(let i=0;i<60*45;i++){
    stepFlight(state,{steerX:0,steerY:0,boost:0},1/60,flightFloor,skirtIslands);
    if(Math.abs(state.z+3670)<30 || Math.abs(state.z+4385)<30){
      expect(Math.abs(state.x-4000)).toBeLessThan(10);
      expect(state.y+14).toBeLessThan(clearance);
    }
  }
  expect(state.z).toBeLessThan(-4420);
  bridge.geometry.dispose();
});
