import { CatmullRomCurve3, Vector3 } from 'three';

// The capital's south gate, west village, southern village and hill keep.
// Straight platform approaches leave room for the entire seven-car train.
// Surveyed (x, z, rail elevation). Level approaches bracket each stop.
// The long lake crossing stays low before the climb to the southern shore.
const points = [
  [20,145,17],[-82,145,17],[-180,145,17],[-250,145,17],
  [-480,145,12],[-550,145,12],[-640,145,12],[-730,145,12],[-780,145,12],
  [-966,243,9],[-1010,500,9],[-910,723,9],[-625,930,9],[-552,1190,11],
  [-365,1440,17],[-289,1710,11],[-360,1990,13],[-540,2110,20],
  [-612,2110,20],[-702,2110,20],[-792,2110,20],
  [-875,2110,20],[-1150,2020,10],[-1440,2040,14],[-1730,2210,26],
  [-1827,2210,26],[-1917,2210,26],[-2020,2210,26]
];
const line = new CatmullRomCurve3(points.map(([x,z,y])=>new Vector3(x,y,z)));
line.arcLengthDivisions = (points.length-1)*64;
const lengths = line.getLengths();
export const railLength = line.getLength();
export const stations = [1,6,19,26].map(i=>({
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
type Segment = {x:number,y:number,z:number,dx:number,dy:number,dz:number,length2:number};
const cells=new Map<number,Segment[]>();
let a=line.getPoint(0);
for(let i=2;i<=line.arcLengthDivisions;i+=2){
  const b=line.getPoint(i/line.arcLengthDivisions);
  const dx=b.x-a.x,dz=b.z-a.z;
  const segment={x:a.x,y:a.y,z:a.z,dx,dy:b.y-a.y,dz,length2:dx*dx+dz*dz};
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
  return nearestRail(x,z,margin).distance;
}

export function nearestRail(x:number,z:number,margin=0){
  const origin=railOrigin(x,z);
  x-=origin.x; z-=origin.z;
  if(x< -2150-margin||x>150+margin||z<15-margin||z>2340+margin) return {distance:Infinity,height:0};
  const key=Math.floor(x/cell)+128*Math.floor(z/cell);
  let best=Infinity,height=0;
  const radius=Math.ceil(margin/cell);
  for(let i=-radius;i<=radius;i++) for(let j=-radius;j<=radius;j++){
    const nearby=cells.get(key+i+128*j);
    if(!nearby) continue;
    for(const s of nearby){
      const u=x-s.x,v=z-s.z;
      const t=Math.max(0,Math.min(1,(u*s.dx+v*s.dz)/s.length2));
      const d2=(u-t*s.dx)**2+(v-t*s.dz)**2;
      if(d2<best){
        best=d2;
        height=s.y+t*s.dy;
      }
    }
  }
  return {distance:Math.sqrt(best),height};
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
