import { waterLevel } from './expeditions';
import { nestFloor } from './nestSites';
import { brook, footbridges } from './highCountry';
import { villageFloor } from './terraces';
import { marineSite, seaCell } from './marineSites';
import { beaconX, coast, hasArches } from './coasts';
import { oceanHeight } from './continents';
import { meadowFarmAt } from './farms';
import { railDistance, nearestRail } from './railway';
import { districtAt, districtHeight, riverBridges } from './districts';
import { rockFloor } from './outcrops';
import { gardenAt, gardenHeight, wildZone } from './regions';
import { landmarkAt } from './landmarks';
import { heatAt, volcanicHeight } from './volcanic';
import { climateAt, climateHeight } from './climate';
import { boatAt } from './boats';
import { roadDistance } from './roads';
import { fbm, hash01, smoothstep } from './noise';
import { carve, domes, graniteAt, mountains as ranges, riverStrength, roughness, softCap, swell, upland } from './relief';

import { WORLD_SEED } from './seed';
export { WORLD_SEED };

export const WATER_LEVEL = 0;

/** Height of the meadow around the start point. */
const HOME_HEIGHT = 14;
const HOME_INNER_RADIUS = 250;
const HOME_OUTER_RADIUS = 1300;

/** What shaped the land at a point, for colouring it. */
export interface Land {
  /** Metres removed by a river: positive inside a river valley or canyon. */
  cut: number;
  /** Metres added by a mountain range. */
  peaks: number;
  /** 0 to 1: granite country. */
  granite: number;
  /** Metres added by a granite dome. */
  dome: number;
  /** Metres added by a plateau. */
  plateau: number;
}
const scratch: Land = { cut: 0, peaks: 0, granite: 0, dome: 0, plateau: 0 };
/** Describes the point most recently passed to heightAt. Read it straight after that call. */
export const land: Land = { ...scratch };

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
  const mountains = smoothstep(-0.1, 0.6, continent) * swell(x, z) * 150;

  // Some country is flat plain and some is rugged downland.
  const rough = roughness(x, z);
  const wild = 12 + continent * 54 + hills * (13 + 44 * rough) + detail * (2 + 3 * rough) + mountains;

  // The start area is always a gentle meadow, blended into the wild terrain.
  const home = HOME_HEIGHT + hills * 5 + detail * 1.5;
  const k = smoothstep(HOME_INNER_RADIUS, HOME_OUTER_RADIUS, Math.sqrt(x * x + z * z));
  const meadow = smoothstep(210, 340, Math.hypot(x, z - 375));
  const climate = climateAt(x, z);
  const alpine = climate > 0 ? climate : 0;
  let base = climateHeight(x, z, home + (wild - home) * k * meadow, climate);
  // Plateaus stop at the shore, so the lakes and seas stay where they were.
  const plateau = upland(x, z, hills) * (1 - alpine) * smoothstep(-14, 10, wild);
  const granite = graniteAt(x, z) * smoothstep(-0.5, -0.15, climate);
  const dome = granite > 0 ? domes(x, z) : 0;
  const peaks = ranges(x, z, alpine);
  base += plateau + granite * (18 + dome) + peaks;
  // Rivers rise at the foot of the ranges and cut canyons through the high country.
  const cut = carve(x, z, base, riverStrength(x, z, alpine) * smoothstep(170, 50, peaks));
  scratch.cut = base - cut;
  scratch.peaks = peaks;
  scratch.granite = granite;
  scratch.dome = granite * dome;
  scratch.plateau = plateau;
  base = oceanHeight(x,z,softCap(cut),scratch);
  const lake = smoothstep(1,0.64,Math.hypot((x-380)/118,(z-42)/115));
  if(districtAt(x,z)) scratch.granite=scratch.dome=0;
  return districtHeight(x,z,gardenHeight(x,z,volcanicHeight(x,z,base-(base+15)*lake)));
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

// Settlements need open ground: not a cliff edge, a canyon rim or a river bank.
function level(x: number, z: number, y: number, radius: number, tolerance: number): boolean {
  for (let k = 0; k < 6; k++) {
    const h = naturalHeight(x + radius * HEX_X[k], z + radius * HEX_Z[k]);
    if (h < 1 || Math.abs(h - y) > tolerance) return false;
  }
  return true;
}
const HEX_X = [1, 0.5, -0.5, -1, -0.5, 0.5];
const HEX_Z = [0, 0.8660254037844386, 0.8660254037844386, 0, -0.8660254037844386, -0.8660254037844386];

function castleSite(i: number, j: number) {
  const home = i === 0 && j === 0;
  const x = i * REGION + (home ? -82 : Math.round(hash01(i, j, WORLD_SEED + 11) * 840 - 420));
  const z = j * REGION + (home ? -248 : Math.round(hash01(i, j, WORLD_SEED + 12) * 360 + 120));
  const y = naturalHeight(x, z);
  if (!home && (hash01(i,j,WORLD_SEED+751)>0.56 || y < 5 || y > 250 || wildZone(x,z,175) || !level(x, z, y, 130, 42))) return null;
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
  const h=settledHeight(x,z);
  const {distance,height}=nearestRail(x,z);
  if(distance<32)land.granite=land.dome=0;
  if(distance>=110)return h;
  // Cut through hills and bank up shallow dips. Leave lake beds and deep
  // valleys untouched so the bridge spans still have water or air below.
  const bed=height-1.45;
  if(h>bed)return h+(bed-h)*smoothstep(Math.min(110,34+(h-bed)*2),12,distance);
  const fill=smoothstep(0,3,h)*smoothstep(13,7,bed-h);
  return h+(bed-h)*fill*smoothstep(25,9,distance);
}

function settledHeight(x:number,z:number){
  const h = naturalHeight(x,z);
  land.cut = scratch.cut;
  land.peaks = scratch.peaks;
  land.granite = scratch.granite;
  land.dome = scratch.dome;
  land.plateau = scratch.plateau;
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
  if((districtAt(x,z)?.weight??0)>0.45 || railDistance(x,z)<32 || heatAt(x,z)>0 || gardenAt(x,z)>0.32) return 0;
  const village = villageAt(x,z);
  if(village && Math.abs(x-village.x)<50 && Math.abs(z-village.z)<144) return 0;
  const fields = village ? smoothstep(122,158,Math.hypot(x-village.x,z-village.z)) : 1;
  const c = castleAt(x, z);
  const radius = c && isCapital(c) ? 360 : 65;
  const clearing = c ? smoothstep(radius, radius + 50, Math.hypot(x - c.x, z - c.z)) : 1;
  const site=landmarkAt(x,z);
  const glade=site && site.kind!=='mushrooms' ? smoothstep(52,87,Math.hypot(x-site.x,z-site.z)) : 1;
  return glade * smoothstep(-0.74,-0.14,climateAt(x,z)) * smoothstep(16,36,roadDistance(x,z)) * fields * clearing * smoothstep(75, 135, Math.hypot(x, z))
    * smoothstep(-0.2, 0.35, fbm(x / 900, z / 900, 2, WORLD_SEED + 505));
}

/** Trees stop here: higher in the alpine zones, where the ranges are tall enough to show it. */
export function treeline(x: number, z: number): number {
  return 285 + 143 * smoothstep(0.08, 0.56, climateAt(x, z));
}

export function canopyAt(x: number, z: number, h: number): number {
  const top = treeline(x, z);
  return 24 * smoothstep(0, 0.52, forestAt(x, z)) * smoothstep(1, 12, h) * smoothstep(top, top - 35, h);
}

export function flightFloor(x: number, z: number): number {
  const track=nearestRail(x,z);
  let floor=rockFloor(x,z,Math.max(surfaceFloor(x,z),(track.height+18)*smoothstep(105,32,track.distance),12*smoothstep(55,15,roadDistance(x,z))));
  floor=nestFloor(x,z,floor);
  // Village huts already lie inside the village roof clearance.
  const hut=meadowFarmAt(Math.floor(x/256),Math.floor(z/256))?.hut;
  if(hut){
    const d=Math.hypot(x-hut.x,z-hut.z);
    floor+=Math.max(0,hut.y+10-floor)*smoothstep(45,12,d);
  }
  const district=districtAt(x,z);
  if(district?.zone.kind==='lagoon'){
    // Leave room for the outriggers' sails and the low landing stages.
    floor=Math.max(floor,20*smoothstep(834,615,Math.abs(district.dz))*smoothstep(357,282,Math.abs(district.dx)));
  }
  if(district?.zone.kind==='hollow'){
    for(const z of footbridges){
      const distance=Math.abs(district.dz-z);
      if(distance<91)floor=Math.max(floor,19*smoothstep(91,31,distance)*smoothstep(95,56,Math.abs(district.dx-brook(z))));
    }
  }
  if(district && (district.zone.kind==='torrent'||district.zone.kind==='karstlakes'||district.zone.kind==='falls')){
    const {zone,dx,dz,weight}=district;
    floor=Math.max(floor,weight*waterLevel(district.zone.kind,dx,dz,zone.phase));
  }
  if(district?.zone.kind==='falls'){
    // Keep a low approach above the waterfall lip and the upper river.
    floor=Math.max(floor,178*smoothstep(244,55,district.dz)*
      smoothstep(-855,-670,district.dz)*smoothstep(662,545,Math.abs(district.dx)));
  }
  if(district?.zone.kind==='bay'){
    const {dx,dz,zone,weight}=district;
    const kind=coast(zone);
    if(hasArches(zone)){
      floor+=weight*24*smoothstep(74,110,Math.abs(dx));
      floor=Math.max(floor,39*smoothstep(88,48,Math.abs(dx-385))*smoothstep(208,160,Math.abs(dz-540)));
    }else{
      const tower=beaconX(kind);
      const clear=kind==='atoll'||kind==='ice'?33:kind==='basalt'?54:26;
      if(kind==='terrace')floor=Math.max(floor,villageFloor(dx,dz));
      else floor+=weight*clear*smoothstep(0,3,floor);
      if(kind!=='atoll'&&kind!=='ice')floor=Math.max(floor,110*smoothstep(93,36,Math.hypot(dx-tower,dz-120)));
    }
  }
  if(district?.zone.kind==='caldera'){
    const shore=smoothstep(140,198,district.r)*smoothstep(330,275,district.r);
    floor+=shore*40*smoothstep(60,94,Math.abs(district.dx));
  }
  if(district?.zone.kind==='river' && Math.abs(district.dx)<150){
    // Sheltered boats and quay lanterns sit below the bridge approaches.
    floor=Math.max(floor,17*smoothstep(150,110,Math.abs(district.dx))*smoothstep(700,600,Math.abs(district.dz)));
    for(const bridge of riverBridges(district.zone)){
      const rise=32*smoothstep(95,22,Math.abs(district.dz-bridge.z));
      floor=Math.max(floor,rise*smoothstep(120,87,Math.abs(district.dx-bridge.x)));
    }
  }
  const site=landmarkAt(x,z);
  if(!site || site.kind==='balloons' || site.kind==='flowers' || site.kind==='mushrooms' || site.kind==='waterfall') return floor;
  const d=Math.hypot(site.x-x,site.z-z);
  // Cliff dwellings follow the slope, so the clearance follows it too.
  if(site.kind==='arch'){
    // Low passes can thread the central opening. Raise only over the feet.
    const side=Math.abs(x-site.x);
    return Math.max(floor,floor+(site.top-floor)*smoothstep(40,72,side)*smoothstep(99,79,side)*smoothstep(85,26,Math.abs(z-site.z)));
  }
  if(site.kind==='dwelling') return floor+32*smoothstep(106,74,d);
  return Math.max(floor, floor+(site.top-floor)*smoothstep(98,46,d));
}

function surfaceFloor(x:number,z:number) {
  const h = groundAt(x, z);
  if (h === WATER_LEVEL) {
    const school=marineSite(Math.floor(x/seaCell),Math.floor(z/seaCell));
    const boat = boatAt(x,z);
    const mast=boat?Math.max(0,32-Math.max(0,Math.hypot(x-boat.x,z-boat.z)-38)*.70):0;
    if(school){
      const clearance={pod:13,turtle:6,whale:54,fleet:36,wreck:5}[school.kind];
      return Math.max(mast,clearance*smoothstep(215,150,Math.hypot(x-school.x,z-school.z)));
    }
    if(boat)return mast;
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
  const key = ((i + 1048576) * 2097152 + j + 1048576) * 2 + (side > 0 ? 1 : 0);
  let village = hamlets.get(key);
  if (village === undefined) {
    village = hamlet(i, j, side, vx, vz, home);
    hamlets.set(key, village);
    if (hamlets.size > 64) hamlets.delete(hamlets.keys().next().value!);
  }
  return village;
}

const hamlets = new Map<number, ReturnType<typeof hamlet>>();
function hamlet(i: number, j: number, side: number, vx: number, vz: number, home: boolean) {
  const castle = castleAt(vx,vz);
  if (castle && Math.hypot(vx-castle.x,vz-castle.z)<390) return null;
  const y = naturalHeight(vx,vz);
  if (y < 7 || y > 230 || wildZone(vx,vz,175) || (!home && !level(vx, vz, y, 150, 30))) return null;
  return {x:vx, y, z:vz, seed:Math.floor(hash01(i*2+side,j,WORLD_SEED+710)*65536)};
}
