import { districtAt } from './districts';
import { landmarkAt } from './landmarks';
import { hash01, hash2 } from './noise';
import { outcropAt } from './outcrops';
import { railDistance } from './railway';
import { regionAt } from './regions';
import { roadDistance } from './roads';
import { WORLD_SEED } from './seed';
import { castleAt, heightAt, isCapital, villageAt } from './terrain';
import { treeAt } from './wonders';

export const crops=['corn','cabbage','pumpkin','wheat','tomato'] as const;
export type Crop=typeof crops[number];
export type Farm={
  gate:number;
  x:number; z:number; width:number; depth:number; seed:number;
  across:boolean; beds:Crop[]; heights:Float32Array;
};

// Aligned with the terrain's four-metre triangles. One patch of samples
// serves the tilled soil, every plant and the sloping fence rails.
function plot(x:number,z:number,length:number,seed:number,beds:Crop[],across=false):Farm|null{
  const width=across?length:beds.length*24,depth=across?beds.length*24:length;
  const heights=new Float32Array((width/4+1)*(depth/4+1));
  let i=0,low=Infinity,high=-Infinity;
  for(let v=0;v<=depth;v+=4) for(let u=0;u<=width;u+=4){
    const wx=x+u,wz=z+v;
    if(u%8===0 && v%8===0 && (roadDistance(wx,wz)<12 || railDistance(wx,wz)<22 ||
        districtAt(wx,wz) || regionAt(wx,wz)!=='meadow')) return null;
    const h=heightAt(wx,wz);
    low=Math.min(low,h); high=Math.max(high,h);
    if(low<2 || high>255 || high-low>10 ||
        (u && Math.abs(h-heights[i-1])>1.2) || (v && Math.abs(h-heights[i-width/4-1])>1.2)) return null;
    heights[i++]=h;
  }
  const gate=24*(1+Math.abs(seed)%(beds.length-1));
  return {x,z,width,depth,across,beds,seed,heights,gate};
}

export function villagePlots(x:number,z:number,seed:number){
  const plots:Farm[]=[];
  for(const side of [-1,1]){
    const beds:Crop[]=side>0?['corn','pumpkin','cabbage']:['wheat','tomato','corn'];
    if(hash01(seed,side,726)>.5) beds.reverse();
    if(hash01(seed,side,727)>.5) beds.push(beds.shift()!);
    const field=plot(Math.round(x/4)*4-36,Math.round(z/4)*4+side*108-8,16,seed+side,beds);
    if(field) plots.push(field);
  }
  return plots;
}

function meadowFarm(cx:number,cz:number){
  const roll=(k:number)=>hash01(cx,cz,WORLD_SEED+17640+k);
  if(roll(0)>.16) return null;
  const x=cx*256+96+4*Math.floor(roll(1)*17);
  const z=cz*256+96+4*Math.floor(roll(2)*17);
  if(regionAt(x,z)!=='meadow'||districtAt(x,z)||landmarkAt(x,z)||villageAt(x,z)) return null;
  const keep=castleAt(x,z),tree=treeAt(x,z);
  if(keep && Math.hypot(x-keep.x,z-keep.z)<(isCapital(keep)?435:155)) return null;
  if(tree && Math.hypot(x-tree.x,z-tree.z)<190) return null;
  const depth=24+8*Math.floor(roll(3)*3);
  const beds:Crop[]=[roll(8)>.8?'wheat':'corn',roll(4)>.5?'pumpkin':'tomato'];
  if(roll(5)>.25) beds.push(roll(6)>.5?beds[0]:'cabbage');
  if(roll(7)>.5) beds.reverse();
  const across=roll(9)<.5;
  const half=across?depth/2:beds.length*12,reach=across?beds.length*12:depth/2;
  for(const dx of [-64,64]) for(const dz of [-64,64]){
    if(outcropAt(x+dx,z+dz)?.rocks.some(r=>Math.abs(r.x-x)<half+r.w+3 &&
        Math.abs(r.z-z)<reach+r.w+3)) return null;
  }
  return plot(x-half,z-reach,depth,hash2(cx,cz,WORLD_SEED+17680),beds,across);
}

// Fields and their tree clearings stay entirely inside the owning chunk.
const fields=new Map<string,Farm|null>();
export function meadowFarmAt(cx:number,cz:number){
  const key=cx+','+cz;
  let farm=fields.get(key);
  if(farm===undefined){
    farm=meadowFarm(cx,cz);
    if(fields.size>=512) fields.delete(fields.keys().next().value!);
    fields.set(key,farm);
  }
  return farm;
}

export function farmHeight(f:Farm,u:number,v:number){
  const x=Math.min(f.width/4-1,Math.floor(u/4)),z=Math.min(f.depth/4-1,Math.floor(v/4));
  const a=u/4-x,b=v/4-z,stride=f.width/4+1,i=x+stride*z,h=f.heights;
  return a+b<=1 ? h[i]*(1-a-b)+h[i+1]*a+h[i+stride]*b :
    h[i+stride+1]*(a+b-1)+h[i+1]*(1-b)+h[i+stride]*(1-a);
}
