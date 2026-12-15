import * as T from 'three';
import { Parts } from '../game/parts';
import { loft, sweep } from '../game/dragonSurfaces';

const sea = 0x235088, milk = 0xe4fbff, gem = 0x78e5e7;
const paint = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:0.46});

function whale() {
  const p = new Parts();
  p.pieces.push(loft([
    [-52,0,0.4,0.4],[-49,0,12,7],[-40,0,19,13],[-21,1,21,16],
    [0,2,18,15],[19,3,13,11],[32,3,8,7],[43,3,5.5,5],
  ],sea,milk));
  p.pieces.push(sweep([[0,12,6],[0,20,12],[0,24,20]],6,0.3,sea,gem,0,1.4));
  for (const side of [-1,1]) {
    p.add(0x101b3a,[side*20.3,0,-26],[1.53,2.03,2.42]);
    p.add(0xffffff,[side*21.53,0.71,-26.8],[0.57,0.67,0.62]);
    p.pieces.push(sweep([[0,-1,-52],[side*11,-2,-49],[side*17.3,-4,-42],
      [side*20.2,-3,-32],[side*20.9,-2,-29]],0.45,0.21,0x102449,0x1f3c70));
    for (let k=0;k<9;k++) {
      const a=k*0.83;
      p.add(k%2 ? gem : milk,[side*(19.7-k*0.65),6+2*Math.cos(a*3),-19+5*k],
        [1.41,1.12,1.82],[0,0,side*0.34]);
    }
  }
  const body = p.mesh(paint);
  for (const side of [-1,1]) {
    const fin = new Parts();
    fin.pieces.push(sweep([[0,0,0],[11,-3,3],[25,-4,13],[35,-2,26]],7.1,0.42,sea,gem,0,0.4));
    const mesh=fin.mesh(paint);
    mesh.position.set(side*15,-3,-13);
    mesh.scale.x=side;
    body.add(mesh);
  }
  const fluke = new Parts();
  fluke.pieces.push(sweep([[0,0,-4],[0,0,7],[0,1,20]],6.3,3.1,sea,gem));
  for (const s of [-1,1]) {
    fluke.pieces.push(sweep([[0,1,18],[s*12,2,19],[s*22,3,25],[s*27,5,32]],8,0.2,sea,gem,0,0.41));
  }
  const tail=fluke.mesh(paint);
  tail.position.set(0,3,41);
  body.add(tail);
  const spray = new Parts();
  const bead = new T.IcosahedronGeometry(1);
  for (let k=0;k<66;k++) {
    const t=(k%11)/10;
    const a=Math.floor(k/11)*Math.PI/3;
    const r=t*t*(12+6*Math.sin(a*4));
    const size=1.6-0.91*t;
    spray.add(k%2 ? 0xb4f9ff : 0xffffff,[r*Math.cos(a),75*t-56*t*t,r*Math.sin(a)],
      [size,1.83*size,size],[0,0,0],bead);
  }
  const plume=spray.mesh(new T.MeshBasicMaterial({vertexColors:true}));
  plume.position.set(0,16,-22);
  body.add(plume);
  return body;
}

export function whalePair() {
  const group=new T.Group();
  const adult=whale(), calf=adult.clone();
  calf.scale.setScalar(0.54);
  group.add(adult,calf);
  return group;
}

export function animateWhales(group:T.Group,t:number) {
  for (const [i,body] of group.children.entries()) {
    const [left,right,tail,plume]=body.children;
    const angle = t*0.064 - i*0.54;
    const phase = t*1.06 + 2*i;
    const radius = 180 - i*69;
    body.position.set(radius*Math.cos(angle),16*Math.sin(phase*0.44)+i*34,radius*Math.sin(angle));
    body.rotation.set(0.086*Math.cos(phase*0.44),Math.PI-angle,0.1,'YXZ');
    tail.rotation.x = 0.29*Math.sin(phase);
    left.rotation.z = -0.32*Math.sin(phase-1);
    right.rotation.z = -left.rotation.z;
    const breath = (t+11-i*1.65)%13;
    plume.visible = breath<3.5;
    if (plume.visible) {
      const f=breath/3.5;
      const width=0.1+f*1.45;
      plume.scale.set(width,Math.sin(Math.PI*f),width);
    }
  }
}
