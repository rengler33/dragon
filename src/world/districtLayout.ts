import { riverBend, riverBridges, type District } from './districts';
import { groundAt } from './terrain';
import { hash01 } from './noise';

export const rand=(i:number,k=0)=>hash01(i,k,9123);
// Both the rendered pillar and its steering volume need the same profile.
export function chimneySeed(zone:District,index:number){
  return 1+index%10+10*(zone.seed%100000);
}

// Share the footprint of the tall scenery with the steering assist. Reserve
// a clear route down the valley and space around the bridge openings.
type Plant = {kind:'pagoda'|'courtyard'|'blossom'|'cypress'|'lily'|'tower'|'tree'|'rock'; x:number; z:number; y:number;
  scale:number; yaw:number; height:number; radius:number; variant:number};
// Variable spans share their endpoints with the gatehouse positions.
export function crossings(zone:District){
  if(!zone.seed) return [-385,330].map(z=>({z,half:192}));
  const count=1+Math.floor(hash01(9,1,zone.seed)*3);
  return Array.from({length:count},(_,i)=>({
    z:(i-(count-1)/2)*480+(hash01(i,52,zone.seed)-.5)*220,
    half:165+hash01(i,53,zone.seed)*86,
  }));
}
const layouts=new WeakMap<District,Plant[]>();
export function layout(zone:District) {
  const saved=layouts.get(zone);
  if(saved) return saved;
  const list:Plant[]=[];
  const roll=(i:number,k=0)=>hash01(i,k,9123^zone.seed);
  function add(kind:Plant['kind'],x:number,z:number,scale:number,yaw:number,height:number,radius:number,variant=0,y=groundAt(zone.x+x,zone.z+z)){
    list.push({kind,x,z,scale,yaw,height:height*scale,radius:radius*scale,variant,y});
  }
  if(zone.kind==='river'){
    const bridges=riverBridges(zone);
    // Stagger the landmarks on opposite banks and let smaller homes
    // line the waterfront between them. Keep the bridge approaches open.
    const first=roll(1,83)<.5?1:-1;
    for(const side of [-1,1]){
      for(let row=-6;row<=6;row++){
        const z=row*91+12*(roll(row,side)-.5);
        const bank=riverBend(zone,z),yaw=-side*Math.PI/2;
        const tower=side===first ? Math.abs(row)===5 : row===-2;
        if(tower) add('pagoda',bank+side*165,z,1.54+.55*roll(row,23),yaw,70,27);
        else if(bridges.every(b=>Math.abs(z-b.z)>54))
          add('courtyard',bank+side*136,z,.86+.16*roll(row,side+16),yaw,33,49,roll(row,side+6)>.55?1:0);
        if(roll(row,side+43)<.83)
          add('courtyard',bank+side*252,z,.84+.18*roll(row,side+38),yaw,33,49,1);
      }
      for(let i=0;i<100;i++){
        const z=roll(i,side+21)*1320-660;
        const distance=i<28?86:315+roll(i,side+50)*312;
        if(distance<100 && bridges.some(b=>Math.abs(z-b.z)<34)) continue;
        const x=riverBend(zone,z)+side*distance;
        if(Math.hypot(x,z)>890 || list.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+12)) continue;
        add('blossom',x,z,.7+roll(i,side+3)*.65,i,39,19,i%3);
      }
    }
  } else if(zone.kind==='marsh'){
    for(let i=0;i<Math.round(234*zone.width);i++){
      const x=roll(i,43)*1460-730,z=roll(i,28)*1460-730;
      const h=groundAt(zone.x+x,zone.z+z);
      if(h>0 && Math.abs(x)>84) add('cypress',x,z,.6+roll(i)*.95,i,76,35);
      else if(!h && roll(i,23)<.64) add('lily',x,z,.64+roll(i)*.73,i,0,0);
    }
  } else if(zone.kind==='spire'){
    const spans=crossings(zone);
    for(const {z,half} of spans)for(const side of [-1,1])add('tower',side*half,z,1,0,280,45,0,67);
    const towerInterval=zone.seed?5+Math.floor(roll(0,88)*6):7;
    for(let i=0;i<96;i++){
      const x=(220+roll(i,81)*490)*(i%2?1:-1),z=roll(i,29)*1410-705;
      if(zone.seed ? spans.some(b=>Math.abs(z-b.z)<110) : Math.abs(Math.abs(z)-350)<95)continue;
      // Low orchard trees along the banks frame the two gatehouses.
      if(i%towerInterval) add('tree',x,z,(1.6+roll(i))*(Math.abs(x)<335?.5:1),i,78,39);
      else add('tower',x,z,.7+roll(i)*.56,i,280,45,1+i%2);
    }
  } else if(zone.kind==='chimneys'){
    for(let i=0;i<Math.round(94*zone.width);i++){
      const z=roll(i,28)*1450-725;
      const x=(i%2?1:-1)*(110+roll(i,42)*520)+48*Math.sin(z/(142*zone.stretch)+zone.phase);
      if(Math.abs(x)<100) continue;
      add('rock',x,z,.61+roll(i)*.82,i,(86+rand(chimneySeed(zone,i))*94)*(.72+roll(i,72)*.68),41,i);
    }
  }
  layouts.set(zone,list);
  return list;
}
