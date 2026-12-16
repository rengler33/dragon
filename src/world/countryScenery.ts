import * as T from 'three';
import { Batch } from './batch';
import { finish } from './steps';
import { branch, quad, rock, radial } from './reserveShapes';
import { brook, cottages, footbridges, mill } from './highCountry';
import type { District } from './districts';
import { groundAt } from './terrain';

const box=new T.BoxGeometry(), ball=new T.IcosahedronGeometry(1,1);
const disk=new T.CylinderGeometry(1,1,1,32).rotateX(Math.PI/2);
const rim=new T.TorusGeometry(1,.11,6,32);
const wood=0x633728, gold=0xffb234, cream=0xffe1a3, slate=0x35435a;

function beech(b:Batch,seed:number,i:number){
  branch(b,0x584439,[0,-12,0],[0,28,0],2.8);
  for(let j=0;j<6;j++){
    const a=j*2.4+seed,y=18+j*2.9;
    const tip=radial(a,10-j*1.5,y);
    branch(b,0x56412c,[0,7,0],tip,1.4);
    b.add(rock,[0x164737,0x215639,0x376738][i],...tip,11,9,11,a);
  }
}

function cottage(b:Batch,i:number){
  const paint=[0,0x14765d,0xb93226,0x187da3,0xf49619,0x70468a][i];
  // Cut a grass dome at its front meridian. The exposed semicircle is
  // faced in plaster with a projecting timber lintel and concentric trim.
  const dome=new T.SphereGeometry(1,32,12,Math.PI,Math.PI,0,Math.PI*.56);
  b.add(dome,i%2?0x77ac31:0x83b736,0,0,13,49,32,57);
  b.add(disk,wood,0,0,13,45,28,2);
  b.add(disk,cream,0,0,14,42,25,1);
  b.add(disk,wood,0,10,15,11.8,11.8,2);
  b.add(disk,paint,0,10,16,10,10,1);
  for(let k=-4;k<=4;k++)b.add(box,wood,k*2,10,16.6,.16,2*Math.sqrt(99-4*k*k),.24);
  b.add(ball,gold,0,10,17.4,1.25,1.25,1.25);
  b.add(box,0xa6a083,0,.1,23,20,1.8,13);
  b.add(box,0x975441,19,27,-8,7,24,8);
  b.add(box,wood,19,39,-8,9,3,10);
  for(const s of [-1,1]){
    const x=s*24;
    b.add(disk,0xffb943,x,10,15,5,5,1);
    b.add(rim,wood,x,10,16,5.6,5.6,6);
    b.add(box,wood,x,10,16,.62,10,1);
    b.add(box,wood,x,10,16,10,.62,1);
    b.add(box,paint,x,4,17,14,3,4);
    for(let j=0;j<12;j++){
      const u=x+Math.sin(j*4)*6;
      b.add(rock,0x3d7a27,u,6,17,1.7,1.9,1.5,j);
      b.add(rock,[0xff5675,0xffcf24,0xfffdef][j%3],u,7+j%2,18,1.1,1,1,j);
    }
    for(let j=0;j<6;j++){
      b.add(rock,0x447a23,s*(13+j*5),2,36,3.6,3+j%2,4,j);
      b.add(box,cream,s*39,2,11+5*j,1,6,1.8);
    }
    b.add(box,cream,s*39,3,24,1,1,28);
  }
  for(let j=0;j<13;j++){
    const a=Math.PI*j/12;
    b.add(rock,0x649628,46*Math.cos(a),30*Math.sin(a),13,5,4,5,j);
  }
}

function hollow(b:Batch,_seed:number,i:number){
  if(i===0){
    branch(b,wood,[0,-7,0],[0,30,0],4.1);
    for(let j=0;j<8;j++){
      const tip=radial(j*2.4,14-j,23+j*2);
      branch(b,wood,[0,10,0],tip,2.6);
      b.add(rock,[0x477e1d,0x74a62c,0x558928][j%3],...tip,14,12,14,j);
    }
  }else if(i===6){
    b.add(new T.CylinderGeometry(12,19,1,18),0xffe7b8,0,24,0,1,57,1);
    b.add(new T.ConeGeometry(21,24,16),0x9c3523,0,64,0,1,1,1);
    for(let j=0;j<8;j++)b.add(box,wood,...radial(j*Math.PI/4,14,34),5,10,2,j*Math.PI/4);
    b.add(box,wood,0,7,18,8,17,2);
  }else if(i===7){
    b.add(rock,0xfff6dc,0,2.6,0,2.4,2.35,3.68);
    b.add(rock,0x453735,0,3,3,1.36,1.6,1.4);
    for(const s of [-1,1])for(const t of [-1,1])b.add(box,wood,s,1,t*2,.65,3.5,.64);
  }else cottage(b,i);
}

function tussock(b:Batch,seed:number,i:number){
  if(i===2){b.add(rock,0x726963,0,0,0,6,6,8,seed);return;}
  if(!i){
    for(let j=0;j<6;j++)branch(b,j%2?0xdfaf57:0xb18032,[0,-1,0],radial(j,3,3+j%3),.68);
    return;
  }
  // A timber gathering hall with a high double ridge and a fenced hilltop.
  b.add(rock,0x797066,0,-18,0,94,28,107);
  b.add(box,wood,0,21,0,55,28,79);
  for(const s of [-1,1]){
    b.add(box,0xb4752f,s*17,42,0,97,4,35,Math.PI/2,-s*.63);
    b.add(box,0x674235,s*29,24,0,96,3,26,Math.PI/2,-s*.48);
    for(let j=-4;j<=4;j++)b.add(box,0x412b24,s*26,21,j*9,5,33,3);
    for(let j=0;j<4;j++)b.add(box,gold,s*(5+6*j),24,40,2,19,2);
    branch(b,wood,[s*29,28,44],[-s*10,61,44],2);
  }
  for(let j=0;j<10;j++)b.add(box,j%2?0x7d482a:wood,0,35+1.8*j,0,55-5.4*j,2,79);
  b.add(box,gold,0,53,0,4,4,99);
  b.add(box,slate,0,17,41,13,22,2);
  for(let j=1;j<46;j++){
    const a=j*Math.PI/23;
    b.add(box,wood,...radial(a,73,-7),8,41,3,a);
    if(j%6===0){
      const [x,,z]=radial(a,73,0);
      b.add(box,wood,x,21,z,1,43,1);
      b.add(box,0x137374,x+8,37,z,16,10,1);
      b.add(box,gold,x+8,39,z,16,1,1.1);
    }
  }
}
export const countryModels={hollow,tussock,glacial:beech};

export function countryEffects(group:T.Group,zone:District,material:T.Material){
  return finish(countryEffectsSteps(group,zone,material));
}

/** countryEffects(), pausing between pieces. */
export function* countryEffectsSteps(group:T.Group,zone:District,material:T.Material){
  if(zone.kind!=='hollow')return;
  const b=new Batch(),tint=new T.Color(0xd7aa62);
  const height=(x:number,z:number)=>groundAt(zone.x+x,zone.z+z);
  for(const p of cottages){
    yield;
    const x=p.x+22*Math.sin(p.yaw),z=p.z+22*Math.cos(p.yaw);
    const end=brook(z+46)+Math.sign(x)*56;
    const point=(i:number,s:number):[number,number,number]=>{
      const u=i/24,v=x+(end-x)*u+4*s,w=z+46*u+4*s*Math.sign(x);
      return [v,height(v,w)+.85,w];
    };
    for(let i=0;i<24;i++)quad(b,tint,point(i,-1),point(i,1),point(i+1,1),point(i+1,-1));
  }
  for(const z of footbridges){
    const x=brook(z);
    for(let i=-13;i<=13;i++){
      if(!((i+13)&3))yield;
      const y=13-7*(i/13)**2;
      b.add(box,0xa46a34,x+i*4,y,z,4.2,1.8,15);
      for(const s of [-1,1]){
        b.add(box,wood,x+i*4,y+2,z+s*7,1,7,1);
        if(i<13)branch(b,wood,[x+i*4,y+5,z+s*7],[x+i*4+4,18-7*((i+1)/13)**2,z+s*7],.96);
      }
    }
  }
  group.add(new T.Mesh((yield* b.steps())!,material));
  const sails=new Batch();
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    const blade=new T.BoxGeometry(6,26,1).translate(2,19,0).rotateZ(a);
    sails.add(blade,cream,0,0,0,1,1,1);
    branch(sails,wood,[0,0,1],[-33*Math.sin(a),33*Math.cos(a),1],1);
  }
  sails.add(ball,wood,0,0,1,3,3,3);
  const wheel=new T.Mesh(sails.build()!,material);
  wheel.position.set(mill.x,height(mill.x,mill.z)+45,mill.z+23);
  group.add(wheel);
  return (time:number)=>{wheel.rotation.z=time*.42;};
}
