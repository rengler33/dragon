import { smoothstep } from './noise';

// One fixed geography per 16 km square. The transition lies entirely within
// its 4 km cell, keeping height queries cheap in ordinary country.
export const districts=[
  {kind:'marsh',x:-4000,z:-4000,sky:0xaccdb4,ground:[0.105,0.25,0.108]},
  {kind:'spire',x:4000,z:-4000,sky:0xffdfc8,ground:[0.18,0.35,0.16]},
  {kind:'chimneys',x:-4000,z:4000,sky:0xffc890,ground:[0.69,0.31,0.15]},
  {kind:'surf',x:4000,z:4000,sky:0x9ecdec,ground:[0.06,0.29,0.42]},
  {kind:'salt',x:8000,z:-4000,sky:0xf3b9cf,ground:[0.94,0.75,0.69]},
] as const;
export type District=typeof districts[number];

export function districtAt(x:number,z:number){
  const i=Math.round(x/4000),j=Math.round(z/4000);
  if(!(j&1)) return;
  const index=(j&3)===3 ? [ -1,1,4,0 ][i&3] : [-1,3,-1,2][i&3];
  if(index<0) return;
  const dx=x-4000*i,dz=z-4000*j;
  if(dx*dx+dz*dz>=1650**2) return;
  const r=Math.sqrt(dx*dx+dz*dz);
  return {zone:districts[index],dx,dz,r,weight:smoothstep(1650,920,r)};
}

export function districtHeight(x:number,z:number,base:number){
  const d=districtAt(x,z);
  if(!d) return base;
  const {dx:u,dz:v,r,zone,weight}=d;
  const wave=Math.sin(u/78+Math.cos(v/96))*Math.cos(v/112);
  let h:number;
  switch(zone.kind){
    case 'marsh': h=-1.8+5*wave+2*Math.sin(v/43+u/52); break;
    case 'spire': h=28+Math.min(1,Math.abs(u)/410)*(95+41*wave)+16*Math.sin(v/175);break;
    case 'chimneys': h=66+wave*28+35*Math.sin(u/235);break;
    case 'surf': h=-27+smoothstep(610,940,r)*(52+41*wave);break;
    case 'salt': h=-2+smoothstep(410,740,r)*9+2.7*Math.sin(r/39+wave*2);break;
  }
  return base+(h-base)*weight;
}

export function railCenter(x:number,z:number){
  return {x:16000*Math.round((x+2450)/16000)-2450,z:16000*Math.round((z-1500)/16000)+1500};
}
export function trackAt(x:number,z:number){
  const c=railCenter(x,z),dx=x-c.x,dz=z-c.z;
  if(Math.abs(dx)>1100||Math.abs(dz)>1100) return Infinity;
  return Math.hypot(dx/465,dz/308);
}
