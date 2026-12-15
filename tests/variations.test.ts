import { expect, it } from 'vitest';
import { Fog, Group } from 'three';
import { districtAt, districts, nearestDistrict } from '../src/world/districts';
import { layout, crossings } from '../src/world/districtLayout';
import { Sanctuaries } from '../src/world/sanctuaries';
import { GlassGarden } from '../src/world/glassGarden';
import { groundAt, heightAt } from '../src/world/terrain';
import { Eruption } from '../src/world/eruption';
import { lavaAt } from '../src/world/volcanic';

function placements(group:Group) {
  return group.children.map(m=>[...m.position.toArray(),m.rotation.y,...m.scale.toArray()]);
}

it.each(districts)('regenerates the same $kind after travelling through other cells',base=>{
  const sites=new Sanctuaries();
  function visit(offset:number){
    const x=base.x+16000*offset,z=base.z-16000*offset;
    const zone=districtAt(x,z)!.zone;
    expect(zone).toEqual(nearestDistrict(base,x,z));
    expect([zone.x,zone.z]).toEqual([x,z]);
    sites.update(x,z,23);
    expect(sites.group.children).toHaveLength(1);
    return {
      terrain:[heightAt(x+200,z+65),heightAt(x-459,z+587),heightAt(x+31,z-822)],
      scenery:placements(sites.group.children[0] as Group),
      objects:layout(zone)
    };
  }
  const first=visit(-2),other=visit(3);
  expect(first.terrain).not.toEqual(other.terrain);
  expect(first.scenery).not.toEqual(other.scenery);
  for(let i=10;i<55;i++) districtAt(base.x+16000*i,base.z);
  expect(visit(-2)).toEqual(first);
});

it('anchors distant bridges and marsh plants to their own sites',()=>{
  const counts=new Set<number>();
  for(let i=-12;i<=12;i++){
    const zone=districtAt(4000+16000*i,-4000)!.zone;
    const bridges=crossings(zone);
    counts.add(bridges.length);
    for(const span of bridges) for(const side of [-1,1]){
      expect(layout(zone).some(p=>p.kind==='tower' && p.z===span.z && p.x===side*span.half)).toBe(true);
    }
    const marsh=districtAt(-4000+16000*i,-4000)!.zone;
    for(const p of layout(marsh)){
      const h=groundAt(marsh.x+p.x,marsh.z+p.z);
      expect(h).toBe(p.y);
      expect(h===0).toBe(p.kind==='lily');
    }
  }
  expect(counts.size).toBe(3);
});

it('rearranges glass sculptures and restores them when returning',()=>{
  const garden=new GlassGarden(new Fog(0,200,1664));
  const visit=(x:number)=>{
    garden.update(x,5200,45);
    return placements(garden.group);
  };
  const first=visit(16000);
  expect(visit(-16000)).not.toEqual(first);
  expect(visit(16000)).toEqual(first);
});

it('aligns each eruption with its own lava crater',()=>{
  const eruption=new Eruption();
  const heights=new Set<number>();
  for(let i=-4;i<=4;i++){
    const x=-5300+16000*i;
    eruption.update(x,0,23);
    const h=heightAt(x,0);
    expect(eruption.group.position.y).toBeCloseTo(h);
    expect(lavaAt(x,0)).toBe(1);
    expect(heightAt(x,180*eruption.group.scale.x)).toBeGreaterThan(h);
    heights.add(h);
  }
  expect(heights.size).toBe(9);
});
