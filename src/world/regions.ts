import { railDistance } from './railway';
import { districtAt } from './districts';
import { climateAt } from './climate';
import { hash01, smoothstep } from './noise';
import { craterDistance } from './volcanic';

// Offset from the volcanic grid so the two special regions never overlap.
export function gardenCenter(x:number,z:number) {
  return {x:16000*Math.round(x/16000),z:5200+16000*Math.round((z-5200)/16000)};
}

export function gardenDistance(x:number,z:number) {
  const c=gardenCenter(x,z);
  return Math.hypot(x-c.x,z-c.z);
}

export function gardenAt(x:number,z:number) {
  return smoothstep(1690,980,gardenDistance(x,z));
}

export function gardenHeight(x:number,z:number,base:number) {
  const g=gardenAt(x,z);
  if(!g) return base;
  const c=gardenCenter(x,z);
  const r=Math.hypot(x-c.x,z-c.z);
  const shore=c.x===0 && c.z===5200 ? 0 : (hash01(c.x,c.z,543)-.5)*205;
  const lake=-12+67*smoothstep(560+shore,1020+shore,r)+9*Math.sin(x/94)*Math.cos(z/113);
  return base+(lake-base)*g;
}

// Test the footprint, not the region's origin. A cave or canopy may extend
// hundreds of metres past the anchor used to stream it.
export function wildZone(x:number,z:number,margin=0) {
  return protectedTerrain(x,z,margin) || railDistance(x,z,margin)<20+margin;
}

// Roads can pass beneath the raised railway.
export function protectedTerrain(x:number,z:number,margin:number) {
  return (districtAt(x,z)?.r??Infinity)<1120+margin || craterDistance(x,z)<1900+margin || gardenDistance(x,z)<1370+margin;
}

export function regionAt(x:number,z:number) {
  if(craterDistance(x,z)<1900) return 'volcano';
  if(gardenDistance(x,z)<1370) return 'glass';
  const climate=climateAt(x,z);
  if(climate< -0.5) return 'desert';
  if(climate>0.55) return 'alpine';
  return 'meadow';
}
