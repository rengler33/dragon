import { BUILD_LEAD, VIEW_DISTANCE } from './visibility';
import { Budget, Job, type Steps } from './steps';
import { warm } from './reveal';
import { glassContact, registerArch } from './glassContact';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gardenCenter, gardenDistance } from './regions';
import { WORLD_SEED } from './seed';
import { hash2, hash01 } from './noise';

const tau=Math.PI*2;
const V=T.Vector3;
const palettes=[
  [0xf40865,0xff9d13,0xffef69],
  [0x3622d4,0x04baff,0x6dfff2],
  [0x9b0ecc,0xff3883,0xcfff34],
  [0x008c94,0x40f5b6,0xfdff90],
  [0xff540c,0xffce28,0xff5296],
];

type Path=(t:number)=>T.Vector3;

// Bake each cluster once. UVs run around and along the glass respectively.
class Glass {
  private parts:T.BufferGeometry[]=[];
  add(g:T.BufferGeometry,palette:number,mode=0) {
    const [a,b,lip]=palettes[palette];
    const colors=[],rims=[],uv=g.getAttribute('uv');
    const base=new T.Color(a),tip=new T.Color(b),rim=new T.Color(lip);
    for(let i=0;i<uv.count;i++){
      const c=base.clone().lerp(tip,uv.getY(i)**1.6);
      colors.push(c.r,c.g,c.b);
      rims.push(rim.r,rim.g,rim.b,mode);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('rim',new T.Float32BufferAttribute(rims,4));
    this.parts.push(g);
  }

  tube(path:Path,radius:number,palette:number,steps=24,end=0.05,mode=0,spine?:T.Vector3[]) {
    const points=Array.from({length:steps+1},(_,k)=>path(k/steps));
    const curve=new T.CatmullRomCurve3(points);
    const g=new T.TubeGeometry(curve,steps,radius,8,false);
    const pos=g.getAttribute('position'),uv=g.getAttribute('uv');
    const center=new V(),p=new V();
    for(let k=0;k<=steps;k++){
      const t=k/steps;
      curve.getPointAt(t,center);
      spine?.push(center.clone());
      for(let j=0;j<=8;j++){
        const i=k*9+j;
        p.fromBufferAttribute(pos,i).lerp(center,(1-end)*t*t);
        pos.setXYZ(i,p.x,p.y,p.z);
        uv.setXY(i,j/8,t);
      }
    }
    this.add(g,palette,mode);
  }

  // A fluted trumpet with a rippled lip, or an inverted bell for the swimmers.
  bloom(x:number,y:number,z:number,r:number,palette:number,phase:number,bell=false){
    const small=r<30;
    const g=new T.PlaneGeometry(1,1,small?32:64,small?6:14),uv=g.getAttribute('uv'),pos=g.getAttribute('position');
    const surface=(a:number,t:number)=>{
      const lobe=Math.sin(5*a+phase)+0.46*Math.sin(9*a-phase);
      const radius=r*(bell?Math.sin(1.8*t):0.025+0.975*t**1.7)*(1+t*lobe*0.095);
      const h=bell ? 0.78*Math.cos(1.8*t)+0.08*lobe*t :
        1.08*t+0.23*Math.sin(a+phase)*t+0.19*lobe*t**3;
      return new V(x+radius*Math.cos(a),y+r*h,z+radius*Math.sin(a));
    };
    for(let i=0;i<uv.count;i++){
      const p=surface(uv.getX(i)*tau,uv.getY(i));
      pos.setXYZ(i,p.x,p.y,p.z);
    }
    g.computeVertexNormals();
    this.add(g,palette,1);
    this.tube(t=>surface(t*tau,1),r*0.022,palette,small?32:64,1,2);
  }

  mesh(material:T.Material) {
    const mesh=new T.Mesh(mergeGeometries(this.parts),material);
    mesh.renderOrder=1;
    return mesh;
  }
}

function glassMaterial(fog:T.Fog) {
  return new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,vertexColors:true,
    uniforms:{clock:{value:0},mist:{value:fog.color},nearEdge:{value:fog.near},farEdge:{value:fog.far}},
    vertexShader:`
      attribute vec4 rim;
      varying vec3 tint, N, eye;
      varying vec4 edge;
      varying vec2 st;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;
        eye=-p.xyz;
        tint=color;
        edge=rim;
        st=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float clock,nearEdge,farEdge;
      uniform vec3 mist;
      varying vec3 tint,N,eye;
      varying vec4 edge;
      varying vec2 st;
      void main(){
        vec3 n=normalize(N),v=normalize(eye);
        float fresnel=pow(1.-abs(dot(n,v)),2.4);
        float glint=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.4,.72,.57)))),24.);
        float stripes=sin(6.283185*(st.x*22.+st.y*1.4));
        vec3 c=tint*(.81+.16*stripes+.33*abs(n.y));
        float alpha=.87;
        if(edge.w==1.){
          if(!gl_FrontFacing) c=mix(c,edge.rgb,.39);
          vec2 cell=st*vec2(65.,23.);
          float seed=fract(sin(dot(floor(cell),vec2(32.72,17.19)))*891.39);
          float spot=1.-smoothstep(.08,.22,length(fract(cell)-.5));
          c=mix(c,edge.rgb,spot*step(.79,seed));
          alpha=.69;
        }
        if(edge.w==2.) c=edge.rgb*1.45;
        if(edge.w==3.){
          c+=.55*pow(.5+.5*sin(42.*st.y-clock*6.+st.x*3.),4.);
          alpha=.65;
        }
        c+=fresnel*(edge.rgb*.48+.21)+glint*.94;
        float fog=smoothstep(nearEdge,farEdge,length(eye));
        gl_FragColor=vec4(mix(c,mist,fog),min(1.,alpha+fresnel*.34)*(1.-smoothstep(.88,1.,fog)));
        #include <colorspace_fragment>
      }`,
  });
}

function* bouquet(palette:number,material:T.Material){
  const b=new Glass();
  b.tube(t=>new V(12*Math.sin(t*6),-18+152*t,0),7,3,24,0.6);
  b.bloom(-3,131,0,95,palette,palette*1.7);
  for(let k=0;k<11;k++){
    if(!(k&3))yield;
    const a=k*2.4,h=80+hash01(k,palette,423)*168;
    b.tube(t=>{
      const r=16+t*42+13*Math.sin(8*t+a);
      return new V(r*Math.cos(a+4*t),-13+h*t,r*Math.sin(a+4*t));
    },4+k%3,k%3===0?palette:(palette+1)%5);
  }
  for(let k=0;k<6;k++){
    if(!(k&3))yield;
    const a=k*tau/6;
    const x=62*Math.sin(a),z=62*Math.cos(a);
    b.tube(t=>new V(x*t,-13+57*t,z*t),4,3,10,0.6);
    b.bloom(x,42,z,24+4*(k%3),(palette+2)%5,a);
  }
  yield;
  return b.mesh(material);
}

function arches(material:T.Material){
  const b=new Glass(),tubes:T.Vector3[][]=[];
  for(let k=0;k<12;k++){
    const a=k*tau/12;
    const spine:T.Vector3[]=[];
    tubes.push(spine);
    b.tube(t=>{
      const angle=t*Math.PI,r=155+18*Math.sin(a+11*t);
      return new V(r*Math.cos(angle),-13+1.42*r*Math.sin(angle),24*Math.cos(a+11*t)+55*(t-.5));
    },6,[1,3,2,1][k%4],48,1,0,spine);
  }
  const arch=b.mesh(material);
  registerArch(arch.geometry,tubes);
  return arch;
}

function falls(material:T.Material){
  const b=new Glass();
  b.bloom(0,200,0,86,2,0.4);
  for(let k=0;k<12;k++){
    const a=k*tau/12;
    b.tube(t=>{
      const r=63+59*t+6*Math.sin(t*9);
      return new V(r*Math.cos(a),247-265*t*t,r*Math.sin(a));
    },7,k%5,26,1.3,3);
    b.tube(t=>new V(69*t*Math.cos(a+t*5),218-t*130,69*t*Math.sin(a+t*5)),5,k%5);
  }
  return b.mesh(material);
}

function jelly(material:T.Material,palette:number){
  const b=new Glass();
  b.bloom(0,0,0,33,palette,1,true);
  for(let k=0;k<15;k++){
    const a=k*2.4;
    b.tube(t=>new V(22*Math.cos(a+t*3)+9*Math.sin(9*t),-4-t*(62+k%5*13),22*Math.sin(a+t*3)),1.9,k%3?palette:3);
  }
  return b.mesh(material);
}

// Stylized reflected bands below the arches, broken up by moving ripples.
function lake(material:T.ShaderMaterial){
  const water=new T.Mesh(new T.CircleGeometry(765,64).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:material.uniforms,
      vertexShader:`
        varying vec3 p;
        varying float dist;
        void main(){
          p=position;
          vec4 v=modelViewMatrix*vec4(p,1.);
          dist=length(v.xyz);
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        uniform float clock,nearEdge,farEdge;
        uniform vec3 mist;
        varying vec3 p;
        varying float dist;
        void main(){
          float r=sin(.21*p.z+sin(.07*p.x+clock)+clock*1.2)
                +.57*sin(.54*p.z+.1*p.x-clock*1.6)
                +.38*cos(.9*p.z-.12*p.x+clock);
          float x=abs(p.x+8.*r);
          vec3 col=mix(vec3(.028,.28,.49),vec3(.14,.08,.41),.5+.44*cos(p.z*.02+r*.24));
          vec3 bands=.5+.5*cos(x*.056+p.z*.011+vec3(0.,2.,4.));
          col+=bands*mix(.06,.37,smoothstep(50.,185.,x));
          col+=.47*smoothstep(1.54,1.94,r);
          float fog=smoothstep(nearEdge,farEdge,dist);
          gl_FragColor=vec4(mix(col,mist,fog),.86*(1.-smoothstep(590.,760.,length(p.xz))));
          #include <colorspace_fragment>
        }`,
    }));
  water.position.y=.12;
  water.renderOrder=0.5;
  return water;
}

const sway=.14, bob=46;
type Swimmer={mesh:T.Mesh;center:T.Vector3;dx:number;dz:number};
type Arrangement={nodes:T.Object3D[];swimmers:Swimmer[];obstacles:T.Mesh[]};
const NOW=new Budget();

// Work in garden coordinates before the whole site is turned or translated.
// Measure the transformed vertices so rotating a broad flower doesn't
// accidentally reserve the empty corners of its original bounding box.
function sculptureBounds(mesh:T.Mesh){
  mesh.updateMatrix();
  const bounds=new T.Box3(),v=new V();
  const pos=mesh.geometry.getAttribute('position');
  for(let i=0;i<pos.count;i++)bounds.expandByPoint(v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrix));
  return bounds;
}

// Pick a clear loop once, including every possible heading and tilt of the
// bell and trailing tentacles. Prefer nearby gaps to floating above the art.
function swimRoute(mesh:T.Mesh,i:number,occupied:T.Box3[]):Swimmer{
  const pos=mesh.geometry.getAttribute('position');
  let radius=0,drop=0,top=0;
  for(let k=0;k<pos.count;k++){
    const r=Math.hypot(pos.getX(k),pos.getZ(k)),y=pos.getY(k);
    radius=Math.max(radius,r+Math.abs(y)*sway);
    drop=Math.max(drop,-y+r*sway);
    top=Math.max(top,y+r*sway);
  }
  const scale=mesh.scale.x;
  const padding=radius*scale+6,below=drop*scale+bob+6,above=top*scale+bob+6;
  const side=i%2?1:-1,homeZ=-710+i*193;
  const route={mesh,center:new V(),dx:0,dz:0};
  let best=Infinity;
  for(const width of [35,25,15,10])for(const depth of [28,16,10]){
    for(let shift=-170;shift<=170;shift+=10){
      const x=side*(45+width*1.57),z=homeZ+shift;
      const rx=padding+width,rz=padding+depth;
      let y=202;
      for(const box of occupied){
        if(x+rx<box.min.x || x-rx>box.max.x || z+rz<box.min.z || z-rz>box.max.z)continue;
        y=Math.max(y,box.max.y+below);
      }
      const cost=Math.abs(shift)+(35-width)*2+(28-depth)+(y-202)*2;
      if(cost>=best)continue;
      best=cost;
      route.center.set(x,y,z);
      route.dx=side*width;
      route.dz=depth;
    }
  }
  const {center:{x,y,z},dx,dz}=route;
  const rx=padding+Math.abs(dx),rz=padding+dz;
  occupied.push(new T.Box3(new V(x-rx,y-below,z-rz),new V(x+rx,y+above,z+rz)));
  return route;
}

export class GlassGarden {
  readonly group=new T.Group();
  private material:T.ShaderMaterial;
  private swimmers:Swimmer[]=[];
  private obstacles:T.Mesh[]=[];

  constructor(private fog:T.Fog){
    this.material=glassMaterial(fog);
    this.group.visible=false;
  }

  private *templateSteps(){
    const flowers:T.Mesh[]=[];
    for(let k=0;k<palettes.length;k++){
      flowers.push(yield* bouquet(k,this.material));
      yield;
    }
    const arch=arches(this.material);
    yield;
    const cascade=falls(this.material);
    yield;
    const water=lake(this.material);
    yield;
    const pair=[jelly(this.material,0)];
    yield;
    pair.push(jelly(this.material,1));
    yield;
    return {flowers,arch,cascade,water,pair};
  }
  private models?:ReturnType<GlassGarden['templateSteps']> extends Generator<void,infer M,void> ? M : never;
  /** The garden now standing, and the one being put together out of sight. */
  private built?:{x:number;z:number};
  private job?:{x:number;z:number;work:Job<Arrangement>};

  // Pauses between pieces. Nothing is touched until the whole arrangement is ready.
  private *buildSteps(x:number,z:number):Steps<Arrangement>{
    // Reuse the heavy glass meshes; only the arrangements change on travel.
    const {water,flowers,arch,cascade,pair}=this.models??=yield* this.templateSteps();
    const nodes:T.Object3D[]=[water],swimmers:Swimmer[]=[],obstacles:T.Mesh[]=[];
    const home=x===0 && z===5200;
    const seed=home?0:hash2(x,z,WORLD_SEED+642);
    const roll=(i:number,j:number,k:number)=>hash01(i,j,k^seed);
    const count=home?3:2+Math.floor(roll(1,1,35)*3);
    for(let i=0;i<count;i++){
      const k=i-(count-1)/2;
      const ring=arch.clone();
      ring.position.z=k*840/(count-1);
      ring.rotation.y=home?.13*k:(roll(i,2,65)-.5)*.7;
      if(!home) ring.scale.set(1+.33*roll(i,1,63),.9+.45*roll(i,1,64),1);
      nodes.push(ring);
      obstacles.push(ring);
    }
    for(const side of [-1,1]){
      const waterfall=cascade.clone();
      const fallsZ=side*(home?215:125+roll(side,3,38)*265);
      waterfall.position.set(side*(home?356:340+roll(side,1,13)*95),0,fallsZ);
      if(!home) waterfall.scale.y=.74+.59*roll(side,2,91);
      nodes.push(waterfall);
      obstacles.push(waterfall);
      for(let k=0;k<16;k++){
        const plant=flowers[(k*3+side+2+seed%5)%5].clone();
        const inner=k<7;
        const x=inner?242+24*Math.sin(k*5+seed%19):510+196*roll(k,side,821);
        const z=(inner?(k-3)*210:(k-11)*173)+(home?0:90*(roll(k,side,98)-.5));
        if(inner && Math.abs(z-fallsZ)<125) continue;
        plant.position.set(side*x,0,z);
        plant.scale.setScalar(0.56+roll(k,side,54)*(inner?0.56:1.11));
        plant.rotation.y=k*2.4;
        nodes.push(plant);
        obstacles.push(plant);
      }
    }
    yield;
    const occupied:T.Box3[]=[];
    for(const sculpture of obstacles){
      occupied.push(sculptureBounds(sculpture));
      yield;
    }
    for(let i=0;i<8;i++){
      const swimmer=pair[i%2].clone();
      swimmer.scale.setScalar(.55+.45*roll(i,0,60));
      swimmers.push(swimRoute(swimmer,i,occupied));
      nodes.push(swimmer);
      obstacles.push(swimmer);
      yield;
    }
    return {nodes,swimmers,obstacles};
  }

  /**
   * @param budget time this frame may spend building. With one, a garden is
   *   started early and built a little each frame. Without, it is built whole.
   */
  prepare(x:number,z:number,budget?:Budget){
    const distance=gardenDistance(x,z),reach=VIEW_DISTANCE+1350;
    this.group.visible=distance<reach;
    if(distance>=reach+(budget?BUILD_LEAD:0)) return;
    const center=gardenCenter(x,z);
    if(this.built?.x!==center.x || this.built.z!==center.z){
      if(this.job?.x!==center.x || this.job.z!==center.z)
        this.job={x:center.x,z:center.z,work:new Job(this.buildSteps(center.x,center.z))};
      const arrangement=this.job.work.advance(!budget || this.group.visible?NOW:budget);
      // Until the new garden is whole, the group still holds the one left behind.
      if(!arrangement){
        this.group.visible=false;
        return;
      }
      this.job=undefined;
      this.built={x:center.x,z:center.z};
      this.group.clear();
      this.group.add(...arrangement.nodes);
      this.swimmers=arrangement.swimmers;
      this.obstacles=arrangement.obstacles;
      warm(this.group);
    }
    if(!this.group.visible) return;
    this.group.position.set(center.x,0,center.z);
    // Vary the approach direction in distant gardens.
    const turn=hash01(center.x,center.z,432);
    this.group.rotation.y=center.z===5200 && center.x===0 ? 0 : Math.floor(turn*4)*Math.PI/2;
  }

  update(x:number,z:number,time:number,budget?:Budget){
    this.prepare(x,z,budget);
    if(!this.group.visible)return;
    this.material.uniforms.clock.value=time;
    this.material.uniforms.nearEdge.value=this.fog.near;
    this.material.uniforms.farEdge.value=this.fog.far;
    this.swim(time);
  }

  avoid(p:{x:number;y:number;z:number},time:number,step:number,yaw:number,floor?:(x:number,z:number)=>number){
    if(!this.group.visible)return;
    this.swim(time);
    glassContact(p,this.group,this.obstacles,step,yaw,floor?16:3,floor);
  }

  private swim(time:number){
    this.swimmers.forEach(({mesh:m,center,dx,dz},i)=>{
      const t=time*.35+i*2.4;
      m.position.set(center.x+dx*Math.sin(t),center.y+bob*Math.cos(t),center.z+dz*Math.sin(t));
      m.rotation.y=t*.6;
      m.rotation.z=sway*Math.sin(t);
    });
  }
}
