import { afterEach, expect, it, vi } from 'vitest';
import { MapCache, type Coordinates } from '../src/game/mapCache';
import type { MapBatch } from '../src/world/mapTile';

afterEach(() => { vi.unstubAllGlobals(); });

it('keeps a complete preview through partial upgrades and reuses finished detail', () => {
  const requests: MapBatch[] = [];
  let finish: () => void;
  vi.stubGlobal('Worker', class {
    onmessage!: (e: unknown) => void;
    postMessage(batch: MapBatch) {
      requests.push(batch);
      finish = () => this.onmessage({ data: batch.coords.map(([tx, tz]) => ({
        tx, tz, pixels: new Uint8ClampedArray(batch.size ** 2 * 4), features: [],
      })) });
    }
  });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ putImageData() {} }) }) });
  vi.stubGlobal('ImageData', class {});
  const cache = new MapCache(2048, () => {});
  const view: Coordinates = [[-1, 0], [0, 0]];
  expect(cache.ensure(view, 16)).toBe(false);
  expect(cache.ensure(view, 16)).toBe(false);
  expect(requests).toHaveLength(1);
  finish!();
  expect(cache.ensure(view, 16)).toBe(true);
  expect(cache.ensure(view, 64, 1)).toBe(false);
  finish!();
  expect(cache.get(-1, 0)?.image.width).toBe(64);
  expect(cache.get(-1, 0)?.preview.width).toBe(16);
  expect(cache.ensure(view, 16)).toBe(true);
  expect(cache.ensure(view, 64)).toBe(false);
  expect(requests[2].coords).toEqual([[0, 0]]);
  finish!();
  expect(cache.ensure(view, 64)).toBe(true);
  expect(requests).toHaveLength(3);
});
