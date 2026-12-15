import { expect, it } from 'vitest';
import { arrive, destinations } from '../src/game/destinations';
import { stepFlight } from '../src/game/flight';
import { layout } from '../src/world/districtLayout';
import { districts, nearestDistrict, riverBridges } from '../src/world/districts';
import { skirtIslands } from '../src/world/islands';
import { landmarkAt } from '../src/world/landmarks';
import { flightFloor, heightAt } from '../src/world/terrain';

it('reserves pagodas for river towns and anchors the bridges on dry banks',()=>{
  const river=districts.find(d=>d.kind==='river')!;
  for(const d of districts){
    expect(layout(d).some(p=>p.kind==='pagoda')).toBe(d.kind==='river');
  }
  for(const [x,z] of [[-1162,-1673],[1398,1911]]) expect(landmarkAt(x,z)).toBeNull();
  for(let i=-6;i<=6;i++){
    const town=nearestDistrict(river,16000*i,-4000);
    const lots=layout(town);
    expect(lots.filter(p=>p.kind==='pagoda')).toHaveLength(3);
    expect(lots.filter(p=>p.kind==='courtyard').length).toBeGreaterThan(10);
    for(const p of lots) if(p.kind!=='blossom'){
      expect(heightAt(town.x+p.x,town.z+p.z)).toBeCloseTo(6);
    }
    for(const b of riverBridges(town)){
      const x=town.x+b.x,z=town.z+b.z;
      expect(heightAt(x,z)).toBeLessThan(0);
      expect(flightFloor(x,z)).toBeGreaterThan(31);
      for(const side of [-1,1]) expect(heightAt(x+side*88,z)).toBeCloseTo(6);
    }
  }
});

it('can cruise through Lantern River from the jump menu',()=>{
  const state=arrive(destinations.find(d=>d.name==='Lantern River')!);
  for(let i=0;i<60*53;i++){
    stepFlight(state,{steerX:0,steerY:0,boost:0},1/60,flightFloor,skirtIslands);
    if(state.scraping) throw Error('Unexpected contact along the river');
  }
  expect(state.z).toBeLessThan(-4750);
  expect(state.x).toBeCloseTo(0);
});
