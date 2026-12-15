/**
 * Deterministic noise for world generation.
 *
 * The world has to be identical on every device and every visit, so this file
 * only uses operations whose results are exactly specified: + - * /,
 * Math.floor, Math.abs, Math.sqrt and Math.imul. Do NOT use Math.sin, Math.cos,
 * Math.pow or Math.random here: their results may differ between JS engines.
 */

const F2 = 0.3660254037844386; // (sqrt(3) - 1) / 2
const G2 = 0.21132486540518713; // (3 - sqrt(3)) / 6

/** Twelve unit gradients, 30 degrees apart, as hardcoded constants. */
const GRAD_X = [
  1, 0.8660254037844387, 0.5, 0, -0.5, -0.8660254037844387, -1, -0.8660254037844387, -0.5, 0, 0.5,
  0.8660254037844387,
];
const GRAD_Y = [
  0, 0.5, 0.8660254037844387, 1, 0.8660254037844387, 0.5, 0, -0.5, -0.8660254037844387, -1,
  -0.8660254037844387, -0.5,
];

/** Integer hash of a lattice point. Returns an unsigned 32-bit integer. */
export function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ (seed | 0);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Hash of a lattice point as a float in [0, 1). */
export function hash01(ix: number, iy: number, seed: number): number {
  return hash2(ix, iy, seed) / 4294967296;
}

function corner(ix: number, iy: number, seed: number, dx: number, dy: number): number {
  let a = 0.5 - dx * dx - dy * dy;
  if (a <= 0) return 0;
  const g = hash2(ix, iy, seed) % 12;
  a *= a;
  return a * a * (GRAD_X[g] * dx + GRAD_Y[g] * dy);
}

/** 2D simplex noise, roughly in [-1, 1]. */
export function simplex2(x: number, y: number, seed: number): number {
  const s = (x + y) * F2;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const t = (i + j) * G2;
  const x0 = x - (i - t);
  const y0 = y - (j - t);
  const i1 = x0 > y0 ? 1 : 0;
  const j1 = 1 - i1;
  const n =
    corner(i, j, seed, x0, y0) +
    corner(i + i1, j + j1, seed, x0 - i1 + G2, y0 - j1 + G2) +
    corner(i + 1, j + 1, seed, x0 - 1 + 2 * G2, y0 - 1 + 2 * G2);
  return 99 * n;
}

/**
 * Fractal noise: several octaves of simplex noise, roughly in [-1, 1].
 * Each octave is rotated (a 3-4-5 rotation, so the matrix is exact) to hide
 * the lattice direction.
 */
export function fbm(x: number, y: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * simplex2(x, y, seed + o * 1013);
    norm += amp;
    amp *= 0.5;
    const rx = (0.8 * x - 0.6 * y) * 2;
    const ry = (0.6 * x + 0.8 * y) * 2;
    x = rx;
    y = ry;
  }
  return sum / norm;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, v: number): number {
  const t = clamp01((v - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
