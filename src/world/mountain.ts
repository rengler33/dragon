import { clearRoots } from './tidewater';
import { clearWindows } from './sandstone';
import { archCamera, hasArches } from './coasts';
import { craterCamera } from './craterFlight';
import { districtAt, type District } from './districts';
import { smoothstep } from './noise';

export const portal=600;
export const mountainRadius=680;

// Three vaulted chambers connected by narrower cut-stone passages.
export function vault(zone:District,z:number){
  const bay=Math.cos(z*Math.PI/400)**2;
  const scale=1+.13*Math.sin(zone.phase+z/177);
  return {width:100+bay*136*scale, height:193+bay*122*scale};
}
export function summit(zone:District,x:number,z:number){
  const flank=Math.abs(x)/mountainRadius;
  const crest=1-smoothstep(0,portal,Math.abs(z));
  const ridges=Math.sin(x/49+zone.phase+Math.cos(z/91))*Math.cos(z/61)+.47*Math.sin(x/23-z/41);
  return (388+crest*240+62*ridges)*(1-flank**1.6);
}

// The cut gatehouse gives way to folded rock on either side.
export function apron(zone:District,x:number){
  return smoothstep(185,315,Math.abs(x))*(160+53*Math.cos(x/44+zone.phase)+23*Math.sin(x/21));
}

type Position={x:number;y:number;z:number};
export function inHalls(p:Position){
  const d=districtAt(p.x,p.z);
  if(d?.zone.kind!=='forge'||Math.abs(d.dz)>portal) return false;
  const room=vault(d.zone,d.dz);
  return Math.abs(d.dx)<room.width && p.y<room.height;
}

// A single terrain height cannot describe a roof a rider can pass both
// above and below. Choose the inside/outside path from the previous position.
export function moveMountain(p:Position,zone:District,dx:number,dy:number,dz:number){
  const x=p.x-zone.x,z=p.z-zone.z;
  let u=x+dx,y=p.y+dy,v=z+dz;
  const step=Math.hypot(dx,dy,dz),end=Math.abs(z)-portal;
  const room=vault(zone,z);
  const inside=end<=0 && Math.abs(x)<room.width && p.y<room.height;
  const entering=end>0 && end<150 && z*dz<0 && Math.abs(x)<116 && p.y<202;
  if(inside || entering){
    // The usable gallery opens out between the piers. Ease back towards
    // the centre before the next doorway, including in reverse.
    const next=vault(zone,v);
    const extra=inside?0:Math.max(0,end-44);
    const width=40+.50*(next.width-100)+extra*.55;
    const cap=132+Math.min(32,.55*(next.height-193))+extra*.54;
    const pull=(n:number,limit:number)=>Math.min(n,Math.max(limit,n-step*1.7));
    u=Math.sign(u)*pull(Math.abs(u),width);
    y=Math.max(39,pull(y,cap));
    if(entering && end<49 && (Math.abs(u)>55 || y>143)) v=z;
  }else if(Math.abs(u)<mountainRadius+20 && Math.abs(v)<portal+Math.max(42,apron(zone,u)+24)){
    // Glide up the rocky slopes. A low approach beside a gate slides along
    // the facade while climbing, leaving the rider free to turn away.
    const ramp=apron(zone,u);
    const outside=Math.max(0,Math.abs(v)-portal);
    const slope=ramp>42?Math.max(0,1-Math.max(0,outside-24)/ramp):1;
    const floor=summit(zone,u,Math.max(-portal,Math.min(portal,v)))*slope+24;
    if(y<floor){
      if(end>0 && ramp<=42 && z*dz<0){
        v=z;
        y=p.y+step*.85;
      }else if(end<=0 || ramp>42) y=Math.max(y,floor);
    }
  }
  p.x=zone.x+u; p.y=y; p.z=zone.z+v;
}

export function keepCameraClear(camera:Position,rider:Position){
  const d=districtAt(rider.x,rider.z);
  if(d?.zone.kind==='lagoon')return clearRoots(camera,d.zone,5);
  if(d?.zone.kind==='windows')return clearWindows(camera,d.zone,4);
  if((d?.zone.kind==='cove' || (d?.zone.kind==='bay' && hasArches(d.zone))))return archCamera(camera,rider,d.zone);
  if(d?.zone.kind==='caldera')return craterCamera(camera,rider,d.zone);
  if(d?.zone.kind!=='forge') return;
  const z=camera.z-d.zone.z,x=camera.x-d.zone.x;
  if(Math.abs(z)>portal+18 || Math.abs(x)>mountainRadius)return;
  const room=vault(d.zone,z);
  if(inHalls(rider) || (Math.abs(d.dz)>portal && Math.abs(d.dx)<80 && rider.y<160)){
    const limit=room.width-49;
    camera.x=d.zone.x+Math.max(-limit,Math.min(limit,x));
    camera.y=Math.min(camera.y,Math.min(179,room.height-38));
  }else if(Math.abs(d.dz)>portal){
    camera.z=d.zone.z+Math.sign(d.dz)*(portal+19);
  }else camera.y=Math.max(camera.y,summit(d.zone,x,z)+12);
}
