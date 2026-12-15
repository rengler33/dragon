import type { District } from './districts';
import { groundAt } from './terrain';
import { hash01 } from './noise';

export const rand=(i:number,k=0)=>hash01(i,k,9123);
// Share the footprint of the tall scenery with the steering assist. Reserve
// a clear route down the valley and space around the bridge openings.
type Plant = {kind:'cypress'|'lily'|'tower'|'tree'|'rock'; x:number; z:number; y:number;
  scale:number; yaw:number; height:number; radius:number; variant:number};
const layouts=new Map<District,Plant[]>();
export function layout(zone:District) {
  const saved=layouts.get(zone);
  if(saved) return saved;
  const list:Plant[]=[];
  function add(kind:Plant['kind'],x:number,z:number,scale:number,yaw:number,height:number,radius:number,variant=0,y=groundAt(zone.x+x,zone.z+z)){
    list.push({kind,x,z,scale,yaw,height:height*scale,radius:radius*scale,variant,y});
  }
  if(zone.kind==='marsh'){
    for(let i=0;i<234;i++){
      const x=rand(i,43)*1460-730,z=rand(i,28)*1460-730;
      const h=groundAt(zone.x+x,zone.z+z);
      if(h>0 && Math.abs(x)>84) add('cypress',x,z,.6+rand(i)*.95,i,76,35);
      else if(!h && rand(i,23)<.64) add('lily',x,z,.64+rand(i)*.73,i,0,0);
    }
  } else if(zone.kind==='spire'){
    for(const z of [-385,330])for(const side of [-1,1])add('tower',side*192,z,1,0,280,43,0,67);
    for(let i=0;i<96;i++){
      const x=(220+rand(i,81)*490)*(i%2?1:-1),z=rand(i,29)*1410-705;
      if(Math.abs(Math.abs(z)-350)<95)continue;
      if(i%7) add('tree',x,z,1.6+rand(i),i,78,39);
      else add('tower',x,z,.7+rand(i)*.56,i,280,43);
    }
  } else if(zone.kind==='chimneys'){
    for(let i=0;i<94;i++){
      const z=rand(i,28)*1450-725;
      const x=(i%2?1:-1)*(110+rand(i,42)*520)+48*Math.sin(z/142);
      if(Math.abs(x)<100) continue;
      add('rock',x,z,.61+rand(i)*.82,i,(86+rand(i%10+1)*94)*(.72+rand(i,72)*.68),41,i);
    }
  }
  layouts.set(zone,list);
  return list;
}
