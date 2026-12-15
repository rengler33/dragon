import { layout,rand } from './districtLayout';
import * as T from 'three';
import { Parts } from '../game/parts';
import type { Point } from '../game/dragonSurfaces';
import { districts, type District } from './districts';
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

function palace(){
  const p=new Parts();
  for(let j=0;j<3;j++){
    const h=72+j*51,r=33-6*j;
    p.rod(ivory,[0,h-14,0],[0,h,0],r*.47,r);
    p.rod(gold,[0,h,0],[0,h+2,0],r+1,r+1);
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      p.rod(ivory,polar(a,r*.85,h),polar(a,r*.72,h+28),1.9,1.1);
      p.rod(ivory,polar(a,r*.72,h+28),polar(a+.31,r*.71,h+43),1.4,.85);
      p.rod(ivory,polar(a,r*.72,h+28),polar(a-.31,r*.71,h+43),1.4,.85);
      p.add(0x118083,polar(a,r*.55,h+45),[r*.31,4,r*.75],[.52,a,0],bud);
    }
  }
  p.rod(0xf7dfae,[0,-45,0],[0,173,0],18,8);
  p.rod(0x176775,[0,209,0],[0,273,0],22,.4);
  p.add(gold,[0,274,0],[3,7,3],[0,0,0],bud);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    p.rod(ivory,polar(a,45,-30),polar(a+.45,8,69),6,2);
    p.rod(gold,polar(a,20,210),[0,270,0],1.1,.36);
  }
  return p.mesh(mat);
}

function highBridge(){
  const p=new Parts();
  for(let i=-16;i<16;i++){
    const h=(x:number)=>244-83*(x/16)**2;
    for(const side of [-1,1]){
      const z=side*7;
      p.rod(ivory,[i*12,h(i),z],[(i+1)*12,h(i+1),z],3.5);
      p.rod(gold,[i*12,251,z],[(i+1)*12,251,z],1);
      p.rod(ivory,[i*12,h(i),z],[i*12,251,z],.95);
    }
  }
  p.add(0xf2dcaf,[0,245,0],[392,4,17],[0,0,0],new T.BoxGeometry());
  return p.mesh(mat);
}

function chimney(seed:number){
  const p=new Parts(),height=71+rand(seed)*94;
  const shoulder=rand(seed,38)*22+10;
  const profile=[[0,-52],[52,-22],[44,5],[shoulder+9,32],[shoulder,55],[12,83],[16,94],[0,95]];
  for(let i=1;i<profile.length;i++){
    const [r,y]=profile[i-1],[r2,y2]=profile[i];
    p.rod([0,0xaa5235,0xbd6544,0xde9265,0xf0c59b,0xe4ac78,0xc26d41,0x75392b][i],
      [0,y*height/95,0],[0,y2*height/95,0],r,r2);
  }
  p.add(0x863b30,[2,height,0],[24,13,21],[.13,seed,.12],rock);
  // Erosion leaves one-sided flutes and ledges. Only a few pinnacles are inhabited.
  for(let i=0;i<6;i++){
    const a=i*2.4;
    p.rod(i%2?0xc88558:0xd68c5d,polar(a,27,-13),polar(a,9,height*(.47+.32*rand(seed,i))),19,5);
  }
  if(seed%3===0) for(let j=0;j<2;j++) for(let i=0;i<7;i++){
    if(rand(i+seed,j)<.32)continue;
    const a=i*tau/7,r=shoulder+(j?0:9),h=(j?54:32)*height/95;
    p.add(0x43282b,polar(a,r,h),[2.2,4.3,1.6],[0,a,0],rock);
    p.add(0x955131,polar(a,r+1,h-4),[5,.8,3],[0,a,0],rock);
  }
  const mesh=p.mesh(mat);
  const vertices=mesh.geometry.getAttribute('position');
  for(let i=0;i<vertices.count;i++){
    const h=vertices.getY(i);
    vertices.setX(i,vertices.getX(i)+(rand(seed,13)-.5)*h*.32);
  }
  return mesh;
}

// Each strip curls from deep blue at the foot into a foaming overhang.
function breaker(seed:number){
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
  return p.mesh(mat);
}

function saltSpiral(){
  const p=new Parts();
  for(let i=0;i<226;i++){
    const a=i*.085,r=12+i*.99,h=4+rand(i)*3;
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
  return p.mesh(mat);
}

function build(zone:District){
  const group=new T.Group();
  function place(template:T.Mesh,x:number,z:number,s=1,yaw=0,y=groundAt(zone.x+x,zone.z+z)){
    const m=template.clone();
    m.position.set(x,y,z);m.rotation.y=yaw;m.scale.setScalar(s);
    group.add(m);return m;
  }
  const particles=new T.BufferGeometry(),points=[];
  const marsh=zone.kind==='marsh';
  for(let i=0;i<1800;i++)points.push(1600*rand(i)-800,rand(i,14)*(marsh?57:220),1600*rand(i,18)-800);
  particles.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const sparks=new T.Points(particles,new T.PointsMaterial({size:marsh?2.6:1.9,color:marsh?0xffec67:0xfffee0,transparent:true,opacity:.78,depthWrite:false}));
  if(marsh||zone.kind==='spire'||zone.kind==='salt')group.add(sparks);
  const waves:T.Mesh[]=[];
  if(marsh){
    const tree=cypress(),flowers=lilies();
    for(const item of layout(zone))
      place(item.kind==='lily'?flowers:tree,item.x,item.z,item.scale,item.yaw,item.y);
  }else if(zone.kind==='spire'){
    const tower=palace(),bridge=highBridge();
    const trees=new Parts();
    trees.rod(0x674230,[0,-8,0],[0,64,0],5,1);
    for(let j=0;j<11;j++){
      const a=j*2.4,h=35+3*j;
      trees.rod(0x6e4932,[0,h-20,0],polar(a,20,h),2.4,1);
      trees.add(j%2?0xe29c28:0xf5be4b,polar(a,18,h),[24,10,20],[0,a,0],rock);
    }
    const wood=trees.mesh(mat);
    for(const z of [-385,330]) place(bridge,0,z,1,0,0);
    for(const item of layout(zone))
      place(item.kind==='tower'?tower:wood,item.x,item.z,item.scale,item.yaw,item.y);
  }else if(zone.kind==='chimneys'){
    const pillars=Array.from({length:10},(_,i)=>chimney(i+1));
    for(const item of layout(zone)){
      const i=item.variant;
      const pillar=place(pillars[i%10],item.x,item.z,item.scale,item.yaw,item.y);
      pillar.scale.x*=.59+rand(i,26)*.68;
      pillar.scale.y*=.72+rand(i,72)*.68;
    }
  }else if(zone.kind==='surf'){
    const wave=breaker(1);
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const m=place(wave,side*(145+50*i),410-i*425,.84+.12*i,side<0?Math.PI:0,0);
      waves.push(m);
    }
  }else{
    const spiral=saltSpiral();
    place(spiral,0,0,1.55,0,0);
    for(let i=0;i<5;i++){
      const [x,,z]=polar(i*tau/5,569,0);
      place(spiral,x,z,.48,i,2);
    }
  }
  return {group,update(t:number){
    sparks.position.y=4*Math.sin(t*.6);sparks.rotation.y=.008*t;
    waves.forEach((m,i)=>{m.scale.y=(.92+.1*Math.sin(t*1.34+i))*m.scale.x;});
  }};
}

export class Sanctuaries {
  readonly group=new T.Group();
  private sites=new Map<District,ReturnType<typeof build>>();
  update(x:number,z:number,t:number){
    for(const zone of districts){
      const cx=zone.x+16000*Math.round((x-zone.x)/16000),cz=zone.z+16000*Math.round((z-zone.z)/16000);
      let site=this.sites.get(zone);
      if(Math.hypot(x-cx,z-cz)>2650){
        if(site)site.group.visible=false;
        continue;
      }
      if(!site){
        site=build(zone);
        this.sites.set(zone,site);
        this.group.add(site.group);
      }
      site.group.position.set(cx,0,cz);
      site.group.visible=true;
      site.update(t);
    }
  }
}
