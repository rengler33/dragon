import * as T from 'three';
import { Parts } from '../game/parts';
import { finish } from './steps';
import { surface, type Point } from '../game/dragonSurfaces';
import { palm } from './bay';
import { Batch } from './batch';
import type { District } from './districts';
import { hash01 } from './noise';
import { branch,radial,rock,tau } from './reserveShapes';
import { lagoonPlan } from './tidewater';
import { heightAt } from './terrain';

const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const teak=0x623424,rope=0xc58a4d,reed=0xe5ae60;
const disc=new T.CylinderGeometry(1,1,1,28);
const box=new T.BoxGeometry();
const ring=new T.TorusGeometry(1,.055,6,32);

// The openings face local +Z. Spiral bands and vertical ribs wrap around
// the oval shells, leaving a gap for a shaded doorway and landing.
function* basketHouse(variant:number){
  const p=new Parts();
  const shade=[0xffdb86,0xffbb59,0xffe6ac][variant];
  p.add(teak,[0,12,3],[46,3,45],undefined,disc);
  p.add(rope,[0,14,3],[45,1.4,44],undefined,disc);
  for(let i=0;i<14;i++){
    const a=i*tau/14;
    p.rod(teak,radial(a,46,-32),radial(a,40,17),2.4,1.35);
    p.rod(reed,radial(a,40,13),radial(a,40,16),1.63);
  }
  yield;
  const wall=(a:number,t:number,r=1):Point=>{
    const w=(31+6*Math.sin(Math.PI*t)-7*t)*r;
    return [w*Math.sin(a),14+32*t,w*.84*Math.cos(a)-5];
  };
  p.pieces.push(surface(76,22,(u,t,c)=>{
    const gap=.32*Math.sqrt(Math.max(0,1-(t/.69)**2));
    c.setHex(Math.round(t*22)%2?0x94532c:0xab6b38);
    return wall(gap+u*(tau-2*gap),t);
  }));
  yield;
  p.add(0x392026,[0,19,0],[29,2,17],undefined,disc);
  for(let j=0;j<22;j++){
    if(!(j&7))yield;
    const a=.36+j*(tau-.72)/21;
    for(let k=0;k<6;k++)p.rod(j%3?teak:reed,wall(a,k/6),wall(a,(k+1)/6),.76);
  }
  for(const s of [-1,1]){
    yield;
    for(let i=0;i<12;i++){
      const t=i/12;
      p.rod(reed,wall(s*.34*Math.cos(t*1.57),.68*Math.sin(t*1.57),1.04),
        wall(s*.34*Math.cos((t+1/12)*1.57),.68*Math.sin((t+1/12)*1.57),1.04),1);
    }
    p.add(0x422020,[s*24,29,17],[6.3,6.3,1],[0,s*.68,0],disc.clone().rotateX(Math.PI/2));
    p.add(reed,[s*24,29,17.9],[6.6,6.6,7],[0,s*.68,0],ring);
    p.rod(teak,[s*39,-18,36],[s*36,48,34],1.7,.85);
    p.rod(rope,[s*36,48,34],[0,42,78],.43);
    p.rod(teak,[s*42,-20,-32],[s*54,54,-38],2.1,.83);
    for(let k=0;k<7;k++){
      const t=k/6;
      p.rod(teak,[s*8,15,35+t*35],[s*8,19,35+t*35],.56);
      p.add(0xb7783a,[0,14,35+t*35],[18,1,5.5],undefined,box);
    }
    p.rod(teak,[s*8,-25,70],[s*8,16,70],1.1);
    p.rod(rope,[s*8,19,35],[s*8,19,70],.47);
  }
  // Tensioned canvas. Each panel dips between its tie points.
  const corners:Point[]=[[0,42,78],[36,48,34],[54,54,-38],[0,62,-60],[-54,54,-38],[-36,48,34]];
  p.rod(teak,[0,14,-7],[0,72,-7],1.5,.56);
  p.rod(teak,[0,14,-19],[0,61,-60],1.6,.6);
  for(let k=0;k<corners.length;k++){
    if(!(k&1))yield;
    const a=corners[k],b=corners[(k+1)%corners.length];
    p.pieces.push(surface(16,18,(u,v,c)=>{
      const sag=Math.sin(Math.PI*u);
      const r=v*(1-.16*sag);
      const line=Math.abs(v-.79-.04*Math.cos(u*tau*3));
      c.setHex(v>.94||line<.024?0xcd722d:u<.04||u>.96?0xf5ac54:shade);
      c.multiplyScalar(.89+.11*Math.cos(37*u));
      return [(a[0]+u*(b[0]-a[0]))*r,71*(1-v)+(a[1]+u*(b[1]-a[1])-6*sag)*v
        -9*Math.sin(v*Math.PI),-7+(7+a[2]+u*(b[2]-a[2]))*r];
    }));
    p.rod(rope,a,[a[0],a[1]-7,a[2]],.32);
    p.add(0xff8d35,[a[0],a[1]-9,a[2]],[1.5,2.9,1.5],undefined,rock);
  }
  return yield* p.meshSteps(mat);
}

function canoe(){
  const p=new Parts();
  p.pieces.push(surface(14,32,(u,v,c)=>{
    const a=u*Math.PI,t=v*2-1;
    c.setHex(u<.1||u>.9?0xf8ae44:u<.2||u>.8?0x00b9be:teak);
    return [3.5*Math.cos(a)*(1-t*t),2-3*Math.sin(a)+5*t**6,19*t];
  }));
  for(const z of [-8,0,8]){
    p.rod(rope,[-3,2,z],[9,1,z],.41);
    p.add(0x9e562a,[0,1.8,z],[5,1,2],undefined,box);
  }
  p.rod(teak,[9,.22,-13],[9,.22,13],.88);
  p.rod(teak,[0,0,2],[0,16,2],.37);
  p.pieces.push(surface(10,10,(u,v,c)=>{
    c.setHex(v<.17?0xcb5226:0xffe199);
    return [2*Math.sin(u*3.14)*(1-v),4+12*v,2-u*12*(1-v)];
  }));
  return p.mesh(mat);
}

export function waterVillage(group:T.Group,zone:District){
  return finish(waterVillageSteps(group,zone));
}

/** waterVillage(), pausing between pieces. */
export function* waterVillageSteps(group:T.Group,zone:District){
  const {roots,trees,homes}=lagoonPlan(zone);
  const b=new Batch();
  const bark=new Parts();
  // Each pair of landings is joined by a sagging rope-and-reed walkway.
  for(let i=1;i<homes.length;i++){
    const start=homes[i-1],end=homes[i];
    yield;
    if(start.x*end.x<0)continue;
    const length=Math.hypot(end.x-start.x,end.z-start.z);
    const yaw=Math.atan2(end.x-start.x,end.z-start.z);
    const steps=Math.ceil(length/4);
    const deck=(u:number,side:number,h:number):Point=>[
      start.x+(end.x-start.x)*u+side*6*Math.cos(yaw),
      14*(start.scale+(end.scale-start.scale)*u)-3*Math.sin(u*Math.PI)+h,
      start.z+(end.z-start.z)*u-side*6*Math.sin(yaw)];
    for(let j=0;j<steps;j++){
      const u=j/steps;
      b.add(box,j%2?rope:reed,...deck(u,0,0),13,1.3,3.9,yaw);
      if(j%3)continue;
      for(const side of [-1,1]){
        branch(b,teak,deck(u,side,-1),deck(u,side,6),.65);
        for(const h of [2,5])branch(b,rope,deck(u,side,h),deck((j+3)/steps,side,h),.4);
      }
    }
  }
  for(const {path,size} of roots){
    yield;
    // Follow the centreline with a ridged, twisting bark surface.
    const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
    const frames=curve.computeFrenetFrames(36,false);
    const centres=curve.getPoints(36);
    bark.pieces.push(surface(24,36,(u,t,c)=>{
      const j=Math.round(t*36),a=tau*u;
      const flute=Math.sin(8*a+7*t);
      const r=size*(.99-.34*Math.sin(t*3.14)+.085*flute+.048*Math.cos(16*a-9*t));
      const n=frames.normals[j],v=frames.binormals[j];
      const p=centres[j].clone().addScaledVector(n,r*Math.sin(a)).addScaledVector(v,r*Math.cos(a));
      c.setHex(p.y>centres[j].y+.69*r?0x67723a:0x665441);
      c.multiplyScalar(1.13+.48*flute+.28*Math.sin(j*4+u*18));
      return p.toArray();
    }));
    if(size<8)continue;
    for(let i=2;i<18;i+=2){
      const [x,y,z]=path[i];
      const length=17+23*Math.sin(i+x)**2;
      b.add(rock,i%4?0x4d7b35:0x375933,x,y+size*.59,z,size*.83,6,size*.82,i);
      if(Math.abs(x)<85)continue;
      branch(b,0x54712c,[x,y,z],[x+3,y-length,z+2],1.45);
      for(let j=0;j<6;j++)b.add(rock,0x567d32,x+3+j%2*2,y-length+j*3,z+2,2.6,3,1.7,j);
    }
  }
  for(const [x,,z] of trees){
    yield;
    bark.rod(0x564431,[x,-24,z],[x,155,z],57,34);
    for(let k=0;k<8;k++){
      const [u,,v]=radial(k*.785,83,0);
      bark.rod(0x605036,[x,113,z],[x+u,-15,z+v],19,10);
    }
    for(let k=0;k<10;k++){
      const [dx,y,dz]=radial(k*2.4,85-k*5,178+k*9);
      bark.rod(0x584632,[x,113,z],[x+dx,y,z+dz],23,9);
      b.add(rock,[0x104b39,0x1b6743,0x397d39][k%3],x+dx,y,z+dz,84,46,79,k);
    }
  }
  for(let i=0;i<1400;i++){
    if(!(i&31))yield;
    const x=hash01(i,3,zone.seed)*1540-770,z=hash01(i,4,zone.seed)*1560-780;
    if(Math.abs(x)<280||Math.hypot(x,z)>910)continue;
    const h=heightAt(zone.x+x,zone.z+z);
    if(h>14)b.add(rock,i%2?0x175032:0x387438,x,h+12,z,32,30,29,i);
    else if(h>2)palm(b,x,h,z,1+hash01(i,8,zone.seed)*1.4,i);
  }
  const trunks=yield* bark.meshSteps(mat);
  group.add(trunks,new T.Mesh((yield* b.steps())!,mat));
  const huts:T.Mesh[]=[];
  for(const variant of [0,1,2]){
    huts.push(yield* basketHouse(variant));
    yield;
  }
  homes.forEach((h,i)=>{
    const house=huts[i%3].clone();
    house.position.set(h.x,0,h.z);
    house.scale.setScalar(h.scale);
    house.rotation.y=h.yaw;
    group.add(house);
  });
  const vessel=canoe();
  yield;
  const boats=Array.from({length:7},()=>{
    const boat=vessel.clone();
    group.add(boat);
    return boat;
  });
  return {group,update(t:number){
    boats.forEach((boat,i)=>{
      const a=t*(.11+i*.006)+i*1.74+zone.phase;
      boat.position.set(54*Math.sin(a),.27*Math.sin(t*2+i),i*166-490+61*Math.cos(a));
      boat.rotation.set(.031*Math.sin(2*t+i),Math.atan2(54*Math.cos(a),-61*Math.sin(a)),.054*Math.cos(t+i),'YXZ');
    });
  },dispose(){
    const buffers=new Set<T.BufferGeometry>();
    for(const m of group.children)if(m instanceof T.Mesh)buffers.add(m.geometry);
    for(const g of buffers)g.dispose();
  }};
}
