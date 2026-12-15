import { simplex2, smoothstep } from './noise';
import { WORLD_SEED } from './seed';

export const CRATER_HEIGHT=63+365-73;
export function volcanoCenter(x:number,z:number) {
  return {x:16000*Math.round((x+5300)/16000)-5300,z:16000*Math.round(z/16000)};
}

export function craterDistance(x:number,z:number) {
  const center=volcanoCenter(x,z);
  return Math.hypot(x-center.x,z-center.z);
}

export function heatAt(x:number,z:number) {
  return smoothstep(1900,1100,craterDistance(x,z));
}

export function volcanicHeight(x:number,z:number,base:number) {
  const r=craterDistance(x,z);
  if (r>=1900) return base;
  const ridge=1-Math.abs(simplex2(x/510,z/510,WORLD_SEED+843));
  const cone=365*smoothstep(920,158,r)-73*smoothstep(190,88,r);
  const rock=63+cone+ridge*ridge*36*smoothstep(110,380,r);
  return base+(rock-base)*smoothstep(1900,1100,r);
}

export function lavaAt(x:number,z:number) {
  const r=craterDistance(x,z);
  const crack=Math.abs(simplex2(x/385,z/385,WORLD_SEED+844));
  return Math.max(smoothstep(122,94,r),smoothstep(0.105,0.015,crack)*smoothstep(120,190,r));
}
