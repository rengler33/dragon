import { clearRoots } from './tidewater';
import { clearWindows } from './sandstone';
import { hasArches, passArch } from './coasts';
import { moveCaldera } from './craterFlight';
import { moveMountain } from './mountain';
import { layout } from './districtLayout';
import { districtAt } from './districts';
import { regionAt, wildZone } from './regions';
import { treeAt } from './wonders';
import { guideCave } from './discoveries';
import { hash01 } from './noise';
import { groundAt, REGION, regionIndex, WORLD_SEED } from './terrain';

export interface Island {
  x: number;
  y: number;
  z: number;
  radius: number;
  seed: number;
}

// The first pair frames the castle and the second pair invites a climb.
const HOME_ROCKS = [
  [-506, 206, -395, 46], [367, 185, -362, 39],
  [-240, 246, -673, 49], [260, 228, -518, 54],
  [-430, 256, -770, 58], [114, 213, -670, 45],
  [-132, 305, -855, 38], [245, 327, -845, 50],
];

function cluster(i: number, j: number): Island[] {
  if (i === 0 && j === 0) {
    return HOME_ROCKS.slice(0,4).map(([x, y, z, radius], seed) => ({ x, y, z, radius, seed: seed + 11 }));
  }
  const rand = (k: number) => hash01(i, j, WORLD_SEED + 800 + k);
  if (rand(0) < 0.72) return [];
  const x = i * REGION + (rand(1) * 850 - 425);
  const z = j * REGION - (500 + rand(2) * 90);
  const rocks: Island[] = [];
  // Two staggered rows frame a generous flight corridor.
  for (let k = 0; k < 5; k++) {
    const side = k % 2 ? 1 : -1;
    const px = x + side * (95 + rand(3 + k) * 110);
    const pz = z + 235 - Math.floor(k / 2) * 155 - (k % 2) * 65;
    const radius = 29 + rand(13 + k) * 30;
    const floor = groundAt(px,pz);
    if (wildZone(px,pz,70) || regionAt(px,pz)!=='meadow' || floor>330) continue;
    const y = floor + radius * 1.65 + 56 + rand(23 + k) * 99 + (floor===0?185:0);
    rocks.push({ x: px, y, z: pz, radius, seed: Math.floor(rand(33 + k) * 65536) });
  }
  return rocks;
}

let lastI = NaN, lastJ = NaN;
let islands: Island[] = [];
export function islandsAt(x: number, z: number): readonly Island[] {
  const i = regionIndex(x), j = regionIndex(z);
  if (i !== lastI || j !== lastJ) {
    islands = cluster(i, j);
    lastI = i;
    lastJ = j;
  }
  return islands;
}

// Slide around a rounded volume enclosing the cliff, hanging roots and crown.
// Only adjust movement near a rock. The stick still controls the heading.
export function skirtIslands(s: {x: number; y: number; z: number}, dx: number, dy: number, dz: number): void {
  const district=districtAt(s.x,s.z);
  if((district?.zone.kind==='cove' || (district?.zone.kind==='bay' && hasArches(district.zone))) && passArch(s,district.zone,dx,dy,dz))return;
  if(district?.zone.kind==='caldera') return moveCaldera(s,district.zone,dx,dy,dz);
  if(district?.zone.kind==='forge' && district.r<1100) return moveMountain(s,district.zone,dx,dy,dz);
  if(district && district.r<1200){
    for(const object of layout(district.zone)){
      if(!object.height || s.y>object.y+object.height+14) continue;
      const x=district.dx-object.x,z=district.dz-object.z;
      // Let riders weave among the trunks below the broad crowns.
      const crown=district.zone.kind==='redwoods' && s.y>object.y+89*object.scale ? 47*object.scale
        :district.zone.kind==='baobabs' && s.y<object.y+82*object.scale ? 23*object.scale
        :district.zone.kind==='socotra' && s.y<object.y+22*object.scale ? 7*object.scale :object.radius;
      const radius=crown+10,d=Math.hypot(x,z);
      if(d>=radius*1.5 || !d) continue;
      const toward=-(dx*x+dz*z)/d;
      if(toward<=0) continue;
      const push=toward*Math.min(1,3-2*d/radius);
      const slip=(dx*z-dz*x<0?-1:1)*push*.52;
      dx+=(push*x+slip*z)/d;
      dz+=(push*z-slip*x)/d;
      dy+=push*.52;
    }
  }
  const rocks = islandsAt(s.x,s.z);
  const tree = treeAt(s.x,s.z);
  // Two extra volumes leave an open flight path beneath the boughs.
  for (let k=0; k<rocks.length+(tree ? 2 : 0); k++) {
    const rock = rocks[k];
    let rx: number, ry: number, x: number, y: number, z: number;
    if (rock) {
      const r = rock.radius;
      rx = r * 1.24 + 13;
      ry = r * 1.35 + 19;
      x = (s.x - rock.x) / rx;
      y = (s.y - rock.y + r * 0.52) / ry;
      z = (s.z - rock.z) / rx;
    } else {
      const trunk = k===rocks.length;
      const scale=tree!.scale??1;
      rx = (trunk ? 80 : 226)*scale;
      ry = (trunk ? 268 : 115)*scale;
      x = (s.x-tree!.x)/rx;
      y = (s.y-tree!.y-(trunk ? 98 : 299)*scale)/ry;
      z = (s.z-tree!.z)/rx;
    }
    const d = Math.hypot(x, y, z);
    if (d > 1.65 || d === 0) continue;
    const nx = x / rx, ny = y / ry, nz = z / rx;
    const normal = Math.hypot(nx, ny, nz);
    const inward = -(dx * nx + dy * ny + dz * nz) / normal;
    if (inward <= 0) continue;
    const push = inward * Math.min(1, (1.65 - d) / 0.6);
    dx += push * nx / normal;
    dy += push * ny / normal;
    dz += push * nz / normal;
    // A head-on approach needs a little sideways motion to pick a side.
    const horizontal = Math.hypot(nx, nz);
    if (horizontal > 0 && Math.hypot(dx, dy, dz) < push * 0.55) {
      const slide = (dx * nz - dz * nx < 0 ? -1 : 1) * push * 0.55 / horizontal;
      dx += slide * nz;
      dz -= slide * nx;
    }
  }
  // A gentle updraft from the first cave exit carries level flight through the high rainbow.
  if(s.z< -1550 && s.z> -2048 && Math.abs(s.x)<95 && dz<0 && s.y<365 && dy>=0)
    dy+=Math.min(365-s.y,-dz*0.33)*(1-Math.abs(s.x)/95);
  guideCave(s, dx, dy, dz);
  if(district?.zone.kind==='lagoon')clearRoots(s,district.zone,12);
  if(district?.zone.kind==='windows')clearWindows(s,district.zone,13);
}
