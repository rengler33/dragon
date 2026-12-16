import * as THREE from 'three';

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
    if (!this.positions.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if(this.lamps){
      const windows=new Uint8Array(this.positions.length/3);
      for(const [start,end,value] of this.lamps)windows.fill(value,start,end);
      geometry.setAttribute('lamp',new THREE.Uint8BufferAttribute(windows,1,true));
    }
    geometry.computeVertexNormals();
    return geometry;
  }
}
