import { outcropAt } from './outcrops';
import { gardenAt } from './regions';
import { heatAt, lavaAt } from './volcanic';
import { climateAt, SNOW_LINE } from './climate';
import { roadDistance } from './roads';
import { clamp01, fbm, hash01, smoothstep } from './noise';
import { isCapital, castleAt, canopyAt, forestAt, heightAt, WORLD_SEED } from './terrain';

/**
 * Pure chunk generation: no three.js, no DOM, so it can be unit tested and
 * later moved into a Web Worker unchanged.
 *
 * All vertex positions are local to the chunk (0..CHUNK_SIZE). The renderer
 * places the chunk with a mesh transform. Keeping geometry chunk-local is what
 * keeps rendering precise far from the start point, so do not bake world
 * coordinates into vertex data.
 */

export const CHUNK_SIZE = 256;
export const CHUNK_SEGMENTS = 32;
export const CHUNK_VERTS = CHUNK_SEGMENTS + 1;
const CELL = CHUNK_SIZE / CHUNK_SEGMENTS;

/** Trees sit on a world-wide lattice of jittered cells. */
const TREE_CELL = 16;
const TREE_CELLS_PER_CHUNK = CHUNK_SIZE / TREE_CELL;

export interface ChunkData {
  cx: number;
  cz: number;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  minY: number;
  maxY: number;
  treePositions: Float32Array;
  treeNormals: Float32Array;
  treeColors: Float32Array;
  treeCount: number;
}

type RGB = readonly [number, number, number];

/** sRGB hex to linear RGB. Colour only, so Math.pow is fine here. */
function rgb(hex: number): RGB {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return [lin(((hex >> 16) & 255) / 255), lin(((hex >> 8) & 255) / 255), lin((hex & 255) / 255)];
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const GRASS_LIGHT = rgb(0x8fd45a);
const GRASS_DARK = rgb(0x4fa64a);
const ROAD = rgb(0xe0b47d);
const PAVING = rgb(0xc19b78);
const SAND = rgb(0xe9d9a0);
const SEABED = rgb(0x5b8f8a);
const ROCK = rgb(0x8d8478);
const DUNE = rgb(0xf6cf83);
const OCHRE = rgb(0xd88a43);
const SANDSTONE = rgb(0xb44f31);
const SLATE = rgb(0x67708b);
const TUNDRA = rgb(0x6b917e);
const ICE = rgb(0xb7d8f2);
const SNOW = rgb(0xf7fbff);
const TRUNK = rgb(0x7a5230);
const MAPLE = rgb(0xd85a39);
const GOLD = rgb(0xffbe47);
const LEAF_A = rgb(0x176e62);
const LEAF_B = rgb(0x5fb04a);

function terrainColor(wx: number, wz: number, h: number, ny: number): RGB {
  const tint = clamp01(fbm(wx / 300, wz / 300, 2, WORLD_SEED + 404) * 0.5 + 0.5);
  let c = mix(GRASS_LIGHT, GRASS_DARK, tint);
  const site = castleAt(wx, wz);
  if (site) {
    const distance = Math.hypot(wx - site.x, wz - site.z);
    c = isCapital(site) ? mix(c, PAVING, smoothstep(348, 336, distance)) : mix(c, GRASS_DARK, smoothstep(69, 42, distance));
  }
  c = mix(SAND, c, smoothstep(1.5, 4, h));
  c = mix(c, ROCK, 1 - smoothstep(0.6, 0.8, ny));
  const climate = climateAt(wx,wz);
  if (climate<0) {
    const sand = mix(DUNE,OCHRE,clamp01(tint*0.64 + (1-ny)*2.1));
    const bluff = mix(SANDSTONE,OCHRE,0.22+0.19*Math.cos(h*0.52));
    const desert = mix(sand,bluff,Math.max(smoothstep(0.96,0.82,ny),smoothstep(108,155,h)));
    c = mix(c,desert,smoothstep(0,0.82,-climate));
  }
  const alpine = smoothstep(0.05,0.49,climate);
  const scree = mix(TUNDRA,SLATE,Math.max(smoothstep(225,415,h),smoothstep(0.97,0.83,ny)));
  c = mix(c,scree,alpine);
  const snowLine = 215 + alpine*(SNOW_LINE-215+(tint-0.5)*102);
  const coverage = smoothstep(snowLine-32,snowLine+46,h)*smoothstep(0.58,0.87,ny);
  const snow = mix(ICE,SNOW,clamp01((ny-0.59)*2.3 + tint*0.28));
  c = mix(c,snow,coverage*smoothstep(-0.42,0,climate));
  c = mix(c, SEABED, smoothstep(0, -10, h));
  const heat=heatAt(wx,wz);
  if (heat>0) {
    const basalt=mix([0.018,0.009,0.028],[0.19,0.07,0.082],tint*ny);
    const lava=lavaAt(wx,wz);
    c=mix(c,mix(basalt,[3.6,0.035+0.54*lava**5,0.006],lava),heat);
  }
  const garden=gardenAt(wx,wz);
  if(garden>0) c=mix(c,mix([0.025,0.32,0.36],[0.46,0.18,0.59],tint),garden);
  return mix(c, ROAD, smoothstep(13,5,roadDistance(wx,wz)));
}

export function buildChunkData(cx: number, cz: number): ChunkData {
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;

  // Heights with a one-cell border, so normals match across chunk seams.
  const W = CHUNK_VERTS + 2;
  const heights = new Float64Array(W * W);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      heights[j * W + i] = heightAt(originX + (i - 1) * CELL, originZ + (j - 1) * CELL);
    }
  }

  const count = CHUNK_VERTS * CHUNK_VERTS;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  let minY = Infinity;
  let maxY = -Infinity;

  for (let j = 0; j < CHUNK_VERTS; j++) {
    for (let i = 0; i < CHUNK_VERTS; i++) {
      const hi = (j + 1) * W + (i + 1);
      const h = heights[hi];
      let nx = heights[hi - 1] - heights[hi + 1];
      let ny = 2 * CELL;
      let nz = heights[hi - W] - heights[hi + W];
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const o = (j * CHUNK_VERTS + i) * 3;
      positions[o] = i * CELL;
      positions[o + 1] = h;
      positions[o + 2] = j * CELL;
      normals[o] = nx;
      normals[o + 1] = ny;
      normals[o + 2] = nz;
      const c = terrainColor(originX + i * CELL, originZ + j * CELL, h, ny);
      colors[o] = c[0];
      colors[o + 1] = c[1];
      colors[o + 2] = c[2];
      if (h < minY) minY = h;
      if (h > maxY) maxY = h;
    }
  }

  const trees = buildTrees(cx, cz);
  return { cx, cz, positions, normals, colors, minY, maxY, ...trees };
}

/** Index buffer shared by every terrain chunk. */
export function buildChunkIndices(): Uint16Array {
  const indices = new Uint16Array(CHUNK_SEGMENTS * CHUNK_SEGMENTS * 6);
  let o = 0;
  for (let j = 0; j < CHUNK_SEGMENTS; j++) {
    for (let i = 0; i < CHUNK_SEGMENTS; i++) {
      const a = j * CHUNK_VERTS + i;
      const b = a + 1;
      const c = a + CHUNK_VERTS;
      const d = c + 1;
      indices[o++] = a;
      indices[o++] = c;
      indices[o++] = b;
      indices[o++] = b;
      indices[o++] = c;
      indices[o++] = d;
    }
  }
  return indices;
}

// ---------------------------------------------------------------------------
// Forest geometry is merged into one mesh per chunk.
// ---------------------------------------------------------------------------

/** Unit hexagon, hardcoded so tree shapes are deterministic too. */
const HEX_X = [1, 0.5, -0.5, -1, -0.5, 0.5];
const HEX_Z = [0, 0.8660254037844387, 0.8660254037844387, 0, -0.8660254037844387, -0.8660254037844387];

class TriBuffer {
  positions: number[] = [];
  normals: number[] = [];
  colors: number[] = [];

  tri(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    color: RGB,
  ): void {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    this.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (let k = 0; k < 3; k++) {
      this.normals.push(nx, ny, nz);
      this.colors.push(color[0], color[1], color[2]);
    }
  }

  /** Open cone (or frustum when topRadius > 0) around the Y axis. */
  cone(x: number, y0: number, z: number, radius: number, y1: number, topRadius: number, color: RGB): void {
    for (let k = 0; k < 6; k++) {
      const k2 = (k + 1) % 6;
      const ax = x + HEX_X[k] * radius, az = z + HEX_Z[k] * radius;
      const bx = x + HEX_X[k2] * radius, bz = z + HEX_Z[k2] * radius;
      if (topRadius <= 0) {
        this.tri(ax, y0, az, x, y1, z, bx, y0, bz, color);
      } else {
        const cx = x + HEX_X[k] * topRadius, cz = z + HEX_Z[k] * topRadius;
        const dx = x + HEX_X[k2] * topRadius, dz = z + HEX_Z[k2] * topRadius;
        this.tri(ax, y0, az, cx, y1, cz, bx, y0, bz, color);
        this.tri(bx, y0, bz, cx, y1, cz, dx, y1, dz, color);
      }
    }
  }
}

function buildTrees(cx: number, cz: number) {
  const buf = new TriBuffer();
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;
  let treeCount = 0;

  for (let j = 0; j < TREE_CELLS_PER_CHUNK; j++) {
    for (let i = 0; i < TREE_CELLS_PER_CHUNK; i++) {
      const gx = cx * TREE_CELLS_PER_CHUNK + i;
      const gz = cz * TREE_CELLS_PER_CHUNK + j;
      const wx = (gx + 0.15 + 0.7 * hash01(gx, gz, WORLD_SEED + 1)) * TREE_CELL;
      const wz = (gz + 0.15 + 0.7 * hash01(gx, gz, WORLD_SEED + 2)) * TREE_CELL;

      const forest = forestAt(wx, wz);
      if (hash01(gx, gz, WORLD_SEED + 3) >= forest * 0.72) continue;
      if (wx * wx + wz * wz < 90 * 90) continue; // keep the start meadow open

      if(outcropAt(wx,wz)?.rocks.some(r=>(r.x-wx)**2+(r.z-wz)**2<(r.w+1)**2)) continue;
      const h = heightAt(wx, wz);
      const alpine = climateAt(wx,wz)>0.22;
      if (h < 3 || h > (alpine ? 422 : 125)) continue;
      const dx = heightAt(wx + 2, wz) - heightAt(wx - 2, wz);
      const dz = heightAt(wx, wz + 2) - heightAt(wx, wz - 2);
      if (dx * dx + dz * dz > 2.2 * 2.2) continue; // too steep

      const s = Math.min(canopyAt(wx, wz, h) / 11.5, 1.1 + 0.9 * hash01(gx, gz, WORLD_SEED + 4));
      if (s < 0.65) continue;
      const tint = hash01(gx, gz, WORLD_SEED + 5);
      const grove = alpine ? 0 : fbm(wx / 540, wz / 540, 2, WORLD_SEED + 506);
      const leaf = grove > 0.24 ? mix(MAPLE, GOLD, tint) : mix(LEAF_A, LEAF_B, tint);
      const x = wx - originX;
      const z = wz - originZ;
      const y = h - 0.3;
      buf.cone(x, y, z, 0.55 * s, y + 3 * s, 0.4 * s, TRUNK);
      if (grove > 0.24) {
        buf.cone(x, y + 2 * s, z, s, y + 4 * s, 3.8 * s, leaf);
        buf.cone(x, y + 4 * s, z, 3.8 * s, y + 8 * s, 3 * s, leaf);
        buf.cone(x, y + 8 * s, z, 3 * s, y + 10 * s, 0, leaf);
      } else {
        buf.cone(x, y + 2 * s, z, 3.4 * s, y + 8 * s, 0, leaf);
        buf.cone(x, y + 5.5 * s, z, 2.5 * s, y + 11.5 * s, 0, alpine && h>320+64*tint ? SNOW : leaf);
      }
      treeCount++;
    }
  }

  return {
    treePositions: new Float32Array(buf.positions),
    treeNormals: new Float32Array(buf.normals),
    treeColors: new Float32Array(buf.colors),
    treeCount,
  };
}
