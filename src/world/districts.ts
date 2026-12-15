import { WORLD_SEED } from './seed';
import { hash2, hash01, smoothstep } from './noise';

// Each 16 km square has the same set of destinations. The transition lies entirely within
// its 4 km cell, keeping height queries cheap in ordinary country.
const types=[
  {kind:'marsh',x:-4000,z:-4000,sky:0xaccdb4,ground:[0.105,0.25,0.108]},
  {kind:'spire',x:4000,z:-4000,sky:0xffdfc8,ground:[0.18,0.35,0.16]},
  {kind:'chimneys',x:-4000,z:4000,sky:0xffc890,ground:[0.69,0.31,0.15]},
  {kind:'surf',x:4000,z:4000,sky:0x9ecdec,ground:[0.06,0.29,0.42]},
  {kind:'salt',x:8000,z:-4000,sky:0xf3b9cf,ground:[0.94,0.75,0.69]},
  {kind:'river',x:0,z:-4000,sky:0xffdfc1,ground:[0.19,0.36,0.12]},
] as const;
type Template=typeof types[number];
export type District=Omit<Template,'x'|'z'> & {
  x:number; z:number; seed:number; phase:number; stretch:number; width:number;
};
export const districts:District[]=types.map(t=>({...t,seed:0,phase:0,stretch:1,width:1}));

// Keep the original destinations intact. Distant copies are identified by
// their actual centres, independent of worker, travel order and cache history.
const recent=new Map<number,District>();
function instance(index:number,i:number,j:number){
  const base=districts[index],x=i*4000,z=j*4000;
  if(x===base.x && z===base.z) return base;
  const key=i*8388608+j;
  let zone=recent.get(key);
  if(!zone){
    const seed=hash2(i,j,WORLD_SEED+5011)||1;
    zone={...base,x,z,seed,phase:hash01(0,1,seed)*6.28,
      stretch:.63+.88*hash01(0,2,seed),width:.76+.56*hash01(0,3,seed)};
    if(recent.size>=32) recent.delete(recent.keys().next().value!);
    recent.set(key,zone);
  }
  return zone;
}

export function nearestDistrict(base:District,x:number,z:number){
  const i=base.x/4000+4*Math.round((x-base.x)/16000);
  const j=base.z/4000+4*Math.round((z-base.z)/16000);
  return instance(districts.findIndex(t=>t.kind===base.kind),i,j);
}


export function districtAt(x:number,z:number){
  const i=Math.round(x/4000),j=Math.round(z/4000);
  if(!(j&1)) return;
  const index=(j&3)===3 ? [5,1,4,0][i&3] : [-1,3,-1,2][i&3];
  if(index<0) return;
  const dx=x-4000*i,dz=z-4000*j;
  if(dx*dx+dz*dz>=1650**2) return;
  const r=Math.sqrt(dx*dx+dz*dz);
  return {zone:instance(index,i,j),dx,dz,r,weight:smoothstep(1650,920,r)};
}

// Town coordinates run along the water, with a level strip on each bank.
export function riverBend(zone:District,z:number){
  return 26*Math.sin(z/218+zone.phase)+10*Math.sin(z/122-zone.phase);
}

export function riverBridges(zone:District){
  const gap=340+48*Math.sin(zone.phase);
  return [-gap,0,gap].map(z=>({x:riverBend(zone,z),z}));
}

export function districtHeight(x:number,z:number,base:number){
  const d=districtAt(x,z);
  if(!d) return base;
  const {dx,dz,r,zone,weight}=d;
  const {phase,stretch,width}=zone;
  const u=dx/width+phase*63, v=dz/stretch-phase*94;
  const shore=zone.seed ? r*(1+.14*Math.sin(dx/211+phase)*Math.cos(dz/174))+55*(width-1) : r;
  const wave=Math.sin(u/78+Math.cos(v/96))*Math.cos(v/112);
  let h:number;
  switch(zone.kind){
    case 'river': {
      const bank=Math.abs(dx-riverBend(zone,dz));
      const peaks=(.5+.5*Math.sin(u/69+Math.cos(v/88))*Math.cos(v/91))**3;
      h=-9+15*smoothstep(54,80,bank)
        +smoothstep(310,510,bank)*(32+wave*28+peaks*315);
      break;
    }
    case 'marsh': h=-1.8+(width-1)*6+5*wave+2*Math.sin(v/43+u/52); break;
    case 'spire': h=28+Math.min(1,Math.abs(dx)/(410*width))*(95*stretch+41*wave)+16*Math.sin(v/175);break;
    case 'chimneys': h=66+wave*28+35*Math.sin(u/235);break;
    case 'surf': h=-27+smoothstep(610,940,shore)*(52+41*wave);break;
    case 'salt': h=-2+smoothstep(410,740,shore)*9+2.7*Math.sin(shore/(39*stretch)+wave*2);break;
  }
  return base+(h-base)*weight;
}
