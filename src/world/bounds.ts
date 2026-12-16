import * as THREE from 'three';

/**
 * Bounding spheres worked out while a model is built. Left to three.js, the
 * sphere is found the first time a mesh is drawn, which for a large model
 * holds up that frame.
 */
export type Bounds = [x: number, y: number, z: number, radius: number];

export function sphere([x, y, z, radius]: Bounds): THREE.Sphere {
  return new THREE.Sphere(new THREE.Vector3(x, y, z), radius);
}

/** The same sphere three.js would compute: centred on the bounding box. */
export function bounds(positions: Float32Array): Bounds {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
  let r2 = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const dx = positions[i] - cx, dy = positions[i + 1] - cy, dz = positions[i + 2] - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) r2 = d2;
  }
  return [cx, cy, cz, Math.sqrt(r2)];
}
