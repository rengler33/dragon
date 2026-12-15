import { VIEW_DISTANCE } from './visibility';
import { wildZone } from './regions';
import * as T from 'three';
import { hash01 } from './noise';
import { flightFloor, regionIndex, REGION, WORLD_SEED } from './terrain';

// White birds circle the open fields beyond the villages. Their local
// coordinates keep wing motion precise on long trips from home.
export class Flocks {
  readonly group = new T.Group();
  private readonly bodies: T.InstancedMesh;
  private readonly wings: T.InstancedMesh;
  private readonly bird = new T.Object3D();
  private readonly joint = new T.Object3D();
  private readonly transform = new T.Matrix4();

  constructor() {
    const feathers = new T.MeshLambertMaterial({ color:0xfff6da, side:T.DoubleSide });
    const wing = new T.BufferGeometry();
    wing.setAttribute('position',new T.Float32BufferAttribute([
      0,0,-0.55, 1.3,0.32,-0.62, 2.6,0.04,0.35, 1.2,0.2,0.37, 0,0,0.59,
    ],3));
    wing.setIndex([0,3,1,1,3,2,0,4,3]);
    wing.computeVertexNormals();
    this.bodies = new T.InstancedMesh(new T.SphereGeometry(1,8,6).scale(0.27,0.29,1.18),feathers,81);
    this.wings = new T.InstancedMesh(wing,feathers,162);
    this.bodies.frustumCulled = this.wings.frustumCulled = false;
    this.group.add(this.bodies,this.wings);
  }

  update(px: number, pz: number, time: number) {
    this.group.position.set(px,0,pz);
    let n = 0;
    for (let i = regionIndex(px)-1; i<=regionIndex(px)+1; i++) {
      for (let j = regionIndex(pz)-1; j<=regionIndex(pz)+1; j++) {
        const phase = i === 0 && j === 0 ? 2.4 : hash01(i,j,WORLD_SEED+795)*Math.PI*2;
        const angle = time*0.088+phase;
        const x = i*REGION+185*Math.sin(angle);
        const z = j*REGION+239+135*Math.cos(angle);
        if (Math.hypot(x-px,z-pz)>VIEW_DISTANCE+50 || wildZone(x,z,65)) continue;
        const y = Math.max(138,flightFloor(x,z)+61);
        for (let k=0;k<9;k++) {
          const row = Math.ceil(k/2);
          const offset = (k%2 ? -1 : 1)*row;
          const flap = time*5.3+k*1.9;
          this.bird.position.set(x-px-9*row*Math.cos(angle)+offset*7*Math.sin(angle),
            y+Math.cos(flap)*0.4+Math.sin(k)*3, z-pz+9*row*Math.sin(angle)+offset*7*Math.cos(angle));
          this.bird.rotation.set(0,angle-Math.PI/2,-0.13);
          this.bird.updateMatrix();
          this.bodies.setMatrixAt(n,this.bird.matrix);
          for (let w=0;w<2;w++) {
            const side = w ? 1 : -1;
            this.joint.scale.x = side;
            this.joint.rotation.z = side*(0.08+Math.sin(flap)*0.52);
            this.joint.updateMatrix();
            this.wings.setMatrixAt(2*n+w,this.transform.multiplyMatrices(this.bird.matrix,this.joint.matrix));
          }
          n++;
        }
      }
    }
    this.bodies.count = n;
    this.wings.count = n*2;
    this.wings.instanceMatrix.needsUpdate = this.bodies.instanceMatrix.needsUpdate = true;
  }
}
