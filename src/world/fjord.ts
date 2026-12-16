import { lampMaterial } from './nightLights';
import * as T from 'three';
import { Batch } from './batch';
import { layoutSteps } from './districtLayout';
import { finish } from './steps';
import type { District } from './districts';
import { hash01 } from './noise';

const cube=new T.BoxGeometry(),cone=new T.ConeGeometry(1,1,8),trunk=new T.CylinderGeometry(.65,1,1,7);
const leaf=new T.DodecahedronGeometry(),ice=new T.OctahedronGeometry();
const timber=0x542f31,cream=0xffedc6,slate=0x244462,light=0xffc34e,snow=0xf2f8ff;
const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const lit=lampMaterial(T.DoubleSide);
const gable=new T.BufferGeometry();
gable.setAttribute('position',new T.Float32BufferAttribute([
  -1,0,1,1,0,1,0,1,1, 1,0,-1,-1,0,-1,0,1,-1
],3));

function lodge(b:Batch,variant:number){
  const color=[0xaf3832,0xdf902d,0x167681,0x9e4254,0x44779b][variant];
  const roof=variant%2?0x4e3943:slate;
  b.add(cube,timber,0,-.8,0,31,2,32);
  b.add(cube,color,0,7,0,24,14,23);
  b.add(gable,color,0,14,0,12,13,11.5);
  for(const side of [-1,1]){
    b.add(cube,roof,side*7,19.5,0,29,1.6,14,Math.PI/2,-side*15/14);
    b.add(cube,snow,side*7,20.5,0,29.2,.7,14.2,Math.PI/2,-side*15/14);
    b.add(cube,cream,side*11.65,7,0,.72,14,23.6);
    for(const v of [-1,1]){
      for(const h of [5,11]){
        b.add(cube,cream,side*6,h,v*11.6,4.7,4.6,.45);
        b.add(cube,light,side*6,h,v*11.9,3.7,3.6,.38);
        b.add(cube,timber,side*6,h,v*12.2,.37,3.7,.24);
        b.add(cube,timber,side*6,h,v*12.2,3.7,.37,.24);
        b.add(cube,cream,side*12,h,v*5,1,4,4);
        b.add(cube,0x393650,side*12.5,h,v*5,.4,3,3);
      }
      b.add(cube,cream,side*7,19.4,v*14.45,1,1.4,14,Math.PI/2,-side*15/14);
    }
    b.add(cube,timber,0,3.2,side*11.7,4.8,6.5,.8);
    b.add(ice,cream,0,18,side*12,2.5,3,.6);
    b.add(ice,light,0,18,side*12.45,1.7,2,.6);
    for(let j=0;j<4;j++) b.add(trunk,timber,side*6,-7,17+j*8,.8,19,.8);
  }
  b.add(cube,timber,5,22,-4,3,11,3);
  b.add(cube,cream,5,27,-4,4,1.2,4);
  for(let i=0;i<18;i++) b.add(cube,i%2?0x965237:0xae7042,0,-.14,16+i*1.6,14,1.1,1.5);
}

// Stepped timber roofs, carved ridge ends and a tall lantern tower.
function staveHall(b:Batch){
  b.add(cube,0x747688,0,-3,0,90,9,79);
  for(let i=0;i<4;i++){
    const w=35-i*7,h=2+i*27;
    b.add(cube,i%2?0x7e3830:0x933f30,0,h+10,0,w*2,22,w*1.64);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2,s=Math.sin(a),c=Math.cos(a),r=j%2?w:w*.82;
      const at=(u:number,y:number,v:number,width:number,height:number,depth:number,color:number,slope=0)=>
        b.add(cube,color,u*c+v*s,y,v*c-u*s,width,height,depth,a,slope);
      for(let n=-2;n<=2;n++){
        const u=n*w*.32;
        at(u,h+10,r,4.6,14,1.4,timber);
        at(u,h+10,r+.76,3,11,.5,light);
        at(u,h+11,r+1,3.4,.6,.4,timber);
      }
      for(const side of [-1,1]){
        at(side*w*.77,h+10,r+2,2.4,22,2.4,cream);
        at(side*w*.77,h+18,r+2,3.4,2.1,3.4,light);
      }
      at(0,h+20,r,2*r+15,3,6,timber);
      at(0,h+25,r-2,2*w+13,2.9,19,slate,-.75);
      at(0,h+26.7,r-2,2*w+14,1.1,19,snow,-.75);
      at(0,h+19,r+8,2*w+17,1.45,2,0xd79640);
      for(const side of [-1,1]) at(side*(w+6),h+22,r+9,2,8,2,0xde9842);
    }
  }
  b.add(cone,slate,0,126,0,21,42,21);
  b.add(ice,light,0,149,0,3,9,3);
  for(let i=0;i<6;i++) b.add(cube,0x959090,0,1-i*.45,41+i*2,21,2,2.2);
}

function groveTree(b:Batch,pine:boolean,variant:number){
  b.add(trunk,pine?timber:0xefe6db,0,15,0,2.6,60,2.6);
  if(pine){
    for(let i=0;i<5;i++){
      const r=18-i*2.5,h=19+i*11;
      b.add(cone,variant?0x174d53:0x213d56,0,h,0,r,29,r,i);
      b.add(cone,snow,0,h+4,0,r*.8,22,r*.8,i);
    }
    return;
  }
  const colors=[[0xb03357,0xff7354],[0xab489e,0xff9ec4],[0xe37c22,0xffc844]][variant];
  for(let i=0;i<9;i++){
    const a=i*2.4,r=6+i%3*3,h=33+3.5*i;
    b.add(cube,cream,r*Math.sin(a)/2,h-13,r*Math.cos(a)/2,1.8,2,r,a,26/r);
    b.add(leaf,colors[i%2],r*Math.sin(a),h,r*Math.cos(a),12,11,13,a);
    b.add(cube,0x5c4551,0,3+i*3,0,5,.8,4,i);
    if(i%2){
      b.add(trunk,0x7e4b89,r*Math.sin(a),h-11,r*Math.cos(a),.24,22,.24);
      b.add(ice,0xa3ffff,r*Math.sin(a),h-22,r*Math.cos(a),1.2,3,1.2);
    }
  }
}

// Pairs of old birches reach across the flight path. Their lower limbs
// stay close to the trunk so there is room to glide beneath the canopy.
function elder(b:Batch,variant:number){
  const palette=[[0xa32656,0xf34866,0xff9479],[0x943971,0xe36dab,0xffaccd],[0xda4a28,0xff8a26,0xffcf49]][variant];
  const bark=0xf6ded1;
  const limb=(a:T.Vector3,c:T.Vector3,r:number)=>{
    const v=c.clone().sub(a);
    const m=a.clone().lerp(c,.5);
    const branch=trunk.clone().scale(r,v.length()+2,r);
    branch.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    b.add(branch,bark,m.x,m.y,m.z,1,1,1);
    branch.dispose();
  };
  const base=new T.Vector3(0,-9,0),fork=new T.Vector3(3,84,7);
  limb(base,fork,12);
  for(let i=0;i<9;i++){
    const a=i*2.4;
    limb(new T.Vector3(24*Math.sin(a),-4,24*Math.cos(a)),new T.Vector3(0,27,3),6);
    b.add(cube,0x694657,2,11+i*8,i*.71,21-i*.8,1.5,11,a,.12);
    const tip=new T.Vector3(42*Math.sin(a),124+22*Math.cos(i*3),34+60*Math.cos(a));
    const bend=new T.Vector3(tip.x*.56,109,tip.z*.33);
    limb(fork,bend,6);
    limb(bend,tip,4);
    for(let j=0;j<5;j++){
      const angle=j*2.4+i;
      const x=tip.x+15*Math.sin(angle),z=tip.z+15*Math.cos(angle);
      b.add(leaf,palette[j%3],x,tip.y+j*4,z,21,16,22,angle);
      const length=Math.min(22+17*Math.cos(angle),z>55?tip.y-100:40);
      b.add(trunk,0xd38986,x,tip.y-length/2,z,.39,length,.39);
      b.add(ice,0x85fffa,x,tip.y-length,z,2,5,2);
    }
  }
}

export function frostfjord(group:T.Group,zone:District){
  return finish(frostfjordSteps(group,zone));
}

/** frostfjord(), pausing between pieces. */
export function* frostfjordSteps(group:T.Group,zone:District){
  const sites=yield* layoutSteps(zone);
  for(const kind of ['lodge','hall','birch','pine','elder'] as const){
    const items=sites.filter(p=>p.kind===kind);
    for(const variant of new Set(items.map(p=>p.variant))){
      const b=new Batch(new Set([light]));
      if(kind==='lodge') lodge(b,variant);
      else if(kind==='hall') staveHall(b);
      else if(kind==='elder') elder(b,variant);
      else groveTree(b,kind==='pine',variant);
      yield;
      const copies=items.filter(p=>p.variant===variant);
      const geometry=(yield* b.steps())!;
      const batch=new T.InstancedMesh(geometry,geometry.hasAttribute('lamp')?lit:material,copies.length);
      const obj=new T.Object3D();
      copies.forEach((p,i)=>{
        obj.position.set(p.x,p.y,p.z);
        obj.scale.setScalar(p.scale);
        obj.rotation.y=p.yaw;
        obj.updateMatrix();
        batch.setMatrixAt(i,obj.matrix);
      });
      group.add(batch);
      yield;
    }
  }
  // A curtain of northern light above the glade. Vertex opacity fades
  // both edges into the sky while the crests drift with the world clock.
  const g=new T.PlaneGeometry(2110,285,128,12);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:{value:0}},
    vertexShader:`
      uniform float time;
      varying vec2 tex;
      void main(){
        tex=uv;
        vec3 p=position;
        p.y+=55.*sin(uv.x*19.+time*.25)+32.*cos(uv.x*12.-time*.34);
        p.z+=108.*cos(uv.x*14.+time*.22);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 tex;
      uniform float time;
      void main(){
        float v=tex.y;
        float stripe=.72+.17*sin(tex.x*154.+time)+.11*cos(tex.x*491.);
        float fade=smoothstep(0.,.12,v)*(1.-smoothstep(.15,1.,v))*sin(tex.x*3.14159);
        gl_FragColor=vec4(mix(vec3(.04,.99,.74),vec3(.52,.14,.97),v),fade*stripe*.79);
        #include <colorspace_fragment>
      }`
  });
  const aurora=new T.Mesh(g,mat);
  aurora.position.set(0,378,-860+zone.phase*12);
  group.add(aurora);
  const dust=new Batch();
  for(let i=0;i<520;i++) dust.add(ice,i%3?0x9bffff:0xffe19c,hash01(i,3,zone.seed)*590-295,
    50+hash01(i,2,zone.seed)*100,-260-hash01(i,4,zone.seed)*570,.7,1.8,.7,i);
  yield;
  const lights=new T.Mesh((yield* dust.steps())!,new T.MeshBasicMaterial({vertexColors:true}));
  group.add(lights);
  return {
    update(t:number){ mat.uniforms.time.value=t;lights.position.y=6*Math.sin(t*.76); },
    dispose(){mat.dispose();lights.material.dispose();}
  };
}
