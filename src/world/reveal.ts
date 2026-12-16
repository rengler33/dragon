import * as T from 'three';

/**
 * Shows new scenery without a pause for its shaders. The first time a
 * material is drawn the browser has to compile it, which can freeze a frame.
 * So finished scenery waits here, out of sight, while its shaders are handed
 * to the graphics driver one per frame. It joins the scene a moment later.
 *
 * Until main.ts supplies a compiler (and in tests) everything is shown at once.
 */
type Compiler = (sample: T.Object3D) => void;
let compiler: Compiler | undefined;

/** Frames to wait after the last shader has been handed over, so the driver can finish it. */
const SETTLE = 20;

/** One drawable, standing in for every other that uses the same shader. compile() visits only this. */
class Sample extends T.Object3D {
  constructor(
    private readonly drawable: T.Object3D,
    readonly root: T.Object3D,
    readonly material: T.Material,
    readonly kind: string,
    readonly order: number,
  ) {
    super();
  }
  override traverse(visit: (object: T.Object3D) => void): void {
    visit(this.drawable);
  }
  override traverseVisible(): void {}
}

/** The kinds of drawable each material has already been compiled for. */
const compiled = new WeakMap<T.Material, Set<string>>();
let queue: Sample[] = [];
const waiting = new Map<T.Object3D, { parent: T.Object3D; after: number }>();
/** Samples are numbered as they queue, so waiting scenery knows when its own have gone. */
let queued = 0, handed = 0, frame = 0, lastHanded = 0;

export function setCompiler(compile: Compiler | undefined): void {
  compiler = compile;
}

/** Queues the shaders of everything under `root`. A material that is already in use costs nothing. */
export function warm(root: T.Object3D): void {
  if (!compiler) return;
  root.traverse(object => {
    const mesh = object as T.Mesh;
    if (!mesh.geometry || !mesh.material) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      // Instanced and plain meshes need different programs from the same material.
      const instanced = object as T.InstancedMesh;
      const kind = `${instanced.isInstancedMesh ? 1 : 0}${instanced.instanceColor ? 1 : 0}|${Object.keys(mesh.geometry.attributes).join()}`;
      let kinds = compiled.get(material);
      if (!kinds) compiled.set(material, kinds = new Set());
      if (kinds.has(kind)) continue;
      kinds.add(kind);
      queue.push(new Sample(object, root, material, kind, ++queued));
    }
  });
}

/**
 * Adds `object` to `parent`: now if `urgent` (it may already be in view),
 * otherwise once its shaders are ready.
 */
export function show(parent: T.Object3D, object: T.Object3D, urgent: boolean): void {
  if (urgent || !compiler) {
    waiting.delete(object);
    parent.add(object);
    return;
  }
  warm(object);
  waiting.set(object, { parent, after: queued });
}

/** Shows scenery that is still waiting, because it has come into view sooner than expected. */
export function hurry(object: T.Object3D): void {
  const held = waiting.size ? waiting.get(object) : undefined;
  if (!held) return;
  waiting.delete(object);
  held.parent.add(object);
}

/** Takes scenery away again, whether or not it had been shown yet. */
export function withdraw(object: T.Object3D): void {
  object.removeFromParent();
  if (!waiting.delete(object)) return;
  // Its materials are about to be disposed, so they must not be compiled now.
  queue = queue.filter(sample => {
    if (sample.root !== object) return true;
    compiled.get(sample.material)?.delete(sample.kind);
    return false;
  });
}

/** Call once a frame, when the lights and fog are set for the frame. */
export function revealStep(): void {
  frame++;
  const next = queue.shift();
  if (next && compiler) {
    compiler(next);
    handed = next.order;
    lastHanded = frame;
  }
  if (!waiting.size) return;
  // With nothing queued, every sample numbered so far has been compiled or withdrawn.
  const done = queue.length ? handed : queued;
  for (const [object, { parent, after }] of waiting) {
    if (done < after || frame - lastHanded < SETTLE) continue;
    waiting.delete(object);
    parent.add(object);
  }
}
