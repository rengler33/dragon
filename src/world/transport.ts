import { BUILD_LEAD, VIEW_DISTANCE } from './visibility';
import { Budget, Job } from './steps';
import { warm } from './reveal';
import { airshipCenter, airshipPose } from './airship';
import * as T from 'three';
import { Parts } from '../game/parts';
import type { Point } from '../game/dragonSurfaces';
import { roadDistance } from './roads';
import { railLength, railPose, stations, trainAt } from './railway';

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

function platform(p:Parts,index:number){
  const {x,z,distance}=stations[index];
  const y=railPose(distance).point.y;
  const roof=[0x335477,teal,red,0x654785][index];
  const side=index===0?-1:1;
  const at=(u:number,h:number,v:number):Point=>[x+u,y+h,z+side*v];
  block(p,0x877261,at(0,-2,11),[152,3,13]);
  block(p,cream,at(0,0,11),[152,2,14]);
  block(p,gold,at(0,1,5),[152,.2,.6]);
  for(let u=-68;u<=68;u+=17){
    block(p,0x877261,at(u,-78,11),[5,154,11]);
    block(p,metal,at(u,6,15),[.8,10,.8]);
    block(p,gold,at(u,11,11),[1,1,14]);
    block(p,cream,at(u,9.5,6),[1.4,2,1.4]);
  }
  for(const s of [-1,1])
    p.add(roof,at(0,12,11+s*4),[150,1,8.6],[side*s*.28,0,0],box);
  // Masonry station entrance on the settlement side.
  block(p,0xc59772,at(0,-66,23),[18,158,12]);
  block(p,roof,at(0,14,23),[21,2,15]);
  for(const u of [-6,0,6]){
    block(p,0x395367,at(u,5,29),[3,9,.45]);
    block(p,cream,at(u,7,29.3),[3,.38,.25]);
  }
  for(const s of [-1,1]){
    block(p,cream,at(8*s,-65,29),[1.4,156,1.5]);
    // Benches and luggage trunks along the sheltered side.
    for(const u of [25,52]){
      block(p,0x9c5033,at(u*s,2.5,13),[11,.55,2.6]);
      block(p,0x9c5033,at(u*s,3.5,14),[11,2,.45]);
      for(const leg of [-4,4]) block(p,metal,at(u*s+leg,1.7,13),[.6,1.5,2]);
      block(p,teal,at((u-8)*s,2.3,11),[3.6,2.5,2]);
      block(p,gold,at((u-8)*s,2.3,11),[.45,2.6,2.1]);
    }
    const u=41*s;
    p.rod(gold,at(u,8,9),at(u,8,10),2.7);
    p.rod(cream,at(u,8,8.8),at(u,8,9),2.35);
    block(p,metal,at(u,9,8.65),[.32,2,.25]);
    block(p,metal,at(u+.7,8,8.65),[1.6,.32,.25]);
  }
}

// Pauses between pieces, so the line never has to be built inside one frame.
function* railway(){
  const group=new T.Group(),engine=coach(true);
  yield;
  const car=coach(false);
  yield;
  const train=[engine,...Array.from({length:5},()=>car.clone()),engine.clone()];
  const smoke=Array.from({length:14},()=>new T.Mesh(puff,vapor));
  group.add(...train,...smoke);
  // Short groups let frustum culling skip distant sections of track.
  const count=Math.ceil(railLength/13),span=railLength/count;
  for(let start=0;start<count;start+=32){
    const p=new Parts();
    for(let i=start;i<Math.min(count,start+32);i++){
      if(!(i&7))yield;
      const {point,yaw,grade}=railPose((i+.5)*span);
      const first=p.pieces.length;
      // The bank buries the bridge deck on land, leaving a strip of ballast.
      block(p,0x726761,[0,-2.25,0],[span+.5,1.65,7]);
      block(p,0x988775,[0,-1.22,0],[span+.6,.56,8.4]);
      for(const side of [-2,2]) block(p,metal,[0,-.2,side],[span+.45,.45,.45]);
      for(let j=-2;j<=2;j++) block(p,0x563827,[j*span/5,-.75,0],[1.25,.45,6]);
      for(let k=first;k<p.pieces.length;k++)
        p.pieces[k].rotateZ(grade).rotateY(yaw).translate(point.x,point.y,point.z);
      if(i%2===0 && roadDistance(point.x,point.z)>10){
        const {x,y,z}=point;
        block(p,0x726761,[x,y-82,z],[4,158,6],yaw);
        block(p,0xb8a482,[x,y-4,z],[11,3,7],yaw);
      }
    }
    group.add(yield* p.meshSteps(material));
  }
  const platforms=new Parts();
  for(let i=0;i<stations.length;i++){
    yield;
    platform(platforms,i);
  }
  for(const d of [2,railLength-2]){
    const {point:{x,y,z},yaw}=railPose(d);
    block(platforms,metal,[x,y+1,z],[2,2,6],yaw);
    block(platforms,red,[x,y+2.4,z],[2.4,1,7],yaw);
  }
  group.add(yield* platforms.meshSteps(material));
  return {group,update(t:number){
    const {distance}=trainAt(t);
    train.forEach((node,i)=>{
      const {point,yaw,grade}=railPose(distance+60-i*20);
      node.position.copy(point);
      node.rotation.set(0,yaw,grade,'YZX');
      if(i===6) node.rotateY(Math.PI);
    });
    smoke.forEach((node,i)=>{
      const age=(i/14+t*.38)%1;
      const past=trainAt(Math.max(0,t-age/.38));
      node.position.copy(railPose(past.distance+past.sign*66).point);
      node.position.y+=10+age*26;
      node.position.z+=age*age*12;
      node.scale.setScalar((2+age*6)*(1-age**5));
    });
  }};
}
const puff=new T.DodecahedronGeometry(1);
const vapor=new T.MeshLambertMaterial({color:0xfbf5ee,transparent:true,opacity:.6,depthWrite:false});

function* zeppelin(){
  const p=new Parts();
  // Longitudinal gores, reinforcing hoops and a pair of gold pinstripes.
  const radii=[0,9,15,20,23,25,26,26,25.6,24,21,17,12,7,2];
  const profile=radii.map((r,i)=>new T.Vector2(r,86-i*12));
  for(let i=0;i<24;i++){
    if(!(i&3))yield;
    const a=tau*i/24;
    const shape=new T.LatheGeometry(profile,3,a,tau/24);
    p.add(i%12===0||i%12===11?teal:i%2?0xffe6b4:0xf3c985,[0,0,0],[1,1,1],[0,0,-Math.PI/2],shape);
    for(let j=1;j<radii.length-1;j++){
      const at=(k:number):Point=>[86-k*12,-radii[k]*Math.sin(a),radii[k]*Math.cos(a)];
      p.rod(i%6?0xa96f35:gold,at(j),at(j+1),i%6?.17:.32);
    }
  }
  yield;
  for(const j of [2,3,5,9,11,12]){
    p.add(j===2||j===12?teal:gold,[86-j*12,0,0],[1,1,1],[0,Math.PI/2,0],
      new T.TorusGeometry(radii[j],j===2||j===12?1.6:.63,6,48));
  }
  yield;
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
  yield;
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
  group.add(yield* p.meshSteps(material));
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
  return {group,update(t:number,x:number,z:number){
    const pose=airshipPose(x,z,t);
    group.position.set(pose.x,pose.y,pose.z);
    group.rotation.y=pose.yaw;
    for(const prop of props) prop.rotation.x=t*9;
  }};
}

type Built<F extends ()=>Generator<void,unknown,void>>=ReturnType<F> extends Generator<void,infer R,void> ? R : never;
const NOW=new Budget();

export class Transport {
  readonly group=new T.Group();
  private train?:Built<typeof railway>;
  private ship?:Built<typeof zeppelin>;
  private laying?:Job<Built<typeof railway>>;
  private fitting?:Job<Built<typeof zeppelin>>;
  private sky=new T.Group();
  constructor(){ this.group.add(this.sky); }

  /**
   * @param budget time this frame may spend building. With one, the railway
   *   and the airship are started early and built a little each frame.
   *   Without, they are built whole.
   */
  update(x:number,z:number,t:number,budget?:Budget){
    const lead=budget?BUILD_LEAD:0;
    const far=Math.hypot(x+1000,z-1150),near=far<VIEW_DISTANCE+1750;
    if(!this.train && far<VIEW_DISTANCE+1750+lead){
      this.laying??=new Job(railway());
      // Once it may be in view, it has to be finished now.
      this.train=this.laying.advance(!budget || near?NOW:budget);
      if(this.train){
        this.laying=undefined;
        this.train.group.visible=false;
        this.group.add(this.train.group);
        warm(this.train.group);
      }
    }
    if(this.train){
      this.train.group.visible=near;
      if(near) this.train.update(t);
    }
    const {x:sx,z:sz}=airshipCenter(x,z);
    const away=Math.hypot(x-sx,z-sz);
    this.sky.visible=away<VIEW_DISTANCE+650;
    if(!this.ship && away<VIEW_DISTANCE+650+lead){
      this.fitting??=new Job(zeppelin());
      this.ship=this.fitting.advance(!budget || this.sky.visible?NOW:budget);
      if(this.ship){
        this.fitting=undefined;
        this.sky.add(this.ship.group);
        warm(this.ship.group);
      }
    }
    if(!this.sky.visible || !this.ship) return;
    this.ship.update(t,x,z);
  }
}
