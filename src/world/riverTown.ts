import { litBuildings } from './nightLights';
import * as THREE from 'three';
import { Batch } from './batch';
import { layoutSteps } from './districtLayout';
import { finish } from './steps';
import { riverBend, riverBridges, type District } from './districts';

const cube=new THREE.BoxGeometry(),mast=new THREE.CylinderGeometry(1,1,1,12);
const crown=new THREE.IcosahedronGeometry(),spire=new THREE.ConeGeometry(1,1,12);
const mat=new THREE.MeshLambertMaterial({vertexColors:true});
const lamps=new Set([0xffde91,0xff5221,0xff3617,0xffcf76,0xffc570]);

// One quarter of a hipped roof. Each tile course dips in the middle and
// sweeps upwards at the hips. The fascia follows the exact same edge.
function pagodaSurface(radii:number[],offsets:number[]){
  const vertices:number[]=[],indices:number[]=[];
  const n=16;
  radii.forEach((r,j)=>{
    for(let i=0;i<=n;i++){
      const t=2*i/n-1;
      vertices.push(t*r,(1-r)**2+.49*r**4*t**4+offsets[j],r);
      if(i && j){
        const k=j*(n+1)+i;
        indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    }
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  return g;
}
const pagodaTiles=pagodaSurface([1,.85,.7,.55,.4,.25,.1,.001],[0,0,0,0,0,0,0,0]);
const pagodaTrim=pagodaSurface([1,1],[-.09,0]);
const pagodaSoffit=pagodaSurface([.001,.1,.25,.4,.55,.7,.85,1],Array(8).fill(-.09));

function pagoda(b:Batch,x:number,y:number,z:number){
  const lacquer=0xbd3324,wood=0x54202a,gold=0xf5b94f,slate=0x233951;
  // Broad stone plinth and stairs keep the entrance legible from above.
  b.add(cube,0x817873,x,y-3,z,32,11,32);
  b.add(cube,0xd9c6a4,x,y+2.5,z,33,1,33);
  for(let face=0;face<4;face++){
    const a=face*Math.PI/2,s=Math.sin(a),c=Math.cos(a);
    const part=(shape:THREE.BufferGeometry,color:number,u:number,h:number,v:number,w:number,rise:number,d:number)=>
      b.add(shape,color,x+u*c+v*s,y+h,z+v*c-u*s,w,rise,d,a);
    for(let k=0;k<6;k++) part(cube,k%2?0xcab899:0xb1a189,0,1.25-k*.25,17+k,9,3.5-k*.5,1.1);
    for(let i=0;i<5;i++){
      const floor=3+i*10,wall=10.5-i*1.48,deck=wall+3,span=wall+8;
      if(!face){
        b.add(cube,wood,x,y+floor+4,z,wall*2,8,wall*2);
        b.add(cube,lacquer,x,y+floor,z,deck*2,.8,deck*2);
        b.add(cube,wood,x,y+floor+6.4,z,2*deck,.9,2*deck);
      }
      // Recessed paper screens, vermilion columns and stepped roof brackets.
      for(let j=-1;j<=1;j++){
        const u=j*wall*.64;
        part(cube,!i&&!j?0x301b22:0xffde91,u,3.4+floor,wall,wall*.51,5.6,.33);
        part(cube,wood,u,floor+3.4,wall+.22,.22,5.6,.21);
        part(cube,wood,u,floor+4.6,wall+.23,wall*.54,.24,.22);
      }
      for(let j=-2;j<2;j++){
        const u=j*deck/2;
        part(cube,lacquer,u,floor+3.5,deck-.4,1,7,1);
        part(cube,gold,u,floor+5.35,deck-.4,1.25,.38,1.25);
        part(cube,lacquer,u,floor+6,deck,2.35,.8,2.3);
      }
      if(i){
        for(let j=-4;j<4;j++) part(cube,lacquer,j*deck/4,floor+1.2,deck,.34,2,.34);
        part(cube,lacquer,0,floor+2.2,deck,deck*2,.48,.54);
      }
      const eave=floor+7,rise=i===4?9:6.5;
      part(pagodaTiles,slate,0,eave,0,span,rise,span);
      part(pagodaTrim,gold,0,eave,0,span,rise,span);
      part(pagodaSoffit,wood,0,eave,0,span,rise,span);
      const corner=eave+.49*rise;
      part(cube,wood,span,corner-1.5,span,.21,3,.21);
      part(crown,0xff5221,span,corner-3.7,span,.98,1.35,.98);
      part(mast,gold,span,corner-5,span,.32,1,.32);
    }
  }
  b.add(spire,gold,x,y+63,z,1.6,13,1.6);
  for(let i=0;i<6;i++){
    const r=2.75-i*.35;
    b.add(mast,gold,x,y+59+i*1.26,z,r,.46,r);
  }
  b.add(crown,gold,x,y+68,z,.84,1.62,.84);
}

const wood=0x66312b,red=0xb62822,cream=0xfff1d1,gold=0xffba45;
const slate=0x273549,rock=new THREE.DodecahedronGeometry();

function lantern(b:Batch,x:number,y:number,z:number){
  b.add(mast,wood,x,y+1.4,z,.1,2.8,.1);
  b.add(crown,0xff3617,x,y,z,1.38,1.75,1.38);
  b.add(mast,gold,x,y-1.7,z,.26,1.6,.26);
}

// A broad main hall with two smaller wings around a paved court.
function courtyard(b:Batch,grand:boolean){
  function hall(x:number,z:number,w:number,d:number,h:number,angle:number){
    const sin=Math.sin(angle),cos=Math.cos(angle);
    function piece(color:number,u:number,y:number,v:number,width:number,height:number,depth:number){
      b.add(cube,color,x+u*cos+v*sin,y,z+v*cos-u*sin,width,height,depth,angle);
    }
    piece(cream,0,h/2,0,w,h,d);
    piece(wood,0,1,0,w+1,2,d+1);
    for(const side of [-1,1]){
      piece(wood,side*w/2,h*.54,0,.42,h*.52,d*.53);
      piece(0xffcf76,side*(w/2+.25),h*.54,0,.16,h*.41,d*.43);
      for(let j=-1;j<=1;j++) piece(wood,side*(w/2+.4),h*.54,j*d*.14,.24,h*.49,.45);
    }
    for(let i=-2;i<=2;i++){
      const u=i*w*.18;
      piece(wood,u,h*.5,d/2,w*.15,h*.78,.6);
      piece(i?0xffc570:red,u,h*.5,d/2+.4,w*.126,h*.66,.3);
      piece(wood,u,h*.5,d/2+.62,.44,h*.71,.24);
      piece(wood,u,h*.65,d/2+.62,w*.14,.48,.24);
    }
    for(let i=-3;i<=3;i++){
      piece(red,i*w/6,h*.5,d/2+2,.94,h,.94);
      piece(gold,i*w/6,h-1.5,d/2+2,1.14,.56,1.14);
    }
    piece(wood,0,h-.5,d/2+2,w+4,1.3,2.5);
    for(const side of [-1,1]){
      const u=side*w*.39,v=d/2+3;
      lantern(b,x+u*cos+v*sin,h-2.8,z+v*cos-u*sin);
    }
    for(let j=0;j<4;j++){
      const a=angle+j*Math.PI/2;
      const span=(j%2?d:w)/2+5,depth=(j%2?w:d)/2+5;
      b.add(pagodaTiles,grand?0x175456:slate,x,h,z,span,9,depth,a);
      b.add(pagodaTrim,grand?gold:wood,x,h,z,span,9,depth,a);
      b.add(pagodaSoffit,wood,x,h,z,span,9,depth,a);
    }
  }
  b.add(cube,0xc4ae90,0,-.6,0,70,2.6,70);
  hall(0,-19,54,20,grand?21:15,0);
  for(const side of [-1,1]){
    hall(side*26,14,28,12,10,-side*Math.PI/2);
    b.add(cube,cream,side*21,3,34,28,6,1.6);
    b.add(cube,slate,side*21,6,34,28,1.2,3);
    b.add(cube,red,side*7,5,34,1.3,10,1.3);
    lantern(b,side*5,7,35);
  }
  b.add(cube,slate,0,10,34,21,2,7);
  b.add(cube,red,0,8.8,34,19,1,3);
  b.add(mast,0x877568,0,1,7,8,2,8);
  b.add(mast,0x509f98,0,2,7,7,.2,7);
}

function gardenTree(b:Batch,variant:number){
  const palette=[[0xf17e98,0xffb4bb],[0x2c704a,0x84ac47],[0xf7b8b6,0xffe2d3]][variant];
  b.add(mast,wood,0,8,0,2.3,25,2.3);
  for(let j=0;j<9;j++){
    const a=j*2.4,h=16+1.55*j,r=12-j;
    const x=r*Math.sin(a),z=r*Math.cos(a);
    b.add(cube,wood,x/2,h-5,z/2,1.5,2,r,a,10/r);
    b.add(rock,palette[j%2],x,h,z,10,6,9,a);
    if(variant===1) for(let k=-1;k<=1;k++)
      b.add(crown,0x61973c,x+4*k,h-6,z+3,2,9+2*k,2);
  }
}

// Humped footbridge with daylight between the piers, stone coping and red rails.
function moonBridge(b:Batch){
  const h=(x:number)=>6+16*Math.cos(x*Math.PI/176);
  for(let i=-22;i<22;i++){
    const x=i*4+2,y=h(x),slope=(h(x+2)-h(x-2))/4;
    b.add(cube,0xb7a28b,x,y-1.5,0,14,3,4.1,Math.PI/2,slope);
    for(const side of [-1,1]){
      b.add(cube,cream,x,y-.5,side*7,1.3,1.4,4.1,Math.PI/2,slope);
      b.add(cube,red,x,y+3,side*6.4,.9,.85,4.1,Math.PI/2,slope);
      b.add(cube,red,x,y+1.5,side*6.4,.65,3.5,.65);
      if(i%6===0){
        b.add(mast,wood,x,y+4,side*6.4,.36,8,.36);
        lantern(b,x,y+7,side*6.4);
      }
    }
    if(i%10===0) b.add(cube,0x887865,x,y/2-6,0,5,y+10,13);
  }
}

const landings=[-485,-178,173,485];

// Fit the quay to the same curved banks as the terrain and the houses.
function waterfront(b:Batch,zone:District){
  const bend=(z:number)=>riverBend(zone,z);
  for(const side of [-1,1]){
    for(let z=-600;z<600;z+=10){
      const dx=bend(z+10)-bend(z),a=Math.atan2(dx,10);
      const x=(bend(z)+bend(z+10))/2;
      b.add(cube,0x918678,x+side*76,1,z+5,9,10.6,Math.hypot(dx,10)+.4,a);
      b.add(cube,0xd4bf9e,x+side*83,6.2,z+5,24,.65,Math.hypot(dx,10)+.45,a);
      if(z%60===0 && riverBridges(zone).every(p=>Math.abs(p.z-z)>30)){
        const pole=x+side*73;
        b.add(mast,red,pole,11,z,.45,10,.45);
        b.add(cube,wood,pole,16,z,7,.52,.52);
        for(const offset of [-2.6,2.6]) lantern(b,pole+offset,13.4,z);
      }
    }
    for(const {z,x} of riverBridges(zone)){
      b.add(cube,0xd4bf9e,x+side*145,6.1,z,118,.45,13);
    }
    for(const z of landings){
      if(side*z<0) continue;
      const x=bend(z);
      // Stepped landing with a timber pier and a moored canopied skiff.
      for(let i=0;i<8;i++) b.add(cube,0xbaac96,x+side*(72-i*2),3-i*.33,z,2.1,6.7-i*.66,14);
      b.add(cube,wood,x+side*48,1.65,z,19,1.1,12);
      for(const u of [41,53]) for(const v of [-5,5])
        b.add(mast,wood,x+side*u,1.3,z+v,.65,5,.65);
    }
  }
}

function skiff(b:Batch){
  b.add(cube,wood,0,.7,0,9,2.6,24);
  for(const sign of [-1,1]){
    b.add(cube,wood,0,1.6,sign*14,8,2,5,0,sign*.39);
    b.add(cube,red,sign*4,2.2,0,.6,1,26);
    for(const v of [-6,6]) b.add(mast,wood,sign*3.7,4,v,.28,5,.28);
    b.add(cube,0xd79440,sign*2.5,6.6,0,16,.6,5,Math.PI/2,-sign*.32);
  }
  lantern(b,0,4.35,7);
}

export function riverTown(group:THREE.Group,zone:District){
  return finish(riverTownSteps(group,zone));
}

/** riverTown(), pausing between pieces. */
export function* riverTownSteps(group:THREE.Group,zone:District){
  function* model(draw:(b:Batch)=>void){
    const b=new Batch(lamps);
    draw(b);
    yield;
    return (yield* b.steps())!;
  }
  group.add(new THREE.Mesh(yield* model(b=>waterfront(b,zone)),litBuildings));
  const hull=yield* model(skiff);
  const gap=riverBridges(zone)[2].z;
  const boats=landings.map(dock=>{
    const mesh=new THREE.Mesh(hull,litBuildings);
    group.add(mesh);
    return {mesh,dock,span:Math.min(84,Math.abs(Math.abs(dock)-gap)-38)};
  });
  const bridge=yield* model(moonBridge);
  for(const {x,z} of riverBridges(zone)){
    const mesh=new THREE.Mesh(bridge,litBuildings);
    mesh.position.set(x,0,z);
    group.add(mesh);
  }
  // Share the dense roof and foliage geometry across all lots of each type.
  const lots=yield* layoutSteps(zone);
  const matrix=new THREE.Object3D();
  for(const kind of ['courtyard','pagoda','blossom'] as const){
    const items=lots.filter(p=>p.kind===kind);
    for(const variant of new Set(items.map(p=>p.variant))){
      const copies=items.filter(p=>p.variant===variant);
      const geometry=yield* model(b=>{
        if(kind==='pagoda') pagoda(b,0,0,0);
        else if(kind==='courtyard') courtyard(b,variant===1);
        else gardenTree(b,variant);
      });
      const batch=new THREE.InstancedMesh(geometry,geometry.hasAttribute('lamp')?litBuildings:mat,copies.length);
      copies.forEach((item,i)=>{
        matrix.position.set(item.x,item.y,item.z);
        matrix.rotation.y=item.yaw;
        matrix.scale.setScalar(item.scale);
        matrix.updateMatrix();
        batch.setMatrixAt(i,matrix.matrix);
      });
      group.add(batch);
      yield;
    }
  }
  // Each skiff loops between two bridges, slowing as it comes alongside its pier.
  return (t:number)=>boats.forEach(({mesh:boat,dock,span},i)=>{
    const side=Math.sign(dock);
    const phase=t*(.054+.006*i)+zone.phase+i*1.7;
    const a=phase-.65*Math.sin(phase);
    const z=dock+span*Math.sin(a);
    const dx=(riverBend(zone,z+1)-riverBend(zone,z-1))*.5;
    const dz=span*Math.cos(a);
    boat.position.set(riverBend(zone,z)+side*27*Math.cos(a),.16*Math.sin(t*1.7+i),z);
    boat.rotation.set(.014*Math.cos(t+i),Math.atan2(dx*dz-side*27*Math.sin(a),dz),.031*Math.sin(t*1.2+i),'YXZ');
  });
}
