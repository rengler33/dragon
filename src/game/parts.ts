import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from './dragonSurfaces';
import { finish, type Steps } from '../world/steps';
import { bounds, sphere as boundingSphere } from '../world/bounds';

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
    return finish(this.meshSteps(material));
  }

  /** mesh(), pausing while it joins the pieces. */
  *meshSteps(material: T.Material): Steps<T.Mesh> {
    const pieces = this.pieces, names = Object.keys(pieces[0].attributes);
    // The plain case is joined here so that it can pause. Anything unusual goes to three.js.
    const plain = pieces.every(g => g.index && Object.keys(g.attributes).length === names.length && names.every(n => {
      const a = g.attributes[n];
      return a instanceof T.BufferAttribute && a.array instanceof Float32Array && a.itemSize === pieces[0].attributes[n].itemSize;
    }));
    if (!plain) return new T.Mesh(mergeGeometries(pieces), material);
    let vertices = 0, corners = 0;
    for (const g of pieces) {
      vertices += g.attributes.position.count;
      corners += g.index!.count;
    }
    const merged = new T.BufferGeometry();
    const arrays = names.map(n => new Float32Array(vertices * pieces[0].attributes[n].itemSize));
    const index = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
    let vertex = 0, corner = 0, sinceBreak = 0;
    for (const g of pieces) {
      names.forEach((n, k) => arrays[k].set(g.attributes[n].array, vertex * g.attributes[n].itemSize));
      const from = g.index!.array;
      for (let j = 0; j < from.length; j++) index[corner++] = from[j] + vertex;
      vertex += g.attributes.position.count;
      if ((sinceBreak += from.length) > 60000) {
        sinceBreak = 0;
        yield;
      }
    }
    names.forEach((n, k) => merged.setAttribute(n, new T.BufferAttribute(arrays[k], pieces[0].attributes[n].itemSize, pieces[0].attributes[n].normalized)));
    merged.setIndex(new T.BufferAttribute(index, 1));
    yield;
    // Found here, so that the first frame to draw the mesh does not have to.
    merged.boundingSphere = boundingSphere(bounds(arrays[names.indexOf('position')]));
    return new T.Mesh(merged, material);
  }
}
