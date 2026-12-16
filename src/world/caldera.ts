import { finish } from './steps';
import * as T from 'three';
import { Batch } from './batch';
import { craterHeight, type District } from './districts';
import { hash01 } from './noise';

import { roof, ridge, lakeEnd, mouth } from './craterFlight';
const basalt=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const rock=new T.DodecahedronGeometry(),fir=new T.ConeGeometry(1,1,7);
const column=new T.CylinderGeometry(.94,1,1,6);
type Point=[number,number,number];
export function caldera(group:T.Group,zone:District){
  return finish(calderaSteps(group,zone));
}

/** caldera(), pausing between pieces. */
export function* calderaSteps(group:T.Group,zone:District){
  const b=new Batch(),tint=new T.Color();
  function quad(a:Point,c:Point,d:Point,e:Point,color:number){
    tint.setHex(color);
    for(const p of [a,c,d,a,d,e]){
      b.positions.push(...p);
      b.colors.push(tint.r,tint.g,tint.b);
    }
  }
  // Close the cut across the rim with a scalloped basalt ceiling and two
  // exposed cliff faces. Bury the sides in the undisturbed cone.
  const point=(x:number,z:number,f:number):Point=>{
    const low=roof(x,z);
    return [x,low+f*(ridge(zone,x,z)-low),z];
  };
  for(let x=-210;x<210;x+=10){
    yield;
    for(let z=lakeEnd;z<mouth;z+=10){
      for(const f of [0,1]){
        const color=f?(hash01(x,z,zone.seed)<.5?0x806059:0x795954):0x353346;
        quad(point(x,z,f),point(x+10,z,f),point(x+10,z+10,f),point(x,z+10,f),color);
      }
    }
    for(const z of [lakeEnd,mouth]){
      for(let j=0;j<8;j++){
        const color=[0x443e50,0x554956,0x69515a,0x76594e,0x604e50,0x71574c,0x7d6053,0x886855][j];
        quad(point(x,z,j/8),point(x+10,z,j/8),point(x+10,z,(j+1)/8),point(x,z,(j+1)/8),color);
      }
    }
  }
  // Organ-pipe basalt flanks the passage, with moss on the sunlit caps.
  for(const side of [-1,1]){
    for(let i=0;i<32;i++){
      const z=370+i*14,x=side*(114+hash01(i,side,zone.seed)*16);
      const h=42+hash01(i,3,zone.seed)*76;
      b.add(column,i%2?0x484558:0x565364,x,h/2,z,12,h,12);
      b.add(column,0x779545,x,h,z,11,3,11);
    }
  }
  // Small groves reclaim the talus around the lake. Leave the centreline
  // open, including the low pass on the far side.
  for(let i=0;i<380;i++){
    if(!(i&31))yield;
    const a=hash01(i,7,zone.seed)*Math.PI*2;
    const r=182+hash01(i,8,zone.seed)*94;
    const x=r*Math.sin(a),z=r*Math.cos(a);
    if(Math.abs(x)<100)continue;
    const y=craterHeight(zone,x,z);
    const size=hash01(i,9,zone.seed);
    if(r<210 || i%3===0){
      const w=4+size*10;
      b.add(rock,i%2?0x605b60:0x474458,x,y-1,z,w,w*.73,w*.9,a);
    }else{
      const h=12+size*22;
      b.add(column,0x604034,x,y+h*.2,z,1,h*.7,1);
      for(let j=0;j<3;j++){
        const w=h*(.25-.04*j);
        b.add(fir,[0x125453,0x1b7062,0x39905d][j],x,y+h*(.4+j*.19),z,w,h*.51,w,a);
      }
    }
  }
  const shell=new T.Mesh((yield* b.steps())!,basalt);
  group.add(shell);
  // Wind-borne seeds spiral up from the water towards the open sky.
  const dots=new T.BufferGeometry(),positions=[];
  for(let i=0;i<620;i++){
    const a=i*2.4,r=45+155*hash01(i,6,zone.seed);
    positions.push(r*Math.sin(a),hash01(i,5,zone.seed)*470,r*Math.cos(a));
  }
  dots.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const seeds=new T.Points(dots,new T.PointsMaterial({color:0xffffcf,size:1.8,transparent:true,opacity:.8,depthWrite:false}));
  group.add(seeds);
  return {group,update(t:number){
    seeds.rotation.y=zone.phase+t*.12;
    seeds.position.y=15*Math.sin(t*.63);
  },dispose(){
    shell.geometry.dispose();
    dots.dispose();
    seeds.material.dispose();
  }};
}
