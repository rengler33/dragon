import { railDistance } from './railway';
import { districtAt } from './districts';
import { landmarkAt } from './landmarks';
import { hash01, smoothstep } from './noise';
import { regionAt } from './regions';
import { roadDistance } from './roads';
import { castleAt, heightAt, isCapital, villageAt, WORLD_SEED } from './terrain';
import { lavaAt } from './volcanic';

export const ROCK_CELL=128;

// Keep each formation and its flight clearance inside one cell.
function formation(i:number,j:number) {
  const rand=(k:number)=>hash01(i,j,WORLD_SEED+11430+k);
  const x=i*ROCK_CELL+40+48*rand(0),z=j*ROCK_CELL+40+48*rand(1);
  const zone=regionAt(x,z);
  if(districtAt(x,z)||railDistance(x,z)<65||zone==='glass'||roadDistance(x,z)<48||villageAt(x,z)) return null;
  const c=castleAt(x,z);
  if(c && Math.hypot(x-c.x,z-c.z)<(isCapital(c)?395:115)) return null;
  const site=landmarkAt(x,z);
  if(site && Math.hypot(x-site.x,z-site.z)<70) return null;
  const y=heightAt(x,z);
  if(y<0.5 || (zone==='volcano' && lavaAt(x,z)>0.1)) return null;
  const dx=heightAt(x+10,z)-heightAt(x-10,z);
  const dz=heightAt(x,z+10)-heightAt(x,z-10);
  const slope=smoothstep(1,8,Math.hypot(dx,dz));
  const coast=y<7;
  if(rand(2)>(coast?0.91:0.48+0.4*slope)) return null;
  const size=(3+rand(3)**2*9)*(1+0.35*slope);
  const angle=Math.atan2(dx,dz)+0.5*(rand(4)-0.5);
  const rocks=[];
  for(let k=0;k<5+rand(5)*5;k++){
    const a=k*2.4+rand(6), distance=k===0?0:size*(0.65+rand(10+k)*0.62);
    const u=Math.sin(a)*distance,v=Math.cos(a)*distance*0.66;
    const wx=x+u*Math.cos(angle)+v*Math.sin(angle),wz=z+v*Math.cos(angle)-u*Math.sin(angle);
    const h=k===0?y:heightAt(wx,wz);
    if(h<0) continue;
    const w=size*(k===0?1:(0.22+rand(20+k)*0.58)*(1-0.06*k));
    const rise=w*(0.47+0.56*rand(30+k));
    rocks.push({x:wx,y:h,z:wz,w,rise,depth:w*(0.48+rand(40+k)*0.46),
      yaw:angle+rand(50+k)-0.5,tint:rand(60+k)});
  }
  return {x,z,zone,rocks} as const;
}

const cells=new Map<string,ReturnType<typeof formation>>();
export function outcropAt(x:number,z:number) {
  const i=Math.floor(x/ROCK_CELL),j=Math.floor(z/ROCK_CELL),key=i+','+j;
  let group=cells.get(key);
  if(group===undefined){
    group=formation(i,j);
    cells.set(key,group);
    if(cells.size>1536) cells.delete(cells.keys().next().value!);
  }
  return group;
}

export function rockFloor(x:number,z:number,ground:number) {
  const group=outcropAt(x,z);
  if(!group || Math.abs(x-group.x)>40 || Math.abs(z-group.z)>40) return ground;
  let floor=ground;
  for(const r of group.rocks){
    const d=Math.hypot(x-r.x,z-r.z);
    const lift=(r.y+r.rise-ground)*smoothstep(r.w+13,r.w,d);
    floor=Math.max(floor,ground+lift);
  }
  return floor;
}
