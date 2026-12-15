import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from './dragonSurfaces';

const sphere = new T.SphereGeometry(1, 14, 10);

// Each joint gets a single vertex-coloured mesh, including its decorative details.
export class Parts {
  pieces: T.BufferGeometry[] = [];
  add(color: number, at: Point, size: Point, rotation: Point = [0, 0, 0], shape: T.BufferGeometry = sphere) {
    const g = shape.clone().scale(...size).rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(...at);
    this.tint(g, color);
  }
  tint(g: T.BufferGeometry, color: number) {
    const a = new Float32Array(g.getAttribute('position').count * 3);
    const c = new T.Color(color);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    if (!g.index) g.setIndex(Array.from({length:a.length/3},(_,i)=>i));
    if (!g.hasAttribute('uv')) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(a.length / 3 * 2), 2));
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    this.pieces.push(g);
  }
  rod(color: number, from: Point, to: Point, r: number, tip = r) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    const g = new T.CylinderGeometry(tip, r, a.distanceTo(b), 8);
    this.tint(g.applyQuaternion(q).translate(...a.lerp(b, 0.5).toArray()), color);
  }
  mesh(material: T.Material) {
    return new T.Mesh(mergeGeometries(this.pieces), material);
  }
}

