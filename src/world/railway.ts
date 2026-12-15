import { CatmullRomCurve3, Vector3 } from 'three';
import { smoothstep } from './noise';

// The capital's south gate, west village, southern village and hill keep.
// Straight platform approaches leave room for the entire seven-car train.
const points = [
  [20,145],[-82,145],[-250,145],[-480,145],[-640,145],[-780,145],
  [-966,243],[-1010,500],[-910,723],[-625,930],[-552,1190],
  [-365,1440],[-289,1710],[-360,1990],[-540,2110],[-702,2110],
  [-875,2110],[-1150,2020],[-1440,2040],[-1730,2210],[-1917,2210],[-2020,2210]
];
export const railHeight = (z:number) => 43 + 51*smoothstep(840,1910,z-16000*Math.round(z/16000));
const line = new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,railHeight(z),z)));
line.arcLengthDivisions = (points.length-1)*64;
const lengths = line.getLengths();
export const railLength = line.getLength();
export const stations = [1,4,15,20].map(i=>({
  x:points[i][0], z:points[i][1], distance:lengths[i*64]
}));

export function railPose(distance:number) {
  const t=distance/railLength;
  const point=line.getPointAt(t), dir=line.getTangentAt(t);
  return {point,yaw:Math.atan2(-dir.z,dir.x),grade:Math.asin(dir.y)};
}

// Index short chords once. Terrain workers only check the nearby stretch of
// track, even when sampling thousands of positions for a single chunk.
const cell=128;
type Segment = {x:number,z:number,dx:number,dz:number,length2:number};
const cells=new Map<number,Segment[]>();
let a=line.getPoint(0);
for(let i=2;i<=line.arcLengthDivisions;i+=2){
  const b=line.getPoint(i/line.arcLengthDivisions);
  const dx=b.x-a.x,dz=b.z-a.z;
  const segment={x:a.x,z:a.z,dx,dz,length2:dx*dx+dz*dz};
  const u=Math.floor(a.x/cell),v=Math.floor(a.z/cell);
  for(let ix=u-1;ix<=u+1;ix++) for(let iz=v-1;iz<=v+1;iz++){
    const key=ix+128*iz;
    if(!cells.has(key)) cells.set(key,[]);
    cells.get(key)!.push(segment);
  }
  a=b;
}
export function railOrigin(x:number,z:number){
  return {x:16000*Math.round(x/16000),z:16000*Math.round(z/16000)};
}
// Only search for track within 115 m plus the requested scenery margin.
export function railDistance(x:number,z:number,margin=0){
  const origin=railOrigin(x,z);
  x-=origin.x; z-=origin.z;
  if(x< -2150-margin||x>150+margin||z<15-margin||z>2340+margin) return Infinity;
  const key=Math.floor(x/cell)+128*Math.floor(z/cell);
  let best=Infinity;
  const radius=Math.ceil(margin/cell);
  for(let i=-radius;i<=radius;i++) for(let j=-radius;j<=radius;j++){
    const nearby=cells.get(key+i+128*j);
    if(!nearby) continue;
    for(const s of nearby){
      const u=x-s.x,v=z-s.z;
      const t=Math.max(0,Math.min(1,(u*s.dx+v*s.dz)/s.length2));
      best=Math.min(best,(u-t*s.dx)**2+(v-t*s.dz)**2);
    }
  }
  return Math.sqrt(best);
}

// A push-pull service. The centre of the train follows a trapezoidal speed
// profile, so all cars stay put through a stop and depart without teleporting.
const speed=33, ramp=5, dwell=7;
const legs=[0,1,2,3,2,1].map((index,i)=>{
  const from=stations[index].distance, to=stations[i<3?index+1:index-1].distance;
  return {from,sign:Math.sign(to-from),duration:Math.abs(to-from)/speed+ramp};
});
export const roundTrip=legs.reduce((sum,l)=>sum+dwell+l.duration,0);
export function trainAt(time:number){
  let t=time%roundTrip;
  for(const {from,sign,duration} of legs){
    t-=dwell;
    if(t<duration){
      const remaining=duration-t;
      const elapsed=t<=0?0:t<ramp?t*t/(2*ramp):remaining<ramp
        ?duration-ramp-remaining*remaining/(2*ramp):t-ramp/2;
      return {distance:from+sign*speed*elapsed,sign};
    }
    t-=duration;
  }
  return {distance:stations[0].distance,sign:1};
}
