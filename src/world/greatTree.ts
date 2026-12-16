import * as T from 'three';
import { Parts } from '../game/parts';
import { sweep, type Point } from '../game/dragonSurfaces';
import { hash01 } from './noise';
import { finish } from './steps';

const tau = Math.PI*2;
const leaf = new T.DodecahedronGeometry(1);
const bud = new T.IcosahedronGeometry(1);
const palettes = [
  [0x40304c,0x244776,0x137c88,0x19bca3,0x80e8bd,0xff84bd],
  [0x4f2945,0x642f69,0x9c438b,0xec629f,0xffb7bd,0xffd077],
  [0x51323f,0x433c7c,0x655ac2,0x927ff3,0xd4bbff,0x5effef],
];

export function greatTree(variant: number) {
  return finish(greatTreeSteps(variant));
}

/** greatTree(), pausing between branches. */
export function* greatTreeSteps(variant: number) {
  const rand = (k:number) => hash01(k,variant,8751);
  const [wood,shadow,deep,mid,bright,flower] = palettes[variant];
  const p = new Parts();
  const at = (angle:number,r:number,y:number):Point => [Math.cos(angle)*r,y,Math.sin(angle)*r];
  // Several trunks grow around one another before splitting into the crown.
  p.pieces.push(sweep([[0,-14,0],[-7,91,4],[6,169,1],[0,295,0]],38,16,wood,shadow));
  for (let i=0;i<10;i++) {
    yield;
    const a = i*tau/10;
    const r = 74+rand(i)*50;
    p.pieces.push(sweep([at(a,r,-33),at(a,r*0.68,6),at(a,33,42),
      at(a+0.66,26,109),at(a+1.38,23,183),at(a+1.87,19,241)],18,9,
      i%2 ? wood : 0x78525a,shadow));
    if (i%2) p.pieces.push(sweep([at(a,35,37),at(a+0.66,36,109),
      at(a+1.38,33,183),at(a+1.87,27,241)],2.1,0.3,mid,bright));
  }
  for (let i=0;i<18;i++) {
    yield;
    const a = i*2.39996;
    const radius = i<11 ? 121+rand(30+i)*40 : 44+rand(30+i)*41;
    const y = i<11 ? 271+rand(50+i)*40 : 319+rand(50+i)*31;
    const tip = at(a,radius,y);
    p.pieces.push(sweep([at(a,14,161+rand(70+i)*56),at(a+0.27,radius*0.4,y-61),
      at(a-0.05,radius*0.79,y-34),tip],15,5.5,wood,shadow));
    for (const side of [-1,1]) {
      p.pieces.push(sweep([at(a,radius*0.72,y-37),at(a+side*0.17,radius*0.89,y-19),
        at(a+side*0.32,radius,y)],6,2.2,wood,deep));
    }
    p.add(deep,tip,[57,23,51],[0,a,0],leaf);
    for (let j=0;j<10;j++) {
      const n = i*10+j;
      const [dx,,dz] = at(j*2.4,rand(100+n)*48,0);
      const u = tip[0]+dx, v = tip[2]+dz;
      const size = 19+rand(300+n)*19;
      p.add(j%3 ? mid : bright,[u,y+9+rand(540+n)*12,v],[size,size*0.58,size],[0,n,0],leaf);
      if (j%2) p.add(flower,[u+7,y+25,v+6],[13,8,12],[0,j,0],bud);
    }
    yield;
    // Strings of luminous flowers hang at different lengths around the rim.
    for (let j=0;j<9;j++) {
      const n=i*9+j;
      const [u,,v] = at(a+(rand(750+n)-0.5)*0.59,radius+rand(950+n)*40,0);
      const bottom=y-37-rand(1150+n)*88;
      p.rod(deep,[u,y,v],[u,bottom,v],0.88,0.36);
      for (let m=0;m<4;m++) {
        const size = m===0 ? 2.8 : 1.75;
        p.add(m%2 ? bright : flower,[u,bottom+7*m,v],[size,size*1.62,size],[0,0,0],bud);
      }
    }
  }
  p.add(mid,[0,347,0],[72,30,71],[0,0,0],leaf);
  p.add(bright,[0,367,0],[45,18,52],[0,0,0],leaf);
  yield;
  const mesh = yield* p.meshSteps(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  return mesh;
}
