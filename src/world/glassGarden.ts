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

  tube(path:Path,radius:number,palette:number,steps=24,end=0.05,mode=0) {
    const points=Array.from({length:steps+1},(_,k)=>path(k/steps));
    const curve=new T.CatmullRomCurve3(points);
    const g=new T.TubeGeometry(curve,steps,radius,8,false);
    const pos=g.getAttribute('position'),uv=g.getAttribute('uv');
    const center=new V(),p=new V();
    for(let k=0;k<=steps;k++){
      const t=k/steps;
      curve.getPointAt(t,center);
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
    uniforms:{clock:{value:0},mist:{value:fog.color},farEdge:{value:fog.far}},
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
      uniform float clock,farEdge;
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
        float fog=smoothstep(.13*farEdge,farEdge,length(eye));
        gl_FragColor=vec4(mix(c,mist,fog),min(1.,alpha+fresnel*.34)*(1.-smoothstep(.88,1.,fog)));
        #include <colorspace_fragment>
      }`,
  });
}

function bouquet(palette:number,material:T.Material){
  const b=new Glass();
  b.tube(t=>new V(12*Math.sin(t*6),-18+152*t,0),7,3,24,0.6);
  b.bloom(-3,131,0,95,palette,palette*1.7);
  for(let k=0;k<11;k++){
    const a=k*2.4,h=80+hash01(k,palette,423)*168;
    b.tube(t=>{
      const r=16+t*42+13*Math.sin(8*t+a);
      return new V(r*Math.cos(a+4*t),-13+h*t,r*Math.sin(a+4*t));
    },4+k%3,k%3===0?palette:(palette+1)%5);
  }
  for(let k=0;k<6;k++){
    const a=k*tau/6;
    const x=62*Math.sin(a),z=62*Math.cos(a);
    b.tube(t=>new V(x*t,-13+57*t,z*t),4,3,10,0.6);
    b.bloom(x,42,z,24+4*(k%3),(palette+2)%5,a);
  }
  return b.mesh(material);
}

function arches(material:T.Material){
  const b=new Glass();
  for(let k=0;k<12;k++){
    const a=k*tau/12;
    b.tube(t=>{
      const angle=t*Math.PI,r=155+18*Math.sin(a+11*t);
      return new V(r*Math.cos(angle),-13+1.42*r*Math.sin(angle),24*Math.cos(a+11*t)+55*(t-.5));
    },6,[1,3,2,1][k%4],48,1);
  }
  return b.mesh(material);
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
        uniform float clock,farEdge;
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
          float fog=smoothstep(.13*farEdge,farEdge,dist);
          gl_FragColor=vec4(mix(col,mist,fog),.86*(1.-smoothstep(590.,760.,length(p.xz))));
          #include <colorspace_fragment>
        }`,
    }));
  water.position.y=.12;
  water.renderOrder=0.5;
  return water;
}

export class GlassGarden {
  readonly group=new T.Group();
  private material:T.ShaderMaterial;
  private swimmers:T.Mesh[]=[];

  constructor(private fog:T.Fog){
    this.material=glassMaterial(fog);
    this.group.visible=false;
  }

  private templates(){
    const flowers=palettes.map((_,k)=>bouquet(k,this.material));
    const arch=arches(this.material),cascade=falls(this.material);
    return {flowers,arch,cascade,water:lake(this.material),pair:[jelly(this.material,0),jelly(this.material,1)]};
  }
  private models?:ReturnType<GlassGarden['templates']>;

  private build(x:number,z:number){
    // Reuse the heavy glass meshes; only the arrangements change on travel.
    const {water,flowers,arch,cascade,pair}=this.models??=this.templates();
    this.group.clear();
    this.swimmers.length=0;
    this.group.add(water);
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
      this.group.add(ring);
    }
    for(const side of [-1,1]){
      const waterfall=cascade.clone();
      const fallsZ=side*(home?215:125+roll(side,3,38)*265);
      waterfall.position.set(side*(home?356:340+roll(side,1,13)*95),0,fallsZ);
      if(!home) waterfall.scale.y=.74+.59*roll(side,2,91);
      this.group.add(waterfall);
      for(let k=0;k<16;k++){
        const plant=flowers[(k*3+side+2+seed%5)%5].clone();
        const inner=k<7;
        const x=inner?242+24*Math.sin(k*5+seed%19):510+196*roll(k,side,821);
        const z=(inner?(k-3)*210:(k-11)*173)+(home?0:90*(roll(k,side,98)-.5));
        if(inner && Math.abs(z-fallsZ)<125) continue;
        plant.position.set(side*x,0,z);
        plant.scale.setScalar(0.56+roll(k,side,54)*(inner?0.56:1.11));
        plant.rotation.y=k*2.4;
        this.group.add(plant);
      }
    }
    for(let i=0;i<8;i++){
      const swimmer=pair[i%2].clone();
      swimmer.scale.setScalar(.55+.45*roll(i,0,60));
      this.swimmers.push(swimmer);
      this.group.add(swimmer);
    }
  }

  update(x:number,z:number,time:number){
    this.group.visible=gardenDistance(x,z)<3000;
    if(!this.group.visible) return;
    const center=gardenCenter(x,z);
    if(this.group.position.x!==center.x || this.group.position.z!==center.z) this.build(center.x,center.z);
    this.group.position.set(center.x,0,center.z);
    // Vary the approach direction in distant gardens.
    const turn=hash01(center.x,center.z,432);
    this.group.rotation.y=center.z===5200 && center.x===0 ? 0 : Math.floor(turn*4)*Math.PI/2;
    this.material.uniforms.clock.value=time;
    this.material.uniforms.farEdge.value=this.fog.far;
    this.swimmers.forEach((m,i)=>{
      const t=time*.35+i*2.4;
      m.position.set((i%2?1:-1)*(100+35*Math.sin(t)),202+46*Math.cos(t),-710+i*193+28*Math.sin(t));
      m.rotation.y=t*.6;
      m.rotation.z=.14*Math.sin(t);
    });
  }
}
