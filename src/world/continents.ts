import { fbm, simplex2, smoothstep } from './noise';
import { WORLD_SEED } from './seed';

const seed=WORLD_SEED+31000;

// Warp a 32 km grid before measuring distance. Folding each axis to its
// nearest centre keeps the field continuous even at negative coordinates.
export function shoreDistance(x:number,z:number){
  const u=x+2900*simplex2(x/18400,z/18400,seed);
  const v=z+2600*simplex2(x/17200,z/17200,seed+1);
  const r=Math.hypot(u-32000*Math.round(u/32000),v-32000*Math.round(v/32000));
  return 12700-r+3400*fbm(x/12100,z/12100,3,seed+2)+820*fbm(x/1320,z/1320,3,seed+3);
}

// Each landmass has a broad climate preference, blended across the straits.
export function climateBias(x:number,z:number){
  return .42*simplex2(x/47000,z/47000,seed+9);
}

export function oceanHeight(x:number,z:number,h:number,relief:{cut:number;granite:number;dome:number;peaks:number;plateau:number}){
  const home=Math.max(Math.abs(x),Math.abs(z));
  if(home<8500)return h;
  const shore=shoreDistance(x,z);
  const inland=smoothstep(0,1450,shore);
  // Lift low interiors a little, retaining the original lake and river basins.
  const influence=smoothstep(8500,10800,home);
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
  if(shore< -120){
    // Submerged ridges break the crossing into small chains of islets.
    const reef=fbm(x/1450,z/900,3,seed+5);
    const rise=smoothstep(.32,.68,reef)*smoothstep(-120,-600,shore);
    if(rise>0){
      const summit=38+185*(reef-.55)+22*simplex2(x/190,z/190,seed+7);
      result+=(summit-result)*rise;
    }
  }
  // Preserve a low island beneath each outlying railway, including its piers.
  const rx=x-16000*Math.round(x/16000)+990,rz=z-16000*Math.round(z/16000)-1140;
  const railIsland=1-Math.hypot((rx+rz*.76)/1060,rz/1790);
  if(railIsland>-.35)result+=Math.max(0,15-result)*smoothstep(-.35,.12,railIsland);
  return h+(result-h)*influence;
}
