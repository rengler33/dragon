import { createFlightState } from '../src/game/flight';
import { Box3, Mesh } from 'three';
import { expect, it } from 'vitest';
import { Dragon } from '../src/game/dragon';
import { roster, styles } from '../src/game/roster';
import { wrap } from '../src/game/chooser';

it('offers 22 distinct choices and wraps in both directions', () => {
  expect(new Set(roster.map(b => b.name)).size).toBe(22);
  expect(new Set(roster.map(b => b.family)).size).toBe(3);
  expect(new Set(roster.map(b => styles[b.name].icon)).size).toBe(roster.length);
  expect(wrap(-1)).toBe(21);
  expect(wrap(22)).toBe(0);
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

it('gives each dragon distinct geometry even without colors or a rider', () => {
  const shapes = new Set<string>();
  for (const breed of roster) {
    const dragon = new Dragon(breed, false);
    const dimensions: number[] = [];
    dragon.group.traverse(part => {
      if (!(part instanceof Mesh)) return;
      const geometry = part.geometry;
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      dimensions.push(geometry.getAttribute('position').count, ...min.toArray(), ...max.toArray());
    });
    expect(dimensions.every(Number.isFinite)).toBe(true);
    shapes.add(dimensions.join(','));
    dragon.dispose();
  }
  expect(shapes.size).toBe(roster.length);
});

it('weaves either side of a steady flight path and settles when hovering', () => {
  for (const breed of roster) {
    const dragon = new Dragon(breed);
    const state = createFlightState(10, 150, 20);
    const saddle = dragon.rider!.parent!;
    const offsets: number[] = [];
    for (let i = 0; i < 150; i++) {
      dragon.update(1 / 30, state);
      offsets.push(saddle.position.x);
      expect(dragon.group.position.toArray()).toEqual([10, 150, 20]);
    }
    expect(Math.min(...offsets)).toBeLessThan(-0.5);
    expect(Math.max(...offsets)).toBeGreaterThan(0.5);
    expect(Math.max(...offsets.map(Math.abs))).toBeLessThan(1);
    state.speed = 0;
    for (let i = 0; i < 30; i++) dragon.update(1 / 30, state);
    expect(Math.abs(saddle.position.x)).toBeLessThan(0.01);
    dragon.dispose();
  }
});
