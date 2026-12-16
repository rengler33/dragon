import { coast } from './coasts';
import { districtAt } from './districts';
import * as THREE from 'three';
import { CHUNK_SEGMENTS, CHUNK_SIZE } from './chunkData';
import { caveAt,caveDepth } from './discoveries';
import { islandsAt } from './islands';
import { landmarkAt } from './landmarks';
import { hash01 } from './noise';
import { riverSegment } from './relief';
import { heightAt, land, WORLD_SEED } from './terrain';
import { detailTexture } from './terrainMaterial';

/**
 * Flowing water. Each chunk gets one mesh holding every waterfall it owns:
 * the streams that pour off floating rocks, and cascades that run down cliffs
 * and canyon walls. The shader slides streaks of foam along each ribbon.
 */

type Point = { x: number; y: number; z: number };

// The height of the ground mesh itself, which runs in straight lines between
// samples. A ribbon laid on the smooth height function would dip under it.
function meshHeight(x: number, z: number): number {
  const cell = CHUNK_SIZE / CHUNK_SEGMENTS;
  const i = Math.floor(x / cell), j = Math.floor(z / cell), u = x / cell - i, v = z / cell - j;
  const a = heightAt(i * cell, j * cell), d = heightAt((i + 1) * cell, (j + 1) * cell);
  if (u + v < 1) {
    const b = heightAt((i + 1) * cell, j * cell), c = heightAt(i * cell, (j + 1) * cell);
    return a + (b - a) * u + (c - a) * v;
  }
  const b = heightAt((i + 1) * cell, j * cell), c = heightAt(i * cell, (j + 1) * cell);
  return d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

function slopeAt(x: number, z: number): [number, number] {
  return [(heightAt(x + 3, z) - heightAt(x - 3, z)) / 6, (heightAt(x, z + 3) - heightAt(x, z - 3)) / 6];
}

const STEP = 4;

/** The course of a cascade through a point on a slope: up to the lip, then down until the land levels or the water is reached. */
export function cascadeCourse(x: number, z: number): Point[] {
  // The landmark may sit on a bench or on the level top: walk to the nearest drop first.
  if (Math.hypot(...slopeAt(x, z)) < 0.22) {
    let low = heightAt(x, z), ux = 0, uz = 0;
    for (let k = 0; k < 12; k++) {
      const c = Math.cos(k * Math.PI / 6), s = Math.sin(k * Math.PI / 6), h = heightAt(x + 44 * c, z + 44 * s);
      if (h < low) { low = h; ux = c; uz = s; }
    }
    for (let k = 0; k < 11 && (ux || uz) && Math.hypot(...slopeAt(x, z)) < 0.3; k++) {
      x += STEP * ux;
      z += STEP * uz;
    }
  }
  for (let k = 0; k < 28; k++) {
    const [gx, gz] = slopeAt(x, z), g = Math.hypot(gx, gz);
    if (g < 0.22) break;
    const ux = x + STEP * gx / g, uz = z + STEP * gz / g;
    // Stop on the brink. One step further is the level top, where "downhill" could point anywhere.
    const [hx, hz] = slopeAt(ux, uz);
    if (Math.hypot(hx, hz) < 0.22) break;
    x = ux;
    z = uz;
  }
  const course: Point[] = [];
  for (let k = 0; k < 80; k++) {
    const y = meshHeight(x, z);
    course.push({ x, y, z });
    const [gx, gz] = slopeAt(x, z), g = Math.hypot(gx, gz);
    // Stop at the water, on level ground, or where the stream no longer loses height.
    if (y < 0.2 || (k > 5 && (g < 0.1 || y > course[k - 3].y - 0.6)) || g === 0) break;
    x -= STEP * gx / g;
    z -= STEP * gz / g;
  }
  return course;
}

// Where a carved river tapers into dry ground, trace back up the slope.
// A lower spring is enough if the climb ends on a bench. Never continue
// over a divide, and send the finished course downhill to the wet channel.
export function headwaters(cx:number,cz:number){
  const streams:Point[][]=[];
  for(let a=0;a<CHUNK_SIZE;a+=64)for(let b=0;b<CHUNK_SIZE;b+=64){
    const ends=riverSegment(cx*CHUNK_SIZE+a,cz*CHUNK_SIZE+b);
    if(!ends)continue;
    let [wet,dry]=ends;
    if(heightAt(wet.x,wet.z)>0)[wet,dry]=[dry,wet];
    if(heightAt(wet.x,wet.z)>0 || land.cut<1 || heightAt(dry.x,dry.z)<=0)continue;
    if(districtAt(wet.x,wet.z))continue;
    let angle=Math.atan2(dry.z-wet.z,dry.x-wet.x);
    for(let k=0;k<6;k++){
      const mid={x:(wet.x+dry.x)/2,z:(wet.z+dry.z)/2};
      if(meshHeight(mid.x,mid.z)>0)dry=mid;
      else wet=mid;
    }
    const course:Point[]=[{...wet,y:0}];
    for(let k=0;k<112;k++){
      const last=course[course.length-1];
      let next:Point|undefined,best=-Infinity,heading=angle;
      for(const delta of [0,.39,-.39,.78,-.78]){
        const x=last.x+STEP*Math.cos(angle+delta),z=last.z+STEP*Math.sin(angle+delta);
        const y=meshHeight(x,z);
        const score=y-last.y-Math.abs(delta)*.65;
        if(y<=last.y+.006 || score<=best)continue;
        best=score;heading=angle+delta;next={x,y,z};
      }
      if(!next||districtAt(next.x,next.z))break;
      course.push(next);
      angle=heading;
    }
    if(course.length>=8 && course[course.length-1].y>4)streams.push(course.reverse());
  }
  return streams;
}

class Ribbons {
  positions: number[] = [];
  uvs: number[] = [];
  looks: number[] = [];
  indices: number[] = [];

  /** One cross-section of a ribbon: `across` vertices from edge to edge. */
  row(points: Point[], v: number, fade: number, foam: number): number {
    const first = this.positions.length / 3;
    points.forEach((p, k) => {
      this.positions.push(p.x, p.y, p.z);
      this.uvs.push(k / (points.length - 1), v);
      this.looks.push(fade, foam);
    });
    return first;
  }

  join(a: number, b: number, across: number): void {
    for (let k = 0; k < across - 1; k++) this.indices.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
  }

  build(): THREE.BufferGeometry | null {
    if (!this.indices.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('look', new THREE.Float32BufferAttribute(this.looks, 2));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// Water pouring off the lip of a floating rock, thinning to mist as it falls.
// (x, y, z) is the lip; the stream leaps toward +Z.
function plume(r: Ribbons, x: number, y: number, z: number, length: number, width: number): void {
  let last = -1;
  for (let k = 0; k <= 14; k++) {
    const t = k / 14, drop = length * t;
    // The stream leaps clear of the rock, then spreads as it falls.
    const out = 5 * Math.sqrt(t), half = width * (1 + 0.9 * t);
    const points: Point[] = [];
    for (let a = -2; a <= 2; a++) points.push({ x: x + half * a / 2, y: y - drop, z: z + out + 1.6 * (1 - a * a / 4) });
    const row = r.row(points, drop, Math.min(1, 6 * t) * (1 - t) ** 1.4, 0.55 + 0.45 * t);
    if (last >= 0) r.join(last, row, 5);
    last = row;
  }
}

// Water running down a cliff or canyon wall: white on the drops, calmer on the benches.
function cascade(r: Ribbons, site: { x: number; z: number; seed: number }, ox: number, oz: number): void {
  const course = cascadeCourse(site.x, site.z);
  if (course.length < 5 || course[0].y - course[course.length - 1].y < 12) return;
  const width = 7 + 5 * hash01(site.seed, 1, WORLD_SEED + 78);
  drawStream(r,course,ox,oz,width);
}

function drawStream(r:Ribbons,course:Point[],ox:number,oz:number,width:number,source=false){
  let last = -1, travelled = 0;
  for (let k = 0; k < course.length; k++) {
    const p = course[k], before = course[Math.max(0, k - 1)], after = course[Math.min(course.length - 1, k + 1)];
    const dx = after.x - before.x, dz = after.z - before.z, run = Math.hypot(dx, dz) || 1;
    const steep = Math.min(1, Math.abs(after.y - before.y) / run / 1.6);
    if (k) travelled += Math.hypot(p.x - before.x, p.y - before.y, p.z - before.z);
    // The stream widens on the way down and spreads out where it lands.
    const end = course.length - 1 - k;
    const half = source ? width*(.14+.61*k/course.length)+2*Math.max(0,1-k/4)
      : width / 2 * (1 + 0.5 * k / course.length) * (end < 4 ? 2.1 - 0.275 * end : 1);
    const points: Point[] = [];
    for (let a = -1; a <= 1; a++) {
      const px = p.x - dz / run * half * a, pz = p.z + dx / run * half * a;
      points.push({ x: px - ox, y: Math.max(meshHeight(px, pz), 0) + 0.55 + 0.9 * steep * (1 - a * a), z: pz - oz });
    }
    const row = r.row(points, travelled, Math.min(1, k / 2, source ? 1 : end / 3), 0.25 + 0.75 * steep);
    if (last >= 0) r.join(last, row, 3);
    last = row;
  }
}

export function waterfallGeometry(cx: number, cz: number): THREE.BufferGeometry | null {
  const x = cx * CHUNK_SIZE, z = cz * CHUNK_SIZE;
  const owns = (p: { x: number; z: number }) => Math.floor(p.x / CHUNK_SIZE) === cx && Math.floor(p.z / CHUNK_SIZE) === cz;
  const ribbons = new Ribbons();
  for(const course of headwaters(cx,cz))drawStream(ribbons,course,x,z,13,true);
  // Feed cascades from the actual valley slopes. Each source belongs to
  // one chunk, even if the water flows across several chunk boundaries.
  const zone=districtAt(x+CHUNK_SIZE/2,z+CHUNK_SIZE/2)?.zone;
  if(zone?.kind==='bay' && (coast(zone)==='cliffs'||coast(zone)==='glacier')){
    // Follow each cliff downhill into salt water, including the braided
    // edges of the fjord where a straight vertical ribbon would disappear.
    for(let k=0;k<9;k++){
      const z=zone.z-670+158*k;
      const x=zone.x-85*Math.sin((z-zone.z)/180+zone.phase)+(k%2?-1:1)*(coast(zone)==='glacier'?410:275);
      if(owns({x,z}))cascade(ribbons,{x,z,seed:k+zone.seed},cx*CHUNK_SIZE,cz*CHUNK_SIZE);
    }
  }
  if(zone?.kind==='spire' && zone.seed){
    for(let i=0;i<8;i++){
      const source={x:zone.x+(i%2?1:-1)*(220+hash01(i,1,zone.seed)*170),
        z:zone.z-640+i*175+hash01(i,2,zone.seed)*95,seed:zone.seed+i};
      if(owns(source)) cascade(ribbons,source,x,z);
    }
  }
  for (const rock of islandsAt(x, z)) {
    if (!owns(rock) || rock.seed % 2) continue;
    const r = rock.radius;
    plume(ribbons, rock.x - x, rock.y + 2.4, rock.z - z + r + 1.5, r * (2.3 + 1.3 * hash01(rock.seed, 102, WORLD_SEED + 77)), 2.1 + r * 0.03);
  }
  // Two streams pour from the roof of the great cave rock.
  const cave = caveAt(x + CHUNK_SIZE / 2, z + CHUNK_SIZE / 2);
  if (cave && owns(cave)) for (const side of [-1, 1]) plume(ribbons, cave.x - x + 151 * side, cave.y + 80, cave.z - z + caveDepth(cave)+8, 205, 4.6);
  const site = landmarkAt(x, z);
  if (site?.kind === 'waterfall') cascade(ribbons, site, x, z);
  return ribbons.build();
}

export function waterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, detailMap: { value: null } }]),
    vertexShader: /* glsl */ `
      attribute vec2 look;
      varying vec2 vUv;
      varying vec2 vLook;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vLook = look;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform sampler2D detailMap;
      varying vec2 vUv;
      varying vec2 vLook;
      #include <fog_pars_fragment>
      void main() {
        // Two layers of long, thin streaks slide down at different speeds.
        float fast = texture2D(detailMap, vec2(vUv.x * 2.5, vUv.y / 48.0 - time * 0.3)).a;
        float slow = texture2D(detailMap, vec2(vUv.x * 1.3 + 0.4, vUv.y / 90.0 - time * 0.12)).r;
        float foam = smoothstep(0.4, 0.6, fast * 0.6 + slow * 0.4 + (vLook.y - 0.5) * 0.4);
        vec3 color = mix(vec3(0.16, 0.55, 0.75), vec3(0.95, 0.99, 1.0), foam);
        float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
        gl_FragColor = vec4(color, vLook.x * edge * (0.8 + 0.2 * foam));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** Call once after creating the material. Kept separate so tests can build geometry without a texture. */
export function useDetail(material: THREE.ShaderMaterial): THREE.ShaderMaterial {
  material.uniforms.detailMap.value = detailTexture();
  return material;
}
