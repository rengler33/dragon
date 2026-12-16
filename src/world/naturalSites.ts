import { hash01,simplex2,smoothstep } from './noise';

// The pool rims, mineral colours and steam vents use the same shoreline.
export const basins=[
  {x:0,z:135,rx:235,rz:172},
  {x:-328,z:365,rx:72,rz:52},
  {x:335,z:210,rx:89,rz:60},
  {x:64,z:-204,rx:104,rz:83},
  {x:-320,z:-197,rx:67,rz:99},
  {x:372,z:-360,rx:62,rz:77},
];

export function mineralRadius(x:number,z:number,phase:number){
  let d=Infinity;
  for(const b of basins){
    const u=(x-b.x)/b.rx,v=(z-b.z)/b.rz;
    d=Math.min(d,u*u+v*v);
  }
  const r=Math.sqrt(d);
  return r+.11*simplex2(x/91,z/91,1345)+.04*Math.sin(17*Math.atan2(x,z-135)+phase)*Math.min(1,r);
}

export function fallsLip(x:number,phase:number){
  return 44*Math.cos(x/173+phase)+14*Math.sin(x/55)+5*Math.sin(x/21);
}

export function riceLevel(x:number,z:number,phase:number){
  const valley=Math.abs(x-62*Math.sin(z/157+phase)-19*Math.sin(z/64));
  const folds=52*Math.sin(z/76+x/92)+18*Math.sin(z/38-x/65)+7*Math.sin(x/19+z/23);
  return Math.max(0,(valley+folds-60+Math.max(0,-z-118)*.76)/52);
}

export function riceCrop(x:number,z:number,q:number,seed:number){
  const field=Math.floor(q)+Math.floor((z+33*Math.sin(x/56))/136)*13;
  return hash01(field,8,seed);
}

export function reefBed(x:number,z:number,phase:number){
  const u=x+31*Math.sin(z/72+phase),v=z+27*Math.sin(x/60);
  const d=Math.hypot(u,v);
  const noise=simplex2(x/41,z/41,801)*.095+simplex2(x/128,z/128,755)*.21;
  // A heart-shaped patch reef inside a chain of irregular coral rings.
  const heart=Math.hypot(x/198,(z-80)/186+.66*Math.sqrt(Math.abs(x/198)))-1;
  let rim=Math.abs(heart+noise*.19);
  // Fold the surrounding cays into seven sectors, with a deep channel
  // separating all of them from the central heart.
  const sector=2*Math.PI/7;
  const a=Math.atan2(u,v)+phase;
  const angle=a-sector*Math.round(a/sector);
  const r=Math.hypot((d*Math.cos(angle)-602)/162,d*Math.sin(angle)/206);
  rim=Math.min(rim,Math.abs(r-1+noise));
  const reef=smoothstep(.39,.12,rim);
  const shelf=smoothstep(.78,.16,rim);
  return -101+52*shelf+44*reef+noise*10+7*smoothstep(555,694,d)*reef;
}
