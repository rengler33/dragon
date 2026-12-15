import { regionAt } from './regions';
import { hash01 } from './noise';
import { roadDistance } from './roads';
import { castleAt, heightAt, isCapital, villageAt, WORLD_SEED } from './terrain';
import { craterDistance } from './volcanic';
import { treeAt } from './wonders';

const meadow = ['mushrooms','balloons','flowers','stones','crystals','pagoda'] as const;
const ruins=['abbey','watchtower','aqueduct','gatehouse'] as const;
const heights = {abbey:37,watchtower:49,aqueduct:29,gatehouse:35,colonnade:24,mushrooms:1.3,balloons:0,flowers:1.7,stones:15,crystals:66,pagoda:70,
  camp:29,pyramid:60,snowfolk:46,basalt:64,vent:65,beacon:65};

function choose(cx:number,cz:number) {
  const rand=(k:number)=>hash01(cx,cz,WORLD_SEED+8910+k);
  if(rand(0)>0.32) return null;
  const x=(cx+0.39+rand(1)*0.22)*256, z=(cz+0.39+rand(2)*0.22)*256;
  if(Math.hypot(x,z-375)<290 || roadDistance(x,z)<85 || villageAt(x,z)) return null;
  const c=castleAt(x,z);
  if(c && Math.hypot(x-c.x,z-c.z)<(isCapital(c)?440:195)) return null;
  const tree=treeAt(x,z);
  if(tree && Math.hypot(x-tree.x,z-tree.z)<198) return null;
  const y=heightAt(x,z), zone=regionAt(x,z);
  if(zone==='glass' || y<3 || craterDistance(x,z)<220) return null;
  let kind:keyof typeof heights=meadow[Math.floor(rand(3)*meadow.length)];
  if(zone==='volcano') kind=rand(4)<0.64?'vent':'basalt';
  else if(zone==='desert') {
    kind=rand(4)<0.63?'pyramid':rand(7)<0.5?'colonnade':'aqueduct';
    // Pitch tents only on gentle, dry stretches of sand.
    if(rand(8)<0.9 && y>9 && Array.from({length:8},(_,i)=>i*Math.PI/4).every(a=>{
      const u=x+52*Math.cos(a),v=z+52*Math.sin(a);
      return regionAt(u,v)==='desert' && Math.abs(heightAt(u,v)-y)<9;
    })) kind='camp';
  }
  else if(zone==='alpine') kind=rand(4)<0.54?'snowfolk':'crystals';
  else if(y<9) kind='beacon';
  if(kind==='stones' && rand(6)>0.075) kind=ruins[Math.floor(rand(7)*ruins.length)];
  return {kind,x,y,z,top:y+heights[kind],seed:Math.floor(rand(5)*65536)};
}

const cache=new Map<string,ReturnType<typeof choose>>();
export function landmarkAt(x:number,z:number) {
  const cx=Math.floor(x/256),cz=Math.floor(z/256),key=cx+','+cz;
  let site=cache.get(key);
  if(site===undefined) {
    site=choose(cx,cz);
    cache.set(key,site);
    if(cache.size>512) cache.delete(cache.keys().next().value!);
  }
  return site;
}
