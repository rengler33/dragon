import * as T from 'three';
import { terrainMaterial } from './terrainMaterial';
import { Batch } from './batch';
import { rand } from './districtLayout';
import { hash01, smoothstep } from './noise';

const tau=2*Math.PI;
const block=new T.BoxGeometry(),stone=new T.DodecahedronGeometry();
const arch=new T.CircleGeometry(1,12,0,Math.PI);
const rim=new T.RingGeometry(.78,1,12,1,0,Math.PI);
// Width at the foot, lower wall, waist, shoulder, neck, ledge and crown.
// The harder sandstone sometimes survives as a broad shelf, sometimes
// only a narrow tooth remains.
const profiles=[
  [43,32,21,18,11,23,15],
  [42,24,17,24,18,20,8],
  [41,36,28,25,22,25,20],
  [42,32,27,14,9,12,3],
  [43,26,14,17,13,29,20],
];
const levels=[0,.22,.45,.67,.83,.89,.97];
const beds=[0xb15837,0xc47648,0xe39659,0xd38350,0xf2bf83,0xd8945e,0xe9ae73,0xf6ca93,0xc98052,0xb4603d,0x95432e];
type Point=[number,number,number];

function balcony(b:Batch,at:Point,yaw:number,index:number){
  const [x,y,z]=at,s=Math.sin(yaw),c=Math.cos(yaw);
  function add(shape:T.BufferGeometry,color:number,u:number,h:number,v:number,w:number,rise:number,d:number,slope=0){
    b.add(shape,color,x+u*c+v*s,y+h,z+v*c-u*s,w,rise,d,yaw,slope);
  }
  const wood=0x603725,sand=0xffdb9e;
  // The stone surround extends back into the uneven wall.
  add(block,0xb8784e,0,3,-2,16,12,10);
  add(block,0xdba36a,0,3,3,15,11,.7);
  add(block,sand,0,8.6,3,17,1,2);
  for(const u of [-5,0,5]){
    const door=u===0,h=door?4.8:2.6;
    add(block,0x321f20,u,4-h/2,3.5,3.1,h,.5);
    add(arch,0x321f20,u,4,3.8,1.6,1.8,1);
    add(rim,sand,u,4,3.95,2,2.2,1);
    if(!door){
      add(block,0xffbf59,u,2.8,3.86,2.2,2.1,.2);
      add(block,wood,u,2.8,4,.32,2.6,.3);
      add(block,sand,u,1.3,4,4,.5,1);
    }
  }
  add(block,wood,0,-1,3,21,1,11);
  for(let j=-4;j<=4;j++){
    add(block,wood,j*2.45,.45,8,.35,3.3,.36);
    add(block,j%2?0x248c90:0xf1c677,j*2,7,6,2.03,.35,6,-.32);
  }
  add(block,wood,0,2,8,20.5,.41,.49);
  for(const side of [-1,1]){
    add(block,wood,side*8.6,2.6,8,.5,7.5,.5);
    add(block,wood,side*8,-4,3,.8,.9,10,.51);
    add(block,wood,side*10,2,4,.4,.5,8);
    add(block,index%2?0xaf4031:0x246678,side*6,.58,8.33,3,3,.19);
  }
}

let sandstone:T.MeshLambertMaterial|undefined;
export function chimney(seed:number){
  const b=new Batch(),tint=new T.Color();
  const roll=(i:number,k:number)=>hash01(i,k,seed+8733);
  const height=86+rand(seed)*94;
  const profile=profiles[seed%profiles.length];
  const lean=(roll(1,1)-.5)*25,phase=roll(2,2)*tau;
  const sides=32;
  // Keep vertical gullies continuous across bed boundaries while each
  // exposed stratum erodes to a different depth.
  function surface(a:number,t:number):Point{
    let i=0;
    while(i<levels.length-2 && t>levels[i+1])i++;
    const f=Math.max(0,Math.min(1,(t-levels[i])/(levels[i+1]-levels[i])));
    const width=profile[i]+(profile[i+1]-profile[i])*f;
    const cap=smoothstep(.82,.93,t);
    const angle=a+.14*Math.sin(t*5+phase);
    const folds=.13*Math.sin(3*angle+phase)+.094*Math.cos(5*angle+seed)+.069*Math.sin(9*angle);
    const cracks=Math.max(0,Math.cos(7*angle+phase))**4;
    const ledge=1.8*Math.sin(t*41+phase)+1.2*Math.sin(t*92+2*a);
    const r=(width*(1+folds-.16*cracks*(1-cap))+ledge)*(1-smoothstep(.966,1,t));
    const tilt=4*Math.sin(a+phase)+1.8*Math.sin(3*a+t*6)+1.1*Math.cos(7*a);
    return [lean*t+Math.sin(t*7)*3+r*Math.sin(a),t*height+tilt*(1-smoothstep(.96,1,t)),r*Math.cos(a)];
  }
  const cuts=[-.54,-.11,0];
  for(let k=1;k<22;k++){
    const t=k*.04;
    cuts.push(t);
    if(k%4===1)cuts.push(t+.009);
  }
  cuts.push(.865,.88,.89,.907,.944,.968,.985,1);
  let previous:Point[]=[];
  for(const [j,t] of cuts.entries()){
    const ring=Array.from({length:sides},(_,k)=>surface(k*tau/sides,t));
    if(j)for(let k=0;k<sides;k++){
      const next=(k+1)%sides;
      const layer=Math.max(0,Math.min(10,Math.floor(t*10+roll(4,3)*.75)));
      const thin=t-cuts[j-1]<.011;
      tint.setHex(thin?0xf4c28f:beds[layer]);
      const shadow=.71+.33*roll(k,8)+.13*roll(k,j);
      tint.multiplyScalar(shadow*(t>.86 && t<.91?.59:1));
      const a=previous[k],c=previous[next],d=ring[next],e=ring[k];
      for(const v of t===1?[a,c,d]:[a,c,d,a,d,e]){
        b.positions.push(...v);
        b.colors.push(tint.r,tint.g,tint.b);
      }
    }
    previous=ring;
  }
  // Buttresses and fallen fragments soften the junction with the valley.
  for(let i=0;i<23;i++){
    const a=i*2.4,r=31+roll(i,5)*17,size=3+roll(i,6)*9;
    b.add(stone,i%2?0xac5d3c:0xcd7847,r*Math.sin(a),-1,r*Math.cos(a),size,size*(i<6?2.1:.72),size*.87,a);
  }
  const rockVertices=b.positions.length/3;
  if(seed%3===0){
    for(let i=0;i<3;i++){
      const angle=phase+i*2.26,t=.29+i*.145;
      balcony(b,surface(angle,t),angle,i);
    }
  }
  // Reuse the cliff shader, limiting the sediment bands to the stone.
  const geometry=b.build()!;
  const detail=new T.BufferAttribute(new Float32Array(geometry.getAttribute('position').count*2),2);
  for(let i=0;i<rockVertices;i++)detail.setXY(i,.83,.24);
  geometry.setAttribute('surface',detail);
  sandstone??=terrainMaterial();
  sandstone.side=T.DoubleSide;
  return new T.Mesh(geometry,sandstone);
}
