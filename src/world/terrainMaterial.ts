import * as THREE from 'three';
import { CHUNK_SEGMENTS, CHUNK_SIZE, CHUNK_VERTS } from './chunkData';
import { hash01 } from './noise';

const SIZE = 256;

// Smooth noise that repeats exactly every `period` cells, so the texture tiles.
function tiling(u: number, v: number, period: number, seed: number): number {
  const x = u * period, y = v * period;
  const i = Math.floor(x), j = Math.floor(y);
  const fx = x - i, fy = y - j;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const at = (a: number, b: number) => hash01(((a % period) + period) % period, ((b % period) + period) % period, seed + period);
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
  const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
  return top + (bottom - top) * sy;
}

function layered(u: number, v: number, seed: number): number {
  return (tiling(u, v, 8, seed) * 8 + tiling(u, v, 16, seed) * 4 + tiling(u, v, 32, seed) * 2 + tiling(u, v, 64, seed)) / 15;
}

/**
 * One small repeating texture carries all the surface detail.
 * R: grain. G, B: the slope of the grain east and south, for lighting. A: a second, unrelated pattern.
 */
let shared: THREE.DataTexture | undefined;
export function detailTexture(): THREE.DataTexture {
  return shared ??= makeDetail();
}

function makeDetail(): THREE.DataTexture {
  const grain = new Float32Array(SIZE * SIZE);
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) grain[j * SIZE + i] = layered(i / SIZE, j / SIZE, 71);
  const data = new Uint8Array(SIZE * SIZE * 4);
  const wrap = (k: number) => (k + SIZE) % SIZE;
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const o = (j * SIZE + i) * 4;
      data[o] = 255 * grain[j * SIZE + i];
      data[o + 1] = 127.5 + 900 * (grain[j * SIZE + wrap(i + 1)] - grain[j * SIZE + wrap(i - 1)]);
      data[o + 2] = 127.5 + 900 * (grain[wrap(j + 1) * SIZE + i] - grain[wrap(j - 1) * SIZE + i]);
      data[o + 3] = 255 * layered(i / SIZE, j / SIZE, 977);
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Tiles along each side of the ground atlas. No two loaded chunks are this many chunks apart. */
export const ATLAS_TILES = 20;
const TILE = CHUNK_VERTS, ATLAS = ATLAS_TILES * TILE;

/**
 * Two pictures that between them hold, for every vertex of every loaded
 * chunk, what the ground there is made of: its colour and rock strata in one,
 * its surface normal and granite speckle in the other. A chunk's tile is found
 * from its own coordinates, wrapping round the atlas, so nothing has to keep
 * track of which tiles are free.
 *
 * The ground shader reads colour and lighting from here, not from the
 * vertices. That is what lets distant ground be drawn with a fraction of the
 * triangles and look the same.
 */
export class GroundAtlas {
  readonly tint = blank(THREE.HalfFloatType);
  readonly relief = blank(THREE.UnsignedByteType);
  private readonly tintTile = new THREE.DataTexture(null, TILE, TILE, THREE.RGBAFormat, THREE.HalfFloatType);
  private readonly reliefTile = new THREE.DataTexture(null, TILE, TILE, THREE.RGBAFormat, THREE.UnsignedByteType);
  private readonly at = new THREE.Vector2();
  private waiting: { cx: number; cz: number; tint: Uint16Array; relief: Uint8Array }[] = [];

  /** The tile a chunk uses, counted along the atlas row by row. */
  static slot(cx: number, cz: number): number {
    const wrap = (n: number) => ((n % ATLAS_TILES) + ATLAS_TILES) % ATLAS_TILES;
    return wrap(cz) * ATLAS_TILES + wrap(cx);
  }

  /** Queues a chunk's tiles. They reach the graphics card at the next send(). */
  put(cx: number, cz: number, tint: Uint16Array, relief: Uint8Array): void {
    this.waiting.push({ cx, cz, tint, relief });
  }

  /** Call once a frame before drawing. */
  send(renderer: THREE.WebGLRenderer): void {
    if (!this.waiting.length) return;
    for (const { cx, cz, tint, relief } of this.waiting) {
      const slot = GroundAtlas.slot(cx, cz);
      this.at.set((slot % ATLAS_TILES) * TILE, Math.floor(slot / ATLAS_TILES) * TILE);
      this.tintTile.image.data = tint;
      renderer.copyTextureToTexture(this.tintTile, this.tint, null, this.at);
      this.reliefTile.image.data = relief;
      renderer.copyTextureToTexture(this.reliefTile, this.relief, null, this.at);
    }
    this.waiting = [];
  }
}

function blank(type: THREE.TextureDataType): THREE.DataTexture {
  const texture = new THREE.DataTexture(null, ATLAS, ATLAS, THREE.RGBAFormat, type);
  // Space is set aside on the graphics card and filled in a tile at a time.
  texture.source.dataReady = false;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/**
 * The ground material. The atlas says what the ground is made of; without
 * one, as for rock pillars built as their own meshes, the vertices do, in
 * their colour, normal and surface. The shader adds what a mesh this coarse
 * cannot: grain, mottling and small bumps everywhere, layers that follow
 * height on rock faces, and flecks and water stains on granite.
 *
 * Every repeat distance divides the chunk size, so the pattern is seamless
 * across chunks while only ever using chunk-local positions.
 */
export function terrainMaterial(atlas?: GroundAtlas): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: !atlas });
  const detail = { value: detailTexture() };
  material.onBeforeCompile = shader => {
    shader.uniforms.detailMap = detail;
    if (atlas) {
      shader.uniforms.groundTint = { value: atlas.tint };
      shader.uniforms.groundRelief = { value: atlas.relief };
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLocal;
        ${atlas ? 'varying vec2 vTile;' : `attribute vec2 surface;
        varying vec3 vFacing;
        varying vec2 vSurface;`}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLocal = position;
        ${atlas ? `// The first texel of this chunk's tile. The chunk's place in the world picks the tile.
        vTile = mod(floor(modelMatrix[3].xz / ${CHUNK_SIZE}.0 + 0.5), ${ATLAS_TILES}.0) * ${TILE}.0 + 0.5;` : `vFacing = normal;
        vSurface = surface;`}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D detailMap;
        varying vec3 vLocal;
        ${atlas ? `uniform sampler2D groundTint;
        uniform sampler2D groundRelief;
        varying vec2 vTile;` : `varying vec3 vFacing;
        varying vec2 vSurface;`}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${atlas ? `// One texel for each vertex. Staying inside the chunk keeps its neighbours' tiles out.
        vec2 groundAt = (vTile + clamp(vLocal.xz, 0.0, ${CHUNK_SIZE}.0) / ${CHUNK_SIZE / CHUNK_SEGMENTS}.0) / ${ATLAS}.0;
        vec4 groundColor = texture2D(groundTint, groundAt);
        vec4 groundShape = texture2D(groundRelief, groundAt);
        vec3 groundNormal = normalize(groundShape.xyz * 2.0 - 1.0);
        diffuseColor.rgb *= groundColor.rgb;
        float strata = groundColor.a, speckle = groundShape.a;` : `vec3 groundNormal = normalize(vFacing);
        float strata = vSurface.x, speckle = vSurface.y;`}
        // Most ground is neither cliff nor rock, and there the lookups that only cliffs and rock
        // need are skipped. A lookup inside a branch cannot work out for itself how fast the
        // pattern is changing across the screen, so that is worked out here and handed to it.
        vec3 acrossX = dFdx(vLocal), acrossY = dFdy(vLocal);
        // On a cliff the pattern is laid against the face, not stretched down it.
        vec3 facing = abs(groundNormal);
        float face = 1.0 - smoothstep(0.55, 0.9, facing.y);
        vec4 fine = texture2D(detailMap, vLocal.xz / 16.0);
        if (face > 0.0) {
          vec4 side = (textureGrad(detailMap, vec2(vLocal.z, vLocal.y * 1.5) / 16.0, vec2(acrossX.z, acrossX.y * 1.5) / 16.0, vec2(acrossY.z, acrossY.y * 1.5) / 16.0) * facing.x
            + textureGrad(detailMap, vec2(vLocal.x, vLocal.y * 1.5) / 16.0, vec2(acrossX.x, acrossX.y * 1.5) / 16.0, vec2(acrossY.x, acrossY.y * 1.5) / 16.0) * facing.z) / (facing.x + facing.z + 0.0001);
          fine = mix(fine, side, face);
        }
        float close = texture2D(detailMap, vLocal.xz / 4.0 + 0.21).r;
        vec4 mid = texture2D(detailMap, vLocal.xz / 128.0 + 0.37);
        float rock = max(strata, speckle);
        float shade = (fine.r - 0.5) * (0.24 + 0.2 * rock) + (close - 0.5) * 0.16 + (mid.a - 0.5) * 0.28;
        // Rock layers follow height and bend a little from place to place.
        float level = vLocal.y + (mid.r - 0.5) * 14.0;
        float levelX = dFdx(level), levelY = dFdy(level);
        if (strata > 0.0) {
          float thick = textureGrad(detailMap, vec2(0.61, level / 96.0), vec2(0.0, levelX / 96.0), vec2(0.0, levelY / 96.0)).a;
          float thin = textureGrad(detailMap, vec2(0.13, level / 24.0), vec2(0.0, levelX / 24.0), vec2(0.0, levelY / 24.0)).r;
          shade += strata * ((thick - 0.5) * 0.85 + (thin - 0.5) * 0.45);
        }
        // Granite: dark flecks, and stains running down the steep faces.
        if (speckle > 0.0) {
          float fleck = smoothstep(0.56, 0.72, textureGrad(detailMap, vLocal.xz / 8.0 + 0.5, acrossX.xz / 8.0, acrossY.xz / 8.0).a);
          float stain = textureGrad(detailMap, vec2((vLocal.x + vLocal.z) / 32.0, vLocal.y / 256.0),
            vec2((acrossX.x + acrossX.z) / 32.0, acrossX.y / 256.0), vec2((acrossY.x + acrossY.z) / 32.0, acrossY.y / 256.0)).a;
          shade -= speckle * (0.2 * fleck + 0.38 * face * smoothstep(0.45, 0.7, stain));
        }
        diffuseColor.rgb *= 1.0 + shade;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 bump = (fine.gb - 0.5) * (0.55 + 1.5 * rock) + (mid.gb - 0.5) * 1.1;
        ${atlas ? 'normal = normalize(mat3(viewMatrix) * (groundNormal + vec3(-bump.x, 0.0, -bump.y)));'
          : 'normal = normalize(normal + mat3(viewMatrix) * vec3(-bump.x, 0.0, -bump.y));'}`);
  };
  // The two kinds are different programs.
  material.customProgramCacheKey = () => (atlas ? 'ground-atlas' : 'ground-vertex');
  return material;
}
