import * as THREE from 'three';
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

/**
 * The ground material. Vertex colours say what the ground is made of. The
 * shader adds what a mesh this coarse cannot: grain, mottling and small bumps
 * everywhere, layers that follow height on rock faces, and flecks and water
 * stains on granite.
 *
 * Every repeat distance divides the chunk size, so the pattern is seamless
 * across chunks while only ever using chunk-local positions.
 */
export function terrainMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const detail = { value: detailTexture() };
  material.onBeforeCompile = shader => {
    shader.uniforms.detailMap = detail;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 surface;
        varying vec3 vLocal;
        varying vec3 vFacing;
        varying vec2 vSurface;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLocal = position;
        vFacing = normal;
        vSurface = surface;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D detailMap;
        varying vec3 vLocal;
        varying vec3 vFacing;
        varying vec2 vSurface;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // On a cliff the pattern is laid against the face, not stretched down it.
        vec3 facing = abs(normalize(vFacing));
        float face = 1.0 - smoothstep(0.55, 0.9, facing.y);
        vec4 side = (texture2D(detailMap, vec2(vLocal.z, vLocal.y * 1.5) / 16.0) * facing.x
          + texture2D(detailMap, vec2(vLocal.x, vLocal.y * 1.5) / 16.0) * facing.z) / (facing.x + facing.z + 0.0001);
        vec4 fine = mix(texture2D(detailMap, vLocal.xz / 16.0), side, face);
        float close = texture2D(detailMap, vLocal.xz / 4.0 + 0.21).r;
        vec4 mid = texture2D(detailMap, vLocal.xz / 128.0 + 0.37);
        float strata = vSurface.x, speckle = vSurface.y;
        float rock = max(strata, speckle);
        float shade = (fine.r - 0.5) * (0.24 + 0.2 * rock) + (close - 0.5) * 0.16 + (mid.a - 0.5) * 0.28;
        // Rock layers follow height and bend a little from place to place.
        float level = vLocal.y + (mid.r - 0.5) * 14.0;
        float thick = texture2D(detailMap, vec2(0.61, level / 96.0)).a;
        float thin = texture2D(detailMap, vec2(0.13, level / 24.0)).r;
        shade += strata * ((thick - 0.5) * 0.85 + (thin - 0.5) * 0.45);
        // Granite: dark flecks, and stains running down the steep faces.
        float fleck = smoothstep(0.56, 0.72, texture2D(detailMap, vLocal.xz / 8.0 + 0.5).a);
        float stain = texture2D(detailMap, vec2((vLocal.x + vLocal.z) / 32.0, vLocal.y / 256.0)).a;
        shade -= speckle * (0.2 * fleck + 0.38 * face * smoothstep(0.45, 0.7, stain));
        diffuseColor.rgb *= 1.0 + shade;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 bump = (fine.gb - 0.5) * (0.55 + 1.5 * rock) + (mid.gb - 0.5) * 1.1;
        normal = normalize(normal + mat3(viewMatrix) * vec3(-bump.x, 0.0, -bump.y));`);
  };
  return material;
}
