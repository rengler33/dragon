import { pan } from './expeditions';
import { braid, brook } from './highCountry';
import { mineralRadius, riceLevel, riceCrop } from './naturalSites';
import { coast } from './coasts';
import { meadowFarmAt } from './farms';
import { districtAt } from './districts';
import { DENSITY, speciesAt, type Species } from './flora';
import { outcropAt } from './outcrops';
import { gardenAt } from './regions';
import { heatAt, lavaAt } from './volcanic';
import { climateAt, groundTint, snowCover } from './climate';
import { roadDistance } from './roads';
import { clamp01, fbm, hash01, simplex2, smoothstep } from './noise';
import { isCapital, castleAt, canopyAt, forestAt, heightAt, land, type Land, WORLD_SEED } from './terrain';

/**
 * Pure chunk generation: no three.js, no DOM, so it can be unit tested and
 * later moved into a Web Worker unchanged.
 *
 * All vertex positions are local to the chunk (0..CHUNK_SIZE). The renderer
 * places the chunk with a mesh transform. Keeping geometry chunk-local is what
 * keeps rendering precise far from the start point, so do not bake world
 * coordinates into vertex data.
 */

export const CHUNK_SIZE = 256;
export const CHUNK_SEGMENTS = 64;
export const CHUNK_VERTS = CHUNK_SEGMENTS + 1;
const CELL = CHUNK_SIZE / CHUNK_SEGMENTS;

/** Trees sit on a world-wide lattice of jittered cells. */
const TREE_CELL = 16;
const TREE_CELLS_PER_CHUNK = CHUNK_SIZE / TREE_CELL;

export interface ChunkData {
  cx: number;
  cz: number;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Two numbers per vertex for the terrain shader: rock strata and granite speckle, each 0 to 1. */
  surfaces: Float32Array;
  minY: number;
  maxY: number;
  /**
   * How far, in metres, the ground drawn at each coarser level of detail
   * strays from the full grid at its worst point. One entry for each of
   * LOD_STEPS after the first.
   */
  lodError: number[];
  /**
   * Every tree twice over: the first treeVertices corners are the full trees,
   * and the rest are the same trees with fewer sides, for drawing from afar.
   */
  treePositions: Float32Array;
  treeNormals: Float32Array;
  treeColors: Float32Array;
  treeVertices: number;
  treeCount: number;
}

export type RGB = readonly [number, number, number];

/** sRGB hex to linear RGB. Colour only, so Math.pow is fine here. */
function rgb(hex: number): RGB {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return [lin(((hex >> 16) & 255) / 255), lin(((hex >> 8) & 255) / 255), lin((hex & 255) / 255)];
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const GRASS_LIGHT = rgb(0x8fd45a);
const GRASS_DARK = rgb(0x4fa64a);
const ROAD = rgb(0xe0b47d);
const PAVING = rgb(0xc19b78);
const SAND = rgb(0xe9d9a0);
const SEABED = rgb(0x5b8f8a);
const ROCK = rgb(0x8d8478);
const DUNE = rgb(0xf6cf83);
const OCHRE = rgb(0xd88a43);
const SANDSTONE = rgb(0xb44f31);
const SLATE = rgb(0x67708b);
const TUNDRA = rgb(0x6b917e);
const ICE = rgb(0xb7d8f2);
const SNOW = rgb(0xf7fbff);
const TRUNK = rgb(0x7a5230);
const MAPLE = rgb(0xd85a39);
const GOLD = rgb(0xffbe47);
const BLACK: RGB = [0, 0, 0];
const WHITE: RGB = [1, 1, 1];
const BARK_DARK = rgb(0x5c4031);
const BARK_RED = rgb(0x9a5a3a);
const BARK_GREY = rgb(0x8c887c);
const BARK_WHITE = rgb(0xe9e5d8);
const REDWOOD = rgb(0xa04e2c);
const BAOBAB = rgb(0xa58a78);
const PALM_TRUNK = rgb(0xa88a62);
const COCONUT = rgb(0x6b4a2a);
const SPRUCE_A = rgb(0x17574c);
const SPRUCE_B = rgb(0x2f7a52);
const LARCH_A = rgb(0xd9a531);
const LARCH_B = rgb(0xe9c755);
const PINE_A = rgb(0x24603a);
const PINE_B = rgb(0x3f8045);
const UMBRELLA = rgb(0x4c8f3f);
const BIRCH_A = rgb(0x8fbf45);
const BIRCH_B = rgb(0xc4d455);
const OAK_A = rgb(0x2f7d38);
const OAK_B = rgb(0x5c9c3c);
const BEECH_A = rgb(0x5aa648);
const BEECH_B = rgb(0x86bf55);
const MAPLE_GREEN = rgb(0x4f9a3f);
const RUSSET = rgb(0xb5622b);
const COPPER = rgb(0xc9772f);
const WILLOW_A = rgb(0x86bd5f);
const WILLOW_B = rgb(0xb1d477);
const CYPRESS_A = rgb(0x1d4b36);
const CYPRESS_B = rgb(0x2f6645);
const OLIVE_A = rgb(0x7f9a80);
const OLIVE_B = rgb(0xa3b596);
const ACACIA_A = rgb(0x7d9638);
const ACACIA_B = rgb(0xa2ad4a);
const PALM_A = rgb(0x3f9648);
const PALM_B = rgb(0x6db651);
const JUNGLE_A = rgb(0x165f31);
const JUNGLE_B = rgb(0x2f8a3f);
const KAPOK = rgb(0x58a548);
const STRAW = rgb(0xc6c268);
const LIMESTONE_A = rgb(0x9c917e);
const LIMESTONE_B = rgb(0xcbbfa3);
const SCREE = rgb(0xb9ad95);
const HEATH = rgb(0x8f9c58);
const CRAG_A = rgb(0x7d7e87);
const CRAG_B = rgb(0xa5a29b);
const GRANITE_A = rgb(0xa5a39d);
const GRANITE_B = rgb(0xd8d5cc);
const GRANITE_DARK = rgb(0x66656b);

const FLAT: Land = { cut: 0, peaks: 0, granite: 0, dome: 0, plateau: 0 };

/**
 * How the shader should texture the point most recently passed to terrainColor:
 * strata draws rock layers that follow height, speckle draws granite grain and
 * stains. Both are 0 on grass, sand and snow.
 */
export const surface = { strata: 0, speckle: 0 };

/**
 * @param shape what formed the land here: pass the `land` record from terrain.ts,
 *   read straight after heightAt for the same point.
 */
export function terrainColor(wx: number, wz: number, h: number, ny: number, shape: Land = FLAT): RGB {
  const tint = groundTint(wx,wz);
  let c = mix(GRASS_LIGHT, GRASS_DARK, tint);
  // Drifts of dry, straw-coloured grass break up the green.
  const dry = smoothstep(0.08, 0.5, fbm(wx / 1100, wz / 1100, 2, WORLD_SEED + 405));
  c = mix(c, STRAW, 0.5 * dry * (1 - 0.6 * tint));
  const site = castleAt(wx, wz);
  if (site) {
    const distance = Math.hypot(wx - site.x, wz - site.z);
    c = isCapital(site) ? mix(c, PAVING, smoothstep(348, 336, distance)) : mix(c, GRASS_DARK, smoothstep(69, 42, distance));
  }
  c = mix(SAND, c, smoothstep(1.5, 4, h));
  const steep = 1 - smoothstep(0.6, 0.8, ny);
  c = mix(c, mix(ROCK, LIMESTONE_A, smoothstep(0, 40, shape.plateau)), steep);
  let strata = steep, speckle = 0;

  // River valleys and canyons: walls of layered stone, benches of pale scree.
  const canyon = smoothstep(3, 16, shape.cut) * smoothstep(2.5, 7, h);
  if (canyon > 0) {
    const bench = smoothstep(0.82, 0.95, ny);
    const wall = mix(LIMESTONE_A, LIMESTONE_B, 0.5 + 0.5 * Math.cos(h * 0.137 + 3 * tint));
    c = mix(c, mix(mix(wall, SCREE, 0.7 * bench), c, 0.3 * bench), canyon);
    strata = Math.max(strata, canyon * (1 - 0.6 * bench));
  }

  const climate = climateAt(wx,wz);
  if (climate<0) {
    const sand = mix(DUNE,OCHRE,clamp01(tint*0.64 + (1-ny)*2.1));
    const bluff = mix(SANDSTONE,OCHRE,0.22+0.19*Math.cos(h*0.52));
    const desert = mix(sand,bluff,Math.max(smoothstep(0.96,0.82,ny),smoothstep(108,155,h),canyon));
    c = mix(c,desert,smoothstep(0,0.82,-climate));
  }
  const alpine = smoothstep(0.05,0.49,climate);
  const scree = mix(TUNDRA,SLATE,Math.max(smoothstep(225,415,h),smoothstep(0.97,0.83,ny)));
  c = mix(c,scree,alpine);

  // Ranges outside the alpine zones: heath on the shoulders, bare crags above.
  const high = smoothstep(90, 300, shape.peaks) * (1 - alpine);
  if (high > 0) {
    const crag = 1 - smoothstep(0.74, 0.92, ny);
    c = mix(c, mix(HEATH, CRAG_A, crag), high * Math.max(crag, 0.62 * smoothstep(-0.6, -0.2, climate)));
    c = mix(c, CRAG_B, high * crag * tint * 0.6);
    speckle = high * crag * 0.6;
    strata = Math.max(strata * (1 - 0.5 * high), 0.4 * high * crag);
  }

  // Granite country: pale domes and slabs, stained dark where water runs down.
  if (shape.granite > 0) {
    const slab = smoothstep(0.05, 0.4, simplex2(wx / 210, wz / 210, WORLD_SEED + 406));
    const bare = shape.granite * Math.max(smoothstep(2, 16, shape.dome), steep, slab * smoothstep(5, 9, h));
    const stone = mix(mix(GRANITE_A, GRANITE_B, tint), GRANITE_DARK, 0.3 * (1 - smoothstep(0.55, 0.85, ny)));
    c = mix(c, stone, bare);
    speckle = Math.max(speckle, bare);
    strata *= 1 - bare;
  }

  const coverage = snowCover(climate,h,ny,tint);
  if(coverage>0){
    // Gentle wind streaks reveal the contours even on fully white slopes.
    const drift=simplex2(wx/82,wz/19+2*tint,WORLD_SEED+406);
    const powder=clamp01((ny-.59)*2.1+.16*tint+.16*drift);
    c=mix(c,mix(ICE,SNOW,powder),coverage);
  }
  c = mix(c, SEABED, smoothstep(0, -10, h));
  let soft = Math.max(coverage, smoothstep(0, -6, h));
  const heat=heatAt(wx,wz);
  if (heat>0) {
    const basalt=mix([0.018,0.009,0.028],[0.19,0.07,0.082],tint*ny);
    const lava=lavaAt(wx,wz);
    c=mix(c,mix(basalt,[3.6,0.035+0.54*lava**5,0.006],lava),heat);
    soft = Math.max(soft, heat * lava);
  }
  const district=districtAt(wx,wz);
  if(district){
    const {zone,weight}=district;
    c=mix(c,mix(zone.ground,[0.05,0.04,0.08],tint*0.35),weight);
    const {dx,dz}=district;
    if(zone.kind==='mars'){
      const dust=simplex2(dx/62,dz/47,752);
      const ripples=Math.sin(dx*.43+dz*.17+4*dust);
      c=mix(c,mix([.24,.045,.022],[.9,.366,.128],clamp01(.36+.29*dust+.1*ripples+.22*tint-.36*steep)),weight);
    }
    if(zone.kind==='vlei'){
      const dune=mix([.35,.048,.018],[1,.37,.059],clamp01(.41+.23*tint+.32*Math.sin(dx/68.5+1.24*Math.sin(dz/217+zone.phase))));
      c=mix(c,mix([.99,.9,.72],dune,smoothstep(.78,.88,pan(dx,dz,zone.phase))),weight);
    }
    if(zone.kind==='beehives'){
      const band=Math.sin(h*.24+.9*Math.sin(h*.37)+.5*simplex2(dx/32,dz/36,86));
      const wall=mix([.079,.039,.031],[.93,.314,.057],smoothstep(-.33,.02,band));
      c=mix(c,mix([.46,.232,.071],wall,smoothstep(43,62,h)),weight);
    }
    if(zone.kind==='fuji'){
      const ash=mix([.11,.17,.086],[.13,.094,.125],smoothstep(63,219,h));
      const streak=67*Math.sin(33*Math.atan2(dx+122,dz+480))+37*simplex2(dx/42,dz/52,18);
      c=mix(c,mix(ash,[1,.954,.97],smoothstep(326,402,h+streak)),weight);
    }
    if(zone.kind==='sonora')c=mix(c,mix([.79,.438,.18],[.25,.083,.051],clamp01(.41*steep+.6*tint)),weight);
    if(zone.kind==='karstlakes'||zone.kind==='torrent'){
      c=mix(c,mix([.087,.071,.062],[.067,.264,.057],smoothstep(.48,.91,ny)*(.61+.38*tint)),weight);
    }
    if(zone.kind==='hollow'){
      const lane=Math.abs(Math.abs(dx-brook(dz))-56);
      const grass=mix([.069,.247,.021],[.43,.68,.087],.44+.26*simplex2(dx/75,dz/95,33)+.32*tint);
      c=mix(c,mix(grass,[.72,.47,.207],smoothstep(10,4,lane)),weight);
    }
    if(zone.kind==='tussock'||zone.kind==='glacial'){
      const drift=simplex2(dx/51,dz/77,32);
      const green=zone.kind==='glacial';
      const grass=green?mix([.026,.106,.064],[.24,.39,.11],tint)
        :mix([.29,.162,.046],[.82,.62,.23],.36+.23*drift+.42*tint);
      const stone=mix([.083,.091,.13],[.39,.378,.35],.32+.22*drift+.33*tint);
      const gravel=mix([.26,.26,.24],[.72,.7,.63],tint);
      const low=mix(gravel,grass,smoothstep(23,69,braid(dx,dz,zone.phase)+9*drift));
      const ridge=mix(low,stone,Math.max(smoothstep(155,303,h),smoothstep(.83,.44,ny)));
      const snow=smoothstep(237,282,h+32*drift-104*(1-ny));
      c=mix(c,mix(ridge,[.87,.933,1],snow),weight);
    }
    if(zone.kind==='paddies'){
      const q=riceLevel(dx,dz,zone.phase),f=q%1;
      const planted=riceCrop(dx,dz,q,zone.seed);
      const crop:RGB=planted<.19?[.24,.51,.48]:planted<.53?[.8,.62,.056]:[.33,.59,.057];
      const rows=mix(crop,[.37,.42,.09],.14+.14*Math.cos(q*35));
      const rim=mix([.21,.103,.046],[.15,.27,.036],smoothstep(.55,.91,ny));
      const fieldColor=mix(rows,rim,smoothstep(.68,.83,f));
      c=mix(c,mix(fieldColor,[.06,.21,.036],smoothstep(627,826,district.r)),weight);
    }
    if(zone.kind==='geysers'){
      const d=mineralRadius(dx,dz,zone.phase);
      const streak=d+.13*simplex2(wx/16,wz/16,17)+.05*Math.sin(74*Math.atan2(dx,dz-135));
      let mineral=mix([.01,.37,.46],[.54,.75,.03],smoothstep(.87,1.05,d));
      mineral=mix(mineral,[1,.49,.008],smoothstep(1.04,1.13,d));
      mineral=mix(mineral,[.82,.145,.008],smoothstep(1.12,1.33,streak));
      mineral=mix(mineral,[.91,.75,.52],smoothstep(1.42,1.75,streak));
      c=mix(c,mix(mineral,[.16,.32,.066],smoothstep(1.85,2.6,d)),weight);
    }
    if(zone.kind==='falls'){
      c=mix(c,mix([.105,.077,.061],[.11,.29,.045],smoothstep(.55,.94,ny)),weight);
    }
    if(zone.kind==='reef'){
      const patch=simplex2(wx/14,wz/14,34)+.7*simplex2(wx/6,wz/6,27);
      const coral=mix([.25,.13,.27],[.99,.42,.2],smoothstep(-.85,.85,patch));
      c=mix(c,mix(coral,[.94,.84,.53],smoothstep(-6,.2,h)),weight);
    }
    if(zone.kind==='dunes'){
      const ripple=Math.sin(wx*.33+wz*.76+2*Math.sin(wx/15));
      c=mix(c,mix([.65,.44,.25],[1,.95,.79],smoothstep(-2,16,h)*(.93+.06*ripple)),weight);
    }
    if(zone.kind==='windows'){
      const stratum=.53+.22*Math.sin(h*.4)+.14*Math.sin(h*.76)+.13*tint;
      c=mix(c,mix([.36,.066,.028],[.91,.42,.13],stratum),weight);
    }
    if(zone.kind==='icefall'){
      c=mix(c,mix([.064,.15,.24],[.91,.97,1],smoothstep(.36,.88,ny)),weight);
    }
    if(zone.kind==='baobabs'){
      const path=Math.abs(district.dx-34*Math.sin(district.dz/143+zone.phase));
      const grass=mix([.19,.23,.045],[.81,.52,.14],.5+.35*simplex2(wx/45,wz/47,WORLD_SEED));
      c=mix(c,mix([.64,.17,.054],grass,smoothstep(13,21,path)),weight);
    }
    if(zone.kind==='springs'){
      const chalk=mix([.73,.58,.39],[1,.985,.89],smoothstep(.48,.96,ny));
      c=mix(c,chalk,weight*smoothstep(850,555,district.r));
    }
    if(zone.kind==='socotra'){
      const ridge=mix([.33,.135,.062],[.84,.61,.32],.5+.27*Math.sin(h/3)+.23*tint);
      c=mix(c,ridge,weight*smoothstep(.98,.72,ny));
    }
    if(zone.kind==='redwoods'||zone.kind==='pillars'){
      const light=simplex2(wx/34,wz/40,WORLD_SEED)+.35*simplex2(wx/11,wz/14,WORLD_SEED);
      c=mix(c,mix([.032,.069,.022],[.32,.45,.08],smoothstep(-.63,.84,light)),weight*.8);
    }
    if(zone.kind==='grove'){
      const specks=simplex2(wx/32,wz/31,WORLD_SEED)+.43*simplex2(wx/12,wz/15,WORLD_SEED);
      const sun=smoothstep(.22,.97,specks)+smoothstep(160,40,district.r);
      const moss=mix([.018,.066,.037],[.32,.53,.075],Math.min(1,sun));
      const trail=smoothstep(27,5,Math.abs(district.dx+21*Math.sin(district.dz/93)+6*specks));
      c=mix(c,mix(moss,[.46,.33,.122],trail*.67),weight);
    }
    if(zone.kind==='lagoon'){
      const patch=simplex2(wx/41,wz/45,812)+.34*simplex2(wx/11,wz/13,147);
      const reef=mix([.014,.119,.103],[.36,.74,.56],smoothstep(-.55,-.02,patch));
      const beach=mix(reef,[1,.897,.676],smoothstep(-8,1,h));
      c=mix(c,mix(beach,[.026,.148,.073],smoothstep(4,18,h)),weight);
    }
    if(zone.kind==='bay'||zone.kind==='cove'){
      const style=zone.kind==='cove'?'karst':coast(zone);
      const cold=style==='glacier'||style==='ice';
      const sand:RGB=cold?[.22,.52,.72]:style==='basalt'?[.09,.08,.10]:[.94,.79,.50];
      const cliff=mix([.12,.15,.17],[.50,.48,.39],.5+.28*simplex2(wx/19,wz/17,WORLD_SEED)+.18*Math.sin(h/14));
      const green=mix([.018,.16,.055],[.12,.42,.09],tint);
      const top:RGB=cold?[.84,.96,1]:style==='basalt'?[.16,.105,.09]:green;
      const rock:RGB=cold?[.28,.58,.76]:cliff;
      const face=style==='terrace'
        ?mix(mix([.35,.23,.15],[.74,.58,.39],.48+.26*Math.sin(h*.12)+.25*simplex2(wx/18,wz/18,WORLD_SEED)),
          [.38,.39,.17],smoothstep(.64,.91,ny))
        :mix(rock,top,smoothstep(.22,.75,ny));
      c=mix(c,mix(sand,face,smoothstep(2,8,h)),weight);
      strata=steep;
    }
    if(zone.kind==='caldera'){
      const band=h+13*simplex2(wx/62,wz/62,WORLD_SEED);
      const rock=mix([.095,.085,.12],[.28,.185,.15],.48+.23*Math.sin(band/9)+.28*simplex2(wx/29,wz/29,WORLD_SEED));
      const moss=mix([.045,.18,.11],[.29,.46,.16],tint);
      c=mix(c,mix(moss,rock,Math.max(smoothstep(56,205,band),smoothstep(.92,.67,ny))),weight);
    }
    if(zone.kind==='fjord'){
      const snow=smoothstep(150,285,h+simplex2(wx/65,wz/65,WORLD_SEED)*35)*weight;
      c=mix(c,[.78,.88,1],snow);
    }
    soft=Math.max(soft,weight);
  }
  const garden=gardenAt(wx,wz);
  if(garden>0) {
    c=mix(c,mix([0.025,0.32,0.36],[0.46,0.18,0.59],tint),garden);
    soft = Math.max(soft, garden);
  }
  const road = smoothstep(13,5,roadDistance(wx,wz));
  surface.strata = strata * (1 - soft) * (1 - road);
  surface.speckle = speckle * (1 - soft) * (1 - road);
  return mix(c, ROAD, road);
}

export function buildChunkData(cx: number, cz: number): ChunkData {
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;

  // Heights with a one-cell border, so normals match across chunk seams.
  const W = CHUNK_VERTS + 2;
  const heights = new Float64Array(W * W);
  const shapes = new Float32Array(W * W * 5);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      heights[k] = heightAt(originX + (i - 1) * CELL, originZ + (j - 1) * CELL);
      shapes[k * 5] = land.cut;
      shapes[k * 5 + 1] = land.peaks;
      shapes[k * 5 + 2] = land.granite;
      shapes[k * 5 + 3] = land.dome;
      shapes[k * 5 + 4] = land.plateau;
    }
  }
  const shape: Land = { cut: 0, peaks: 0, granite: 0, dome: 0, plateau: 0 };

  const count = CHUNK_VERTS * CHUNK_VERTS;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const surfaces = new Float32Array(count * 2);
  let minY = Infinity;
  let maxY = -Infinity;

  for (let j = 0; j < CHUNK_VERTS; j++) {
    for (let i = 0; i < CHUNK_VERTS; i++) {
      const hi = (j + 1) * W + (i + 1);
      const h = heights[hi];
      let nx = heights[hi - 1] - heights[hi + 1];
      let ny = 2 * CELL;
      let nz = heights[hi - W] - heights[hi + W];
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const o = (j * CHUNK_VERTS + i) * 3;
      positions[o] = i * CELL;
      positions[o + 1] = h;
      positions[o + 2] = j * CELL;
      normals[o] = nx;
      normals[o + 1] = ny;
      normals[o + 2] = nz;
      shape.cut = shapes[hi * 5];
      shape.peaks = shapes[hi * 5 + 1];
      shape.granite = shapes[hi * 5 + 2];
      shape.dome = shapes[hi * 5 + 3];
      shape.plateau = shapes[hi * 5 + 4];
      const c = terrainColor(originX + i * CELL, originZ + j * CELL, h, ny, shape);
      colors[o] = c[0];
      colors[o + 1] = c[1];
      colors[o + 2] = c[2];
      surfaces[o / 3 * 2] = surface.strata;
      surfaces[o / 3 * 2 + 1] = surface.speckle;
      if (h < minY) minY = h;
      if (h > maxY) maxY = h;
    }
  }

  const trees = buildTrees(cx, cz);
  const lodError = LOD_STEPS.slice(1).map((_, k) => coarseError(positions, k + 1));
  return { cx, cz, positions, normals, colors, surfaces, minY, maxY, lodError, ...trees };
}

/**
 * Grid cells along one triangle edge at each level of detail. Level 0 is the
 * full grid. Distant ground is drawn with the coarser levels, which use the
 * same vertices and only fewer of them.
 */
export const LOD_STEPS = [1, 2, 4, 8] as const;

/**
 * For each level of detail after the first, every vertex of the full grid that
 * the level leaves out: its index, the three corners of the triangle drawn
 * over it, and the weights of the first two corners there. Worked out from the
 * index buffers themselves, so it covers the ring of odd triangles at the edge.
 */
let skipped: { corners: Uint16Array; weights: Float32Array }[] | undefined;
function skippedVertices() {
  return skipped ??= LOD_STEPS.slice(1).map(step => {
    const indices = buildChunkIndices(step), corners: number[] = [], weights: number[] = [];
    const column = (index: number) => index % CHUNK_VERTS, row = (index: number) => Math.floor(index / CHUNK_VERTS);
    const done = new Uint8Array(CHUNK_VERTS * CHUNK_VERTS);
    for (let t = 0; t < indices.length; t += 3) {
      const a = indices[t], b = indices[t + 1], c = indices[t + 2];
      const ax = column(a), az = row(a), bx = column(b), bz = row(b), px = column(c), pz = row(c);
      const whole = (bx - ax) * (pz - az) - (px - ax) * (bz - az);
      for (let j = Math.min(az, bz, pz); j <= Math.max(az, bz, pz); j++) {
        for (let i = Math.min(ax, bx, px); i <= Math.max(ax, bx, px); i++) {
          const at = j * CHUNK_VERTS + i;
          if (done[at]) continue;
          const u = ((bx - i) * (pz - j) - (px - i) * (bz - j)) / whole;
          const v = ((px - i) * (az - j) - (ax - i) * (pz - j)) / whole;
          if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
          done[at] = 1;
          if (at === a || at === b || at === c) continue;
          corners.push(at, a, b, c);
          weights.push(u, v);
        }
      }
    }
    return { corners: new Uint16Array(corners), weights: new Float32Array(weights) };
  });
}

/** The furthest any vertex of the full grid lies above or below the ground drawn at a coarser level. */
function coarseError(positions: Float32Array, level: number): number {
  const { corners, weights } = skippedVertices()[level - 1];
  let worst = 0;
  for (let k = 0, n = 0; k < corners.length; k += 4, n += 2) {
    const u = weights[n], v = weights[n + 1];
    const drawn = u * positions[corners[k + 1] * 3 + 1] + v * positions[corners[k + 2] * 3 + 1] + (1 - u - v) * positions[corners[k + 3] * 3 + 1];
    const off = Math.abs(positions[corners[k] * 3 + 1] - drawn);
    if (off > worst) worst = off;
  }
  return worst;
}

/**
 * Index buffer shared by every terrain chunk, one for each level of detail.
 *
 * Whatever the step, the outermost ring of cells keeps every vertex along the
 * chunk's edge. Neighbouring chunks therefore always meet vertex for vertex,
 * so no gaps open between chunks drawn at different levels.
 */
export function buildChunkIndices(step = 1): Uint16Array {
  const indices: number[] = [];
  const at = (i: number, j: number) => j * CHUNK_VERTS + i;
  const ring: number[] = [];
  for (let j = 0; j < CHUNK_SEGMENTS; j += step) {
    for (let i = 0; i < CHUNK_SEGMENTS; i += step) {
      const i1 = i + step, j1 = j + step;
      const west = i === 0, north = j === 0, east = i1 === CHUNK_SEGMENTS, south = j1 === CHUNK_SEGMENTS;
      if (step === 1 || !(west || north || east || south)) {
        indices.push(at(i, j), at(i, j1), at(i1, j), at(i1, j), at(i, j1), at(i1, j1));
        continue;
      }
      // Walk round the cell, taking every vertex on a side that lies on the chunk's edge.
      ring.length = 0;
      const corners: number[] = [];
      corners.push(ring.length);
      for (let k = j; k < j1; k += west ? 1 : step) ring.push(at(i, k));
      corners.push(ring.length);
      for (let k = i; k < i1; k += south ? 1 : step) ring.push(at(k, j1));
      corners.push(ring.length);
      for (let k = j1; k > j; k -= east ? 1 : step) ring.push(at(i1, k));
      corners.push(ring.length);
      for (let k = i1; k > i; k -= north ? 1 : step) ring.push(at(k, j));
      // Fan out from a corner whose own two sides are plain, so no triangle is flat.
      const plain = [!(north || west), !(west || south), !(south || east), !(east || north)];
      const apex = corners[plain.indexOf(true)];
      for (let k = 1; k < ring.length - 1; k++) {
        indices.push(ring[apex], ring[(apex + k) % ring.length], ring[(apex + k + 1) % ring.length]);
      }
    }
  }
  return new Uint16Array(indices);
}

// ---------------------------------------------------------------------------
// Forest geometry is merged into one mesh per chunk.
// ---------------------------------------------------------------------------

/** Unit hexagon, hardcoded so tree shapes are deterministic too. */
const HEX_X = [1, 0.5, -0.5, -1, -0.5, 0.5];
const HEX_Z = [0, 0.8660254037844387, 0.8660254037844387, 0, -0.8660254037844387, -0.8660254037844387];

/**
 * Rings of fewer sides for trees seen from afar, each widened so that it looks
 * as broad as the hexagon it stands in for, averaged over the directions it
 * may be seen from.
 */
const SQUARE = ring(4, 1.061), TRIANGLE = ring(3, 1.155);
function ring(sides: number, grow: number) {
  const x: number[] = [], z: number[] = [];
  for (let k = 0; k < sides; k++) {
    x.push(grow * Math.cos(k * 2 * Math.PI / sides));
    z.push(grow * Math.sin(k * 2 * Math.PI / sides));
  }
  return { x, z };
}
const HEXAGON = { x: HEX_X, z: HEX_Z };
/**
 * The widest that a far tree's silhouette strays from the full tree's, in
 * metres. Chunks switch to far trees where this is too small to see.
 */
export const FAR_TREE_ERROR = 0.6;

class TriBuffer {
  positions: number[] = [];
  normals: number[] = [];
  colors: number[] = [];

  /** @param far build the trees with fewer sides, for chunks a long way off */
  constructor(private readonly far = false) {}

  tri(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    color: RGB,
  ): void {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    this.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (let k = 0; k < 3; k++) {
      this.normals.push(nx, ny, nz);
      this.colors.push(color[0], color[1], color[2]);
    }
  }

  /**
   * Open cone (or frustum when topRadius > 0) around the Y axis.
   * leanX and leanZ shift the top sideways, for a leaning trunk.
   */
  cone(x: number, y0: number, z: number, radius: number, y1: number, topRadius: number, color: RGB, leanX = 0, leanZ = 0): void {
    const tx = x + leanX, tz = z + leanZ;
    // From afar a trunk does with three sides and a crown with four. The giants keep all six.
    const widest = Math.max(radius, topRadius);
    const { x: RX, z: RZ } = !this.far || widest > 5 ? HEXAGON : widest > 1.2 ? SQUARE : TRIANGLE;
    const sides = RX.length;
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      const ax = x + RX[k] * radius, az = z + RZ[k] * radius;
      const bx = x + RX[k2] * radius, bz = z + RZ[k2] * radius;
      if (topRadius <= 0) {
        this.tri(ax, y0, az, tx, y1, tz, bx, y0, bz, color);
      } else {
        const cx = tx + RX[k] * topRadius, cz = tz + RZ[k] * topRadius;
        const dx = tx + RX[k2] * topRadius, dz = tz + RZ[k2] * topRadius;
        this.tri(ax, y0, az, cx, y1, cz, bx, y0, bz, color);
        this.tri(bx, y0, bz, cx, y1, cz, dx, y1, dz, color);
      }
    }
  }
}

type Tint = (a: RGB, b: RGB) => RGB;

/**
 * One tree of each species, built from six-sided cones and frustums.
 * `s` scales the tree; no shape is taller than 11.5 * s, which is what
 * canopyAt promises the flight floor.
 */
const SHAPES: Record<Species, (b: TriBuffer, x: number, y: number, z: number, s: number, blend: Tint, autumn: boolean, snowy: boolean) => void> = {
  spruce(b, x, y, z, s, blend, _autumn, snowy) {
    const leaf = blend(SPRUCE_A, SPRUCE_B);
    b.cone(x, y, z, 0.5 * s, y + 2.6 * s, 0.25 * s, BARK_DARK);
    b.cone(x, y + 1.7 * s, z, 3.1 * s, y + 6 * s, 0, leaf);
    b.cone(x, y + 4.5 * s, z, 2.35 * s, y + 9 * s, 0, leaf);
    b.cone(x, y + 7.3 * s, z, 1.55 * s, y + 11.5 * s, 0, snowy ? SNOW : leaf);
  },
  larch(b, x, y, z, s, blend) {
    const leaf = blend(LARCH_A, LARCH_B);
    b.cone(x, y, z, 0.45 * s, y + 3 * s, 0.25 * s, BARK_DARK);
    b.cone(x, y + 2.2 * s, z, 2.7 * s, y + 7.2 * s, 0, leaf);
    b.cone(x, y + 5.6 * s, z, 1.9 * s, y + 11.2 * s, 0, leaf);
  },
  pine(b, x, y, z, s, blend) {
    const leaf = blend(PINE_A, PINE_B);
    b.cone(x, y, z, 0.55 * s, y + 7 * s, 0.33 * s, BARK_RED);
    b.cone(x, y + 6.1 * s, z, 1.3 * s, y + 7.8 * s, 3.3 * s, leaf);
    b.cone(x, y + 7.8 * s, z, 3.3 * s, y + 9.5 * s, 2.4 * s, leaf);
    b.cone(x, y + 9.5 * s, z, 2.4 * s, y + 11.3 * s, 0, leaf);
  },
  birch(b, x, y, z, s, blend, autumn) {
    const leaf = autumn ? blend(GOLD, BIRCH_B) : blend(BIRCH_A, BIRCH_B);
    b.cone(x, y, z, 0.3 * s, y + 5.4 * s, 0.2 * s, BARK_WHITE);
    b.cone(x, y + 3 * s, z, 0.8 * s, y + 5.6 * s, 2.15 * s, leaf);
    b.cone(x, y + 5.6 * s, z, 2.15 * s, y + 8.4 * s, 1.7 * s, leaf);
    b.cone(x, y + 8.4 * s, z, 1.7 * s, y + 11 * s, 0, leaf);
  },
  oak(b, x, y, z, s, blend, autumn) {
    const leaf = autumn ? blend(RUSSET, GOLD) : blend(OAK_A, OAK_B);
    b.cone(x, y, z, 0.8 * s, y + 3 * s, 0.55 * s, TRUNK);
    b.cone(x, y + 2.1 * s, z, 1.5 * s, y + 4.6 * s, 4.5 * s, leaf);
    b.cone(x, y + 4.6 * s, z, 4.5 * s, y + 7.2 * s, 3.8 * s, leaf);
    b.cone(x, y + 7.2 * s, z, 3.8 * s, y + 9.6 * s, 0, leaf);
  },
  beech(b, x, y, z, s, blend, autumn) {
    const leaf = autumn ? blend(GOLD, COPPER) : blend(BEECH_A, BEECH_B);
    b.cone(x, y, z, 0.6 * s, y + 3.4 * s, 0.42 * s, BARK_GREY);
    b.cone(x, y + 2.4 * s, z, 1.2 * s, y + 5 * s, 3.4 * s, leaf);
    b.cone(x, y + 5 * s, z, 3.4 * s, y + 8.3 * s, 3 * s, leaf);
    b.cone(x, y + 8.3 * s, z, 3 * s, y + 11 * s, 0, leaf);
  },
  maple(b, x, y, z, s, blend, autumn) {
    const leaf = autumn ? blend(MAPLE, GOLD) : blend(MAPLE_GREEN, OAK_B);
    b.cone(x, y, z, 0.55 * s, y + 3 * s, 0.4 * s, TRUNK);
    b.cone(x, y + 2 * s, z, s, y + 4 * s, 3.8 * s, leaf);
    b.cone(x, y + 4 * s, z, 3.8 * s, y + 8 * s, 3 * s, leaf);
    b.cone(x, y + 8 * s, z, 3 * s, y + 10 * s, 0, leaf);
  },
  willow(b, x, y, z, s, blend) {
    const leaf = blend(WILLOW_A, WILLOW_B);
    b.cone(x, y, z, 0.7 * s, y + 3.4 * s, 0.5 * s, TRUNK);
    // A curtain of hanging branches under a low dome.
    b.cone(x, y + 1.5 * s, z, 3.9 * s, y + 5.4 * s, 3.5 * s, leaf);
    b.cone(x, y + 5.4 * s, z, 3.5 * s, y + 7.6 * s, 0, leaf);
  },
  cypress(b, x, y, z, s, blend) {
    const leaf = blend(CYPRESS_A, CYPRESS_B);
    b.cone(x, y, z, 0.35 * s, y + 1.2 * s, 0.3 * s, BARK_DARK);
    b.cone(x, y + 0.8 * s, z, 0.85 * s, y + 3.6 * s, 1.25 * s, leaf);
    b.cone(x, y + 3.6 * s, z, 1.25 * s, y + 8.4 * s, 0.95 * s, leaf);
    b.cone(x, y + 8.4 * s, z, 0.95 * s, y + 11.5 * s, 0, leaf);
  },
  umbrella(b, x, y, z, s, blend) {
    const leaf = blend(PINE_B, UMBRELLA);
    b.cone(x, y, z, 0.5 * s, y + 7.8 * s, 0.34 * s, BARK_RED);
    b.cone(x, y + 7.1 * s, z, 1.1 * s, y + 8.3 * s, 4.7 * s, leaf);
    b.cone(x, y + 8.3 * s, z, 4.7 * s, y + 9.3 * s, 3.7 * s, leaf);
    b.cone(x, y + 9.3 * s, z, 3.7 * s, y + 10.2 * s, 0, leaf);
  },
  olive(b, x, y, z, s, blend) {
    const leaf = blend(OLIVE_A, OLIVE_B);
    b.cone(x, y, z, 0.7 * s, y + 2 * s, 0.45 * s, BARK_GREY);
    b.cone(x, y + 1.5 * s, z, 1 * s, y + 3.1 * s, 2.7 * s, leaf);
    b.cone(x, y + 3.1 * s, z, 2.7 * s, y + 4.8 * s, 2.2 * s, leaf);
    b.cone(x, y + 4.8 * s, z, 2.2 * s, y + 6.2 * s, 0, leaf);
  },
  acacia(b, x, y, z, s, blend) {
    const leaf = blend(ACACIA_A, ACACIA_B);
    b.cone(x, y, z, 0.45 * s, y + 6.2 * s, 0.3 * s, BARK_GREY);
    // The flat, wide crown of the African thorn tree.
    b.cone(x, y + 5.5 * s, z, 0.9 * s, y + 6.7 * s, 5.4 * s, leaf);
    b.cone(x, y + 6.7 * s, z, 5.4 * s, y + 7.3 * s, 4.7 * s, leaf);
    b.cone(x, y + 7.3 * s, z, 4.7 * s, y + 8 * s, 0, leaf);
  },
  baobab(b, x, y, z, s, blend) {
    const leaf = blend(ACACIA_B, OAK_B);
    b.cone(x, y, z, 2 * s, y + 5.8 * s, 1.5 * s, BAOBAB);
    b.cone(x, y + 5.8 * s, z, 1.5 * s, y + 6.5 * s, 0.5 * s, BAOBAB);
    b.cone(x, y + 5.9 * s, z, 1.2 * s, y + 6.9 * s, 3.5 * s, leaf);
    b.cone(x, y + 6.9 * s, z, 3.5 * s, y + 8.3 * s, 0, leaf);
  },
  palm(b, x, y, z, s, blend) {
    const leaf = blend(PALM_A, PALM_B);
    // The trunk leans one way and then curves back up.
    const lean = HEX_X[Math.floor(blend(BLACK, WHITE)[0] * 5.99)] * s, lz = HEX_Z[Math.floor(blend(BLACK, WHITE)[0] * 5.99)] * s;
    b.cone(x, y, z, 0.42 * s, y + 4.6 * s, 0.32 * s, PALM_TRUNK, lean, lz);
    b.cone(x + lean, y + 4.6 * s, z + lz, 0.32 * s, y + 9 * s, 0.24 * s, PALM_TRUNK, lean * 0.45, lz * 0.45);
    const tx = x + lean * 1.45, tz = z + lz * 1.45, ty = y + 9 * s;
    for (let k = 0; k < 6; k++) {
      // Each frond arches out and droops, and is drawn on both faces.
      const k2 = (k + 1) % 6;
      const ax = tx + (HEX_X[k] * 0.72 + HEX_X[k2] * 0.28) * 3.9 * s, az = tz + (HEX_Z[k] * 0.72 + HEX_Z[k2] * 0.28) * 3.9 * s;
      const bx = tx + (HEX_X[k] * 0.28 + HEX_X[k2] * 0.72) * 3.9 * s, bz = tz + (HEX_Z[k] * 0.28 + HEX_Z[k2] * 0.72) * 3.9 * s;
      b.tri(tx, ty + 0.9 * s, tz, ax, ty - 1.5 * s, az, bx, ty - 1.5 * s, bz, leaf);
      b.tri(tx, ty + 0.9 * s, tz, bx, ty - 1.5 * s, bz, ax, ty - 1.5 * s, az, leaf);
    }
    b.cone(tx, ty - 0.5 * s, tz, 0.6 * s, ty + 0.3 * s, 0, COCONUT);
  },
  jungle(b, x, y, z, s, blend) {
    const leaf = blend(JUNGLE_A, JUNGLE_B);
    b.cone(x, y, z, 0.65 * s, y + 4.6 * s, 0.45 * s, BARK_DARK);
    b.cone(x, y + 3.6 * s, z, 1.5 * s, y + 5.8 * s, 4.3 * s, leaf);
    b.cone(x, y + 5.8 * s, z, 4.3 * s, y + 8.9 * s, 3.6 * s, leaf);
    b.cone(x, y + 8.9 * s, z, 3.6 * s, y + 11.2 * s, 0, leaf);
  },
  kapok(b, x, y, z, s, blend) {
    const leaf = blend(JUNGLE_B, KAPOK);
    // Buttress roots, then a bare grey trunk standing clear of the canopy.
    b.cone(x, y, z, 1.7 * s, y + 2.2 * s, 0.6 * s, BARK_GREY);
    b.cone(x, y + 2.2 * s, z, 0.6 * s, y + 8.4 * s, 0.45 * s, BARK_GREY);
    b.cone(x, y + 7.9 * s, z, 1.3 * s, y + 9.2 * s, 5.2 * s, leaf);
    b.cone(x, y + 9.2 * s, z, 5.2 * s, y + 10.3 * s, 4.2 * s, leaf);
    b.cone(x, y + 10.3 * s, z, 4.2 * s, y + 11.5 * s, 0, leaf);
  },
  sequoia(b, x, y, z, s, blend, _autumn, snowy) {
    const leaf = blend(SPRUCE_B, PINE_A);
    b.cone(x, y, z, 1.35 * s, y + 6.4 * s, 0.75 * s, REDWOOD);
    b.cone(x, y + 4.6 * s, z, 2.7 * s, y + 8.6 * s, 0.8 * s, leaf);
    b.cone(x, y + 7.2 * s, z, 2.1 * s, y + 11.5 * s, 0, snowy ? SNOW : leaf);
  },
};

function buildTrees(cx: number, cz: number) {
  const farm=meadowFarmAt(cx,cz);
  const buf = new TriBuffer(), far = new TriBuffer(true);
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;
  let treeCount = 0;

  for (let j = 0; j < TREE_CELLS_PER_CHUNK; j++) {
    for (let i = 0; i < TREE_CELLS_PER_CHUNK; i++) {
      const gx = cx * TREE_CELLS_PER_CHUNK + i;
      const gz = cz * TREE_CELLS_PER_CHUNK + j;
      const wx = (gx + 0.15 + 0.7 * hash01(gx, gz, WORLD_SEED + 1)) * TREE_CELL;
      const wz = (gz + 0.15 + 0.7 * hash01(gx, gz, WORLD_SEED + 2)) * TREE_CELL;

      if(farm && Math.hypot(wx-farm.hut.x,wz-farm.hut.z)<17) continue;
      if(farm && wx>=farm.x-12 && wx<=farm.x+farm.width+12 &&
          wz>=farm.z-12 && wz<=farm.z+farm.depth+12) continue;
      const forest = forestAt(wx, wz);
      const keep = hash01(gx, gz, WORLD_SEED + 3);
      if (keep >= forest * 0.72) continue;
      if (wx * wx + wz * wz < 90 * 90) continue; // keep the start meadow open

      if(outcropAt(wx,wz)?.rocks.some(r=>(r.x-wx)**2+(r.z-wz)**2<(r.w+1)**2)) continue;
      const h = heightAt(wx, wz);
      if (h < 3) continue;
      const { granite, dome, peaks } = land;
      const climate = climateAt(wx, wz);
      // Bare rock carries no forest: granite domes, and crags outside the alpine zones.
      if (dome > 5 || (climate < 0.22 && peaks > 240)) continue;
      const dx = heightAt(wx + 2, wz) - heightAt(wx - 2, wz);
      const dz = heightAt(wx, wz + 2) - heightAt(wx, wz - 2);
      if (dx * dx + dz * dz > 2.2 * 2.2) continue; // too steep

      const roll = hash01(gx, gz, WORLD_SEED + 6);
      const tint = hash01(gx, gz, WORLD_SEED + 5);
      const species = speciesAt(wx, wz, h, roll, tint, granite);
      // Open woodland keeps a share of the trees, and granite country far fewer.
      if (keep >= forest * 0.72 * DENSITY[species] * (1 - 0.6 * granite)) continue;
      let s = Math.min(canopyAt(wx, wz, h) / 11.5, 1.1 + 0.9 * hash01(gx, gz, WORLD_SEED + 4));
      if (species === 'sequoia') s = canopyAt(wx, wz, h) / 11.5;
      // A crown must not reach out over ground where the dragon may fly lower: the
      // edge of a clearing or the lip of a cliff. Trees may still lean over water.
      const reach = 3.5 * s;
      for (let q = 0; q < 4; q++) {
        const ux = wx + (q === 0 ? reach : q === 1 ? -reach : 0), uz = wz + (q === 2 ? reach : q === 3 ? -reach : 0);
        const g = heightAt(ux, uz);
        if (g >= 3) s = Math.min(s, (g + canopyAt(ux, uz, g) + 4 - h) / 11.5);
      }
      if (s < 0.65) continue;
      const grove = fbm(wx / 540, wz / 540, 2, WORLD_SEED + 506);
      const blend: Tint = (a, b) => mix(a, b, tint);
      SHAPES[species](buf, wx - originX, h - 0.3, wz - originZ, s, blend, grove > 0.24, climate > .22 && h > 270 && snowCover(climate,h,4/Math.hypot(dx,dz,4),groundTint(wx,wz)) > .32);
      SHAPES[species](far, wx - originX, h - 0.3, wz - originZ, s, blend, grove > 0.24, climate > .22 && h > 270 && snowCover(climate,h,4/Math.hypot(dx,dz,4),groundTint(wx,wz)) > .32);
      treeCount++;
    }
  }

  return {
    treePositions: new Float32Array(buf.positions.concat(far.positions)),
    treeNormals: new Float32Array(buf.normals.concat(far.normals)),
    treeColors: new Float32Array(buf.colors.concat(far.colors)),
    treeVertices: buf.positions.length / 3,
    treeCount,
  };
}
