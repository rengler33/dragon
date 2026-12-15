import * as T from 'three';
import { FLIGHT } from '../game/flight';

type Position={x:number;y:number;z:number};
type Band={bottom:number;top:number;radius:number};
type Shape={kind:'arch';tubes:T.Vector3[][]}|{kind:'cluster';bands:Band[]};
const shapes=new WeakMap<T.BufferGeometry,Shape>();

// Use narrow horizontal sections so the dragon can skim over the small
// flowers without colliding with a full-height cylinder.
function cluster(g:T.BufferGeometry):Shape{
  const vertices=g.getAttribute('position');
  const bands=new Map<number,Band>();
  for(let i=0;i<vertices.count;i++){
    const y=vertices.getY(i),k=Math.floor(y/16);
    const band=bands.get(k)??{bottom:y,top:y,radius:0};
    band.bottom=Math.min(band.bottom,y);
    band.top=Math.max(band.top,y);
    band.radius=Math.max(band.radius,Math.hypot(vertices.getX(i),vertices.getZ(i)));
    bands.set(k,band);
  }
  // Fill the space below each lip down to the base of this cluster.
  // A continuous outline lets a rider slide up without catching a ledge.
  const bottom=Math.min(...[...bands.values()].map(b=>b.bottom));
  const outline:Band[]=[];
  for(const band of [...bands.values()].sort((a,b)=>b.top-a.top)){
    if(!outline.length || band.radius>outline[outline.length-1].radius)
      outline.push({...band,bottom});
  }
  return {kind:'cluster',bands:outline};
}

// TubeGeometry stores one ring per step. Record the centreline before
// merging the glass, so the arch opening remains navigable at any scale.
export function registerArch(g:T.BufferGeometry,tubes:T.Vector3[][]){
  shapes.set(g,{kind:'arch',tubes});
}

const point=new T.Vector3(),p=new T.Vector3(),normal=new T.Vector3(),offset=new T.Vector3();
const a=new T.Vector3(),edge=new T.Vector3(),toPoint=new T.Vector3();
const inverse=new T.Quaternion();

function nearest(shape:Shape,scale:T.Vector3){
  let gap=Infinity;
  if(shape.kind==='arch'){
    for(const tube of shape.tubes){
      a.copy(tube[0]).multiply(scale);
      for(let i=1;i<tube.length;i++){
        edge.copy(tube[i]).multiply(scale).sub(a);
        toPoint.subVectors(p,a);
        const t=T.MathUtils.clamp(toPoint.dot(edge)/edge.lengthSq(),0,1);
        toPoint.addScaledVector(edge,-t);
        const distance=toPoint.length()-6*Math.max(scale.x,scale.y,scale.z);
        if(distance<gap){
          gap=distance;
          normal.copy(toPoint).normalize();
        }
        a.add(edge);
      }
    }
  }else{
    const r=Math.hypot(p.x,p.z);
    for(const band of shape.bands){
      const side=r-band.radius*scale.x;
      const vertical=p.y-T.MathUtils.clamp(p.y,band.bottom*scale.y-4,band.top*scale.y+4);
      const distance=vertical===0?side:Math.hypot(Math.max(0,side),vertical);
      if(distance>=gap)continue;
      gap=distance;
      const radial=vertical===0?1:Math.max(0,side);
      normal.set(r?p.x/r*radial:radial,vertical,r?p.z/r*radial:0).normalize();
    }
  }
  return gap;
}

// Work in garden coordinates. Scales are applied to the obstacles so
// clearance always uses the same world-space distance for the rider.
function deflectGlass(point:T.Vector3,mesh:T.Mesh,step:number,heading:number,margin:number){
  const geometry=mesh.geometry;
  if(!geometry.boundingSphere)geometry.computeBoundingSphere();
  const bounds=geometry.boundingSphere!;
  p.subVectors(point,mesh.position);
  const scale=Math.max(mesh.scale.x,mesh.scale.y,mesh.scale.z);
  if(p.lengthSq()>((bounds.radius+bounds.center.length())*scale+margin+22)**2)return false;
  inverse.copy(mesh.quaternion).invert();
  p.applyQuaternion(inverse);
  if(p.distanceToSquared(a.copy(bounds.center).multiply(mesh.scale))>(bounds.radius*scale+margin+22)**2)return false;
  let shape=shapes.get(geometry);
  if(!shape){
    shape=cluster(geometry);
    shapes.set(geometry,shape);
  }
  const gap=nearest(shape,mesh.scale);
  if(gap>=margin+22)return false;
  if(!normal.lengthSq())normal.set(1,0,0);
  normal.applyQuaternion(mesh.quaternion);
  // Only steer on approach. Give a direct hit a gentle sideways bias
  // so holding forward doesn't pin the rider against a curved surface.
  const inward=Math.sin(heading)*normal.x+Math.cos(heading)*normal.z;
  const assist=step*Math.max(0,inward)*Math.min(1,(margin+22-gap)/22);
  const push=Math.max(0,margin-gap,assist*.7);
  if(!push)return false;
  offset.copy(normal).multiplyScalar(push);
  if(shape.kind==='cluster' && p.y>0)offset.y+=assist*.38;
  if(inward>.8){
    const side=Math.cos(heading)*normal.x-Math.sin(heading)*normal.z<0?-1:1;
    offset.x+=normal.z*side*assist*.56;
    offset.z-=normal.x*side*assist*.56;
  }
  point.add(offset);
  return true;
}

export function glassContact(rider:Position,group:T.Group,objects:T.Mesh[],step:number,yaw:number,margin:number,floor?:(x:number,z:number)=>number){
  if(!group.visible)return;
  point.set(rider.x,rider.y,rider.z).sub(group.position);
  point.applyQuaternion(inverse.copy(group.quaternion).invert());
  if(Math.abs(point.x)>1100 || Math.abs(point.z)>1100 || point.y>650)return;

  for(let pass=0;pass<4;pass++){
    let contacts=0;
    for(const mesh of objects){
      if(deflectGlass(point,mesh,pass===0?step:0,yaw-group.rotation.y,margin))contacts++;
    }
    if(!contacts)break;
    // Where two clusters pinch together, lift out of the gap.
    if(pass===0 && contacts>1)point.y+=step*.78;
    point.applyQuaternion(group.quaternion).add(group.position);
    if(floor)point.y=Math.max(point.y,floor(point.x,point.z)+FLIGHT.minClearance);
    rider.x=point.x;rider.y=point.y;rider.z=point.z;
    point.sub(group.position).applyQuaternion(inverse.copy(group.quaternion).invert());
  }
}
