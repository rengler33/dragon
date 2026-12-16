import { landmarkAt } from '../src/world/landmarks';
import { expect, it } from 'vitest';
import { climateAt, CLOUD_BASE, snowfall, snowCover } from '../src/world/climate';
import { flightFloor, forestAt, groundAt } from '../src/world/terrain';
import { createFlightState, FLIGHT, stepFlight } from '../src/game/flight';
import { skirtIslands } from '../src/world/islands';
import { buildChunkData, CHUNK_VERTS } from '../src/world/chunkData';

it('keeps home temperate, with a snowy range to the north and dry dunes to the east', () => {
  expect(climateAt(0,375)).toBe(0);
  expect(climateAt(0,-3100)).toBe(0);
  expect(climateAt(0,-6700)).toBe(1);
  expect(climateAt(6700,0)).toBe(-1);
  expect(forestAt(6700,0)).toBe(0);
  expect(groundAt(0,-6700)).toBeGreaterThan(400);
  expect(CLOUD_BASE).toBeGreaterThanOrEqual(1350);
  expect(FLIGHT.ceiling).toBeLessThan(CLOUD_BASE-50);
});

it('fades snow in at altitude only in the alpine zone', () => {
  expect(snowfall(1,270)).toBe(0);
  expect(snowfall(1,380)).toBeGreaterThan(0);
  expect(snowfall(1,380)).toBeLessThan(1);
  expect(snowfall(1,750)).toBe(1);
  expect(snowfall(0,750)).toBe(0);
  expect(snowfall(-1,750)).toBe(0);
});

it('matches the terrain and colours at desert and alpine chunk boundaries', () => {
  for (const [x,z] of [[0,-23],[25,1],[17,0],[-1,-18]]) {
    const left=buildChunkData(x,z), right=buildChunkData(x+1,z);
    for(let j=0;j<CHUNK_VERTS;j++) {
      const k=j*CHUNK_VERTS*3, last=k+(CHUNK_VERTS-1)*3;
      expect(left.positions[last+1]).toBe(right.positions[k+1]);
      expect(left.colors.slice(last,last+3)).toEqual(right.colors.slice(k,k+3));
    }
  }
});

it('can cross both zones at full travel speed even when diving', () => {
  for (const yaw of [0,-Math.PI/2]) for (const steerY of [0,-1]) {
    const s=createFlightState(0,147,375,yaw);
    let highest=0, scraped=0;
    for(let k=0;k<85*60;k++) {
      stepFlight(s,{steerX:0,steerY,boost:1,fastTravel:true},1/60,flightFloor,skirtIslands);
      highest=Math.max(highest,s.y);
      if (s.scraping) scraped++;
    }
    expect(scraped).toBe(0);
    expect(highest).toBeLessThan(FLIGHT.ceiling);
    if (yaw===0) {
      expect(highest).toBeGreaterThan(750);
      expect(s.z).toBeLessThan(-11000);
    } else expect(s.x).toBeGreaterThan(11000);
  }
});

it('holds snow on cold shelves while leaving cliffs and low valleys exposed', () => {
  expect(snowCover(1,410,1,.5)).toBe(1);
  expect(snowCover(.55,410,1,.5)).toBeLessThan(.1);
  expect(snowCover(1,760,.5,.5)).toBe(0);
  expect(snowCover(1,270,1,.5)).toBe(0);
});

it('keeps snowfolk off alpine shores and foothills and on continuous high snow', () => {
  for(const [cx,cz] of [[-11,-40],[-13,-39],[-6,-31],[39,-10],[-1,0]]){
    expect(landmarkAt(cx*256,cz*256)?.kind).not.toBe('snowfolk');
  }
  const site=landmarkAt(-256,-25*256)!;
  expect(site.kind).toBe('snowfolk');
  const {positions,normals,colors}=buildChunkData(-1,-25);
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i]-256,z=positions[i+2]-25*256;
    if(Math.hypot(x-site.x,z-site.z)>56) continue;
    expect(normals[i+1]).toBeGreaterThan(.8);
    expect(colors[i+2]).toBeGreaterThan(.85);
    expect(colors[i]).toBeGreaterThan(.55);
  }
});
