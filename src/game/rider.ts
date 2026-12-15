import * as T from 'three';
import { Parts } from './parts';
import { surface, sweep } from './dragonSurfaces';

const skin = 0xffc39b, blush = 0xf89982, hair = 0xa76c40, honey = 0xefbd7a;
const rose = 0xe92b77, pink = 0xff69ac, gold = 0xffc74c, blue = 0xa9def2;
const eyes = 0x25344a;
const fabric = new T.MeshStandardMaterial({ vertexColors:true, side:T.DoubleSide, roughness:0.72 });
const round = new T.SphereGeometry(1, 28, 20);
const tau = Math.PI*2;

function portrait() {
  const p = new Parts();
  p.add(skin,[0,0,0],[0.658,0.705,0.626],[0,0,0],round);
  p.add(skin,[0,-0.115,-0.614],[0.072,0.067,0.068]);
  for (const s of [-1,1]) {
    p.add(skin,[s*0.633,-0.062,0],[0.091,0.139,0.091]);
    p.add(blush,[s*0.365,-0.167,-0.49],[0.111,0.053,0.024],[0,-s*0.61,0]);
    const tilt = -s*0.35;
    p.add(0x604032,[s*0.241,0.042,-0.553],[0.163,0.149,0.069],[0,tilt,0]);
    p.add(0xfff8ee,[s*0.241,0.023,-0.56],[0.158,0.136,0.072],[0,tilt,0]);
    p.add(0x496f8e,[s*0.226,0.024,-0.593],[0.119,0.13,0.076],[0,tilt,0]);
    p.add(eyes,[s*0.222,0.036,-0.631],[0.086,0.106,0.052],[0,tilt,0]);
    p.add(0xffffff,[s*0.222-0.031,0.091,-0.675],[0.033,0.033,0.019]);
    p.pieces.push(sweep([[s*0.117,0.25,-0.572],[s*0.244,0.282,-0.531],
      [s*0.39,0.237,-0.442]],0.021,0.01,0x94623b,hair));
  }
  p.pieces.push(sweep([[-0.198,-0.232,-0.554],[-0.095,-0.279,-0.575],[0,-0.294,-0.577],
    [0.103,-0.276,-0.575],[0.198,-0.228,-0.554]],0.019,0.016,0x932e3c,0xb13a48));

  // The front part sweeps to one side. Long locks curl outward over the shoulders.
  const root = new T.Color(0x885330), ends = new T.Color(honey);
  p.pieces.push(surface(88,26,(u,v,c) => {
    const a = (u-0.5)*tau;
    const coverage = T.MathUtils.smoothstep(Math.abs(a+0.16),0.56,1.23);
    const angle = v*(1.00+coverage*0.55+0.08*Math.sin(a*4));
    const wave = Math.cos(27*a+v*3)+0.5*Math.sin(44*a-v);
    const radius = (0.731+0.012*wave)*Math.sin(angle);
    c.copy(root).lerp(ends,0.14+0.26*v+0.067*wave);
    return [radius*Math.sin(a)-0.12*(1-v),0.79*Math.cos(angle)+0.018,-radius*Math.cos(a)];
  }));
  // Underlayer behind the individual locks keeps the nape covered in flight.
  p.pieces.push(surface(54,12,(u,v,c) => {
    const a = (u-0.5)*4.26;
    const radius = 0.68 + 0.018*Math.cos(a*24)-0.066*v*v;
    c.copy(root).lerp(ends,0.21+0.35*v+0.045*Math.sin(a*19));
    return [radius*Math.sin(a),0.15-v*(0.97+0.047*Math.sin(a*9)),radius*Math.cos(a)+0.13*v];
  }));
  for (const s of [-1,1]) {
    for (let j=0;j<12;j++) {
      const a = 0.87+j*0.197;
      const x = Math.sin(a)*s, z = -Math.cos(a);
      const length = 0.91+0.104*Math.sin(j*2.4+s);
      p.pieces.push(sweep([[0.51*x,0.49,0.51*z],[0.685*x,0.12,0.681*z],
        [0.724*x,-0.36,0.712*z+0.054],[0.811*x,-0.667,0.69*z+0.136],
        [0.604*x,-length,0.576*z+0.276]],0.12,0.023,j%3 ? hair : 0xbe854d,
        j%2 ? honey : 0xe1aa6d,0,1.15));
    }
  }
  for (let j=0;j<4;j++) {
    const f = j*0.042;
    p.pieces.push(sweep([[-0.19,0.731,-0.2],[0.023+f,0.586,-0.523],
      [0.369+f,0.391,-0.574],[0.546+f,0.117,-0.472],[0.693+f,-0.432,-0.261]],
      0.083,0.014,j%2 ? hair : 0xc48448,honey));
  }
  return p.mesh(fabric);
}

function dress() {
  const p = new Parts();
  p.add(0x653424,[0,0.97,0],[0.94,0.29,0.99]);
  p.add(blue,[0,1.96,0],[0.39,0.47,0.313]);
  p.add(skin,[0,2.37,0],[0.196,0.24,0.185]);
  p.add(rose,[0,1.77,0],[0.421,0.42,0.346]);
  p.add(gold,[0,1.691,0],[0.446,0.082,0.372]);
  for (const s of [-1,1]) {
    p.add(rose,[s*0.261,2.12,-0.041],[0.091,0.237,0.257],[0,0,-s*0.24]);
    p.add(pink,[s*0.425,2.157,0],[0.222,0.238,0.265],[0,0,-s*0.47]);
    p.pieces.push(sweep([[s*0.427,2.087,-0.071],[s*0.575,1.779,-0.295],
      [s*0.437,1.669,-0.674]],0.145,0.105,blue,0x94cde7));
    p.add(skin,[s*0.415,1.627,-0.703],[0.123,0.122,0.131]);
    p.rod(0x533040,[s*0.58,1.12,-0.18],[s*1.067,0.408,-0.39],0.174,0.139);
    p.add(0x64352b,[s*1.076,0.391,-0.434],[0.165,0.15,0.245]);
    p.add(gold,[s*1.094,0.522,-0.373],[0.157,0.038,0.17]);
    p.add(pink,[s*0.173,1.71,0.363],[0.202,0.124,0.07],[0,0,s*0.25]);
  }
  p.add(gold,[0,1.704,0.436],[0.086,0.086,0.064]);
  for (let layer=0;layer<2;layer++) {
    p.pieces.push(surface(96,18,(u,v,c) => {
      const a = tau*u;
      const pleat = Math.cos(a*14);
      const flare = (layer ? 0.56 : 0.687)+0.048*pleat;
      const r = 0.393+flare*Math.sin(v*1.48);
      c.setHex(v>0.965 ? gold : layer ? pink : rose).multiplyScalar(0.88+0.13*pleat);
      return [r*Math.sin(a),1.68-(layer ? 0.537 : 0.782)*v+0.055*v*Math.cos(7*a),0.94*r*Math.cos(a)];
    }));
  }
  return p.mesh(fabric);
}

export class Rider extends T.Group {
  private readonly face = portrait();
  constructor() {
    super();
    this.face.position.set(0,2.98,-0.04);
    this.add(dress(),this.face);
  }

  pose(time: number, turn: number, boost: number) {
    this.rotation.x = -0.035-boost*0.066;
    this.face.rotation.set(0.02*Math.sin(time*2),turn*0.42,0.03*Math.sin(time*1.7));
  }

  lookAtViewer(angle: number) {
    this.face.rotation.y = angle*0.87;
    this.face.rotation.x = 0.086;
  }
}
