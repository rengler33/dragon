import * as T from 'three';
import { Parts } from '../game/parts';
import { surface } from '../game/dragonSurfaces';
import { Batch } from './batch';
import { arch, palm } from './bay';
import { coveGate } from './coasts';
import { layoutSteps } from './districtLayout';
import { finish } from './steps';
import type { District } from './districts';
import { branch, rock } from './reserveShapes';
import { hash01 } from './noise';
import { heightAt } from './terrain';
import { hull } from './vessels';

const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const box=new T.BoxGeometry(), post=new T.CylinderGeometry(1,1,1,9);
const ink=0x211d32, gold=0xffbd35, ivory=0xffedc5, red=0xcf303d, wood=0x573028;
const round=new T.IcosahedronGeometry(1,2);

// The sea gate doubles as a giant stone pirate. Its teeth stay above the
// assisted passage and its scarf fits beneath the top of the arch.
function skullGate(b:Batch){
  const z=coveGate.z;
  arch(b,0,z);
  for(const side of [-1,1]){
    const v=z+side*60;
    b.add(round,0xe4c698,0,205,v,86,48,37);
    for(const s of [-1,1]){
      b.add(rock,0xeed1a1,s*49,187,v+side*13,28,22,22);
      b.add(round,0x372834,s*32,207,v+side*32,18,17,7);
      b.add(round,ivory,s*32-5,212,v+side*39,4,4,2);
      b.add(rock,0x563931,s*4,187,v+side*35,5,7,4);
      for(let i=0;i<3;i++)
        b.add(box,i===2 && s===1?gold:ivory,s*(7+i*14),169-i*2,v+side*14,12,20,26,s*.08);
    }
    b.add(round,red,0,234,v,83,16,34);
    b.add(round,red,75,229,v,15,16,15);
    for(let i=0;i<2;i++)b.add(rock,red,93,221+i*14,v,22,7,10,i*.4,i*.38);
  }
}

function* ship(color:number){
  const p=new Parts();
  hull(p,0x39212a);
  yield;
  p.add(wood,[0,6,-12],[8.8,4,10],undefined,box);
  p.add(gold,[0,8,-12],[10,.55,11],undefined,box);
  for(let i=-2;i<=2;i++)p.add(0xffdd77,[i*1.65,6,-17],[1.22,2,.25],undefined,box);
  for(const s of [-1,1]){
    for(let j=0;j<9;j++)p.rod(wood,[s*4.5,4,-6+j*2],[s*4.5,5.2,-6+j*2],.1);
    p.rod(gold,[s*4.5,5.2,-6],[s*4.5,5.2,10],.13);

    p.rod(wood,[s*4,8,-16],[0,31,-5],.08);
  }
  p.rod(wood,[0,6.5,22],[0,24,9],.085);
  p.rod(wood,[0,3,12],[0,7,24],.44,.13);
  for(const z of [-5,9]){
    yield;
    const top=z<0?32:26;
    p.rod(wood,[0,4,z],[0,top,z],.47,.21);
    p.rod(wood,[0,top-3,z],[0,top-1.9,z],1.05,1.5);
    for(const s of [-1,1]){
      p.rod(wood,[s*5,4,z-2],[0,top-3,z],.09);
      p.rod(wood,[s*5,4,z+2],[0,top-3,z],.09);
    }
    p.pieces.push(surface(12,2,(u,v,c)=>{
      c.setHex(red);
      return [u*9,top+2*v-1+.55*Math.sin(6*u),z+.68*Math.sin(9*u)];
    }));
    for(let i=0;i<2;i++){
      const y=top-4-i*8,w=(i?10:7)*(z<0?1:.8),h=i&&z<0?11:7.6;
      p.rod(wood,[-w-.5,y,z],[w+.5,y,z],.19);
      p.pieces.push(surface(i?56:24,i?36:16,(u,v,c)=>{
        const x=(u-.5)*2,k=v-.5;
        const skull=x*x+1.45*(k-.07)**2<.073 || (Math.abs(x)<.16 && k>-.23 && k<0);
        const eyes=(Math.abs(x)-.105)**2+(k-.08)**2<.004;
        const bones=Math.abs(Math.abs(x)*.77-Math.abs(k+.04))<.036 && Math.abs(x)<.47;
        const mark=i && ((skull&&!eyes)||(!skull&&bones));
        c.setHex(mark?ivory:v>.94||Math.abs(x)>.92?gold:i?color:Math.floor(u*8)%2?red:ivory);
        return [w*x*(1-.09*v),y+h*(v-1)+.65*(1-x*x)*(1-v),z+2.3*Math.sin(v*Math.PI)*(1-.26*x*x)];
      }));
    }
  }
  return yield* p.meshSteps(mat);
}

function* wharf(b:Batch){
  // Two raised boardwalks tie the stilt houses to the beach.
  for(const s of [-1,1])for(let i=0;i<41;i++){
    const x=265+4*i,z=s*208;
    b.add(box,i%3?0xb97b46:0xa96938,x,8,z,3.97,2,14);
    if(i%4===0)for(const edge of [-7,7])b.add(post,wood,x,1,z+edge,1.2,22,1.2);
  }
  yield;
  for(let i=-55;i<=55;i++){
    b.add(box,i%3?0xb97b46:0xa96938,265,8,i*4,21,2,3.93);
    if(i%5===0)for(const s of [-1,1]){
      b.add(post,wood,265+s*10,2,i*4,1.3,20,1.3);
      b.add(post,ivory,265+s*10,10,i*4,1.4,1.3,1.4);
    }
  }
  yield;
  for(let i=-3;i<=3;i++){
    const z=i*54,h=i===0?40:18+(i+4)%3*6;
    const paint=[0xdb6943,0xf1bd61,0x2c9993,0xbf3c36,0x5593b2,0xf18e42,0x598e75][i+3];
    b.add(box,wood,300,8,z,54,2,47);
    for(const x of [280,320])for(const s of [-1,1])b.add(post,wood,x,0,z+s*18,1.8,21,1.8);
    b.add(box,paint,304,9+h/2,z,39,h,37);
    for(const s of [-1,1]){
      b.add(box,wood,304,h+14,z+s*11,47,2,23,0,-s*.49);
      for(let j=0;j<5;j++)b.add(box,j%2?0x87422d:0xa14a2f,304,h+19-j*2.25,z+s*(2+j*4.5),48,1,5,0,-s*.49);
      b.add(box,wood,284,9+h/2,z+s*18,2,h,2);
      for(let j=0;j<(h>=30?2:1);j++){
        b.add(box,wood,284,17+j*14,z+s*11,2,8,7);
        b.add(box,0xffdb73,283,17+j*14,z+s*11,1,6,5);
        b.add(box,wood,282,17+j*14,z+s*11,1,6,.6);
      }
    }
    b.add(box,ink,284,15,z,1,12,8);
    for(let j=-3;j<=3;j++)b.add(box,j%2?ivory:paint,277,21,z+j*4,16,1.4,4,Math.PI/2,.23);
    if(i%2===0){
      b.add(box,0xbb7c44,216,8,z,83,2,14);
      for(let j=0;j<5;j++)for(const s of [-1,1])b.add(post,wood,179+17*j,1,z+s*6,1.4,20,1.4);
    }
    for(let j=0;j<3;j++){
      const x=271+j%2*5,v=z+16+4*Math.floor(j/2);
      b.add(post,0x91512c,x,12,v,2.4,6,2.4);
      for(const y of [10,14])b.add(post,ink,x,y,v,2.46,.6,2.46);
    }
  }
  for(const x of [263,309]){
    for(let i=-3;i<=3;i++)b.add(post,wood,x,33,i*54,1,54,1);
    for(let j=0;j<72;j++){
      const z=-162+4.5*j,y=60-7*Math.sin(Math.PI*(j%12)/12);
      branch(b,wood,[x,y,z],[x,60-7*Math.sin(Math.PI*((j+1)%12)/12),z+4.5],.38);
      b.add(rock,[gold,red,ivory,0x48c4bf][j%4],x,y-2,z,1.4,2.8,2);
    }
  }
}

function treasure(b:Batch){
  const x=-272,z=-108;
  b.add(rock,0xb27a41,x,18,z,42,13,35);
  b.add(box,wood,x,37,z,53,24,32);
  b.add(box,0x9f4d24,x,60,z-16,53,28,6,0,-.25);
  for(const dx of [-22,-12,12,22]){
    b.add(box,gold,x+dx,37,z,3,25,33);
    b.add(box,gold,x+dx,60,z-16,3,29,7,0,-.25);
  }
  b.add(box,gold,x,42,z+17,9,11,2);
  b.add(box,ink,x,42,z+18,3,5,1);
  for(let i=0;i<75;i++){
    const r=Math.sqrt(i/75);
    b.add(rock,i%8?gold:[0x21deda,red,0x9360f9][i%3],x+23*r*Math.sin(i*2.4),
      57-8*r*r,z+13*r*Math.cos(i*2.4),4,3,4,i);
  }
  for(const s of [-1,1])b.add(box,red,x,10,z+69,43,1.6,8,s*.78);
}

export function pirateCove(group:T.Group,zone:District){
  return finish(pirateCoveSteps(group,zone));
}

/** pirateCove(), pausing between pieces. */
export function* pirateCoveSteps(group:T.Group,zone:District){
  const b=new Batch();
  skullGate(b);
  yield;
  yield* wharf(b);
  yield;
  treasure(b);
  yield;
  let planted=0;
  const items=yield* layoutSteps(zone);
  for(const item of items)if(item.kind==='tree'){
    palm(b,item.x,item.y,item.z,item.scale,item.yaw);
    if(!(++planted&15))yield;
  }
  // Break up the bare cliff rims with clusters of wind-pruned foliage and
  // leave the pale sand around the treasure and the wharf clear.
  for(let i=0;i<1250;i++){
    if(!(i&31))yield;
    const a=i*2.4,r=510+hash01(i,3,zone.seed)*130;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(Math.abs(x)<144)continue;
    const y=heightAt(zone.x+x,zone.z+z);
    if(y<62)continue;
    const size=9+hash01(i,4,zone.seed)*15;
    b.add(rock,0x665d50,x,y-size*.57,z,size*.84,size,size*.74,a);
    b.add(rock,[0x165c39,0x337f31,0x549437,0x86aa33][i%4],x,y+2,z,size,size*.62,size*.87,a);
  }
  const shore=new T.Mesh((yield* b.steps())!,mat);
  const flagship=yield* ship(ink);
  yield;
  const brig=yield* ship(0x662447);
  yield;
  flagship.scale.setScalar(3.1);
  brig.scale.setScalar(2.1);
  const glint=new T.OctahedronGeometry();
  const gleams=new T.InstancedMesh(glint,new T.MeshBasicMaterial({color:0xfffbc1}),18);
  const transform=new T.Matrix4();
  gleams.boundingSphere=new T.Sphere(new T.Vector3(-272,69,-108),44);
  group.add(shore,flagship,brig,gleams);
  return {group,update(t:number){
    for(let i=0;i<gleams.count;i++){
      const rise=(t*.51+i*.618)%1;
      const r=2.2*Math.sin(Math.PI*rise)**3;
      transform.makeScale(r,2.7*r,r).setPosition(-272+18*Math.sin(14*i),54+rise*36,-108+10*Math.cos(7*i));
      gleams.setMatrixAt(i,transform);
    }
    gleams.instanceMatrix.needsUpdate=true;
    const a=t*.24+zone.phase;
    flagship.position.set(-149+8*Math.sin(a),.75*Math.sin(4*a),89+11*Math.cos(a));
    flagship.rotation.set(.024*Math.sin(3*a),.53+.16*Math.sin(a),.04*Math.cos(4*a),'YXZ');
    brig.position.set(153+7*Math.cos(a),.6*Math.sin(5*a),-177+8*Math.sin(a));
    brig.rotation.set(.03*Math.sin(4*a),-.83+.22*Math.cos(a),.05*Math.cos(5*a),'YXZ');
  },dispose(){
    gleams.dispose();glint.dispose();gleams.material.dispose();
    for(const mesh of [shore,flagship,brig])mesh.geometry.dispose();
  }};
}
