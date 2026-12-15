import * as T from 'three';
import { Batch } from './batch';
import { branch,leaf,quad,radial,rock,tau,type Point } from './reserveShapes';
import { hash01 } from './noise';
import { windows } from './sandstone';
import { heightAt } from './terrain';
import type { District } from './districts';

function palm(b:Batch,seed:number){
  for(let i=0;i<3;i++){
    const x=9*Math.sin(i*2.4),z=9*Math.cos(i*2.4),y=26+hash01(i,1,seed)*14;
    branch(b,0x895931,[x,-5,z],[x*1.4,y,z],1.25);
    for(let j=0;j<11;j++){
      const a=j*2.4+i;
      b.add(leaf,j%2?0x488138:0x799f3e,x*1.4+7*Math.sin(a),y,z+7*Math.cos(a),2.8,1.4,9,a,.32-.14*(j%5));
    }
  }
}

function baobab(b:Batch,seed:number){
  const bark=[0x96563d,0xb77350,0x945335,0x834d37][seed%4];
  const tint=new T.Color();
  let last:Point[]=[];
  for(const [y,r] of [[-10,27],[4,21],[22,18],[66,17],[91,15],[102,8],[104,0]]){
    const ring:Point[]=[];
    for(let k=0;k<27;k++){
      const [x,,z]=radial(k*tau/27,r*(.95+.1*hash01(k,4,seed)),y);
      ring.push([x+3*Math.sin(y/50),y,z]);
    }
    if(last.length)for(let k=0;k<27;k++){
      const n=(k+1)%27;
      quad(b,tint.setHex(bark).multiplyScalar(.84+.35*hash01(k,6,seed)),last[k],last[n],ring[n],ring[k]);
    }
    last=ring;
  }
  for(let i=0;i<7;i++){
    branch(b,bark,radial(i*2.4,14,18),radial(i*2.4,29,-4),5);
    b.add(rock,0x877838,...radial(i*2.4,24,1),6,4,7,i);
  }
  for(let i=0;i<12;i++){
    const a=i*2.4,h=104+hash01(i,5,seed)*21;
    const joint=radial(a,17+hash01(i,1,seed)*14,h);
    branch(b,bark,radial(a,6,86),joint,7);
    for(const side of [-1,1]){
      const u=a+side*.29,r=26+hash01(i,6+side,seed)*19;
      const tip=radial(u,r,h+9+hash01(i,9+side,seed)*17);
      branch(b,bark,joint,tip,3.4);
      for(const k of [-1,1]){
        const end=radial(u+k*.14,r+6,tip[1]+7);
        branch(b,0x583329,tip,end,1.5);
        if(seed%5!==2)b.add(rock,k>0?0x59642d:0x414e27,...end,10,5,10,u);
      }
    }
  }
}

function acacia(b:Batch,seed:number){
  branch(b,0x523526,[0,-6,0],[2,23,0],3);
  for(let j=0;j<10;j++){
    const a=j*2.4,h=30+hash01(j,0,seed)*8;
    const end=radial(a,18,h);
    branch(b,0x58392c,[1,13,0],end,1.7);
    b.add(rock,j%2?0x65742f:0x8a923c,...end,15,5,15,a);
  }
  b.add(rock,0x7a8633,0,38,0,21,6,21);
}

function ice(b:Batch,seed:number,variant:number){
  if(variant===5){
    b.add(rock,0x6ac3e4,0,1,0,48,24,33);
    b.add(rock,0xd8f6ff,6,13,0,36,25,30);
    return;
  }
  const tint=new T.Color();
  for(let i=0;i<10;i++){
    const [x,,z]=radial(i*2.4,i?28:0,0);
    const h=45+116*hash01(i,4,seed),lean=hash01(i,8,seed)*29-15;
    let last:Point[]=[];
    const radii=[26,23,24,21,20,17,13,8];
    const levels=[-42,7,h*.28,h*.33,h*.54,h*.76,h*.92,h];
    const colors=[0,0x397fab,0x75b6db,0x5699c7,0x8acded,0x9bdaf3,0xb8edff,0xd7f4ff];
    for(let j=0;j<levels.length;j++){
      const ring:Point[]=[];
      for(let k=0;k<6;k++){
        const [u,,v]=radial(k*tau/6,radii[j]*(.7+.43*hash01(k,i,seed)+.17*Math.sin(j+k)),0);
        ring.push([x+u+lean*j/7,levels[j]+v*.45+u*.28,z+v]);
      }
      for(let k=0;k<6;k++){
        const n=(k+1)%6;
        if(j)quad(b,tint.setHex(colors[j])
          .multiplyScalar(.65+.41*hash01(i,k,seed)),last[k],last[n],ring[n],ring[k]);
        if(j===levels.length-1)quad(b,tint.setHex(0xeaffff),ring[k],ring[n],[x+lean,h+6,z],[x+lean,h+6,z]);
      }
      last=ring;
    }
  }
}

function sandstone(tint:T.Color,h:number){
  return tint.setHex(0xa23e23).lerp(new T.Color(0xe98e4e),
    .45+.26*Math.sin(h*.125)+.15*Math.cos(h*.32)+.09*Math.sin(h*.61));
}

function fin(b:Batch,seed:number){
  const tint=new T.Color();
  let prev:Point[]=[];
  for(let j=0;j<=16;j++){
    const r=j===16?0:54-1.7*j+hash01(j,1,seed)*6;
    const ring:Point[]=[];
    for(let k=0;k<14;k++){
      const [x,,z]=radial(k*tau/14,r*(.81+.28*hash01(k,5,seed)),0);
      ring.push([x+j,-48+12*j+x*.17,z*.62]);
    }
    if(j)for(let k=0;k<14;k++){
      const n=(k+1)%14;
      quad(b,sandstone(tint,ring[k][1]),prev[k],prev[n],ring[n],ring[k]);
    }
    prev=ring;
  }
}

function stoneArches(b:Batch){
  const tint=new T.Color();
  for(const {x,z,w,h,r} of windows){
    let prev:Point[]=[];
    for(let i=0;i<=52;i++){
      const t=i*Math.PI/52,c=Math.cos(t),s=Math.sin(t);
      const row:Point[]=[];
      for(let j=0;j<24;j++){
        const a=j*tau/24;
        const radius=r*(.94+.1*Math.sin(7*t+a)+.09*Math.cos(t*17-3*a)+.58*c**4);
        row.push([x+c*(w+radius*Math.cos(a)),s*(h+radius*Math.cos(a)),z+radius*Math.sin(a)+6*Math.sin(t*8)]);
      }
      if(i)for(let j=0;j<24;j++){
        const n=(j+1)%24;
        sandstone(tint,row[j][1]).multiplyScalar(.93+.14*hash01(i,j,457));
        quad(b,tint,prev[j],prev[n],row[n],row[j]);
      }
      prev=row;
    }
  }
}

export const landscapeModels={icefall:ice,dunes:palm,windows:fin,baobabs:baobab,flamingos:acacia};

function flamingo(flying:boolean){
  const b=new Batch();
  const y=flying?0:7;
  b.add(rock,0xff9cac,0,y,0,2.4,2.5,4.7);
  const neck:Point[]=flying?[[0,0,2],[0,.3,7],[0,.2,10]]:
    [[0,y,2],[0,y+3,4],[0,y+7,2],[0,y+9,4]];
  for(let i=1;i<neck.length;i++)branch(b,0xff8b9c,neck[i-1],neck[i],.76);
  const [,h,z]=neck[neck.length-1];
  b.add(rock,0xffa1af,0,h,z,1.25,1.3,1.6);
  branch(b,0x372c42,[0,h,z+1],[0,h-1,z+3],.83);
  for(const s of [-1,1]){
    branch(b,0xed5067,[s*.8,y,-1],[s*.8,y-(flying?1:9),flying?-11:-1],.31);
    if(!flying)b.add(rock,0xfc6178,s*1.55,y,0,1.15,2,3.9);
  }
  return b.build()!;
}

function flock(group:T.Group,zone:District,mat:T.Material){
  const pose=new T.Object3D(),rand=(i:number,k:number)=>hash01(i,k,zone.seed+345);
  const shore=new T.InstancedMesh(flamingo(false),mat,600);
  let count=0;
  for(let i=0;i<3700&&count<600;i++){
    const x=(160+rand(i,1)*216)*(i%2?1:-1),z=rand(i,2)*1250-625;
    const h=heightAt(zone.x+x,zone.z+z);
    if(h< -4||h>1.5)continue;
    pose.position.set(x,Math.max(0,h),z);
    pose.rotation.y=rand(i,3)*tau;
    pose.scale.setScalar(.67+rand(i,4)*.59);
    pose.updateMatrix();
    shore.setMatrixAt(count++,pose.matrix);
  }
  shore.count=count;
  group.add(shore);
  const wing=new Batch();
  wing.add(leaf,0xfa526c,6,0,0,7,1.2,4);
  wing.add(leaf,0x382e44,9,0,-1.4,5,.77,2.7);
  const size=36;
  const bodies=new T.InstancedMesh(flamingo(true),mat,size);
  const wings=new T.InstancedMesh(wing.build()!,mat,2*size);
  group.add(bodies,wings);
  for(const mesh of [bodies,wings])mesh.boundingSphere=new T.Sphere(new T.Vector3(),760);
  pose.scale.setScalar(1);
  return (time:number)=>{
    for(let i=0;i<size;i++){
      const j=i%12,t=time*.061+.73+zone.phase+2.094*Math.floor(i/12)-.035*j;
      const r=144+(j%2?1:-1)*j*5;
      pose.position.set(r*Math.sin(t),34+8*Math.sin(t*3+i*.4),490*Math.cos(t));
      const yaw=Math.atan2(r*Math.cos(t),-490*Math.sin(t));
      pose.rotation.set(0,yaw,0,'YXZ');
      pose.updateMatrix();
      bodies.setMatrixAt(i,pose.matrix);
      for(let k=0;k<2;k++){
        pose.rotation.set(0,yaw,k*Math.PI+(k?-1:1)*.59*Math.sin(time*4.7+i*1.3),'YXZ');
        pose.updateMatrix();
        wings.setMatrixAt(i*2+k,pose.matrix);
      }
    }
    bodies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
  };
}

export function reserveEffects(group:T.Group,zone:District,mat:T.Material){
  if(zone.kind==='flamingos')return flock(group,zone,mat);
  if(zone.kind==='windows'){
    const b=new Batch();
    stoneArches(b);
    group.add(new T.Mesh(b.build()!,mat));
  }
}
