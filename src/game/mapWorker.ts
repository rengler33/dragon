import { buildMapTile, type MapBatch } from '../world/mapTile';

// Return a batch together so rendering doesn't pace terrain generation.
self.onmessage = (e: MessageEvent<MapBatch>) => {
  const { coords, span, size } = e.data;
  const tiles = coords.map(([tx, tz]) => buildMapTile(tx, tz, span / size, size));
  (self as unknown as Worker).postMessage(tiles, tiles.map(tile => tile.pixels.buffer));
};
