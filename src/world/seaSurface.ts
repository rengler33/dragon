import * as T from 'three';
import { detailTexture } from './terrainMaterial';

// Reuse the terrain vertices and indices. Flattening them in the vertex
// shader gives the exact depth of the seabed at every fragment, without a
// depth prepass or a second set of terrain buffers.
export function seaSurface(){
  return new T.ShaderMaterial({
    fog:true,transparent:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock:{value:0},night:{value:0},
      lightDir:{value:new T.Vector3(.5,1,.35).normalize()},lightColor:{value:new T.Color(0xfff2d6)},
      tint:{value:new T.Color()},grain:{value:detailTexture()}},
    vertexShader:`
      #include <fog_pars_vertex>
      uniform float clock;
      varying vec2 uvSea;
      varying float depth;
      varying vec3 eye;
      void main(){
        depth=-position.y;
        uvSea=position.xz+mod(modelMatrix[3].xz,1024.);
        float wave=.23*sin(dot(uvSea,vec2(17.,9.))*.006135923+clock*1.3)
                  +.14*cos(dot(uvSea,vec2(-11.,24.))*.006135923+clock*.94);
        vec3 p=vec3(position.x,wave*smoothstep(0.,6.,depth),position.z);
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);
        eye=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform float clock;
      uniform vec3 tint,lightDir,lightColor;
      uniform float night;
      uniform sampler2D grain;
      varying vec2 uvSea;
      varying float depth;
      varying vec3 eye;
      void main(){
        if(depth<0.) discard;
        vec4 a=texture2D(grain,uvSea/128.+vec2(.013,-.008)*clock);
        vec4 b=texture2D(grain,uvSea.yx/64.+vec2(.004,.018)*clock);
        float d=depth*(.88+.24*a.r);
        vec3 lagoon=mix(tint,vec3(.02,.68,.57),.5);
        vec3 color=mix(lagoon,tint,smoothstep(0.,28.,d));
        color=mix(color,vec3(.009,.085,.235),smoothstep(24.,108.,d));
        vec3 view=normalize(eye);
        vec2 slope=(a.gb+b.bg-1.)*.55;
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        float sun=max(0.,dot(reflect(-view,n),lightDir));
        color*=mix(vec3(1.),lightColor,.5);
        color+=.042*(a.a+b.r-1.);
        color=mix(color,vec3(.64,.88,1.),.38*pow(1.-max(0.,dot(view,n)),4.));
        float surf=(1.-smoothstep(.1,2.9,d))*(.62+.38*sin(d*4.-clock*2.6+a.r*9.));
        color=mix(color,vec3(.88,1.,.98),surf);
        if(night>0.){
          float glow=sin(uvSea.x*.029+sin(uvSea.y*.016)+clock*.4+a.g*1.9);
          color=mix(color,vec3(.006,.024,.09)+vec3(.012,.21,.16)*pow(.5+.5*glow,4.),night);
        }
        color+=lightColor*(.9*pow(sun,95.)+.11*pow(sun,14.));
        gl_FragColor=vec4(color,mix(.47,.98,smoothstep(0.,27.,d))+.18*surf);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}
