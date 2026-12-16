import * as THREE from 'three';
import { buildChunkData, type ChunkData } from './chunkData';
import { sceneryGeometry } from './scenery';
import { waterfallGeometry } from './waterfalls';
import { bounds, sphere, type Bounds } from './bounds';

export { sphere };

type Numbers = Float32Array | Uint8Array | Uint16Array | Uint32Array;

/** A geometry reduced to its arrays, so it can cross from a worker without being copied. */
export interface PackedGeometry {
  attributes: { name: string; array: Numbers; itemSize: number; normalized: boolean }[];
  index: Numbers | null;
  /** Bounding sphere: centre x, y, z and radius. */
  sphere: Bounds;
}

/** Everything a chunk needs that takes real time to work out. */
export interface BuiltChunk {
  data: ChunkData;
  /** Bounding sphere of the forest mesh. */
  treeSphere: Bounds | null;
  scenery: PackedGeometry | null;
  /** Lantern glows that belong to the scenery: x, y, z and radius for each. */
  halos: number[];
  falls: PackedGeometry | null;
}

function pack(geometry: THREE.BufferGeometry | null): PackedGeometry | null {
  if (!geometry) return null;
  geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere!;
  const attributes = Object.entries(geometry.attributes).map(([name, a]) =>
    ({ name, array: a.array as Numbers, itemSize: a.itemSize, normalized: a.normalized }));
  return { attributes, index: geometry.index ? geometry.index.array as Numbers : null, sphere: [center.x, center.y, center.z, radius] };
}

export function unpack(packed: PackedGeometry): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const a of packed.attributes) geometry.setAttribute(a.name, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
  if (packed.index) geometry.setIndex(new THREE.BufferAttribute(packed.index, 1));
  geometry.boundingSphere = sphere(packed.sphere);
  return geometry;
}

/**
 * Builds a whole chunk: ground, forest, buildings and waterfalls. Runs in a
 * worker while flying, so none of it can hold up a frame.
 */
export function buildChunk(cx: number, cz: number): BuiltChunk {
  const data = buildChunkData(cx, cz);
  const halos: number[] = [];
  const scenery = pack(sceneryGeometry(cx, cz, halos));
  return {
    data,
    treeSphere: data.treeCount > 0 ? bounds(data.treePositions) : null,
    scenery,
    halos,
    falls: pack(waterfallGeometry(cx, cz)),
  };
}

/** The buffers to hand over, not copy, when posting a built chunk from a worker. */
export function transferables(chunk: BuiltChunk): ArrayBuffer[] {
  const { data } = chunk;
  const list = [data.positions, data.normals, data.colors, data.surfaces, data.treePositions, data.treeNormals, data.treeColors]
    .map(a => a.buffer as ArrayBuffer);
  for (const g of [chunk.scenery, chunk.falls]) {
    if (!g) continue;
    for (const a of g.attributes) list.push(a.array.buffer as ArrayBuffer);
    if (g.index) list.push(g.index.buffer as ArrayBuffer);
  }
  return [...new Set(list)];
}
