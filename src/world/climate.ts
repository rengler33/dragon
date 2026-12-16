import { climateBias } from './continents';
import { WORLD_SEED } from './seed';
import { clamp01, simplex2, smoothstep, fbm } from './noise';

export const CLOUD_BASE = 1420;
export const SNOW_LINE = 445;
const SEED = WORLD_SEED + 7300;

// Signed climate field: -1 is the heart of a desert, +1 a high alpine range.
// The first two biomes have fixed approaches. Beyond them the terrain follows
// the same continuous large-scale noise field in every direction.
export function climateAt(x: number, z: number): number {
  const d2 = x*x + z*z;
  if (d2 < 3400**2) return 0;
  const field = fbm(x/10400,z/10400,2,SEED)+smoothstep(9800,16000,Math.sqrt(d2))*climateBias(x,z);
  const wild = Math.sign(field)*smoothstep(0.265,0.69,Math.abs(field));
  if (d2 >= 9800**2) return wild;
  const north = smoothstep(3260,1020,Math.hypot(x,z+6700));
  const east = smoothstep(3260,1020,Math.hypot(x-6700,z));
  const blend = smoothstep(3800,9800,Math.sqrt(d2));
  return north-east + (1-north-east)*blend*wild;
}

export function climateHeight(x: number,z: number,ground: number,climate=climateAt(x,z)): number {
  if (climate===0) return ground;
  if (climate<0) {
    // Wind shapes the sand into long ripples between red sandstone mesas.
    const wave = simplex2(x/580,z/235+0.18*simplex2(x/420,z/480,SEED+1),SEED+2);
    const rock = simplex2(x/1100,z/920,SEED+3);
    // Mesas stand in two sheer steps above the sand.
    const mesa = 58*smoothstep(0.3,0.4,rock)+56*smoothstep(0.52,0.6,rock);
    const dunes = 31+16*wave+6*wave*wave+mesa+0.19*ground;
    return ground + (dunes-ground)*-climate;
  }
  // A high, rolling base. The ranges in relief.ts stand on top of it.
  const spur = 1-Math.abs(simplex2(x/990,z/990,SEED+5));
  const range = 262+52*spur+0.5*ground;
  return ground + (range-ground)*climate;
}

// Accumulation belongs to the ground, independent of the weather at flight
// altitude. The coldest ranges carry snow farther down sheltered slopes.
export function groundTint(x:number,z:number){
  return clamp01(fbm(x/300,z/300,2,WORLD_SEED+404)*.5+.5);
}

export function snowCover(climate:number,h:number,ny:number,tint:number){
  const alpine=smoothstep(.05,.49,climate);
  const cold=smoothstep(.6,1,climate);
  const line=400+alpine*(SNOW_LINE-400+(tint-.5)*102)-90*cold;
  return smoothstep(line-32,line+46,h)*smoothstep(.58,.87,ny)*smoothstep(-.42,0,climate);
}

export function snowfall(climate:number, altitude:number) {
  return smoothstep(0.22,0.73,climate)*smoothstep(315,SNOW_LINE+35,altitude)
    *smoothstep(CLOUD_BASE,CLOUD_BASE-180,altitude);
}
