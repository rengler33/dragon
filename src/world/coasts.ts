import { villageSlope } from './terraces';
import { climateBias } from './continents';
import type { District } from './districts';
import { hash01, simplex2, smoothstep } from './noise';

export const coasts=['karst','emerald','cliffs','glacier','basalt','atoll','terrace','ice'] as const;
export function coast(zone:District){
  // Offshore provinces inherit the climate of their continent.
  if(zone.z%16000===0){
    const cold=climateBias(zone.x,zone.z);
    return cold>.12?(zone.seed%2?'ice':'glacier'):cold<-.1?(zone.seed%2?'atoll':'karst')
      :coasts[zone.seed%coasts.length];
  }
  const i=Math.round((zone.x-12000)/16000),j=Math.round((zone.z-8000)/16000);
  return coasts[[0,1,4,5,6,2,3,7][(i+2*j)&7]];
}
export const arches=[{x:0,z:135},{x:-555,z:-485}];
export const coveGate={x:0,z:465};
const gates=[coveGate];
export const seaArches=(zone:District)=>zone.kind==='cove'?gates:arches;
export const hasArches=(zone:District)=>coast(zone)==='karst'||coast(zone)==='emerald';
export type Stack={x:number;z:number;r:number;h:number};
const cache=new WeakMap<District,Stack[]>();
export function stacks(zone:District){
  const cached=cache.get(zone);
  if(cached)return cached;
  const rand=(i:number,k:number)=>hash01(i,k,zone.seed+219);
  const list:Stack[]=[];
  for(const {x,z} of arches)for(const side of [-1,1])
    list.push({x:x+side*218,z,r:116,h:242+rand(z,side)*112});
  // A sheltered crescent east of the second passage. Its gap opens to
  // the west so the lagoon only comes into view after the first arch.
  if(hasArches(zone)) for(let i=0;i<11;i++){
    const a=-.85+i*.48;
    list.push({x:572+240*Math.sin(a),z:-411+218*Math.cos(a),r:81+rand(i,11)*28,h:110+rand(i,12)*149});
  }
  for(let i=0;i<185;i++){
    const x=rand(i,1)*2380-1190,z=rand(i,2)*2280-1140,r=48+rand(i,3)*116;
    if(Math.hypot(x,z)>1160 || Math.abs(x)<r+122 || Math.hypot(x-388,z-565)<r+205) continue;
    if(Math.hypot(x-572,z+411)<r+350 || Math.hypot(x-225,z-540)<r+168)continue;
    if(arches.some(a=>Math.abs(x-a.x)<r+128 && Math.abs(z-a.z)<r+290))continue;
    if(list.some(s=>(s.x-x)**2+(s.z-z)**2<(s.r+r+30)**2))continue;
    list.push({x,z,r,h:95+rand(i,4)*r*2.1});
  }
  cache.set(zone,list);
  return list;
}

// Keep the lantern above the water on a small, level headland, even
// where a fjord wall bends inland or the terraces change height.
export function beaconX(style:typeof coasts[number]){
  return style==='basalt'||style==='terrace'?148:136;
}

export function bayHeight(zone:District,x:number,z:number,r:number,wave:number){
  const elevation=coastalRelief(zone,x,z,r,wave);
  const style=coast(zone);
  if(style!=='cliffs' && style!=='glacier' && style!=='basalt' && style!=='terrace')return elevation;
  const distance=Math.hypot(x-beaconX(style),z-120);
  return elevation+(28-elevation)*smoothstep(79,31,distance);
}

function coastalRelief(zone:District,x:number,z:number,r:number,wave:number){
  const style=coast(zone),seed=zone.seed+327;
  const n=simplex2(x/160,z/145,seed),small=simplex2(x/45,z/51,seed+1);
  const bed=-34+wave*10+n*6;
  if(style==='atoll'){
    const reef=Math.abs(r-620-wave*78-n*27);
    return -13-34*smoothstep(700,1040,r)+(22+5*n+3*small)*smoothstep(145,55,reef)*smoothstep(60,240,Math.abs(x)+Math.max(0,-z));
  }
  if(style==='glacier'||style==='cliffs'){
    const glacial=style==='glacier';
    const bank=Math.abs(x+85*Math.sin(z/180+zone.phase))-230+45*n;
    const wall=smoothstep(-20,glacial?332:80,bank);
    return bed+wall*(glacial?445+142*wave+65*n:208+55*wave+26*n)+small*wall*11;
  }
  if(style==='terrace')return villageSlope(x,z,n,small,bed);
  if(style==='basalt'){
    const d=Math.hypot(x+440,z+134)+n*43;
    return bed+588*smoothstep(620,80,d)-165*smoothstep(150,60,d)+14*small;
  }
  const lagoon=Math.hypot(x-572,z+411);
  let h=style==='ice'?bed:bed+(bed*-1-6+2*n)*smoothstep(245,110,lagoon);
  for(const s of stacks(zone)){
    const dx=x-s.x,dz=z-s.z;
    if(Math.abs(dx)>s.r*1.8 || Math.abs(dz)>s.r*1.8)continue;
    const d=Math.hypot(dx,dz)/s.r+n*.12+small*.045;
    if(style==='ice'){
      h=Math.max(h,-23+(.3*s.h+17*n)*smoothstep(1.1,.77,d));
    }else{
      const shelf=6+small*2-68*smoothstep(1.08,1.62,d);
      const cliff=smoothstep(1.04,style==='karst'?.67:.33,d);
      h=Math.max(h,shelf+cliff*(s.h*(1-.25*d+.11*n)+10*small));
    }
  }
  return h;
}

export function archRoof(x:number,z:number){
  return 171-.0058*x*x+6*Math.sin(x/18+z/40)+4*Math.cos(z/14);
}
export function archTop(x:number,z:number){
  return 229+16*Math.sin(x/47)+14*Math.cos(z/32+x/23)-.0006*x*x;
}

type Position={x:number;y:number;z:number};
export function passArch(s:Position,zone:District,dx:number,dy:number,dz:number){
  for(const a of seaArches(zone)){
    const x=s.x-zone.x-a.x,z=s.z-zone.z-a.z;
    const span=a.x===0?83:151;
    if(Math.abs(x)>220 || Math.abs(z)>span+110)continue;
    const gap=Math.max(0,Math.abs(z)-span);
    const step=Math.hypot(dx,dy,dz);
    if(gap>0 && dz*z>=0)continue;
    if(Math.abs(x)<108 && s.y<archRoof(x,z)+12){
      const limit=65+gap*.38;
      const u=x+dx;
      s.x=zone.x+a.x+Math.sign(u)*Math.min(Math.abs(u),Math.max(limit,Math.abs(u)-1.9*step));
      s.y=Math.min(s.y+dy,Math.max(s.y-step*1.7,archRoof(x,z)-28+gap*.52));
      s.z+=dz;
    }else{
      const h=archTop(x,z)+30;
      s.x+=dx;
      if(gap>0 && s.y<h){s.y+=step;return true;}
      s.y=Math.max(s.y+dy,h);
      s.z+=dz;
    }
    return true;
  }
  return false;
}

export function archCamera(camera:Position,rider:Position,zone:District){
  for(const a of seaArches(zone)){
    const x=camera.x-zone.x-a.x,z=camera.z-zone.z-a.z;
    const span=a.x===0?83:151;
    if(Math.abs(x)>220 || Math.abs(z)>span)continue;
    const v=rider.z-zone.z-a.z;
    if(rider.y<190 && Math.abs(rider.x-zone.x-a.x)<103){
      const u=Math.max(-80,Math.min(80,x));
      camera.x=zone.x+a.x+u;
      camera.y=Math.min(camera.y,archRoof(u,z)-9);
    }else if(Math.abs(v)>span)camera.z=zone.z+a.z+Math.sign(v)*(span+4);
    else camera.y=Math.max(camera.y,archTop(x,z)+8);
  }
}
