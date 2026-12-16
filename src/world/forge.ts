import { finish } from './steps';
import * as T from 'three';
import type { District } from './districts';
import { Batch } from './batch';
import { apron,mountainRadius,portal,summit,vault } from './mountain';
import { hash01 } from './noise';

const stone=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const box=new T.BoxGeometry(),gem=new T.OctahedronGeometry(),shaft=new T.CylinderGeometry(1,1,1,8);
const copper=0xb66b38,gold=0xf5b744,iron=0x302c40,granite=0x554c60,amber=0xffb532;
type Point=[number,number,number];

function* mountainSteps(zone:District){
  const b=new Batch(),tint=new T.Color();
  function face(a:Point,c:Point,d:Point,e:Point,color:number){
    tint.setHex(color);
    for(const v of [a,c,d,a,d,e]){
      b.positions.push(...v);
      b.colors.push(tint.r,tint.g,tint.b);
    }
  }
  // Continuous rock skin, then a separate inward-facing lining. The only
  // connections between them are the cut faces around the two open portals.
  const top=(x:number,z:number):Point=>[x,summit(zone,x,z),z];
  function ring(z:number,side:number):Point[]{
    const {width:w,height:h}=vault(zone,z);
    return [[side*w,-4,z],[side*w,h*.69,z],[side*w*.68,h,z],[0,h,z]];
  }
  for(let z=-portal;z<portal;z+=20){
    yield;
    for(let x=-mountainRadius;x<mountainRadius;x+=20){
      const a=top(x,z),c=top(x+20,z),d=top(x+20,z+20),e=top(x,z+20);
      const t=hash01(x,z,zone.seed);
      const color=a[1]>475+42*t?0xf2e4cd:a[1]>380?0x938285:t>.55?0x5f5357:0x65595b;
      face(a,c,d,e,color);
    }
    for(const side of [-1,1]){
      const a=ring(z,side),c=ring(z+20,side);
      for(let i=0;i<3;i++)face(a[i],a[i+1],c[i+1],c[i],[0x3b3449,0x493c51,0x292638][i]);
    }
  }
  for(const z of [-portal,portal]){
    yield;
    for(let x=-mountainRadius;x<mountainRadius;x+=20){
      const bottom=(u:number):Point=>[u,Math.abs(u)<=100?193:0,z];
      const a=bottom(x),c=bottom(x+20);
      if(x>=100 || x< -100) a[1]=c[1]=0;
      const edge=(p:Point,f:number):Point=>[
        p[0],p[1]+f*(summit(zone,p[0],z)-p[1]),
        z+Math.sign(z)*apron(zone,p[0])*(1-f)
      ];
      for(let k=0;k<5;k++){
        const t=hash01(x,k,zone.seed);
        face(edge(a,k/5),edge(c,k/5),edge(c,(k+1)/5),edge(a,(k+1)/5),
          k===4?0x806e70:t<.3?0x62545b:t<.7?0x584b52:0x705e58);
      }
    }
    for(const side of [-1,1]){
      const a=ring(z,side);
      face(a[1],a[2],[side*100,193,z],a[1],0x4a3e4e);
    }
  }
  return (yield* b.steps())!;
}

export function forge(group:T.Group,zone:District){
  return finish(forgeSteps(group,zone));
}

/** forge(), pausing between pieces. */
export function* forgeSteps(group:T.Group,zone:District){
  group.add(new T.Mesh(yield* mountainSteps(zone),stone));
  yield;
  const b=new Batch(),lit=new Batch();
  function block(color:number,x:number,y:number,z:number,w:number,h:number,d:number){
    b.add(box,color,x,y,z,w,h,d);
  }
  function light(color:number,x:number,y:number,z:number,w:number,h:number,d:number){
    lit.add(box,color,x,y,z,w,h,d);
  }
  // A processional road crosses an amber forge, a sapphire mine and a treasury.
  block(0x45384a,0,15,0,194,4,1212);
  for(const side of [-1,1]){
    block(copper,side*61,17,0,11,1.4,1210);
    light(amber,side*61,18,0,2,.8,1210);
    for(let i=-9;i<=9;i++){
      yield;
      const z=i*60,w=vault(zone,z).width;
      const x=side*(w-29),h=vault(zone,z).height;
      const tint=z>180?0xff9025:z< -180?0xffcc55:0x48f4ff;
      // Recessed galleries with illuminated windows down both sides.
      for(let j=0;j<3;j++){
        const level=35+j*51;
        block(iron,x,level,z,39,10,53);
        block(copper,x,level+5,z,40,2,54);
        for(const k of [-1,0,1]){
          block(granite,x,level+21,z+16*k,19,32,14);
          light(tint,x-side*10,level+22,z+16*k,2,18,6);
        }
      }
      if(i%3===0) continue;
      const col=side*(w*.78);
      b.add(shaft,granite,col,h*.45,z,13,h*.91,13);
      for(const level of [25,52,h*.67,h*.74]){
        block(iron,col,level,z,31,10,31);
        block(copper,col,level+4,z,33,2,33);
      }
      lit.add(gem,tint,col-side*13,88,z,6,22,8);
      // Crystal clusters grow out of the stone and hang overhead.
      for(let j=0;j<4;j++){
        const size=18+hash01(i,j,zone.seed)*42;
        lit.add(gem,j%2?tint:0xffe7ab,side*(w*.73+j*6),21+size*.29,z+15+j*4,6,size*.68,7);
      }
    }
    for(const z of [-400,0,400]){
      yield;
      const tint=z>0?0xff9232:z<0?0xffd358:0x52eaff;
      const h=vault(zone,z).height;
      for(let i=-2;i<=2;i++){
        const x=side*(151+Math.abs(i)*6),v=z+i*32;
        block(iron,x,112,v,22,210,23);
        for(const y of [32,175,209]) block(copper,x,y,v,30,8,30);
        light(tint,x-side*11,119,v,2,91,5);
      }
      block(iron,side*80,221,z,165,18,30);
      block(gold,side*80,213,z,165,3,32);
      b.add(shaft,copper,side*47,(h+220)/2,z,1.3,h-215,1.3);
      lit.add(gem,tint,side*47,207,z,10,24,10);
      for(let i=0;i<8;i++){
        const v=z-93+i*26;
        lit.add(gem,tint,side*85,18,v,9,3,12);
      }
    }
  }
  // Two stepped bronze gates, visible from either direction.
  for(const sign of [-1,1]){
    yield;
    const z=sign*portal;
    for(const side of [-1,1]){
      for(let k=0;k<4;k++){
        const x=side*(112+k*27),h=246-k*34;
        block(iron,x,h/2,z,28,h,56);
        block(copper,x,h-8,z,32,12,61);
        block(granite,x,h*.5,z+sign*29,17,h-40,7);
        light(amber,x,h*.51,z+sign*33,4,h-80,3);
        lit.add(gem,gold,x,h-40,z+sign*34,9,13,5);
      }
      for(let k=0;k<4;k++){
        block(iron,side*(91-k*8),142+k*14,z,19,16,58);
        block(gold,side*(91-k*8),135+k*14,z+sign*30,19,3,3);
      }
      for(let k=0;k<6;k++){
        const x=side*(248+57*k),h=136-16*k;
        block(0x685958,x,h/2,z,61,h,80);
        block(0x413842,x,h-3,z,64,10,85);
      }
    }
    block(iron,0,210,z,212,45,58);
    for(const y of [192,226]) block(copper,0,y,z,221,6,62);
    for(let k=-4;k<=4;k++) lit.add(gem,k===0?0x66faff:amber,k*21,209,z+sign*31,k?6:14,k?10:22,6);
  }
  const halls=(yield* b.steps())!,lamps=(yield* lit.steps())!;
  group.add(new T.Mesh(halls,stone),new T.Mesh(lamps,glow));
  // Floating embers between the great piers.
  const dust=new T.BufferGeometry(),positions=[];
  for(let i=0;i<1000;i++) positions.push(280*hash01(i,1,zone.seed)-140,170*hash01(i,2,zone.seed)+19,1120*hash01(i,3,zone.seed)-560);
  dust.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const motes=new T.Points(dust,new T.PointsMaterial({color:amber,size:1.3}));
  motes.position.z=10*Math.cos(zone.phase);
  group.add(motes);
  return motes;
}
