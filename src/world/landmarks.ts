import { climateAt, groundTint, snowCover, SNOW_LINE } from './climate';
import { shoreDistance } from './continents';
import { railDistance } from './railway';
import { districtAt } from './districts';
import { gardenDistance, regionAt } from './regions';
import { hash01 } from './noise';
import { roadDistance } from './roads';
import { castleAt, heightAt, isCapital, land, villageAt, WORLD_SEED } from './terrain';
import { craterDistance } from './volcanic';
import { treeAt } from './wonders';

const meadow = ['mushrooms','balloons','flowers','stones','crystals',null] as const;
const ruins=['abbey','watchtower','aqueduct','gatehouse'] as const;
const heights = {arch:135,abbey:37,watchtower:49,aqueduct:29,gatehouse:35,colonnade:24,mushrooms:1.3,balloons:0,flowers:1.7,stones:15,crystals:23,
  camp:29,dwelling:0,waterfall:0,pyramid:60,snowfolk:46,basalt:64,vent:65,beacon:65};

// The three snowmen extend 41 m from the centre, plus up to 14 m of base.
// Check the same 4 m terrain grid and slope used for the visible snowpack.
function deepSnowfield(x:number,z:number,y:number){
  if(y<SNOW_LINE || climateAt(x,z)<.85) return false;
  const step=4, radius=56;
  if(gardenDistance(x,z)<1690+radius || craterDistance(x,z)<1900+radius) return false;
  // Cache the one-cell border as well, so neighbouring normals reuse heights.
  const left=(Math.ceil((x-radius)/step)-1)*step, near=(Math.ceil((z-radius)/step)-1)*step;
  const width=2*radius/step+3;
  const heights=new Float32Array(width*width);
  for(let j=0;j<width;j++) for(let i=0;i<width;i++){
    heights[j*width+i]=heightAt(left+i*step,near+j*step);
  }
  for(let j=1;j<width-1;j++) for(let i=1;i<width-1;i++){
    const u=left+i*step,v=near+j*step;
    if((u-x)**2+(v-z)**2>radius**2) continue;
    const k=j*width+i;
    const dx=heights[k+1]-heights[k-1], dz=heights[k+width]-heights[k-width];
    const ny=2*step/Math.hypot(2*step,dx,dz);
    if(districtAt(u,v) || snowCover(climateAt(u,v),heights[k],ny,groundTint(u,v))<.9) return false;
  }
  return true;
}

function choose(cx:number,cz:number) {
  const rand=(k:number)=>hash01(cx,cz,WORLD_SEED+8910+k);
  if(rand(0)>0.32) return null;
  const x=(cx+0.39+rand(1)*0.22)*256, z=(cz+0.39+rand(2)*0.22)*256;
  if(districtAt(x,z) || railDistance(x,z)<115 || Math.hypot(x,z-375)<290 || roadDistance(x,z)<85 || villageAt(x,z)) return null;
  const c=castleAt(x,z);
  if(c && Math.hypot(x-c.x,z-c.z)<(isCapital(c)?440:195)) return null;
  const tree=treeAt(x,z);
  if(tree && Math.hypot(x-tree.x,z-tree.z)<198) return null;
  const y=heightAt(x,z), zone=regionAt(x,z);
  if(zone==='glass' || y<3 || craterDistance(x,z)<220) return null;
  // Monuments stand on open ground, not on a cliff face or a canyon wall.
  // But a cliff is the place for a village that clings to it, so look for the
  // steepest face close by.
  let steep={x,z,y,low:y,high:y,cut:0},level=false;
  for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){
    const u=x+a*36,v=z+b*36,h=heightAt(u,v),cut=land.cut;
    let low=h,high=h;
    for(let k=0;k<6;k++){
      const ring=heightAt(u+44*Math.cos(k*Math.PI/3),v+44*Math.sin(k*Math.PI/3));
      low=Math.min(low,ring);
      high=Math.max(high,ring);
    }
    if(!a && !b) level=Math.max(high-h,h-low)<=24;
    if(high-low>steep.high-steep.low) steep={x:u,z:v,y:h,low,high,cut};
  }
  const rise=steep.high-steep.low;
  if(zone!=='volcano' && (y>205||steep.cut>35) && rise>24 && rand(15)<0.085){
    const high=Math.max(...[-90,0,90].flatMap(d=>[-60,0,60].map(t=>heightAt(x+t,z+d))));
    if(high-y<78 && high<850) return {kind:'arch' as const,x,y,z,top:high+157,seed:Math.floor(rand(5)*65536)};
  }
  // Most common on canyon walls and desert mesas, rarer on mountainsides.
  if(zone!=='volcano' && steep.low>4 && steep.y<395 && rise>=64 && rise<=175
      && regionAt(steep.x,steep.z)===zone && rand(9)<(steep.cut>20||zone==='desert'?0.5:0.2))
    return {kind:'dwelling' as const,x:steep.x,y:steep.y,z:steep.z,top:steep.high+32,seed:Math.floor(rand(5)*65536)};
  // Elsewhere a stream comes down the face. In dry country only canyon rivers are fed this way.
  if(zone!=='volcano' && rise>=46 && steep.y<430 && (zone!=='desert'||steep.cut>20) && rand(10)<0.24)
    return {kind:'waterfall' as const,x:steep.x,y:steep.y,z:steep.z,top:steep.y,seed:Math.floor(rand(5)*65536)};
  if(!level) return null;
  if(Math.max(Math.abs(x),Math.abs(z))>10800 && shoreDistance(x,z)<-490 && zone!=='volcano' && rand(9)<.38){
    const kind=ruins[Math.floor(rand(7)*ruins.length)];
    return {kind,x,y,z,top:y+heights[kind],seed:Math.floor(rand(5)*65536)};
  }
  // Leave the former pagoda sites open without reshuffling other landmarks.
  const pick=Math.floor(rand(3)*meadow.length);
  let kind:keyof typeof heights|null=meadow[pick];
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
  else if(!kind) return null;
  if(kind==='stones' && rand(6)>0.045) kind=ruins[Math.floor(rand(7)*ruins.length)];
  // Leave natural ground cover intact. Thin the conspicuous silhouettes,
  // especially around the capital and in the air.
  const ordinary=kind==='camp'||kind==='flowers'||kind==='mushrooms'||zone==='volcano';
  const chance=kind==='balloons'||kind==='crystals'?0.16:0.44;
  if(!ordinary && (Math.hypot(x,z)<1050 || rand(18)>chance)) return null;
  if(kind==='snowfolk' && !deepSnowfield(x,z,y)) return null;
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
