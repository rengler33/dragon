import { wildZone } from './regions';
import { hash01, smoothstep } from './noise';
import { flightFloor, REGION, regionIndex, WORLD_SEED } from './terrain';

export interface Cave { x: number; y: number; z: number; seed: number; style?: 'snake'|'amber' }
export function caveDepth(c:Cave){ return c.style==='snake'?456:c.style==='amber'?210:144; }
export function caveBend(c:Cave,z:number){
  const t=z/caveDepth(c);
  return c.style==='snake' && Math.abs(t)<1 ? 86*Math.sin(Math.PI*t)*Math.cos(t*Math.PI/2) : 0;
}
export const TUNNEL = { halfLength: 144, width: 224, height: 132, bore: 72 };
export const FIRST_CAVE = { x: 0, y: 238, z: -1380, seed: 17 };

// The cave grid is offset from the other island clusters. Its centre is
// sampled in world space so both portals work across chunk boundaries.
function makeCave(i: number, j: number): Cave | null {
  if (i === 0 && j === 1) return null;
  if (i === 0 && j === 0) return FIRST_CAVE;
  if (hash01(i,j,WORLD_SEED+361) < 0.79) return null;
  const x = i*REGION + Math.round(hash01(i,j,WORLD_SEED+362)*700-350);
  const z = j*REGION + FIRST_CAVE.z;
  const style=hash01(i,j,WORLD_SEED+364)<0.53?'snake':'amber';
  const depth=style==='snake'?456:210;
  if(wildZone(x,z,depth+110)) return null;
  let highest = 0;
  for (let dx = -240; dx <= 240; dx += 60) {
    for (let dz = -depth-80; dz <= depth+80; dz += 60) highest = Math.max(highest,flightFloor(x+dx,z+dz));
  }
  if (highest > 222) return null;
  return {x, style, y: highest + 225, z, seed: Math.floor(hash01(i,j,WORLD_SEED+363)*65536)};
}

let lastI = NaN, lastJ = NaN, cave: Cave | null = null;
export function caveAt(x: number, z: number) {
  const i = regionIndex(x), j = regionIndex(z-FIRST_CAVE.z);
  if (i !== lastI || j !== lastJ) {
    cave = makeCave(i,j);
    lastI = i;
    lastJ = j;
  }
  return cave;
}

type Position = { x: number; y: number; z: number };
export function guideCave(s: Position, dx: number, dy: number, dz: number) {
  const c = caveAt(s.x,s.z);
  if (c && Math.abs(s.z-c.z)<caveDepth(c)+186 && Math.abs(s.x-c.x)<310) {
    const z=s.z-c.z,x=s.x-c.x-caveBend(c,z),y=s.y-c.y;
    const r = Math.hypot(x,y);
    const cap = Math.abs(z) - caveDepth(c);
    const step = Math.hypot(dx,dy,dz);
    // Only catch an approach aimed into the mouth. A sideways pass in
    // open air must be able to cross the tunnel axis without being trapped.
    const approaching = -Math.sign(z)*dz > 0.3*step;
    if (r < 116 && (cap > 16 || r < TUNNEL.bore) && (cap <= 24 || approaching)) {
      // Funnel a near miss toward the opening. Preserve turns and let the
      // rider reverse inside, but keep wings and the chase camera off the walls.
      const blend = smoothstep(170, 12, cap);
      const limit = 39 + Math.max(0,cap-22)*0.52;
      if (r > 41 && z*dz < 0 && cap > 16) {
        // Brake at the lip until a wide approach has been centred.
        dz *= smoothstep(22, 55, cap);
      }
      const next = Math.hypot(x+dx,y+dy);
      if (next > 0) {
        const pull = Math.min(0.83*step, Math.max(0,next-22)*blend*step*0.021);
        const scale = Math.max(0, Math.min(Math.max(limit, r-step*0.75),next-pull)/next);
        dx = (x+dx)*scale-x;
        dy = (y+dy)*scale-y;
        if (cap < 38 && Math.hypot(dx,dy,dz) < step*0.38) {
          dz += (Math.abs(dz)>0.001 ? Math.sign(dz) : z>0 ? 1 : -1)*step*0.46;
        }
      }
      dx+=caveBend(c,z+dz)-caveBend(c,z);
    } else {
      const a = TUNNEL.width+43, b = TUNNEL.height+50;
      const outer = Math.hypot(x/a,y/b);
      if (outer < 1.18 && cap < 100) {
        if (cap > 16 && outer < 1.01 && z*dz < 0) {
          const slide = smoothstep(100,24,cap)*Math.abs(dz);
          dz += Math.sign(z)*slide;
          // Send near misses into the passage or around the outer rim.
          const sign = r < 141 || (y < 0 && Math.abs(x)<24) ? -1 : 1;
          dx += sign*slide*x/r;
          dy += sign*slide*y/r;
        } else if (cap <= 24 && outer > 0) {
          const n = Math.hypot(x/(a*a),y/(b*b));
          const nx = x/(a*a)/n, ny = y/(b*b)/n;
          const push = Math.max(0,-dx*nx-dy*ny)*smoothstep(1.18,1.01,outer);
          dx += nx*push;
          dy += ny*push;
          if (Math.abs(dz) < push*0.25) dz += (dz > 0 ? 1 : -1)*push*0.48;
        }
      }
    }
  }
  s.x += dx;
  s.y += dy;
  s.z += dz;
}

