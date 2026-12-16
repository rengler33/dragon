import { hash01 } from './noise';
import { WORLD_SEED } from './seed';
import { FLIGHT } from "../game/flight";

type Position={x:number;y:number;z:number};

export function airshipCenter(x:number,z:number){
  const i=Math.round((x-2860)/26000),j=Math.round((z-2060)/26000);
  if(!i && !j)return {x:2860,z:2060};
  return {x:2860+i*26000+18000*(hash01(i,j+41,WORLD_SEED+111)-.5),
    z:2060+j*26000+18000*(hash01(i,j+41,WORLD_SEED+112)-.5)};
}

// The envelope's long axis is local +X. Its heading follows the oval's tangent.
export function airshipPose(x:number,z:number,time:number){
  const center=airshipCenter(x,z),a=time*.047;
  const sin=Math.sin(a),cos=Math.cos(a);
  return {x:center.x+430*sin,y:385+17*Math.sin(time*.22),z:center.z+300*cos,
    yaw:Math.atan2(300*sin,430*cos)};
}

// Capsule enclosing the fins, gas bag, propellers and suspended cabin.
// Each flight substep is at most a metre, so contact can slide along the
// surface even at full boost. A central hit glides up instead of stalling.
export function avoidAirship(p:Position,time:number,step:number,floor?:(x:number,z:number)=>number){
  if(Math.abs(p.y-385)>110) return;
  const center=airshipCenter(p.x,p.z);
  if(Math.abs(p.x-center.x)>620 || Math.abs(p.z-center.z)>490) return;
  const ship=airshipPose(p.x,p.z,time);
  const u=Math.cos(ship.yaw),v=-Math.sin(ship.yaw);
  const along=Math.max(-82,Math.min(64,(p.x-ship.x)*u+(p.z-ship.z)*v));
  const cx=ship.x+along*u,cy=ship.y-3,cz=ship.z+along*v;
  const x=p.x-cx,y=p.y-cy,z=p.z-cz;
  const distance=Math.hypot(x,y,z);
  const radius=step===0 && !floor?42:56; // The camera needs less room than outstretched wings.
  if(distance>=radius+(step?22:0)) return;
  const minimumY=floor?floor(p.x,p.z)+FLIGHT.minClearance:-Infinity;
  if(distance<.001){p.y=cy+radius;return;}
  const nx=x/distance,ny=y/distance,nz=z/distance;
  const blend=Math.min(1,(radius+22-distance)/22);
  const lift=step*blend*.72*(ny<-.15?-1:1);
  const offset=Math.max(0,radius-distance)-lift*ny;
  p.x+=nx*offset;
  p.z+=nz*offset;
  p.y+=ny*offset+lift;
  if(p.y<minimumY){
    // A cliff below the gondola leaves only a sideways escape.
    p.y=minimumY;
    const needed=Math.sqrt(Math.max(0,radius**2-(p.y-cy)**2));
    const horizontal=Math.hypot(x,z);
    p.x=cx+needed*(horizontal?x/horizontal:-v);
    p.z=cz+needed*(horizontal?z/horizontal:u);
  }
}
