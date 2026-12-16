import * as T from 'three';
import { Parts } from '../game/parts';
import { surface } from '../game/dragonSurfaces';
import { sailboatGeometry } from './scenery';
import type { Boat, Vessel } from './boats';

const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const cube=new T.BoxGeometry(), ring=new T.TorusGeometry(1,.22,6,20);
const wood=0x693720, brass=0xffb942, linen=0xffefd2, glass=0x134257, red=0xd83b27;

// Local +Z is the bow. Sweep the strakes up to a pointed stem.
export function hull(p:Parts,paint:number){
  const width=(v:number)=>6.2*(1-.32*(2*v-1)**2-.68*v**6);
  const sheer=(v:number)=>1.65*(2*v-1)**4;
  for(const [low,high,color] of [[-3,0,wood],[0,3,paint],[3,3.6,brass],[3.6,4,wood]]){
    for(const side of [-1,1])p.pieces.push(surface(1,20,(u,v,c)=>{
      c.setHex(color);
      const y=low+(high-low)*u;
      return [width(v)*Math.min(1,.88+y*.06)*side,y+sheer(v),36*v-18];
    }));
  }
  p.pieces.push(surface(1,20,(u,v,c)=>{
    c.setHex(0xc8884d);
    return [(2*u-1)*width(v),4+sheer(v),36*v-18];
  }));
  for(const s of [-1,1]){
    for(let i=3;i<=15;i+=2){
      const v=i/20;
      p.add(brass,[s*width(v),2.1+sheer(v),36*v-18],[.24,.52,.52]);
    }
    p.rod(wood,[0,0,-18],[s*4.2,5.5,-18],.25);
  }
  p.add(paint,[0,2.9,-17.85],[8.2,5.5,.4],undefined,cube);
}

function cabin(p:Parts,z:number,y:number,w:number,d:number,roof:number){
  p.add(linen,[0,y+2,z],[w,4,d],undefined,cube);
  p.add(roof,[0,y+4.25,z],[w+1.5,.6,d+1.6],undefined,cube);
  for(const s of [-1,1]){
    for(let i=1;i<d/2;i++)p.add(glass,[s*w/2,y+2.5,z-d/2+2*i],[.2,1.8,1.44],undefined,cube);
    for(const x of [-.29,0,.29])p.add(glass,[x*w,y+2.5,z+s*d/2],[w*.22,1.8,.2],undefined,cube);
  }
}

function brig(p:Parts){
  cabin(p,-12,4,8,8,0x1a5066);
  p.rod(wood,[0,4,13],[0,9,24],.42,.18);
  for(const z of [-6,7]){
    const top=z<0?29:24;
    p.rod(wood,[0,4,z],[0,top,z],.48,.22);
    p.add(red,[0,top-1,z-2.5],[.22,2,5],undefined,cube);
    for(const s of [-1,1]){
      p.rod(wood,[s*5,4,z-4],[0,top-3,z],.1);
      p.rod(wood,[0,top-3,z],[0,6,s*17],.085);
    }
    for(let i=0;i<2;i++){
      const y=top-3-i*9, w=(i?10:7)*(z<0?1:.83);
      p.rod(wood,[-w-.6,y,z],[w+.6,y,z],.21);
      p.pieces.push(surface(16,10,(u,v,c)=>{
        c.setHex(v<.14 || u<.08 || u>.92?0x16868b:linen);
        return [(2*u-1)*w*(1-.1*v),y-8+8*v+.86*Math.sin(Math.PI*u)*(1-v),
          z+2.4*Math.sin(Math.PI*v)*(.66+.34*Math.sin(Math.PI*u))];
      }));
    }
  }
}

function ferry(p:Parts){
  cabin(p,-2,4,10,24,red);
  cabin(p,4,8.5,7,8,0x235e77);
  for(const s of [-1,1]){
    const x=s*3;
    p.rod(glass,[x,8,-6],[x,19,-6],1.1,1.35);
    p.rod(red,[x,15,-6],[x,17,-6],1.38);
    p.rod(brass,[x,19,-6],[x,19.6,-6],1.55);
    for(let j=0;j<9;j++)p.rod(linen,[s*5,8,-13+j*3],[s*5,10,-13+j*3],.1);
    p.rod(wood,[s*5,10,-13],[s*5,10,11],.15);
  }
}

function wheels(){
  const p=new Parts();
  for(const s of [-1,1]){
    for(const x of [6.5,9])p.add(red,[s*x,0,0],[4,4,1.6],[0,Math.PI/2,0],ring);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6, y=4*Math.cos(a),z=4*Math.sin(a);
      p.rod(red,[s*9,0,0],[s*9,y,z],.22);
      p.add(wood,[s*7.8,y,z],[3.2,1.4,.32],[a,0,0],cube);
    }
    p.add(brass,[s*9,0,0],[.65,1,1]);
  }
  return p.mesh(material);
}

function trawler(p:Parts){
  cabin(p,5,4,8,10,0x03969a);
  p.rod(wood,[0,4,-3],[0,17,-3],.37);
  p.add(brass,[0,17,-3],[.65,.65,.65]);
  for(const s of [-1,1]){
    p.rod(wood,[0,6,-3],[s*9,12,-11],.28);
    p.rod(glass,[0,16,-3],[s*9,12,-11],.12);
    for(const d of [-1,1])p.rod(glass,[s*9,12,-11],[s*9,6,-11+d*2],.1);
    p.add(0x416963,[s*9,5,-11],[1.6,2.25,2.1]);
    for(let i=0;i<4;i++)p.add(i%2?linen:0xff6c18,[s*5.9,3.9,i*2-5],[.86,.95,.86]);
    p.add(red,[s*4.2,6,6],[1.1,1.1,1.1],[0,Math.PI/2,0],ring);
    for(let i=0;i<2;i++)p.add(0xb96d32,[s*2,5,-8-i*4],[3,2.4,3],undefined,cube);
  }
}

export function vessel(kind:Vessel,paint:number){
  const group=new T.Group();
  if(kind==='sloop')group.add(new T.Mesh(sailboatGeometry(paint).rotateY(Math.PI),material));
  else{
    const p=new Parts();
    hull(p,{brig:0x143652,ferry:0xad2322,trawler:0x047e8b}[kind]);
    ({brig,ferry,trawler})[kind](p);
    const body=p.mesh(material);
    if(kind==='ferry'){
      const wheel=wheels();
      wheel.position.set(0,2,-2);
      body.add(wheel);
    }
    group.add(body);
  }
  const foam=new Parts();
  for(const s of [-1,1])for(let i=0;i<3;i++){
    foam.add(0xc5f6f6,[s*(6+i*2),.22,-4-i*7],[.55,.16,7],[0,-s*.27,0]);
  }
  group.add(foam.mesh(material));
  return group;
}

// Keep the wake level as the hull pitches. The wheel follows distance travelled.
function underway(group:T.Object3D,t:number,phase:number,speed:number,distance:number){
  const [body,wake]=group.children;
  const wave=t*(1.34+.21*Math.sin(phase))+phase;
  body.position.y=.27*Math.sin(wave);
  body.rotation.set(.024*Math.cos(wave),0,.055*Math.sin(.72*wave+phase));
  if(body.children.length)body.children[0].rotation.x=distance/4;
  wake.scale.z=Math.min(1.6,.3+speed*.15)+.07*Math.sin(t*4+phase);
}

export function sailLocal(group:T.Group,b:Boat,t:number){
  const rate=.095+.018*Math.cos(b.phase);
  const a=b.phase+t*rate;
  // The trawler slows to haul its nets. The sloop tacks across its own track.
  const trawling=b.kind==='trawler';
  const angle=trawling?a-.84*Math.sin(a):a;
  const speed=trawling?rate*(1-.84*Math.cos(a)):rate;
  const rx={ferry:21,brig:18,trawler:14,sloop:10}[b.kind];
  const rz=b.kind==='ferry'?21:23;
  const k=b.kind==='sloop'?2:1;
  const x=rx*Math.sin(k*angle),z=rz*Math.cos(angle);
  const dx=k*rx*Math.cos(k*angle),dz=-rz*Math.sin(angle);
  const c=Math.cos(b.heading),s=Math.sin(b.heading);
  group.position.set(b.x+x*c+z*s,0,b.z+z*c-x*s);
  group.rotation.y=b.heading+Math.atan2(dx,dz);
  underway(group,t,b.phase,speed*Math.hypot(dx,dz),rx*angle);
}

export function sailFleet(group:T.Object3D,i:number,phase:number,t:number){
  // Bounded changes of pace keep the escorts from overtaking the flagship.
  const beat=t*(.13+i*.04)+phase+i;
  const angle=phase+t*.051-i*.93+.1*Math.sin(beat);
  const rx=[116,95,124][i],rz=[105,119,94][i];
  group.position.set(rx*Math.sin(angle),0,rz*Math.cos(angle));
  group.rotation.y=Math.atan2(rx*Math.cos(angle),-rz*Math.sin(angle));
  underway(group,t,phase+i,5.5+2*Math.cos(beat),rx*angle);
}
