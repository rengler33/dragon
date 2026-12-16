import { simplex2, smoothstep } from './noise';
import { fallsLip } from './naturalSites';

export const expeditions=[
  {kind:'torrent',x:-28000,z:-32000,sky:0x8ccfe0,ground:[.045,.22,.073]},
  {kind:'karstlakes',x:36000,z:-16000,sky:0xabcfe5,ground:[.11,.27,.055]},
  {kind:'fuji',x:36000,z:-32000,sky:0xffd5c7,ground:[.14,.25,.084]},
  {kind:'vlei',x:36000,z:32000,sky:0x78c8ea,ground:[.68,.16,.031]},
  {kind:'beehives',x:-44000,z:0,sky:0x91c8de,ground:[.56,.21,.054]},
  {kind:'sonora',x:-44000,z:16000,sky:0xffc590,ground:[.48,.255,.115]},
  {kind:'mars',x:-44000,z:-16000,sky:0xe59d70,ground:[.49,.126,.052]},
  {kind:'moonwood',x:4000,z:48000,sky:0x243375,ground:[.016,.022,.09]},
] as const;
export type Expedition=typeof expeditions[number]['kind'];
export const isExpedition=(kind:string):kind is Expedition=>expeditions.some(e=>e.kind===kind);
export type Waterway='torrent'|'karstlakes'|'falls';
export function lip(x:number,p:number){
  return -184+466*(1-Math.exp(-x*x/167000))+27*Math.sin(x/62+p)+11*Math.cos(x/27);
}
export function lakeAxis(z:number,p:number){return 73*Math.sin(z/135+p)+24*Math.sin(z/61);}
export function lakeLevel(z:number){
  let y=0;
  for(let i=0;i<6;i++)y+=(27+4*i)*smoothstep(556-i*202,524-i*202,z);
  return y+smoothstep(-510,-790,z)*108;
}
export function waterLevel(kind:Waterway,x:number,z:number,p:number){
  if(kind==='karstlakes')return lakeLevel(z);
  const big=kind==='torrent',edge=big?lip(x,p):fallsLip(x,p);
  return (big?374:174)+smoothstep(-242,-764,z)*(big?138:73)
    -(big?383:182)*smoothstep(edge-17,edge+(big?59:37),z);
}
// A hillside spring pool feeds a narrow upland stream. It fans out above
// the escarpment, where raised ribs of rock divide the water into curtains.
export function headBed(kind:Waterway,x:number,z:number,p:number){
  const lakes=kind==='karstlakes';
  const axis=lakes?lakeAxis(z,p):59*Math.sin(z/107+p)*smoothstep(-260,-519,z);
  const pool=smoothstep(114,14,Math.abs(z+724));
  const width=lakes?32+pool*86+smoothstep(-623,-470,z)*(98+61*Math.cos((z-641)*Math.PI/101))
    :48+pool*98+(kind==='torrent'?694:476)*smoothstep(-595,-193,z);
  const distance=Math.abs(x-axis)-width+9*Math.sin(z/23+x/37);
  const shore=smoothstep(-21,28,distance);
  return -12+shore*30+smoothstep(10,260,distance)*112+155*smoothstep(-766,-909,z);
}
export function pan(x:number,z:number,p:number){
  return Math.hypot((x+49*Math.sin(z/145+p))/368,z/688)+.083*simplex2(x/136,z/167,81);
}
export const craters=[[195,65,244],[-312,-358,178],[-370,426,99],[402,-506,142],[523,474,69],[73,-662,91]];
export function marsBed(x:number,z:number,p:number){
  const noise=simplex2(x/154,z/146,37);
  let h=104+16*noise+3*Math.sin(x/14+z/35+noise*2+p);
  for(const [a,b,r] of craters){
    const q=Math.hypot(x-a,z-b)/r+.021*noise;
    if(q<1.54)h+=r*(.29*Math.exp(-((q-1)**2)*43)-.31*smoothstep(.98,.46,q)+.125*smoothstep(.24,0,q));
  }
  return h;
}
export function parkHeight(kind:Expedition,x:number,z:number,p:number){
  const n=simplex2(x/151,z/170,62),f=simplex2(x/47,z/57,291);
  const bank=Math.abs(x+55*Math.sin(z/166+p));
  switch(kind){
    case 'torrent':{
      const edge=lip(x,p);
      const upper=waterLevel(kind,x,Math.min(z,edge-17),p)+headBed(kind,x,z,p);
      const rib=smoothstep(.14,.57,simplex2(x/57,z/275,385))*smoothstep(48,92,Math.abs(x));
      const pier=smoothstep(179,48,Math.abs(z-edge))*rib;
      const gorge=-35+smoothstep(560,846,bank)*(260+88*n);
      const drop=smoothstep(edge+14+84*pier,edge-24+64*pier,z);
      return gorge+(upper-gorge)*drop+pier*53;
    }
    case 'karstlakes':return waterLevel(kind,x,z,p)+headBed(kind,x,z,p)
      +smoothstep(176,530,bank)*(117+83*n+17*f);
    case 'fuji':{
      const d=Math.hypot(x+122,z+480);
      const flank=Math.max(0,1-d/670);
      return -28+687*flank**1.47-116*smoothstep(74,0,d)
        +flank*(n*19+f*9+14*Math.cos(32*Math.atan2(x+122,z+480)))*smoothstep(25,170,d)
        +smoothstep(218,442,bank)*(108+57*n)+smoothstep(515,789,z)*(63+17*f);
    }
    case 'vlei':{
      const ridge=x/137+.62*Math.sin(z/217+p)+.21*n;
      const dune=1-Math.abs(Math.sin(ridge));
      return 18+smoothstep(.79,1.47,pan(x,z,p))*(47+207*dune+42*n);
    }
    case 'beehives':{
      const u=x+28*Math.cos(z/85),v=z+34*Math.sin(x/137+p);
      const col=Math.round(u/193);
      const d=Math.hypot(u-193*col,v-211*(Math.round(v/211-.5*col)+.5*col));
      return 31+11*n+smoothstep(52,154,bank)*smoothstep(117,19,d+6*f)*(172+100*n);
    }
    case 'sonora':return 26+10*n+5*f+smoothstep(143,632,bank)*(136+136*n+39*f)
      +smoothstep(520,820,-z)*132;
    case 'mars':return marsBed(x,z,p);
    case 'moonwood':return -8+smoothstep(39,129,bank)*(43+23*n)+smoothstep(230,690,bank)*(151+85*n);
  }
}
