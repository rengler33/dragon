import { fbm, simplex2, smoothstep } from './noise';
import { WORLD_SEED } from './seed';

const seed=WORLD_SEED+31000;

// Bend a continuous elevation field at several scales. Broad shelves connect
// peninsulas while the shorter wavelengths break up their shorelines.
export function shoreDistance(x:number,z:number){
  const u=x+5100*simplex2(x/23500,z/23500,seed);
  const v=z+5100*simplex2(x/23500,z/23500,seed+1);
  return 1450+15500*fbm(u/46500,v/46500,4,seed+2)
    +4200*fbm(u/9600,v/9600,3,seed+6)+850*fbm(x/1320,z/1320,3,seed+3);
}

// Each landmass has a broad climate preference, blended across the straits.
export function climateBias(x:number,z:number){
  return .42*simplex2(x/47000,z/47000,seed+9);
}

export function oceanHeight(x:number,z:number,h:number,relief:{cut:number;granite:number;dome:number;peaks:number;plateau:number}){
  const home=Math.hypot(x,z);
  if(home<8500)return h;
  const shore=shoreDistance(x,z);
  const inland=smoothstep(0,1450,shore);
  // Lift low interiors a little, retaining the original lake and river basins.
  const influence=smoothstep(8500,14500,home);
  const amount=1-(1-inland)*influence;
  relief.cut*=amount;
  relief.granite*=amount;
  relief.dome*=amount;
  relief.peaks*=amount;
  relief.plateau*=amount;
  const land=h+(15*smoothstep(0,-35,h)+9)*smoothstep(85,0,relief.cut);
  const sea=-125+21*simplex2(x/1700,z/1700,seed+4);
  let result=shore>0?Math.max(0,shore*.043)*(1-inland)+land*inland
    :sea*smoothstep(0,-1200,shore)+.032*shore*smoothstep(-1200,0,shore);
  // Do not pile a beach across the mouth of an existing river.
  if(shore>0)result+=Math.min(0,h-result)*smoothstep(0,100,relief.cut)*smoothstep(24,0,h);
  // Only occasional stretches of continental shelf support island chains.
  // Fade them out before deep water so long crossings stay open.
  if(shore< -120 && shore> -3200){
    const shelf=smoothstep(-3200,-1500,shore);
    const chain=smoothstep(.32,.63,simplex2(x/13000,z/13000,seed+8));
    const reef=fbm(x/1450,z/900,3,seed+5);
    const rise=shelf*chain*smoothstep(.32,.68,reef)*smoothstep(-120,-600,shore);
    if(rise>0){
      const summit=38+185*(reef-.55)+22*simplex2(x/190,z/190,seed+7);
      result+=(summit-result)*rise;
    }
  }
  return h+(result-h)*influence;
}
