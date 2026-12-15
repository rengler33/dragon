import { landmarkAt } from './landmarks';
import { hash01 } from './noise';
import { boatAt } from './boats';
import { villageAt } from './terrain';
import { balloonGeometry, sceneryGeometry, millRotor, sailboatGeometry } from './scenery';
import * as THREE from 'three';
import { buildChunkData, buildChunkIndices, CHUNK_SIZE } from './chunkData';

interface Chunk {
  cx: number;
  cz: number;
  terrain: THREE.Mesh;
  trees: THREE.Mesh | null;
  scenery: THREE.Mesh | null;
  rotor: THREE.Mesh | null;
  boat: THREE.Mesh | null;
  balloons: THREE.Group | null;
}

/** How many chunks out from the player are kept loaded. */
export const VIEW_RADIUS_CHUNKS = 7;
export const VIEW_DISTANCE = (VIEW_RADIUS_CHUNKS - 0.5) * CHUNK_SIZE;

/**
 * Keeps a disc of terrain chunks loaded around the player. Chunks are built a
 * few per frame, nearest first, and dropped once they fall well outside the disc.
 */
export class ChunkManager {
  readonly group = new THREE.Group();
  private readonly chunks = new Map<string, Chunk>();
  private readonly indices = new THREE.BufferAttribute(buildChunkIndices(), 1);
  private readonly terrainMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly treeMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  private pending: { cx: number; cz: number; d2: number }[] = [];
  private readonly envelopes=[0,1,2,3].map(balloonGeometry);
  private readonly balloons=new Map<THREE.Group,number>();
  private readonly hulls = [0,1,2,3].map(sailboatGeometry);
  private readonly boats = new Map<THREE.Mesh, number>();
  private readonly rotorGeometry = millRotor();
  private readonly rotors = new Set<THREE.Mesh>();
  private centerKey = '';

  get loadedCount(): number {
    return this.chunks.size;
  }

  get pendingCount(): number {
    return this.pending.length;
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
    while (this.pending.length > 0) {
      const next = this.pending.pop()!;
      this.load(next.cx, next.cz);
      if (performance.now() - start >= budgetMs) break;
    }
  }

  animate(time: number) {
    for(const [group,seed] of this.balloons) {
      const wind=time*0.085+seed;
      group.children.forEach((balloon,i)=>{
        const angle=i*Math.PI*2/3+0.18*Math.sin(wind);
        const phase=time*0.26+seed+i*2.4;
        balloon.position.set(51*Math.sin(angle)+42*Math.sin(wind),
          112+hash01(seed,i,501)*96+15*Math.sin(phase),
          51*Math.cos(angle)+29*Math.cos(wind));
        balloon.rotation.set(0.04*Math.cos(phase),wind*0.5,0.058*Math.sin(phase));
      });
    }
    for (const [boat,phase] of this.boats) {
      boat.position.y = 0.13*Math.sin(time*1.7+phase);
      boat.rotation.z = 0.039*Math.sin(time*1.1+phase);
    }
    for (const rotor of this.rotors) rotor.rotation.z = -time * 0.57;
  }

  private retarget(ccx: number, ccz: number): void {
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
    const data = buildChunkData(cx, cz);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    geometry.setIndex(this.indices);
    const half = CHUNK_SIZE / 2;
    const midY = (data.minY + data.maxY) / 2;
    const halfY = (data.maxY - data.minY) / 2;
    geometry.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(half, midY, half),
      Math.sqrt(half * half * 2 + halfY * halfY),
    );

    const terrain = new THREE.Mesh(geometry, this.terrainMaterial);
    terrain.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
    terrain.matrixAutoUpdate = false;
    terrain.updateMatrix();
    this.group.add(terrain);

    let trees: THREE.Mesh | null = null;
    if (data.treeCount > 0) {
      const treeGeometry = new THREE.BufferGeometry();
      treeGeometry.setAttribute('position', new THREE.BufferAttribute(data.treePositions, 3));
      treeGeometry.setAttribute('normal', new THREE.BufferAttribute(data.treeNormals, 3));
      treeGeometry.setAttribute('color', new THREE.BufferAttribute(data.treeColors, 3));
      treeGeometry.computeBoundingSphere();
      trees = new THREE.Mesh(treeGeometry, this.treeMaterial);
      trees.position.copy(terrain.position);
      trees.matrixAutoUpdate = false;
      trees.updateMatrix();
      this.group.add(trees);
    }

    const shapes = sceneryGeometry(cx, cz);
    const scenery = shapes ? new THREE.Mesh(shapes, this.treeMaterial) : null;
    if (scenery) {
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
    let boat: THREE.Mesh | null = null;
    if (anchorage) {
      boat = new THREE.Mesh(this.hulls[anchorage.paint], this.treeMaterial);
      boat.position.set(anchorage.x,0,anchorage.z);
      boat.rotation.y = anchorage.heading;
      this.group.add(boat);
      this.boats.set(boat,anchorage.phase);
    }
    const site=landmarkAt(cx*CHUNK_SIZE,cz*CHUNK_SIZE);
    let balloons:THREE.Group|null=null;
    if(site?.kind==='balloons'){
      balloons=new THREE.Group();
      balloons.position.set(site.x,site.y,site.z);
      for(let i=0;i<3;i++){
        const balloon=new THREE.Mesh(this.envelopes[(site.seed+i)%4],this.treeMaterial);
        balloon.scale.setScalar(0.65+hash01(site.seed,i,525)*0.35);
        balloons.add(balloon);
      }
      this.balloons.set(balloons,site.seed);
      this.group.add(balloons);
    }
    this.chunks.set(`${cx},${cz}`, { cx, cz, terrain, trees, scenery, rotor, boat, balloons });
  }

  private unload(chunk: Chunk): void {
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
    if (chunk.scenery) {
      this.group.remove(chunk.scenery);
      chunk.scenery.geometry.dispose();
    }
    if (chunk.trees) {
      this.group.remove(chunk.trees);
      chunk.trees.geometry.dispose();
    }
  }
}
