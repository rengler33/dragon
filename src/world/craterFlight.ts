import { craterHeight, type District } from './districts';
import { smoothstep } from './noise';

export const lakeEnd=400, mouth=740;
export const roof=(x:number,z:number)=>196-218*(x/210)**2+7*Math.cos(z/23+x/42);
export const ridge=(zone:District,x:number,z:number)=>Math.max(roof(x,z)+29,craterHeight(zone,x,z)+4)-smoothstep(180,210,Math.abs(x))*12;

type Position={x:number;y:number;z:number};

// Leave the channel floor to the terrain assist. Only the roof has two
// surfaces, so a rider may cross the same spot above or below the arch.
export function moveCaldera(s:Position,zone:District,dx:number,dy:number,dz:number){
  const x=s.x-zone.x,z=s.z-zone.z;
  let u=x+dx,v=z+dz,y=s.y+dy;
  const gap=Math.max(lakeEnd-z,z-mouth,0);
  const step=Math.hypot(dx,dy,dz);
  if(gap<90 && Math.abs(x)<212){
    const inward=(z>mouth && dz<0)||(z<lakeEnd && dz>0);
    if((gap===0 || inward) && Math.abs(x)<112 && s.y<roof(x,z)+12){
      const limit=72+gap*.5;
      u=Math.sign(u)*Math.min(Math.abs(u),Math.max(limit,Math.abs(u)-step*1.8));
      y=Math.min(y,Math.max(s.y-step*1.8,roof(u,v)-32+gap*.65));
    }else if(v>lakeEnd-22 && v<mouth+22){
      const top=ridge(zone,u,Math.max(lakeEnd,Math.min(mouth,v)))+18;
      if(inward && y<top){
        v=z;
        y=s.y+step;
      }else if(!gap) y=Math.max(y,top);
    }
  }
  s.x=zone.x+u;s.y=y;s.z=zone.z+v;
}

export function craterCamera(camera:Position,rider:Position,zone:District){
  const x=camera.x-zone.x,z=camera.z-zone.z;
  if(z<lakeEnd-4 || z>mouth+4 || Math.abs(x)>210)return;
  if(rider.y<202 && Math.abs(rider.x-zone.x)<112){
    const u=Math.max(-90,Math.min(90,x));
    camera.x=zone.x+u;
    camera.y=Math.min(camera.y,roof(u,z)-10);
  }else if(rider.z-zone.z<lakeEnd)camera.z=zone.z+lakeEnd-6;
  else if(rider.z-zone.z>mouth)camera.z=zone.z+mouth+6;
  else camera.y=Math.max(camera.y,ridge(zone,x,z)+6);
}
