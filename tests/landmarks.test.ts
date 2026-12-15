import { expect, it } from 'vitest';
import { castleAt, forestAt, heightAt, REGION } from '../src/world/terrain';
import { islandsAt } from '../src/world/islands';
import { sceneryGeometry } from '../src/world/scenery';
import { ChunkManager } from '../src/world/chunks';

it('keeps the castle lawn level and free of trees', () => {
  const castle = castleAt(0, 0)!;
  expect(castle).toEqual({ x: -82, y: 70, z: -248, style: 0 });
  for (const dx of [-33, 0, 33]) {
    for (const dz of [-32, 0, 32]) {
      expect(heightAt(castle.x + dx, castle.z + dz)).toBeCloseTo(castle.y);
      expect(forestAt(castle.x + dx, castle.z + dz)).toBe(0);
    }
  }
});

it('regenerates the same landmarks and geometry after visiting distant regions', () => {
  const home = islandsAt(0, 0);
  expect(home).toHaveLength(4);
  const first = sceneryGeometry(1, -2)!;
  let clusters = 0, castles = 0;
  for (let i = -80; i <= 80; i++) {
    const x = i * REGION, z = 23001 * REGION;
    if (islandsAt(x, z).length) clusters++;
    if (castleAt(x, z)) castles++;
  }
  expect(clusters).toBeGreaterThan(10);
  expect(castles).toBeGreaterThan(10);
  expect(islandsAt(0, 0)).toEqual(home);
  const second = sceneryGeometry(1, -2)!;
  expect(second.getAttribute('position').array).toEqual(first.getAttribute('position').array);
  first.dispose();
  second.dispose();
});

it('evicts distant scenery and loads the nearest chunk first on return', () => {
  const chunks = new ChunkManager();
  chunks.update(-82, -248, 0);
  expect(chunks.loadedCount).toBe(1);
  const original = [...chunks.group.children];
  expect(original.length).toBeGreaterThanOrEqual(2);
  chunks.update(5e6, -5e6, 0);
  expect(original.every(child => child.parent === null)).toBe(true);
  chunks.update(-82, -248, 0);
  expect(chunks.group.children.length).toBe(original.length);
  expect(chunks.group.children[0].position.toArray()).toEqual([-256, 0, -256]);
});

it('drifts balloons independently and restores their poses after streaming',()=>{
  const chunks=new ChunkManager();
  const poses=(t:number)=>{
    chunks.animate(t);
    const group=chunks.group.children.find(child=>child.type==='Group' && child.children.length===2)!;
    return group.children.map(m=>m.position.clone());
  };
  chunks.update(-1146,-1421,0);
  const start=poses(0),later=poses(6);
  for(let i=0;i<2;i++) expect(start[i].distanceTo(later[i])).toBeGreaterThan(5);
  expect(later[0].y-start[0].y).not.toBeCloseTo(later[1].y-start[1].y);
  chunks.update(5e6,-5e6,0);
  chunks.update(-1146,-1421,0);
  expect(poses(6)).toEqual(later);
});
