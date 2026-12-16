import { expeditions, parkHeight, headBed, waterLevel } from './expeditions';
import { lagoonBed } from './tidewater';
import { alpineHeight, hollowHeight } from './highCountry';
import { fallsLip, mineralRadius, reefBed, riceLevel } from './naturalSites';
import { climateAt } from './climate';
import { shoreDistance } from './continents';
import { bayHeight } from './coasts';
import { WORLD_SEED } from './seed';
import { hash2, hash01, simplex2, smoothstep } from './noise';

// Fixed jump destinations also supply the scenery templates for distant sites.
const types=[
  {kind:'marsh',x:-4000,z:-4000,sky:0xaccdb4,ground:[0.105,0.25,0.108]},
  {kind:'spire',x:4000,z:-4000,sky:0xffdfc8,ground:[0.18,0.35,0.16]},
  {kind:'chimneys',x:-4000,z:4000,sky:0xffc890,ground:[0.69,0.31,0.15]},
  {kind:'surf',x:4000,z:4000,sky:0x9ecdec,ground:[0.06,0.29,0.42]},
  {kind:'salt',x:8000,z:-4000,sky:0xf3b9cf,ground:[0.94,0.75,0.69]},
  {kind:'river',x:0,z:-4000,sky:0xffdfc1,ground:[0.19,0.36,0.12]},
  {kind:'forge',x:8000,z:4000,sky:0xe9cbb2,ground:[.22,.17,.14]},
  {kind:'fjord',x:4000,z:8000,sky:0xc6cfef,ground:[.12,.26,.21]},
  {kind:'caldera',x:-8000,z:8000,sky:0x99d4db,ground:[.10,.25,.14]},
  {kind:'bay',x:12000,z:8000,sky:0xa3dede,ground:[.05,.29,.09]},
  {kind:'grove',x:0,z:8000,sky:0x87ced0,ground:[.036,.105,.04]},
] as const;
const highCountry=[
  {kind:'hollow',x:36000,z:16000,sky:0xa6dbf5,ground:[.21,.48,.06]},
  {kind:'tussock',x:-12000,z:-32000,sky:0x92c3e6,ground:[.58,.39,.15]},
  {kind:'glacial',x:20000,z:-32000,sky:0x8cc6ea,ground:[.08,.23,.065]},
] as const;
const originalReserves=[
  {kind:'redwoods',x:-12000,z:0,sky:0xa8cec4,ground:[.067,.15,.043]},
  {kind:'pillars',x:20000,z:0,sky:0xc0d9de,ground:[.075,.22,.08]},
  {kind:'springs',x:4000,z:16000,sky:0x9adaf5,ground:[.46,.42,.19]},
  {kind:'basalt',x:4000,z:-16000,sky:0xb7ccde,ground:[.084,.098,.126]},
  {kind:'socotra',x:-12000,z:16000,sky:0xffdda5,ground:[.66,.4,.19]},
  {kind:'dunes',x:-28000,z:0,sky:0x8ad5f3,ground:[.95,.84,.61]},
  {kind:'windows',x:20000,z:-16000,sky:0x95cced,ground:[.57,.19,.075]},
  {kind:'icefall',x:-12000,z:-16000,sky:0xbad4e8,ground:[.57,.79,.94]},
  {kind:'baobabs',x:20000,z:16000,sky:0xffc07d,ground:[.54,.29,.074]},
  {kind:'flamingos',x:4000,z:32000,sky:0xffd1c8,ground:[.42,.48,.18]},
  {kind:'aurora',x:36000,z:0,sky:0x182957,ground:[.43,.6,.84]},
  {kind:'falls',x:-28000,z:-16000,sky:0xbde3ee,ground:[.11,.28,.08]},
  {kind:'paddies',x:-28000,z:16000,sky:0xffdfb2,ground:[.31,.46,.064]},
  {kind:'geysers',x:4000,z:-32000,sky:0xa1d3ee,ground:[.7,.59,.42]},
  {kind:'reef',x:20000,z:32000,sky:0x87d7f4,ground:[.76,.66,.39]},
] as const;
const reserves=[...originalReserves,...highCountry,...expeditions];
export const isReserve=(zone:District)=>reserves.some(d=>d.kind===zone.kind);
const cove={kind:'cove',x:-12000,z:32000,sky:0x88d8ed,ground:[.87,.68,.36]} as const;
const lagoon={kind:'lagoon',x:-28000,z:32000,sky:0x8cdbe8,ground:[.95,.83,.58]} as const;
type Template=typeof types[number]|typeof reserves[number]|typeof cove|typeof lagoon;
export type District=Omit<Template,'x'|'z'> & {
  x:number; z:number; seed:number; phase:number; stretch:number; width:number;
};
const templates:District[]=[...types,...reserves,cove,lagoon].map(t=>({...t,seed:0,phase:0,stretch:1,width:1}));
export const districts=templates.slice(0,types.length);

const volcano={x:-5300,z:0,kind:'volcano'} as const;
const glass={x:0,z:5200,kind:'glass'} as const;
type Site=District | {x:number;z:number;kind:'volcano'|'glass'};
const fixed:Site[]=[...templates,volcano,glass];

// Adjacent candidates stay at least 4 km apart, enough for both terrain
// transitions. Empty cells leave long stretches of uninterrupted wilderness.
function candidate(i:number,j:number):Site|undefined{
  const roll=(salt:number)=>hash01(i,j+317,WORLD_SEED+salt);
  const x=i*9000+Math.round(4900*(roll(51)-.5));
  const z=j*9000+Math.round(4900*(roll(52)-.5));
  if(Math.hypot(x,z)<11500 || fixed.some(p=>(p.x-x)**2+(p.z-z)**2<4000**2))return;
  const shore=shoreDistance(x,z);
  // Keep generated destinations on land or close to the coastline.
  if(shore < -1200)return;
  const density=shore < 0 ? .18 : shore < 1200 ? .64 : .55;
  if(roll(53)>density)return;
  const choice=roll(54);
  if(choice<.12)return {x,z,kind:'volcano'};
  if(choice<.23 && shore>900)return {x,z,kind:'glass'};
  const climate=climateAt(x,z);
  const pool:District['kind'][]=shore<1200 ? ['bay','cove','lagoon','surf','reef']
    :climate>.24 ? ['fjord','forge','icefall','glacial','tussock','aurora','fuji']
    :climate<-.24 ? ['salt','chimneys','sonora','dunes','vlei','baobabs','mars']
    :['marsh','spire','river','grove','caldera','redwoods','springs','pillars','hollow','paddies','falls','torrent','karstlakes','moonwood','beehives','geysers','basalt','windows','socotra','flamingos'];
  const kind=pool[Math.floor(roll(55)*pool.length)];
  const base=templates.find(t=>t.kind===kind)!;
  const seed=hash2(i,j+317,WORLD_SEED+5011)||1;
  return {...base,x,z,seed,phase:hash01(0,1,seed)*6.28,
    stretch:.63+.88*hash01(0,2,seed),width:.76+.56*hash01(0,3,seed)};
}

// Cache a 4 km neighbourhood around each lookup cell, including the entire
// scenery streaming margin. All workers derive the same sites independently.
const nearby=new Map<number,Site[]>();
export function nearbySites(x:number,z:number){
  const a=Math.round(x/4000),b=Math.round(z/4000),key=a*8388608+b;
  const cached=nearby.get(key);
  if(cached)return cached;
  const close=(p:Site)=>Math.abs(p.x-a*4000)<=6000 && Math.abs(p.z-b*4000)<=6000;
  const sites=fixed.filter(close);
  const u=Math.round(a*4000/9000),v=Math.round(b*4000/9000);
  for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
    const p=candidate(i,j);
    if(p && close(p))sites.push(p);
  }
  if(nearby.size>=128)nearby.delete(nearby.keys().next().value!);
  nearby.set(key,sites);
  return sites;
}

export function specialCenter(kind:'glass'|'volcano',x:number,z:number){
  let best:{x:number;z:number}=kind==='glass'?glass:volcano;
  let distance=4000**2;
  for(const site of nearbySites(x,z)){
    if(site.kind!==kind)continue;
    const d=(site.x-x)**2+(site.z-z)**2;
    if(d<distance){distance=d;best=site;}
  }
  return best;
}

export function districtAt(x:number,z:number){
  for(const zone of nearbySites(x,z)){
    if(!('seed' in zone))continue;
    const dx=x-zone.x,dz=z-zone.z;
    const edge=zone.kind==='grove'?1250:1650;
    if(dx*dx+dz*dz>=edge**2)continue;
    const r=Math.sqrt(dx*dx+dz*dz);
    // Distort only the blend, leaving authored flight paths and the outer
    // boundary untouched. Both ends still fade with zero slope.
    const t=smoothstep(edge,920,r);
    const weight=!zone.seed || t===0 || t===1 ? t : t+t*(1-t)*simplex2(x/390,z/390,WORLD_SEED+128);
    return {zone,dx,dz,r,weight};
  }
}

// Town coordinates run along the water, with a level strip on each bank.
export function riverBend(zone:District,z:number){
  return 26*Math.sin(z/218+zone.phase)+10*Math.sin(z/122-zone.phase);
}

export function riverBridges(zone:District){
  const gap=340+48*Math.sin(zone.phase);
  return [-gap,0,gap].map(z=>({x:riverBend(zone,z),z}));
}

export function fjordAxis(zone:District,z:number){
  return 33*Math.sin(z/163+zone.phase);
}

// The uncut cone is also the top of the rock bridge above the entrance.
export function craterHeight(zone:District,x:number,z:number){
  const r=Math.hypot(x,z),a=Math.atan2(x,z),p=zone.phase;
  const flank=Math.sin(11*a+p)+.55*Math.cos(23*a-p)+.28*Math.sin(39*a);
  const ridge=552+20*flank+19*Math.sin(5*a+p);
  const crest=412+38*flank+26*Math.cos(6*a-p)-86*smoothstep(-.78,-1,Math.cos(a));
  const bed=-26+43*smoothstep(145,235,r+9*flank);
  return bed+crest*smoothstep(205,ridge,r)*smoothstep(1000,ridge,r);
}

// Curving shelves rise northwards. Terrain and mineral pools share this contour.
export function springLevel(x:number,z:number,phase:number){
  return Math.max(0,Math.min(13,(684-z-.00052*x*x+26*Math.sin(x/69+phase)
    +10*Math.sin(x/26+z/131)+16*Math.sin(z/86+x/120))/105));
}

export function districtHeight(x:number,z:number,base:number){
  const d=districtAt(x,z);
  if(!d) return base;
  const {dx,dz,r,zone,weight}=d;
  const {phase,stretch,width}=zone;
  const u=dx/width+phase*63, v=dz/stretch-phase*94;
  const shore=zone.seed ? r*(1+.14*Math.sin(dx/211+phase)*Math.cos(dz/174))+55*(width-1) : r;
  const wave=Math.sin(u/78+Math.cos(v/96))*Math.cos(v/112);
  let h:number;
  switch(zone.kind){
    case 'torrent': case 'karstlakes': case 'fuji': case 'mars':
    case 'moonwood': case 'sonora': case 'beehives': case 'vlei':
      h=parkHeight(zone.kind,dx,dz,phase);break;
    case 'hollow': h=hollowHeight(dx,dz,phase);break;
    case 'glacial':
    case 'tussock': h=alpineHeight(dx,dz,phase,zone.kind==='glacial');break;
    case 'lagoon': h=lagoonBed(dx,dz,phase);break;
    case 'cove': {
      // Broken horseshoe with a narrow northern escape and a wide sea gate.
      const ridge=Math.abs(r-567-39*wave-23*Math.sin(dx/51+phase));
      const opening=smoothstep(dz>0?115:62,dz>0?210:146,Math.abs(dx));
      const shore=smoothstep(192,128,ridge);
      const cliff=smoothstep(128,48,ridge);
      h=-23+wave*6+opening*(shore*32+cliff*(139+79*wave+52*Math.sin(dz/52+phase)));
      const west=Math.hypot(dx+272,dz+108);
      h=Math.max(h,-25+34*smoothstep(135,74,west)+18*smoothstep(60,34,west));
      for(const side of [-1,1]){
        const dist=Math.hypot(dx-side*205,dz-465);
        h=Math.max(h,-24+smoothstep(119,67,dist)*(242+31*wave));
      }
      break;
    }
    case 'aurora': {
      const channel=Math.abs(dx-63*Math.sin(dz/137+phase));
      h=-13+smoothstep(94,166,channel)*(31+wave*12)+smoothstep(294,860,channel)*(93+78*wave);
      break;
    }
    case 'falls': {
      const lip=fallsLip(dx,phase);
      const cliff=smoothstep(8,-13,dz-lip);
      const banks=smoothstep(500,620,Math.abs(dx));
      const gorge=smoothstep(115,212,Math.abs(dx+54*Math.sin(dz/83)))*smoothstep(135,299,dz);
      h=-24+cliff*193+(1-cliff)*gorge*(137+41*wave)+banks*(51+wave*42)
        +cliff*smoothstep(-510,-730,dz)*(42+23*wave);
      const source=waterLevel('falls',dx,dz,phase)+headBed('falls',dx,dz,phase);
      h+=(source-h)*smoothstep(-84,-206,dz);
      break;
    }
    case 'paddies': {
      const q=riceLevel(dx,dz,phase);
      const step=Math.floor(q),f=q-step;
      h=8+17*(step+smoothstep(.80,1,f))+smoothstep(620,920,r)*(69+64*wave)
        -17*smoothstep(41,10,Math.abs(dx-62*Math.sin(dz/157+phase)-19*Math.sin(dz/64)));
      break;
    }
    case 'geysers': {
      const d=mineralRadius(dx,dz,phase);
      h=-29+33*smoothstep(.48,1.1,d)+smoothstep(1.36,2.8,d)*(24+17*wave)
        +smoothstep(470,930,r)*(147+88*wave);
      break;
    }
    case 'reef': h=reefBed(dx,dz,phase);break;
    case 'dunes': {
      // Offset crescent crests and steepen the lee side of each dune.
      const w=dx/65+phase+.46*Math.sin(dz/124);
      const a=dz/39+.81*Math.cos(w)+.48*Math.sin(dx/135+dz/112);
      const ridge=.5+.5*Math.sin(a-.55*Math.cos(a));
      h=-14+ridge*49+10*Math.sin(w+dz/150)+7*wave;
      break;
    }
    case 'windows': {
      const fins=Math.abs(Math.sin(dx/82+.34*Math.sin(dz/155+phase)));
      h=20+9*wave+smoothstep(225,490,Math.abs(dx))*(42+178*fins**6+45*wave);
      break;
    }
    case 'icefall': {
      const shoulder=smoothstep(330,660,Math.abs(dx)+52*wave);
      h=-32+shoulder*(186+81*wave+70*Math.sin(dz/88));
      break;
    }
    case 'baobabs':
      h=22+9*wave+smoothstep(190,800,Math.abs(dx))*(24+27*wave)
        +smoothstep(540,900,-dz)*(54+31*wave);
      break;
    case 'flamingos':
      h=-6+smoothstep(235,390,Math.abs(dx)+48*wave+dz*.06)*18+
        smoothstep(490,840,Math.abs(dx))*(123+85*wave)+smoothstep(610,800,Math.abs(dz))*24;
      break;
    case 'redwoods':
      h=17+6*wave+smoothstep(65,630,Math.abs(dx))*(56+45*wave)
        -25*smoothstep(43,14,Math.abs(dx-33*Math.sin(dz/124+phase)));
      break;
    case 'pillars':
      h=-12+27*smoothstep(32,104,Math.abs(dx-34*Math.sin(v/125)))+
        smoothstep(150,720,Math.abs(dx))*(104+78*wave);
      break;
    case 'basalt':
      h=-25+smoothstep(330,680,Math.abs(dx))*(132+60*wave);
      break;
    case 'socotra':
      h=32+23*wave+smoothstep(180,590,Math.abs(dx))*(76+53*wave)
        +54*smoothstep(420,650,-dz)-92*smoothstep(580,860,dz);
      break;
    case 'springs': {
      const q=springLevel(dx,dz,phase);
      h=12+16*(Math.floor(q)+smoothstep(.78,1,q-Math.floor(q)))+wave*16*smoothstep(775,935,r);
      break;
    }
    case 'grove':
      h=16+wave*8+4*Math.sin(u/42+v/92)+smoothstep(180,760,Math.abs(dx))*(43+39*wave);
      break;
    case 'bay': h=bayHeight(zone,dx,dz,r,wave); break;
    case 'caldera': {
      const cut=smoothstep(185,290,dz)*smoothstep(210,110,Math.abs(dx));
      h=craterHeight(zone,dx,dz)*(1-cut)+cut*(12+5*wave);
      break;
    }
    case 'forge': {
      const bank=smoothstep(260,620,Math.abs(dx));
      h=16+bank*(62+31*wave+19*Math.cos(v/64))+smoothstep(680,930,r)*(37+30*wave);
      break;
    }
    case 'fjord': {
      const bank=Math.abs(dx-fjordAxis(zone,dz));
      const shore=Math.hypot(bank,Math.max(0,-dz-95));
      const peaks=.5+.5*Math.sin(u/78+Math.cos(v/87))*Math.cos(v/128);
      const forest=smoothstep(-245,-415,dz);
      h=-23+31*smoothstep(92,136,shore)+forest*(28+wave*17)
        +smoothstep(285,585,bank)*(184+peaks**2*363+47*Math.cos(v/83));
      break;
    }
    case 'river': {
      const bank=Math.abs(dx-riverBend(zone,dz));
      const peaks=(.5+.5*Math.sin(u/69+Math.cos(v/88))*Math.cos(v/91))**3;
      h=-9+15*smoothstep(54,80,bank)
        +smoothstep(310,510,bank)*(32+wave*28+peaks*315);
      break;
    }
    case 'marsh': h=-1.8+(width-1)*6+5*wave+2*Math.sin(v/43+u/52); break;
    case 'spire': h=28+Math.min(1,Math.abs(dx)/(410*width))*(95*stretch+41*wave)+16*Math.sin(v/175);break;
    case 'chimneys': h=66+wave*28+35*Math.sin(u/235);break;
    case 'surf': h=-27+smoothstep(610,940,shore)*(52+41*wave);break;
    case 'salt': h=-2+smoothstep(410,740,shore)*9+2.7*Math.sin(shore/(39*stretch)+wave*2);break;
  }
  return base+(h-base)*weight;
}
