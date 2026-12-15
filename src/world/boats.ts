import { marineSite, seaCell } from './marineSites';
import { wildZone } from './regions';
import { roadDistance } from './roads';
import { hash01 } from './noise';
import { heightAt, WORLD_SEED } from './terrain';

// Keep the entire boat and its flight-clearance zone inside one cell.
export const MOORING = 256;
export const vessels=['sloop','brig','ferry','trawler'] as const;
export type Vessel=typeof vessels[number];
export interface Boat { x: number; z: number; heading: number; phase: number; kind: Vessel; paint: number }

function anchorage(cx: number,cz: number): Boat | null {
  const rand = (n: number) => hash01(cx,cz,WORLD_SEED+920+n);
  if(rand(0)>0.14) return null;
  const x = (cx+0.34+0.32*rand(1))*MOORING;
  const z = (cz+0.34+0.32*rand(2))*MOORING;
  if (Math.max(Math.abs(x),Math.abs(z))>8500 && heightAt(x,z)<-22 && rand(0)>.016) return null;
  if (wildZone(x,z,50) || roadDistance(x,z)<75 || heightAt(x,z)>-3) return null;
  // Exclude streams, shallow ponds, peninsulas and road crossings.
  for (let i=-3;i<=3;i++) for (let j=-3;j<=3;j++) {
    if (i*i+j*j<=10 && heightAt(x+24*i,z+24*j)>-1) return null;
  }
  // A fleet's circuit fits well inside its sea cell, including this buffer.
  const site=marineSite(Math.floor(x/seaCell),Math.floor(z/seaCell));
  if(site?.kind==='fleet' && Math.hypot(x-site.x,z-site.z)<205)return null;
  return {x,z,kind:vessels[Math.floor(rand(6)*vessels.length)],heading:rand(3)*Math.PI*2,phase:rand(4)*Math.PI*2,paint:Math.floor(rand(5)*4)};
}

const anchorages = new Map<string,Boat|null>();
export function boatAt(x: number,z: number) {
  const cx = Math.floor(x/MOORING), cz = Math.floor(z/MOORING);
  const key = cx+','+cz;
  let boat = anchorages.get(key);
  if (boat === undefined) {
    boat = anchorage(cx,cz);
    anchorages.set(key,boat);
    if (anchorages.size>384) anchorages.delete(anchorages.keys().next().value!);
  }
  return boat;
}
