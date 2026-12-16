import { lampMaterial } from './nightLights';
import * as T from 'three';
import { Batch } from './batch';
import { houses } from './terraces';
import { finish } from './steps';

const cube=new T.BoxGeometry(),pot=new T.CylinderGeometry(1,.72,1,8),bush=new T.DodecahedronGeometry();
const chalk=0xfffdf2,trim=0xfff4d9,iron=0x323738,shade=0x342e2b;
const material=lampMaterial(T.DoubleSide);
const lunette=new T.CircleGeometry(1,12,0,Math.PI);
const ring=new T.RingGeometry(.81,1,14,1,0,Math.PI);

function house(variant:number,shore:boolean){
  const b=new Batch(new Set([0xc1d6d1,0x302d32]));
  const wall=[chalk,0xfff9e9,0xfffffc,0xfaf5e9,0xfffdf8,0xfff0d6,0xfffff4,0xfbf9ee][variant%8];
  const shutter=[0x265648,0x405e72,0x735344,0x244f57][variant%4];
  const tile=[0xba522d,0xd36a3b,0xad462b,0xc45b34][variant%4];
  const windowWidth=variant%2?3.1:2.5;
  const levels=variant%3===1?3:2;
  const h=levels*9;
  const block=(c:number,x:number,y:number,z:number,w:number,height:number,d:number,slope=0)=>
    b.add(cube,c,x,y,z,w,height,d,0,slope);
  // A recessed opening framed with a cut-stone archivolt and jambs.
  function arch(x:number,y:number,z:number,r:number,c:number){
    block(shade,x,y-r*.5,z,r*1.7,r,.35);
    b.add(lunette,shade,x,y,z+.2,r*.86,r*.86,1);
    b.add(ring,c,x,y,z+.36,r,r,1);
    for(const s of [-1,1])block(c,x+s*r*.91,y-r*.5,z+.3,r*.19,r,.48);
    block(trim,x,y+r*.88,z+.47,.34*r,.36*r,.54);
  }
  block(0xa08c72,0,-9,0,29,19,34);
  block(0xd5c4a5,0,.1,0,29.4,1,34.6);
  if(shore){
    block(0x98816a,0,2,14,29,6,6);
    if(variant%3!==0){
      arch(0,2,17.1,7,0xc4ab88);
      for(const side of [-1,1])arch(side*10,1,17.1,2.7,0xe0c6a3);
    }else{
      for(let k=0;k<3;k++)for(let j=-2;j<=2;j++){
        block((k+j)%2?0xac9479:0xa88c6f,j*5.1+k%2,1.1+k*1.5,17.08,4.94,1.36,.33);
      }
    }
    block(0xe0cfb1,0,5,14,29,1,8);
  }
  const base=shore?5:0;
  const top=base+h;
  block(wall,0,base+h/2,0,28,h,26);
  block(trim,0,top-.6,0,28.8,1,27);
  for(let level=0;level<levels;level++){
    const y=base+4.6+level*9;
    for(const x of [-9,0,9]){
      const door=level===0 && x===0;
      const balcony=level===1 && (x===0 || variant%4===1);
      const tall=door||balcony;
      const cy=y-(tall?1:0);
      block(trim,x,cy,13.1,windowWidth+.9,tall?8:5.6,.45);
      block(door?0x5e3827:0x302d32,x,cy,13.38,door?3.8:windowWidth,tall?7.2:4.6,.25);
      if(!door){
        if((level+variant+x)%3!==0){
          for(const s of [-1,1])block(shutter,x+s*(windowWidth/2+.59),cy,13.5,1.05,tall?7:4.7,.39);
        }else{
          block(0xc1d6d1,x,cy,13.55,windowWidth-.36,tall?6.7:4.2,.12);
          block(iron,x,cy+.45,13.65,windowWidth,.18,.16);
        }
        block(iron,x,cy,13.69,.15,tall?7:4.7,.16);
        block(0xebe2c9,x,y-2.85,13.52,5,.38,1.12);
      }
      if(balcony){
        block(0xd9c7aa,x,y-4.4,14.7,7.6,.65,4.3);
        for(let i=-3;i<=3;i++)block(iron,x+i,y-2.95,16.6,.18,2.6,.19);
        block(iron,x,y-1.65,16.6,7,.23,.3);
        for(const s of [-1,1])block(iron,x+s*3.34,y-1.65,14.9,.23,.23,3.6);
        b.add(pot,tile,x+2.4,y-3.5,15,.82,1.4,.82);
        b.add(bush,variant%2?0xc73365:0x518136,x+2.4,y-2.35,15,1.3,1,1);
      }
      block(shade,x,y,-13.1,3.4,5,.35);
    }
    if(level===levels-1 && variant%3===0){
      for(const u of [-9,9])for(let i=-2;i<=2;i++)
        block(i%2?trim:0x71949d,u+i*.92,y+2.3,14.54,.95,.22,2.65,-.6);
    }
    for(const side of [-1,1])for(const z of [-6,5])
      block(shutter,side*14,y,z,.45,4.8,3.6);
  }
  if(variant%3===2){
    for(let i=-4;i<=4;i++)block(i%2?chalk:shutter,i*.94,base+6.6,15,.96,.26,4.1,-.45);
  }
  if(variant===8){
    // A square bell tower above the upper street.
    block(chalk,0,top+15,0,14,32,14);
    for(const y of [top+13,top+30])block(trim,0,y,0,16,1.5,16);
    arch(0,top+23,7.1,4.9,0xe4b66a);
    b.add(pot,0xb98a44,0,top+21,7.5,2.4,3.7,1.6);
    b.add(new T.ConeGeometry(1,1,4),tile,0,top+37,0,12,12,12,Math.PI/4);
    b.add(bush,0xf5bc51,0,top+44,0,1.5,1.5,1.5);
  }else if(variant===3||variant===6){
    for(const s of [-1,1]){
      block(wall,0,top+1,s*12.7,28,2,.7);
      block(wall,s*13.65,top+1,0,.7,2,26);
    }
    block(trim,-6,top+2.5,-5,11,5,10);
  }else{
    for(const s of [-1,1]){
      block(tile,0,top+2,s*7,30,1,14.2,-s*.31);
      for(let i=-7;i<=7;i++)block(0xd77c4e,i*1.95,top+2.55,s*7,.23,.2,14,-s*.31);
      for(let j=0;j<6;j++)block(wall,s*13.9,top+.35+j*.68,0,.45,.81,25-j*4.5);
    }
    block(0xa84326,0,top+4.8,0,30,.85,1.1);
    block(wall,8,top+4,-5,3,8,3);
    block(tile,8,top+8,-5,3.8,.9,3.8);
  }
  return b.build()!;
}

export function mediterranean(group:T.Group,seed:number){
  return finish(mediterraneanSteps(group,seed));
}

/** mediterranean(), pausing after each kind of house. */
export function* mediterraneanSteps(group:T.Group,seed:number){
  const sites=houses(seed),meshes:T.InstancedMesh[]=[];
  const obj=new T.Object3D();
  for(const shore of [false,true])for(let v=0;v<=8;v++){
    const row=sites.filter(p=>p.variant===v && (p.row===0)===shore);
    if(!row.length)continue;
    const mesh=new T.InstancedMesh(house(v,shore),material,row.length);
    row.forEach((p,i)=>{
      obj.position.set(p.x,p.y,p.z);
      obj.rotation.y=p.angle;
      obj.scale.set(p.width/28,p.scale,1);
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
    });
    group.add(mesh);
    meshes.push(mesh);
    yield;
  }
  return ()=>{for(const mesh of meshes){mesh.geometry.dispose();mesh.dispose();}};
}
