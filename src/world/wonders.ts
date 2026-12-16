import { regionAt, wildZone } from './regions';
import { hash01 } from './noise';
import { roadDistance } from './roads';
import { groundAt, regionIndex, REGION, WORLD_SEED } from './terrain';

export interface Wonder {
  kind: 'tree' | 'rainbow' | 'sunwing';
  x: number;
  y: number;
  z: number;
  variant: number;
  scale?: number;
}

function populate(i: number,j: number): Wonder[] {
  const x = i*REGION, z = j*REGION;
  const roll = (k: number) => hash01(i,j,WORLD_SEED+4600+k);
  const result: Wonder[] = [];
  const home = !i && !j;
  const beyondCave = i===0 && j===-1;
  const tx = home ? 660 : beyondCave ? -492 : x + (roll(0)<0.5 ? -1 : 1)*(555+roll(1)*122);
  const tz = home ? -333 : beyondCave ? -1920 : z-200-roll(2)*205;
  const floor = groundAt(tx,tz);
  if ((home || roll(3)<0.35) && !wildZone(tx,tz,215) && floor>6 && floor<163 && regionAt(tx,tz)==='meadow' && roadDistance(tx,tz)>105) {
    result.push({kind:'tree',x:tx,y:floor,z:tz,variant:home ? 0 : beyondCave ? 1 : Math.floor(roll(4)*3)});
    // Place smaller sister trees along the outer edge of the region.
    const side=tx>x ? 1 : -1;
    for (const [dx,dz,size] of [[158,-292,0.79],[-116,-494,0.68]]) {
      const u=tx+side*dx, v=tz+dz, y=groundAt(u,v);
      if (y>4 && y<195 && Math.abs(y-floor)<110 && !wildZone(u,v,175) && regionAt(u,v)==='meadow' && roadDistance(u,v)>70)
        result.push({kind:'tree',x:u,y,z:v,variant:(result.length+result[0].variant)%3,scale:size});
    }
  }
  if (!wildZone(x,z,230) && (beyondCave || (!home && roll(5)<0.074))) {
    // Keep both cloud banks airborne even when the arch spans a hillside.
    let high=groundAt(x,z);
    for(const side of [-1,1]) for(const offset of [105,160,215,260])
      high=Math.max(high,groundAt(x+side*offset,z));
    result.push({kind:'rainbow',x,y:high+220,z,variant:0});
  }
  // A resident glides down the central river at Sky Pillars.
  if (regionIndex(20000)===i && j===0) {
    result.push({kind:'sunwing',x:20000,y:275,z:0,variant:0});
  } else if (Math.hypot(i,j)>2 && roll(6)<0.034 && groundAt(x,z)<50) {
    const cx=x+72,cz=z+680;
    if(!wildZone(cx,cz,480)){
      let high=0;
      for(let k=0;k<24;k++){
        const a=k*Math.PI/12;
        high=Math.max(high,groundAt(cx+318*Math.cos(a),cz+222*Math.sin(a)));
      }
      if(high<390)result.push({kind:'sunwing',x:cx,y:Math.max(high+165,225+roll(7)*110),
        z:cz,variant:Math.floor(roll(8)*3)});
    }
  }
  return result;
}

// One small cache for both the renderer and the flight model. The sites
// themselves depend only on the world seed and region, never the visit order.
const cache = new Map<string,Wonder[]>();
let lastI = NaN, lastJ = NaN, sites: Wonder[] = [];
export function wonders(i: number,j: number): readonly Wonder[] {
  if (i===lastI && j===lastJ) return sites;
  const key = i+','+j;
  sites = cache.get(key) ?? populate(i,j);
  lastI=i;
  lastJ=j;
  cache.set(key,sites);
  if (cache.size>36) cache.delete(cache.keys().next().value!);
  return sites;
}

export function treeAt(x:number,z:number) {
  let nearest:Wonder|undefined, best=Infinity;
  for (const w of wonders(regionIndex(x),regionIndex(z))) {
    const d=((x-w.x)**2+(z-w.z)**2)/(w.scale??1)**2;
    if (w.kind==='tree' && d<best) {nearest=w; best=d;}
  }
  return nearest;
}
