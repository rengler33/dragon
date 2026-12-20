import * as THREE from 'three';
import { finish, type Steps } from './steps';
import { bounds, sphere } from './bounds';

/** Numbers handled between pauses: 4,000 triangles. */
const SLICE = 9 * 4000;

/**
 * Piece sizes, in metres, at which a batch sorted by size notes how much of
 * itself is at least that big. Each is the last divided by the square root of two.
 */
const SIZES = Array.from({ length: 19 }, (_, k) => 64 * 2 ** (-k / 2));

/**
 * How many vertices of a geometry built by a Batch sorted by size to draw,
 * when pieces smaller than `smallest` metres across are too small to see.
 * The geometry's largest pieces come first, so drawing fewer vertices leaves
 * out only the small ones.
 *
 * @param detail the geometry's userData.detail
 */
export function verticesWorthDrawing(detail: number[], smallest: number): number {
  for (let k = 0; k < detail.length; k += 2) if (detail[k] <= smallest) return detail[k + 1];
  return detail[detail.length - 1];
}

// Bake the small pieces into a single chunk-local draw call.
export class Batch {
  positions: number[] = [];
  colors: number[] = [];
  private color = new THREE.Color();
  private point = new THREE.Vector3();
  private lamps?: [number,number,number][];
  /** Where each added shape starts and ends in `positions`. */
  private pieces: number[] = [];
  /**
   * @param bySize put the largest pieces first, and note in the geometry's
   *   userData.detail how many vertices the pieces of each size and above
   *   take up, so that from far away the small ones can be left undrawn. See
   *   verticesWorthDrawing(). Not for see-through materials, whose triangles
   *   must keep their order.
   */
  constructor(private readonly litColors?: ReadonlySet<number>, private readonly bySize = false) {}

  add(shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number,
      w: number, h: number, d: number, yaw = 0, slope = 0) {
    const a = shape.getAttribute('position');
    const idx = shape.index;
    const c = this.color.setHex(color);
    const first = this.positions.length;
    if(this.litColors?.has(color)){
      const start=first/3;
      (this.lamps??=[]).push([start,start+(idx?.count??a.count),173+Math.floor(Math.abs(x+z+y)*43)%83]);
    }
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    for (let i = 0; i < (idx?.count ?? a.count); i++) {
      const v = this.point.fromBufferAttribute(a, idx ? idx.getX(i) : i);
      this.positions.push(x + w * v.x * cos + d * v.z * sin, y + h * v.y + slope*d*v.z, z + d * v.z * cos - w * v.x * sin);
      this.colors.push(c.r, c.g, c.b);
    }
    if (this.bySize) this.pieces.push(first, this.positions.length);
  }

  build() {
    return finish(this.steps());
  }

  /**
   * The stretches of `positions` in the order they are to be drawn, as start,
   * end and size. Sizes are measured now, because a builder may move or scale
   * its pieces after adding them. Lit pieces and anything pushed straight
   * into `positions` count as too big ever to leave out.
   */
  private order(): [number, number, number][] {
    const { positions } = this, lit = new Set(this.lamps?.map(([start]) => start * 3));
    const runs: [number, number, number][] = [];
    let covered = 0;
    for (let k = 0; k < this.pieces.length; k += 2) {
      const start = this.pieces[k], end = this.pieces[k + 1];
      if (start > covered) runs.push([covered, start, Infinity]);
      covered = end;
      if (lit.has(start)) {
        runs.push([start, end, Infinity]);
        continue;
      }
      let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = start; i < end; i += 3) {
        const x = positions[i], y = positions[i + 1], z = positions[i + 2];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      runs.push([start, end, Math.hypot(maxX - minX, maxY - minY, maxZ - minZ)]);
    }
    if (covered < positions.length) runs.push([covered, positions.length, Infinity]);
    // Array.sort keeps the order of equals, so the result is the same on every run.
    return runs.sort((a, b) => b[2] - a[2]);
  }

  /** build(), pausing every few thousand triangles. */
  *steps(): Steps<THREE.BufferGeometry | null> {
    const count = this.positions.length;
    if (!count) return null;
    const position = new Float32Array(count), color = new Float32Array(count), normal = new Float32Array(count);
    const { positions, colors } = this;
    const runs: [number, number, number][] = this.bySize ? this.order() : [[0, count, Infinity]];
    const windows = this.lamps && new Uint8Array(count / 3);
    const lamp = new Map(this.bySize ? this.lamps?.map(([start, , value]) => [start * 3, value]) : []);
    if (windows && !this.bySize) for (const [start, end, value] of this.lamps!) windows.fill(value, start, end);
    const detail: number[] = [];
    let to = 0, sinceBreak = 0;
    for (const [start, end, size] of runs) {
      // Every piece before this one is at least as big as each size still to be noted.
      while (detail.length < 2 * SIZES.length && size < SIZES[detail.length / 2]) detail.push(SIZES[detail.length / 2], to / 3);
      const value = lamp.get(start);
      if (windows && value !== undefined) windows.fill(value, to / 3, (to + end - start) / 3);
      for (let i = start; i < end; i++, to++) {
        position[to] = positions[i];
        color[to] = colors[i];
      }
      if ((sinceBreak += end - start) >= SLICE) {
        sinceBreak = 0;
        yield;
      }
    }
    while (detail.length < 2 * SIZES.length) detail.push(SIZES[detail.length / 2], count / 3);
    for (let start = 0; start < count; start += SLICE) {
      const end = Math.min(count, start + SLICE);
      // Flat shading: every corner of a triangle takes the triangle's own normal.
      // The rounding matches what three.js computeVertexNormals stores.
      for (let i = start; i + 8 < end; i += 9) {
        const ax = position[i], ay = position[i + 1], az = position[i + 2];
        const bx = position[i + 3], by = position[i + 4], bz = position[i + 5];
        const ux = position[i + 6] - bx, uy = position[i + 7] - by, uz = position[i + 8] - bz;
        const vx = ax - bx, vy = ay - by, vz = az - bz;
        const nx = Math.fround(uy * vz - uz * vy), ny = Math.fround(uz * vx - ux * vz), nz = Math.fround(ux * vy - uy * vx);
        const scale = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        for (let k = i; k < i + 9; k += 3) {
          normal[k] = nx * scale;
          normal[k + 1] = ny * scale;
          normal[k + 2] = nz * scale;
        }
      }
      yield;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    if (windows) geometry.setAttribute('lamp', new THREE.Uint8BufferAttribute(windows, 1, true));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    if (this.bySize) geometry.userData.detail = detail;
    yield;
    // Found here, so that the first frame to draw the mesh does not have to.
    geometry.boundingSphere = sphere(bounds(position));
    return geometry;
  }
}
