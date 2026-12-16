import * as T from 'three';
import { Batch } from './batch';
import { branch,leaf,radial,rock } from './reserveShapes';
import { hash01 } from './noise';

function canopy(b:Batch,seed:number,i:number){
  branch(b,0x523824,[0,-8,0],[0,27,0],2);
  for(let k=0;k<5;k++){
    const top=radial(k*2.4+seed,9-k,19+3*k);
    branch(b,0x60402a,[0,10,0],top,1.2);
    b.add(rock,[0x155531,0x27723a,0x3d852d,0x558b2b][i],...top,11,11,11,k);
  }
}
function cherry(b:Batch,seed:number,i:number){
  if(i===0)return canopy(b,seed,i);
  branch(b,0x53332f,[0,-9,0],[0,16,0],2.8);
  for(let k=0;k<7;k++){
    const tip=radial(k*2.4,12-k,17+k*2);
    branch(b,0x49262a,[0,8,0],tip,1.65);
    b.add(rock,[0xffc6d1,0xffa2bb,0xffe5e6][(k+i)%3],...tip,12,7,11,k);
  }
}
function thorn(b:Batch,seed:number,i:number){
  const c=0x372324;
  branch(b,c,[0,-3,0],[2,11,0],2.1);
  branch(b,c,[2,11,0],[-2,21,0],1.5);
  for(let k=0;k<4;k++){
    const a=k*2.4+seed;
    const fork=radial(a,8,14+k*3);
    branch(b,c,[k<2?2:-2,k<2?10:20,0],fork,1);
    branch(b,c,fork,radial(a+.2,13,18+k*4+i),.72);
    branch(b,c,fork,radial(a-.5,16,15+k*3),.55);
  }
}
const stem=new T.CylinderGeometry(.87,1,1,10);
function cactus(b:Batch,seed:number,i:number){
  const green=[0x487343,0x476d52,0x728535,0x285d4e][i];
  if(i===2){
    for(let j=0;j<7;j++){
      const a=j*2.4;
      b.add(rock,green,...radial(a,3,2),2.1,4.7,1.2,a);
      b.add(rock,0x7a9848,...radial(a,5,8),2.3,3.6,1.2,a);
      b.add(rock,0xf43666,...radial(a,5,12),1,1.3,1,a);
    }
    return;
  }
  b.add(stem,green,0,12,0,2,30,2);
  b.add(rock,green,0,27,0,1.8,2,1.8);
  for(let j=0;j<2+i%2;j++){
    const a=j*2.7,y=7+hash01(j,88,seed)*8;
    branch(b,green,[0,y,0],radial(a,5,y+1),1.9);
    branch(b,green,radial(a,4,y),radial(a,6,y+3),1.7);
    b.add(stem,green,...radial(a,6,y+7),1.2,9,1.2);
    b.add(rock,0xf55d44,...radial(a,6,y+12),1.4,1.1,1.4);
  }
}
function spinifex(b:Batch,seed:number){
  for(let i=0;i<8;i++)b.add(leaf,0xbda342,...radial(i,2,2),1,3,1,i+seed,.4);
}
function basalt(b:Batch,seed:number,i:number){
  for(let j=0;j<5;j++){
    const r=j?1.8:6;
    b.add(rock,[0x803c2b,0x63382b,0x463332,0xae5030][i],...radial(j*2.4,j*4,0),r*1.45,r*.87,r,j+seed);
  }
}
function moonwood(b:Batch,seed:number,i:number){
  if(!i){
    const bark=0x191435;
    branch(b,bark,[0,-26,0],[0,204,0],25);
    for(let j=0;j<9;j++){
      const a=j*2.4+seed;
      branch(b,bark,[0,83,0],radial(a,49,-7),9);
      const tip=radial(a,71,149+j*11);
      branch(b,bark,[0,109+j*6,0],tip,10);
      b.add(rock,0x172552,...tip,67,34,51,a);
      if(j%2===0){
        const [tx,ty,tz]=tip;
        for(let k=0;k<4;k++){
          const low=ty-49-11*k;
          branch(b,0x273968,[tx+k*4,ty,tz],[tx+k*4,low,tz+8],1.24);
          b.add(leaf,0x4bdbff,tx+k*4,low,tz+8,1.3,4,1.3);
        }
      }
      const [x,y,z]=radial(a,22,28+j*12);
      b.add(rock,0x8c24ce,x,y,z,17,4,12,a);
      b.add(rock,0xdf70ff,x,y-2,z,16,3,11,a);
    }
    for(let j=0;j<78;j++)b.add(rock,0x19ffeb,...radial(j*2.4,24-j*.12,j*2),1,2,1);
  }else{
    for(let j=0;j<6;j++){
      const a=j*2.4,h=7+16*hash01(j,8,seed);
      const tip=radial(a,9,h);
      branch(b,0x3173b3,[0,-3,0],tip,1.15);
      b.add(rock,[0,0x2988ca,0x6928bf,0x1cc497][i],...tip,2.3,4.7,2.3,a);
    }
  }
}
export const parkModels={karstlakes:canopy,torrent:canopy,fuji:cherry,vlei:thorn,
  sonora:cactus,beehives:spinifex,mars:basalt,moonwood};
