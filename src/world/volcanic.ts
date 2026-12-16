import { specialCenter } from './districts';
import { hash01, simplex2, smoothstep } from './noise';
import { WORLD_SEED } from './seed';

// The eruption and terrain use the same summit and vent dimensions.
export function volcanoProfile(center:{x:number;z:number}){
  const {x,z}=center;
  if(x===-5300 && z===0) return {height:365,width:920,vent:1,spurs:0};
  return {height:270+hash01(x,z,WORLD_SEED+812)*215,
    width:780+hash01(x,z,WORLD_SEED+813)*335,
    vent:.74+hash01(x,z,WORLD_SEED+814)*.62,
    spurs:2+Math.floor(hash01(x,z,WORLD_SEED+815)*5)};
}
export function volcanoCenter(x:number,z:number) {
  return specialCenter('volcano',x,z);
}

export function craterDistance(x:number,z:number) {
  const center=volcanoCenter(x,z);
  return Math.hypot(x-center.x,z-center.z);
}

export function heatAt(x:number,z:number) {
  const t=smoothstep(1900,1100,craterDistance(x,z));
  return t===0 || t===1 ? t : t+t*(1-t)*simplex2(x/620,z/620,WORLD_SEED+844);
}

export function volcanicHeight(x:number,z:number,base:number) {
  const r=craterDistance(x,z);
  if (r>=1900) return base;
  const ridge=1-Math.abs(simplex2(x/510,z/510,WORLD_SEED+843));
  const c=volcanoCenter(x,z);
  const {height,width,vent,spurs}=volcanoProfile(c);
  const angle=spurs?Math.atan2(z-c.z,x-c.x):0;
  const folded=width+90*Math.sin(angle*spurs);
  const cone=height*smoothstep(folded,158*vent,r)-73*smoothstep(190*vent,88*vent,r);
  const rock=63+cone+ridge*ridge*36*smoothstep(110,380,r);
  return base+(rock-base)*heatAt(x,z);
}

export function lavaAt(x:number,z:number) {
  const r=craterDistance(x,z);
  const crack=Math.abs(simplex2(x/385,z/385,WORLD_SEED+844));
  const vent=r<170?volcanoProfile(volcanoCenter(x,z)).vent:1;
  return Math.max(smoothstep(122*vent,94*vent,r),smoothstep(0.105,0.015,crack)*smoothstep(120,190,r));
}
