import { Group } from 'three';
import { Dragon } from './dragon';
import type { FlightState } from './flight';
import { roster, type Breed } from './roster';
import { caveAt, TUNNEL } from '../world/discoveries';
import { islandsAt } from '../world/islands';
import { smoothstep } from '../world/noise';
import { flightFloor } from '../world/terrain';

export const PASS_SECONDS = 13;
export const restTime = (roll: number) => 100 + 80*roll;

function clearHeight(x: number,z: number) {
  let y = flightFloor(x,z)+26;
  const cave = caveAt(x,z);
  if (cave && Math.abs(x-cave.x)<TUNNEL.width+56 && Math.abs(z-cave.z)<TUNNEL.halfLength+50) {
    y = Math.max(y,cave.y+TUNNEL.height+54);
  }
  for (const rock of islandsAt(x,z)) {
    if (Math.hypot(x-rock.x,z-rock.z)<rock.radius+32) y = Math.max(y,rock.y+51);
  }
  return y;
}

// Plan a world-space crossing, so the visitor carries on if the player turns.
export function planPass(s: FlightState, side: number) {
  const rightX=Math.cos(s.yaw), rightZ=-Math.sin(s.yaw);
  const forwardX=rightZ, forwardZ=-rightX;
  const crossing=5;
  const across=side*39;
  const forward=s.speed-11;
  const vx=across*rightX+forward*forwardX, vz=across*rightZ+forward*forwardZ;
  const x=s.x+forwardX*(57+11*crossing)-rightX*across*crossing;
  const z=s.z+forwardZ*(57+11*crossing)-rightZ*across*crossing;
  let y=s.y+12;
  // Wait for open sky if a peak or a floating island would hide the visitor.
  const steps=Math.ceil(Math.hypot(vx,vz)*PASS_SECONDS/16);
  for (let i=0;i<=steps;i++) {
    const t=i*PASS_SECONDS/steps;
    y=Math.max(y,clearHeight(x+t*vx,z+t*vz));
    if (y>s.y+35) return null;
  }
  return {x,y,z,vx,vz,yaw:Math.atan2(-vx,-vz),side};
}

export class Flyby {
  readonly group = new Group();
  private wait = 65 + Math.random()*30;
  private elapsed = 0;
  private path: ReturnType<typeof planPass> = null;
  private visitor?: Dragon;

  update(dt: number, s: FlightState, current: Breed) {
    if (!this.path) {
      this.wait -= dt;
      if (this.wait>0) return;
      this.path=planPass(s,Math.random()<0.5 ? 1 : -1);
      if (!this.path) {
        this.wait=6;
        return;
      }
      const choices=roster.filter(b=>b!==current);
      this.visitor=new Dragon(choices[Math.floor(Math.random()*choices.length)],false);
      this.group.add(this.visitor.group);
      this.elapsed=0;
    }
    const d=this.visitor!;
    const p=this.path;
    const t=this.elapsed+=dt;
    const rise=smoothstep(5,12,t);
    d.group.position.set(p.x+p.vx*t,p.y+rise*55,p.z+p.vz*t);
    d.group.rotation.set(rise*0.19,p.yaw,p.side*0.23*Math.sin(t*0.8),'YXZ');
    d.group.scale.setScalar(1.34*smoothstep(0,1,t)*smoothstep(PASS_SECONDS,11,t));
    d.animate(dt,rise,0,0.3);
    if (t>=PASS_SECONDS) {
      this.group.remove(d.group);
      d.dispose();
      this.visitor=undefined;
      this.path=null;
      this.wait=restTime(Math.random());
    }
  }
}
