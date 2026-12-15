import { VIEW_DISTANCE } from './visibility';
import * as T from 'three';
import { hash01 } from './noise';
import { craterDistance, volcanoProfile, volcanoCenter } from './volcanic';

// One reusable plume. The next volcano is always well beyond the fog.
export class Eruption {
  readonly group=new T.Group();
  private flames=new T.InstancedMesh(new T.ConeGeometry(1,1,7),new T.MeshBasicMaterial(),84);
  private sparks=new T.InstancedMesh(new T.IcosahedronGeometry(),new T.MeshBasicMaterial(),248);
  private p=new T.Object3D();

  constructor(){
    this.group.add(this.flames,this.sparks);
    for(const mesh of [this.flames,this.sparks]) {
      mesh.frustumCulled=false;
      for(let k=0;k<mesh.count;k++) {
        const color=mesh===this.sparks ? 0xffea8a : [0xff390c,0xff8215,0xffdd47][k%3];
        mesh.setColorAt(k,new T.Color(color));
      }
    }
  }

  update(x:number,z:number,t:number){
    this.group.visible=craterDistance(x,z)<VIEW_DISTANCE+120;
    if(!this.group.visible) return;
    const center=volcanoCenter(x,z);
    const {height,vent}=volcanoProfile(center);
    this.group.position.set(center.x,63+height-73,center.z);
    this.group.scale.set(vent,height/365,vent);
    const p=this.p;
    for(let i=0;i<this.flames.count;i++) {
      const k=Math.floor(i/3), a=k*2.4, r=65*Math.sqrt(k/28);
      const pulse=0.75+0.15*Math.sin(t*4+k)+0.1*Math.sin(t*7-k);
      const h=(202-1.65*r)*pulse*(1-0.23*(i%3));
      p.position.set(r*Math.sin(a),h/2-6,r*Math.cos(a));
      p.rotation.z=Math.sin(k+t*3)*0.14;
      p.scale.set(16+6*(i%3),h,16+6*(i%3));
      p.updateMatrix();
      this.flames.setMatrixAt(i,p.matrix);
    }
    for(let i=0;i<this.sparks.count;i++) {
      const age=(t*(0.24+0.14*hash01(i,0,25))+i/this.sparks.count)%1;
      const r=age*(74+116*hash01(i,1,29)), a=i*2.4+age;
      p.position.set(r*Math.cos(a),age*(1-age)*(580+480*hash01(i,2,26)),r*Math.sin(a));
      p.scale.setScalar(3.8*(1-age));
      p.updateMatrix();
      this.sparks.setMatrixAt(i,p.matrix);
    }
    this.flames.instanceMatrix.needsUpdate=this.sparks.instanceMatrix.needsUpdate=true;
  }
}
