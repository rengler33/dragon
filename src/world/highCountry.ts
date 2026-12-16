import { simplex2, smoothstep } from './noise';

// The stream, two footpaths and mill share a gentle curve through the village.
export function brook(z:number){
  return 28*Math.sin(z/131)+12*Math.sin(z/62);
}
export const footbridges=[-340,0,362];
export const mill={x:169,z:75};
export const cottages=Array.from({length:14},(_,i)=>{
  const side=i%2?1:-1;
  const z=491-Math.floor(i/2)*158+(i%2?47:0);
  const x=side*Math.max(104,side*brook(z)+135+26*Math.sin(i*4));
  return {x,z,yaw:-side*.87,variant:1+i%5};
}).filter(home=>Math.hypot(home.x-mill.x,home.z-mill.z)>120);

function meadow(x:number,z:number,phase:number){
  return 21+13*Math.sin(x/80+phase)*Math.cos(z/75)+8*Math.sin(z/64+x/70)
    +smoothstep(135,593,Math.abs(x))*(68+46*Math.sin(x/87+z/83)+19*Math.cos(z/47));
}

export function hollowHeight(x:number,z:number,phase:number){
  const d=Math.abs(x-brook(z));
  let h=meadow(x,z,phase);
  if(Math.abs(x)<282){
    for(const p of cottages){
      const dx=x-p.x,dz=z-p.z;
      if(Math.abs(dx)>86||Math.abs(dz)>86)continue;
      const level=meadow(p.x,p.z,phase);
      h+=(level-h)*smoothstep(86,51,Math.hypot(dx,dz));
    }
    h+=(33-h)*smoothstep(103,40,Math.hypot(x-mill.x,z-mill.z));
  }
  return -7+smoothstep(12,34,d)*13+smoothstep(32,102,d)*(h-6);
}

// Several glacial channels separate and rejoin on a gravel bed.
export function braid(x:number,z:number,phase:number){
  const u=x-65*Math.sin(z/210+phase);
  return Math.min(Math.abs(u-57*Math.sin(z/86)),Math.abs(u+98*Math.sin(z/137+1)),
    Math.abs(u-94-64*Math.cos(z/116+phase)));
}

export function alpineHeight(x:number,z:number,phase:number,lake:boolean){
  const u=x+phase*118;
  const noise=simplex2(u/150,z/220,523);
  const fine=simplex2(u/58,z/75,623);
  const valley=Math.abs(x+55*Math.sin(z/175+phase));
  const distance=braid(x,z,phase)+fine*6;
  const gravel=-9+smoothstep(9,32,distance)*13+smoothstep(34,117,distance)*(15+noise*12);
  const bank=valley-253+46*Math.sin(z/95)+noise*39;
  const pool=smoothstep(-220,290,z);
  let floor=lake?gravel+pool*(-52+58*smoothstep(-76,7,bank)-gravel):gravel;
  if(!lake){
    const spur=Math.hypot((x+239)/162,(z+62)/234)+.061*noise+.025*fine;
    const tor=178+noise*2+fine;
    floor+=(tor-floor)*smoothstep(1.25,.42,spur);
  }
  // Two broken ridges with a low saddle at the far end of the valley.
  const flank=Math.max(valley,(-z-558)*.97);
  const ridge=flank+(lake?-32:-146)+noise*27+fine*8;
  const peak=1-Math.abs(simplex2(u/664,z/491,772));
  const summit=244+214*peak+38*noise+13*fine;
  const spur=46*Math.sin(z/174+phase)+23*Math.cos(z/58+x/73);
  return floor+smoothstep(216,801,ridge+spur)*summit*(1-.48*smoothstep(805,1060,ridge));
}
