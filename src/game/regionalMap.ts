import { MAP_PIXELS, type MapTile } from '../world/mapTile';
import { EMOJI, type Minimap } from './minimap';

const WIDTH = 20_000;
const STEP = 32;
const TILE = MAP_PIXELS * STEP;
const SIZE = 1000;
const SCALE = SIZE / WIDTH;
type Point = { x: number; z: number };

export class RegionalMap {
  private dialog = document.createElement('dialog');
  private canvas = document.createElement('canvas');
  private cache = new Map<string, { image: HTMLCanvasElement; features: MapTile['features'] }>();
  private worker?: Worker;
  private busy = false;
  private frame = 0;

  get open() { return this.dialog.open; }

  constructor(mini: Minimap, private player: Point & { yaw: number },
    private nests: () => readonly Point[], enabled: () => boolean) {
    const d = this.dialog, c = this.canvas;
    d.id = 'atlas';
    d.setAttribute('aria-label', 'Regional map');
    d.innerHTML = `<span>↑ N &nbsp;·&nbsp; 20 km across</span>
      <button aria-label="Close map">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5L19 19M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
        </svg>
      </button>`;
    c.width = c.height = SIZE;
    d.prepend(c);
    document.body.append(d);
    const toggle = () => {
      if (d.open) d.close();
      else if (enabled()) {
        d.showModal();
        this.schedule();
      }
    };
    d.querySelector('button')!.onclick = () => d.close();
    d.onclick = e => { if (e.target === d) d.close(); };
    mini.canvas.onclick = toggle;
    mini.canvas.onkeydown = e => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        toggle();
      }
    };
    window.addEventListener('keydown', e => {
      if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (!e.repeat) toggle();
        e.stopPropagation();
      } else if (d.open) e.stopPropagation();
    }, true);
  }

  private schedule() {
    if (!this.frame && this.open) this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.open) this.draw();
    });
  }

  private request(tx: number, tz: number) {
    if (!this.worker) {
      this.worker = new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<MapTile>) => {
        const { tx, tz, pixels, features } = e.data;
        const image = document.createElement('canvas');
        image.width = image.height = MAP_PIXELS;
        image.getContext('2d')!.putImageData(new ImageData(pixels as ImageDataArray, MAP_PIXELS), 0, 0);
        this.cache.set(`${tx},${tz}`, { image, features });
        if (this.cache.size > 256) this.cache.delete(this.cache.keys().next().value!);
        this.busy = false;
        this.schedule();
      };
    }
    this.busy = true;
    this.worker.postMessage({ tx, tz, step: STEP });
  }

  private draw() {
    const g = this.canvas.getContext('2d')!;
    const left = this.player.x - WIDTH / 2, top = this.player.z - WIDTH / 2;
    const sx = (x: number) => Math.round((x - left) * SCALE);
    const sy = (z: number) => Math.round((z - top) * SCALE);
    g.clearRect(0, 0, SIZE, SIZE);
    let next: { tx: number; tz: number; distance: number } | undefined;
    const features: MapTile['features'] = [];
    for (let tx = Math.floor(left / TILE); tx * TILE < left + WIDTH; tx++) {
      for (let tz = Math.floor(top / TILE); tz * TILE < top + WIDTH; tz++) {
        const key = `${tx},${tz}`, tile = this.cache.get(key);
        const x = tx * TILE, z = tz * TILE;
        if (!tile) {
          const distance = Math.hypot(x + TILE / 2 - this.player.x, z + TILE / 2 - this.player.z);
          if (!next || distance < next.distance) next = { tx, tz, distance };
          continue;
        }
        this.cache.delete(key);
        this.cache.set(key, tile);
        g.drawImage(tile.image, sx(x), sy(z), sx(x + TILE) - sx(x), sy(z + TILE) - sy(z));
        features.push(...tile.features);
      }
    }
    if (next && !this.busy) this.request(next.tx, next.tz);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '23px system-ui';
    for (const f of features) g.fillText(EMOJI[f.icon], sx(f.x), sy(f.z));
    g.font = '34px system-ui';
    for (const n of this.nests()) g.fillText('🥚', sx(n.x), sy(n.z));
    g.save();
    g.translate(sx(this.player.x), sy(this.player.z));
    g.rotate(-this.player.yaw);
    g.beginPath();
    g.moveTo(0, -21);
    g.lineTo(15, 15);
    g.lineTo(0, 7);
    g.lineTo(-15, 15);
    g.closePath();
    g.lineWidth = 5;
    g.strokeStyle = '#3b1d06';
    g.stroke();
    g.fillStyle = '#ffd23a';
    g.fill();
    g.restore();
  }
}
