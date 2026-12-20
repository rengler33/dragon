import * as T from 'three';

// One clock for streamed scenery and independent district models. No per-lamp
// light sources or shadow passes, even in the densest villages.
const brightness={value:0}, clock={value:0}, screenHeight={value:1};
export function updateLights(night:number,time:number,height:number){
  brightness.value=T.MathUtils.smoothstep(night,.07,.76);
  clock.value=time;
  screenHeight.value=height;
}

export function lampMaterial(side:T.Side=T.FrontSide){
  const material=new T.MeshLambertMaterial({vertexColors:true,side});
  material.onBeforeCompile=shader=>{
    shader.uniforms.brightness=brightness;
    shader.vertexShader='attribute float lamp; varying float windowLight;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nwindowLight=lamp;');
    shader.fragmentShader='uniform float brightness; varying float windowLight;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(1.55,.66,.14)*windowLight*brightness;`);
  };
  return material;
}
export const litBuildings=lampMaterial();

const additive={
  transparent:true, depthWrite:false, blending:T.AdditiveBlending,
  uniforms:{brightness,clock,screenHeight},
};
const halo=new T.ShaderMaterial({
  ...additive,
  vertexShader:`
    uniform float brightness,screenHeight,clock;
    attribute float radius;
    varying float strength;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      float size=radius*screenHeight*projectionMatrix[1][1]/max(1.,-p.z);
      strength=brightness*smoothstep(1.,7.,size)*(1.-smoothstep(540.,1450.,-p.z));
      strength*=.95+.05*sin(clock*3.+position.x);
      gl_PointSize=clamp(size,1.,240.);
      // An unlit halo is moved off screen, so that by day the lanterns cost nothing to draw.
      gl_Position=strength>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);
    }`,
  fragmentShader:`
    varying float strength;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      float glow=pow(max(0.,1.-r),2.);
      gl_FragColor=vec4(1.,.59,.16,strength*glow*.87);
    }`,
});

// All lanterns on a deck and its walkways share one depth-tested draw.
export function lanternHalos(centres:number[]){
  const geometry=new T.BufferGeometry();
  const data=new T.InterleavedBuffer(new Float32Array(centres),4);
  geometry.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0));
  geometry.setAttribute('radius',new T.InterleavedBufferAttribute(data,1,3));
  return new T.Points(geometry,halo);
}

// Open, tapered shaft. Fade grazing edges and the far end into the sea mist.
const shaft=new T.CylinderGeometry(4,34,380,32,1,true).translate(0,-190,0).rotateX(-Math.PI/2);
shaft.boundingSphere=new T.Sphere(new T.Vector3(),385);
const beam=new T.ShaderMaterial({
  ...additive,
  vertexShader:`
    uniform float clock,brightness;
    varying float strength;
    varying vec3 eye, surface;
    void main(){
      float angle=clock*.52+mod(modelMatrix[3].x,37.);
      mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      vec3 p=position, n=normal;
      p.xz=turn*p.xz;
      n.xz=turn*n.xz;
      vec4 view=modelViewMatrix*vec4(p,1.);
      eye=-view.xyz;
      surface=normalMatrix*n;
      strength=brightness*pow(uv.y,2.)*(1.-smoothstep(680.,1550.,-view.z));
      // By day the whole beam shrinks to a point and nothing is drawn.
      gl_Position=brightness>0.?projectionMatrix*view:vec4(2.,2.,2.,1.);
    }`,
  fragmentShader:`
    varying float strength;
    varying vec3 eye,surface;
    void main(){
      float edge=smoothstep(0.,.73,dot(normalize(eye),normalize(surface)));
      gl_FragColor=vec4(1.,.87,.55,.56*edge*strength);
    }`,
});
const lens=lanternHalos([0,0,0,48]);
export function lighthouseLight(x:number,y:number,z:number){
  const light=new T.Mesh(shaft,beam);
  light.position.set(x,y,z);
  light.add(lens.clone());
  return light;
}
