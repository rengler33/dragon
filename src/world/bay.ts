import { lighthouseLight, litBuildings } from './nightLights';
import { mediterraneanSteps } from './mediterranean';
import { finish } from './steps';
import * as T from 'three';
import { Batch } from './batch';
import { beaconX, archRoof, archTop, arches, coast, hasArches, stacks } from './coasts';
import type { District } from './districts';
import { hash01 } from './noise';
import { groundAt } from './terrain';

const box=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(),post=new T.CylinderGeometry(.85,1,1,7);
const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const wood=0x63382a,board=0xb27543;
type Point=[number,number,number];

export function palm(b:Batch,x:number,y:number,z:number,s:number,a:number){
  b.add(post,board,x,y+6*s,z,.68*s,14*s,.68*s);
  for(let j=0;j<9;j++){
    const angle=a+j*2.4;
    for(let k=0;k<3;k++){
      const r=(1.5+3*k)*s;
      b.add(box,j%2?0x278437:0x6dbd37,x+r*Math.sin(angle),y+(14+[0,.6,-.55][k])*s,z+r*Math.cos(angle),
        (k===1?2.8:1.6)*s,.36*s,3.5*s,angle,[.5,-.1,-.66][k]);
    }
  }
}

export function arch(b:Batch,x:number,z:number){
  const span=x===0?62:130;
  const tint=new T.Color();
  function quad(a:Point,c:Point,d:Point,e:Point,color:number){
    tint.setHex(color);
    for(const v of [a,c,d,a,d,e]){
      b.positions.push(...v);
      b.colors.push(tint.r,tint.g,tint.b);
    }
  }
  function at(i:number,j:number,f:number):Point{
    const u=i*10,v=j*(span+7*Math.sin(i*.89)+4*Math.sin(i*2.1)-9*Math.sin(f*Math.PI+i*.6))/10;
    const low=archRoof(u,v);
    // Let the flared arch feet plunge into the sea at the tunnel edges.
    const footing=70*Math.max(0,(Math.abs(u)-125)/85);
    return [x+u,low+(archTop(u,v)-low)*f-footing*(1-f),z+v];
  }
  for(const i of [-21,21])for(let j=-10;j<10;j++){
    quad(at(i,j,0),at(i,j,1),at(i,j+1,1),at(i,j+1,0),0x827f74);
  }
  for(let i=-21;i<21;i++){
    for(let j=-10;j<10;j++) for(const f of [0,1]){
      quad(at(i,j,f),at(i+1,j,f),at(i+1,j+1,f),at(i,j+1,f),f?0x337a34:0x514d44);
    }
    for(const j of [-10,10])for(let k=0;k<9;k++){
      const color=k===8?0x517e39:[0x858374,0x8e8b7b,0x817f73,0x969385][Math.floor(hash01(i,1,57)*4)];
      quad(at(i,j,k/9),at(i+1,j,k/9),at(i+1,j,(k+1)/9),at(i,j,(k+1)/9),color);
    }
    for(let k=0;k<5;k++){
      const [u,h,v]=at(i,hash01(i,k,285)*19-9.5,1);
      b.add(rock,k%2?0x286a37:0x489335,u,h+4,v,16,8+7*hash01(i,k,31),14,i);
    }
  }
}

function fishingVillage(b:Batch){
  for(let i=0;i<76;i++)b.add(box,board,385,5,390+i*4,10,1,3.9);
  for(let i=0;i<10;i++){
    const side=i%2?1:-1,x=385+side*27,z=420+26*i;
    const wall=[0x248e92,0xd89743,0xf0cf92,0xa44026][i%4];
    b.add(box,wood,x-side*4,5,z,42,1.5,31);
    for(const u of [-13,0,13])for(const v of [-12,12])
      b.add(post,wood,x+u,-20,z+v,1.05,52,1.05);
    b.add(box,wall,x,12,z,23,14,21);
    for(const d of [-1,1]){
      b.add(box,i%3?0x98482b:0x266875,x,21,z+d*7,30,1.6,15,0,-.71*d);
      for(const u of [-8,8]){
        b.add(box,wood,x+u,12,z+d*10.6,5,6,1);
        b.add(box,0xffce71,x+u,12,z+d*11,4,5,.5);
      }
      b.add(box,wood,x+d*11.6,11,z,1,10,6);
      b.add(post,wood,x-side*20,10,z+12*d,.6,10,.6);
    }
    b.add(box,0xf2d7a6,x-side*16,16,z,11,1,26,Math.PI/2,side*.21);
  }
}

function longtail(i:number){
  const b=new Batch();
  for(let i=-8;i<=8;i++){
    const t=i/8;
    b.add(box,wood,0,1+3*t*t,i*2,6-4*t*t,2,2.15);
    for(const side of [-1,1]) b.add(box,i%3?0xc54720:0xffbe3b,side*(3-2*t*t),2+3*t*t,i*2,.6,1.3,2.15);
  }
  b.add(box,wood,0,6,17,1.2,7,1.3);
  b.add(box,0xf44752,0,8,17,2,2,2);
  b.add(box,[0x117b9e,0xed632c,0x17946c][i],0,7,0,9,.8,15);
  for(const side of [-1,1]){
    b.add(box,0xffefb5,side*4,7.45,0,.66,.18,15);
    b.add(rock,0xb2eff9,side*4,.22,-12,.6,.23,16,-side*.09);
  }
  for(const s of [-1,1])for(const t of [-1,1])b.add(post,wood,s*2.8,4,t*6,.25,6,.25);
  b.add(box,0x393339,0,2,-21,.65,.65,14,0,.23);
  return b.build()!;
}

function lighthouse(b:Batch,x:number,y:number,z:number){
  b.add(post,0x67676a,x,y-5,z,19,16,19);
  for(let i=0;i<5;i++)b.add(post,i%2?0xb83628:0xfff2dc,x,y+8+i*10,z,12-i,11,12-i);
  b.add(post,0x203751,x,y+54,z,12,3,12);
  b.add(post,0xffdc79,x,y+60,z,7,10,7);
  b.add(new T.ConeGeometry(10,10,8),0xaf3c28,x,y+69,z,1,1,1);
  for(let i=0;i<8;i++)b.add(post,0x24374a,x+7*Math.sin(i*Math.PI/4),y+60,z+7*Math.cos(i*Math.PI/4),.65,11,.65);
}

export function bay(group:T.Group,zone:District){
  return finish(baySteps(group,zone));
}

/** bay(), pausing between pieces. */
export function* baySteps(group:T.Group,zone:District){
  const b=new Batch(),style=coast(zone);
  const h=(x:number,z:number)=>groundAt(zone.x+x,zone.z+z);
  const rand=(i:number,k:number)=>hash01(i,k,zone.seed+213);
  const boats:T.Mesh[]=[];
  const disposeVillage=style==='terrace'?yield* mediterraneanSteps(group,zone.seed):undefined;
  yield;
  if(hasArches(zone)){
    for(const {x,z} of arches){
      arch(b,x,z);
      yield;
    }
    fishingVillage(b);
    yield;
    for(let i=0;i<3;i++){
      boats.push(new T.Mesh(longtail(i),mat));
      yield;
    }
    group.add(...boats);
    for(const s of stacks(zone)){
      yield;
      for(let i=0;i<56;i++){
        const a=i*2.4,r=s.r*(.76*rand(i,s.x|0)+(i%5===0?.67:0));
        const x=s.x+r*Math.sin(a),z=s.z+r*Math.cos(a),y=h(x,z);
        if(y>30){
          const w=8+rand(i,9)*11;
          b.add(rock,[0x19553a,0x327639,0x4c9639,0x175333][i%4],x,y,z,w,w*.74,w,i);
        }else if(y>2)palm(b,x,y,z,.7+rand(i,1),i);
      }
    }
  }else if(style==='ice'){
    for(const s of stacks(zone)){
      b.add(rock,0xdbfbff,s.x,h(s.x,s.z)-5,s.z,s.r*.65,22,s.r*.57,s.z);
    }
  }else if(style==='atoll'){
    for(let i=0;i<380;i++){
      if(!(i&15))yield;
      const a=i*2.4,r=510+200*rand(i,4),x=r*Math.sin(a),z=r*Math.cos(a);
      const y=h(x,z);
      if(y>2)palm(b,x,y,z,.7+rand(i,3),i);
    }
  }else if(style==='basalt'){
    // Wind-worn remnants of an old colonnade above the black sand.
    for(let i=0;i<13;i++){
      const a=i*.48,x=-94+53*Math.sin(a),z=128+53*Math.cos(a);
      const rise=12+30*rand(i,2),base=h(x,z);
      b.add(post,0x675756,x,base+rise/2-6,z,6,rise+12,6);
      b.add(box,0xa79377,x,base+rise,z,14,3,14,a);
      b.add(box,0x847567,x,base,z,17,8,17,a);
    }
  }
  let beacon:T.Mesh|undefined;
  if(style==='cliffs'||style==='glacier'||style==='basalt'||style==='terrace'){
    const x=beaconX(style);
    const tower=new Batch(new Set([0xffdc79]));
    lighthouse(tower,0,0,0);
    yield;
    beacon=new T.Mesh(tower.build()!,litBuildings);
    beacon.add(lighthouseLight(0,60,0));
    beacon.position.set(x,h(x,120),120);
    group.add(beacon);
  }
  yield;
  const geometry=yield* b.steps();
  if(geometry)group.add(new T.Mesh(geometry,mat));
  return {group,update(t:number){
    boats.forEach((boat,i)=>{
      const pulse=t*(.18+i*.06)+i+zone.phase;
      const a=t*.097+zone.phase+i*2*Math.PI/3+.24*Math.sin(pulse);
      const rx=55+6*i,rz=126-10*i;
      boat.position.set(224+rx*Math.sin(a),.21*Math.sin(t*2+i),540+rz*Math.cos(a));
      boat.rotation.set(-.035-.024*Math.cos(pulse),Math.atan2(rx*Math.cos(a),-rz*Math.sin(a)),.035*Math.cos(t*1.5+i),'YXZ');
    });

  },dispose(){disposeVillage?.();geometry?.dispose();beacon?.geometry.dispose();boats.forEach(boat=>boat.geometry.dispose());}};
}
