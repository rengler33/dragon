import * as T from 'three';
import { afterEach, expect, it } from 'vitest';
import { destinations } from '../src/game/destinations';
import { surface, surfaceSteps } from '../src/game/dragonSurfaces';
import { Batch } from '../src/world/batch';
import { hurry, revealStep, setCompiler, show, withdraw } from '../src/world/reveal';
import { nearbySites } from '../src/world/districts';
import { Sanctuaries } from '../src/world/sanctuaries';
import { Budget, finish, Job } from '../src/world/steps';
import { BUILD_LEAD, VIEW_DISTANCE } from '../src/world/visibility';

/** Lets one piece of work through each frame, however long it takes. */
class OnePiece extends Budget {
  asked = 0;
  constructor() { super(0); }
  override allows() { return this.asked++ === 0; }
}
class Nothing extends Budget {
  constructor() { super(0); }
  override allows() { return false; }
}

function vertices(root: T.Object3D) {
  let count = 0;
  root.traverse(o => { count += (o as T.Mesh).geometry?.getAttribute('position')?.count ?? 0; });
  return count;
}

afterEach(() => setCompiler(undefined));

it('carries a job across frames and returns the same result as running it whole', () => {
  function* count() {
    let total = 0;
    for (let i = 1; i <= 5; i++) { total += i; yield; }
    return total;
  }
  const job = new Job(count());
  let frames = 0, result: number | undefined;
  while (result === undefined) { result = job.advance(new OnePiece()); frames++; }
  expect(result).toBe(finish(count()));
  expect(frames).toBe(6);
  // An unlimited budget finishes in one call, and a finished job keeps its result.
  expect(new Job(count()).advance(new Budget())).toBe(15);
  expect(job.advance(new Nothing())).toBe(15);
});

it('always lets the first piece of a frame run, so building cannot stall', () => {
  const budget = new Budget(0);
  expect(budget.allows()).toBe(true);
  expect(budget.allows()).toBe(false);
  budget.reset(0);
  expect(budget.allows()).toBe(true);
});

it('counts only the time spent building against the budget', () => {
  const budget = new Budget(1000);
  expect(budget.allows()).toBe(true);
  expect(budget.allows()).toBe(true);
  const wait = (ms: number) => { for (const end = performance.now() + ms; performance.now() < end;); return ms; };
  wait(3);
  expect(budget.allows()).toBe(true);
  budget.reset(2);
  budget.allows();
  expect(budget.spend(() => wait(3))).toBe(3);
  expect(budget.allows()).toBe(false);
});

it('builds a large sheet in steps exactly as it does whole', () => {
  const at = (u: number, v: number, c: T.Color): [number, number, number] => {
    c.setRGB(u, v, .5);
    return [u * 90, 7 * Math.sin(u * 9) * Math.cos(v * 5), v * 60];
  };
  const whole = surface(70, 90, at);
  const steps = surfaceSteps(70, 90, at);
  let pauses = 0, next = steps.next();
  for (; !next.done; next = steps.next()) pauses++;
  expect(pauses).toBeGreaterThan(3);
  for (const name of ['position', 'normal', 'color', 'uv'])
    expect(next.value.getAttribute(name).array, name).toEqual(whole.getAttribute(name).array);
  expect(next.value.index!.array).toEqual(whole.index!.array);
});

it('gives a batch the bounding sphere three.js would find when first drawing it', () => {
  const batch = new Batch();
  batch.add(new T.BoxGeometry(), 0xff0000, 40, 5, -12, 3, 9, 2, .7);
  batch.add(new T.ConeGeometry(1, 1, 5), 0x00ff00, -8, 30, 4, 6, 2, 6);
  const built = batch.build()!;
  const sphere = built.boundingSphere!.clone();
  built.boundingSphere = null;
  built.computeBoundingSphere();
  expect(sphere.center.distanceTo(built.boundingSphere!.center)).toBeLessThan(1e-9);
  expect(sphere.radius).toBeCloseTo(built.boundingSphere!.radius, 9);
});

it('builds a district ahead of the view a piece at a time, and at once when it is already near', () => {
  const reach = VIEW_DISTANCE + 1250, place = destinations.find(d => d.name === 'Pirate Cove')!;
  // The centre of the district itself, which is what the distances are measured from.
  const d = nearbySites(place.x, place.z).filter(s => 'seed' in s)
    .sort((a, b) => Math.hypot(a.x - place.x, a.z - place.z) - Math.hypot(b.x - place.x, b.z - place.z))[0];
  // Stand in the ring where the district is wanted but cannot yet be seen.
  let spot: { x: number; z: number } | undefined;
  for (let k = 0; k < 16 && !spot; k++) {
    const a = k * Math.PI / 8, x = d.x + (reach + BUILD_LEAD / 2) * Math.cos(a), z = d.z + (reach + BUILD_LEAD / 2) * Math.sin(a);
    const probe = new Sanctuaries(), budget = new OnePiece();
    probe.update(x, z, 0, budget);
    if (!probe.group.children.length && budget.asked) spot = { x, z };
  }
  expect(spot).toBeDefined();
  const { x, z } = spot!;

  const paced = new Sanctuaries();
  paced.update(x, z, 0, new Nothing());
  expect(paced.group.children.length).toBe(0);
  let frames = 0;
  for (let budget = new OnePiece(); frames < 5000; budget = new OnePiece(), frames++) {
    paced.update(x, z, 0, budget);
    if (!budget.asked) break;
  }
  expect(frames).toBeGreaterThan(20);
  expect(frames).toBeLessThan(5000);

  // Without a budget only what is inside the old reach is built, so step closer to compare.
  const step = BUILD_LEAD / 2 + 50, near = { x: x + (d.x - x) * step / (reach + BUILD_LEAD / 2), z: z + (d.z - z) * step / (reach + BUILD_LEAD / 2) };
  paced.update(near.x, near.z, 0, new Nothing());
  const whole = new Sanctuaries();
  whole.update(near.x, near.z, 0);
  expect(vertices(whole.group)).toBeGreaterThan(10000);
  expect(vertices(paced.group)).toBe(vertices(whole.group));

  // Arriving beside a district, as after a sky jump, leaves no time to pace it.
  const sudden = new Sanctuaries();
  sudden.update(near.x, near.z, 0, new Nothing());
  expect(vertices(sudden.group)).toBe(vertices(whole.group));
});

it('holds new scenery back until its shaders have been compiled out of sight', () => {
  const compiled: T.Object3D[] = [];
  setCompiler(sample => sample.traverse(o => compiled.push(o)));
  const scene = new T.Group(), geometry = new T.BoxGeometry();
  const site = new T.Group(), a = new T.Mesh(geometry, new T.MeshBasicMaterial()), b = new T.Mesh(geometry, new T.MeshBasicMaterial());
  // Two meshes with one material need a single shader.
  site.add(a, b, new T.Mesh(geometry, a.material));
  show(scene, site, false);
  revealStep();
  revealStep();
  expect(compiled).toEqual([a, b]);
  expect(site.parent).toBeNull();
  for (let i = 0; i < 30 && !site.parent; i++) revealStep();
  expect(site.parent).toBe(scene);

  // Scenery that is already in view is shown at once.
  const urgent = new T.Mesh(geometry, new T.MeshBasicMaterial());
  show(scene, urgent, true);
  expect(urgent.parent).toBe(scene);

  // Coming into view early ends the wait.
  const early = new T.Mesh(geometry, new T.MeshBasicMaterial());
  show(scene, early, false);
  hurry(early);
  expect(early.parent).toBe(scene);

  // Scenery dropped while waiting is never compiled or shown.
  const dropped = new T.Mesh(geometry, new T.MeshBasicMaterial());
  for (let i = 0; i < 5; i++) revealStep();
  const before = compiled.length;
  show(scene, dropped, false);
  withdraw(dropped);
  for (let i = 0; i < 30; i++) revealStep();
  expect(compiled.length).toBe(before);
  expect(dropped.parent).toBeNull();
});

it('shows scenery immediately when there is no renderer to compile for', () => {
  const scene = new T.Group(), mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial());
  show(scene, mesh, false);
  expect(mesh.parent).toBe(scene);
});
