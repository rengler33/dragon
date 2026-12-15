import { rockFloor } from './outcrops';
import { gardenAt, gardenHeight, wildZone } from './regions';
import { landmarkAt } from './landmarks';
import { heatAt, volcanicHeight } from './volcanic';
import { climateAt, climateHeight } from './climate';
import { boatAt } from './boats';
import { roadDistance } from './roads';
import { fbm, hash01, smoothstep } from './noise';

import { WORLD_SEED } from './seed';
export { WORLD_SEED };

export const WATER_LEVEL = 0;

/** Height of the meadow around the start point. */
const HOME_HEIGHT = 14;
const HOME_INNER_RADIUS = 250;
const HOME_OUTER_RADIUS = 1300;

/**
 * Terrain height in metres at a world position. Pure function of (x, z):
 * this is what makes the infinite world consistent.
 */
function naturalHeight(x: number, z: number): number {
  const continent = fbm(x / 5000, z / 5000, 3, WORLD_SEED);
  const hills = fbm(x / 800, z / 800, 3, WORLD_SEED + 101);
  const detail = fbm(x / 120, z / 120, 2, WORLD_SEED + 202);
  // Ridged noise makes mountain ranges. Kept to few octaves so the slopes stay
  // rounded and storybook-like, and gentle enough for the flight assist to climb.
  const ridge = 1 - Math.abs(fbm(x / 4500, z / 4500, 2, WORLD_SEED + 303));
  const mountains = smoothstep(-0.1, 0.6, continent) * ridge * ridge * 290;

  const wild = 18 + continent * 45 + hills * 32 + detail * 3 + mountains;

  // The start area is always a gentle meadow, blended into the wild terrain.
  const home = HOME_HEIGHT + hills * 5 + detail * 1.5;
  const k = smoothstep(HOME_INNER_RADIUS, HOME_OUTER_RADIUS, Math.sqrt(x * x + z * z));
  const meadow = smoothstep(210, 340, Math.hypot(x, z - 375));
  const base = climateHeight(x,z,home + (wild - home) * k * meadow);
  const lake = smoothstep(1,0.64,Math.hypot((x-380)/118,(z-42)/115));
  return gardenHeight(x,z,volcanicHeight(x,z,base-(base+15)*lake));
}

/** The surface a flyer must stay above: terrain, or the water where it is deeper. */
export function groundAt(x: number, z: number): number {
  const h = heightAt(x, z);
  return h > WATER_LEVEL ? h : WATER_LEVEL;
}

// Every region has a sheltered interior. All changes to terrain and flight
// clearance fade to zero before the region boundary.
export const REGION = 2048;
export const regionIndex = (v: number) => Math.floor(v / REGION + 0.5);

function castleSite(i: number, j: number) {
  const home = i === 0 && j === 0;
  const x = i * REGION + (home ? -82 : Math.round(hash01(i, j, WORLD_SEED + 11) * 840 - 420));
  const z = j * REGION + (home ? -248 : Math.round(hash01(i, j, WORLD_SEED + 12) * 360 + 120));
  const y = naturalHeight(x, z);
  if (!home && (y < 5 || y > 155 || wildZone(x,z,175))) return null;
  return { x, z, y: home ? 70 : y + 9, style: home ? 0 : Math.floor(hash01(i, j, WORLD_SEED + 13) * 3) };
}

// Height generation queries adjacent positions thousands of times per chunk.
let lastI = NaN, lastJ = NaN;
let site: ReturnType<typeof castleSite>;
export function castleAt(x: number, z: number) {
  const i = regionIndex(x), j = regionIndex(z);
  if (i !== lastI || j !== lastJ) {
    site = castleSite(i, j);
    lastI = i;
    lastJ = j;
  }
  return site;
}

export const isCapital = (c: {x: number; z: number}) => c.x === -82 && c.z === -248;
export function cityHeight(r: number) {
  return 16 + 54 * smoothstep(340, 112, r);
}

export function heightAt(x: number, z: number): number {
  const h = naturalHeight(x,z);
  const village = villageAt(x,z);
  const distance = village ? Math.hypot(x-village.x,z-village.z) : Infinity;
  if (village && distance < 188) return h + (village.y-h)*smoothstep(188,122,distance);
  const c = castleAt(x, z);
  if (!c) return h;
  const d2 = (x - c.x) ** 2 + (z - c.z) ** 2;
  if (isCapital(c)) {
    const r = Math.sqrt(d2);
    return h + (cityHeight(r) - h) * smoothstep(465, 355, r);
  }
  if (d2 >= 175 ** 2) return h;
  return h + (c.y - h) * smoothstep(175, 62, Math.sqrt(d2));
}

export function forestAt(x: number, z: number): number {
  if(heatAt(x,z)>0 || gardenAt(x,z)>0.32) return 0;
  const village = villageAt(x,z);
  const fields = village ? smoothstep(122,158,Math.hypot(x-village.x,z-village.z)) : 1;
  const c = castleAt(x, z);
  const radius = c && isCapital(c) ? 360 : 65;
  const clearing = c ? smoothstep(radius, radius + 50, Math.hypot(x - c.x, z - c.z)) : 1;
  const site=landmarkAt(x,z);
  const glade=site && site.kind!=='mushrooms' ? smoothstep(52,87,Math.hypot(x-site.x,z-site.z)) : 1;
  return glade * smoothstep(-0.74,-0.14,climateAt(x,z)) * smoothstep(16,36,roadDistance(x,z)) * fields * clearing * smoothstep(75, 135, Math.hypot(x, z))
    * smoothstep(-0.2, 0.35, fbm(x / 900, z / 900, 2, WORLD_SEED + 505));
}

export function canopyAt(x: number, z: number, h: number): number {
  const treeline = 148 + 280*smoothstep(0.08,0.56,climateAt(x,z));
  return 24 * smoothstep(0, 0.52, forestAt(x, z)) * smoothstep(1, 12, h) * smoothstep(treeline, treeline-35, h);
}

export function flightFloor(x: number, z: number): number {
  const floor=rockFloor(x,z,Math.max(surfaceFloor(x,z),12*smoothstep(55,15,roadDistance(x,z))));
  const site=landmarkAt(x,z);
  if(!site || site.kind==='balloons' || site.kind==='flowers' || site.kind==='mushrooms') return floor;
  const d=Math.hypot(site.x-x,site.z-z);
  return Math.max(floor, floor+(site.top-floor)*smoothstep(98,46,d));
}

function surfaceFloor(x:number,z:number) {
  const h = groundAt(x, z);
  if (h === WATER_LEVEL) {
    const boat = boatAt(x,z);
    if (boat) return Math.max(0,32 - Math.max(0,Math.hypot(x-boat.x,z-boat.z)-13)*0.59);
  }
  const village = villageAt(x,z);
  if (village) {
    const distance = Math.hypot(x-village.x,z-village.z);
    const roof = village.y + 53 - Math.max(0,distance-46)*0.36;
    return Math.max(h+canopyAt(x,z,h),h+(roof-h)*smoothstep(196,125,distance));
  }
  const c = castleAt(x, z);
  if (c && isCapital(c)) {
    const r = Math.hypot(x - c.x, z - c.z);
    return Math.max(h + canopyAt(x, z, h), 251 - Math.max(0, r - 34) * 0.67,
      cityHeight(r) + 49 - Math.max(0, r - 352) * 0.6);
  }
  const roof = c ? c.y + 74 - Math.max(0, Math.hypot(x - c.x, z - c.z) - 17) * 0.69 : 0;
  return Math.max(h + canopyAt(x, z, h), roof);
}
// Two possible hamlets on opposite sides of each region, away from the
// central keep and the isolated high cliffs.
export function villageAt(x: number, z: number) {
  const i = regionIndex(x), j = regionIndex(z);
  const side = x < i*REGION ? -1 : 1;
  const home = i === 0 && j === 0;
  const vx = i*REGION + side*(home ? 640 : 702);
  const vz = j*REGION + (home ? (side > 0 ? 96 : 367) : 180 + 170*hash01(i,j,WORLD_SEED+711));
  if (Math.abs(x-vx)>200 || Math.abs(z-vz)>200) return null;
  const castle = castleAt(vx,vz);
  if (castle && Math.hypot(vx-castle.x,vz-castle.z)<390) return null;
  const y = naturalHeight(vx,vz);
  if (y < 7 || y > 155 || wildZone(vx,vz,175)) return null;
  return {x:vx, y, z:vz, seed:Math.floor(hash01(i*2+side,j,WORLD_SEED+710)*65536)};
}
