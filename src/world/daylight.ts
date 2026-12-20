import * as T from 'three';

export const DAY_SECONDS = 2 * 60 * 60;
export const PLANET_SECONDS = 6 * 60 * 60;
export const times = [
  {name:'Dawn', icon:'🌅', hour:6.5},
  {name:'Day', icon:'☀️', hour:11.5},
  {name:'Sunset', icon:'🌇', hour:17.55},
  {name:'Night', icon:'🌙', hour:0},
];

export function advanceHour(hour:number,dt:number){
  return (hour+dt*24/DAY_SECONDS)%24;
}

// Use periodic functions so the sky doesn't jump at midnight. Local night
// preserves the permanent stars in Moonveil and the aurora valley.
export function daylight(hour:number,localNight=0){
  const angle=hour*Math.PI/12;
  const elevation=-Math.cos(angle);
  const dusk=T.MathUtils.smoothstep(-Math.sin(angle),-1,1);
  const twilight=(1-T.MathUtils.smoothstep(Math.abs(elevation),.03,.44))*(1-localNight);
  const night=T.MathUtils.lerp(1-T.MathUtils.smoothstep(elevation,-.39,.12),1,localNight);
  const planet=T.MathUtils.smoothstep(-elevation,.38,.84)*(1-localNight);
  return {angle,elevation,dusk,twilight,night,planet};
}
export type Daylight = ReturnType<typeof daylight>;

const dawn=new T.Color(0xffb395), sunset=new T.Color(0xff824e), violet=new T.Color(0x60468f);
const nightSky=new T.Color(0x05082c), nightMist=new T.Color(0x324d97);
export function tintSky(horizon:T.Color,zenith:T.Color,light:Daylight,localNight:number){
  const {twilight,dusk,night}=light;
  const dark=night*(1-localNight);
  horizon.lerp(dawn,twilight).lerp(sunset,twilight*dusk).lerp(nightMist,dark*.985);
  zenith.lerp(violet,twilight*.94).lerp(nightSky,dark*.999);
}

export function skyDome(horizon:T.Color,zenith:T.Color){
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{
      horizon:{value:horizon},zenith:{value:zenith},night:{value:0},twilight:{value:0},
      moonveil:{value:0},localNight:{value:0},planet:{value:0},clock:{value:0},
      sunDir:{value:new T.Vector3()},moonDir:{value:new T.Vector3()},orbit:{value:new T.Vector3()},
    },
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        // As far away as anything can be, so the sky is worked out only where nothing hides it.
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform vec3 horizon,zenith,sunDir,moonDir,orbit;
      uniform float night,twilight,moonveil,localNight,planet,clock;

      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }

      // Project onto a plane facing the planet, then tilt the equator.
      // The near half of the rings occludes the globe, the far half slips behind it.
      vec3 gasGiant(vec3 sky,vec3 dir){
        vec3 right=normalize(cross(orbit,vec3(0.,1.,0.)));
        vec3 up=cross(right,orbit);
        vec2 p=vec2(dot(dir,right),dot(dir,up))/.034;
        p=mat2(.957,-.29,.29,.957)*p;
        float r=length(p);
        float band=length(vec2(p.x,p.y*4.4));
        // A distant silhouette through blue haze, with one soft band of rings.
        vec3 c=sky+vec3(.022,.023,.048)*exp(-3.*abs(r-1.));
        if(r<1.04){
          float z=sqrt(max(0.,1.-r*r));
          float light=smoothstep(-.38,.95,dot(vec3(p,z),normalize(vec3(-.85,.48,.3))));
          vec3 globe=mix(vec3(.046,.065,.17),vec3(.46,.39,.59),light);
          globe+=vec3(.025,.037,.065)*pow(1.-z,2.);
          c=mix(c,globe,1.-smoothstep(.95,1.04,r));
        }
        if(p.y<0.||r>1.){
          float rings=smoothstep(1.15,1.48,band)*(1.-smoothstep(1.55,1.98,band));
          c=mix(c,vec3(.62,.60,.82),.46*rings);
        }
        return mix(sky,c,planet*smoothstep(.002,.12,dir.y));
      }
      void main(){
        vec3 dir=normalize(direction);
        float h=clamp(dir.y,0.,1.);
        vec3 color=mix(horizon,zenith,pow(h,mix(.59,.34,night)));
        float ds=distance(dir,sunDir);
        float sky=smoothstep(-.008,.025,dir.y);
        if(ds<1.6 && sunDir.y>-.26){
          vec3 sun=mix(vec3(1.,.96,.78),vec3(1.,.52,.15),twilight);
          color+=sky*(1.-localNight)*smoothstep(-.26,0.,sunDir.y)*sun*((.52+.76*twilight)*exp(-ds*15.)+.48*twilight*exp(-ds*2.8));
          color+=sky*(1.-localNight)*(1.-smoothstep(.036,.039,ds))*vec3(1.,.99,.69);
        }
        if(night>0.){
          vec2 uv=dir.xz/(1.+h);
          float mist=noise(uv*7.)*.65+noise(uv*33.)*.35;
          float galaxy=exp(-11.*abs(dir.x+dir.z*.38-dir.y*.59+.18*mist));
          color+=night*sky*galaxy*mist*vec3(.072,.049,.19);
          vec2 cell=uv*174.;
          float star=hash(floor(cell));
          float spot=length(fract(cell)-.5);
          float flicker=.8+.2*sin(clock*1.9+star*600.);
          color+=night*smoothstep(.0,.16,h)*step(.936,star)*flicker*(1.-smoothstep(.015,.085+(star-.936)*1.9,spot));
          // The more distant planet passes behind the moon.
          if(planet>0. && dot(dir,orbit)>.995)color=gasGiant(color,dir);
          float dm=distance(dir,moonDir);
          float radius=mix(.048,.094,moonveil);
          color+=sky*night*vec3(.21,.48,.95)*exp(-8.*dm);
          color=mix(color,vec3(.83,.94,1.)*(.89+.19*noise(uv*88.)),night*sky*(1.-smoothstep(radius-.002,radius,dm)));
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(new T.SphereGeometry(1,24,12),material);
  // After everything solid: by then most of the sky is hidden, and the stars are costly to draw.
  mesh.renderOrder=10;
  mesh.frustumCulled=false;
  return mesh;
}

const forestMoon=new T.Vector3(.018,.102,-1).normalize();
const warm=new T.Color(0xffab68), daylightSun=new T.Color(0xfff2d6), moonlight=new T.Color(0xa8c9ff);
const cool=new T.Color(0x95b5ff), ambient=new T.Color(0xdff1ff), peach=new T.Color(0xffc0bc);
const grass=new T.Color(0x6f8f5a),shade=new T.Color(0x565392);
export function illuminate(sky:ReturnType<typeof skyDome>,sun:T.DirectionalLight,fill:T.HemisphereLight,
  light:Daylight,localNight:number,moonveil:number,time:number){
  const u=sky.material.uniforms;
  const {angle,elevation,twilight,night,planet}=light;
  const tilt=Math.sin(angle);
  // The chase camera looks down slightly. Keep the disc below its upper
  // edge in level flight, climbing quickly clear of the trees after dawn.
  const altitudeSun=.27*Math.tanh(3*elevation);
  u.sunDir.value.setFromSphericalCoords(1,Math.PI/2-altitudeSun,angle);
  // East at dusk, low over the northern horizon at midnight, west at dawn.
  // Keep the hidden daytime path away from the antipode of the local moon
  // so blending into a permanent night sky never flips its direction.
  u.moonDir.value.set(-tilt,-.28*elevation,-.96*Math.max(0,-elevation)).normalize();
  u.moonDir.value.lerp(forestMoon,localNight).normalize();
  // Saved flight time is independent of Jump's time-of-day presets.
  const phase=2*Math.PI*(time%PLANET_SECONDS)/PLANET_SECONDS;
  const azimuth=.38-phase;
  const altitude=.23+.115*Math.sin(phase);
  u.orbit.value.setFromSphericalCoords(1,Math.PI/2-altitude,Math.PI-azimuth);
  u.planet.value=planet;
  u.night.value=night;
  u.moonveil.value=moonveil;
  u.localNight.value=localNight;
  u.twilight.value=twilight;
  u.clock.value=time;
  // Lift the daylight key to keep the ground bright. At twilight the two
  // bodies are opposite, so blend through skylight above the horizon.
  sun.position.copy(u.sunDir.value).lerp(u.moonDir.value,night);
  sun.position.y+=1.45*Math.max(0,elevation)*(1-night)+night*(1-night);
  sun.position.normalize();
  sun.color.copy(daylightSun).lerp(warm,twilight).lerp(moonlight,night);
  sun.intensity=2.2-1.47*night-.39*twilight;
  fill.color.copy(ambient).lerp(peach,twilight).lerp(cool,night);
  fill.groundColor.copy(grass).lerp(shade,night);
  fill.intensity=1.5-.49*night;
}
