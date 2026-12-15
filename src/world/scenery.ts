import { districtAt, trackAt } from './districts';
import { regionAt } from './regions';
import { wonders, type Wonder } from './wonders';
import { regionIndex } from './terrain';
import { landmarkAt } from './landmarks';
import { roadDistance, bridgeSpans } from './roads';
import { CLOUD_BASE, climateAt } from './climate';
import { caveAt, caveDepth, caveBend, type Cave, TUNNEL } from './discoveries';
import * as THREE from 'three';
import { heightAt, villageAt, cityHeight, isCapital, castleAt, WORLD_SEED } from './terrain';
import { islandsAt, type Island } from './islands';
import { hash01 } from './noise';
import { outcropAt, ROCK_CELL } from './outcrops';
import { CHUNK_SIZE, CHUNK_SEGMENTS } from './chunkData';

const cube = new THREE.BoxGeometry();
const arch = new THREE.CylinderGeometry(1, 1, 1, 16).rotateX(Math.PI / 2);
const stone = new THREE.DodecahedronGeometry(1);
const cloudPuff = new THREE.DodecahedronGeometry(1,1);
const crown = new THREE.IcosahedronGeometry(1);
const mast = new THREE.CylinderGeometry(1, 1, 1, 12);
const spire = new THREE.ConeGeometry(1, 1, 12);
const cliff = new THREE.CylinderGeometry(1, 0.64, 1, 9);
const tooth = new THREE.ConeGeometry(1, 1, 7).rotateX(Math.PI);

// Bake the small pieces into a single chunk-local draw call.
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  private color = new THREE.Color();
  private point = new THREE.Vector3();

  add(shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number,
      w: number, h: number, d: number, yaw = 0, slope = 0) {
    const a = shape.getAttribute('position');
    const idx = shape.index;
    const c = this.color.setHex(color);
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    for (let i = 0; i < (idx?.count ?? a.count); i++) {
      const v = this.point.fromBufferAttribute(a, idx ? idx.getX(i) : i);
      this.positions.push(x + w * v.x * cos + d * v.z * sin, y + h * v.y + slope*d*v.z, z + d * v.z * cos - w * v.x * sin);
      this.colors.push(c.r, c.g, c.b);
    }
  }

  build() {
    if (!this.positions.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

function castle(b: Batch, x: number, y: number, z: number, style: number) {
  const wall = 0xffe6bd, trim = 0xd6aa85, gold = 0xffb83b, glass = 0x354067;
  const roof = [0x4854aa, 0xb6375b, 0x187d87][style];
  const flag = [0xf23a5e, 0xffba32, 0xef6288][style];
  function tower(u: number, v: number, r: number, h: number, banner: boolean) {
    const a = x + u, c = z + v;
    b.add(mast, wall, a, y + h / 2, c, r, h + 1, r);
    for (const level of [1, h - 3, h]) {
      b.add(mast, trim, a, y + level, c, r * 1.09, 1.4, r * 1.09);
    }
    for (let k = 0; k < 6; k++) {
      const t = k * Math.PI / 3;
      const wx = a + Math.sin(t) * r, wz = c + Math.cos(t) * r;
      b.add(cube, glass, wx, y + h - 8, wz, 1.7, 4, 0.5, t);
      b.add(crown, glass, wx, y + h - 6, wz, 1, 1.3, 0.35, t);
    }
    const cap = 2.05 * r;
    b.add(spire, roof, a, y + h + cap / 2, c, r * 1.35, cap, r * 1.35);
    b.add(mast, gold, a, y + h + 0.6, c, r * 1.32, 0.65, r * 1.32);
    const top = y + h + cap;
    b.add(crown, gold, a, top, c, 1.25, 1.6, 1.25);
    if (banner) {
      b.add(mast, gold, a, top + 3, c, 0.25, 7, 0.25);
      b.add(cube, flag, a + 3, top + 4.6, c, 6, 3.5, 0.4);
      b.add(cube, flag, a + 7, top + 3.8, c + 0.45, 3, 3.2, 0.4, -0.3);
    }
  }
  b.add(mast, trim, x, y, z, 48, 2, 48);
  for (const side of [-1, 1]) {
    b.add(cube, wall, x, y + 7, z + side * 25, 60, 13, 4);
    b.add(cube, wall, x + side * 30, y + 7, z, 4, 13, 50);
    for (let i = -5; i <= 5; i++) {
      b.add(cube, wall, x + i * 5, y + 14, z + side * 25, 3, 3, 4);
      b.add(cube, wall, x + side * 30, y + 14, z + i * 4.5, 4, 3, 2.5);
    }
    tower(side * 30, 25, 6, 22, true);
    tower(side * 30, -25, 7, 28, false);
    tower(side * 14, -4, 7, 32 + side * 4, false);
  }
  b.add(cube, wall, x, y + 13, z - 4, 29, 26, 21);
  tower(0, -8, 10, 45, true);
  b.add(cube, glass, x, y + 5, z + 27, 9, 9, 1);
  b.add(arch, glass, x, y + 9, z + 27, 4.5, 4.5, 1.1);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      b.add(cube, trim, x + side * (9 + k * 6), y + 8, z + 27, 1.6, 10, 1.3);
      b.add(cube, glass, x + side * (9 + k * 6), y + 10, z + 27.7, 0.75, 3, 0.3);
    }
    b.add(cube, flag, x + side * 6, y + 21, z + 6.7, 3.5, 9, 0.6);
    b.add(crown, gold, x + side * 6, y + 22, z + 7, 1, 1.6, 0.5);
  }
  b.add(cube, trim, x, y + 1.05, z + 36, 11, 0.2, 18);
}

const tile = new THREE.CylinderGeometry(0.22, 1, 1, 4).rotateY(Math.PI / 4);

function capital(b: Batch, x: number, z: number) {
  const roofs = [0xb34434, 0xd4623d, 0x973942, 0xdb814a, 0x34647c];
  const stonework = [0xf3c28f, 0xffdea5, 0xe4a677, 0xffe7bd];
  // Concentric streets leave eight radial avenues up to the keep.
  for (let ring = 0; ring < 8; ring++) {
    const radius = 139 + ring * 25;
    const count = (ring + 5) * 8;
    const floor = cityHeight(radius);

    for (let k = 0; k < count; k++) {
      if (k % (ring + 5) === 0) continue;
      const rand = (n: number) => hash01(ring, k, WORLD_SEED + 131 + n);
      const a = (k + rand(6) * 0.18 - 0.09) * Math.PI * 2 / count;
      const u = Math.sin(a), v = Math.cos(a);
      const lot = radius + rand(7) * 5 - 2.5;
      const px = x + u * lot, pz = z + v * lot;
      const h = 9 + Math.floor(rand(0) * 4) * 4;
      const w = 13 + rand(1) * 5, d = 11 + rand(2) * 7;
      const roof = roofs[Math.floor(rand(3) * roofs.length)];
      b.add(cube, stonework[Math.floor(rand(4) * 4)], px, floor + h / 2 - 4, pz, w, h + 8, d, a);
      b.add(tile, roof, px, floor + h + 3, pz, (w + 2) * 0.71, 7, (d + 2) * 0.71, a);
      if (rand(5) > 0.45) b.add(cube, 0xb87859, px + 4 * v, floor + h + 5, pz - 4 * u, 2, 8, 2, a);
      for (const side of [-1, 1]) {
        b.add(cube, 0x534059, px + u * d / 2 + side * v * 3.5, floor + h - 4, pz + v * d / 2 - side * u * 3.5, 2, 4, 0.45, a);
      }
    }
  }
  // The outer curtain wall and watchtowers run the full circumference.
  for (let k = 0; k < 40; k++) {
    const a = k * Math.PI / 20, m = a + Math.PI / 40;
    const px = x + 340 * Math.sin(a), pz = z + 340 * Math.cos(a);
    b.add(cube, 0xe9bb8e, x + 339 * Math.sin(m), 26, z + 339 * Math.cos(m), 54, 26, 7, m);
    for (let j = 0; j < 8; j++) {
      const t = a + j * Math.PI / 160;
      b.add(cube, 0xffdaaa, x + 339 * Math.sin(t), 40, z + 339 * Math.cos(t), 4, 3, 6, t);
    }
    b.add(mast, 0xf4d2a0, px, 30, pz, 8, 37, 8);
    b.add(mast, 0xc18c6b, px, 47, pz, 9, 3, 9);
    b.add(spire, 0x335477, px, 56, pz, 10, 16, 10);
    if (k % 5 === 0) b.add(arch, 0x4f3940, px, 23, pz, 6, 11, 17, a);
  }
}

function island(b: Batch, rock: Island, x: number, z: number) {
  const { radius: r, y, seed } = rock;
  const rand = (k: number) => hash01(seed, k, WORLD_SEED);
  const depth = r * (0.55 + 0.5 * rand(101));
  b.add(cliff, 0x69617c, x, y - depth * 0.5, z, r, depth, r);
  b.add(tooth, 0x524f70, x, y - depth * 1.25, z, r * 0.71, depth * 0.8, r * 0.71);
  b.add(cliff, 0x61a949, x, y, z, r * 1.02, 0.12 * r, r * 1.02);
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, u = Math.cos(a), v = Math.sin(a);
    const h = depth * (0.25 + rand(k) * 0.53);
    const px = x + u * r * 0.74, pz = z + v * r * 0.74;
    b.add(stone, k % 2 ? 0x796c86 : 0x918398, px, y - h * 0.86, pz, r * 0.29, h, r * 0.29, a);
    b.add(stone, k % 2 ? 0x85c951 : 0x57aa51, px, y + 1, pz, r * 0.32, r * 0.14, r * 0.32);
    if (k % 3) {
      b.add(tooth, 0x257966, x + u * r, y - h * 0.52, z + v * r, 1.8, h * 1.2, 1.8);
    }
    const tx = x + u * r * rand(20 + k) * 0.77, tz = z + v * r * rand(40 + k) * 0.77;
    const size = 4 + rand(60 + k) * 5;
    b.add(mast, 0x765047, tx, y + size, tz, 1, size * 2, 1);
    b.add(stone, seed % 3 === 0 ? 0xff91ac : k % 2 ? 0x238675 : 0x46ae65, tx, y + 2 * size, tz, size, size * 1.2, size);
  }
}

// Closed annular cross sections. Every station has a real opening through
// the mesh, so either mouth is visible from the opposite side.
// The same centre line drives the mesh, crystals, and flight assistance.
function windingCave(b:Batch,c:Cave,x:number,z:number){
  const length=caveDepth(c),amber=c.style==='amber';
  const rings=amber?18:48, sides=40;
  const rand=(i:number)=>hash01(c.seed,i,912);
  const inside:THREE.Vector3[][]=[],outside:THREE.Vector3[][]=[];
  const panel=(a:THREE.Vector3,b1:THREE.Vector3,d:THREE.Vector3,e:THREE.Vector3,color:number,t:number)=>{
    const tint=new THREE.Color(color).multiplyScalar(t);
    for(const p of [a,b1,d,b1,e,d]){
      b.positions.push(p.x,p.y,p.z);
      b.colors.push(tint.r,tint.g,tint.b);
    }
  };
  for(let i=0;i<=rings;i++){
    const dz=length*(1-2*i/rings),cx=x+caveBend(c,dz);
    const inner=[],outer=[];
    for(let j=0;j<sides;j++){
      const a=j*Math.PI*2/sides,u=Math.cos(a),v=Math.sin(a);
      const r=74+rand(i*sides+j)*6+19*Math.exp(-Math.min(i,rings-i));
      inner.push(new THREE.Vector3(cx+r*u,c.y+r*v,z+dz));
      const f=0.86+rand(i*sides+j+5000)*0.19;
      outer.push(new THREE.Vector3(cx+f*u*(amber?229:180),c.y+f*v*(amber?171:140),z+dz));
    }
    inside.push(inner);outside.push(outer);
    if(i%2===0){
      for(const side of [-1,1]){
        const h=rand(7800+i+side)*53;
        b.add(tooth,amber?0xa65c36:0x564a78,cx+side*104,c.y-115,z+dz,23,95+h,25);
        b.add(stone,amber?0xc37742:0x447768,cx+side*62,c.y+118,z+dz,61,32,47);
        for(let k=0;k<4;k++){
          const a=rand(i*4+k+8200)*1.7-0.85;
          b.add(crown,amber?(k%2?0xffce4b:0xff8131):(k%2?0x35ebee:0xbd9cff),
            cx+side*73*Math.cos(a),c.y+73*Math.sin(a),z+dz-4*k,6,9,6);
        }
      }
    }
  }
  for(let i=0;i<=rings;i++) for(let j=0;j<sides;j++){
    const k=(j+1)%sides,t=0.73+rand(i*sides+j+3500)*0.5;
    const a=inside[i],o=outside[i];
    if(i<rings){
      const n=inside[i+1],p=outside[i+1];
      panel(a[j],a[k],n[j],n[k],amber?0x965133:0x48427c,t);
      panel(o[j],p[j],o[k],p[k],amber?0xa96235:0x716687,t);
    }
    if(i===0) panel(a[j],o[j],a[k],o[k],amber?0xe3a25b:0x9b91ac,t);
    if(i===rings) panel(a[j],a[k],o[j],o[k],amber?0xe3a25b:0x9b91ac,t);
  }
}

function skyCave(b: Batch, c: Cave, x: number, z: number) {
  if(c.style) return windingCave(b,c,x,z);
  const rand = (k: number) => hash01(k,c.seed,WORLD_SEED);
  const { bore, width, height, halfLength: depth } = TUNNEL;
  const stations = [
    [width*0.78,height*0.76,depth*0.89], [121,103,depth], [89,84,depth],
    [bore,bore,depth*0.83], [bore+6,bore,depth*0.51], [bore,bore+7,depth*0.19],
    [bore+3,bore,-depth*0.24], [bore,bore+4,-depth*0.62], [bore,bore,-depth*0.87],
    [98,91,-depth], [width*0.77,height*0.8,-depth*0.91],
    [width,height,-depth*0.59], [width,height,0], [width,height,depth*0.56]
  ];
  const palette = [0x88798c,0xa498a2,0x625774,0x4c4367,0x413d64,0x4b476f,0x514567,
    0x5a506d,0x7a708e,0xa695a4,0x86768e,0x766986,0x695c7a,0x726580];
  const count = 44;
  const loops = stations.map(([rx,ry,dz], j) => Array.from({length:count},(_,i) => {
    const a = i*Math.PI*2/count;
    const off = rand(j*count+i)-0.5;
    const inner = j>=2 && j<=9;
    const f = 1 + (inner ? 0.085 : 0.13)*off + (inner ? 0.03 : 0.064)*Math.cos(5*a);
    const py = ry*f*Math.sin(a);
    return new THREE.Vector3(x+rx*f*Math.cos(a), c.y+py, z+dz+off*15);
  }));
  for (let j=0; j<loops.length; j++) {
    const row = loops[j], next = loops[(j+1)%loops.length];
    for (let i=0; i<count; i++) {
      const a = row[i], d = next[i], e = row[(i+1)%count], f = next[(i+1)%count];
      const green = a.y>c.y+99 && (j>=10 || j===0);
      const color = new THREE.Color(green ? 0x669957 : palette[j]).multiplyScalar(0.74+rand(801+j*count+i)*0.48);
      for (const v of [a,e,d,e,f,d]) {
        b.positions.push(v.x,v.y,v.z);
        b.colors.push(color.r,color.g,color.b);
      }
    }
  }
  for (let i=0; i<64; i++) {
    const a = i*Math.PI/32;
    const u = Math.cos(a), v = Math.sin(a);
    // Outcrops, dripping roots and pale hanging stone on both rims.
    const px = x+u*159, py = c.y+v*109;
    const pz = z + (i%2 ? 1 : -1)*121;
    const size = 12+rand(2010+i)*22;
    b.add(stone, v>0.8 ? 0x78ad56 : 0x82748b,px,py,pz,size,size*0.61,size*0.7,a);
    if (v < -0.4) b.add(tooth,0x5d526f,px,py-15,pz,13,35+rand(i+2400)*48,15);
    if (Math.abs(u)>0.76) b.add(tooth,0x306e55,px,py-24,pz+Math.sign(pz-z)*12,4,52+rand(i+2300)*51,4);
  }
  // Crystal banks follow both walls and leave a wide clear centre.
  for (let k=0; k<38; k++) {
    const side = k%2 ? 1 : -1;
    const a = (rand(3000+k)-0.5)*2.2;
    const dz = (rand(3200+k)-0.5)*depth*1.89;
    for (let j=0; j<3; j++) {
      const size = 3+5*rand(3500+k*3+j);
      const gem = new THREE.Color([0x56efec,0x9bcfff,0xd995ff][j]).multiplyScalar(2.3);
      const start = b.colors.length;
      b.add(crown,0xffffff,x+side*68*Math.cos(a),c.y+68*Math.sin(a),z+dz+j*4,size,1.64*size,size*0.72);
      for (let n=start; n<b.colors.length; n+=3) gem.toArray(b.colors,n);
    }
  }
  // Weathered buttresses break up the outline beyond the mouths.
  for (let k=0; k<26; k++) {
    const side = k%2 ? 1 : -1;
    const px = x+side*(145+rand(5200+k)*47);
    const pz = z+(rand(5300+k)-0.5)*186;
    const h = 51+rand(5400+k)*66;
    b.add(stone, k%3 ? 0x80758b : 0x665d74,px,c.y+4,pz,48,h,49,k);
    b.add(stone,0x5d9b54,px,c.y+h*0.88,pz,43,14,47,k);
    b.add(spire,0x317958,px,c.y+h*0.88+16,pz,10,30,10);
  }
  for (let k=0; k<45; k++) {
    const px = x+(rand(4400+k)-0.5)*208, pz = z+(rand(4600+k)-0.5)*142;
    const py = c.y+height-14;
    const h = 14+rand(4800+k)*19;
    b.add(stone,0x6ea454,px,py,pz,36,17,32);
    b.add(spire,k%2 ? 0x256754 : 0x338258,px,py+h*0.67,pz,9,h,9);
  }
  for (const side of [-1,1]) {
    const px = x + 151*side;
    b.add(stone,0x5c9750,px,c.y+78,z+136,35,11,25);
  }
}

// The sail bows out between its two spars. Both sides are visible from above.
export function sailboatGeometry(style: number) {
  const b = new Batch();
  const stripe = [0xe54840,0x2976ab,0x1a9a88,0xf09730][style];
  const cream = 0xfff2cd;
  b.add(cliff,0x743c27,0,0.95,0,5.4,4.4,14);
  b.add(mast,0xf1aa4c,0,3.14,0,5.48,0.58,14.08);
  b.add(mast,0xae6239,0,3.51,0,4.94,0.31,13.5);
  b.add(cube,cream,0,4.76,6.5,5.6,2.45,4.6);
  b.add(cube,stripe,0,6.1,6.5,6.1,0.65,5);
  b.add(mast,0x653826,0,15,0,0.29,26,0.29);
  b.add(cube,0x774325,0,6.8,5.4,0.35,0.3,11.4);
  for (let k=0;k<2;k++) {
    const side = k ? -1 : 1;
    const point = (u: number,v: number) => {
      const w = (1-v)*u;
      return new THREE.Vector3(3.6*w*(1-u)+1.1*w, 7+v*(k ? 16 : 19), side*(0.24+11*w));
    };
    for (let i=0;i<6;i++) for (let j=0;j<8;j++) {
      const a=point(i/6,j/8), d=point((i+1)/6,j/8);
      const e=point(i/6,(j+1)/8), f=point((i+1)/6,(j+1)/8);
      const color = new THREE.Color((k ? j===1 : j%3===0) ? stripe : cream);
      for (const v of [a,d,e,e,d,f,a,e,d,e,f,d]) {
        b.positions.push(v.x,v.y,v.z);
        b.colors.push(color.r,color.g,color.b);
      }
    }
  }
  b.add(cube,stripe,0,27,2.12,0.24,1.94,4.36);
  for (const side of [-1,1]) {
    b.add(stone,0xace8ee,side*5.3,0.19,0,0.57,0.19,9.7,0.05*side);
    for (let k=0;k<4;k++) b.add(crown,0x2d3945,side*4.83,2.1,k*3-4.5,0.45,0.51,0.52);
  }
  return b.build()!;
}

export function millRotor() {
  const b = new Batch();
  for (let k=0;k<4;k++) {
    const a = k*Math.PI/2+0.52;
    const blade = cube.clone().scale(4,15,0.9).translate(0,10,0).rotateZ(a);
    b.add(blade,0xffdf9f,0,0,0,1,1,1);
    const beam = cube.clone().scale(0.92,18,1).translate(1.7,9,0).rotateZ(a);
    b.add(beam,0x72442e,0,0,0.5,1,1,1);
  }
  return b.build()!;
}

function village(b: Batch, x: number, y: number, z: number, seed: number) {
  const random = (n: number) => hash01(n,seed,WORLD_SEED);
  for (let k=0;k<6;k++) {
    const a = k*Math.PI/3;
    b.add(cube,0xd4af78,x+Math.sin(a)*48,y+0.17+k*0.012,z+Math.cos(a)*48,5,0.12,94,a);
  }
  for (let k=0;k<18;k++) {
    const a = k*2.4, r = 36+3.3*k;
    const px = x+Math.sin(a)*r, pz = z+Math.cos(a)*r;
    const h = 6+5*random(k);
    b.add(cube,0xffe2ae,px,y+h/2,pz,13,h,11,a);
    b.add(tile,[0xa94637,0x386e71,0xe08142][k%3],px,y+h+2.4,pz,11,6,9.5,a);
    b.add(cube,0x845a47,px+Math.cos(a)*4,y+h+3,pz-Math.sin(a)*4,2,8,2,a);
    b.add(cube,0x5e413b,px+Math.sin(a)*5.5,y+2.5,pz+Math.cos(a)*5.5,3,5,1,a);
    for (const side of [-1,1]) b.add(cube,0x447182,px+Math.sin(a)*5.56+side*4*Math.cos(a),
      y+4,pz+Math.cos(a)*5.56-side*4*Math.sin(a),2,2.4,0.4,a);
    if (k%2) {
      b.add(mast,0x714531,px+11,y+3,pz,0.8,7,0.8);
      b.add(stone,k%3 ? 0xff9fa8 : 0x84bc47,px+11,y+8,pz,5,6,5);
    }
  }
  // A limewashed mill, wheat strips and a little plaza.
  b.add(mast,0xd1ae7c,x,y+0.14,z,26,0.3,26);
  b.add(cliff,0xffedbe,x,y+15,z,7,30,10);
  b.add(spire,0xad4334,x,y+35,z,10,12,10);
  b.add(stone,0x874435,x,y+24,z+10,3,3,3);
  for (const side of [-1,1]) for (let i=0; i<10; i++) {
    b.add(cube,i%2 ? 0xe8ac43 : 0xfad376,x-42+i*9,y+0.42,z+side*99,8,1,16);
  }
}

function desertPlants(batch: Batch, x:number, z:number) {
  const site=landmarkAt(x,z);
  for (let i=0;i<17;i++) {
    const rand=(n:number)=>hash01(x,z,WORLD_SEED+2400+i*11+n);
    const u=12+rand(0)*232,v=12+rand(1)*232;
    const wx=x+u, wz=z+v;
    if((site?.kind==='camp'||site?.kind==='dwelling') && Math.hypot(wx-site.x,wz-site.z)<66) continue;
    if (!districtAt(wx,wz) && trackAt(wx,wz)>1.35 && regionAt(wx,wz)==='desert') {
      const y=heightAt(wx,wz);
      if (y<4 || roadDistance(wx,wz)<22 || villageAt(wx,wz)) continue;
      if (Math.abs(y-heightAt(wx+4,wz))>2 || Math.abs(y-heightAt(wx,wz+4))>2) continue;
      const keep=castleAt(wx,wz);
      if (keep && Math.hypot(keep.x-wx,keep.z-wz)<73) continue;
      const size=0.56+rand(2)*0.64;
      if (rand(3)<0.42) {
        for (let j=0;j<3;j++) batch.add(stone,j ? 0xbf5e38 : 0xd07342,
          u+rand(4+j)*5,y-1,v+rand(7+j)*5,6*size,4*size,5*size,j);
        continue;
      }
      const color=rand(4)<0.5 ? 0x37866b : 0x538949;
      batch.add(mast,color,u,y+2.75*size,v,0.86*size,8*size,0.86*size);
      batch.add(stone,color,u,y+6.75*size,v,size,size,size);
      for (const side of [-1,1]) {
        const arm=side*2.3*size;
        const base=y+(side>0 ? 2.3 : 3.6)*size;
        batch.add(cube,color,u+arm/2,base,v,2.9*size,1.12*size,1.12*size);
        batch.add(mast,color,u+arm,base+1.01*size,v,0.64*size,3*size,0.64*size);
        batch.add(stone,side===1 ? 0xff5c6e : color,u+arm,base+2.54*size,v,0.74*size,0.68*size,0.74*size);
      }
    }
  }
}

function bridges(b:Batch,x:number,z:number) {
  for(const {mx,mz,dx,dz,start,end} of bridgeSpans(x,z,CHUNK_SIZE)) {
    const len=Math.hypot(dx,dz), yaw=Math.atan2(dx,dz), slope=(end-start)/len;
    const u=mx-x,v=mz-z,y=(start+end)/2;
    b.add(cube,0x925541,u,y-0.9,v,20,2.2,len+1.2,yaw,slope);
    for(const s of [-1,1]) {
      const px=u+s*9*dz/len,pz=v-s*9*dx/len;
      b.add(cube,0xe0bc8d,px,y+1.3,pz,1.6,2.4,len+1.4,yaw,slope);
      b.add(mast,0x80636a,px,y-8,pz,2,23,2);
      b.add(stone,0xffcd5b,px,y+4,pz,1.65,2.2,1.65);
    }
  }
}

function canopyVillage(b:Batch,x:number,z:number) {
  const trees=wonders(regionIndex(x),regionIndex(z)).filter(w=>w.kind==='tree');
  if(trees.length<2) return;
  const deck=(w:Wonder)=>w.y+114*(w.scale??1);
  trees.forEach((w,index)=>{
    const u=w.x-x,v=w.z-z,s=w.scale??1,y=deck(w);
    if(u<0||v<0||u>=CHUNK_SIZE||v>=CHUNK_SIZE) return;
    b.add(cliff,0x723840,u,y-7*s,v,73*s,13*s,73*s);
    b.add(mast,0xe2a55e,u,y,v,74*s,3*s,74*s);
    for(let k=0;k<6;k++) {
      const a=k*Math.PI/3,px=u+55*s*Math.sin(a),pz=v+55*s*Math.cos(a);
      const roof=[0xb33858,0x147a87,0x6435a3][(k+index)%3];
      b.add(mast,0xffcb88,px,y+11*s,pz,11*s,21*s,11*s);
      b.add(spire,roof,px,y+32*s,pz,17*s,27*s,17*s);
      b.add(stone,0xffde65,px,y+46*s,pz,2*s,4*s,2*s);
      for(let j=-1;j<=1;j++){
        const angle=a+j*0.95;
        const wx=px+11*s*Math.sin(angle),wz=pz+11*s*Math.cos(angle);
        b.add(cube,0x63364d,wx,y+11*s,wz,6*s,10*s,1.4*s,angle);
        b.add(cube,0xffeb72,wx,y+11*s,wz,4*s,7*s,2*s,angle);
      }
    }
    for(let k=0;k<35;k++){
      const a=k*0.18,r=(46+0.5*k)*s;
      b.add(cube,0xcc8144,u+Math.sin(a)*r,y+(k-35)*2.6*s,v+Math.cos(a)*r,12*s,2*s,17*s,a);
    }
    if(!index) return;
    const prev=trees[index-1],dx=prev.x-w.x,dz=prev.z-w.z;
    const len=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
    const from=69*s, to=len-69*(prev.scale??1), n=Math.ceil((to-from)/7);
    const level=(t:number)=>y+(deck(prev)-y)*t-68*t*(1-t);
    for(let k=0;k<n;k++){
      const d=from+(to-from)*(k+0.5)/n;
      const px=u+dx*d/len,pz=v+dz*d/len,py=level((k+0.5)/n);
      const width=(to-from)/n,slope=(level((k+1)/n)-level(k/n))/width;
      b.add(cube,k%2?0xbb7443:0xd99b58,px,py,pz,13,1.6,width-0.18,yaw,slope);
      for(const side of [-1,1]){
        const rx=px+side*6*dz/len,rz=pz-side*6*dx/len;
        b.add(cube,0x743e38,rx,py+6,rz,0.85,1,width+0.3,yaw,slope);
        if(k%3===0) {
          b.add(cube,0x60364a,rx,py+3,rz,1,9,1);
          b.add(crown,0xffdc48,rx,py+8,rz,1.7,2.5,1.7);
        }
      }
    }
  });
}

const pyramid=new THREE.ConeGeometry(1,1,4).rotateY(Math.PI/4);
// Each shard grows along a tilted axis. Uneven shoulders split the light
// into triangular facets, with dark roots and luminous tips.
function geode(b:Batch,x:number,z:number,site:NonNullable<ReturnType<typeof landmarkAt>>) {
  const seed=site.seed ^ Math.floor(site.x);
  const alpine=regionAt(site.x,site.z)==='alpine';
  const rand=(i:number)=>hash01(seed,i,1471);
  const palettes=alpine ? [[0x24367a,0x54caff,0xecffff],[0x473f9d,0x97acff,0xeefaff]] :
    [[0x341266,0xac43ff,0xffcaef],[0x112a72,0x00d5cd,0xb8fff4],[0x271060,0x456ffe,0x91f6ff]];
  const V=THREE.Vector3;
  for(let i=0;i<30;i++){
    const angle=i*2.39996+rand(0)*6.28;
    const dx=Math.sin(angle),dz=Math.cos(angle);
    const d=i===0?0:Math.sqrt(i/30);
    const r=d*13;
    const y=heightAt(site.x+dx*r,site.z+dz*r);
    const h=Math.min(site.top-y+1,(1-d*0.86)*(16+rand(10+i)*7));
    if(h<2) continue;
    const width=1.45+0.16*h;
    const origin=new V(x+dx*r,y-1.8,z+dz*r);
    const axis=new V(dx*(1.65+8.8*d),h,dz*(1.65+8.8*d));
    const tangent=new V(dz,0,-dx),radial=tangent.clone().cross(axis).normalize();
    const [root,body,tip]=palettes[Math.floor(rand(50+i)*palettes.length)].map(c=>new THREE.Color(c));
    const point=(j:number,t:number,w:number)=>{
      const a=j*Math.PI/3+angle;
      return origin.clone().addScaledVector(axis,t)
        .addScaledVector(tangent,width*w*Math.sin(a)).addScaledVector(radial,width*w*Math.cos(a));
    };
    const base=[],shoulder=[];
    for(let j=0;j<6;j++){
      base.push(point(j,0,0.69));
      shoulder.push(point(j,0.58+0.24*rand(100+6*i+j),1));
    }
    const peak=point(1,1,0.3);
    for(let j=0;j<6;j++){
      const next=(j+1)%6;
      const shade=0.46+rand(300+i*6+j)*1.12;
      const bright=body.clone().lerp(tip,0.12).multiplyScalar(shade);
      const vertex=(p:THREE.Vector3,c:THREE.Color)=>{
        b.positions.push(p.x,p.y,p.z);
        b.colors.push(c.r,c.g,c.b);
      };
      vertex(base[j],root); vertex(base[next],root); vertex(shoulder[j],bright);
      vertex(shoulder[j],bright); vertex(base[next],root); vertex(shoulder[next],bright);
      vertex(shoulder[j],body); vertex(shoulder[next],bright);
      vertex(peak,tip.clone().multiplyScalar(2.4*shade));
    }
    b.add(stone,alpine?0x778dc4:0x42336d,origin.x,y-0.4,origin.z,3.3,2.2,3.3,angle);
  }
}

export function balloonGeometry(style:number){
  const b=new Batch();
  const [paint,accent]=[[0xe93251,0xff9d26],[0x008993,0x3adcc0],[0x7631af,0xf06dbb],[0xf47c26,0xffce43]][style];
  const profile=[[5,-28],[9,-21],[16,-12],[20,-3],[20,6],[17,14],[11,20],[5,23],[0,24]];
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const panel=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),3,a,Math.PI/6);
    b.add(panel,i%3===0?0xffedb6:i%3===1?paint:accent,0,0,0,1,1,1);
    panel.dispose();
  }
  b.add(mast,paint,0,-27,0,5.7,3,5.7);
  for(const px of [-4,4]) for(const pz of [-4,4])
    b.add(cube,0x51334a,px,-32,pz,0.6,11,0.6);
  b.add(crown,0xffbf38,0,-30,0,1.8,4,1.8);
  b.add(cube,0x98502c,0,-39,0,10,7,10);
  b.add(cube,0xe3a557,0,-36,0,11,1.6,11);
  return b.build()!;
}

// Dark broken faces near the soil, sun-bleached planes above, and a few
// patches of moss or snow on upward-facing facets.
const rockColors={
  meadow:[0x635e59,0xaaa191], desert:[0x934526,0xd8965c],
  alpine:[0x45465a,0x9096a4],volcano:[0x251c2c,0x644049],
};
function outcrops(b:Batch,x:number,z:number) {
  for(let i=0;i<CHUNK_SIZE;i+=ROCK_CELL) for(let j=0;j<CHUNK_SIZE;j+=ROCK_CELL){
    const group=outcropAt(x+i,z+j);
    if(!group) continue;
    const [dark,light]=rockColors[group.zone];
    for(const rock of group.rocks){
      const {w,rise,depth,tint,yaw}=rock;
      const start=b.positions.length;
      const color=new THREE.Color(dark).lerp(new THREE.Color(light),0.28+0.57*tint);
      b.add(stone,color.getHex(),rock.x-x,rock.y,rock.z-z,w,rise,depth,yaw);
      for(let n=start;n<b.positions.length;n+=9){
        const top=(b.positions[n+1]+b.positions[n+4]+b.positions[n+7])/3-rock.y;
        const face=color.clone().multiplyScalar(0.8+0.38*top/rise);
        if(top>0.42*rise){
          if(group.zone==='alpine' && rock.y>420) face.setHex(0xe7f2ff);
          if(group.zone==='meadow' && tint>0.53) face.lerp(new THREE.Color(0x729043),0.68);
        }
        for(let p=n;p<n+9;p+=3){
          const h=b.positions[p+1]-rock.y;
          b.positions[p]+=h*(tint-0.5)*0.55;
          b.positions[p+1]=rock.y+Math.min(h,rise*(0.62+tint*0.34));
          face.toArray(b.colors,p);
        }
      }
    }
  }
}

// Sample the same two triangles as the ground mesh so even short stems
// meet the grass on slopes.
function grassHeight(x:number,z:number) {
  const cell=CHUNK_SIZE/CHUNK_SEGMENTS;
  const u=Math.floor(x/cell)*cell,v=Math.floor(z/cell)*cell;
  const a=(x-u)/cell,c=(z-v)/cell;
  const left=heightAt(u+cell,v),right=heightAt(u,v+cell);
  return a+c<=1 ? heightAt(u,v)*(1-a-c)+left*a+right*c :
    heightAt(u+cell,v+cell)*(a+c-1)+left*(1-c)+right*(1-a);
}

const stem=new THREE.CylinderGeometry(0.7,1,1,5);
const cap=new THREE.SphereGeometry(1,8,3,0,Math.PI*2,0,Math.PI/2);
const petal=new THREE.CircleGeometry(1,5).rotateX(-Math.PI/2);
function groundCover(b:Batch,x:number,z:number,site:NonNullable<ReturnType<typeof landmarkAt>>){
  const flowers=site.kind==='flowers';
  const rand=(k:number)=>hash01(site.seed,k,711);
  const colors=[0xffedbb,0xffc629,0xe88bbb,0x9486ef];
  for(let j=0;j<(flowers?14:8);j++){
    const a=j*2.4,r=9+rand(j)*33;
    const cx=site.x+r*Math.sin(a),cz=site.z+r*Math.cos(a);
    const shade=colors[Math.floor(rand(j+20)*colors.length)];
    for(let i=0;i<(flowers?19:8);i++){
      const k=100+j*100+i*4;
      const d=Math.sqrt(rand(k))*(flowers?10:4.5),angle=rand(k+1)*Math.PI*2;
      const wx=cx+d*Math.sin(angle),wz=cz+d*Math.cos(angle);
      const h=grassHeight(wx,wz);
      if(h<1 || regionAt(wx,wz)!=='meadow') continue;
      const px=wx-x,pz=wz-z,s=0.5+rand(k+2)*0.5;
      if(flowers){
        b.add(cube,0x417638,px,h+0.71*s,pz,0.095*s,1.5*s,0.095*s);
        for(let p=0;p<5;p++){
          const t=p*1.25664+angle;
          b.add(petal,shade,px+0.31*s*Math.sin(t),h+1.45*s,pz+0.31*s*Math.cos(t),0.24*s,1,0.36*s,t);
        }
        b.add(crown,0xffa82b,px,h+1.48*s,pz,0.21*s,0.13*s,0.21*s);
      } else {
        b.add(stem,0xe2c295,px,h+0.36*s,pz,0.2*s,0.8*s,0.2*s);
        b.add(cap,j%3?0xb84a23:0x884325,px,h+0.69*s,pz,0.79*s,0.55*s,0.79*s,angle);
      }
    }
  }
}

// Build in a local frame along the contour. Towers and piers share a
// level spring line, but their footings reach the hillside independently.
function ruin(b:Batch,site:NonNullable<ReturnType<typeof landmarkAt>>,x:number,z:number){
  const {kind,seed,y}=site;
  const rand=(k:number)=>hash01(seed,k,3221);
  const dry=regionAt(site.x,site.z)==='desert';
  const palette=dry?[0xae724d,0xd69b66,0xc18a60,0xebbf85]:[0x696866,0x969181,0x817e79,0xbeb39f];
  const [shadow,wall,,trim]=palette;
  const dx=heightAt(site.x+22,site.z)-heightAt(site.x-22,site.z);
  const dz=heightAt(site.x,site.z+22)-heightAt(site.x,site.z-22);
  const yaw=Math.atan2(dx,dz)+0.34*(rand(0)-0.5);
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const ground=(u:number,v:number)=>heightAt(site.x+u*cos+v*sin,site.z+v*cos-u*sin)-y;
  const first=b.positions.length;
  let block=60;
  const shade=()=>palette[Math.floor(rand(block++)*3)];
  function stonework(u:number,v:number,top:number,w:number,d:number,angle=0){
    const base=ground(u,v)-4;
    if(top<=base) return;
    b.add(cube,wall,u,(top+base)/2,v,w,top-base,d,angle);
    b.add(cube,shade(),u,top-0.75,v,w+0.35,1.5,d+0.35,angle);
    if(!dry && rand(block++)<0.48){
      b.add(stone,0x596b36,u,top,v,w*0.58,0.83,d*0.53,angle);
      for(let j=0;j<4;j++)
        b.add(crown,0x455e34,u+Math.cos(angle)*j*0.46,top-j*1.3,v+d*0.49,1.35,2.3,0.98);
    }
  }
  function archway(u:number,v:number,h:number,r:number,rise:number,depth:number,broken=false,angle=0){
    const along=Math.cos(angle),across=-Math.sin(angle);
    for(const side of [-1,1]){
      const len=broken?(side===1?0:5):8;
      for(let k=0;k<len;k++){
        const t=k/8,t2=(k+1)/8;
        const offset=(f:number)=>r*Math.cos(f*Math.PI/2);
        const level=(f:number)=>h+rise*(Math.sin(f*Math.PI/2)*0.65+f*0.35);
        const a=offset(t),c=offset(t2),p=level(t),q=level(t2);
        const mid=side*(a+c)/2;
        const start=b.positions.length;
        b.add(cube,k%3?trim:wall,0,0,0,Math.hypot(c-a,q-p)+0.28,2.3,depth);
        const tilt=Math.atan2(-side*(q-p),a-c);
        for(let n=start;n<b.positions.length;n+=3){
          const X=b.positions[n],Y=b.positions[n+1],Z=b.positions[n+2];
          const U=mid+X*Math.cos(tilt)-Y*Math.sin(tilt);
          b.positions[n]=u+U*along-Z*across;
          b.positions[n+1]=(p+q)/2+X*Math.sin(tilt)+Y*Math.cos(tilt);
          b.positions[n+2]=v+U*across+Z*along;
        }
      }
    }
  }
  if(kind==='aqueduct'){
    for(let k=-2;k<=2;k++){
      const u=19*k,top=k===2?7:15;
      stonework(u,0,top,5,7);
      b.add(cube,trim,u,top,0,6.5,2,8);
      if(k<2) archway(u+9.5,0,15,9.5,9,6,k===1);
      if(k<1){
        b.add(cube,wall,u+9.5,24.6,0,19.2,3,7);
        for(const side of [-1,1]) b.add(cube,trim,u+9.5,26.4,side*3,19.2,1,1);
        b.add(cube,wall,u,20,0,5,9,6);
      }
    }
    b.add(cube,wall,19,20,0,5,9,6);
  } else if(kind==='abbey'){
    // Surviving chancel, tall lancet windows and two broken side aisles.
    for(let k=-1;k<=1;k++){
      archway(k*10,-16,17,5,10,3.5);
      stonework(k*10-5,-16,18,3,4);
      b.add(cube,trim,k*10,10,-16,0.75,20,1.2);
    }
    stonework(15,-16,18,3,4);
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        const v=-16+12*j;
        const h=j<2?15:5+rand(j+side+12)*8;
        stonework(side*15,v,h,4,5);
        stonework(side*18,v,h*0.6,3,5);
        if(j<2) archway(side*15,v+6,15,6,7,3,j===1,Math.PI/2);
        if(j<3) stonework(side*15,v+6,4,3,12);
      }
      stonework(side*11,20,7+4*side,9,4);
      stonework(side*16,-17,side===1?34:28,5,6);
    }
    stonework(0,-16,5,29,4);
    stonework(0,-10,2,12,4);
  } else if(kind==='colonnade'){
    for(const side of [-1,1]) for(let k=0;k<6;k++){
      const u=k*11-27.5,v=side*10,h=k<3?19:3+rand(8+k+side)*12;
      const base=ground(u,v)-3;
      if(base>=h) continue;
      b.add(mast,wall,u,(base+h)/2,v,2.7,h-base,2.7);
      b.add(cube,trim,u,h,v,6.7,2,6.7);
      if(k<2) b.add(cube,shadow,u+5.5,h+2.5,v,11.2,3,5);
    }
  } else {
    const gate=kind==='gatehouse';
    for(const side of gate?[-1,1]:[0]){
      const u=side*16,r=gate?8:14;
      const high=gate?29:43;
      for(let i=0;i<18;i++){
        const a=i*Math.PI/9;
        const h=high-3*Math.floor(rand(30+i)*3)-Math.max(0,Math.cos(a+0.8))*high*0.66;
        const px=u+r*Math.sin(a),pz=r*Math.cos(a);
        if(i===0 || i===1) continue;
        const slit=i%4===0 && h>23;
        stonework(px,pz,slit?17:h,r*0.38,4,a);
        if(slit){
          for(const sign of [-1,1]){
            const offset=sign*r*0.15;
            b.add(cube,shadow,px+offset*Math.cos(a),20,pz-offset*Math.sin(a),r*0.1,6,4,a);
          }
          b.add(cube,wall,px,(23+h)/2,pz,r*0.38,h-23,4,a);
          b.add(cube,trim,px,23,pz,r*0.4,1.4,4.5,a);
        }
        if(h>25 && !dry && rand(120+i)<0.5){
          for(let j=0;j<8;j++){
            const vine=a+0.05*Math.sin(j);
            b.add(stone,j%3?0x466133:0x658040,u+(r+2)*Math.sin(vine),h-1.5*j,
              (r+2)*Math.cos(vine),2.6-0.21*j,2,1.4,vine);
          }
        }
        if(h>high-8 && i%2===0) b.add(cube,trim,px,h+1.3,pz,3,3,4,a);
        if(h>17) b.add(cube,shadow,px,15,pz,r*0.43,1.6,4.7,a);
      }
    }
    if(gate){
      archway(0,0,13,8,10,5);
      for(const side of [-1,1]) stonework(side*30,0,8+3*side,16,5);
    } else {
      for(let i=0;i<6;i++) stonework(15+i*4,-6,13-i*1.7,4.3,4);
    }
  }
  for(let i=0;i<35;i++){
    const a=rand(300+i)*Math.PI*2,r=12+rand(400+i)*28;
    const u=r*Math.sin(a),v=r*Math.cos(a),size=0.5+rand(500+i)*2;
    b.add(i%2?stone:cube,shade(),u,ground(u,v),v,1.6*size,size,1.2*size,a);
  }
  for(let n=first;n<b.positions.length;n+=3){
    const u=b.positions[n],v=b.positions[n+2];
    b.positions[n]=x+u*cos+v*sin;
    b.positions[n+1]+=y;
    b.positions[n+2]=z+v*cos-u*sin;
  }
}

function desertCamp(b:Batch,x:number,z:number,site:NonNullable<ReturnType<typeof landmarkAt>>){
  const rand=(k:number)=>hash01(site.seed,k,246);
  const wood=0x543327,cream=0xffdf9f,red=0xa22731,ink=0x352533;
  const fabrics=[red,0x136d72,0xc75025,0x422f51];
  // Rotate each dwelling to face the shared courtyard. Follow the local
  // dune plane so carpets, poles and walls meet the sand together.
  function place(u:number,v:number,a:number,draw:()=>void){
    const start=b.positions.length;
    const wx=site.x+u,wz=site.z+v;
    const h=grassHeight(wx,wz);
    const dx=(grassHeight(wx+6,wz)-grassHeight(wx-6,wz))/12;
    const dz=(grassHeight(wx,wz+6)-grassHeight(wx,wz-6))/12;
    draw();
    for(let n=start;n<b.positions.length;n+=3){
      const px=b.positions[n],pz=b.positions[n+2];
      const du=px*Math.cos(a)+pz*Math.sin(a),dv=pz*Math.cos(a)-px*Math.sin(a);
      b.positions[n]=wx-x+du;
      b.positions[n+1]+=h+du*dx+dv*dz;
      b.positions[n+2]=wz-z+dv;
    }
  }

  const count=5+Math.floor(rand(0)*3);
  const turn=rand(1)*Math.PI*2;
  for(let i=0;i<count;i++){
    const a=turn+i*Math.PI*2/count, r=26+rand(i+2)*5;
    const cloth=fabrics[(i+site.seed)%4], w=i===0?12:8+rand(i+10)*2;
    place(-r*Math.sin(a),-r*Math.cos(a),a,()=>{
      // Dark woven sidewalls and an open front with rolled-back curtains.
      b.add(cube,ink,0,1,-6,2*w,6,0.4);
      for(const s of [-1,1]){
        b.add(cube,ink,s*w,1,0,0.4,6,12);
        b.add(cube,cloth,s*w*0.8,1,6,w*0.4,6,0.4);
        b.add(cube,cream,s*w*0.61,1,6.24,0.38,6,0.18);
        b.add(mast,wood,s*w*0.69,3,0,0.24,10,0.24);
        b.add(crown,0xf6bc44,s*w*0.69,8.2,0,0.53,0.85,0.53);
        for(const end of [-1,1]) b.add(mast,wood,s*w,1,end*6,0.23,7,0.23);
        b.add(stone,0xc06334,s*(w+1),0.75,5,1.15,1.5,1.15);
        b.add(mast,wood,s*(w+1),2.1,5,0.62,0.25,0.62);
      }
      // Narrow contrasting bands run the length of each pitched roof.
      for(const s of [-1,1]){
        for(let k=0;k<8;k++){
          const t=(k+0.5)/8;
          const color=[cloth,ink,ink,cream,cloth,cloth,ink,cream][k];
          b.add(cube,color,0,7.42-3.75*t,s*t*7,w*2+2,0.28,0.89,0,-s*3.75/7);
        }
        b.add(cube,wood,0,3.56,s*7,2*w+2,0.55,0.22);
      }
      b.add(cube,cloth,0,0.14,7,8,0.28,7);
      for(const s of [-1,1]) b.add(cube,cream,0,0.3,7+s*2.6,8,0.08,0.28);
      b.add(cube,cream,0,0.31,7,2.6,0.1,2.6,Math.PI/4);
      b.add(cube,ink,0,0.38,7,1.7,0.1,1.7,Math.PI/4);
    });
  }

  // A striped shade awning, low cushions and brass lanterns.
  place(0,0,turn,()=>{
    for(const s of [-1,1]) for(const t of [-1,1]){
      b.add(mast,wood,s*7,2.4,t*6,0.22,9,0.22);
      b.add(crown,0xffb62d,s*7,5.1,t*6,0.66,1,0.66);
      b.add(cube,red,s*4,0.43,t*3,3,0.92,1.8);
    }
    for(let i=0;i<9;i++){
      const u=(i-4)*1.75;
      b.add(cube,i%2?cream:0x168a8d,u,5.65+u*u*0.019,0,13.4,0.26,1.78,Math.PI/2,0.038*u);
    }
    b.add(mast,wood,0,0.6,0,2.3,1,2.3);
    b.add(stone,0xe8ae44,0,1.5,0,1.3,0.6,1.3);
  });

  // Resting pack caravan along the edge of the camp.
  for(let k=0;k<5;k++){
    const a=turn+0.16*k;
    place(46*Math.sin(a),46*Math.cos(a),a+Math.PI/2,()=>{
      const coat=k%2?0xc07d43:0x985331;
      for(const s of [-1,1]) for(const t of [-1,1]){
        b.add(cube,coat,s*0.53,0.91,t*1.1,0.31,2.1,0.33);
        b.add(stone,wood,s*0.53,0.14,t*1.1+0.1,0.26,0.2,0.37);
      }
      b.add(stone,coat,0,2,0,1,1.05,2);
      b.add(stone,coat,0,2.86,-0.27,0.68,0.95,0.91);
      b.add(cube,coat,0,2.86,1.91,0.69,0.9,1.7,0,1.25);
      b.add(stone,coat,0,4,2.9,0.5,0.51,0.85);
      b.add(stone,wood,0,3.89,3.55,0.41,0.31,0.37);
      for(const side of [-1,1]){
        b.add(cube,fabrics[k%4],side*0.93,2.35,-0.18,0.65,1.38,1.73);
        b.add(cube,cream,side*0.93,2.12,-0.18,0.7,0.19,1.8);
      }
    });
  }

  // Everything below gives the camp a skyline, so it reads from far away.
  const gold=0xf6bc44;

  // The sheikh's round pavilion stands just outside the ring of tents, its
  // door facing the courtyard. Stripes cover alternate faces of the drum.
  const grand=turn+(rand(40)<0.5?1:-1)*Math.PI/2;
  place(-48*Math.sin(grand),-48*Math.cos(grand),grand,()=>{
    const cloth=fabrics[site.seed%4];
    b.add(mast,cream,0,2.6,0,7,5.2,7);
    for(let k=0;k<12;k+=2){
      const a=(k+0.5)*Math.PI/6;
      b.add(cube,cloth,6.8*Math.sin(a),2.6,6.8*Math.cos(a),3.6,5.2,0.14,a);
    }
    b.add(mast,gold,0,5.35,0,7.5,0.5,7.5);
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6;
      b.add(crown,gold,7.6*Math.sin(a),4.85,7.6*Math.cos(a),0.42,0.42,0.42);
    }
    // Two-tier roof, finial and pennant.
    b.add(spire,cloth,0,8.5,0,8.3,5.8,8.3);
    b.add(spire,cream,0,10.7,0,4.75,5,4.75);
    b.add(mast,wood,0,14.5,0,0.16,3,0.16);
    b.add(crown,gold,0,16.1,0,0.55,0.55,0.55);
    b.add(cube,red,1.5,15.1,0,2.6,1,0.12);
    // Doorway with drawn curtains, lantern posts and a long entrance carpet.
    b.add(cube,ink,0,2.1,6.9,2.8,4.2,0.5);
    for(const s of [-1,1]){
      b.add(cube,cream,s*1.75,2.1,7.05,0.7,4.2,0.4);
      b.add(mast,wood,s*3.4,2,9,0.18,4,0.18);
      b.add(crown,gold,s*3.4,4.3,9,0.5,0.55,0.5);
    }
    b.add(cube,cloth,0,0.14,11.5,4.6,0.28,8);
    b.add(cube,cream,0,0.2,11.5,3.4,0.28,6.8);
    b.add(cube,cloth,0,0.26,11.5,2.6,0.28,6);
  });

  // A stone well and water trough on the opposite side, shaded by date palms.
  const oasis=grand+Math.PI;
  const wellU=-49*Math.sin(oasis),wellV=-49*Math.cos(oasis);
  const sandstone=0xc9a877,water=0x1f7f96;
  place(wellU,wellV,oasis,()=>{
    b.add(mast,sandstone,0,0.9,0,2.6,1.8,2.6);
    b.add(mast,water,0,1.76,0,2.05,0.2,2.05);
    for(const s of [-1,1]) b.add(mast,wood,s*2.3,2.6,0,0.2,5.2,0.2);
    b.add(cube,wood,0,5.1,0,5.4,0.3,0.4);
    b.add(mast,wood,0,4.4,0,0.1,1.3,0.1);
    b.add(mast,0x8a5a36,0,3.6,0,0.45,0.6,0.45);
    b.add(cube,sandstone,0,0.5,5,6,1,2);
    b.add(cube,water,0,1.02,5,5.4,0.1,1.4);
  });
  const palms=5+Math.floor(rand(41)*3);
  for(let k=0;k<palms;k++){
    const around=(k+rand(50+k)*0.7)*Math.PI*2/palms, r=4.5+rand(60+k)*3;
    const tall=8+rand(80+k)*4.5, bow=1+rand(90+k)*1.4;
    place(wellU+r*Math.sin(around),wellV+r*Math.cos(around),around,()=>{
      // Ringed trunk that bows outward, away from the well.
      for(let j=0;j<6;j++){
        const t=(j+0.5)/6, w=0.58-0.24*t;
        b.add(stem,j%2?0x8a6a45:0x74553a,0,tall*t,bow*t*t,w,tall/6+0.12,w);
      }
      b.add(crown,0x3f8f45,0,tall+0.1,bow,0.75,0.7,0.75);
      // Each frond rises from the crown, then droops.
      for(let f=0;f<9;f++){
        const a=f*Math.PI*2/9+k, sin=Math.sin(a), cos=Math.cos(a);
        const leaf=f%2?0x3f8f45:0x5aa84a;
        b.add(cube,leaf,1.35*sin,tall+0.3,bow+1.35*cos,1.15,0.14,2.7,a,0.22);
        b.add(cube,leaf,4.2*sin,tall-0.55,bow+4.2*cos,0.9,0.14,3.1,a,-0.75);
      }
      for(let d=0;d<3;d++){
        const a=d*2.1+k;
        b.add(crown,0xd8862f,0.55*Math.sin(a),tall-0.75,bow+0.55*Math.cos(a),0.4,0.55,0.4);
      }
    });
  }

  // Tall banners between the tents.
  for(let i=0;i<count;i+=2){
    const a=turn+(i+0.5)*Math.PI*2/count;
    place(-40*Math.sin(a),-40*Math.cos(a),a,()=>{
      b.add(mast,wood,0,6.5,0,0.2,13,0.2);
      b.add(crown,gold,0,13.3,0,0.5,0.6,0.5);
      b.add(cube,wood,1.1,12.2,0,2.5,0.16,0.16);
      b.add(cube,fabrics[(i+1+site.seed)%4],1.3,9.4,0,1.8,5.4,0.1);
      b.add(cube,cream,1.3,9.4,0,0.5,5.4,0.16);
      b.add(crown,gold,1.3,6.4,0,0.32,0.45,0.32);
    });
  }

  // Campfire in the courtyard, on the caravan side.
  place(11.5*Math.sin(turn+0.3),11.5*Math.cos(turn+0.3),turn,()=>{
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4;
      b.add(stone,k%2?0x6b5a4d:0x857364,1.7*Math.sin(a),0.25,1.7*Math.cos(a),0.5,0.4,0.5,a);
    }
    for(let k=0;k<3;k++) b.add(cube,wood,0,0.35,0,2.6,0.32,0.32,k*Math.PI/3);
    b.add(spire,0xff7a1c,0,1.3,0,0.85,2.2,0.85);
    b.add(spire,0xffc93a,0.25,1.05,0.2,0.5,1.5,0.5);
    b.add(spire,0xff5a1c,-0.35,0.95,-0.2,0.45,1.3,0.45);
  });
}

/** Only the landmark of one chunk, so tests can measure it apart from other scenery. */
// A village built into a cliff or canyon wall. Each house stands on the slope
// with its door at ground level in front and its back buried in the rock.
function cliffDwelling(b:Batch,x:number,z:number,site:NonNullable<ReturnType<typeof landmarkAt>>){
  const rand=(k:number)=>hash01(site.seed,k,733);
  const gx=heightAt(site.x+30,site.z)-heightAt(site.x-30,site.z);
  const gz=heightAt(site.x,site.z+30)-heightAt(site.x,site.z-30);
  const g=Math.hypot(gx,gz)||1;
  // Unit vectors pointing downhill and along the cliff. Houses face downhill.
  const dx=-gx/g,dz=-gz/g,ax=dz,az=-dx,yaw=Math.atan2(dx,dz);
  const climate=climateAt(site.x,site.z);
  // Adobe pueblos in dry country, whitewashed mountain houses elsewhere.
  const pueblo=climate<-0.4, snowy=climate>0.3 && site.y>300;
  const adobe=[0xd9b98a,0xc79a63,0xe2c79c,0xb9855a],wood=0x5a3a26,dark=0x2a1c16;
  const roofs=snowy?[0xeef4fb,0xdfe9f5]:[0xa33b2e,0x8f3027,0x4a4f63,0xb5562f];
  const flags=[0x2f6fd0,0xfff6e6,0xd43a2f,0x3d9a4a,0xf2c230];
  const tops:number[][]=[];
  // Place a part in the house's own frame: `side` metres along the cliff,
  // `out` metres toward the open air, `up` metres above the floor.
  const part=(shape:THREE.BufferGeometry,color:number,cx:number,cz:number,floor:number,
      side:number,out:number,up:number,w:number,h:number,d:number,slope=0)=>
    b.add(shape,color,cx+ax*side+dx*out-x,floor+up,cz+az*side+dz*out-z,w,h,d,yaw,slope);

  for(let row=0;row<8;row++) for(let col=0;col<9;col++){
    const k=row*9+col;
    if(rand(k)<0.34) continue;
    const across=(col-4)*11.5+(rand(100+k)-0.5)*5+(row%2)*5.5;
    const up=(row-3.5)*12.5+(rand(200+k)-0.5)*4;
    if(Math.hypot(across,up)>60) continue;
    const cx=site.x+ax*across-dx*up,cz=site.z+az*across-dz*up;
    const w=(pueblo?6:7)+rand(300+k)*4.5,d=6+rand(400+k)*2.6;
    const front=heightAt(cx+dx*d/2,cz+dz*d/2),back=heightAt(cx-dx*d/2,cz-dz*d/2);
    // Skip the river bank, level benches where nothing needs to cling, and overhangs.
    if(front<4 || back-front<1.5 || back-front>d*4.5) continue;
    const floor=front+0.3;
    const tower=rand(500+k)<0.13;
    if(pueblo){
      const h=tower?9+rand(600+k)*4:4.2+rand(600+k)*2.6;
      const color=adobe[Math.floor(rand(700+k)*adobe.length)];
      if(tower){
        part(mast,color,cx,cz,floor,0,0,h/2-1.5,2.7,h+3,2.7);
        part(mast,0x8a6844,cx,cz,floor,0,0,h+0.2,3,0.6,3);
        if(rand(800+k)<0.5) part(spire,0xc9a24a,cx,cz,floor,0,0,h+2.6,3.6,4.6,3.6);
        for(let n=0;n<3;n++) part(cube,dark,cx,cz,floor,0,2.62,2.4+n*2.9,0.7,1.2,0.3);
        tops.push([cx,floor+h+1,cz]);
        continue;
      }
      part(cube,color,cx,cz,floor,0,0,h/2-1.5,w,h+3,d);
      part(cube,0x8a6844,cx,cz,floor,0,0,h+0.15,w+0.5,0.5,d+0.5);
      // Roof beams poke out through the front wall.
      for(let n=0;n<4;n++) part(cube,wood,cx,cz,floor,(n-1.5)*w/4.4,d/2+0.35,h-0.75,0.34,0.34,1.1);
      part(cube,dark,cx,cz,floor,(rand(900+k)-0.5)*w*0.5,d/2+0.06,1.1,1.3,2.2,0.2);
      part(cube,dark,cx,cz,floor,w*0.32,d/2+0.06,h*0.55,0.8,0.8,0.2);
      if(rand(1000+k)<0.5){
        // A smaller room on the roof, reached by a ladder.
        const h2=3.2+rand(1100+k);
        part(cube,adobe[(k+1)%adobe.length],cx,cz,floor,w*0.14,-d*0.16,h+h2/2,w*0.62,h2,d*0.62);
        part(cube,0x8a6844,cx,cz,floor,w*0.14,-d*0.16,h+h2+0.15,w*0.62+0.5,0.5,d*0.62+0.5);
        part(cube,dark,cx,cz,floor,w*0.14,d*0.15,h+1.1,1.1,2,0.2);
        part(cube,wood,cx,cz,floor,-w*0.3,d*0.24,h+h2/2,0.75,0.14,1.5,h2/1.5);
        tops.push([cx,floor+h+h2,cz]);
      } else tops.push([cx,floor+h,cz]);
      // A ladder from the ground to the roof.
      if(rand(1200+k)<0.6) part(cube,wood,cx,cz,floor,-w*0.36,d/2+1.1,h/2,0.75,0.14,2,-h/2);
      continue;
    }
    const h=tower?13+rand(600+k)*5:6.5+rand(600+k)*5.5;
    const side=tower?5.2:w,deep=tower?5.2:d;
    part(cube,rand(700+k)<0.8?0xf1ead8:0xe3d2b4,cx,cz,floor,0,0,h/2-1.5,side,h+3,deep);
    part(cube,0x8a2f2a,cx,cz,floor,0,0,h-1.1,side+0.3,1.3,deep+0.3);
    const roof=roofs[Math.floor(rand(800+k)*roofs.length)],rise=tower?5.5:3.4;
    part(pyramid,roof,cx,cz,floor,0,0,h+rise/2,side*0.94,rise,deep*0.94);
    part(spire,0xf5c542,cx,cz,floor,0,0,h+rise+0.6,0.4,1.6,0.4);
    // A row of windows on each floor, and sometimes a timber balcony.
    for(let level=1.9;level<h-2.2;level+=3.3)
      for(let n=-1;n<=1;n++) if(tower?n===0:true) part(cube,dark,cx,cz,floor,n*side*0.3,deep/2+0.06,level,0.9,1.5,0.2);
    if(!tower && rand(900+k)<0.45){
      part(cube,wood,cx,cz,floor,0,deep/2+0.8,h-3.9,side*0.86,0.3,1.6);
      part(cube,wood,cx,cz,floor,0,deep/2+1.5,h-3.2,side*0.86,0.25,0.2);
      for(const edge of [-1,1]) part(cube,wood,cx,cz,floor,edge*side*0.4,deep/2+0.8,h-5.1,0.3,2.4,0.3,-1.2);
    }
    tops.push([cx,floor+h+rise,cz]);
  }

  if(pueblo || tops.length<4) return;
  // Strings of prayer flags sag between the rooftops.
  for(let line=0;line<4;line++){
    const from=tops[Math.floor(rand(2000+line)*tops.length)],to=tops[Math.floor(rand(2100+line)*tops.length)];
    const span=Math.hypot(to[0]-from[0],to[2]-from[2]);
    if(span<16 || span>75) continue;
    const count=Math.floor(span/2.2),turn=Math.atan2(to[0]-from[0],to[2]-from[2])+Math.PI/2;
    for(let n=1;n<count;n++){
      const t=n/count,sag=span*0.16*4*t*(1-t);
      b.add(cube,flags[n%5],from[0]+(to[0]-from[0])*t-x,from[1]+(to[1]-from[1])*t-sag-0.5,from[2]+(to[2]-from[2])*t-z,0.12,1,1.3,turn);
    }
  }
}

export function landmarkGeometry(cx:number,cz:number) {
  const batch=new Batch();
  landmark(batch,cx*CHUNK_SIZE,cz*CHUNK_SIZE);
  return batch.build();
}

function landmark(b:Batch,x:number,z:number) {
  const site=landmarkAt(x,z);
  if(!site) return;
  const {kind,seed,y}=site,u=site.x-x,v=site.z-z;
  const rand=(k:number)=>hash01(seed,k,501);
  if(kind==='arch'){
    const dry=regionAt(site.x,site.z)==='desert';
    const base=site.top-157;
    for(let i=0;i<=30;i++){
      const a=i*Math.PI/30;
      const px=u+84*Math.cos(a),py=base+27+98*Math.sin(a);
      const size=19+rand(i)*8;
      b.add(stone,dry?0xb76238:0x79727a,px,py,v,size,26,25+rand(50+i)*9,a);
      b.add(stone,dry?0xe49a63:0x9c9892,px,py+14,v-6,size*.85,14,19,a);
    }
    for(const sign of [-1,1]){
      const px=u+sign*84,h=heightAt(site.x+sign*84,site.z);
      b.add(cliff,dry?0xa35338:0x676471,px,(h+base)/2+5,v,24,base+59-h,31);
      for(let k=0;k<10;k++) b.add(stone,dry?0xcd7c4f:0x918b83,px+sign*rand(k)*10,h+k*4,v+18*sign,23,17,25,k);
    }
    return;
  }
  if(kind==='camp') return desertCamp(b,x,z,site);
  if(kind==='dwelling') return cliffDwelling(b,x,z,site);
  if(['abbey','watchtower','gatehouse','aqueduct','colonnade'].includes(kind)){
    ruin(b,site,u,v);
    return;
  }
  if(kind==='pagoda'||kind==='beacon') {
    const red=0xb63e42, white=0xffedcf;
    for(let i=0;i<4;i++){
      const r=14-2*i;
      b.add(mast,kind==='beacon'&&i%2?red:white,u,y+i*12+4,v,r,16,r);
      if(kind==='pagoda') b.add(pyramid,0x196066,u,y+i*12+15,v,r*2,10,r*2);
    }
    b.add(mast,0x563c56,u,y+49,v,12,3,12);
    b.add(mast,0xffd459,u,y+55,v,7,10,7);
    b.add(spire,red,u,y+64,v,11,11,11);
    return;
  }
  if(kind==='pyramid') {
    for(const s of [-1,1]) {
      const size=s===1?51:31;
      b.add(pyramid,0xe8a452,u+s*29,y+size/2-6,v+s*19,size,size+15,size);
      b.add(pyramid,0xffdf67,u+s*29,y+size-2,v+s*19,8,9,8);
    }
    return;
  }
  if(kind==='balloons') return; // Animated separately by the chunk manager.
  if(kind==='crystals') {
    geode(b,u,v,site);
    return;
  }
  if(kind==='flowers'||kind==='mushrooms'){
    groundCover(b,x,z,site);
    return;
  }
  const n=kind==='snowfolk'?3:9;
  for(let k=0;k<n;k++) {
    const a=k*2*Math.PI/n,r=kind==='stones'?21:Math.sqrt((k+1)/n)*41;
    const px=u+Math.sin(a)*r,pz=v+Math.cos(a)*r;
    const h=heightAt(x+px,z+pz),s=0.52+rand(k)*0.48;
    if(kind==='snowfolk'){
      b.add(stone,0xffffff,px,h+11*s,pz,14*s,14*s,14*s);
      b.add(stone,0xf1fbff,px,h+29*s,pz,10*s,10*s,10*s);
      b.add(mast,0xd92655,px,h+21*s,pz,10*s,4*s,10*s);
      b.add(mast,0x333756,px,h+38*s,pz,11*s,2*s,11*s);
      b.add(mast,0x333756,px,h+41*s,pz,7*s,7*s,7*s);
      b.add(crown,0xff7623,px,h+29*s,pz+10*s,2*s,2*s,6*s);
      for(const side of [-1,1]) b.add(crown,0x302041,px+side*4*s,h+32*s,pz+8*s,1.6*s,1.6*s,1.6*s);
    } else if(kind==='stones'){
      b.add(cube,0x706175,px,h+15,pz,10,40,12,a);
      b.add(cube,0xb3a1a0,px,h+38,pz,28,7,13,a);
      b.add(crown,0x48f5ed,px+7*Math.sin(a),h+25,pz+7*Math.cos(a),2,5,2);
    } else if(kind==='basalt'){
      const height=(59-3*k)*s;
      b.add(mast,0x281f31,px,h+height/2-4,pz,10,height+8,10);
      b.add(mast,0xff5514,px,h+height-4,pz,10.2,1.4,10.2);
      b.add(stone,0x47303b,px,h+height,pz,10,3,10);
    } else if(kind==='vent'){
      const radius=11+rand(k+72)*9;
      b.add(stone,0x302032,px,h+6*s,pz,radius,23*s,radius);
      for(let j=0;j<4;j++){
        const dx=8*Math.sin(j*1.6),dz=8*Math.cos(j*1.6);
        const height=(19+rand(k*4+j)*36)*s;
        b.add(spire,j%2?0x462438:0x24182a,px+dx,h+height/2,pz+dz,9,height,9);
      }
      b.add(crown,0xff5216,px,h+25*s,pz,6,17*s,6);
      b.add(crown,0xffba27,px,h+24*s,pz,7,11*s,7);
    }
  }
}

export function sceneryGeometry(cx: number, cz: number) {
  const x = cx * CHUNK_SIZE, z = cz * CHUNK_SIZE;
  const owns = (p: {x: number; z: number}) =>
    Math.floor(p.x / CHUNK_SIZE) === cx && Math.floor(p.z / CHUNK_SIZE) === cz;
  const batch = new Batch();
  const c = castleAt(x, z);
  if (c && owns(c)) {
    const home = isCapital(c);
    castle(batch, 0, 0, 0, c.style);
    const scale = home ? 2.45 : 1;
    for (let i = 0; i < batch.positions.length; i += 3) {
      batch.positions[i] = c.x - x + batch.positions[i] * scale;
      batch.positions[i + 1] = c.y + batch.positions[i + 1] * scale;
      batch.positions[i + 2] = c.z - z + batch.positions[i + 2] * scale;
    }
    if (home) capital(batch, c.x - x, c.z - z);
  }
  outcrops(batch,x,z);
  bridges(batch,x,z);
  canopyVillage(batch,x,z);
  landmark(batch,x,z);
  if (climateAt(x+128,z+128)<-0.3) desertPlants(batch,x,z);
  const cave = caveAt(x+CHUNK_SIZE/2,z+CHUNK_SIZE/2);
  if (cave && owns(cave)) skyCave(batch,cave,cave.x-x,cave.z-z);
  const hamlet = villageAt(x+CHUNK_SIZE/2,z+CHUNK_SIZE/2);
  if (hamlet && owns(hamlet)) village(batch,hamlet.x-x,hamlet.y,hamlet.z-z,hamlet.seed);
  for (const rock of islandsAt(x, z)) {
    if (owns(rock)) island(batch, rock, rock.x - x, rock.z - z);
  }
  if (hash01(cx, cz, WORLD_SEED + 90) < (climateAt(x,z)>0.4 ? 0.34 : 0.13)) {
    const first = batch.colors.length;
    for (let i = 0; i < 7; i++) {
      const h = 18 + hash01(cx, cz, WORLD_SEED + 91 + i) * 37;
      batch.add(cloudPuff, 0xddeaff, 30 + i * 32, CLOUD_BASE + h * 0.4, 128 + i % 3 * 24, 74, h, 69);
    }
    // Keep the underside cool even above warm grass and sand.
    for (let k=first;k<batch.colors.length;k+=3) {
      batch.colors[k] *= 2.65;
      batch.colors[k+1] *= 2.2;
      batch.colors[k+2] *= 3.45;
    }
  }
  return batch.build();
}
