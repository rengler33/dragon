import { examples } from './generatedSites';
import { expect, it } from 'vitest';
import { Fog, Group } from 'three';
import { districtAt, districts } from '../src/world/districts';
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
  const samples=examples(base.kind,2);
  function visit(offset:number){
    const {x,z}=samples[offset];
    const zone=districtAt(x,z)!.zone;
    expect(zone).toEqual(samples[offset]);
    expect([zone.x,zone.z]).toEqual([x,z]);
    sites.update(x,z,23);
    expect(sites.group.children).toHaveLength(1);
    return {
      terrain:[heightAt(x+200,z+65),heightAt(x-459,z+587),heightAt(x+31,z-822)],
      scenery:placements(sites.group.children[0] as Group),
      objects:layout(zone)
    };
  }
  const first=visit(0),other=visit(1);
  expect(first.terrain).not.toEqual(other.terrain);
  expect(first.scenery).not.toEqual(other.scenery);
  for(let i=10;i<155;i++) districtAt(base.x+16000*i,base.z);
  expect(visit(0)).toEqual(first);
});

it('anchors distant bridges and marsh plants to their own sites',()=>{
  const counts=new Set<number>();
  for(const zone of examples('spire',25)){
    const bridges=crossings(zone);
    counts.add(bridges.length);
    for(const span of bridges) for(const side of [-1,1]){
      expect(layout(zone).some(p=>p.kind==='tower' && p.z===span.z && p.x===side*span.half)).toBe(true);
    }
  }
  for(const marsh of examples('marsh',25)){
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
  const visit=({x,z}:{x:number;z:number})=>{
    garden.update(x,z,45);
    return placements(garden.group);
  };
  const [a,b]=examples('glass',2);
  const first=visit(a);
  expect(visit(b)).not.toEqual(first);
  expect(visit(a)).toEqual(first);
});

it('aligns each eruption with its own lava crater',()=>{
  const eruption=new Eruption();
  const heights=new Set<number>();
  for(const {x,z} of examples('volcano',9)){
    eruption.update(x,z,23);
    const h=heightAt(x,z);
    expect(eruption.group.position.y).toBeCloseTo(h);
    expect(lavaAt(x,z)).toBe(1);
    expect(heightAt(x,z+180*eruption.group.scale.x)).toBeGreaterThan(h);
    heights.add(h);
  }
  expect(heights.size).toBe(9);
});
