import type { District } from './districts';

export const windows=[
  {x:-20,z:420,w:159,h:196,r:35},
  {x:30,z:-12,w:192,h:242,r:49},
  {x:-4,z:-475,w:136,h:171,r:29},
];
type Position={x:number;y:number;z:number};

// The arch follows the upper half of an ellipse. Project attempted movement
// away from the nearest point on its spine, including the underside.
export function clearWindows(p:Position,zone:District,pad:number){
  for(const a of windows){
    const x=p.x-zone.x-a.x,y=p.y,z=p.z-zone.z-a.z;
    if(Math.abs(z)>a.r*1.6+pad || Math.abs(x)>a.w+100)continue;
    const t=Math.atan2(Math.max(0,y)/a.h,x/a.w);
    const dx=x-a.w*Math.cos(t),dy=y-a.h*Math.sin(t);
    const d=Math.hypot(dx,dy,z);
    const limit=a.r*(1.32+.59*Math.cos(t)**4)+pad;
    if(d>=limit||d===0)continue;
    const push=limit/d-1;
    p.x+=dx*push;
    p.y+=dy*push;
    p.z+=z*push;
  }
}
