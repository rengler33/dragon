import { waterVillageSteps } from './waterVillage';
import { pirateCoveSteps } from './pirateCove';
import { natureReserveSteps } from './natureReserve';
import { Budget, Job } from './steps';
import { hurry, show, withdraw } from './reveal';
import { BUILD_LEAD, VIEW_DISTANCE } from './visibility';
import { chimney } from './hoodoos';
import { fireflyWoodSteps } from './fireflyWood';
import { baySteps } from './bay';
import { calderaSteps } from './caldera';
import { frostfjordSteps } from './fjord';
import { forgeSteps } from './forge';
import { riverTownSteps } from './riverTown';
import { palaceSteps, highBridgeSteps } from './elven';
import { hash01 } from './noise';
import { chimneySeed,crossings,layoutSteps,rand } from './districtLayout';
import * as T from 'three';
import { Parts } from '../game/parts';
import type { Point } from '../game/dragonSurfaces';
import { nearbySites, isReserve, type District } from './districts';
import { groundAt } from './terrain';


const tau=Math.PI*2,rock=new T.DodecahedronGeometry(1),bud=new T.IcosahedronGeometry(1);
const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const gold=0xf5b845,ivory=0xffefd5;

const polar=(a:number,r:number,h:number):Point=>[Math.sin(a)*r,h,Math.cos(a)*r];

function cypress(){
  const p=new Parts();
  p.rod(0x453934,[0,-6,0],[0,55,0],6,2);
  for(let i=0;i<9;i++){
    const a=i*2.4,h=39+rand(i)*29,r=13+rand(i,1)*15;
    p.rod(0x534033,polar(a,14,-3),polar(a,1,15),2,4);
    p.rod(0x504032,[0,24+i*2,0],polar(a,r,h),3,1);
    const [x,,z]=polar(a,r,h);
    p.add(i%2?0x276052:0x50814c,[x,h,z],[19,9,18],[0,a,0],rock);
    for(let j=0;j<5;j++){
      const u=x+Math.sin(j)*11,v=z+Math.cos(j)*11;
      p.rod(j%2?0x83964c:0x5e864f,[u,h,v],[u,h-12-rand(i,j)*26,v],1.4,.12);
    }
  }
  return p.mesh(mat);
}

function lilies(){
  const p=new Parts();
  for(let i=0;i<11;i++){
    const [x,,z]=polar(i*2.4,Math.sqrt(i)*9,0);
    const r=3+rand(i)*5;
    p.add(i%3?0x438356:0x769c44,[x,.55,z],[r,.47,r*.92],[0,i,0],rock);
    if(i%4) continue;
    for(let k=0;k<8;k++){
      const a=k*tau/8;
      p.add(k%2?0xffb2d5:0xffeff6,[x+1.4*Math.sin(a),1.7,z+1.4*Math.cos(a)],[1,.65,2.1],[-.48,a,0],bud);
    }
    p.add(gold,[x,2.2,z],[1.3,.87,1.3],[0,0,0],rock);
  }
  return p.mesh(mat);
}

// Each strip curls from deep blue at the foot into a foaming overhang.
function* breaker(seed:number){
  const p=new Parts(),pos:number[]=[],colors:number[]=[];
  const point=(i:number,j:number)=>{
    const u=i/36,v=j/36;
    const a=v*(3.7+.29*Math.sin(u*9+seed));
    const r=(82+Math.sin(u*11+seed)*11)*Math.sin(Math.PI*u)**.58;
    const c=new T.Color(0x0c337b).lerp(new T.Color(0x27c7c6),v**2);
    if(j>=33 || j%6===1) c.lerp(new T.Color(0xf4fff6),j>=33?.93:.34);
    return {xyz:[r*Math.sin(a),r*(1-Math.cos(a))-5,(u-.5)*510],c};
  };
  for(let i=0;i<36;i++)for(let j=0;j<36;j++){
    if(!j&&!(i&3))yield;
    const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1);
    for(const v of [a,b,c,b,d,c]){
      pos.push(...v.xyz);colors.push(v.c.r,v.c.g,v.c.b);
    }
    if(j===35){
      const [x,y,z]=c.xyz;
      p.add(0xf2ffff,[x,y,z],[14,10,17],[0,0,0],rock);
      for(let k=0;k<3;k++)p.add(0xe4faff,[x-27*rand(i,k),y+26*rand(k,i),z],[4,5,4],[0,0,0],bud);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();
  p.tint(g,0xffffff);
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  yield;
  return yield* p.meshSteps(mat);
}

function* saltSpiral(zone:District){
  const p=new Parts();
  for(let i=0;i<226;i++){
    if(!(i&15))yield;
    const a=i*.085*zone.stretch+zone.phase;
    const r=12+i*.99*(zone.seed?1+.17*Math.cos(5*a+zone.phase):1),h=4+rand(i)*3;
    p.add(i%4?0xffefe5:0xf4c9c9,polar(a,r,0),[16,h,9],[0,a,0],rock);
    if(i%16===0){
      const [x,,z]=polar(a,r,0);
      for(let j=0;j<4;j++){
        const size=12+rand(i,j)*29;
        p.rod(j%2?0xf5d2c6:ivory,[x+j*3,0,z],[x+j*3,size,z],6,6);
        p.add(gold,[x+j*3,size,z],[5.9,1,5.9],[0,0,0],rock);
      }
    }
  }
  return yield* p.meshSteps(mat);
}

// Pauses between pieces, so a whole district never has to be built inside one frame.
function* build(zone:District){
  const group=new T.Group();
  if(zone.kind==='lagoon')return yield* waterVillageSteps(group,zone);
  if(zone.kind==='cove')return yield* pirateCoveSteps(group,zone);
  if(isReserve(zone))return yield* natureReserveSteps(group,zone);
  if(zone.kind==='grove')return yield* fireflyWoodSteps(group,zone);
  if(zone.kind==='bay')return yield* baySteps(group,zone);
  if(zone.kind==='caldera')return yield* calderaSteps(group,zone);
  const roll=(i:number,k=0)=>hash01(i,k,9123^zone.seed);
  function place(template:T.Mesh,x:number,z:number,s=1,yaw=0,y=groundAt(zone.x+x,zone.z+z)){
    const m=template.clone();
    m.position.set(x,y,z);m.rotation.y=yaw;m.scale.setScalar(s);
    group.add(m);return m;
  }
  const particles=new T.BufferGeometry(),points=[];
  const marsh=zone.kind==='marsh';
  for(let i=0;i<1800;i++)points.push(1600*roll(i)-800,roll(i,14)*(marsh?57:220),1600*roll(i,18)-800);
  particles.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const sparks=new T.Points(particles,new T.PointsMaterial({size:marsh?2.6:1.9,color:marsh?0xffec67:0xfffee0,transparent:true,opacity:.78,depthWrite:false}));
  if(marsh||zone.kind==='spire'||zone.kind==='salt')group.add(sparks);
  let riverBoats:((t:number)=>void)|undefined;
  const waves:T.Mesh[]=[];
  const north=zone.kind==='fjord'?yield* frostfjordSteps(group,zone):undefined;
  if(zone.kind==='forge'){
    const embers=yield* forgeSteps(group,zone);
    return {group,dispose(){
      for(const m of group.children) if(m instanceof T.Mesh || m instanceof T.Points) m.geometry.dispose();
      embers.material.dispose();
      sparks.material.dispose();
    },update(t:number){embers.position.y=3*Math.sin(t*.6);}};
  }else if(north){
    sparks.material.color.setHex(0xfffaff);
    group.add(sparks);
  }else if(zone.kind==='river'){
    riverBoats=yield* riverTownSteps(group,zone);
  }else if(marsh){
    const tree=cypress();
    yield;
    const flowers=lilies();
    yield;
    for(const item of yield* layoutSteps(zone))
      place(item.kind==='lily'?flowers:tree,item.x,item.z,item.scale,item.yaw,item.y);
  }else if(zone.kind==='spire'){
    const towers:T.Mesh[]=[];
    for(const variant of [0,1,2])towers.push(yield* palaceSteps(variant));
    const bridge=yield* highBridgeSteps();
    const trees=new Parts();
    trees.rod(0x674230,[0,-8,0],[0,64,0],5,1);
    const leaves=[[0xe29c28,0xf5be4b],[0xb84042,0xf68348],[0xeb97ae,0xffd9b8],[0x317452,0x91bd5d]][zone.seed%4];
    for(let j=0;j<11;j++){
      const a=j*2.4,h=35+3*j;
      trees.rod(0x6e4932,[0,h-20,0],polar(a,20,h),2.4,1);
      trees.add(leaves[1-j%2],polar(a,18,h),[24,10,20],[0,a,0],rock);
    }
    const wood=trees.mesh(mat);
    yield;
    for(const {z,half} of crossings(zone)) place(bridge,0,z,1,0,0).scale.x=half/192;
    for(const item of yield* layoutSteps(zone))
      place(item.kind==='tower'?towers[item.variant]:wood,item.x,item.z,item.scale,item.yaw,item.y);
  }else if(zone.kind==='chimneys'){
    const pillars:T.Mesh[]=[];
    for(let i=0;i<10;i++){
      pillars.push(chimney(chimneySeed(zone,i)));
      yield;
    }
    for(const item of yield* layoutSteps(zone)){
      const i=item.variant;
      const pillar=place(pillars[i%10],item.x,item.z,item.scale,item.yaw,item.y);
      pillar.scale.x*=.59+roll(i,26)*.68;
      pillar.scale.y*=.72+roll(i,72)*.68;
    }
  }else if(zone.kind==='surf'){
    const wave=yield* breaker(1+zone.phase);
    const count=zone.seed ? 2+Math.floor(roll(1,83)*3) : 3;
    for(const side of [-1,1])for(let i=0;i<count;i++){
      const u=i/(count-1);
      const x=zone.seed ? 175+roll(i,side)*103 : 145+50*i;
      const z=zone.seed ? (390-780*u)+(roll(i,side+5)-.5)*95 : 410-i*425;
      const scale=zone.seed ? .72+roll(i,side+8)*.45 : .84+.12*i;
      const yaw=(side<0?Math.PI:0)+(zone.seed?(roll(i,side+10)-.5)*.42:0);
      waves.push(place(wave,side*x,z,scale,yaw,0));
    }
  }else{
    const spiral=yield* saltSpiral(zone);
    yield;
    place(spiral,0,0,zone.seed?1.05+.42*roll(0,90):1.55,zone.phase,0);
    const count=zone.seed?3+Math.floor(roll(0,91)*5):5;
    for(let i=0;i<count;i++){
      const [x,,z]=polar(i*tau/count+zone.phase,zone.seed?510+roll(i,92)*165:569,0);
      place(spiral,x,z,zone.seed?.34+.34*roll(i,93):.48,i,zone.seed?groundAt(zone.x+x,zone.z+z):2);
    }
  }
  // Clones share geometry within one site. Release each buffer once when
  // replacing the site; the common architecture materials stay alive.
  function dispose(){
    north?.dispose();
    const geometries=new Set<T.BufferGeometry>();
    for(const node of group.children){
      if(node instanceof T.InstancedMesh) node.dispose();
      if(node instanceof T.Mesh || node instanceof T.Points) geometries.add(node.geometry);
    }
    for(const g of geometries) g.dispose();
    sparks.material.dispose();
  }
  return {group,dispose,update(t:number){
    riverBoats?.(t);
    north?.update(t);
    sparks.position.y=4*Math.sin(t*.6);sparks.rotation.y=.008*t;
    waves.forEach((m,i)=>{m.scale.y=(.92+.1*Math.sin(t*1.34*zone.stretch+i+zone.phase))*m.scale.x;});
  }};
}

type Site=ReturnType<typeof build> extends Generator<void,infer S,void> ? S : never;
const NOW=new Budget();

export class Sanctuaries {
  readonly group=new T.Group();
  private sites=new Map<string,Site>();
  /** Districts still being put together, out of sight. */
  private jobs=new Map<string,Job<Site>>();
  /**
   * @param budget time this frame may spend building. With one, districts are
   *   started early and built a little each frame. Without, they are built whole.
   */
  update(x:number,z:number,t:number,budget?:Budget){
    const active=new Set<string>();
    const reach=VIEW_DISTANCE+1250;
    for(const current of nearbySites(x,z)){
      if(!('seed' in current))continue;
      const {x:cx,z:cz}=current;
      const distance=Math.hypot(x-cx,z-cz);
      if(distance>reach+(budget?BUILD_LEAD:0))continue;
      const key=cx+','+cz;
      active.add(key);
      let site=this.sites.get(key);
      if(!site){
        let job=this.jobs.get(key);
        if(!job)this.jobs.set(key,job=new Job(build(current)));
        // Inside the old reach it may already be in view, so it has to be finished now.
        const urgent=!budget || distance<=reach;
        site=job.advance(urgent?NOW:budget);
        if(!site)continue;
        this.jobs.delete(key);
        this.sites.set(key,site);
        site.group.position.set(cx,0,cz);
        show(this.group,site.group,urgent);
      }else if(distance<=reach)hurry(site.group);
      site.update(t);
    }
    for(const key of this.jobs.keys())if(!active.has(key))this.jobs.delete(key);
    for(const [key,site] of this.sites)if(!active.has(key)){
      withdraw(site.group);
      site.dispose();
      this.sites.delete(key);
    }
  }
}
