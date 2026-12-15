import { Box3 } from 'three';
import { expect, it } from 'vitest';
import { Dragon } from '../src/game/dragon';
import { roster } from '../src/game/roster';
import { wrap } from '../src/game/chooser';

it('offers 20 distinct choices and wraps in both directions', () => {
  expect(new Set(roster.map(b => b.name)).size).toBe(20);
  expect(new Set(roster.map(b => b.family)).size).toBe(3);
  expect(wrap(-1)).toBe(19);
  expect(wrap(20)).toBe(0);
});

it('builds and animates every dragon with and without its rider', () => {
  for (const b of roster) {
    for (const mounted of [true, false]) {
      const dragon = new Dragon(b, mounted);
      const start = new Box3().setFromObject(dragon.group);
      for (let i = 0; i < 90; i++) dragon.animate(1 / 60, 0.5, 0.3, 1);
      const end = new Box3().setFromObject(dragon.group);
      expect(end.equals(start)).toBe(false);
      expect(end.min.z).toBeLessThan(-4);
      expect(end.max.z).toBeGreaterThan(4);
      expect(end.max.y).toBeLessThan(12);
      dragon.dispose();
    }
  }
});
