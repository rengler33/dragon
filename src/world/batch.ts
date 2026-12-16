import * as THREE from 'three';
import { finish, type Steps } from './steps';
import { bounds, sphere } from './bounds';

/** Numbers handled between pauses: 4,000 triangles. */
const SLICE = 9 * 4000;

// Bake the small pieces into a single chunk-local draw call.
export class Batch {
  positions: number[] = [];
  colors: number[] = [];
  private color = new THREE.Color();
  private point = new THREE.Vector3();
  private lamps?: [number,number,number][];
  constructor(private readonly litColors?: ReadonlySet<number>) {}

  add(shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number,
      w: number, h: number, d: number, yaw = 0, slope = 0) {
    const a = shape.getAttribute('position');
    const idx = shape.index;
    const c = this.color.setHex(color);
    if(this.litColors?.has(color)){
      const start=this.positions.length/3;
      (this.lamps??=[]).push([start,start+(idx?.count??a.count),173+Math.floor(Math.abs(x+z+y)*43)%83]);
    }
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    for (let i = 0; i < (idx?.count ?? a.count); i++) {
      const v = this.point.fromBufferAttribute(a, idx ? idx.getX(i) : i);
      this.positions.push(x + w * v.x * cos + d * v.z * sin, y + h * v.y + slope*d*v.z, z + d * v.z * cos - w * v.x * sin);
      this.colors.push(c.r, c.g, c.b);
    }
  }

  build() {
    return finish(this.steps());
  }

  /** build(), pausing every few thousand triangles. */
  *steps(): Steps<THREE.BufferGeometry | null> {
    const count = this.positions.length;
    if (!count) return null;
    const position = new Float32Array(count), color = new Float32Array(count), normal = new Float32Array(count);
    const { positions, colors } = this;
    for (let start = 0; start < count; start += SLICE) {
      const end = Math.min(count, start + SLICE);
      for (let i = start; i < end; i++) {
        position[i] = positions[i];
        color[i] = colors[i];
      }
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
    if(this.lamps){
      const windows=new Uint8Array(count/3);
      for(const [start,end,value] of this.lamps)windows.fill(value,start,end);
      geometry.setAttribute('lamp',new THREE.Uint8BufferAttribute(windows,1,true));
    }
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    yield;
    // Found here, so that the first frame to draw the mesh does not have to.
    geometry.boundingSphere = sphere(bounds(position));
    return geometry;
  }
}
