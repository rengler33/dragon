import { tintSky, type Daylight } from './daylight';
import { FOG_START } from './visibility';
import { coast, seaArches, hasArches, archRoof } from './coasts';
import { lakeEnd, mouth, roof } from './craterFlight';
import { inHalls, portal } from './mountain';
import { districtAt } from './districts';
import { gardenAt } from './regions';
import * as T from 'three';
import { heatAt } from './volcanic';
import { climateAt, snowfall } from './climate';
import { hash01, smoothstep } from './noise';
import { groundAt } from './terrain';

const woodMist=new T.Color(0x508d98);
const polar=new T.Color(0xb8cce0);
const blue = new T.Color(0x4f9fe6), clear = new T.Color(0xcfeaf7);
const frost = new T.Color(0xb0c7de), overcast = new T.Color(0x778fb6);
const haze = new T.Color(0xffdbac), dry = new T.Color(0x499bd6);
const volume = 108;
const lilac=new T.Color(0xf5cbfa), indigo=new T.Color(0x4552ac);
const rainCloud=new T.Color(0x455c86), mist=new T.Color(0x96afc2);
const smoke=new T.Color(0x49364e), sunset=new T.Color(0xff915b);

export function shower(time:number) {
  const phase=time%154;
  return smoothstep(62,72,phase)*smoothstep(98,87,phase);
}

// Flakes wrap through a world-aligned volume. Transform only the small
// local offsets on the GPU so they don't jitter on long flights.
function makePrecipitation() {
  const coords = new Float32Array(8400*3);
  for (let i=0;i<coords.length;i++) coords[i]=hash01(i,17,235)*volume;
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(coords,3));
  const m = new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{
      offset:{value:new T.Vector3()}, width:{value:volume},
      rain:{value:0}, intensity:{value:0}, pixels:{value:1}, time:{value:0},
    },
    vertexShader:`
      uniform vec3 offset;
      uniform float width, intensity, pixels, time, rain;
      varying float alpha;
      void main() {
        vec3 p = position;
        p.x += sin(position.y + time*1.8)*0.9*(1.-rain);
        p.y -= time*mix(3.8 + 2.2*fract(position.x),32.+8.*fract(position.x),rain);
        p = mod(p - offset + 0.5*width, width) - 0.5*width;
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        float d = length(p);
        alpha = intensity * (1. - smoothstep(34.,52.,d)) * smoothstep(2.,9.,d);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp(pixels*(0.05+0.13*fract(position.z))/max(1.,-eye.z), 1.1, 6.);
        gl_PointSize *= 1.+rain*2.;
      }`,
    fragmentShader:`
      uniform float rain;
      varying float alpha;
      void main() {
        float a = alpha * (1. - smoothstep(0.18,0.5,length((gl_PointCoord-0.5)*vec2(1.+8.*rain,1.))));
        gl_FragColor = vec4(1.-0.24*rain,1.-0.12*rain,1.,a*(1.-0.53*rain));
      }`,
  });
  const snow = new T.Points(g,m);
  snow.frustumCulled=false;
  snow.renderOrder=4;
  return snow;
}

export class Weather {
  readonly precipitation = makePrecipitation();

  constructor(private horizon:T.Color, private zenith:T.Color, private fog:T.Fog, private distance:number) {}

  update(camera:T.Camera, time:number, pixels:number, light:Daylight, localNight:number) {
    const {x,y,z} = camera.position;
    const zone = climateAt(x,z);
    const desert = smoothstep(0.12,1,-zone);
    const alpine = smoothstep(0.08,0.68,zone);
    const heat=heatAt(x,z), garden=gardenAt(x,z);
    const rain=shower(time)*smoothstep(0.35,0,Math.abs(zone))*smoothstep(1260,980,y)*(1-heat);
    const strength = snowfall(zone,y)*(1-heat)*(1-garden)+rain;
    this.horizon.copy(clear).lerp(haze,desert*0.84).lerp(frost,alpine*0.9);
    this.zenith.copy(blue).lerp(dry,desert).lerp(overcast,alpine*0.84);
    this.horizon.lerp(mist,rain).lerp(sunset,heat).lerp(lilac,garden);
    this.zenith.lerp(rainCloud,rain).lerp(smoke,heat).lerp(indigo,garden);
    const d=districtAt(x,z);
    if(d){
      const style=d.zone.kind==='bay'?coast(d.zone):null;
      const color=style==='ice'||style==='glacier'?polar:new T.Color(d.zone.sky);
      this.horizon.lerp(color,d.weight);
      this.zenith.lerp(color,d.weight*0.54);
      if(d.zone.kind==='mars')this.zenith.lerp(new T.Color(0xb76a4a),d.weight);
      if(d.zone.kind==='aurora'||d.zone.kind==='moonwood')this.zenith.lerp(new T.Color(0x040620),d.weight);
    }
    tintSky(this.horizon,this.zenith,light,localNight);
    const underground=d?.zone.kind==='forge' && inHalls(camera.position);
    const shade=underground?smoothstep(portal,portal-120,Math.abs(d.dz)):0;
    this.fog.color.copy(this.horizon).lerp(new T.Color(0x29233b),shade);
    this.fog.far = this.distance*(1-.48*shade)*(1-0.24*strength)*(d?.zone.kind==='marsh'?1-d.weight*0.42:1);
    if(d?.zone.kind==='grove'||d?.zone.kind==='redwoods'){
      const canopy=d.weight*smoothstep(280,116,y);
      this.fog.far*=1-.68*canopy;
      this.fog.color.lerp(woodMist,canopy*(1-light.night));
    }
    this.fog.near = this.fog.far*FOG_START;
    const underArch=d?.zone.kind==='caldera' && d.dz>lakeEnd && d.dz<mouth && y<roof(d.dx,d.dz);
    const seaCave=(d?.zone.kind==='cove' || (d?.zone.kind==='bay' && hasArches(d.zone))) && seaArches(d.zone).some(a=>
      Math.abs(d.dz-a.z)<(a.x===0?62:130) && y<archRoof(d.dx-a.x,d.dz-a.z));
    this.precipitation.visible = d?.zone.kind!=='mars' && d?.zone.kind!=='moonwood' && d?.zone.kind!=='vlei' && d?.zone.kind!=='sonora' && strength>0 && !underground && !underArch && !seaCave;
    if (!this.precipitation.visible) return;
    const u = this.precipitation.material.uniforms;
    this.precipitation.position.copy(camera.position);
    u.offset.value.set((x-time*1.9)%volume,y%volume,(z-time*0.67)%volume);
    u.rain.value = rain>0 ? 1 : 0;
    u.intensity.value = strength * smoothstep(0,16,y-groundAt(x,z));
    u.pixels.value = pixels;
    u.time.value = time;
  }
}
