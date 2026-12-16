import * as T from 'three';
import { styles,type Breed } from './roster';
import type { Steps } from '../world/steps';
import { bounds, sphere } from '../world/bounds';

export type Point = [number, number, number];
const tau = 2 * Math.PI;
const lerp = T.MathUtils.lerp;

// Bake markings into each curved surface so they follow the mesh as it moves.
export function surface(cols: number, rows: number, sample: (u: number, v: number, color: T.Color) => Point) {
  const grid = new Grid(cols, rows, sample);
  grid.sample(0, rows + 1);
  const g = grid.geometry();
  g.computeVertexNormals();
  return g;
}

/** surface(), pausing every couple of thousand points. For sheets too large to build inside one frame. */
export function* surfaceSteps(cols: number, rows: number, sample: (u: number, v: number, color: T.Color) => Point): Steps<T.BufferGeometry> {
  const grid = new Grid(cols, rows, sample);
  const slice = Math.max(1, Math.round(2000 / (cols + 1)));
  for (let j = 0; j <= rows; j += slice) {
    grid.sample(j, Math.min(rows + 1, j + slice));
    yield;
  }
  const g = grid.geometry();
  // The same sums, in the same order and rounding, as three.js computeVertexNormals.
  const position = g.getAttribute('position').array as Float32Array, index = g.index!.array;
  const normal = new Float32Array(position.length);
  for (let start = 0; start < index.length; start += 30000) {
    const end = Math.min(index.length, start + 30000);
    for (let i = start; i < end; i += 3) {
      const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
      const bx = position[b], by = position[b + 1], bz = position[b + 2];
      const ux = position[c] - bx, uy = position[c + 1] - by, uz = position[c + 2] - bz;
      const vx = position[a] - bx, vy = position[a + 1] - by, vz = position[a + 2] - bz;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      normal[a] += nx; normal[a + 1] += ny; normal[a + 2] += nz;
      normal[b] += nx; normal[b + 1] += ny; normal[b + 2] += nz;
      normal[c] += nx; normal[c + 1] += ny; normal[c + 2] += nz;
    }
    yield;
  }
  for (let i = 0; i < normal.length; i += 3) {
    const x = normal[i], y = normal[i + 1], z = normal[i + 2];
    const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    normal[i] = x * scale; normal[i + 1] = y * scale; normal[i + 2] = z * scale;
  }
  g.setAttribute('normal', new T.BufferAttribute(normal, 3));
  g.boundingSphere = sphere(bounds(position));
  return g;
}

/** The points of a surface, sampled a band of rows at a time. */
class Grid {
  private uv: number[] = [];
  private xyz: number[] = [];
  private rgb: number[] = [];
  private indices: number[] = [];
  private tint = new T.Color();

  constructor(private cols: number, private rows: number,
              private at: (u: number, v: number, color: T.Color) => Point) {}

  sample(from: number, to: number): void {
    const { cols, rows, at, uv, xyz, rgb, indices, tint } = this;
    for (let j = from; j < to; j++) {
      for (let i = 0; i <= cols; i++) {
        xyz.push(...at(i / cols, j / rows, tint));
        uv.push(i/cols, j/rows);
        rgb.push(tint.r, tint.g, tint.b);
        if (!i || !j) continue;
        const d = j * (cols + 1) + i, a = d - cols - 2;
        indices.push(a, a + 1, d, a, d, d - 1);
      }
    }
  }

  geometry(): T.BufferGeometry {
    const g = new T.BufferGeometry();
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    g.setIndex(this.indices);
    return g;
  }
}

// Sweep a tapered cross section along a curve. The binormal stays in the
// same plane through bends, including inflection points on the whiskers.
export function sweep(points: Point[], start: number, end: number, base: number, tip: number,
                      ridges = 0, flat = 1) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  const axis = curve.getTangent(0);
  const ref = Math.abs(axis.x) < 0.85 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
  const c0 = new T.Color(base), c1 = new T.Color(tip);
  const rows = Math.max(9, ridges * 4, points.length * 3);
  let center: T.Vector3, across: T.Vector3, up: T.Vector3;
  return surface(10, rows, (u, v, color) => {
    if (!u) {
      center = curve.getPoint(v);
      const tangent = curve.getTangent(v);
      up = tangent.clone().cross(ref).normalize();
      across = up.clone().cross(tangent).normalize();
    }
    const groove = ridges ? (1 - v) * Math.pow(Math.max(0, Math.cos(tau * v * ridges)), 2) : 0;
    const radius = lerp(start, end, v) * (1 - groove * 0.13);
    color.copy(c0).lerp(c1, v * v).multiplyScalar(1 - groove * 0.36);
    return center.clone().addScaledVector(across, radius * Math.cos(tau * u))
      .addScaledVector(up, flat * radius * Math.sin(tau * u)).toArray();
  });
}

export function sail(b: Breed, wrist: Point, left: Point, right: Point, panel: number) {
  const skin = new T.Color(b.skin), fin = new T.Color(b.fin), rim = new T.Color(b.belly);
  const accent=new T.Color(styles[b.name].accent);
  const long = b.family === 'wyvern';
  // The outer edge bows inward between fingers. A raised centre gives
  // the membrane volume even in silhouette during the upstroke.
  const membrane = surface(28, 42, (u, v, color) => {
    const arch = Math.sin(Math.PI * u);
    const notch=b.name==='Thistle'||b.name==='Frost'?.29:b.name==='Peach'||b.name==='Berry'?-.13:long?.19:.12;
    const t = v * (1 - arch * v * notch);
    const x = lerp(wrist[0], lerp(left[0], right[0], u), t);
    const y = lerp(wrist[1], lerp(left[1], right[1], u), t) + 0.23 * arch * Math.sin(Math.PI * v);
    const z = lerp(wrist[2], lerp(left[2], right[2], u), t);
    color.copy(fin).multiplyScalar(0.49 + 0.55 * arch + v * 0.16);
    color.lerp(skin, 0.51 * (1 - v) ** 3);
    const border = 0.86 + 0.05 * Math.cos(u * tau);
    color.lerp(skin, T.MathUtils.smoothstep(v-border, -0.035, 0.025) * (long ? 0.76 : 0.54));
    if (v > 0.97) color.lerp(rim, 0.88);
    const x0=(u-.5)*2, y0=(v-.62)*4;
    const spot=Math.hypot(x0,y0);
    const wave=v+.05*Math.cos(11*u+panel);
    switch(b.name){
      case 'Clover':
        if(Math.hypot(Math.abs(x0)-.22,Math.abs(y0)-.22)<.24)color.copy(accent);
        break;
      case 'Bluebell':
        if(spot<.71)color.copy(spot<.32?rim:spot<.49?skin:accent);
        if(v>.78&&Math.cos(19*u)>.27)color.lerp(rim,.78);
        break;
      case 'Ember':
        color.lerp(accent,T.MathUtils.smoothstep(v+.21*Math.cos(16*u+5*v)+.11*Math.cos(28*u),.5,.92));
        break;
      case 'Storm':
        if(Math.abs(v-.64+.12*Math.abs(4*u-2)-.18*Math.abs(2*u-.65))<.052)color.copy(accent);
        break;
      case 'Peach':
        if(Math.hypot(x0,y0+.29*Math.sqrt(Math.abs(x0)))<.6)color.copy(accent);
        break;
      case 'Thistle':
        if(Math.abs(x0)+Math.abs(y0)<.82)color.copy(Math.abs(x0)+Math.abs(y0)<.51?accent:rim);
        break;
      case 'Honey':
        color.lerp(rim,.62);
        if(Math.cos(v*32+3*arch)>.88)color.lerp(accent,.68);
        break;
      case 'Fern':
        if(Math.abs(x0)<.06||Math.cos(29*v-4*Math.abs(x0))>.68)color.lerp(accent,.73);
        break;
      case 'Plum':
        if(spot<.73)color.copy(spot<.23?skin:spot<.43?accent:spot<.58?rim:skin);
        break;
      case 'Copper':
        if(Math.abs(wave-.71)<.058||Math.abs(wave-.47)<.026)color.copy(accent);
        break;
      case 'Pip':
        if(spot<.42||Math.hypot(Math.abs(x0)-.52,y0-.66)<.2)color.copy(accent);
        break;
      case 'Frost':
        if(Math.abs(x0)<.062||Math.abs(y0-1.55*Math.abs(x0))<.1||Math.abs(y0+1.55*Math.abs(x0))<.1)color.copy(spot<.46?rim:accent);
        break;
      case 'Berry':
        color.lerp(skin,.8);
        if(spot<.42||Math.hypot(Math.abs(x0)-.51,y0-.73)<.23)color.copy(accent);
        break;
    }
    color.multiplyScalar(0.9 + 0.065*Math.cos((u + 0.06*Math.sin(v*8))*65));
    return [x, y, z];
  });
  const uv = membrane.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i,uv.getX(i)*7,uv.getY(i)*8);
  return membrane;
}

// Low-poly overlapping teardrop scales, shared by the back, cheeks and tail.
export const scaleShape = new T.SphereGeometry(1, 8, 5);
const pos = scaleShape.getAttribute('position');
for (let i = 0; i < pos.count; i++) {
  const width = 1 - 0.62 * pos.getZ(i);
  pos.setX(i, pos.getX(i) * width);
  pos.setY(i, pos.getY(i) * width);
}
scaleShape.computeVertexNormals();

// Cross sections along the animal, specified from nose to tail.
// z, centre height, half width, half height
type Section = [number, number, number, number];
export function loft(sections: Section[], skin: number, underside: number, power = 0.87) {
  const spine = new T.CatmullRomCurve3(sections.map(([z,y,w]) => new T.Vector3(z,y,w)), false, 'catmullrom');
  const depths = new T.CatmullRomCurve3(sections.map(([, , , h], i) => new T.Vector3(i,h,0)), false, 'catmullrom');
  const base = new T.Color(skin), belly = new T.Color(underside);
  const rounded = (n: number) => Math.sign(n) * Math.abs(n) ** power;
  let section: T.Vector3, height = 0;
  const g = surface(40, (sections.length - 1)*5, (u, v, color) => {
    if (!u) {
      section = spine.getPoint(v);
      height = depths.getPoint(v).y;
    }
    const side = rounded(Math.sin(tau*u)), top = -rounded(Math.cos(tau*u));
    const countershade = T.MathUtils.smoothstep(-top + 0.05*Math.cos(v*39), 0.42, 0.74);
    const mottling = 0.79 + 0.11*Math.cos(v*42 + top*6) + 0.09*Math.sin(v*83 - top*13);
    color.copy(base).lerp(belly, countershade).multiplyScalar(mottling + top*0.15);
    return [side*section.z, section.y + height*top, section.x];
  });
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i)*2;
    uv.setXY(i, u, uv.getY(i)*2.5 + Math.cos(u*16*tau)*0.009);
  }
  return g;
}

// A wraparound height field of staggered keratin scales. A single texture is
// shared by all breeds, with fine grain and a raised lip on each scale.
export function hideTexture() {
  const n = 512, data = new Uint8Array(n*n*4);
  let seed = 19;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const row = Math.floor(y/32);
    const dx = ((x + 16*(row%2)) % 32) / 16 - 1;
    const dy = (y % 32)/32;
    const edge = Math.min(1-Math.abs(dx)**2, dy*2, (1-dy)*3) * (1-0.37*dx*dx);
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    const grain = (seed >>> 24)/255;
    const h = 0.33 + 0.55*T.MathUtils.smoothstep(edge, 0, 0.26) * (0.62 + 0.38*dy) + grain*0.12;
    const k = 4*(y*n+x);
    data[k] = data[k+1] = data[k+2] = Math.round(255*h);
    data[k+3] = 255;
  }
  const map = new T.DataTexture(data,n,n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}
