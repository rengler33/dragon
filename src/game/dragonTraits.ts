import * as T from 'three';
import { scaleShape, surface, sweep, type Point } from './dragonSurfaces';
import type { Parts } from './parts';
import { styles, type Breed } from './roster';

const ivory=0xfff6dd, dark=0x301c42;
// Dewdrop's mane and plume run from pale lilac through to sky blue and teal.
const lilac=0xe9dcff, sky=0x5fb8f0, teal=0x38c2c0;
const crystal=new T.OctahedronGeometry();
const tau=2*Math.PI;

// A curved blade with a central vein. Its width lies in a plane perpendicular
// to the shaft so it works for both upright head fans and flat tail feathers.
function blade(p:Parts,from:Point,to:Point,width:number,base:number,tip:number,vertical=false,round=false){
  const start=new T.Vector3(...from),axis=new T.Vector3(...to).sub(start);
  const normal=new T.Vector3(0,vertical?0:1,vertical?1:0);
  const across=axis.clone().cross(normal).normalize();
  const a=new T.Color(base),b=new T.Color(tip);
  const pos=new T.Vector3();
  p.pieces.push(surface(6,12,(u,v,c)=>{
    const f=u*2-1, r=width*Math.sin(Math.PI*v)**(round?.46:.86);
    c.copy(a).lerp(b,v*v*.92);
    if(u===.5)c.lerp(b,.55);
    if(u===0||u===1)c.multiplyScalar(.65);
    return pos.copy(start).addScaledVector(axis,v).addScaledVector(across,f*r)
      .addScaledVector(normal,r*(.47-.65*Math.abs(f))).toArray();
  }));
}

function gem(p:Parts,at:Point,r:number,color:number){
  p.add(color,at,[r,r,r],undefined,scaleShape);
}

function flower(p:Parts,at:Point,size:number,color:number,center:number,count:number){
  for(let i=0;i<count;i++){
    const a=tau*i/count;
    p.add(i%2?color:new T.Color(color).lerp(new T.Color(ivory),.23).getHex(),
      [at[0]+size*.55*Math.sin(a),at[1]+size*.55*Math.cos(a),at[2]],
      [size*.35,size*.59,size*.23],[0,0,-a],scaleShape);
  }
  gem(p,[at[0],at[1],at[2]-.12*size],size*.37,center);
}

export function crown(p:Parts,b:Breed){
  const {skin,belly,fin,name}=b,accent=styles[name].accent;
  for(const s of [-1,1]){
    const root:Point=[s*.48,.46,.14];
    const horn=(points:Point[],radius=.26,color=belly,end=ivory,ridges=0)=>
      p.pieces.push(sweep([root,...points],radius,.012,color,end,ridges));
    const fan=(n:number,span:number,reach:number,w:number,round=false)=>{
      for(let j=0;j<n;j++){
        const a=(j/(n-1)-.44)*span;
        blade(p,[s*.7,.16,.1],[s*(.78+reach*Math.cos(a)),.22+reach*Math.sin(a),1.04+.64*Math.cos(a)],
          w,j%2?skin:fin,j%2?belly:accent,true,round);
      }
    };
    switch(name){
      case 'Clover':
        horn([[s*.87,1.05,.37],[s*.88,1.46,.7],[s*1.33,1.73,1.22]],.23,belly,accent,4);
        flower(p,[s*1.24,1.49,.87],.55,accent,belly,4);
        blade(p,root,[s*1.86,.5,1.38],.43,fin,belly,true);
        break;
      case 'Petal':
        fan(7,2.96,1.45,.48,true);
        flower(p,[s*.94,.69,.21],.62,0xff8dbc,0xffcd3e,6);
        break;
      case 'Ember':
        horn([[s*.8,.87,.84],[s*.95,1.14,1.6],[s*.87,2.05,2.19]],.39,0x3e2036,fin,7);
        for(let i=0;i<3;i++)p.pieces.push(sweep([[s*.64,.4-i*.28,.2],[s*1.28,.29-i*.25,.83],
          [s*1.42,.91-i*.34,1.54],[s*1.66,1.14-i*.36,1.84]],.26,.008,fin,accent));
        break;
      case 'Bluebell':
      case 'Honey': {
        const bee=name==='Honey';
        const top:Point=bee?[s*1.18,1.94,.33]:[s*1.66,1.96,.74];
        p.pieces.push(sweep([root,[s*.7,1.24,.04],top],.14,.07,bee?accent:skin,bee?accent:belly));
        gem(p,top,bee?.26:.17,bee?accent:ivory);
        if(!bee){
          blade(p,root,[s*2.33,1.38,1.49],.65,skin,accent,true,true);
          blade(p,root,[s*1.85,-.55,1.23],.44,fin,belly,true,true);
        }else gem(p,[s*.88,.03,-.18],.19,0xff8354);
        break;
      }
      case 'Willow':
      case 'Coral': {
        const coral=name==='Coral';
        const wood=coral?0xe74254:0x694534;
        const stem:Point=[s*1.28,1.36,.95];
        horn([stem,[s*1.54,1.85,1.37],[s*1.38,2.31,1.92]],.24,wood,coral?fin:belly);
        for(let j=0;j<3;j++){
          const tip:Point=[s*(.66+.76*j),1.86-.24*j,1.36+.36*j];
          p.pieces.push(sweep([stem,[s*(.81+.54*j),1.48,1.22],tip],.145,.055,wood,fin));
          if(coral){
            gem(p,tip,.18,accent);
            p.rod(fin,tip,[tip[0]+s*.17,tip[1]+.42,tip[2]+.21],.119,.089);
          }else p.pieces.push(sweep([tip,[tip[0]+s*.31,tip[1]-.41,2.62],
            [tip[0]+s*.16,-.57,3.32+j*.28]],.145,.014,accent,fin,0,.58));
        }
        if(coral)fan(4,1.25,1.09,.31,true);
        break;
      }
      case 'Storm':
        horn([[s*.95,.66,.42],[s*1.59,.81,1.18],[s*2.1,.99,2.88]],.29,skin,belly,4);
        for(let i=0;i<2;i++)blade(p,root,[s*(2.48-i*.42),.23-i*.5,2.4],.29,fin,accent,true);
        break;
      case 'Peach':
      case 'Pip': {
        const pip=name==='Pip';
        const end:Point=pip?[s*1.22,2.18,.76]:[s*2.15,1.21,1.19];
        blade(p,root,end,.57,skin,pip?fin:belly,true,true);
        blade(p,[s*.58,.54,-.04],[end[0]*.94,end[1]*.88,end[2]-.18],.34,fin,accent,true,true);
        if(!pip)flower(p,[s*.98,.42,.05],.43,0xffc6b3,belly,5);
        break;
      }
      case 'Snowdrop':
        horn([[s*.8,1.46,.27],[s*1.61,1.98,.31],[s*1.92,1.56,.38]],.15,fin,skin);
        for(let i=0;i<5;i++){
          const a=tau*i/5;
          blade(p,[s*1.92,1.61,.38],[s*1.92+.49*Math.cos(a),.77,.38+.49*Math.sin(a)],.27,skin,accent,true,true);
        }
        gem(p,[s*1.92,.86,.38],.21,0xffd24c);
        break;
      case 'Thistle':
      case 'Copper': {
        const ram=name==='Thistle';
        const path:Point[]=[];
        for(let j=0;j<=16;j++){
          const a=j*(ram?5.6:3.8)/16;
          path.push([s*(.59+.98*Math.sin(a*.49)+.043*j),.47+Math.sin(a)*(1.21-.033*j),.15+(.94-.026*j)*(1-Math.cos(a))]);
        }
        p.pieces.push(sweep(path,.4,.035,ram?belly:0xc67b43,ram?fin:accent,11));
        if(ram)fan(6,2.2,1.72,.2);
        else for(let j=0;j<3;j++)p.add(j===1?accent:belly,[s*.91,.32-j*.25,.34+j*.21],[.16,.37,.62],[.21,s*.47,0],crystal);
        break;
      }
      case 'Fern':
        for(let j=0;j<6;j++)blade(p,root,[s*(1.39+.21*j),1.78-.39*j,2.69-.16*j],.26,fin,accent,true);
        break;
      case 'Plum':
        for(let j=0;j<3;j++){
          const tip:Point=[s*(.56+j*.45),2.17-j*.29,.9+j*.34];
          p.rod(skin,root,tip,.095,.058);
          gem(p,tip,.31,fin);
          gem(p,[tip[0],tip[1],tip[2]-.19],.195,accent);
        }
        break;
      case 'Moon':
        horn([[s*1.31,1.01,.29],[s*1.26,1.88,.45],[s*.49,2.44,.53]],.36,belly,accent);
        fan(4,1.68,1.21,.32);
        break;
      case 'Lagoon':
        fan(5,2.56,1.76,.36,true);
        for(let j=0;j<3;j++)gem(p,[s*(1.16+.28*j),.22+.29*j,.61+j*.23],.14,accent);
        break;
      case 'Frost':
        for(let j=0;j<4;j++)p.add(j%2?accent:belly,[s*(.57+j*.37),1.35-.31*j,.63+j*.18],
          [.24,.99-j*.08,.26],[.4,.1,-s*(.15+j*.42)],crystal);
        break;
      case 'Midnight':
        // Flat ear plates sweep back from the skull, the largest on top.
        p.pieces.push(sweep([[s*.42,.5,.2],[s*.7,1.05,.8],[s*.9,1.4,1.5]],.34,.09,skin,fin,0,.6));
        p.pieces.push(sweep([[s*.8,.2,.35],[s*1.3,.42,1.05],[s*1.62,.5,1.95]],.27,.04,skin,fin,0,.4));
        p.pieces.push(sweep([[s*.8,-.2,.4],[s*1.15,-.3,.95],[s*1.3,-.36,1.5]],.2,.03,skin,fin,0,.4));
        p.pieces.push(sweep([[s*.2,.6,.3],[s*.26,.92,.75],[s*.28,1,1.15]],.15,.03,skin,fin,0,.5));
        break;
      case 'Dewdrop':
        blade(p,[s*.62,.38,.15],[s*1.35,.95,1.35],.34,skin,fin,true,true);
        for(let j=0;j<4;j++){
          const lift=1.9-j*.5,out=s*(.35+j*.3);
          p.pieces.push(sweep([[s*(.2+j*.14),.62-j*.14,.1+j*.08],[out,.62+lift*.55,1.2],
            [out*1.25,.5+lift*.75,2.6+j*.2],[out*1.1,.2+lift*.5,4+j*.35]],.3,.02,j%2?lilac:fin,j%2?fin:sky,0,.45));
        }
        break;
      case 'Berry':
        blade(p,root,[s*1.72,.93,1.36],.47,fin,accent,true,true);
        for(let j=0;j<3;j++)gem(p,[s*(.56+.29*j),.78+.28*(j%2),.35+j*.27],.36,j%2?0xff5679:0xaf174f);
        break;
    }
  }
  if(name==='Pip')for(const side of [-1,1])blade(p,[0,.6,.1],[side*.8,1.57,.12],.31,fin,accent,true,true);
  if(name==='Dewdrop'){
    p.pieces.push(sweep([[0,.6,-.45],[0,1.35,-.6],[0,2.25,-.35]],.17,.01,0x9be8ff,ivory,6));
    p.pieces.push(sweep([[0,.7,.1],[0,2.3,1.3],[0,2.2,3],[0,1.5,4.6]],.34,.02,lilac,fin,0,.5));
  }
  if(name==='Moon')gem(p,[0,1.35,.23],.37,ivory);
  if(name==='Sunbeam')for(let i=0;i<19;i++){
    const a=tau*i/19,r=i%2?1.83:2.29;
    blade(p,[.56*Math.sin(a),.45*Math.cos(a),.31],[r*Math.sin(a),.33+r*.82*Math.cos(a),1.14],
      .33,fin,i%2?belly:accent,true);
  }
  if(name==='Frost'||name==='Storm'||name==='Ember'){
    p.pieces.push(sweep([[0,.49,-.67],[0,.98,-.58],[0,name==='Storm'?2.04:1.49,-.32]],.23,.006,fin,accent,5));
  }
}

export function tailTip(p:Parts,b:Breed){
  const {skin,belly,fin,name}=b,accent=styles[name].accent;
  const root:Point=[0,0,.25];
  // Tail ornaments are built on the last moving joint, visible in chase view.
  const fan=(n:number,w:number,length:number,notch:number,round=false)=>{
    for(let i=-n;i<=n;i++){
      const u=i/n;
      const tip:Point=[u*w,.31*u*u,length-Math.abs(u)*notch];
      blade(p,root,tip,(w/n)*.62,i%2?skin:fin,i%2?accent:belly,false,round);
      if(name==='Plum'){
        const x=tip[0]*.76,z=tip[2]*.76;
        p.add(dark,[x,.45,z],[.24,.1,.34],[0,u*.49,0],scaleShape);
        gem(p,[x,.52,z],.15,accent);
      }
    }
  };
  switch(name){
    case 'Clover':
      for(let i=0;i<4;i++){
        const a=tau*i/4+.78;
        blade(p,[0,0,1.22],[1.21*Math.cos(a),.14,1.22+1.21*Math.sin(a)],.55,fin,accent,false,true);
      }
      p.rod(belly,root,[0,0,1.25],.11);
      gem(p,[0,.17,1.22],.25,belly);
      break;
    case 'Petal':fan(3,1.65,3.2,1.42,true);break;
    case 'Ember':
      for(let i=-2;i<=2;i++){
        const x=i*.42;
        p.pieces.push(sweep([root,[x,.1,1],[x+.27,.48,1.58],[x-.13,.84,3.13-Math.abs(x)]],
          .35,.01,fin,i%2?0xff730d:accent,0,.61));
      }
      break;
    case 'Bluebell':fan(2,1.52,1.27,-1.53,true);break;
    case 'Willow':
      for(let i=-2;i<=2;i++)p.pieces.push(sweep([root,[i*.46,.32,1.28],[i*.59,-.08,2.5],[i*.47,-.55,4.35-.32*Math.abs(i)]],
        .21,.013,i%2?skin:fin,accent,0,.5));
      break;
    case 'Storm':{
      const path:Point[]=[root,[.52,.11,1.26],[-.44,.13,1.28],[.33,.06,2.82]];
      for(let i=1;i<path.length;i++)p.rod(accent,path[i-1],path[i],.29,i===3?.01:.29);
      break;
    }
    case 'Peach':fan(1,1.16,1.72,-.16,true);break;
    case 'Snowdrop':fan(4,1.36,3.25,1.87);break;
    case 'Thistle':fan(5,1.39,2.38,.6);break;
    case 'Honey':
      p.add(accent,[0,0,1],[.47,.39,.99],undefined,scaleShape);
      p.add(belly,[0,0,1.05],[.5,.41,.27],undefined,scaleShape);
      p.rod(accent,[0,0,1.66],[0,0,2.42],.21,.01);
      break;
    case 'Coral':
      for(const s of [-1,1]){
        const tip:Point=[s*1.38,.24,2.22];
        p.pieces.push(sweep([root,[s*.44,.2,1.24],tip],.29,.125,fin,accent));
        gem(p,tip,.21,belly);
        p.rod(fin,[s*.44,.2,1.24],[s*.33,.27,2.69],.18,.1);
        gem(p,[s*.33,.27,2.69],.18,accent);
      }
      break;
    case 'Fern':fan(3,1.42,3.16,1.81);break;
    case 'Plum':fan(3,2.23,3.12,.45,true);break;
    case 'Moon':
      p.pieces.push(sweep([[-1.64,.17,2.27],[-1,.21,1.02],[0,0,.56],[1,.21,1.02],[1.64,.17,2.27]],.09,.09,belly,ivory));
      for(const s of [-1,1])p.pieces.push(sweep([root,[s*.94,.15,.92],[s*1.64,.17,2.27]],.43,.009,belly,accent));
      gem(p,[0,.1,1.56],.27,ivory);
      break;
    case 'Copper':
      for(let j=0;j<3;j++)p.add(j===1?accent:belly,[0,0,.64+j*.46],[.85-.18*j,.41,.81],undefined,crystal);
      break;
    case 'Pip':{
      const path:Point[]=[];
      for(let i=0;i<13;i++){
        const a=i*.52,r=1.08-i*.068;
        path.push([r*Math.sin(a),.18*i/12,1.39-r*Math.cos(a)]);
      }
      p.pieces.push(sweep(path,.24,.083,skin,accent));
      break;
    }
    case 'Lagoon':fan(3,2.12,1.66,-1.68,true);break;
    case 'Frost':
      for(let i=-2;i<=2;i++)p.add(i%2?belly:accent,[i*.39,.15,1.24-.14*Math.abs(i)],
        [.25,.19,1.31-.15*Math.abs(i)],[0,i*.35,0],crystal);
      break;
    case 'Berry':
      p.rod(skin,root,[0,.1,1],.17);
      flower(p,[0,.09,1],.86,fin,belly,6);
      gem(p,[0,.2,1.26],.54,skin);
      break;
    case 'Sunbeam':fan(5,2.23,3.37,1.82);break;
    case 'Midnight':
      // A pair of broad flukes, each stiffened by two ribs.
      for(const s of [-1,1]){
        blade(p,root,[s*1.75,.05,2.5],.8,skin,fin,false,true);
        p.pieces.push(sweep([root,[s*.9,.1,1.1],[s*1.75,.08,2.5]],.1,.02,skin,skin));
        p.pieces.push(sweep([root,[s*.4,.1,1.4],[s*.75,.08,2.9]],.08,.02,skin,skin));
      }
      break;
    case 'Dewdrop':
      for(let i=-3;i<=3;i++){
        const u=i/3,eye:Point=[u*1.6,.55,2.9-.5*Math.abs(u)];
        p.pieces.push(sweep([root,[u*.8,.3,1.4],eye,[u*2.1,.2,3.6-.9*Math.abs(u)]],
          .45,.04,i%2?fin:teal,i%2?teal:fin,0,.3));
        gem(p,[eye[0],eye[1]+.05,eye[2]],.16,accent);
      }
      break;
  }
}

/** Small steering fins near the root of the tail. */
export function tailFins(p:Parts,b:Breed,r:number){
  for(const s of [-1,1])blade(p,[s*r*.8,0,.1],[s*(r+1.3),.12,1.5],.5,b.skin,b.fin,false,true);
}

/** A collar of fur where the neck meets the chest. */
export function ruff(p:Parts,b:Breed,neck:number){
  for(let row=0;row<3;row++){
    const radius=.7+row*.13;
    for(let k=0;k<11;k++){
      const a=.75+k*(tau-1.5)/10+row*.2;
      p.add((k+row)%2?sky:b.fin,[radius*Math.sin(a),.6-row*.2+radius*Math.cos(a),-neck*.54+row*.55],
        [.24,.13,.78],[0,0,-a],scaleShape);
    }
  }
}

export function riverFins(p:Parts,b:Breed,s:number){
  const {accent}=styles[b.name];
  const long=b.name==='Willow'||b.name==='Moon';
  const spread=b.name==='Lagoon'||b.name==='Sunbeam';
  const mane=b.name==='Dewdrop';
  const count=spread?8:long||mane?3:5;
  for(let j=0;j<count;j++){
    const u=j/(count-1);
    const end:Point=[s*(spread?3.8:mane?1.9:long?2.53:2.97)*(1-.38*u),.11+.28*Math.sin(u*3),-.88+u*(long?5:3.7)];
    const start:Point=[s*.55,.01,-1.04+u*1.85];
    blade(p,start,end,spread?.5:.42,j%2?b.skin:b.fin,mane?(j%2?sky:lilac):j%2?accent:b.belly,false,mane||b.name==='Petal'||b.name==='Lagoon');
  }
}

// Chord length, sweep and notch depth change the outline of the whole wing.
export function wingFingers(b:Breed):Point[]{
  const [x,z,second,third]=({
    Clover:[6.6,.23,2.33,3.04],Ember:[8.9,-.58,3.28,2.22],
    Bluebell:[7.25,-1.45,1.68,4.68],Storm:[9.32,2.23,3.78,3.11],
    Peach:[6.65,-.62,2.82,3.41],Thistle:[8.24,-.64,3.93,2.35],
    Honey:[7.8,-.81,.89,1.67],Fern:[8.69,1.1,3.49,4.41],
    Plum:[7.12,.04,2.29,4.31],Copper:[8.11,.58,2.69,3.38],
    Pip:[6.59,-.92,2.08,2.25],Frost:[9.13,-.55,3.69,3.97],
    Berry:[6.78,-.54,3.05,3.34],Midnight:[8.6,.4,3.6,3.9],
  } as Partial<Record<Breed['name'],number[]>>)[b.name]??[6.7,.2,2.2,2.85];
  return [[x,0,z],[x*.78,-.12,second],[x*.48,-.08,third],[1.6,.1,2.6],[0,0,2]];
}

// A crest follows the neck as it slopes down towards the saddle.
export function crest(p:Parts,b:Breed,i:number,y:number,z:number,h:number){
  const {skin,belly,fin,name}=b,accent=styles[name].accent;
  const base:Point=[0,y-.23,z];
  switch(name){
    case 'Copper':
    case 'Frost':
      p.add(i%2?belly:accent,[0,y+h*.32,z+.16],[name==='Copper'?.42:.2,h+.23,.39],
        [.53,0,0],crystal);
      break;
    case 'Petal':
    case 'Clover':
    case 'Fern':
    case 'Willow':
      for(const side of [-1,1]){
        const long=name==='Willow'||name==='Fern';
        blade(p,base,[side*(long?.84:.6),y+h*.86,z+(long?1.19:.54)],
          long?.19:.26,fin,i%2?accent:belly,true,!long);
      }
      break;
    case 'Berry':
    case 'Honey':
    case 'Peach':
      if(i%2===0)gem(p,[0,y,z],.28,name==='Honey'?accent:fin);
      break;
    case 'Lagoon':
    case 'Sunbeam':
      blade(p,base,[0,y+1.64*h,z+1.29],.46,fin,i%2?accent:belly,true);
      break;
    case 'Moon':
    case 'Snowdrop':
      gem(p,[0,y,z],.19,accent);
      if(i%2===0)p.pieces.push(sweep([base,[0,y+.4,z+.33],[0,y+h*.75,z+1.26]],.15,.008,fin,ivory));
      break;
    case 'Midnight':
      p.pieces.push(sweep([base,[0,y+.05,z+.12],[0,y+h*.45,z+.4]],.17,.02,skin,fin,0,1.4));
      break;
    case 'Dewdrop':
      for(const side of [-1,0,1])p.pieces.push(sweep([base,[side*.35,y+h*1.3,z+.5],
        [side*.6,y+h*1.6-.2*Math.abs(side),z+1.7]],.2,.012,i%2?fin:lilac,i%2?sky:fin,0,.5));
      break;
    case 'Thistle':
      for(const s of [-1,1])p.pieces.push(sweep([base,[s*.2,y+.29,z+.16],[s*.43,y+h,z+.58]],.13,.008,skin,accent));
      break;
    default:
      p.pieces.push(sweep([base,[0,y+.1,z+.18],[0,y+h,z+.65]],.15,.006,skin,i%2?fin:accent,0,1.65));
  }
}
