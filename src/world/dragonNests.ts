import * as T from 'three';
import { Parts } from '../game/parts';
import { surface } from '../game/dragonSurfaces';
import { hash01 } from './noise';
import { NEST_CELL, nestSite, type NestSite } from './nestSites';
import { VIEW_DISTANCE } from './visibility';
import { Budget, Job } from './steps';
import { hurry, show, withdraw } from './reveal';

const palette=[0x23d8c9,0xff6988,0xa07aff,0xffa02d,0x58adff,0x92da48];
const bark=[0x693726,0x94532e,0xc57d3c,0xe7aa57];
const stone=new T.DodecahedronGeometry(), twig=new T.IcosahedronGeometry(1);
const nestMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64});
const starlight=new T.MeshBasicMaterial({color:0xffee84});
const star=new T.OctahedronGeometry();
const tau=2*Math.PI;

const NOW=new Budget();

// Pauses between pieces, so a nest never has to be built inside one frame.
function* buildNest(site:NestSite){
  const p=new Parts();
  const roll=(i:number,k:number)=>hash01(i,k,site.seed);
  // A stone shelf beneath a bowl of interlocking branches and golden straw.
  p.add(0x716674,[0,-15,0],[37,19,35],undefined,stone);
  p.add(0x643222,[0,4,0],[32,7,32],undefined,twig);
  p.add(0xf2b651,[0,8,0],[27,4,27],undefined,twig);
  for(let i=0;i<90;i++){
    if(!(i&15))yield;
    const angle=i*2.4,r=14+12*roll(i,17);
    p.add(i%2?0xffdc88:0xd88531,[r*Math.sin(angle),11-r*.056,r*Math.cos(angle)],
      [5.3,.5,.82],[0,angle+roll(i,16),.13],twig);
  }
  for(let j=0;j<5;j++)for(let i=0;i<19;i++){
    if(!(i&7))yield;
    const a=(i+j*.45)*tau/19;
    const r=26+j*1.3+roll(i,j)*2;
    const end=(v:number,h:number):[number,number,number]=>[r*Math.sin(v),4+j*1.8+h,r*Math.cos(v)];
    p.rod(bark[(i+j)%4],end(a,-1),end(a+.54+roll(i,j+12)*.24,2),2.3,1.15);
    if(j===4){
      p.rod(0xffce62,end(a,0),end(a+.37,3.2),.75,.1);
      p.add(0x62a752,end(a+.18,2),[4.5,1,2],[-.4,a,.48],twig);
    }
  }
  for(let i=0;i<3;i++){
    yield;
    const a=site.seed%31+i*tau/3;
    const x=11*Math.sin(a),z=11*Math.cos(a);
    const color=palette[(site.seed+2*i)%palette.length];
    const size=1-.085*i;
    const egg=surface(48,36,(u,v,c)=>{
      const y=2*v-1,r=9.6*Math.sqrt(1-y*y)*(1-.19*y);
      const band=Math.abs(v-.53-.065*Math.cos(u*8*tau));
      c.setHex(band<.028?0xffdd72:color).multiplyScalar(.7+.45*v);
      return [r*Math.sin(tau*u),13*y,r*Math.cos(tau*u)];
    });
    egg.scale(size,size,size).translate(x,18,z);
    p.pieces.push(egg);
    yield;
    for(let j=0;j<24;j++){
      const v=.21+roll(j,i)*.73,t=j*2.4;
      const r=9.6*size*Math.sqrt(1-v*v)*(1-.19*v);
      const s=.48+roll(j,i+3)*.88;
      p.add(j%3?0xfff3ca:0xffca37,[x+r*Math.sin(t),18+13*v*size,z+r*Math.cos(t)],
        [s,s,.38],[-Math.asin(v),t,0],twig);
    }
  }
  yield;
  const mesh=yield* p.meshSteps(nestMaterial);
  mesh.position.set(site.x,site.y,site.z);
  const sparks=new T.InstancedMesh(star,starlight,42);
  sparks.boundingSphere=new T.Sphere(new T.Vector3(0,55,0),94);
  mesh.add(sparks);
  const matrix=new T.Matrix4();
  const key='dragon.nest.'+site.x+','+site.z;
  let found=false,first=-Infinity;
  try{found=localStorage.getItem(key)==='1';}catch{/* Storage can be disabled. */}
  return {mesh,site,dispose(){mesh.geometry.dispose();sparks.dispose();},
    update(x:number,y:number,z:number,t:number){
      const distance=Math.hypot(site.x-x,site.z-z);
      if(!found && Math.hypot(distance,site.y+20-y)<135){
        first=t;
        found=true;
        try{localStorage.setItem(key,'1');}catch{/* Keep playing without storage. */}
      }
      const burst=(t-first)/2;
      sparks.count=burst<1?42:16;
      for(let i=0;i<sparks.count;i++){
        const special=i>=16;
        const f=special?burst:(i*.618+t*.33)%1;
        const a=i*2.4+(special?0:t*.61);
        const r=special?16+64*f:18+10*Math.cos(i);
        const h=special?25+72*Math.sin(f*Math.PI*.87):14+55*f;
        const s=Math.sin(f*Math.PI)**2*(special?3:1.65);
        matrix.makeScale(s,2.5*s,s).setPosition(r*Math.cos(a),h,r*Math.sin(a));
        sparks.setMatrixAt(i,matrix);
      }
      sparks.instanceMatrix.needsUpdate=true;
      return found || distance<510;
    }};
}

// Only survey new cells when crossing a grid boundary. The map borrows
// the visible sites directly, so undiscovered eggs don't leak into map tiles.
type Nest=ReturnType<typeof buildNest> extends Generator<void,infer N,void> ? N : never;

export class DragonNests {
  readonly group=new T.Group();
  readonly hints:NestSite[]=[];
  private active=new Map<NestSite,Nest>();
  /** Nests still being put together, out of sight. */
  private jobs=new Map<NestSite,Job<Nest>>();
  private cx=NaN;
  private cz=NaN;
  /** Cells whose nest has yet to be looked for, and the nests found so far. */
  private search:[number,number][]=[];
  private nearby=new Set<NestSite>();

  /**
   * @param budget time this frame may spend building. With one, a nest is
   *   built a little each frame. Without, it is built whole.
   */
  update(x:number,y:number,z:number,t:number,budget?:Budget){
    const cx=Math.round(x/NEST_CELL),cz=Math.round(z/NEST_CELL);
    // At the start and after a sky jump a nest may be in view, so nothing can wait.
    let arrived=false;
    if(this.cx!==cx || this.cz!==cz){
      arrived=!(Math.abs(cx-this.cx)<=1 && Math.abs(cz-this.cz)<=1);
      this.cx=cx;this.cz=cz;
      this.search=[];
      this.nearby=new Set();
      for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++)this.search.push([i,j]);
    }
    // Finding a summit takes a survey of the ground. A newly entered cell is
    // still far off, so the surveys can be taken one or two a frame.
    while(this.search.length && (!budget || arrived || budget.allows())){
      const [i,j]=this.search.shift()!;
      const site=budget && !arrived?budget.spend(()=>nestSite(i,j)):nestSite(i,j);
      if(site){
        this.nearby.add(site);
        if(!this.active.has(site) && !this.jobs.has(site))this.jobs.set(site,new Job(buildNest(site)));
      }
      if(this.search.length)continue;
      for(const site of this.jobs.keys())if(!this.nearby.has(site))this.jobs.delete(site);
      for(const [site,nest] of this.active)if(!this.nearby.has(site)){
        withdraw(nest.mesh);
        nest.dispose();
        this.active.delete(site);
      }
    }
    for(const [site,job] of this.jobs){
      // Close enough to be in view, it has to be finished now.
      const urgent=!budget || Math.hypot(site.x-x,site.z-z)<VIEW_DISTANCE+60;
      const nest=job.advance(urgent?NOW:budget);
      if(!nest)continue;
      this.jobs.delete(site);
      this.active.set(site,nest);
      show(this.group,nest.mesh,urgent);
    }
    this.hints.length=0;
    for(const [site,nest] of this.active){
      nest.mesh.visible=Math.hypot(site.x-x,site.z-z)<VIEW_DISTANCE+60;
      if(nest.mesh.visible)hurry(nest.mesh);
      if(nest.mesh.visible && nest.update(x,y,z,t))this.hints.push(site);
    }
  }
}
