import type { District } from './districts';
import { hash01, simplex2, smoothstep } from './noise';

export function lagoonBed(x:number,z:number,phase:number){
  const bank=Math.abs(x)-308-44*Math.sin(z/173+phase)-31*Math.sin(z/65+x/106);
  const reef=simplex2(x/46,z/54,674)+.5*simplex2(x/16,z/19,131);
  const ocean=smoothstep(555,960,Math.abs(z));
  const rise=smoothstep(45,238,bank)*(101+58*simplex2(x/204,z/178,241));
  const shelf=-10+6*reef-19*smoothstep(153,48,Math.abs(x+33*Math.cos(z/110)));
  // Low sand spits reach between the houses without raising the forested banks.
  const spit=125*smoothstep(171,29,Math.abs(z-(x<0?499:-165)))+
    72*smoothstep(148,17,Math.abs(z-(x<0?-201:366)));
  const beach=shelf+(5-shelf)*smoothstep(-94,16,bank+spit);
  return (beach+rise)*(1-ocean)-44*ocean;
}

type Point=[number,number,number];
type Root={path:Point[];size:number};
const cache=new WeakMap<District,ReturnType<typeof plan>>();
function plan(zone:District){
  const roots:Root[]=[],homes:{x:number;z:number;yaw:number;scale:number}[]=[];
  const trees:Point[]=[];
  for(const side of [-1,1])for(let i=0;i<5;i++){
    if(side===1 && i===4)continue;
    const z=i*253-520+(side===1?92:0);
    const roll=(k:number)=>hash01(i,k+side*54,zone.seed+127);
    const x=side*(361+roll(1)*54);
    trees.push([x,135,z]);
    for(const s of [-1,1]){
      homes.push({x:side*(184+roll(s+5)*55),z:z+55*s,yaw:-side*(1.03+.42*roll(s+9)),scale:.8+roll(s+8)*.3});
    }
    for(let k=-1;k<=1;k++){
      const crossing=k===0 && ((side===-1 && i===4)||(side===1 && i===1));
      const end=crossing?-side*139:side*(91+roll(k+14)*80);
      const height=crossing?181:84+92*roll(k+21);
      const path:Point[]=[];
      for(let j=0;j<=24;j++){
        const t=j/24;
        path.push([x+(end-x)*Math.sin(t*1.48)+15*Math.sin(t*7+k)*t*(1-t)*3,
          (1-t)*121-25*t+height*Math.sin(Math.PI*t)*.72,
          z+k*119*t+31*Math.sin(t*3.9+k)*t]);
      }
      roots.push({path,size:crossing?16:9+roll(k+17)*9});
      if(!crossing && k!==0){
        const fork:Point[]=[];
        for(let j=0;j<=12;j++){
          const [u,y,v]=path[12+j],f=j/12;
          fork.push([u+side*f*(21+roll(k+18)*28),y-25*Math.sin(f*Math.PI),v-k*44*f]);
        }
        roots.push({path:fork,size:5});
      }
    }
  }
  return {roots,trees,homes};
}
export function lagoonPlan(zone:District){
  let p=cache.get(zone);
  if(!p){p=plan(zone);cache.set(zone,p);}
  return p;
}

// Sample the same curved roots as the mesh. Push perpendicular to the
// nearest segment so low passes stay under the arch and high ones go over.
export function clearRoots(p:{x:number;y:number;z:number},zone:District,margin:number){
  if(p.y>240)return;
  for(const {path,size} of lagoonPlan(zone).roots){
    if(Math.abs(p.z-zone.z-path[0][2])>197)continue;
    let nearest=Infinity,nx=0,ny=0,nz=0;
    for(let i=1;i<path.length;i++){
      const [x,y,z]=path[i-1],v=path[i];
      const a=v[0]-x,b=v[1]-y,c=v[2]-z;
      const u=p.x-zone.x-x,w=p.y-y,f=p.z-zone.z-z;
      const t=Math.max(0,Math.min(1,(u*a+w*b+f*c)/(a*a+b*b+c*c)));
      const dx=u-t*a,dy=w-t*b,dz=f-t*c;
      const d=dx*dx+dy*dy+dz*dz;
      if(d<nearest){nearest=d;nx=dx;ny=dy;nz=dz;}
    }
    const d=Math.sqrt(nearest),radius=size+margin;
    if(d>=radius)continue;
    if(d<.001){p.y+=radius;continue;}
    const push=radius/d-1;
    p.x+=nx*push;p.y+=ny*push;p.z+=nz*push;
  }
}
