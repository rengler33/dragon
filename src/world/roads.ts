import { protectedTerrain } from './regions';
import { heightAt, castleAt, isCapital, REGION, regionIndex, villageAt } from './terrain';

interface Point { x: number; z: number }
type Segment = { x: number; z: number; dx: number; dz: number; length2: number };
const CELL = 128;
const CELLS = 16;
const MARGIN = 40;

// Choose endpoints from the fixed settlement sites, independent of which
// chunks are currently loaded. A hamlet without a local keep looks next door.
export function routesFrom(i: number, j: number): Point[][] {
  const x = i*REGION, z = j*REGION;
  const routes: Point[][] = [];
  const villages = [villageAt(x-700,z+260), villageAt(x+700,z+260)];
  for (const v of villages) {
    if (!v) continue;
    let c = castleAt(x,z);
    if (!c) {
      let closest = Infinity;
      for (let a=-1;a<=1;a++) for (let b=-1;b<=1;b++) {
        const other = castleAt(x+a*REGION,z+b*REGION);
        if (!other) continue;
        const distance = (other.x-v.x)**2 + (other.z-v.z)**2;
        if (distance < closest) {
          closest = distance;
          c = other;
        }
      }
    }
    if (!c) continue;
    const side = v.x > c.x ? 1 : -1;
    const home = isCapital(c);
    const gate = home ? {x:c.x+side*240,z:c.z+240} : {x:c.x,z:c.z+35};
    const start = home ? {x:gate.x+side*42,z:gate.z+42} : {x:c.x,z:c.z+78};
    // Join a radial village lane, leaving the wheat fields to either side.
    const end = {x:v.x-side*74,z:v.z+(v.z>start.z ? -43 : 43)};
    const path = [gate,start];
    if (!home && end.z < c.z+36) path.push({x:c.x+side*94,z:c.z+78});
    const from = path[path.length-1];
    const dx = end.x-from.x, dz = end.z-from.z;
    const bend = (v.seed%2 ? -1 : 1)*0.075;
    for (let n=1;n<20;n++) {
      const t=n/20;
      const w = bend*16*t*(1-t)*(0.5-t);
      path.push({x:from.x+t*dx-w*dz,z:from.z+t*dz+w*dx});
    }
    path.push(end);
    routes.push(path);
  }
  if (!routes.length && villages[0] && villages[1]) {
    routes.push([villages[0],villages[1]]);
  }
  return routes.filter(path=>path.every((p,k)=>{
    if(!k) return true;
    const q=path[k-1], n=Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/96);
    for(let step=0;step<n;step++){
      const x=p.x+(q.x-p.x)*step/n,z=p.z+(q.z-p.z)*step/n;
      if(protectedTerrain(x,z,55) || heightAt(x,z)<-35) return false;
    }
    return true;
  }));
}

// Index only the nearby segments of each route. Terrain samples query this
// thousands of times, including on opposite sides of a region boundary.
function indexRegion(i: number,j: number) {
  const bins: Segment[][] = Array.from({length:CELLS*CELLS},()=>[]);
  const ox = i*REGION-REGION/2, oz = j*REGION-REGION/2;
  for (let a=i-1;a<=i+1;a++) for (let b=j-1;b<=j+1;b++) {
    for (const path of routesFrom(a,b)) for (let k=1;k<path.length;k++) {
      const p=path[k-1], q=path[k];
      const dx=q.x-p.x, dz=q.z-p.z;
      const segment = {...p,dx,dz,length2:dx*dx+dz*dz};
      if (!segment.length2) continue;
      const x0 = Math.max(0,Math.floor((Math.min(p.x,q.x)-MARGIN-ox)/CELL));
      const x1 = Math.min(CELLS-1,Math.floor((Math.max(p.x,q.x)+MARGIN-ox)/CELL));
      const z0 = Math.max(0,Math.floor((Math.min(p.z,q.z)-MARGIN-oz)/CELL));
      const z1 = Math.min(CELLS-1,Math.floor((Math.max(p.z,q.z)+MARGIN-oz)/CELL));
      for (let u=x0;u<=x1;u++) for (let v=z0;v<=z1;v++) bins[u+CELLS*v].push(segment);
    }
  }
  return bins;
}

const regions = new Map<string,Segment[][]>();
let lastI = NaN, lastJ = NaN, bins: Segment[][];
function regionBins(x:number,z:number) {
  const i=regionIndex(x), j=regionIndex(z);
  if (i!==lastI || j!==lastJ) {
    const key=i+','+j;
    bins=regions.get(key) ?? indexRegion(i,j);
    regions.set(key,bins);
    if (regions.size>24) regions.delete(regions.keys().next().value!);
    lastI=i;
    lastJ=j;
  }
  return bins;
}

export function roadDistance(x:number,z:number) {
  const i=regionIndex(x), j=regionIndex(z);
  const bins=regionBins(x,z);
  const u=Math.floor((x-i*REGION+REGION/2)/CELL);
  const v=Math.floor((z-j*REGION+REGION/2)/CELL);
  let best=Infinity;
  for (const s of bins[u+CELLS*v]) {
    const dx=x-s.x, dz=z-s.z;
    const t=Math.min(1,Math.max(0,(dx*s.dx+dz*s.dz)/s.length2));
    best=Math.min(best,(dx-t*s.dx)**2+(dz-t*s.dz)**2);
  }
  return Math.sqrt(best);
}

// Each span belongs to the chunk containing its midpoint, even when its
// endpoints cross a chunk or region boundary.
export function* bridgeSpans(x:number,z:number,size:number) {
  const i=regionIndex(x), j=regionIndex(z);
  const bins=regionBins(x,z);
  const segments=new Set<Segment>();
  for(let u=0;u<size;u+=CELL) for(let v=0;v<size;v+=CELL) {
    const col=(x+u-i*REGION+REGION/2)/CELL;
    const row=(z+v-j*REGION+REGION/2)/CELL;
    for(const segment of bins[col+row*CELLS]) segments.add(segment);
  }
  for(const s of segments) {
    const n=Math.ceil(Math.sqrt(s.length2)/19);
    for(let k=0;k<n;k++) {
      const dx=s.dx/n, dz=s.dz/n;
      const mx=s.x+(k+0.5)*dx, mz=s.z+(k+0.5)*dz;
      if(mx<x || mx>=x+size || mz<z || mz>=z+size) continue;
      const a=heightAt(mx-dx/2,mz-dz/2), c=heightAt(mx+dx/2,mz+dz/2);
      if(Math.min(a,c)<=8) yield {mx,mz,dx,dz,start:Math.max(8,a),end:Math.max(8,c)};
    }
  }
}
