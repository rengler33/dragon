import * as T from 'three';
import { groundAt } from '../world/terrain';
import { Parts } from './parts';
import { Rider } from './rider';
import { FLIGHT, type FlightState } from './flight';
import { loft, hideTexture, sail, scaleShape, sweep, type Point } from './dragonSurfaces';
import { styles, type Breed } from './roster';
import { crest,crown,riverFins,ruff,tailFins,tailTip,wingFingers } from './dragonTraits';


const hide = hideTexture();
const paint = new T.MeshStandardMaterial({
  vertexColors: true, roughness: 0.56, side: T.DoubleSide,
  map: hide, bumpMap: hide, bumpScale: 0.032,
});
const ink = 0x1d1935, cream = 0xfff6db;
function shade(a: number, b: number, t: number) {
  return new T.Color(a).lerp(new T.Color(b), t).getHex();
}

function wing(b: Breed) {
  const p = new Parts();
  const long = b.family === 'wyvern';
  const elbow: Point = [2.6, 0.52, -1.6];
  const wrist: Point = [long ? 5.2 : 4.1, 0.82, -1.95];
  const fingers = wingFingers(b);
  const base: Point = [0, 0, -0.85];
  const root = new T.BufferGeometry();
  root.setAttribute('position', new T.Float32BufferAttribute([...base, ...elbow, ...wrist, ...fingers[4]], 3));
  root.setIndex([0, 1, 3, 1, 2, 3]);
  root.computeVertexNormals();
  p.tint(root, shade(b.fin, b.skin, 0.32));
  p.pieces.push(sweep([base, elbow, wrist], 0.39, 0.17, b.skin, b.skin));
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    p.rod(i === 0 ? b.skin : shade(b.skin, b.belly, 0.32), wrist, f, i === 0 ? 0.18 : 0.082, 0.04);
    p.rod(b.belly, f, [f[0] + (i ? 0 : 0.24), f[1] - 0.04, f[2] + 0.23], 0.065, 0.005);
    if (i) p.pieces.push(sail(b, wrist, fingers[i - 1], f, i));
  }
  for (let j = 0; j < 7; j++) {
    const t = j / 7;
    p.add(shade(b.skin, b.belly, 0.08 + t * 0.16), [0.65 + 2.6*t, 0.38 + t*0.46, -1.04 - 0.78*t],
      [0.26, 0.13, 0.48 - 0.2*t], [0.2, 0.63, 0.22], scaleShape);
  }
  p.pieces.push(sweep([wrist, [wrist[0] + 0.28, 1.09, -2.22], [wrist[0] + 0.32, 1.18, -2.7]], 0.17, 0.006, b.belly, cream));
  const mesh = p.mesh(paint);
  const position = mesh.geometry.getAttribute('position');
  const bend = new T.Float32BufferAttribute(new Float32Array(position.count*3),3);
  for (let i = 0; i < position.count; i++) {
    const reach = Math.max(0, position.getX(i)-2);
    bend.setXYZ(i,-0.012*reach*reach,0.064*reach*reach,0.027*reach*reach);
  }
  mesh.geometry.morphTargetsRelative = true;
  mesh.geometry.morphAttributes.position = [bend];
  mesh.updateMorphTargets();
  return mesh;
}

function head(b: Breed) {
  const p = new Parts();
  const puff = b.family === 'puff', river = b.family === 'river';
  const muzzle = b.name==='Pip'||b.name==='Honey'||b.name==='Midnight'?1.78:
    b.name==='Storm'||b.name==='Willow'?2.84:puff?1.96:river?2.32:2.57;
  const dark = shade(ink, b.skin, 0.12), light = shade(b.skin, b.belly, 0.14);
  const glint = b.name==='Midnight' ? light : shade(b.belly, cream, 0.38);
  // Nasal bridge, orbital ridge, cheekbone and occiput.
  p.pieces.push(loft([
    [-muzzle-0.04,-0.18,0.035,0.044],[-muzzle+0.08,-0.14,0.39,0.19],
    [-muzzle+0.32,-0.076,0.5,0.275],[-muzzle+0.68,-0.08,0.48,0.244],
    [-0.97,0.04,0.61,0.405],[-0.55,0.11,0.77,0.55],[-0.12,0.09,0.89,0.66],
    [0.32,0.055,0.85,0.65],[0.81,-0.05,0.6,0.49],[1.02,-0.08,0.25,0.25]
  ], b.skin, shade(b.skin,b.belly,0.25), 0.76));
  p.pieces.push(loft([
    [-muzzle+0.005,-0.32,0.09,0.038],[-muzzle+0.19,-0.374,0.414,0.109],
    [-muzzle+0.58,-0.398,0.475,0.137],[-0.78,-0.405,0.636,0.18],
    [-0.28,-0.355,0.781,0.283],[0.27,-0.27,0.698,0.31],[0.74,-0.19,0.38,0.214]
  ], shade(b.skin,b.belly,0.32),b.belly));
  for (const s of [-1, 1]) {
    p.pieces.push(sweep([[0,-0.294,-muzzle],[s*0.4,-0.319,-muzzle+0.124],
      [s*0.49,-0.311,-muzzle+0.5],[s*0.56,-0.297,-1.12],[s*0.707,-0.254,-0.66],
      [s*0.821,-0.18,-0.38]],0.022,0.012,dark,dark));
    p.add(light,[s*0.36,0.084,-muzzle+0.286],[0.137,0.093,0.196],[0.15,-s*0.32,-s*0.48]);
    p.add(dark,[s*0.391,0.131,-muzzle+0.268],[0.089,0.059,0.136],[0.15,-s*0.32,-s*0.48]);
    // Midnight and Dewdrop have large eyes with more iris showing around the pupil.
    const wide = b.name==='Midnight' || b.name==='Dewdrop';
    const eye = b.name==='Midnight' ? 1.45 : wide ? 1.25 : puff ? 1.14 : 0.95;
    p.add(dark,[s*0.725,0.176,-0.584],[0.204,0.232*eye,0.29*eye],[0,-s*0.38,0]);
    p.add(b.name==='Honey'?0xe9ae44:styles[b.name].accent,[s*0.805,0.17,-0.635],[0.148,(wide?0.205:0.182)*eye,(wide?0.235:0.201)*eye],[0,-s*0.38,0]);
    p.add(ink,[s*0.878,0.168,-0.694],[0.103,0.159*eye,(wide?0.062:0.103)*eye]);
    p.add(0xffffff,[s*0.93,0.234,-0.761],[0.046,0.046,0.045]);
    p.pieces.push(sweep([[s*0.44,0.266,-1.097],[s*0.658,0.42,-0.77],[s*0.818,0.462,-0.42],
      [s*1.04,0.57,0.193]],0.066,0.106,light,b.skin));
    for (let j = 0; j < 5; j++) {
      const t = j/5;
      p.add(j === 1 ? light : b.skin,[s*(0.79+0.082*Math.sin(t*3)),0.19-t*0.51,0.065+t*0.13],
        [0.127,0.125,0.483-t*0.19],[-0.22+t*0.33,s*0.31,0],scaleShape);
      p.add(glint, [s*(0.615+0.05*j), -0.116+0.03*j, -0.95+0.147*j],
        [0.038,0.042,0.075],[0,s*0.44,0],scaleShape);
    }
    if (river && b.name!=='Dewdrop') {
      p.pieces.push(sweep([[s*0.55,-0.29,-1.63],[s*1.46,-0.54,-1.32],[s*1.96,-0.81,0.53],
        [s*2.22,-0.47,1.87],[s*2.49,-0.32,2.2]], 0.073, 0.014, glint, b.belly));
    }
  }
  crown(p,b);
  for (let j = 0; j < 4; j++) {
    const angle = 0.74 - j * 0.32;
    p.add(j ? light : glint, [0, 0.724*Math.cos(angle), -1.16*Math.sin(angle)],
      [0.17 + j*0.024, 0.083, 0.295], [-angle,0,0], scaleShape);
  }
  return p.mesh(paint);
}

function limb(p: Parts, b: Breed, side: number, girth: number, hind: boolean) {
  const z = hind ? 1.17 : -1.31;
  const x = side*girth*0.72;
  const knee: Point = [x*1.32,-0.91,z+(hind ? -0.41 : 0.29)];
  const ankle: Point = [x*1.23,-1.11,z+0.83];
  const foot: Point = [x*1.15,-1.42,z+1.22];
  const dark = shade(b.skin,ink,0.34);
  p.add(b.skin, [x,-0.29,z], [0.527,0.713,0.812], [hind ? -0.56 : 0.59,0,0]);
  p.pieces.push(sweep([[x,-0.17,z],[x*1.24,-0.58,z-0.16],knee],0.458,0.304,b.skin,dark));
  p.pieces.push(sweep([knee,[x*1.36,-1.036,z+0.21],ankle],0.329,0.162,b.skin,dark));
  p.pieces.push(sweep([ankle,[x*1.2,-1.31,z+1],foot],0.178,0.156,dark,b.skin,4));
  for (let i = -1; i <= 1; i++) {
    const u = foot[0]+i*0.127, v = foot[2]-Math.abs(i)*0.07;
    p.pieces.push(sweep([foot,[u,-1.47,v+0.138],[u+i*0.055,-1.485,v+0.32]],0.096,0.068,b.skin,dark,3));
    p.pieces.push(sweep([[u+i*0.055,-1.485,v+0.32],[u+i*0.076,-1.54,v+0.445],
      [u+i*0.08,-1.68,v+0.49]],0.078,0.003,0x805f45,cream));
  }
}

function mantle(p: Parts, b: Breed, girth: number) {
  const light = shade(b.skin, b.belly, 0.16);
  const dark = shade(b.skin, ink, 0.26);
  // The scales sit tangent to the ellipsoid of the rib cage.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const angle = 0.2 + i * 0.32;
      const sin = Math.sin(angle), cos = Math.cos(angle);
      for (let j = 0; j < 8; j++) {
        const z = -1.34 + j * 0.44 + (i % 2) * 0.19;
        const radius = 0.97 - 0.13*Math.max(0,z) - 0.16*Math.max(0,-z-0.9);
        const tint = (j + i + b.crest) % 5 === 0 ? light : shade(dark, light, 0.68 - i * 0.08);
        p.add(tint, [side*girth*radius*sin, 1.13*radius*cos, z],
          [0.208*radius, 0.059, 0.352], [z*0.186, 0, -side*angle], scaleShape);
      }
    }
  }
}

function tailScales(p: Parts, b: Breed, r: number, step: number, i: number, last: boolean) {
  const river = b.family === 'river';
  const accent = shade(b.skin, b.belly, 0.14);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const angle = 0.32 + k * 0.59;
      const z = k % 2 ? step * 0.47 : step * 0.22;
      p.add((i + k) % 4 === 0 ? accent : shade(b.skin, b.belly, 0.06),
        [side * r * Math.sin(angle) * 0.95, r * Math.cos(angle) * 0.95, z],
        [r*0.33, r*0.14, step*0.66], [0.11, 0, -side*angle], scaleShape);
    }
    if (river || (b.family === 'wyvern' && i % 2 === 0)) {
      p.add(i % 2 ? b.belly : b.fin, [side*r*0.98, 0.06, 0.29],
        [0.21*r, 0.13*r, 0.77*r+0.23], [-0.23, side*0.59, 0], scaleShape);
    }
  }
  const height = ((river ? 0.92 : 0.67) * r + 0.12) * (b.name==='Midnight' ? 0.5 : 1);
  p.pieces.push(sweep([[0,r*0.84,0],[0,r+height*0.55,0.2],[0,r+height,river ? 0.98 : 0.56]],
    r * 0.31, 0.003, b.fin, i % 3 ? shade(b.fin, b.belly, 0.48) : b.belly, 0, 1.6));
  if (b.name==='Midnight' && i===1) tailFins(p,b,r);
  if (last) tailTip(p,b);
}

export class Dragon {
  readonly group = new T.Group();
  readonly shadow: T.Mesh;
  private shadowNormal = new T.Vector3();
  private body = new T.Group();
  private wings: T.Mesh[] = [];
  private tail: T.Mesh[] = [];
  private face: T.Mesh;
  readonly rider?: Rider;
  private time = 0;
  private hover = 0;
  private phase = 0;
  private glidePhase = 0;

  constructor(readonly breed: Breed, mounted = true) {
    const b = breed, river = b.family === 'river', puff = b.family === 'puff';
    const p = new Parts();
    const stout = b.name==='Copper'||b.name==='Honey'||b.name==='Berry';
    const slender = b.name==='Willow'||b.name==='Storm'||b.name==='Moon'||b.name==='Dewdrop';
    const girth=stout?1.34:slender?.82:river?.94:puff?1.17:1.09;
    const neck=stout?3.75:slender?6.52:puff?4.12:river?5.85:5.08;
    // The neck flows into the keel and then tapers through the waist to the hips.
    p.pieces.push(loft([
      [-neck,1.24,0.48,0.46],[-neck+0.64,1.21,0.492,0.536],
      [-neck+1.24,1.05,0.477,0.545],[-neck*0.54,0.58,0.63,0.702],
      [-1.53,0.18,girth*0.799,0.989],[-0.85,-0.056,girth,1.178],
      [0,-0.023,girth*0.958,1.125],[0.74,-0.043,girth*0.826,0.931],
      [1.31,0,girth*0.877,0.91],[1.97,0,0.794,0.79],[2.41,0,0.688,0.676]
    ],b.skin,b.belly));
    mantle(p, b, girth);
    if (b.name==='Dewdrop') ruff(p,b,neck);
    for (let i = 0; i < 10; i++) {
      const t = i / 10, z = -neck+0.4 + (neck-1.31)*t;
      const y = 1.73 - 0.71*t*t;
      const h = (river ? 0.73 : 0.54)*(1-t*0.55)*(b.name==='Ember'||b.name==='Frost'?1.55:1);
      crest(p,b,i,y,z,h);
      for (const side of [-1,1]) {
        p.add(shade(b.skin,b.belly,0.13), [side*(0.39+t*0.29), y-0.284, z],
          [0.139,0.221,0.387], [0.32,side*0.29,-side*0.49], scaleShape);
      }
    }
    this.face = head(b);
    this.face.position.set(0, 1.28, -neck);
    // Midnight's skull is broad and flat.
    if (b.name==='Midnight') this.face.scale.set(1.62,1.2,1.15);
    else this.face.scale.set(stout?1.26:puff?1.11:1,stout?1.16:puff?1.11:1,stout?.88:slender?1.09:1);
    this.body.add(this.face);
    if (mounted) {
      this.rider = new Rider();
      this.body.add(this.rider);
    }
    for (const side of [-1, 1]) {
      limb(p,b,side,girth,true);
      if (b.family !== 'wyvern') limb(p,b,side,girth,false);
      if (!river) {
        const w = wing(b);
        w.position.set(side * 0.68, 0.22, -0.4);
        w.scale.x = side * b.span;
        this.wings.push(w);
        this.body.add(w);
        if(b.name==='Honey'){
          const hind=w.clone();
          hind.scale.set(side*.54,.72,.84);
          hind.position.z=1.13;
          this.body.add(hind);
          this.wings.push(hind);
        }
      } else {
        riverFins(p,b,side);
      }
    }
    this.body.add(p.mesh(paint));
    let parent: T.Object3D = this.body;
    // Dewdrop is the longest of all, with a tail that coils as it flies.
    const count = b.name==='Dewdrop'?23:stout?9:slender?16:river?15:puff?10:12;
    for (let i = 0; i < count; i++) {
      const part = new Parts();
      const r = 0.799 - 0.68 * i / count;
      const step = river ? b.span * 0.65 : 0.66;
      const band=b.name==='Honey'&&i%3===1?styles.Honey.accent:
        b.name==='Coral'&&i%4===1?cream:b.name==='Copper'&&i%2===0?b.belly:b.skin;
      part.rod(band, [0, 0, -0.16], [0, 0, step + 0.09], r, r - 0.68 / count);
      tailScales(part, b, r, step, i, i === count - 1);
      const joint = part.mesh(paint);
      joint.position.z = i ? step : 1.76;
      parent.add(joint);
      this.tail.push(joint);
      parent = joint;
    }
    this.group.add(this.body);
    // Blob shadow: tells the player how high the dragon is.
    this.shadow = new T.Mesh(
      new T.CircleGeometry(3.2, 20).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x10202a,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    this.shadow.renderOrder = 1;
  }



  animate(dt: number, climb = 0, turn = 0, boost = 0, preview = false) {
    this.time += dt;
    const river = this.breed.family === 'river';
    const style=styles[this.breed.name];
    this.phase += dt * (style.tempo + boost * 2 + climb + this.hover * 1.9);
    // In the chooser the wings glide below the rider's face.
    const lift = preview ? (this.breed.family==='wyvern'?-.28:-.24) : 0.19;
    const amplitude = preview ? 0.13 : 0.39 + climb * 0.16 + boost * 0.1 + this.hover * 0.18;
    this.wings.forEach(w => {
      const side=Math.sign(w.scale.x),hind=w.position.z>0;
      const phase=this.phase-(hind?1.1:0);
      w.morphTargetInfluences![0] = -Math.cos(phase) * 0.66;
      w.rotation.z = side * (lift + Math.sin(phase) * amplitude - (hind?.13:0));
      w.rotation.y = -side * ((hind?.39:0) + 0.09 * Math.cos(phase));
    });
    this.rider?.pose(this.time,turn,boost);
    // Move only the model within its flight frame. The camera and steering
    // stay on the centreline while the nose leads the saddle into each bend.
    this.glidePhase += dt * (1.48 + style.tempo * 0.068 + boost * 0.31);
    const wave = this.glidePhase;
    const glide = preview ? 0 : (1 - this.hover) * (1 - Math.min(1, Math.abs(turn)) * 0.55);
    const sway = glide * (0.57 + style.sway * 1.8);
    this.body.position.x = sway * Math.sin(wave);
    this.body.rotation.y = -0.13 * sway * Math.cos(wave);
    this.body.rotation.z = 0.067 * sway * Math.sin(wave);
    this.body.position.y = -Math.cos(this.phase) * (0.17 + this.hover * 0.13);
    this.body.rotation.x = 0;
    if(preview){
      this.body.position.y+=style.tilt*1.4*Math.sin(this.time*style.tempo*.54);
      this.body.rotation.x=style.tilt*.4*Math.cos(this.time*1.72);
    }
    this.face.rotation.y = -turn * 0.26 + Math.sin(this.time * 1.8) * 0.07 * (1 - glide)
      + 0.11 * sway * Math.sin(wave);
    this.face.rotation.x = Math.sin(this.phase - 1) * 0.09;
    this.face.rotation.z = style.tilt*Math.sin(this.time*(style.tempo*.31))*(preview?1:.32);
    // Joints inherit their parent's yaw. Apply differences between successive
    // tangents so the wave travels down the tail without accumulating a curl.
    let previousYaw = this.body.rotation.y;
    this.tail.forEach((joint, i) => {
      const lag = 0.42 + i * 0.29;
      const yaw = -sway * (0.16 + i * 0.014) * Math.cos(wave - lag);
      const ripple = Math.sin(this.time * (1.46 + style.tempo * 0.34) - i * 0.54) * style.sway;
      joint.rotation.y = yaw - previousYaw + ripple * (1 - 0.68 * glide) - turn * 0.07;
      previousYaw = yaw;
      joint.rotation.x = Math.cos(this.phase - i * 0.46) * (this.breed.name==='Dewdrop' ? 0.2 : river ? 0.14 : 0.045) + 0.014;
    });
  }

  update(dt: number, s: FlightState) {
    this.group.position.set(s.x, s.y, s.z);
    this.hover = T.MathUtils.damp(this.hover, Math.max(0,1-s.speed/FLIGHT.cruiseSpeed), 6, dt);
    this.group.rotation.set(s.pitch + this.hover * 0.16, s.yaw, s.roll, 'YXZ');
    this.animate(dt, s.pitch / FLIGHT.maxPitch, s.yawRate / FLIGHT.maxYawRate,
      T.MathUtils.clamp((s.speed - FLIGHT.cruiseSpeed) / (FLIGHT.boostSpeed - FLIGHT.cruiseSpeed), 0, 1.3));
    // Shadow sits on the ground under the dragon, tilted to the slope.
    this.shadow.position.copy(this.body.position).applyQuaternion(this.group.quaternion).add(this.group.position);
    const { x, z } = this.shadow.position;
    const g = groundAt(x, z);
    const altitude = s.y - g;
    const e = 2;
    this.shadowNormal
      .set(groundAt(x - e, z) - groundAt(x + e, z), 2 * e, groundAt(x, z - e) - groundAt(x, z + e))
      .normalize();
    this.shadow.position.y = g + 0.15;
    this.shadow.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, this.shadowNormal);
    const fade = T.MathUtils.clamp(1 - altitude / 220, 0, 1);
    (this.shadow.material as T.MeshBasicMaterial).opacity = 0.12 + 0.3 * fade;
    this.shadow.scale.setScalar(1 + altitude / 90);
  }

  dispose() {
    this.shadow.geometry.dispose();
    (this.shadow.material as T.Material).dispose();
    const geometries=new Set<T.BufferGeometry>();
    this.group.traverse(obj => { if (obj instanceof T.Mesh) geometries.add(obj.geometry); });
    for(const geometry of geometries) geometry.dispose();
  }
}
