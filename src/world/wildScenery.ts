import { lakeAxis, lip, waterLevel } from './expeditions';
import { layoutSteps } from './districtLayout';
import { finish } from './steps';
import * as T from 'three';
import { surface, surfaceSteps } from '../game/dragonSurfaces';
import { Batch } from './batch';
import { branch,radial,rock } from './reserveShapes';
import { basins,fallsLip,riceCrop,riceLevel } from './naturalSites';
import { hash01 } from './noise';
import type { District } from './districts';

const cone=new T.ConeGeometry(1,1,9),box=new T.BoxGeometry();

function pine(b:Batch,seed:number,snow:boolean){
  branch(b,0x563e36,[0,-9,0],[0,51,0],2);
  for(let i=0;i<6;i++){
    const y=13+i*7,r=13-i*1.55;
    b.add(cone,i%2?0x173e39:0x225530,0,y,0,r,21,r,i+seed);
    if(snow){
      b.add(cone,0xc8e8fd,0,y+3,0,.97*r,18,.97*r,i+seed);
      for(let k=0;k<4;k++){
        const a=k*1.57+i+seed;
        b.add(rock,0xb2cae5,...radial(a,r*.64,y-3),r*.46,2.9,r*.57,a);
      }
    }
  }
}

function rainforest(b:Batch,seed:number){
  branch(b,0x745335,[0,-14,0],[0,34,0],2.4);
  for(let i=0;i<6;i++){
    const a=i*2.4;
    const p=radial(a,i?10:0,i?25+12*hash01(i,23,seed):41);
    branch(b,0x674531,[0,18,0],p,1.7);
    b.add(rock,[0x225629,0x397930,0x5a8c31,0x598433][(seed+i)%4],...p,13,10,12,a);
  }
}

function riceHouse(b:Batch,seed:number,variant:number){
  if(variant!==5)return rainforest(b,seed);
  const roof=new T.CylinderGeometry(.035,1,1,4).rotateY(Math.PI/4);
  for(const s of [-1,1])for(const t of [-1,1]){
    b.add(box,0x56372a,s*7,1,t*7,1.6,19,1.6);
    b.add(cone,0xc88b45,s*7,6,t*7,2.7,1.3,2.7);
  }
  b.add(box,0x674133,0,8,0,23,1.4,23);
  b.add(box,0xac6835,0,13,0,19,10,18);
  for(let k=-4;k<=4;k++)b.add(box,0x754329,k*2,13,9,.42,10,.6);
  b.add(box,0x301d21,0,12,9.5,4.5,7,.7);
  for(let k=0;k<4;k++)b.add(roof,k%2?0xb98339:0x95632f,0,24+k*.95,0,21-k,18,21-k);
  for(const s of [-1,1])branch(b,0x754329,[s*2,0,16],[s*2,9,10],.43);
  for(let i=0;i<7;i++)b.add(box,0xd4a361,0,i*1.25,16-i*.85,5,.53,1.2);
}

function coral(b:Batch,seed:number,variant:number){
  const tint=[0xf87558,0xf9c95a,0x96578d,0x25c9aa][variant];
  for(let i=0;i<10;i++){
    const a=2.4*i;
    const [x,,z]=radial(a,hash01(i,7,seed)*17,0);
    const y=1+hash01(i,8,seed)*3;
    if(variant%2){
      b.add(rock,tint,x,y,z,8,1.4,7,a);
      b.add(rock,0xffdbac,x,y-.55,z,8.5,1,7.5,a);
    }else{
      branch(b,tint,[x,-3,z],[x+2,y,z],1.8);
      for(const s of [-1,1])branch(b,tint,[x,0,z],[x+s*5,y+1,z+s],1.2);
    }
  }
}

export const wildModels={
  aurora:(b:Batch,seed:number)=>pine(b,seed,true),
  geysers:(b:Batch,seed:number)=>pine(b,seed,false),
  paddies:riceHouse,falls:rainforest,reef:coral,
};

// Shared clock for the sheets of water, spray and northern lights. The
// sanctuary owns the materials and releases them when the site is replaced.
export function wildEffects(group:T.Group,zone:District,mat:T.Material){
  return finish(wildEffectsSteps(group,zone,mat));
}

/** wildEffects(), pausing between pieces. */
export function* wildEffectsSteps(group:T.Group,zone:District,mat:T.Material){
  const clock={value:0};
  const materials:T.Material[]=[];
  function shader(fragment:string,transparent=true,flow=false){
    const m=new T.ShaderMaterial({
      side:T.DoubleSide,transparent,depthWrite:!transparent,fog:true,
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock},
      vertexShader:`
        #include <fog_pars_vertex>
        varying vec2 st;
        ${flow?'attribute vec3 color; varying vec3 flow;':''}
        void main(){
          ${flow?'flow=color;':''}
          st=uv;
          vec4 mvPosition=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader:`
        #include <fog_pars_fragment>
        varying vec2 st;
        ${flow?'varying vec3 flow;':''}
        uniform float clock;
        void main(){
          ${fragment}
          #include <colorspace_fragment>
          ${transparent?'gl_FragColor.a*=1.-smoothstep(fogNear,fogFar,vFogDepth);':'#include <fog_fragment>'}
        }`,
    });
    materials.push(m);
    return m;
  }
  if(zone.kind==='paddies'){
    // Clumps of ripening rice run along each bench. Leave the flooded plots
    // clear and keep stalks away from the hut steps and retaining walls.
    const grass=new Batch();
    const lots=(yield* layoutSteps(zone)).filter(p=>p.kind==='lodge');
    const blade=new T.ConeGeometry(1,1,3,1,true);
    for(let x=-586;x<590;x+=8){
     if(!((x+586)&63))yield;
     for(let z=-586;z<590;z+=8){
      if(Math.abs(x)<128 || x*x+z*z>590**2)continue;
      const q=riceLevel(x,z,zone.phase),f=q%1;
      if(f<.14||f>.61)continue;
      const crop=riceCrop(x,z,q,zone.seed);
      if(crop<.19||lots.some(p=>(x-p.x)**2+(z-p.z)**2<23**2))continue;
      const y=8+Math.floor(q)*17;
      for(let k=-1;k<=1;k++){
        grass.add(blade,crop<.53?0xfacd43:0xa4c633,x+k*1.2,y+.65,z,1.05,3.4,1,k,.3);
      }
     }
    }
    const geometry=yield* grass.steps();
    if(geometry)group.add(new T.Mesh(geometry,mat));
  }
  if(zone.kind==='mars'){
    // Wind lifts loose red dust into twisting, translucent columns.
    const sand=shader(`
      float eddy=st.x*6.283+8.*st.y-clock*1.8;
      float strand=.55+.18*sin(eddy*3.)+.12*sin(eddy*7.+st.y*14.)+.07*cos(eddy*12.);
      gl_FragColor=vec4(1.,.52,.21,strand*.39*sin(3.14159*st.y));
    `);
    for(const [x,z] of [[-303,184],[440,-229],[-548,-397]]){
      yield;
      const spiral=surface(32,42,(u,v)=>{
        const a=u*6.283,r=6+31*v*v+3*Math.sin(v*13);
        return [x+45*v*v+13*Math.sin(v*8)+r*Math.sin(a),74+248*v,z+r*Math.cos(a)];
      });
      group.add(new T.Mesh(spiral,sand));
    }
  }
  if(zone.kind==='aurora'){
    const glow=shader(`
      float x=st.x*31.;
      float y=st.y-.1*sin(x*.68+clock*.32)-.055*cos(x*1.8-clock*.5);
      float f=sin(x*35.+4.*sin(x*3.+clock*.67)+clock*.9);
      float rays=.4+.087*f+.12*sin(x*6.+clock)+.055*sin(x*83.-clock*.64);
      float fade=smoothstep(.17,.23,y)*(1.-smoothstep(.25,.85,y));
      vec3 tint=mix(vec3(.015,.98,.28),vec3(.04,.69,.71),smoothstep(.21,.46,y));
      tint=mix(tint,vec3(.61,.13,.99),smoothstep(.37,.65,y));
      gl_FragColor=vec4(tint,fade*rays*smoothstep(0.,.17,min(st.x,1.-st.x)));
    `);
    glow.blending=T.AdditiveBlending;
    for(let k=0;k<4;k++){
      yield;
      const sheet=surface(144,1,(u,v)=>[
        (u-.5)*2300,63+v*(510+110*Math.cos(u*14+k)),
        -915+k*535+102*Math.sin(u*19+zone.phase+k)+43*Math.sin(37*u+k),
      ]);
      group.add(new T.Mesh(sheet,glow));
    }
  }
  if(zone.kind==='torrent'||zone.kind==='karstlakes'||zone.kind==='falls'){
    const kind=zone.kind, lakes=kind==='karstlakes',big=kind==='torrent';
    // The submerged parts of the sheet are hidden by the terrain. Sample
    // densely at each lip so a sheer fall stays attached to its river.
    const stream=yield* surfaceSteps(lakes?114:384,lakes?410:122,(u,v,c)=>{
      const x=(u-.5)*(lakes?732:big?1590:1090);
      const edge=big?lip(x,zone.phase):fallsLip(x,zone.phase);
      const z=lakes?-835+1398*v:v<.5?-836+(edge+816)*v*2
        :edge-20+(v-.5)*(big?164:118);
      const h=waterLevel(kind,x,z,zone.phase);
      const drop=h-waterLevel(kind,x,z+4,zone.phase);
      c.setRGB(T.MathUtils.smoothstep(drop,1.05,4.3),h,z);
      return [x,h,z];
    });
    const current=shader(`
      float x=st.x*167.;
      float f=flow.x;
      float a=flow.z*.11-flow.y*.105-clock*3.6;
      x+=.4*sin(2.6*x)+.18*cos(x*7.)+.16*sin(a*.48);
      float lane=.5+.24*sin(x*3.1)+.19*cos(x*6.31)+.09*sin(x*21.);
      float foam=clamp(.11+lane*.89+.12*sin(a+lane*7.)+.1*cos(a*.51+x*13.)+.16*sin(x*16.-a*.26),0.,1.);
      vec3 water=mix(vec3(.012,.24,.28),vec3(.093,.73,.59),.35+.055*sin(a+.91*sin(x*3.+a*.2)));
      gl_FragColor=vec4(mix(water,vec3(.92,1.,1.),foam*f),1.);
    `,false,true);
    // The current emerges between boulders in a basin. Concentric ripples
    // follow the same rising water surface, even on the sloped lake inlet.
    const springX=lakes?lakeAxis(-748,zone.phase):59*Math.sin(-748/107+zone.phase);
    const source=new Batch();
    for(let i=0;i<17;i++){
      const a=i*.21;
      const x=springX+68*Math.cos(a),z=-743-46*Math.sin(a);
      source.add(rock,i%2?0x506458:0x515763,x,waterLevel(kind,x,z,zone.phase)-2,z,15,10+i%5*3,17,a);
    }
    group.add(new T.Mesh(source.build()!,mat));
    yield;
    const pool=surface(48,16,(u,v)=>{
      const x=springX+49*v*Math.cos(u*Math.PI*2),z=-742+46*v*Math.sin(u*Math.PI*2);
      return [x,waterLevel(kind,x,z,zone.phase)+1.25,z];
    });
    group.add(new T.Mesh(pool,shader(`
      float ripple=pow(.5+.5*cos(st.y*31.-clock*3.),6.);
      gl_FragColor=vec4(.62,1.,.98,(1.-st.y)*(.42+.52*ripple));
    `)));
    group.add(new T.Mesh(stream,current));
    yield;
  }
  if(zone.kind==='falls'){
    const bow=surface(112,12,(u,v)=>{
      const a=u*Math.PI,r=291+v*26;
      return [r*Math.cos(a),r*.72*Math.sin(a)-29,165];
    });
    group.add(new T.Mesh(bow,shader(`
      vec3 rgb=.56+.44*cos(4.9*st.y+vec3(1.4,3.3,5.3));
      gl_FragColor=vec4(rgb,.34*sin(st.y*3.14159)*smoothstep(.05,.23,min(st.x,1.-st.x)));
    `)));
  }
  if(zone.kind==='falls'||zone.kind==='torrent'||zone.kind==='geysers'){
    const big=zone.kind==='torrent',falls=big||zone.kind==='falls',data:number[]=[];
    yield;
    for(let i=0;i<(big?4500:falls?2400:3400);i++){
      const x=(hash01(i,21,zone.seed)-.5)*(big?1440:1060);
      const vent=basins[1+i%(basins.length-1)];
      data.push(falls?x:vent.x,hash01(i,24,zone.seed),big?lip(x,zone.phase)+58:falls?fallsLip(x,zone.phase)+36:vent.z,
        hash01(i,25,zone.seed),hash01(i,16,zone.seed),i%(basins.length-1));
    }
    const geo=new T.BufferGeometry();
    const buffer=new T.InterleavedBuffer(new Float32Array(data),6);
    geo.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
    geo.setAttribute('randoms',new T.InterleavedBufferAttribute(buffer,3,3));
    const spray=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{clock},
      vertexShader:`
        attribute vec3 randoms;
        uniform float clock;
        varying float alpha;
        void main(){
          float a=6.283*randoms.x;
          vec3 p=position;
          float size;
          ${falls?`
            float u=fract(position.y+clock*.23);
            p.y=4.+u*(31.+randoms.y*90.);
            p.xz+=vec2(cos(a),sin(a))*(8.+u*66.);
            alpha=(1.-u)*.31;
            size=44.+94.*u;
          `:`
            float u=fract(position.y+clock*.32);
            float pulse=mod(clock+randoms.z*5.+3.,24.);
            float force=smoothstep(0.,2.,pulse)*(1.-smoothstep(5.,8.,pulse));
            p.y=4.+4.*u*(1.-u)*(14.+force*176.)*(.46+.54*randoms.y);
            p.xz+=vec2(cos(a),sin(a))*(3.+u*u*57.)*randoms.y;
            p.x+=u*13.;
            alpha=(1.-u)*(.14+.66*force);
            size=8.+u*19.;
          `}
          vec4 view=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp(size*650./max(1.,-view.z),1.,185.);
          alpha*=smoothstep(5.,68.,-view.z)*(1.-smoothstep(800.,1640.,-view.z));
        }`,
      fragmentShader:`
        varying float alpha;
        void main(){
          float r=length(gl_PointCoord-.5);
          gl_FragColor=vec4(.88,.98,1.,alpha*(1.-smoothstep(.03,.5,r)));
        }`,
    });
    materials.push(spray);
    const mist=new T.Points(geo,spray);
    mist.frustumCulled=false;
    group.add(mist);
  }
  return {update(t:number){clock.value=t;},dispose(){for(const m of materials)m.dispose();}};
}
