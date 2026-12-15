import * as T from 'three';
import type { Batch } from './batch';

export const tau=2*Math.PI;
export const rock=new T.DodecahedronGeometry(), leaf=new T.OctahedronGeometry();
const stem=new T.CylinderGeometry(.58,1,1,6);

export type Point=[number,number,number];
export const radial=(a:number,r:number,y:number):Point=>[Math.sin(a)*r,y,Math.cos(a)*r];
export function branch(b:Batch,c:number,a:Point,d:Point,w:number){
  const axis=new T.Vector3(...d).sub(new T.Vector3(...a));
  const g=stem.clone().scale(w,axis.length(),w);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
  b.add(g,c,(a[0]+d[0])/2,(a[1]+d[1])/2,(a[2]+d[2])/2,1,1,1);
}

export function quad(b:Batch,color:T.Color,a:Point,d:Point,e:Point,f:Point){
  for(const p of [a,d,e,a,e,f]){
    b.positions.push(...p);
    b.colors.push(color.r,color.g,color.b);
  }
}
