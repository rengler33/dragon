import { buildMapTile } from '../world/mapTile';

// Builds minimap tiles off the main thread so flying never stutters.
self.onmessage = (e: MessageEvent<{ tx: number; tz: number; step?: number }>) => {
  const tile = buildMapTile(e.data.tx, e.data.tz, e.data.step);
  (self as unknown as Worker).postMessage(tile, [tile.pixels.buffer]);
};
