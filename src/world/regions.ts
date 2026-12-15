import { districtAt, trackAt } from './districts';
import { climateAt } from './climate';
import { smoothstep } from './noise';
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
  const r=gardenDistance(x,z);
  const lake=-12+67*smoothstep(560,1020,r)+9*Math.sin(x/94)*Math.cos(z/113);
  return base+(lake-base)*g;
}

// Test the footprint, not the region's origin. A cave or canopy may extend
// hundreds of metres past the anchor used to stream it.
export function wildZone(x:number,z:number,margin=0) {
  return (districtAt(x,z)?.r??Infinity)<1120+margin || trackAt(x,z)<1.28+margin/308 || craterDistance(x,z)<1900+margin || gardenDistance(x,z)<1370+margin;
}

export function regionAt(x:number,z:number) {
  if(craterDistance(x,z)<1900) return 'volcano';
  if(gardenDistance(x,z)<1370) return 'glass';
  const climate=climateAt(x,z);
  if(climate< -0.5) return 'desert';
  if(climate>0.55) return 'alpine';
  return 'meadow';
}
