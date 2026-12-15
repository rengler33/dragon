import { railDistance, railOrigin, stations } from './railway';
import { districtAt, nearestProvince, districts, type District } from './districts';
import { terrainColor, type RGB } from './chunkData';
import { CANOPY, speciesAt, type Species } from './flora';
import { hash01 } from './noise';
import { gardenCenter } from './regions';
import { canopyAt, castleAt, heightAt, isCapital, land, REGION, villageAt } from './terrain';
import { volcanoCenter } from './volcanic';
import { wonders } from './wonders';

/**
 * Pure minimap tiles: no DOM, so they can be built in a Web Worker and tested.
 * A tile is a square of the world seen from above with north (-Z) at the top
 * and east (+X) on the right, one pixel per MAP_TILE / MAP_PIXELS metres.
 */
export const MAP_TILE = 512;
export const MAP_PIXELS = 64;
const STEP = MAP_TILE / MAP_PIXELS;

export type MapIcon = District['kind'] | 'rail' | 'capital' | 'castle' | 'village' | 'tree' | 'volcano' | 'glass';
export interface MapFeature { icon: MapIcon; x: number; z: number }
export interface MapTile { tx: number; tz: number; pixels: Uint8ClampedArray; features: MapFeature[] }

// The same sun as the game, so slopes are lit from the same side.
const SUN = (() => { const l = Math.hypot(0.5, 1, 0.35); return [0.5 / l, 1 / l, 0.35 / l]; })();
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
// Forests take the colour of the trees that grow there, a little darker for the shade between them.
const CANOPIES = Object.fromEntries(Object.entries(CANOPY).map(([species, hex]) =>
  [species, [0.6 * linear((hex >> 16 & 255) / 255), 0.6 * linear((hex >> 8 & 255) / 255), 0.6 * linear((hex & 255) / 255)]])) as unknown as Record<Species, RGB>;
const WATER: RGB = [0.028, 0.55, 0.64];
const DEEP: RGB = [0.012, 0.13, 0.36];

const toSrgb = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

export function buildMapTile(tx: number, tz: number): MapTile {
  const x0 = tx * MAP_TILE, z0 = tz * MAP_TILE;
  // Heights at pixel centres with a one-pixel border for slopes.
  const W = MAP_PIXELS + 2;
  const heights = new Float64Array(W * W);
  const shapes = Array.from({ length: W * W }, () => ({ ...land }));
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      heights[j * W + i] = heightAt(x0 + (i - 0.5) * STEP, z0 + (j - 0.5) * STEP);
      Object.assign(shapes[j * W + i], land);
    }
  }

  const pixels = new Uint8ClampedArray(MAP_PIXELS * MAP_PIXELS * 4);
  for (let j = 0; j < MAP_PIXELS; j++) {
    for (let i = 0; i < MAP_PIXELS; i++) {
      const k = (j + 1) * W + i + 1, h = heights[k];
      const wx = x0 + (i + 0.5) * STEP, wz = z0 + (j + 0.5) * STEP;
      let nx = heights[k - 1] - heights[k + 1], ny = 2 * STEP, nz = heights[k - W] - heights[k + W];
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      let c: RGB;
      if (h < 0) {
        const t = Math.min(1, -h / 90);
        c = [WATER[0] + (DEEP[0] - WATER[0]) * t, WATER[1] + (DEEP[1] - WATER[1]) * t, WATER[2] + (DEEP[2] - WATER[2]) * t];
      } else {
        c = terrainColor(wx, wz, h, ny, shapes[k]);
        const trees = 0.7 * canopyAt(wx, wz, h) / 24;
        if (trees > 0) {
          const leaf = CANOPIES[speciesAt(wx, wz, h, hash01(i + tx * MAP_PIXELS, j + tz * MAP_PIXELS, 9), hash01(i + tx * MAP_PIXELS, j + tz * MAP_PIXELS, 10), shapes[k].granite)];
          c = [c[0] + (leaf[0] - c[0]) * trees, c[1] + (leaf[1] - c[1]) * trees, c[2] + (leaf[2] - c[2]) * trees];
        }
        // Flat ground keeps its colour; slopes facing the sun brighten and the rest darken.
        const light = 0.3 + 0.7 * Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) / SUN[1];
        c = [c[0] * light, c[1] * light, c[2] * light];
      }
      if(railDistance(wx,wz)<6) c=[0.22,0.14,0.10];
      const o = (j * MAP_PIXELS + i) * 4;
      pixels[o] = toSrgb(Math.min(1, c[0]));
      pixels[o + 1] = toSrgb(Math.min(1, c[1]));
      pixels[o + 2] = toSrgb(Math.min(1, c[2]));
      pixels[o + 3] = 255;
    }
  }
  return { tx, tz, pixels, features: mapFeatures(tx, tz) };
}

/** Features whose position lies inside the tile, so each appears in exactly one tile. */
export function mapFeatures(tx: number, tz: number): MapFeature[] {
  const x0 = tx * MAP_TILE, z0 = tz * MAP_TILE;
  const inside = (p: { x: number; z: number }) => p.x >= x0 && p.x < x0 + MAP_TILE && p.z >= z0 && p.z < z0 + MAP_TILE;
  const found: MapFeature[] = [];
  const add = (icon: MapIcon, p: { x: number; z: number } | null | undefined) => {
    if (p && inside(p)) found.push({ icon, x: p.x, z: p.z });
  };
  // Castles, villages and trees are placed per region and stay well inside it.
  const i0 = Math.floor(x0 / REGION + 0.5) - 1, i1 = Math.floor((x0 + MAP_TILE) / REGION + 0.5) + 1;
  const j0 = Math.floor(z0 / REGION + 0.5) - 1, j1 = Math.floor((z0 + MAP_TILE) / REGION + 0.5) + 1;
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const castle = castleAt(i * REGION, j * REGION);
      add(castle && isCapital(castle) ? 'capital' : 'castle', castle);
      // A village sits within 31 m in x and 170 m in z of these probes (see villageAt).
      for (const side of [-1, 1]) add('village', villageAt(i * REGION + side * 671, j * REGION + 265));
      for (const w of wonders(i, j)) if (w.kind === 'tree' && !w.scale) add('tree', w);
    }
  }
  for(const zone of districts){
    const x=zone.x+16000*Math.round((x0-zone.x)/16000);
    const z=zone.z+16000*Math.round((z0-zone.z)/16000);
    if(inside({x,z}) && districtAt(x,z)?.zone.kind===zone.kind)add(zone.kind,{x,z});
  }
  const province=nearestProvince(x0,z0);
  if(province)add(province.kind,province);
  const origin=railOrigin(x0,z0);
  for(const stop of stations) add('rail',{x:origin.x+stop.x,z:origin.z+stop.z});
  add('volcano', volcanoCenter(x0 + MAP_TILE / 2, z0 + MAP_TILE / 2));
  add('glass', gardenCenter(x0 + MAP_TILE / 2, z0 + MAP_TILE / 2));
  return found;
}
