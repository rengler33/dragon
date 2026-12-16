import { luminousBark, moonFlowers } from './moonveil';
import { parkModels } from './parkScenery';
import { countryModels, countryEffectsSteps } from './countryScenery';
import { wildModels,wildEffectsSteps } from './wildScenery';
import { forestLight } from './fireflyWood';
import { seaSurface } from './seaSurface';
import * as T from 'three';
import { Batch } from './batch';
import { layoutSteps } from './districtLayout';
import { finish } from './steps';
import { springLevel, type District } from './districts';
import { hash01 } from './noise';
import { groundAt } from './terrain';

import { branch,leaf,quad,radial,rock,tau,type Point } from './reserveShapes';
import { landscapeModels, reserveEffects } from './landscapes';

const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});

// Keep vertical furrows continuous from one ring to the next. Horizontal
// breaks in sandstone pick up a different mineral tint at each ledge.
function fluted(b:Batch,seed:number,rings:number[][],tree:boolean){
  const n=tree?24:32;
  const color=new T.Color();
  let prev:Point[]=[];
  rings.forEach(([h,r],j)=>{
    const ring:Point[]=[];
    for(let k=0;k<n;k++){
      const a=k*tau/n;
      const w=r*(.84+.26*hash01(k,1,seed)+.08*Math.sin(3*a+seed)+.035*Math.sin(k+j));
      const y=h+(tree?0:5*Math.cos(2*a+seed)+2*Math.sin(a*4+j*.4));
      ring.push([w*Math.sin(a)+(tree?2:9)*Math.sin(h*.012),y,w*Math.cos(a)]);
    }
    if(j)for(let k=0;k<n;k++){
      const next=(k+1)%n;
      const tint=tree?0xa54f32:[0x9c8972,0xb7a28a,0x817363,0xc1ad91,0x756c5e][j%5];
      color.setHex(tint).multiplyScalar(.48+.68*hash01(k,3,seed));
      quad(b,color,prev[k],prev[next],ring[next],ring[k]);
    }
    prev=ring;
  });
}

function redwood(b:Batch,seed:number){
  fluted(b,seed,[[-16,21],[4,17],[21,11],[84,9],[145,7],[224,4],[264,.2]],true);
  for(let i=0;i<9;i++){
    const a=i*2.4+seed;
    branch(b,0x77391e,radial(a,7,24),radial(a,25,-4),5);
    b.add(rock,0x507126,...radial(a,17,3),5,3,9,a);
  }
  // Broken lower limbs and vertical seams in the reddish bark.
  for(let j=0;j<12;j++){
    const a=2.4*j+seed,h=31+hash01(j,41,seed)*69;
    if(hash01(j,94,seed)>.38)continue;
    branch(b,0x68301e,radial(a,6,h),radial(a,11+hash01(j,42,seed)*7,h+6),1.5);
    branch(b,j%2?0x77301d:0xb56138,radial(a,11,13),radial(a,9,h+6),.86);
  }
  // Clear boles below staggered, feathery fans of evergreen foliage.
  for(let j=0;j<39;j++){
    const a=j*2.4+seed,y=104+4*j+hash01(j,8,seed)*9;
    const r=(12+hash01(j,5,seed)*28)*(1-(j/42)**3);
    branch(b,0x563b28,[0,y-4,0],radial(a,r,y+3),1.8);
    for(const side of [-1,1]){
      const tint=[0x134337,0x1d5939,0x28673e,0x437d42,0x589047][Math.floor(j/10)+(side>0?1:0)];
      b.add(leaf,tint,...radial(a+side*.23,r*.73,y+4),r*.45+4,8,r*.69+4,a+side*.3,.23);
    }
  }
  b.add(rock,0x417d46,0,252,0,10,17,10);
}

function umbrella(b:Batch,seed:number){
  branch(b,0x967057,[0,-10,0],[0,25,0],6);
  for(let i=0;i<8;i++){
    const a=2.4*i+seed;
    const fork=radial(a,10,31+3*(i%3));
    branch(b,0xb19072,[0,16,0],fork,3.3);
    for(const s of [-1,1]){
      const angle=a+s*.25,r=13+hash01(i,s,seed)*18;
      const elbow=radial(angle,r,39+hash01(i,s+5,seed)*6);
      branch(b,0xb99a7b,fork,elbow,2);
      for(const t of [-1,1]){
        const top=radial(angle+t*.24,r+5,59-r*.27+hash01(i,s+t,seed)*4);
        branch(b,0xc8ac89,elbow,top,1.25);
        b.add(rock,t>0?0x50672b:0x364d28,...top,11,4.7,10,angle);
        b.add(rock,t>0?0x899b3c:0x647f37,top[0],top[1]+3,top[2],9,4,9,angle);
      }
    }
  }
  b.add(rock,0x759136,0,60,0,18,6,18);
}

function pillar(b:Batch,seed:number){
  const rings=[[-62,72],[32,59],[92,46]];
  for(let j=0;j<9;j++){
    const w=47-j*1.7+hash01(j,2,seed)*6;
    rings.push([98+24*j,w],[102+24*j,w-5]);
  }
  rings.push([303,27],[305,0]);
  fluted(b,seed,rings,false);
  for(let j=0;j<34;j++){
    const a=j*2.4,h=j<14?303:102+24*(j%8);
    const r=j<14?hash01(j,8,seed)*28:46-(h-100)*.07;
    const x=r*Math.sin(a)-4,z=r*Math.cos(a);
    b.add(rock,0x355931,x,h,z,14,6,11,a);
    if(j%3 && j>=14)continue;
    const dx=Math.sin(a)*9,dz=Math.cos(a)*9;
    branch(b,0x473328,[x,h-5,z],[x+dx,h+22,z+dz],1.65);
    for(let i=0;i<3;i++)b.add(rock,[0x154937,0x246143,0x50823a][i],
      x+dx+i*2,h+13+6*i,z+dz,15-3*i,4,12-2*i,a);
  }
}

function columns(b:Batch,seed:number){
  const dark=new T.Color(),cap=new T.Color();
  for(let i=0;i<7;i++){
    const [x,,z]=radial(i*Math.PI/3,i?19:0,0);
    const h=i?77+hash01(i,3,seed)*23:100;
    const point=(k:number,y:number,r:number):Point=>[x+r*Math.sin((k+.5)*tau/6),y,z+r*Math.cos((k+.5)*tau/6)];
    const value=.64+.5*hash01(i,2,seed);
    dark.setHex(0x475267).multiplyScalar(value);
    cap.setHex(i%3?0x88939d:0x778778).multiplyScalar(value);
    for(let k=0;k<6;k++){
      const a=point(k,h-2,11),d=point(k+1,h-2,11),e=point(k+1,h,9.8),f=point(k,h,9.8);
      quad(b,dark,point(k,-60,11),point(k+1,-60,11),d,a);
      quad(b,cap,a,d,e,f);
      quad(b,cap,f,e,[x,h,z],[x,h,z]);
    }
  }
}

// Windfalls carry moss and a younger generation of conifers. Sample both
// ends of each log so it rests on the bank even where the creek bends.
function* windfalls(zone:District){
  const b=new Batch();
  const rand=(i:number,k:number)=>hash01(i,k,zone.seed+816);
  for(let i=0;i<100;i++){
    if(!(i&3))yield;
    const x=(i%2?1:-1)*(57+rand(i,1)**2*593),z=rand(i,2)*1400-700;
    const dx=(rand(i,3)-.5)*45,dz=25+rand(i,4)*26;
    const y=groundAt(zone.x+x,zone.z+z);
    const a=groundAt(zone.x+x-dx,zone.z+z-dz);
    const d=groundAt(zone.x+x+dx,zone.z+z+dz);
    if(Math.min(y,a,d)<3 || Math.abs(a-d)>12 || Math.abs((a+d)/2-y)>4)continue;
    const at=(t:number,h:number):Point=>[x+t*dx,(a+d)/2+t*(d-a)/2+h,z+t*dz];
    branch(b,0x5a3324,at(-1,4),at(1,4),6.4);
    for(const s of [-1,1]){
      branch(b,0xd89c62,at(s,4),at(s*1.018,4),s<0?5:3);
      branch(b,0x924d2d,at(s*1.018,4),at(s*1.023,4),s<0?3:2);
    }
    for(let k=0;k<9;k++){
      const t=k*.2-.86;
      b.add(rock,k%2?0x60812f:0x486325,...at(t,8-t),4,2,7,Math.atan2(dx,dz));
      if(k%4===1){
        const h=7+rand(i,k+11)*16;
        branch(b,0x674433,at(t,8),at(t,8+h),.58);
        for(let j=0;j<4;j++)b.add(leaf,j%2?0x37723d:0x235331,...at(t,9+h*(.38+j*.2)),6-j,5,6-j,j);
      }
    }
  }
  return yield* b.steps();
}

function ferns(b:Batch){
  for(let i=0;i<12;i++){
    const a=2.4*i;
    for(let k=1;k<7;k++){
      const r=k*1.62,y=1+5*Math.sin(k*.39);
      b.add(leaf,k>4?0x82ad43:0x4f8b36,...radial(a,r,y),2.2-.23*k,.45,2,a,Math.cos(k*.39));
    }
  }
}

// Solve for the two edges of a basin along a north-south transect.
function contour(x:number,q:number,p:number){
  let lo=-900,hi=850;
  for(let j=0;j<15;j++){
    const z=(lo+hi)/2;
    if(springLevel(x,z,p)>q)lo=z;
    else hi=z;
  }
  return (lo+hi)/2;
}

function* baths(group:T.Group,zone:District,water:T.ShaderMaterial){
  const b=new Batch(),color=new T.Color();
  for(let j=1;j<=11;j++){
    const surface=new Batch();
    const extent=510*Math.sqrt(1-((j-5.5)/6.5)**2);
    let x=-extent;
    while(x<extent-54){
      yield;
      const width=Math.min(extent-x,94+hash01(j,Math.floor(x),zone.seed)*192);
      const y=12+j*16;
      let prev:Point[]=[],pool:Point[]=[];
      const n=Math.ceil(width/5);
      for(let k=0;k<=n;k++){
        const u=k/n,px=x+width*u;
        const spread=(.325+.04*Math.cos(px/19+j))*Math.pow(Math.sin(u*Math.PI),.38);
        const z1=contour(px,j+.39+spread,zone.phase),z2=contour(px,j+.39-spread,zone.phase);
        const mid=(z1+z2)/2;
        // Encode optical depth as negative Y for the shared water shader.
        const strip:Point[]=[[px,0,z1+1],[px,-51*spread,mid],[px,0,z2-1]];
        if(k)for(let m=0;m<2;m++)quad(surface,color,pool[m],strip[m],strip[m+1],pool[m+1]);
        pool=strip;
        const row:Point[]=[
          [px,y-2,z1-5],[px,y+2.6,z1],[px,y+1.5,z1+2],
          [px,y+1.5,mid],[px,y+1.5,z2-2],[px,y+2.8,z2],[px,y-3,z2+6]];
        const colors=[0xfff6db,0xfffef6,0x62d6d8,0x4dc7d7,0xffffff,0xfff4dc];
        if(k)for(let m=0;m<6;m++){
          color.setHex(colors[m]);
          if(m===2||m===3)color.lerp(new T.Color(0x138abd),spread*(1.1+.6*Math.sin(j)));
          quad(b,color,prev[m],row[m],row[m+1],prev[m+1]);
        }
        prev=row;
      }
      x+=width+3;
    }
    const sheet=new T.Mesh((yield* surface.steps())!,water);
    sheet.position.y=12+j*16+2;
    group.add(sheet);
  }
  return (yield* b.steps())!;
}

export function natureReserve(group:T.Group,zone:District){
  return finish(natureReserveSteps(group,zone));
}

/** natureReserve(), pausing between pieces. */
export function* natureReserveSteps(group:T.Group,zone:District){
  const items=yield* layoutSteps(zone);
  const luminous=zone.kind==='moonwood'?luminousBark():undefined;
  const flowers=luminous?moonFlowers(group,zone.seed):undefined;
  const rand=(i:number,k:number)=>hash01(i,k,zone.seed);
  const pose=new T.Object3D();
  function instances(geometry:T.BufferGeometry,points:typeof items){
    // Cull distant sections independently while sharing each geometry.
    const bins=new Map<number,typeof points>();
    for(const point of points){
      const key=Math.floor(point.x/575)*10+Math.floor(point.z/575);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key)!.push(point);
    }
    for(const section of bins.values())scatter(geometry,section);
  }
  function scatter(geometry:T.BufferGeometry,points:typeof items){
    const mesh=new T.InstancedMesh(geometry,luminous??mat,points.length);
    points.forEach(({x,y,z,yaw,scale,height},i)=>{
      pose.position.set(x,y,z);
      pose.rotation.y=yaw;
      pose.scale.set(scale,zone.kind==='basalt'?height/100:scale,scale);
      pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);
    });
    group.add(mesh);
  }
  yield;
  const wild=yield* wildEffectsSteps(group,zone,mat);
  yield;
  const effects=(yield* countryEffectsSteps(group,zone,mat)) ?? reserveEffects(group,zone,mat);
  yield;
  const light=zone.kind==='redwoods'?forestLight(zone):undefined;
  if(light){
    group.add(light);
    yield;
    const logs=yield* windfalls(zone);
    if(logs)group.add(new T.Mesh(logs,mat));
  }
  const water=zone.kind==='springs'?seaSurface():undefined;
  if(water){
    water.side=T.DoubleSide;
    water.uniforms.tint.value.setHex(0x12a7db);
    group.add(new T.Mesh(yield* baths(group,zone,water),mat));
  }else{
    const draw={redwoods:redwood,pillars:pillar,basalt:columns,socotra:umbrella,...landscapeModels,...wildModels,...countryModels,...parkModels};
    if(!(zone.kind in draw))throw new Error('Missing reserve model');
    const model=draw[zone.kind as keyof typeof draw];
    for(const i of new Set(items.map(p=>p.variant))){
      const b=new Batch();
      model(b,zone.seed+i,i);
      yield;
      instances((yield* b.steps())!,items.filter(p=>p.variant===i));
      yield;
    }
  }
  if(zone.kind==='redwoods'||zone.kind==='socotra'){
    const b=new Batch(),plants:typeof items=[];
    if(zone.kind==='redwoods')ferns(b);
    else{
      b.add(rock,0xc3a084,0,3,0,4,11,4);
      for(let k=0;k<7;k++){
        const top=radial(2.4*k,6,13+k%3);
        branch(b,0xc69e7f,[0,6,0],top,1.4);
        b.add(rock,0xd55074,...top,3,2,3);
      }
    }
    for(let i=0;i<(zone.kind==='redwoods'?1500:170);i++){
      if(!(i&31))yield;
      const x=rand(i,74)*1600-800,z=rand(i,75)*1600-800;
      if(x*x+z*z>820**2)continue;
      const y=groundAt(zone.x+x,zone.z+z);
      if(y>2)plants.push({kind:'tree',x,z,y,scale:.48+rand(i,76)*.88,yaw:i,height:0,radius:0,variant:0});
    }
    instances((yield* b.steps())!,plants);
  }
  return {group,update(t:number){
    flowers?.update(t);
    wild.update(t);
    effects?.(t);
    if(water)water.uniforms.clock.value=t;
  },dispose(){
    flowers?.dispose();
    luminous?.dispose();
    wild.dispose();
    light?.material.dispose();
    water?.dispose();
    const buffers=new Set<T.BufferGeometry>();
    for(const node of group.children){
      if(node instanceof T.InstancedMesh)node.dispose();
      if(node instanceof T.Mesh || node instanceof T.Points)buffers.add(node.geometry);
    }
    for(const geometry of buffers)geometry.dispose();
  }};
}
