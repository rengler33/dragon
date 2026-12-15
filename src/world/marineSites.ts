import { hash01 } from './noise';
import { WORLD_SEED } from './seed';
import { heightAt } from './terrain';
import { wildZone } from './regions';

export const seaCell=1024;
export type Encounter='turtle'|'pod'|'whale'|'fleet'|'wreck';
export interface MarineSite {kind:Encounter;x:number;z:number;phase:number}
const cache=new Map<string,MarineSite|null>();

function find(i:number,j:number):MarineSite|null{
  const rand=(k:number)=>hash01(i,j,WORLD_SEED+6200+k);
  if(rand(0)>.46)return null;
  const x=seaCell*(i+.28+.44*rand(1)),z=seaCell*(j+.28+.44*rand(2));
  if(Math.max(Math.abs(x),Math.abs(z))<8500 || wildZone(x,z,230))return null;
  const h=heightAt(x,z),phase=rand(3)*Math.PI*2;
  if(h> -4)return null;
  if(h> -12 && rand(4)<.36){
    for(const u of [-28,0,28])for(const v of [-20,20])if(heightAt(x+u,z+v)>-2)return null;
    return {kind:'wreck',x,z,phase};
  }
  const type=rand(5);
  const kind=type<.14?'fleet':type<.33?'whale':type<.63?'turtle':'pod';
  // Check the entire swimming route, including the outside of the pod.
  for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
    if(u*u+v*v<=19 && heightAt(x+u*40,z+v*40)>-9)return null;
  }
  return {kind,x,z,phase};
}

export function marineSite(i:number,j:number){
  const key=i+','+j;
  let site=cache.get(key);
  if(site===undefined){
    site=find(i,j);
    cache.set(key,site);
    if(cache.size>96)cache.delete(cache.keys().next().value!);
  }
  return site;
}
