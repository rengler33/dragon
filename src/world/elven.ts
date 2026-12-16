import { finish, type Steps } from './steps';
import * as T from 'three';
import { Parts } from '../game/parts';
import type { Point } from '../game/dragonSurfaces';

const stone=0xffedce, ash=0xc8a77d, brass=0xeeb858, bronze=0x794531;
const jade=0x197575, slate=0x184259, shadow=0x362e43, amber=0xffcd69;
const tau=2*Math.PI;
const box=new T.BoxGeometry(), gem=new T.OctahedronGeometry(), leaf=new T.IcosahedronGeometry();
const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:12});

// Curved mouldings and branching ribs, with a low-sided cross section.
function rib(p:Parts,color:number,points:Point[],radius:number,steps=8){
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  p.tint(new T.TubeGeometry(path,steps,radius,5,false),color);
}

function lantern(p:Parts,x:number,y:number,z:number,s:number){
  p.add(brass,[x,y,z],[2.3*s,6*s,2.3*s],[0,0,0],gem);
  p.add(0xffed99,[x,y,z],[2.6*s,4.4*s,2.6*s],[0,Math.PI/4,0],gem);
}

// A lancet window with a pointed head and a recessed reveal.
function lancet(width:number,height:number){
  const w=width/2, shape=new T.Shape();
  shape.moveTo(-w,0);
  shape.lineTo(-w,height*.64);
  shape.quadraticCurveTo(-w,height*.83,0,height);
  shape.quadraticCurveTo(w,height*.83,w,height*.64);
  shape.lineTo(w,0);
  return new T.ShapeGeometry(shape,4);
}
const windowShape=lancet(1,1);

function* gallery(p:Parts,x:number,z:number,y:number,r:number,h:number,count:number):Steps<void>{
  const at=(a:number,d:number,v:number):Point=>[x+Math.sin(a)*d,y+v,z+Math.cos(a)*d];
  const span=tau/count,w=2*r*Math.tan(span/2);
  p.rod(ash,at(0,0,-h*.27),at(0,0,0),r*.73,r*1.22);
  p.rod(stone,at(0,0,-1),at(0,0,2),r*1.25);
  p.rod(brass,at(0,0,2),at(0,0,3),r*1.27);
  p.rod(stone,at(0,0,2),at(0,0,h),r*.81,r*.78);
  for(let i=0;i<count;i++){
    if(!(i&3))yield;
    const a=i*span,b=a+span/2;
    p.add(shadow,at(a,r*.83,3),[w*.69,h*.88,1],[0,a,0],windowShape);
    p.add(i%3?amber:0xffedae,at(a,r*.85,5),[w*.52,h*.71,1],[0,a,0],windowShape);
    p.rod(bronze,at(a,r*.86,4),at(a,r*.86,h*.73),.45);
    p.rod(stone,at(b,r*1.06,3),at(b,r,h*.61),r*.082,r*.052);
    for(const side of [-1,1]){
      rib(p,stone,[at(b,r,h*.58),at(b+side*span*.12,r,h*.78),
        at(b+side*span*.5,r*1.04,h*.98)],r*.053,5);
    }
    p.rod(brass,at(a,r*1.22,7),at(a+span,r*1.22,7),.62);
    p.rod(bronze,at(a,r*1.22,2),at(a,r*1.22,7),.55);
    if(i%2===0){
      p.add(0x40765a,at(a,r*1.23,4),[w*.44,2.7,3],[0,a,0],leaf);
      for(let k=0;k<3;k++) p.add(k===0?0x80a745:0x568043,at(a+.08*k,r*1.27,1-k*2),
        [2.5-k*.5,4+k*1.6,2.1],[0,a,0],leaf);
    }
  }
}

// Bell-shaped roofs turn up towards each golden seam at the eaves.
function roof(p:Parts,x:number,z:number,y:number,r:number,h:number,color:number){
  const profile=[[1,0],[.76,.11],[.51,.28],[.29,.5],[.12,.75],[.015,1]];
  const shape=new T.LatheGeometry(profile.map(([d,v])=>new T.Vector2(d*r,v*h)),32);
  const pos=shape.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const a=Math.atan2(pos.getX(i),pos.getZ(i));
    const lift=r*.12*(1-pos.getY(i)/h)**4*Math.cos(8*a);
    pos.setY(i,pos.getY(i)+lift);
  }
  shape.computeVertexNormals();
  p.tint(shape.translate(x,y,z),color);
  p.rod(bronze,[x,y-3,z],[x,y+2,z],r*.76,r*.96);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    const point=(angle:number,d:number,v:number):Point=>[x+Math.sin(angle)*d*r,y+h*v+r*.12*(1-v)**4*Math.cos(8*angle),z+Math.cos(angle)*d*r];
    rib(p,brass,profile.map(([d,v])=>point(a,d,v)),.68);
    rib(p,brass,Array.from({length:5},(_,j)=>point(a+j*tau/32,1,0)),.91);
  }
  p.rod(brass,[x,y+h-6,z],[x,y+h+10,z],1.45,.1);
  p.add(brass,[x,y+h+2,z],[2.2,4,2.2],[0,0,0],gem);
}

export function palace(variant:number){
  return finish(palaceSteps(variant));
}

/** palace(), pausing between pieces. */
export function* palaceSteps(variant:number){
  const p=new Parts();
  const top=[180,157,192][variant];
  // Fluted masonry continues down into the hillside. The bridge meets the
  // upper gallery at local height 180 on the two gatehouses at either end.
  p.rod(ash,[0,-90,0],[0,78,0],34,20);
  p.rod(stone,[0,46,0],[0,top+6,0],24,15);
  for(let i=0;i<8;i++){
    yield;
    const a=i*tau/8;
    const pt=(r:number,y:number):Point=>[r*Math.sin(a),y,r*Math.cos(a)];
    rib(p,stone,[pt(39,-45),pt(33,12),pt(25,56),pt(30,82)],4);
    p.add(shadow,pt(28,8),[8,42,1],[0,a,0],windowShape);
    p.add(amber,pt(28.3,12),[5,32,1],[0,a,0],windowShape);
  }
  // A ring of stained glass fills the drum between the lower copper roof
  // and the bridge landing. Stone ribs fork outward to carry the balcony.
  const sill=127;
  for(let i=0;i<8;i++){
    yield;
    const a=i*tau/8;
    const pt=(r:number,y:number,angle=a):Point=>[r*Math.sin(angle),y,r*Math.cos(angle)];
    const h=top-sill-8;
    p.add(bronze,pt(19,sill),[13,h,1],[0,a,0],windowShape);
    p.add(i%2?0x35a69e:0x37839b,pt(19.25,sill+2),[10,h-4,1],[0,a,0],windowShape);
    p.rod(brass,pt(19.6,sill),pt(19.6,sill+h-2),.46);
    p.add(amber,pt(19.8,sill+h*.5),[2.6,6,.8],[0,a,0],gem);
    for(const side of [-1,1]){
    yield;
      rib(p,stone,[pt(21,118,a+side*.39),pt(20,sill+h*.55,a+side*.39),
        pt(20,sill+h*.83,a+side*.22),pt(22,top-1)],1.35);
    }
  }
  p.rod(brass,[0,125,0],[0,128,0],21);
  yield* gallery(p,0,0,68,29,44,12);
  roof(p,0,0,111,39,35,variant===1?slate:jade);
  yield* gallery(p,0,0,top,19,35,10);
  roof(p,0,0,top+35,28,variant===2?42:53,variant===1?jade:slate);
  // Smaller projecting turrets interrupt the silhouette of the main hall.
  for(const side of [-1,1]){
    yield;
    if(variant===2 && side===-1) continue;
    const x=side*26,z=side*7,h=top-(side===1?35:15);
    p.rod(ash,[x*.7,82,z],[x,h,z],7,11);
    yield* gallery(p,x,z,h,10,25,6);
    roof(p,x,z,h+25,16,34,jade);
  }
  yield;
  return yield* p.meshSteps(material);
}

export function highBridge(){
  return finish(highBridgeSteps());
}

/** highBridge(), pausing between pieces. */
export function* highBridgeSteps(){
  const p=new Parts();
  p.add(ash,[0,244,0],[384,7,24],[0,0,0],box);
  p.add(stone,[0,247,0],[384,3,27],[0,0,0],box);
  for(const face of [-1,1]){
    yield;
    const z=face*11;
    for(const side of [-1,1]){
      yield;
      const curve:Point[]=[[177,93],[147,135],[104,176],[54,209],[0,228]]
        .map(([x,y])=>[x*side,y,z]);
      rib(p,stone,curve,6,20);
      rib(p,brass,curve.map(([x,y])=>[x,y,face*17]),1.25,20);
      // Secondary arches fan out from the main span like the veins of a leaf.
      for(const [x,y] of [[144,139],[103,177],[57,207]]){
        for(const dir of [-1,1]){
          const end=x+dir*(x===57?23:29);
          rib(p,stone,[[side*x,y,z],[side*(x+dir*4),y+(243-y)*.58,z],
            [side*end,243,z]],2.6);
        }
        rib(p,brass,[[side*x,y,face*14],[side*(x-10),y+12,face*14],
          [side*(x-20),y+31,face*14],[side*(x-11),241,face*14]],1);
      }
      yield;
      for(let j=0;j<4;j++){
        const x=side*(20+40*j);
        p.rod(bronze,[x,248,z],[x,263,z],1.1);
        lantern(p,x,265,z,1.15);
        for(const sign of [-1,1]){
          rib(p,brass,[[x,261,z],[x+sign*7,253,z],[x+sign*20,250,z]],.7);
          p.rod(stone,[x+sign*10,247,z],[x+sign*10,254,z],.8);
        }
      }
      for(let i=0;i<21;i++){
        const x=side*(83+i*3.7),length=5+9*(1+Math.sin(i*.75))+i%4;
        p.add(i%2?0x558043:0x86a34b,[x,246-length*.36,z*1.24],[4.4,length*.63,3.6],[0,0,0],leaf);
        if(i%2===0){
          const end=246-length;
          p.rod(0x698740,[x,245,z*1.46],[x,end-4,z*1.46],.55,.2);
          for(let k=0;k<4;k++) p.add(k%2?0xd389b3:0xf9bcb1,[x+Math.sin(k),end+6-k*3,z*1.48],
            [1.8-k*.28,2.7,1.7],[0,k,0],leaf);
        }
        if(i%3===0) p.add(0xf2a480,[x,245,z*1.46],[3.5,2.8,2],[0,0,0],leaf);
      }
    }
    p.rod(brass,[-175,255,z],[175,255,z],1);
    p.add(bronze,[0,244,z*1.34],[14,18,3],[0,0,0],gem);
    p.add(brass,[0,244,z*1.53],[11,16,3],[0,0,0],gem);
    p.add(jade,[0,244,z*1.72],[6,11,2],[0,0,0],gem);
    lantern(p,0,222,z,1.5);
  }
  yield;
  return yield* p.meshSteps(material);
}
