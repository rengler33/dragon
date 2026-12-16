import { VIEW_DISTANCE } from './visibility';
import { Eruption } from './eruption';
import * as T from 'three';
import { hash01, smoothstep } from './noise';
import { regionIndex } from './terrain';
import { greatTreeSteps } from './greatTree';
import { Budget, Job } from './steps';
import { hurry, show, withdraw } from './reveal';
import { BUILD_LEAD } from './visibility';
import { sunwingSteps, flySunwing } from './sunwing';
import { wonders, type Wonder } from './wonders';
import type { FlightState } from '../game/flight';

const colors = [0xff5172,0xff942e,0xffdf43,0x52e58a,0x40cdf7,0x5376ed,0xb173ff];
const radius=203;

function rainbow() {
  const group = new T.Group();
  for (let i=0;i<colors.length;i++) {
    const r=radius-9*i;
    const ring=new T.Mesh(new T.RingGeometry(r-9,r,96,1,0,Math.PI),
      new T.MeshBasicMaterial({color:colors[i],transparent:true,opacity:0.78,depthWrite:false,side:T.DoubleSide}));
    ring.renderOrder=2;
    group.add(ring);
  }
  const puff = new T.DodecahedronGeometry(1,1);
  const cloud = new T.MeshLambertMaterial({color:0xfff6ff,emissive:0x657392});
  for (const s of [-1,1]) for(let i=0;i<7;i++) {
    const m=new T.Mesh(puff,cloud);
    m.position.set(s*(113+i*22),12+Math.sin(i*2)*7,5*Math.cos(i));
    m.scale.set(37,23+14*Math.sin(i*1.65)**2,34);
    group.add(m);
  }
  return group;
}

function pollen() {
  const positions = new Float32Array(300*3);
  for (let i=0;i<300;i++) {
    const a = i*2.39996;
    const r = 67+hash01(i,0,341)*128;
    positions.set([r*Math.cos(a),38+hash01(i,0,218)*215,r*Math.sin(a)],3*i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(positions,3));
  const pixels=new Uint8Array(32*32*4);
  for (let i=0;i<1024;i++) {
    const r=Math.hypot(i%32-15.5,Math.floor(i/32)-15.5)/16;
    const glow=smoothstep(1,0,r);
    pixels.set([255,246,173,Math.round(255*glow*glow)],i*4);
  }
  const map=new T.DataTexture(pixels,32,32);
  map.needsUpdate=true;
  const material = new T.PointsMaterial({map,size:6,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  return new T.Points(g,material);
}

// A brief spray of coloured stars keeps pace with the dragon, even on boost.
class StarShower {
  readonly mesh: T.InstancedMesh;
  private pivot=new T.Object3D();
  private remaining=0;
  constructor() {
    const outline = new T.Shape();
    for (let i=0; i<10; i++) {
      const a=i*Math.PI/5, r=i%2 ? 0.46 : 1;
      if (!i) outline.moveTo(0,1);
      else outline.lineTo(Math.sin(a)*r,Math.cos(a)*r);
    }
    outline.closePath();
    this.mesh = new T.InstancedMesh(new T.ShapeGeometry(outline),
      new T.MeshBasicMaterial({side:T.DoubleSide}),84);
    for (let i=0;i<84;i++) this.mesh.setColorAt(i,new T.Color(colors[i%colors.length]));
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
  }

  start() {this.remaining=3.6;}

  update(dt:number,s:FlightState) {
    this.remaining=Math.max(0,this.remaining-dt);
    this.mesh.visible=this.remaining>0;
    if (!this.mesh.visible) return;
    const t=3.6-this.remaining;
    this.mesh.position.set(s.x,s.y,s.z);
    this.mesh.rotation.set(s.pitch,s.yaw,s.roll,'YXZ');
    for (let i=0;i<84;i++) {
      const age=(t*0.86+i/84)%1;
      const a=i*2.4+t*0.64;
      const r=6+age*14;
      this.pivot.position.set(Math.cos(a)*r,Math.sin(a)*r,11-36*age);
      this.pivot.rotation.z=a+age*5;
      this.pivot.scale.setScalar(0.65*Math.sin(age*Math.PI)*smoothstep(0,0.4,t)*smoothstep(0,0.7,this.remaining));
      this.pivot.updateMatrix();
      this.mesh.setMatrixAt(i,this.pivot.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate=true;
  }
}

export function crossedRainbow(w:Wonder,s:FlightState,previousZ:number) {
  return w.kind==='rainbow' && (previousZ<w.z)!==(s.z<w.z) &&
    Math.hypot(s.x-w.x,s.y-w.y)<radius+15 && s.y>w.y-45;
}

type Active = { site:Wonder; node:T.Group; animate:(time:number)=>void };
const NOW=new Budget();

export class Magic {
  readonly group = new T.Group();
  private active = new Map<string,Active>();
  private templates = new Map<number,T.Mesh>();
  private lights = pollen();
  private arch = rainbow();
  private flyers = new Map<number,T.Group>();
  private stars = new StarShower();
  private lastZ?:number;
  private eruption=new Eruption();
  private cell='';
  private wanted=new Map<string,Wonder>();
  /** Great trees still being put together, by variant. */
  private growing=new Map<number,Job<T.Mesh>>();
  /** Sunwings still being put together, by variant. */
  private hatching=new Map<number,Job<T.Group>>();

  constructor() { this.group.add(this.stars.mesh); }

  private create(site:Wonder,urgent:boolean):Active {
    const node = new T.Group();
    node.position.set(site.x,site.y,site.z);
    let animate: (t:number)=>void = ()=>{};
    if (site.kind==='tree') {
      const tree=this.templates.get(site.variant)!;
      const lights=this.lights.clone();
      node.scale.setScalar(site.scale??1);
      node.add(tree.clone(),lights);
      animate=t=>{
        lights.rotation.y=t*0.065;
        lights.position.y=Math.sin(t*0.8)*13;
      };
    } else if (site.kind==='rainbow') {
      node.add(this.arch.clone());
    } else {
      const flyer=this.flyers.get(site.variant)!.clone();
      node.add(flyer);
      animate=t=>flySunwing(flyer,site,t);
    }
    show(this.group,node,urgent);
    return {site,node,animate};
  }

  /**
   * @param budget time this frame may spend building. With one, a great tree
   *   is started early and built a little each frame. Without, it is built whole.
   */
  private stream(x:number,z:number,budget?:Budget) {
    const key=Math.floor(x/128)+','+Math.floor(z/128);
    const visible=VIEW_DISTANCE+500;
    if (this.cell!==key) {
      this.cell=key;
      this.wanted.clear();
      const reach=visible+(budget?BUILD_LEAD:0);
      for(let i=regionIndex(x-reach);i<=regionIndex(x+reach);i++) for(let j=regionIndex(z-reach);j<=regionIndex(z+reach);j++) {
        for (const w of wonders(i,j)) {
          if (Math.hypot(x-w.x,z-w.z)<=reach) this.wanted.set(w.x+','+w.z+w.kind,w);
        }
      }
      for(const [id,a] of this.active) if (!this.wanted.has(id)) {
        withdraw(a.node);
        this.active.delete(id);
      }
    }
    if (this.active.size===this.wanted.size) return;
    for (const [id,w] of this.wanted) {
      if (this.active.has(id)) continue;
      // Inside the old reach it may already be in view, so it has to be finished now.
      const urgent=!budget || Math.hypot(x-w.x,z-w.z)<=visible;
      if (w.kind==='tree' && !this.templates.has(w.variant)) {
        let job=this.growing.get(w.variant);
        if (!job) this.growing.set(w.variant,job=new Job(greatTreeSteps(w.variant)));
        const tree=job.advance(urgent?NOW:budget);
        if (!tree) continue;
        this.growing.delete(w.variant);
        this.templates.set(w.variant,tree);
      }
      if (w.kind==='sunwing' && !this.flyers.has(w.variant)) {
        let job=this.hatching.get(w.variant);
        if (!job) this.hatching.set(w.variant,job=new Job(sunwingSteps(w.variant)));
        const flyer=job.advance(urgent?NOW:budget);
        if (!flyer) continue;
        this.hatching.delete(w.variant);
        this.flyers.set(w.variant,flyer);
      }
      this.active.set(id,this.create(w,urgent));
    }
  }

  update(dt:number,time:number,s:FlightState,budget?:Budget) {
    this.stream(s.x,s.z,budget);
    this.eruption.update(s.x,s.z,time);
    if(this.eruption.group.visible && !this.eruption.group.parent) this.group.add(this.eruption.group);
    if(!this.eruption.group.visible) this.eruption.group.removeFromParent();
    for(const {site,node,animate} of this.active.values()) {
      if(!node.parent && Math.hypot(s.x-site.x,s.z-site.z)<=VIEW_DISTANCE+500) hurry(node);
      animate(time);
      if (crossedRainbow(site,s,this.lastZ??s.z)) this.stars.start();
    }
    this.lastZ=s.z;
    this.stars.update(dt,s);
  }
}
