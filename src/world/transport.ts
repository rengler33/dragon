import * as T from 'three';
import { Parts } from '../game/parts';
import type { Point } from '../game/dragonSurfaces';
import { railCenter } from './districts';

const metal=0x213643,gold=0xe7ad4b,cream=0xffe7b6,teal=0x087375,red=0xa72827;
const material=new T.MeshPhongMaterial({vertexColors:true,shininess:21,side:T.DoubleSide});
const box=new T.BoxGeometry(),tau=2*Math.PI;
function block(p:Parts,c:number,at:Point,size:Point,yaw=0){p.add(c,at,size,[0,yaw,0],box);}

function coach(engine:boolean){
  const p=new Parts();
  block(p,metal,[0,1.8,0],[19,1.2,5.6]);
  for(const side of [-1,1]) for(const x of [-7,-4,4,7]){
    p.rod(metal,[x,1.16,side*1.7],[x,1.16,side*2.45],1.2);
    p.rod(red,[x,1.16,side*2.45],[x,1.16,side*2.6],0.86);
  }
  if(engine){
    p.rod(teal,[-5,4.5,0],[8,4.5,0],2.35);
    for(const x of [-2,3,7.8]) p.rod(gold,[x,4.5,0],[x+.36,4.5,0],2.45);
    p.rod(metal,[6,5,0],[6,10,0],.83,1.24);
    p.rod(gold,[6,9.5,0],[6,9.9,0],1.32);
    p.add(cream,[8.5,5,0],[.6,1,1]);
    block(p,red,[-5.8,5,0],[7,6,5.8]);
    block(p,metal,[-5.8,8.4,0],[8,1,6.8]);
    for(const s of [-1,1]) block(p,cream,[-5.8,6.2,3*s],[4,2,.2]);
  }else{
    block(p,red,[0,4.8,0],[18,5,5.6]);
    block(p,cream,[0,7.5,0],[19,.8,6.2]);
    for(const s of [-1,1]){
      block(p,gold,[0,3.5,s*2.84],[18,.34,.2]);
      for(let k=-3;k<=3;k++) block(p,0xb5e1df,[k*2.4,5.6,2.85*s],[1.8,2.1,.2]);
    }
  }
  return p.mesh(material);
}

// Parameterise the oval by arc length so car spacing stays constant in bends.
const path=new T.CatmullRomCurve3(Array.from({length:64},(_,i)=>
  new T.Vector3(465*Math.sin(i*tau/64),43,308*Math.cos(i*tau/64))),true);
const length=path.getLength();
function pose(distance:number){
  const t=((distance%length)+length)%length/length;
  const point=path.getPointAt(t),dir=path.getTangentAt(t);
  return {point,yaw:Math.atan2(-dir.z,dir.x)};
}

function railway(){
  const p=new Parts();
  const count=164,span=length/count;
  for(let i=0;i<count;i++){
    const {point:{x,z},yaw}=pose(i*span);
    block(p,0x82766a,[x,41,z],[span+.5,2.1,7],yaw);
    block(p,0x726761,[x,31,z],[3,19,6],yaw);
    block(p,0xb8a482,[x,39,z],[7,2.4,7],yaw);
    for(const side of [-2,2]){
      block(p,metal,[x+side*Math.sin(yaw),42.8,z+side*Math.cos(yaw)],[span+.45,.45,.45],yaw);
    }
    for(let j=-2;j<=2;j++){
      const d=j*span/5;
      block(p,0x563827,[x+d*Math.cos(yaw),42.25,z-d*Math.sin(yaw)],[1.25,.45,6],yaw);
    }
  }
  const group=new T.Group(),train=[coach(true)],car=coach(false);
  for(let i=0;i<6;i++) train.push(car.clone());
  const smoke=Array.from({length:14},()=>new T.Mesh(puff,vapor));
  group.add(p.mesh(material),...train,...smoke);
  return {group,update(t:number){
    train.forEach((node,i)=>{
      const {point,yaw}=pose(t*29-i*20);
      node.position.copy(point);
      node.rotation.y=yaw;
    });
    smoke.forEach((node,i)=>{
      const age=(i/14+t*.38)%1;
      node.position.copy(pose(t*29+6-age*63).point);
      node.position.y+=10+age*26;
      node.position.z+=age*age*12;
      node.scale.setScalar((2+age*6)*(1-age**5));
    });
  }};
}
const puff=new T.DodecahedronGeometry(1);
const vapor=new T.MeshLambertMaterial({color:0xfbf5ee,transparent:true,opacity:.6,depthWrite:false});

function zeppelin(){
  const p=new Parts();
  // Longitudinal gores, reinforcing hoops and a pair of gold pinstripes.
  const radii=[0,9,15,20,23,25,26,26,25.6,24,21,17,12,7,2];
  const profile=radii.map((r,i)=>new T.Vector2(r,86-i*12));
  for(let i=0;i<24;i++){
    const a=tau*i/24;
    const shape=new T.LatheGeometry(profile,3,a,tau/24);
    p.add(i%12===0||i%12===11?teal:i%2?0xffe6b4:0xf3c985,[0,0,0],[1,1,1],[0,0,-Math.PI/2],shape);
    for(let j=1;j<radii.length-1;j++){
      const at=(k:number):Point=>[86-k*12,-radii[k]*Math.sin(a),radii[k]*Math.cos(a)];
      p.rod(i%6?0xa96f35:gold,at(j),at(j+1),i%6?.17:.32);
    }
  }
  for(const j of [2,3,5,9,11,12]){
    p.add(j===2||j===12?teal:gold,[86-j*12,0,0],[1,1,1],[0,Math.PI/2,0],
      new T.TorusGeometry(radii[j],j===2||j===12?1.6:.63,6,48));
  }
  for(const s of [-1,1]){
    // Compass rose on the side of the envelope.
    p.add(gold,[4,0,s*26.5],[9,9,.58]);
    p.add(teal,[4,0,s*27],[7.8,7.8,.5]);
    for(let k=0;k<8;k++){
      const a=tau*k/8,r=k%2?4:6;
      p.add(cream,[4+r*.55*Math.cos(a),r*.55*Math.sin(a),s*27.6],[r*.7,1.2,.4],[0,0,a]);
    }
  }
  for(let i=0;i<4;i++){
    const fin=new T.Shape();
    fin.moveTo(-31,13);fin.lineTo(-67,34);fin.lineTo(-85,34);fin.lineTo(-77,5);fin.closePath();
    const g=new T.ExtrudeGeometry(fin,{depth:1.6,bevelEnabled:false}).translate(0,0,-.8).rotateX(i*Math.PI/2);
    p.tint(g,teal);
    p.rod(gold,[-67,34*Math.cos(i*Math.PI/2),34*Math.sin(i*Math.PI/2)],[-31,13*Math.cos(i*Math.PI/2),13*Math.sin(i*Math.PI/2)],.85);
  }
  p.add(metal,[3,-34,0],[29,5.3,6.9]);
  block(p,0x865032,[4,-31,0],[43,7,12]);
  block(p,gold,[4,-27,0],[47,1,14]);
  for(const side of [-1,1]){
    for(let i=-3;i<=4;i++){
      const x=5*i;
      block(p,cream,[x,-30.5,6.1*side],[3.9,3.4,.4]);
      p.rod(metal,[x,-27,side*6],[x*2,-16,side*15],.23);
    }
    for(const x of [-15,18]){
      p.rod(gold,[x,-32,0],[x,-26,side*19],.78);
      p.rod(teal,[x-6,-26,side*19],[x+6,-26,side*19],2.6);
    }
  }
  const group=new T.Group();
  group.add(p.mesh(material));
  const props:T.Mesh[]=[];
  for(const s of [-1,1]) for(const x of [-15,18]){
    const rotor=new Parts();
    for(let k=0;k<3;k++){
      const a=k*tau/3;
      rotor.add(0x6b3926,[0,4*Math.cos(a),4*Math.sin(a)],[.56,4.6,1.05],[a,0,0]);
    }
    rotor.add(gold,[0,0,0],[1.65,1.65,1.65]);
    const m=rotor.mesh(material);
    m.position.set(x-7,-26,19*s);group.add(m);props.push(m);
  }
  return {group,update(t:number){
    const a=t*.047;
    group.position.set(430*Math.sin(a),385+17*Math.sin(t*.22),300*Math.cos(a));
    group.rotation.y=Math.atan2(300*Math.sin(a),430*Math.cos(a));
    for(const prop of props) prop.rotation.x=t*9;
  }};
}

export class Transport {
  readonly group=new T.Group();
  private train?:ReturnType<typeof railway>;
  private ship?:ReturnType<typeof zeppelin>;
  private sky=new T.Group();
  constructor(){ this.group.add(this.sky); }
  update(x:number,z:number,t:number){
    const rail=railCenter(x,z);
    const near=Math.hypot(x-rail.x,z-rail.z)<2300;
    if(near && !this.train){
      this.train=railway();
      this.group.add(this.train.group);
    }
    if(this.train){
      this.train.group.visible=near;
      this.train.group.position.set(rail.x,0,rail.z);
      if(near) this.train.update(t);
    }
    const sx=16000*Math.round((x-2860)/16000)+2860,sz=16000*Math.round((z-2060)/16000)+2060;
    this.sky.visible=Math.hypot(x-sx,z-sz)<2300;
    if(!this.sky.visible) return;
    if(!this.ship){
      this.ship=zeppelin();
      this.sky.add(this.ship.group);
    }
    this.sky.position.set(sx,0,sz);
    this.ship.update(t);
  }
}
