import type { MapBatch, MapFeature, MapTile } from '../world/mapTile';

type Tile = { image: HTMLCanvasElement; preview: HTMLCanvasElement; features: MapFeature[] };
export type Coordinates = MapBatch['coords'];

/** One ground scale per cache. Detailed tiles can stand in for previews. */
export class MapCache {
  private worker?: Worker;
  private busy = false;
  private tiles = new Map<string, Tile>();

  constructor(private span: number, private changed: () => void) {}

  get(tx: number, tz: number) {
    return this.tiles.get(`${tx},${tz}`);
  }

  /** Queue missing tiles and report whether the whole view is ready. */
  ensure(coords: Coordinates, size: number, limit = 64): boolean {
    const missing: Coordinates = [];
    for (const [tx, tz] of coords) {
      const key = `${tx},${tz}`;
      const tile = this.tiles.get(key);
      if (tile) {
        // Keep visible tiles ahead of older entries when evicting.
        this.tiles.delete(key);
        this.tiles.set(key, tile);
      }
      if (!tile || tile.image.width < size) missing.push([tx, tz]);
    }
    if (!missing.length) return true;
    if (this.busy) return false;
    if (!this.worker) {
      this.worker = new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<MapTile[]>) => {
        for (const { tx, tz, pixels, features } of e.data) {
          const image = document.createElement('canvas');
          const width = Math.sqrt(pixels.length / 4);
          image.width = image.height = width;
          image.getContext('2d')!.putImageData(new ImageData(pixels as ImageDataArray, width, width), 0, 0);
          // Keep the original preview for reopening mid-upgrade or after moving.
          const preview = this.get(tx, tz)?.preview ?? image;
          this.tiles.set(`${tx},${tz}`, { image, preview, features });
          if (this.tiles.size > 256) this.tiles.delete(this.tiles.keys().next().value!);
        }
        this.busy = false;
        this.changed();
      };
    }
    this.busy = true;
    this.worker.postMessage({ coords: missing.slice(0, limit), span: this.span, size } satisfies MapBatch);
    return false;
  }
}
