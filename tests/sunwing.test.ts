import { expect,it } from 'vitest';
import { Mesh,Vector3 } from 'three';
import { districtAt } from '../src/world/districts';
import { layout } from '../src/world/districtLayout';
import { regionIndex } from '../src/world/terrain';
import { wonders } from '../src/world/wonders';
import { flySunwing,sunwing } from '../src/world/sunwing';

const site=wonders(regionIndex(20000),0).find(w=>w.kind==='sunwing')!;

it('keeps the resident and its wingtips clear of Sky Pillars for a full circuit',()=>{
  const pillars=layout(districtAt(site.x,site.z)!.zone);
  const flyer=sunwing(site.variant).clone();
  const tip=new Vector3();
  let clearance=Infinity;
  for(let frame=0;frame<700;frame++){
    flySunwing(flyer,site,frame/10);
    flyer.updateMatrixWorld(true);
    for(const part of flyer.children){
      const mesh=part as Mesh;
      mesh.getVertexPosition(mesh.geometry.attributes.position.count-1,tip);
      tip.applyMatrix4(mesh.matrixWorld);
      for(const p of pillars){
        if(tip.y+site.y>p.y+p.height)continue;
        clearance=Math.min(clearance,Math.hypot(tip.x-p.x,tip.z-p.z)-p.radius);
      }
    }
  }
  expect(clearance).toBeGreaterThan(0);
});

it.each([0,1,2])('animates both wing pairs independently on variant %i',variant=>{
  const flyer=sunwing(variant);
  const copy=flyer.clone();
  flySunwing(flyer,site,1);
  flySunwing(copy,site,2);
  const [,left,right,rear]=flyer.children;
  expect(left.rotation.z).toBeCloseTo(-right.rotation.z);
  expect(left.rotation.z).not.toBeCloseTo(rear.rotation.z);
  expect((left as Mesh).morphTargetInfluences).not.toEqual((copy.children[1] as Mesh).morphTargetInfluences);
  expect(flyer.position.distanceTo(copy.position)).toBeGreaterThan(10);
});
