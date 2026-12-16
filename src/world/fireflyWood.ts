import * as T from 'three';
import { Batch } from './batch';
import { layoutSteps } from './districtLayout';
import { finish } from './steps';
import type { District } from './districts';
import { hash01 } from './noise';
import { groundAt } from './terrain';

const foliage=new T.DodecahedronGeometry();
const leaf=new T.OctahedronGeometry();
const wood=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
type Knot=[number,number,number,number];

// Sweep a fluted taper along the centre of each limb. The same ridges run
// from the spreading roots to the fork, catching narrow strips of light.
function limb(b:Batch,path:Knot[],sides:number,seed:number){
  const points=path.map(([x,y,z])=>new T.Vector3(x,y,z));
  const axis=new T.Vector3(1,0,0),tint=new T.Color();
  let prev:T.Vector3[]=[];
  points.forEach((p,i)=>{
    const normal=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
    axis.addScaledVector(normal,-axis.dot(normal)).normalize();
    const second=new T.Vector3().crossVectors(normal,axis);
    const ring:T.Vector3[]=[];
    for(let k=0;k<sides;k++){
      const a=k*2*Math.PI/sides+i*.055;
      const radius=path[i][3]*(.86+.26*hash01(k,2,seed));
      ring.push(p.clone().addScaledVector(axis,radius*Math.cos(a)).addScaledVector(second,radius*Math.sin(a)));
    }
    if(i)for(let k=0;k<sides;k++){
      const j=(k+1)%sides;
      tint.setHex([0x52402d,0x604e35,0x473828,0x68563d][Math.floor(hash01(k,3,seed)*4)]);
      for(const v of [prev[k],prev[j],ring[j],prev[k],ring[j],ring[k]]){
        b.positions.push(v.x,v.y,v.z);
        b.colors.push(tint.r,tint.g,tint.b);
      }
    }
    prev=ring;
  });
}

function oak(seed:number){
  const b=new Batch(),rand=(i:number,k:number)=>hash01(i,k,seed+879);
  const bend=18*rand(0,0)-9;
  limb(b,[[0,-16,0,39],[0,5,0,32],[3,34,2,22],[bend,79,1,19],[0,128,-5,16],
    [-bend,154,0,14],[2,189,6,8],[10,212,0,2]],18,seed);
  for(let i=0;i<9;i++){
    const a=i*2.4,s=Math.sin(a),c=Math.cos(a);
    const at=(r:number,y:number,w:number):Knot=>[r*s,y,r*c,w];
    limb(b,[at(13,46,6),at(20,18,12),at(36,6,9),at(55,-8,3)],7,i);
    b.add(foliage,0x446627,s*29,9,c*29,8,6,13,a);
    if(i>=6)continue;
    const h=135+rand(i,1)*38,r=66+rand(i,2)*28;
    limb(b,[at(0,h-26,12),at(20,h-7,10),at(r*.61,h+3,8),at(r,h+35,3)],9,i+seed);
    limb(b,[at(r*.57,h+3,6),[r*s+25*c,h+18,r*c-25*s,3],[r*s+34*c,h+29,r*c-34*s,1]],6,i);
    for(let j=0;j<7;j++){
      const x=r*s+rand(i,j+12)*66-33,z=r*c+rand(i,j+22)*66-33;
      const size=17+rand(i,j+32)*24;
      b.add(foliage,[0x123f2d,0x206037,0x387e34,0x58943d][j%4],x,h+21+j*5,z,size,size*.66,size*1.14,a+j);
    }
    if(i%2===0){
      const length=18+rand(i,66)*22;
      limb(b,[at(r*.65,h+10,1.3),at(r*.67,h-12,1),at(r*.62,h-length,.36)],4,i);
      for(let j=0;j<9;j++)b.add(leaf,0x5e922f,r*.64*s+3*Math.sin(j),h-length*j/9,r*.64*c,2,4,2,j);
    }
  }
  b.add(foliage,0x4c862e,0,208,0,73,36,75,seed);
  return b.build()!;
}

function undergrowth(){
  const b=new Batch();
  for(let i=0;i<14;i++){
    const a=i*2.4,r=6+i%5;
    b.add(leaf,i%2?0x56972f:0x8cbb39,r*Math.sin(a),4,r*Math.cos(a),1.9,1.3,r,a,.55);
    if(i%4===0)b.add(leaf,i%3?0xffdb69:0xe4a3ed,6*Math.sin(a),8,6*Math.cos(a),1,1,1,i);
  }
  return b.build()!;
}

export function fireflyWood(group:T.Group,zone:District){
  return finish(fireflyWoodSteps(group,zone));
}

/** fireflyWood(), pausing between pieces. */
export function* fireflyWoodSteps(group:T.Group,zone:District){
  const trees=yield* layoutSteps(zone);
  const meshes:T.InstancedMesh[]=[];
  const obj=new T.Object3D();
  function scatter(g:T.BufferGeometry,sites:{x:number;y:number;z:number;scale:number;yaw:number}[]){
    // Cull sections behind the rider independently, sharing the geometry.
    const bins=new Map<number,typeof sites>();
    for(const site of sites){
      const key=Math.floor(site.x/510)*10+Math.floor(site.z/510);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key)!.push(site);
    }
    for(const section of bins.values()){
      const mesh=new T.InstancedMesh(g,wood,section.length);
      section.forEach((p,i)=>{
        obj.position.set(p.x,p.y,p.z);
        obj.rotation.y=p.yaw;
        obj.scale.setScalar(p.scale);
        obj.updateMatrix();
        mesh.setMatrixAt(i,obj.matrix);
      });
      mesh.computeBoundingSphere();
      meshes.push(mesh);
      group.add(mesh);
    }
  }
  for(let v=0;v<5;v++){
    const tree=oak(v);
    yield;
    scatter(tree,trees.filter(p=>p.variant===v));
    yield;
  }
  const rand=(i:number,k:number)=>hash01(i,k,zone.seed+493);
  const plants=[];
  for(let i=0;i<1400;i++){
    if(!(i&31))yield;
    const z=rand(i,2)*1700-850;
    const x=i%3?rand(i,1)*1500-750:((i%2?1:-1)*(30+rand(i,1)*53)-21*Math.sin(z/93));
    if(Math.hypot(x,z)>902)continue;
    plants.push({x,y:groundAt(zone.x+x,zone.z+z)-1,z,yaw:i,scale:.45+.97*rand(i,3)});
  }
  const brush=undergrowth();
  yield;
  scatter(brush,plants);
  yield;

  const sunlight=forestLight(zone);
  group.add(sunlight);
  yield;

  const points=new T.BufferGeometry(),positions=[];
  for(let i=0;i<2450;i++){
    positions.push((rand(i,7)-.5)*(i%3?1480:235),26+rand(i,8)*85,rand(i,9)*1750-875);
  }
  points.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const dust=new T.Points(points,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0}},
    vertexShader:`
      uniform float time;
      varying float light;
      void main(){
        float seed=position.x*3.+position.z;
        vec3 p=position+vec3(5.*sin(time*.5+seed),3.*cos(time+seed),4.*sin(time*.38+seed));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        light=(.56+.44*sin(time*1.8+seed))*(1.-smoothstep(90.,355.,-mv.z));
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(1120./max(1.,-mv.z),2.,34.);
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.88,.27,light*(exp(-14.*r*r)*.48+exp(-140.*r*r)));
      }`
  }));
  dust.position.z=zone.phase*3;
  group.add(dust);
  return {group,update(t:number){dust.material.uniforms.time.value=t;},dispose(){
    for(const geometry of new Set(meshes.map(m=>m.geometry)))geometry.dispose();
    for(const mesh of meshes)mesh.dispose();
    sunlight.geometry.dispose();sunlight.material.dispose();
    dust.material.dispose();points.dispose();
  }};
}

export function forestLight(zone:District){
  const rand=(i:number,k:number)=>hash01(i,k,zone.seed+493);
  // Each shaft faces the viewer around the direction of the sunlight.
  // Fade it at both ends and near the camera to avoid a hard edge on entry.
  const beams=new T.PlaneGeometry(1,1);
  const sunlight=new T.InstancedMesh(beams,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 tex;
      varying float strength;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        vec3 axis=vec3(78.,166.,43.);
        vec3 eye=cameraPosition-modelMatrix[3].xyz-center;
        vec3 across=normalize(cross(axis,eye));
        vec3 p=center+axis*position.y+across*position.x*instanceMatrix[0].x*(1.2-uv.y*.69);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        tex=uv;
        strength=smoothstep(8.,65.,-mv.z)*(1.-smoothstep(175.,495.,-mv.z));
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying float strength;
      void main(){
        float edge=sin(3.14159*tex.x);
        float fade=smoothstep(0.,.47,tex.y)*(1.-smoothstep(.74,1.,tex.y));
        gl_FragColor=vec4(1.,.87,.48,.19*edge*edge*fade*strength);
      }`
  }),84);
  for(let i=0;i<84;i++){
    const k=Math.floor(i/3);
    const x=k<8?rand(k,11)*84-63:rand(k,11)*1300-650;
    const z=k<8?710-k*190:rand(k,12)*1400-700;
    sunlight.setMatrixAt(i,new T.Matrix4().makeScale(i%3===0?76:19,1,1)
      .setPosition(x+rand(i,13)*53,93,z+rand(i,14)*27));
  }
  sunlight.frustumCulled=false;
  return sunlight;
}
