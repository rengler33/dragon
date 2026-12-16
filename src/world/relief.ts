import { fbm, hash01, simplex2, smoothstep } from './noise';
import { WORLD_SEED } from './seed';

/**
 * Large landforms layered on the rolling base land: mountain ranges, cliff-edged
 * plateaus, river canyons and granite dome country. Pure functions of position.
 */
const SEED = WORLD_SEED + 5200;

/** 0 around home, 1 in the wider world. The home valley, its cave and its floating rocks keep their shape. */
export function frontier(x: number, z: number): number {
  return smoothstep(2100, 3900, Math.sqrt(x * x + z * z));
}

// ---------------------------------------------------------------------------
// Slowly varying fields
// ---------------------------------------------------------------------------

/**
 * Samples smooth fields on a coarse lattice and blends between the four nearest
 * nodes. A node's values depend only on its position, so the result is still a
 * pure function of (x, z) whatever order the world is visited in. This keeps
 * the height function cheap: the costly noise runs once per node, not per sample.
 */
class Lattice {
  private readonly nodes = new Map<number, Float64Array>();
  private readonly out: Float64Array;
  private i = NaN;
  private j = NaN;
  private x = NaN;
  private z = NaN;
  private a!: Float64Array;
  private b!: Float64Array;
  private c!: Float64Array;
  private d!: Float64Array;

  constructor(private readonly cell: number, fields: number,
    private readonly sample: (x: number, z: number, out: Float64Array) => void) {
    this.out = new Float64Array(fields);
  }

  private node(i: number, j: number): Float64Array {
    const key = (i + 33554432) * 67108864 + j + 33554432;
    let values = this.nodes.get(key);
    if (!values) {
      values = new Float64Array(this.out.length);
      this.sample(i * this.cell, j * this.cell, values);
      this.nodes.set(key, values);
      if (this.nodes.size > 6000) this.nodes.delete(this.nodes.keys().next().value!);
    }
    return values;
  }

  /** The returned array is reused by the next call: read it straight away. */
  at(x: number, z: number): Float64Array {
    const out = this.out;
    if (x === this.x && z === this.z) return out;
    this.x = x;
    this.z = z;
    const u = x / this.cell, v = z / this.cell, i = Math.floor(u), j = Math.floor(v);
    if (i !== this.i || j !== this.j) {
      this.i = i;
      this.j = j;
      this.a = this.node(i, j);
      this.b = this.node(i + 1, j);
      this.c = this.node(i, j + 1);
      this.d = this.node(i + 1, j + 1);
    }
    const fx = u - i, fz = v - j;
    const { a, b, c, d } = this;
    for (let k = 0; k < out.length; k++) {
      const top = a[k] + (b[k] - a[k]) * fx, bottom = c[k] + (d[k] - c[k]) * fx;
      out[k] = top + (bottom - top) * fz;
    }
    return out;
  }
}

const BELT = 0, RIDGE = 1, GRANITE = 2, RIVERS = 3, UPLAND = 4, TOP = 5, ROUGH = 6, SWELL = 7;
const broad = new Lattice(128, 8, (x, z, out) => {
  out[BELT] = fbm(x / 17000, z / 17000, 2, SEED + 5);
  // Crests follow the zero lines of a noise field stretched more than three to
  // one, so they run for many kilometres, and a slow warp bends them into arcs.
  const wx = x + 2200 * simplex2(x / 12000, z / 12000, SEED + 1);
  const wz = z + 2200 * simplex2(x / 12000, z / 12000, SEED + 2);
  out[RIDGE] = simplex2((0.8 * wx - 0.6 * wz) / 26000, (0.6 * wx + 0.8 * wz) / 7500, SEED + 3);
  out[GRANITE] = fbm(x / 7000, z / 7000, 2, SEED + 30);
  out[RIVERS] = fbm(x / 9000, z / 9000, 2, SEED + 23);
  out[UPLAND] = fbm(x / 7600, z / 7600, 2, SEED + 10);
  out[TOP] = simplex2(x / 3900, z / 3900, SEED + 11);
  out[ROUGH] = fbm(x / 5200, z / 5200, 2, SEED + 12);
  out[SWELL] = fbm(x / 4500, z / 4500, 2, SEED + 13);
});

/** 0 to 1: flat plains at 0, rugged downland at 1. */
export function roughness(x: number, z: number): number {
  return 0.5 + 0.5 * broad.at(x, z)[ROUGH];
}

/** 0 to 1: broad swells of high ground that the small hills ride on. */
export function swell(x: number, z: number): number {
  const ridge = 1 - Math.abs(broad.at(x, z)[SWELL]);
  return ridge * ridge;
}

// ---------------------------------------------------------------------------
// Mountain ranges
// ---------------------------------------------------------------------------

/** 0 to 1: how strongly ranges rise here, outside the alpine zones. */
export function beltAt(x: number, z: number): number {
  const f = frontier(x, z);
  return f && f * smoothstep(-0.02, 0.42, broad.at(x, z)[BELT]);
}

/**
 * Height added by mountain ranges.
 * @param alpine 0 to 1, the cold side of the climate field. Alpine massifs are filled with wider ranges.
 */
export function mountains(x: number, z: number, alpine: number): number {
  const strength = Math.max(beltAt(x, z), alpine);
  if (strength <= 0) return 0;
  const n = broad.at(x, z)[RIDGE];
  // Rounded at the very top so the flight assist can anticipate the summit.
  const edge = Math.sqrt(n * n + 0.0009);
  // A broad swell of foothills carries the sharper crest.
  const foot = 1 - edge / 0.8;
  if (foot <= 0) return 0;
  const rib = 1 - Math.abs(simplex2(x / 660, z / 660, SEED + 6));
  const width = 0.34 + 0.24 * alpine;
  const c = (1 - edge / width) / (1 - 0.03 / width);
  if (c <= 0) return strength * 95 * foot * foot * (1 + 0.5 * rib);
  const peaks = 0.68 + 0.32 * simplex2(x / 2100, z / 2100, SEED + 4);
  const crag = 1 - Math.abs(simplex2(x / 330, z / 330, SEED + 7));
  const grit = simplex2(x / 85, z / 85, SEED + 8);
  // Long foothills steepening toward the crest, spurs and gullies on the
  // flanks, and broken rock that gets rougher with height.
  const body = (0.3 * c + 0.7 * c * c) * peaks;
  const flank = 4 * c * (1 - c);
  return strength * (95 * foot * foot * (1 + 0.5 * rib) + 520 * body
    + flank * 96 * (rib * rib - 0.45) + c * (32 * (crag * crag - 0.4) + 6 * grit));
}

// ---------------------------------------------------------------------------
// Plateaus
// ---------------------------------------------------------------------------

/**
 * Height added by uplands: flat-topped high country that ends in two cliff
 * bands with a bench between them.
 * @param hills the caller's hill noise, which scallops the cliff line into bays and headlands.
 */
export function upland(x: number, z: number, hills: number): number {
  const f = frontier(x, z);
  if (!f) return 0;
  const fields = broad.at(x, z);
  const t = (fields[UPLAND] + 0.03 * hills - 0.2) / 0.05;
  if (t <= 0) return 0;
  return f * (128 + 46 * fields[TOP]) * (0.42 * smoothstep(0, 0.34, t) + 0.58 * smoothstep(0.52, 0.94, t));
}

// ---------------------------------------------------------------------------
// Rivers and canyons
// ---------------------------------------------------------------------------

function riverNoise(x: number, z: number): number {
  const wx = x + 330 * simplex2(x / 1300, z / 1300, SEED + 21);
  const wz = z + 330 * simplex2(x / 1300, z / 1300, SEED + 22);
  return simplex2(wx / 5600, wz / 5600, SEED + 20);
}

// The river field and its slope, which together give the distance to the channel.
const channel = new Lattice(64, 3, (x, z, out) => {
  const e = 24;
  out[0] = riverNoise(x, z);
  out[1] = (riverNoise(x + e, z) - riverNoise(x - e, z)) / (2 * e);
  out[2] = (riverNoise(x, z + e) - riverNoise(x, z - e)) / (2 * e);
});

/** Approximate distance in metres to the nearest river centreline. */
export function riverDistance(x: number, z: number): number {
  const f = channel.at(x, z);
  // The floor on the slope keeps a flat spot in the noise from becoming a sea.
  return Math.abs(f[0]) / Math.sqrt(f[1] * f[1] + f[2] * f[2] + 1.5e-8);
}

/** 0 to 1: how fully a river cuts down here. Rivers rise where this fades out. */
export function riverStrength(x: number, z: number, alpine: number): number {
  const f = frontier(x, z) * smoothstep(0.3, 0.08, alpine);
  return f && f * smoothstep(-0.25, 0.05, broad.at(x, z)[RIVERS]);
}

export const RIVER_BED = -5;
const STEP = 46;

/** Height of a fully cut canyon at a distance from the river: bed, banks, then stepped walls. */
export function canyonProfile(d: number): number {
  if (d < 52) return RIVER_BED + 8.5 * smoothstep(15, 31, d) + 3.5 * smoothstep(31, 52, d);
  // Each step is a cliff band followed by a sloping bench.
  const e = (d - 52) / STEP, k = Math.floor(e), f = e - k;
  return 7 + STEP * (k + 0.7 * smoothstep(0.08, 0.42, f) + 0.3 * f);
}

/** Cut a river valley into land of height h. Low land gets a river, high land a canyon. */
export function carve(x: number, z: number, h: number, strength: number): number {
  if (strength <= 0) return h;
  const floor = canyonProfile(riverDistance(x, z));
  return floor < h ? h + (floor - h) * strength : h;
}

// ---------------------------------------------------------------------------
// Granite country
// ---------------------------------------------------------------------------

/** 0 to 1: bare granite country, away from the deserts. */
export function graniteAt(x: number, z: number): number {
  const f = frontier(x, z);
  return f && f * smoothstep(0.39, 0.52, broad.at(x, z)[GRANITE]);
}

const DOME_CELL = 640;

/** Height of the granite domes here, before scaling by graniteAt. One in three has a sheer face. */
export function domes(x: number, z: number): number {
  const i0 = Math.floor(x / DOME_CELL - 0.5), j0 = Math.floor(z / DOME_CELL - 0.5);
  let best = 0;
  for (let i = i0; i <= i0 + 1; i++) {
    for (let j = j0; j <= j0 + 1; j++) {
      const rand = (k: number) => hash01(i, j, SEED + 40 + k);
      if (rand(0) < 0.24) continue;
      const dx = x - (i + 0.25 + 0.5 * rand(1)) * DOME_CELL, dz = z - (j + 0.25 + 0.5 * rand(2)) * DOME_CELL;
      const radius = 160 + 140 * rand(3);
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      let dome = radius * (0.5 + 0.42 * rand(4)) * (1 - smoothstep(0.18, 1, Math.sqrt(d2) / radius));
      if (rand(5) < 0.34) {
        // Half of the dome has fallen away along a straight joint.
        const ax = rand(6) < 0.5 ? 0.8 : -0.6, az = rand(7) < 0.5 ? 0.6 : 0.8;
        dome *= 0.12 + 0.88 * smoothstep(-0.2, 0.2, (dx * ax + dz * az) / radius + 0.1);
      }
      if (dome > best) best = dome;
    }
  }
  return best;
}

/** Keep the tallest peaks well below the flight ceiling. */
export function softCap(h: number): number {
  const over = h - 760;
  return over <= 0 ? h : 760 + 300 * over / (300 + over);
}

// The zero contour of the same bilinear field used for carving. Intersect
// cell edges once, so neighbouring chunks agree on the river centreline.
export function riverSegment(x:number,z:number){
  const corners=[[x,z],[x+64,z],[x+64,z+64],[x,z+64]];
  const field=corners.map(([u,v])=>channel.at(u,v)[0]);
  const ends=[];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    if((field[i]<0)===(field[j]<0))continue;
    const t=field[i]/(field[i]-field[j]);
    ends.push({x:corners[i][0]*(1-t)+corners[j][0]*t,z:corners[i][1]*(1-t)+corners[j][1]*t});
  }
  return ends.length===2?ends:undefined;
}
