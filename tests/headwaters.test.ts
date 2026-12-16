import {it,expect} from 'vitest';
import {headwaters} from '../src/world/waterfalls';
import {lakeAxis,waterLevel, type Waterway} from '../src/world/expeditions';
import {flightFloor,heightAt} from '../src/world/terrain';

it('feeds ordinary carved rivers from upland tributaries and lower springs',()=>{
  const streams=[];
  for(let i=-40;i<40;i++)for(let j=-40;j<40;j++)streams.push(...headwaters(i,j));
  expect(streams.some(s=>s[0].y>250)).toBe(true);
  expect(streams.some(s=>s[0].y<75)).toBe(true);
  for(const s of streams){
    expect(s.at(-1)!.y).toBe(0);
    for(let i=1;i<s.length;i++)expect(s[i].y).toBeLessThan(s[i-1].y);
  }
});

const waterways:[Waterway,number,number][]=[
  ['torrent',-28000,-32000],['karstlakes',36000,-16000],['falls',-28000,-16000]
];
it.each(waterways)('keeps the %s headwater submerged, descending and clear for low flight',(kind,x,z)=>{
  let level=Infinity;
  for(let v=-735;v<580;v+=4){
    const u=kind==='karstlakes'?lakeAxis(v,0):59*Math.sin(v/107)*Math.min(1,Math.max(0,(-v-260)/259));
    const h=waterLevel(kind,u,v,0);
    expect(h).toBeLessThanOrEqual(level);
    expect(flightFloor(x+u,z+v)).toBeGreaterThanOrEqual(h-.01);
    if(v< -250)expect(heightAt(x+u,z+v)).toBeLessThan(h);
    level=h;
  }
  expect(level).toBeLessThanOrEqual(0);
  expect(heightAt(x,z-835)).toBeGreaterThan(waterLevel(kind,0,-835,0));
});
