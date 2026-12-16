import * as T from 'three';
import { Parts } from '../game/parts';
import { surface } from '../game/dragonSurfaces';
import { hash01 } from './noise';
import { tau } from './reserveShapes';

// Cyan markings and orchid shelves give off their own light.
export function luminousBark(){
  return new T.ShaderMaterial({
    fog:true,side:T.DoubleSide,uniforms:T.UniformsUtils.clone(T.UniformsLib.fog),
    vertexShader:`
      #include <fog_pars_vertex>
      attribute vec3 color;
      varying vec3 tint;
      void main(){
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        tint=color*(.52+.48*abs(normal.y));
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint*(1.+1.4*smoothstep(.16,.65,tint.b)),1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

export function moonFlowers(group:T.Group,seed:number){
  const p=new Parts();
  for(let i=0;i<9;i++){
    const a=i*tau/9;
    p.pieces.push(surface(3,12,(u,v,c)=>{
      const r=8*Math.sin(v*1.84)+.2,angle=a+(u-.5)*.42*(1-v);
      c.setRGB(.34+.6*v,.4+.56*v,1);
      return [Math.cos(angle)*r,6*Math.sin(3.6*v)-v*v*11,Math.sin(angle)*r];
    }));
    p.add(0xd7ffff,[7.7*Math.cos(a),-13,7.7*Math.sin(a)],[.63,1.24,.63]);
  }
  p.add(0xf3faff,[0,1,0],[2,4,2]);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const flowers=new T.InstancedMesh(p.mesh(mat).geometry,mat,94);
  const pose=new T.Object3D();
  const dust=new T.BufferGeometry();
  const xyz=[];
  for(let i=0;i<3500;i++)xyz.push(680*hash01(i,5,seed)-340,158*hash01(i,6,seed),1610*hash01(i,7,seed)-805);
  dust.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const glow=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(4300./max(1.,-p.z),2.,82.);
      }`,
    fragmentShader:`
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.23,.91,1.,.62*exp(-31.*d*d)+.38*exp(-390.*d*d));
      }`
  });
  const motes=new T.Points(dust,glow);
  group.add(flowers,motes);
  flowers.boundingSphere=new T.Sphere(new T.Vector3(),1000);
  return {update(t:number){
    motes.position.y=6*Math.sin(t*.51);
    for(let i=0;i<flowers.count;i++){
      const beat=t*1.7+i;
      pose.position.set((i%2?1:-1)*(51+hash01(i,1,seed)*98)+13*Math.sin(t*.37+i),
        45+hash01(i,3,seed)*103+10*Math.sin(beat*.42),i*17-790);
      const s=.32+.54*hash01(i,4,seed);
      pose.scale.set(s*(1+.16*Math.sin(beat)),s,s*(1+.16*Math.sin(beat)));
      pose.rotation.y=beat*.18;
      pose.updateMatrix();
      flowers.setMatrixAt(i,pose.matrix);
    }
    flowers.instanceMatrix.needsUpdate=true;
  },dispose(){mat.dispose();glow.dispose();}};
}
