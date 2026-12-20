import { MAP_PIXELS, type MapFeature } from '../world/mapTile';
import { MapCache, type Coordinates } from './mapCache';
import { EMOJI, type Minimap } from './minimap';

const WIDTH = 20_000;
const TILE = 2048;
const PREVIEW = 16;
const SIZE = 1000;
const SCALE = SIZE / WIDTH;
type Point = { x: number; z: number };

export class RegionalMap {
  private dialog = document.createElement('dialog');
  private canvas = document.createElement('canvas');
  private cache = new MapCache(TILE, () => this.refresh());
  private shown = 0;
  private nextPrefetch = performance.now() + 2000;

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
    const status = document.createElement('output');
    status.textContent = 'Drawing map…';
    d.prepend(c, status);
    document.body.append(d);
    const toggle = () => {
      if (d.open) d.close();
      else if (enabled()) {
        this.shown = 0;
        d.querySelector('canvas + canvas')?.remove();
        c.style.visibility = 'hidden';
        status.hidden = false;
        d.showModal();
        this.refresh();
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

  // Check for newly exposed strips only occasionally while flying.
  prefetch(now: number) {
    if (now < this.nextPrefetch) return;
    this.nextPrefetch = now + 2000;
    this.refresh();
  }

  private refresh() {
    const left = this.player.x - WIDTH / 2, top = this.player.z - WIDTH / 2;
    const coords: Coordinates = [];
    for (let tx = Math.floor(left / TILE); tx * TILE < left + WIDTH; tx++)
      for (let tz = Math.floor(top / TILE); tz * TILE < top + WIDTH; tz++)
        coords.push([tx, tz]);

    // Flying only warms the preview. Detail batches stop when the map closes.
    if (!this.cache.ensure(coords, PREVIEW, 24) || !this.open) return;
    const level = this.cache.ensure(coords, MAP_PIXELS, 8) ? MAP_PIXELS : PREVIEW;
    if (this.shown === level) return;

    const c = this.canvas;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (!this.shown) c.animate({ opacity: [0, 1] }, 180);
      else this.fadePreview();
    }
    this.shown = level;
    this.dialog.querySelector('output')!.hidden = true;
    c.style.visibility = 'visible';
    const g = c.getContext('2d')!;
    // Assemble at native resolution, then scale once to avoid seams at tile edges.
    const terrain = document.createElement('canvas');
    const [x0, z0] = coords[0];
    const [x1, z1] = coords[coords.length - 1];
    terrain.width = (x1 - x0 + 1) * level;
    terrain.height = (z1 - z0 + 1) * level;
    const ground = terrain.getContext('2d')!;
    const features: MapFeature[] = [];
    for (const [tx, tz] of coords) {
      const tile = this.cache.get(tx, tz)!;
      ground.drawImage(level === PREVIEW ? tile.preview : tile.image, (tx - x0) * level, (tz - z0) * level);
      features.push(...tile.features);
    }
    const pixelsPerMetre = level / TILE;
    g.drawImage(terrain, (left - x0 * TILE) * pixelsPerMetre, (top - z0 * TILE) * pixelsPerMetre,
      WIDTH * pixelsPerMetre, WIDTH * pixelsPerMetre, 0, 0, SIZE, SIZE);
    const sx = (x: number) => Math.round((x - left) * SCALE);
    const sy = (z: number) => Math.round((z - top) * SCALE);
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

  private fadePreview() {
    const previous = document.createElement('canvas');
    previous.width = previous.height = SIZE;
    previous.getContext('2d')!.drawImage(this.canvas, 0, 0);
    previous.style.position = 'absolute';
    previous.style.inset = '0';
    this.canvas.after(previous);
    previous.animate({ opacity: [1, 0] }, 300).onfinish = () => previous.remove();
  }
}
