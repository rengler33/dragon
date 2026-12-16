import { nearbySites, type District } from '../src/world/districts';

// Search outward from home for actual generated examples, independent of
// where any particular template happens to appear for this seed.
export function examples(kind:District['kind'],count:number,accept?:(d:District)=>boolean):District[];
export function examples(kind:'glass'|'volcano',count:number):{x:number;z:number}[];
export function examples(kind:string,count:number,accept?:(d:District)=>boolean){
  const found=new Map<string,{x:number;z:number}>();
  for(let r=1;r<=120;r++)for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
    if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
    for(const site of nearbySites(i*9000,j*9000)){
      if(site.kind!==kind || ('seed' in site && (!site.seed || (accept && !accept(site)))))continue;
      found.set(site.x+','+site.z,site);
      if(found.size===count)return [...found.values()];
    }
  }
  throw Error('Insufficient examples of '+kind);
}
