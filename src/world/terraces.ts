import { hash01, smoothstep } from './noise';

// Distances measured from the centre of the headland. The benches, houses
// and flight envelope all follow the same curve down to the harbour.
export const quay=510, spacing=38, rise=17, rows=8;
export const centre={x:-440,z:-134};
export function terracePoint(radius:number,a:number){
  return {x:centre.x+radius*Math.sin(a),z:centre.z+radius*Math.cos(a)};
}

export function villageSlope(x:number,z:number,n:number,small:number,bed:number){
  const u=x-centre.x,v=z-centre.z,r=Math.hypot(u,v);
  const town=smoothstep(-.56,-.31,Math.atan2(u,v))*smoothstep(1.75,1.47,Math.atan2(u,v));
  const d=r+(1-town)*42*n;
  const step=Math.max(0,(quay-d)/spacing+.5);
  const terraces=5+rise*(Math.floor(step)+smoothstep(.84,1,step%1));
  const cliff=142+(176+55*n+18*small)*smoothstep(217,127,r+13*n);
  const h=terraces+(cliff-terraces)*smoothstep(234,212,r);
  const hillside=h+(1-town)*(12*n+5*small+Math.min(146,Math.max(0,(540-d)*.46))-Math.min(146,h));
  return bed+(hillside+small*(3-2.6*town)-bed)*smoothstep(581-42*town,522,d);
}

export function houses(seed:number){
  const sites=[];
  for(let row=0;row<rows;row++){
    const r=quay-spacing*row;
    const start=-.31+.038*row+.09*hash01(row,17,seed);
    const end=1.46-.045*row-.09*hash01(row,18,seed);
    let a=start;
    const first=sites.length;
    for(let i=0;a<end;i++){
      const rand=(k:number)=>hash01(i+row*74,k,seed+87);
      const width=21+rand(1)*13;
      const angle=a+width/(2*r);
      const p=terracePoint(r+rand(2)*3-1.5,angle);
      const scale=.88+.23*rand(5);
      sites.push({...p,y:5+row*rise,angle,width,row,scale,variant:Math.floor(rand(3)*8)});
      a+=(width+1.8+rand(4)*1.4+(i%6===5?7:0))/r;
    }
    if(row===5){
      const bell=sites.slice(first).reduce((a,b)=>Math.abs(a.angle-.49)<Math.abs(b.angle-.49)?a:b);
      bell.variant=8;
      bell.scale=1;
    }
  }
  return sites;
}

export function villageFloor(x:number,z:number){
  const u=x-centre.x,v=z-centre.z,a=Math.atan2(u,v),r=Math.hypot(u,v);
  const envelope=smoothstep(-.52,-.32,a)*smoothstep(1.73,1.47,a)*smoothstep(604,533,r)*smoothstep(160,210,r);
  const tower=terracePoint(quay-5*spacing,.49);
  return Math.max((59+(quay-r)*rise/spacing)*envelope,175*smoothstep(95,46,Math.hypot(x-tower.x,z-tower.z)));
}
