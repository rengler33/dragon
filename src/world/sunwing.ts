import * as T from 'three';
import { loft, surface, sweep, type Point } from '../game/dragonSurfaces';
import { Parts } from '../game/parts';
import type { Wonder } from './wonders';
import { finish, type Steps } from './steps';

const colors=[
  [0x752332,0xe84b22,0xffb339,0xfff5c9],
  [0x102c54,0x096799,0x2de3bd,0xffee96],
  [0x371850,0x993485,0xff7860,0xffdd99],
];
const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.52});

// Sweep a cambered membrane from the shoulder to a hooked tip. The smaller
// aft pair has a longer backsweep and its own beat, like a steering fin.
function sail(palette:number[],aft:boolean){
  const [edge,skin,fire,pearl]=palette.map(c=>new T.Color(c));
  const span=aft?35:59;
  const g=surface(80,36,(u,v,color)=>{
    const arc=Math.sin(Math.PI*u);
    const lead=aft?18*u*u+3*u:22*u*u-13*arc;
    const chord=(aft?10:17)*(1-u)+(aft?10:18)*arc;
    const vein=6*u+v*(.33+.85*u)+.105*Math.sin(12*u+3*v);
    const rib=Math.abs(Math.sin(vein*Math.PI));
    const trailing=v**4*(1.8*rib+1.6*Math.sin(24*u));
    const stripe=Math.cos(38*u+8*v+1.8*Math.sin(7*v+u*23)+.55*Math.sin(47*v+u*65));
    color.copy(skin).lerp(fire,.54+.38*Math.cos(u*9-v*5));
    color.lerp(edge,T.MathUtils.smoothstep(stripe,.16,.77)*.85);
    if(u>.72+.06*Math.cos(v*6))color.lerp(pearl,.86);
    if(v<.055||v>.95||rib<.105)color.copy(edge);
    if(v>.07&&v<.12)color.copy(fire);
    const spot=Math.hypot((u-.57)*12,(v-.62)*5);
    if(spot<1)color.copy(spot<.45?pearl:spot<.8?edge:fire);
    return [span*u,arc*(4+3*Math.sin(Math.PI*v))+.32*rib-4*u**5,lead+chord*v+trailing*arc];
  });
  // Flex the outer wing behind the shoulder stroke, with a soft trailing edge.
  const rest=g.getAttribute('position'),bend=rest.clone();
  for(let i=0;i<rest.count;i++){
    const u=rest.getX(i)/span;
    bend.setXYZ(i,-span*.08*u**3,span*.28*u**2,span*.08*u*u);
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[bend];
  return new T.Mesh(g,material);
}

export function sunwing(variant:number){
  return finish(sunwingSteps(variant));
}

/** sunwing(), pausing between pieces. */
export function* sunwingSteps(variant:number):Steps<T.Group>{
  const palette=colors[variant];
  const [edge,skin,fire,pearl]=palette;
  const root=new T.Group(),p=new Parts();
  p.pieces.push(loft([
    [-33,2,.3,.4],[-30,3,2.9,1.9],[-25,4,4.5,3.8],[-19,3,3,2.9],
    [-12,1,4,3.7],[-6,0,6.1,5],[3,0,5,4],[14,1,2.8,2.5],[21,1,1.7,1.6],
  ],skin,pearl));
  for(const s of [-1,1]){
    yield;
    p.pieces.push(sweep([[s*2,5,-27],[s*3,7,-21],[s*5,10,-13],[s*7,9,-7]],1.6,.06,edge,fire));
    p.pieces.push(sweep([[s*2,3,-30],[s*4,2,-24],[s*3,2,-18],[s*5,1,-9]],.6,.17,edge,fire));
    p.add(fire,[s*4,4.7,-26],[.84,1.38,1.72]);
    p.add(0x10152a,[s*4.55,4.7,-26.2],[.49,1.06,1.22]);
    p.add(0xffffff,[s*4.96,5.12,-26.63],[.18,.38,.31]);
    for(let j=0;j<5;j++){
      p.add(j%2?fire:edge,[s*(4.8-j*.37),2.06,-5+j*3.6],[.85,.83,2.35],[0,-s*.27,0]);
    }
    p.pieces.push(sweep([[s*3,-1,4],[s*4,-4,9],[s*4,-3,16],[s*5,-3,21]],1.35,.21,skin,edge));
  }
  root.add(yield* p.meshSteps(material));
  for(const aft of [false,true]){
    yield;
    const wing=sail(palette,aft);
    for(const side of [-1,1]){
      const m=wing.clone();
      m.position.set(side*2,aft?0:1,aft?7:-12);
      m.scale.x=side;
      root.add(m);
    }
  }
  yield;
  const tail=new Parts();
  tail.pieces.push(sweep([[0,0,-2],[0,0,10],[0,-2,28],[0,2,44]],1.97,.13,skin,edge));
  for(const s of [-1,1]){
    const ribbon:Point[]=[[0,0,0],[s*6,1,13],[s*8,-2,24],[s*6,2,36],[s*10,1,49]];
    tail.pieces.push(sweep(ribbon,1.18,.08,fire,pearl,0,.33));
    tail.pieces.push(sweep([[0,0,34],[s*3,2,41],[s*2,3,48]],2,.08,fire,edge,0,.35));
  }
  yield;
  const rudder=tail.mesh(material);
  rudder.position.set(0,1,20);
  root.add(rudder);
  return root;
}

export function flySunwing(root:T.Group,site:Wonder,t:number){
  const valley=site.x===20000 && site.z===0;
  const a=valley?2.27+.093*t:t*.142+site.variant*2;
  const rx=valley?36:318,rz=valley?548:222;
  const x=rx*Math.cos(a),z=rz*Math.sin(a);
  const y=valley?67*Math.cos(a):38*Math.sin(2*a);
  const dx=-rx*Math.sin(a),dz=rz*Math.cos(a),dy=valley?-67*Math.sin(a):76*Math.cos(2*a);
  const beat=t*3.8+site.variant, effort=T.MathUtils.smoothstep(Math.sin(t*.78+site.variant),-.6,.44);
  root.position.set(x,y+effort*1.4*Math.sin(beat),z);
  const bank=valley?.66*Math.sin(a)**7:.28+.17*Math.sin(2*a);
  root.rotation.set(Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(-dx,-dz),bank,'YXZ');
  for(let i=0;i<4;i++){
    const wing=root.children[i+1] as T.Mesh;
    const side=i%2?1:-1,phase=beat-(i<2?0:1.12);
    wing.rotation.z=side*((i<2?.13:-.19)+effort*(i<2?.5:.33)*Math.sin(phase));
    wing.morphTargetInfluences![0]=-.16-.79*effort*Math.cos(phase);
  }
  const tail=root.children[5];
  tail.rotation.y=.19*Math.sin(t*1.75)-.32*bank;
  tail.rotation.x=.09*Math.cos(t*2.1);
}
