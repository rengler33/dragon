import { lanternHalos, lighthouseLight, litBuildings } from './nightLights';
import { VIEW_RADIUS_CHUNKS } from './visibility';
import { seaSurface } from './seaSurface';
import { landmarkAt } from './landmarks';
import { hash01 } from './noise';
import { sailLocal, vessel } from './vessels';
import { boatAt, type Boat } from './boats';
import { villageAt } from './terrain';
import { balloonGeometry, millRotor } from './scenery';
import * as THREE from 'three';
import { buildChunkIndices, CHUNK_SIZE } from './chunkData';
import { buildChunk, sphere, unpack, type BuiltChunk } from './chunkBuild';
import { terrainMaterial } from './terrainMaterial';
import { useDetail, waterfallMaterial } from './waterfalls';

interface Chunk {
  cx: number;
  cz: number;
  terrain: THREE.Mesh;
  sea: THREE.Mesh | null;
  trees: THREE.Mesh | null;
  scenery: THREE.Mesh | null;
  rotor: THREE.Mesh | null;
  boat: THREE.Group | null;
  balloons: THREE.Group | null;
  falls: THREE.Mesh | null;
}

export { VIEW_RADIUS_CHUNKS, VIEW_DISTANCE } from './visibility';

/**
 * Keeps a disc of terrain chunks loaded around the player, nearest first, and
 * drops them once they fall well outside the disc. In the browser each chunk
 * is built by background workers and only turned into meshes here. Without
 * workers (in tests) everything is built in place.
 */
export class ChunkManager {
  readonly group = new THREE.Group();
  private readonly chunks = new Map<string, Chunk>();
  readonly seaMaterial=seaSurface();
  private readonly indices = new THREE.BufferAttribute(buildChunkIndices(), 1);
  private readonly terrainMaterial = terrainMaterial();
  private readonly treeMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly waterMaterial = useDetail(waterfallMaterial());
  private pending: { cx: number; cz: number; d2: number }[] = [];
  private readonly envelopes=[0,1,2,3].map(balloonGeometry);
  private readonly balloons=new Map<THREE.Group,number>();
  private readonly hulls = new Map<string, THREE.Group>();
  private readonly boats = new Map<THREE.Group, Boat>();
  private readonly rotorGeometry = millRotor();
  private readonly rotors = new Set<THREE.Mesh>();
  private centerKey = '';
  private center = { cx: 0, cz: 0 };
  private readonly idle: Worker[] = [];
  /** Chunks a worker is building now. */
  private readonly requested = new Set<string>();
  /** Chunks a worker has built that still need their meshes made. */
  private readonly ready: BuiltChunk[] = [];

  constructor() {
    if (typeof Worker === 'undefined') return;
    // Leave two cores for the game and the browser: four workers on a tablet, two on a small phone.
    const count = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 2));
    for (let k = 0; k < count; k++) {
      const worker = new Worker(new URL('./chunkWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<BuiltChunk>) => {
        this.requested.delete(`${e.data.data.cx},${e.data.data.cz}`);
        this.ready.push(e.data);
        this.idle.push(worker);
        // Straight on to the next chunk. Waiting for the next frame would leave the worker idle most of the time.
        this.dispatch();
      };
      this.idle.push(worker);
    }
  }

  /** Hand the nearest missing chunks to whichever workers are free. */
  private dispatch(): void {
    while (this.idle.length > 0 && this.pending.length > 0) {
      const next = this.pending.pop()!, id = `${next.cx},${next.cz}`;
      if (this.chunks.has(id) || this.requested.has(id)) continue;
      this.requested.add(id);
      this.idle.pop()!.postMessage({ cx: next.cx, cz: next.cz });
    }
  }

  get loadedCount(): number {
    return this.chunks.size;
  }

  get pendingCount(): number {
    return this.pending.length + this.requested.size + this.ready.length;
  }

  /** Build everything within `radius` chunks of a point right now, so there is ground on the first frame. */
  prime(px: number, pz: number, radius: number): void {
    const ccx = Math.floor(px / CHUNK_SIZE), ccz = Math.floor(pz / CHUNK_SIZE);
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dz * dz <= radius * radius && !this.chunks.has(`${ccx + dx},${ccz + dz}`)) this.load(ccx + dx, ccz + dz);
      }
    }
  }

  /**
   * @param budgetMs time allowed for building new chunks this frame. At least
   *   one chunk is always built so loading can never stall.
   */
  update(px: number, pz: number, budgetMs: number): void {
    const ccx = Math.floor(px / CHUNK_SIZE);
    const ccz = Math.floor(pz / CHUNK_SIZE);
    const key = `${ccx},${ccz}`;
    if (key !== this.centerKey) {
      this.centerKey = key;
      this.retarget(ccx, ccz);
    }

    const start = performance.now();
    const workers = this.idle.length + this.requested.size + this.ready.length > 0;
    if (!workers || budgetMs === Infinity) {
      while (this.pending.length > 0) {
        const next = this.pending.pop()!;
        if (!this.chunks.has(`${next.cx},${next.cz}`)) this.load(next.cx, next.cz);
        if (performance.now() - start >= budgetMs) break;
      }
      return;
    }
    this.dispatch();
    // Make meshes for what has come back. A chunk the player has since left behind is dropped.
    while (this.ready.length > 0) {
      const built = this.ready.shift()!, { cx, cz } = built.data;
      const dx = cx - this.center.cx, dz = cz - this.center.cz;
      if (dx * dx + dz * dz > (VIEW_RADIUS_CHUNKS + 1.5) ** 2 || this.chunks.has(`${cx},${cz}`)) continue;
      this.finish(built);
      if (performance.now() - start >= budgetMs) break;
    }
  }

  animate(time: number) {
    this.seaMaterial.uniforms.clock.value=time;
    this.waterMaterial.uniforms.time.value = time;
    for(const [group,seed] of this.balloons) {
      const wind=time*0.085+seed;
      group.children.forEach((balloon,i)=>{
        const angle=i*Math.PI+0.18*Math.sin(wind);
        const phase=time*0.26+seed+i*2.4;
        balloon.position.set(51*Math.sin(angle)+42*Math.sin(wind),
          112+hash01(seed,i,501)*96+15*Math.sin(phase),
          51*Math.cos(angle)+29*Math.cos(wind));
        balloon.rotation.set(0.04*Math.cos(phase),wind*0.5,0.058*Math.sin(phase));
      });
    }
    for (const [boat,anchor] of this.boats) sailLocal(boat,anchor,time);
    for (const rotor of this.rotors) rotor.rotation.z = -time * 0.57;
  }

  private retarget(ccx: number, ccz: number): void {
    this.center = { cx: ccx, cz: ccz };
    const r = VIEW_RADIUS_CHUNKS;
    const keep = (r + 1.5) * (r + 1.5);
    for (const [key, chunk] of this.chunks) {
      const dx = chunk.cx - ccx;
      const dz = chunk.cz - ccz;
      if (dx * dx + dz * dz > keep) {
        this.unload(chunk);
        this.chunks.delete(key);
      }
    }

    this.pending = [];
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const d2 = dx * dx + dz * dz;
        if (d2 > r * r) continue;
        if (!this.chunks.has(`${ccx + dx},${ccz + dz}`)) {
          this.pending.push({ cx: ccx + dx, cz: ccz + dz, d2 });
        }
      }
    }
    // Nearest last, so pop() takes the nearest first.
    this.pending.sort((a, b) => b.d2 - a.d2);
  }

  private load(cx: number, cz: number): void {
    this.finish(buildChunk(cx, cz));
  }

  private finish(built: BuiltChunk): void {
    const { data, halos } = built;
    const { cx, cz } = data;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    geometry.setAttribute('surface', new THREE.BufferAttribute(data.surfaces, 2));
    geometry.setIndex(this.indices);
    const half = CHUNK_SIZE / 2;
    const maxY=Math.max(1,data.maxY);
    const midY = (data.minY + maxY) / 2;
    const halfY = (maxY - data.minY) / 2;
    geometry.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(half, midY, half),
      Math.sqrt(half * half * 2 + halfY * halfY),
    );

    const terrain = new THREE.Mesh(geometry, this.terrainMaterial);
    terrain.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
    terrain.matrixAutoUpdate = false;
    terrain.updateMatrix();
    this.group.add(terrain);
    const sea=data.minY<0 ? new THREE.Mesh(geometry,this.seaMaterial) : null;
    if(sea){
      sea.position.copy(terrain.position);
      this.group.add(sea);
    }

    let trees: THREE.Mesh | null = null;
    if (data.treeCount > 0) {
      const treeGeometry = new THREE.BufferGeometry();
      treeGeometry.setAttribute('position', new THREE.BufferAttribute(data.treePositions, 3));
      treeGeometry.setAttribute('normal', new THREE.BufferAttribute(data.treeNormals, 3));
      treeGeometry.setAttribute('color', new THREE.BufferAttribute(data.treeColors, 3));
      treeGeometry.boundingSphere = sphere(built.treeSphere!);
      trees = new THREE.Mesh(treeGeometry, this.treeMaterial);
      trees.position.copy(terrain.position);
      trees.matrixAutoUpdate = false;
      trees.updateMatrix();
      this.group.add(trees);
    }

    const shapes = built.scenery ? unpack(built.scenery) : null;
    const scenery = shapes ? new THREE.Mesh(shapes, shapes.hasAttribute('lamp') ? litBuildings : this.treeMaterial) : null;
    if (scenery) {
      if(halos.length)scenery.add(lanternHalos(halos));
      scenery.position.copy(terrain.position);
      this.group.add(scenery);
    }
    let rotor: THREE.Mesh | null = null;
    const v = villageAt((cx+0.5)*CHUNK_SIZE,(cz+0.5)*CHUNK_SIZE);
    if (v && Math.floor(v.x/CHUNK_SIZE) === cx && Math.floor(v.z/CHUNK_SIZE) === cz) {
      rotor = new THREE.Mesh(this.rotorGeometry,this.treeMaterial);
      rotor.position.set(v.x,v.y+24,v.z+9);
      this.rotors.add(rotor);
      this.group.add(rotor);
    }
    const anchorage = boatAt(cx*CHUNK_SIZE,cz*CHUNK_SIZE);
    let boat: THREE.Group | null = null;
    if (anchorage) {
      const {kind,paint}=anchorage;
      const key=kind==='sloop'?kind+paint:kind;
      let model=this.hulls.get(key);
      if(!model){
        model=vessel(kind,paint);
        this.hulls.set(key,model);
      }
      boat = model.clone();
      sailLocal(boat,anchorage,0);
      this.group.add(boat);
      this.boats.set(boat,anchorage);
    }
    const site=landmarkAt(cx*CHUNK_SIZE,cz*CHUNK_SIZE);
    let balloons:THREE.Group|null=null;
    if(site?.kind==='beacon' && scenery){
      scenery.add(lighthouseLight(site.x-terrain.position.x,site.y+55,site.z-terrain.position.z));
    }
    if(site?.kind==='balloons'){
      balloons=new THREE.Group();
      balloons.position.set(site.x,site.y,site.z);
      for(let i=0;i<(site.seed%3===0?1:2);i++){
        const balloon=new THREE.Mesh(this.envelopes[(site.seed+i)%4],this.treeMaterial);
        balloon.scale.setScalar(0.65+hash01(site.seed,i,525)*0.35);
        balloons.add(balloon);
      }
      this.balloons.set(balloons,site.seed);
      this.group.add(balloons);
    }
    const water = built.falls ? unpack(built.falls) : null;
    const falls = water ? new THREE.Mesh(water, this.waterMaterial) : null;
    if (falls) {
      falls.position.copy(terrain.position);
      falls.renderOrder = 2;
      this.group.add(falls);
    }
    this.chunks.set(`${cx},${cz}`, { cx, cz, terrain, sea, trees, scenery, rotor, boat, balloons, falls });
  }

  private unload(chunk: Chunk): void {
    if(chunk.sea)this.group.remove(chunk.sea);
    this.group.remove(chunk.terrain);
    // The index buffer is shared, so detach it before disposing.
    chunk.terrain.geometry.setIndex(null);
    chunk.terrain.geometry.dispose();
    if(chunk.balloons){
      this.balloons.delete(chunk.balloons);
      this.group.remove(chunk.balloons);
    }
    if (chunk.boat) {
      this.boats.delete(chunk.boat);
      this.group.remove(chunk.boat);
    }
    if (chunk.rotor) {
      this.rotors.delete(chunk.rotor);
      this.group.remove(chunk.rotor);
    }
    if (chunk.falls) {
      this.group.remove(chunk.falls);
      chunk.falls.geometry.dispose();
    }
    if (chunk.scenery) {
      this.group.remove(chunk.scenery);
      for(const child of chunk.scenery.children)if(child instanceof THREE.Points)child.geometry.dispose();
      chunk.scenery.geometry.dispose();
    }
    if (chunk.trees) {
      this.group.remove(chunk.trees);
      chunk.trees.geometry.dispose();
    }
  }
}
