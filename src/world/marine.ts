import * as T from 'three';
import { Parts } from '../game/parts';
import { loft,sweep } from '../game/dragonSurfaces';
import { sailFleet, vessel } from './vessels';
import { whalePair } from './skyWhales';
import { marineSite,seaCell,type Encounter,type MarineSite } from './marineSites';

const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const box=new T.BoxGeometry();
function turtle(){
  const p=new Parts();
  p.add(0xadc16b,[0,0,0],[9,2,12]);
  p.add(0x345644,[0,1,0],[9.2,4,12]);
  for(let k=-2;k<=2;k++)for(let j=-1;j<=1;j++){
    const y=5-.35*k*k-j*j;
    p.add((k+j)%2?0x729343:0x587540,[j*4.9,y,k*3.6],[2.7,.65,2.2],[0,0,0],new T.DodecahedronGeometry());
  }
  p.add(0xa9be5e,[0,0,-13],[3,2.6,4.5]);
  for(const side of [-1,1]){
    p.add(0x191d25,[side*2.42,.6,-15],[.66,.7,.65]);
    p.add(0x8ea657,[side*5,-.2,10],[2,1,4],[0,.5*side,0]);
  }
  const body=p.mesh(mat);
  for(const side of [-1,1]){
    const fin=new Parts();
    fin.add(0x8ba753,[side*5,0,1],[7,1.2,2.8],[0,-.32*side,0]);
    const mesh=fin.mesh(mat);
    mesh.position.set(side*7,0,-6);
    body.add(mesh);
  }
  return body;
}
function dolphin(){
  const p=new Parts(),blue=0x397b9c;
  p.pieces.push(loft([[-9,0,.12,.2],[-7,0,.7,.5],[-5,.4,1.8,1.7],[-2,.4,2,2],[3,.2,1.5,1.3],[8,0,.4,.4]],blue,0xd9fcff));
  p.pieces.push(sweep([[0,1,0],[0,3,1],[0,4,2]],1.1,.12,blue,blue,0,1.6));
  for(const s of [-1,1]){
    p.add(0x142335,[s*1.61,.72,-5],[.32,.32,.32]);
    p.add(blue,[s*2,-.72,-1],[2.5,.42,.76],[0,-.68*s,0]);
    p.add(blue,[s*1.4,0,8],[2,.28,1],[0,-.33*s,0]);
  }
  return p.mesh(mat);
}
function wreck(){
  const p=new Parts();
  for(let i=-6;i<=6;i++){
    const w=10-i*i*.17;
    p.add(0x55352a,[i*4,0,0],[3.85,1,2*w],[0,0,0],box);
    for(const s of [-1,1]){
      if(i>2 && s===1)continue;
      p.rod(0x805733,[i*4,0,s*w],[i*4,4+i%3,s*(w+2)],.83);
      p.add(0x744126,[i*4,1.4,s*w],[4.5,2,1],[0,0,0],box);
    }
  }
  p.rod(0x56341e,[6,0,0],[10,4,18],1);
  return p.mesh(mat);
}
function model(kind:Encounter){
  const group=new T.Group();
  if(kind==='whale'){
    const whale=whalePair().children[0];
    whale.scale.setScalar(.63);
    group.add(whale);
  }else if(kind==='pod'){
    const d=dolphin();
    for(let i=0;i<5;i++)group.add(d.clone());
  }else if(kind==='turtle')group.add(turtle());
  else if(kind==='wreck')group.add(wreck());
  else group.add(vessel('brig',0),vessel('trawler',1),vessel('sloop',3));
  return group;
}

function animate(group:T.Group,site:MarineSite,t:number){
  const {kind,phase}=site;
  if(kind==='wreck'){group.rotation.z=.08;group.position.y=-3.6;return;}
  for(const [i,body] of group.children.entries()){
    if(kind==='fleet'){
      sailFleet(body,i,phase,t);
      continue;
    }
    const rate={pod:.15,turtle:.036,whale:.074}[kind];
    const a=phase+rate*t-i*.21;
    const radius=87+(i%2)*26;
    body.position.set(radius*Math.cos(a),0,radius*Math.sin(a));
    body.rotation.set(0,Math.PI-a,0,'YXZ');
    if(kind==='pod'){
      const leap=t*2.4+phase-i*.72;
      body.position.y=5.6*Math.sin(leap)-.8;
      body.rotation.x=.78*Math.cos(leap);
    }else if(kind==='whale'){
      const leap=t*.64+phase;
      body.position.y=-8+22*Math.max(0,Math.sin(leap))**2;
      body.rotation.x=Math.max(0,Math.sin(leap))*Math.cos(leap)*1.6;
      body.children[2].rotation.x=.32*Math.sin(2*leap);
      body.children[3].visible=false;
    }else if(kind==='turtle'){
      body.position.y=-1+.76*Math.sin(t);
      body.children.forEach((fin,k)=>fin.rotation.z=(k?1:-1)*.47*Math.sin(1.6*t));
    }
  }
}

// Stream a bounded neighbourhood and share geometry between encounters.
export class MarineLife {
  readonly group=new T.Group();
  private active=new Map<MarineSite,T.Group>();
  private models=new Map<Encounter,T.Group>();
  private cx=NaN;
  private cz=NaN;
  update(x:number,z:number,time:number){
    const cx=Math.floor(x/seaCell),cz=Math.floor(z/seaCell);
    if(cx!==this.cx || cz!==this.cz){
      this.cx=cx;this.cz=cz;
      const nearby=new Set<MarineSite>();
      for(let i=cx-2;i<=cx+2;i++)for(let j=cz-2;j<=cz+2;j++){
        const site=marineSite(i,j);
        if(!site)continue;
        nearby.add(site);
        if(this.active.has(site))continue;
        let proto=this.models.get(site.kind);
        if(!proto){proto=model(site.kind);this.models.set(site.kind,proto);}
        const copy=proto.clone();
        copy.position.set(site.x,0,site.z);
        this.group.add(copy);
        this.active.set(site,copy);
      }
      for(const [site,obj] of this.active)if(!nearby.has(site)){
        this.group.remove(obj);
        this.active.delete(site);
      }
    }
    for(const [site,obj] of this.active)animate(obj,site,time);
  }
}
