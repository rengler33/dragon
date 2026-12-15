import * as THREE from 'three';

// Bake the small pieces into a single chunk-local draw call.
export class Batch {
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
