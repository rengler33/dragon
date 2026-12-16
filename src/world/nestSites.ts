import { districtAt } from './districts';
import { landmarkAt } from './landmarks';
import { hash01, hash2, smoothstep } from './noise';
import { outcropAt } from './outcrops';
import { gardenDistance } from './regions';
import { WORLD_SEED } from './seed';
import { heightAt } from './terrain';
import { craterDistance } from './volcanic';

export const NEST_CELL = 2048;
export const NEST_MIN_HEIGHT = 440;
export interface NestSite { x:number; y:number; z:number; seed:number }

function summit(i:number,j:number):NestSite|null {
  // More exposed mountains outside the home region. Keep eggs rare there.
  if(hash01(i,j,WORLD_SEED+17580)>(Math.hypot(i,j)<4 ? .7 : .34))return null;
  const cx=i*NEST_CELL,cz=j*NEST_CELL;
  let x=cx,z=cz,y=-Infinity;
  // Take a coarse survey and then climb the most promising ridge. Stay
  // well inside the cell so even the outer clearance never crosses a seam.
  function survey(u:number,v:number,step:number,n:number){
    for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++){
      const px=u+a*step,pz=v+b*step,h=heightAt(px,pz);
      if(h>y){x=px;z=pz;y=h;}
    }
  }
  survey(cx,cz,128,5);
  if(y<330)return null;
  for(const step of [64,32,16,8,4])survey(x,z,step,1);
  if(y<NEST_MIN_HEIGHT || y>1100 || craterDistance(x,z)<1800 || gardenDistance(x,z)<1500)return null;
  const kind=districtAt(x,z)?.zone.kind;
  if(kind && kind!=='glacial' && kind!=='tussock' && kind!=='fjord')return null;
  const marker=landmarkAt(x,z);
  if(marker && Math.hypot(x-marker.x,z-marker.z)<125)return null;
  for(const dx of [-40,0,40])for(const dz of [-40,0,40]){
    const h=heightAt(x+dx,z+dz);
    if(h>y+3 || h<y-95)return null;
    if(outcropAt(x+dx,z+dz)?.rocks.some(r=>r.y+r.rise>y+3 && Math.hypot(x-r.x,z-r.z)<r.w+32))return null;
  }
  return {x,y,z,seed:hash2(i,j,WORLD_SEED+17581)};
}

const cached=new Map<string,NestSite|null>();
function candidate(i:number,j:number){
  const key=i+','+j;
  let site=cached.get(key);
  if(site===undefined){
    site=summit(i,j);
    if(cached.size>=96)cached.delete(cached.keys().next().value!);
    cached.set(key,site);
  }
  return site;
}

// Resolve competing summits independently of which direction the rider
// approached from. Even the most extreme survey point is within 764m
// of its cell centre, so only the eight adjacent cells can compete.
export const NEST_SPACING=2200;
const sites=new Map<string,NestSite|null>();
export function nestSite(i:number,j:number){
  const key=i+','+j;
  const saved=sites.get(key);
  if(saved!==undefined)return saved;
  const site=candidate(i,j);
  if(!site)return null;
  const radius=Math.hypot(site.x,site.z);
  let winner:NestSite|null=site;
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    if(a===i && b===j)continue;
    const other=candidate(a,b);
    if(!other || Math.hypot(site.x-other.x,site.z-other.z)>=NEST_SPACING)continue;
    const delta=Math.hypot(other.x,other.z)-radius;
    if(delta<0 || (delta===0 && (a<i || (a===i && b<j))))winner=null;
  }
  if(sites.size>=96)sites.delete(sites.keys().next().value!);
  sites.set(key,winner);
  return winner;
}

export function nestFloor(x:number,z:number,floor:number){
  const nest=nestSite(Math.round(x/NEST_CELL),Math.round(z/NEST_CELL));
  if(!nest)return floor;
  const d=Math.hypot(nest.x-x,nest.z-z);
  return floor+Math.max(0,nest.y+33-floor)*smoothstep(121,43,d);
}
