import { MAP_PIXELS, MAP_TILE, type MapFeature, type MapIcon, type MapTile } from '../world/mapTile';

/** Metres from the dragon to the edge of the map. */
export const MAP_RANGE = 1200;
const IN_FLIGHT = 2;
/** The map is painted again once anything on it has moved this many device pixels. */
const STILL_PIXELS = 0.5;
/** Tiles on each side of the dragon's tile that the mosaic holds. */
const MOSAIC = Math.ceil(MAP_RANGE / MAP_TILE);

export const EMOJI: Record<MapIcon, string> = {
  aurora:'🌌',falls:'🌈',paddies:'🌾',geysers:'♨️',reef:'🪸',dunes:'🏖️',windows:'🌄',icefall:'🧊',baobabs:'🌳',flamingos:'🦩',redwoods:'🌲',pillars:'⛰️',springs:'♨️',basalt:'🪨',socotra:'🌴',grove:'🌳',hollow:'🚪',tussock:'🏔️',glacial:'🛶',torrent:'🌊',karstlakes:'💧',fuji:'🗻',vlei:'🌵',beehives:'🐝',sonora:'🌵',mars:'🪐',moonwood:'🌙',lagoon:'🛖',cove:'🏴‍☠️',bay:'🏝️',caldera:'🏞️',forge:'⛰️',fjord:'❄️',river:'🏮',marsh:'🪷',spire:'🌿',chimneys:'🏜️',surf:'🌊',salt:'🐚',rail:'🚂',capital: '🏰', castle: '🏰', village: '🏡', tree: '🌳', volcano: '🌋', glass: '💎',
};
const BIG: Record<MapIcon, number> = { aurora:1.4,falls:1.4,paddies:1.4,geysers:1.4,reef:1.4,dunes:1.4,windows:1.4,icefall:1.4,baobabs:1.4,flamingos:1.4,redwoods:1.4,pillars:1.4,springs:1.4,basalt:1.4,socotra:1.4,grove:1.4,hollow:1.4,tussock:1.4,glacial:1.4,torrent:1.4,karstlakes:1.4,fuji:1.4,vlei:1.4,beehives:1.4,sonora:1.4,mars:1.4,moonwood:1.4,lagoon:1.4,cove:1.4,bay:1.4,caldera:1.4,forge:1.4,fjord:1.4,river:1.35,marsh:1.3,spire:1.3,chimneys:1.3,surf:1.3,salt:1.3,rail:1.1,capital: 1.5, castle: 1.05, village: 0.85, tree: 0.95, volcano: 1.4, glass: 1.4 };

/**
 * A round map that turns with the dragon, so up on the map is always straight
 * ahead, and a compass ring around it. Terrain tiles come from a worker.
 */
export class Minimap {
  readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly tiles = new Map<string, { image: HTMLCanvasElement; features: MapFeature[] } | null>();
  private readonly worker = new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module' });
  private busy = 0;
  private size = 0;
  // Nearby tiles laid side by side at whole pixels, north up. Turning one
  // image avoids the seams that turning each tile separately leaves.
  private readonly mosaic = document.createElement('canvas');
  private mx = NaN;
  private mz = NaN;
  private dirty = true;
  // What the last drawing showed, so a frame that would look the same is skipped.
  private drawn = { x: NaN, z: NaN, yaw: NaN, nests: NaN };

  constructor() {
    this.canvas.id = 'minimap';
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'button');
    this.canvas.setAttribute('aria-label', 'Open regional map (M)');
    this.canvas.title = 'Regional map (M)';
    document.body.appendChild(this.canvas);
    this.worker.onmessage = (e: MessageEvent<MapTile>) => {
      this.busy--;
      const { tx, tz, pixels, features } = e.data;
      const image = document.createElement('canvas');
      image.width = image.height = MAP_PIXELS;
      image.getContext('2d')!.putImageData(new ImageData(pixels as ImageDataArray, MAP_PIXELS, MAP_PIXELS), 0, 0);
      this.tiles.set(`${tx},${tz}`, { image, features });
      this.dirty = true;
      this.drawn.x = NaN;
    };
  }

  set visible(on: boolean) {
    this.canvas.hidden = !on;
  }

  /** @param yaw flight yaw: 0 faces north (-Z), positive turns left. */
  update(x: number, z: number, yaw: number, nests: readonly {x:number;z:number}[] = []): void {
    this.request(x, z);
    const css = this.canvas.clientWidth;
    if (!css) return;
    const px = Math.round(css * Math.min(window.devicePixelRatio, 2));
    const r = px / 2, ring = r * 0.17, inner = r - ring;
    const scale = inner / MAP_RANGE;
    // Painting the map and handing it to the compositor costs more than the
    // whole flight model, so it waits until something has moved far enough to see.
    let marks = nests.length;
    for (const nest of nests) marks += nest.x * 3 + nest.z * 7;
    const was = this.drawn;
    if (px === this.size && marks === was.nests
      && Math.hypot(x - was.x, z - was.z) * scale < STILL_PIXELS
      && Math.abs(Math.atan2(Math.sin(yaw - was.yaw), Math.cos(yaw - was.yaw))) * r < STILL_PIXELS) return;
    this.drawn = { x, z, yaw, nests: marks };
    if (px !== this.size) this.canvas.width = this.canvas.height = this.size = px;

    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, px, px);

    // Terrain, turned so the dragon's heading points up.
    g.save();
    g.beginPath();
    g.arc(r, r, inner, 0, Math.PI * 2);
    g.clip();
    g.translate(r, r);
    g.rotate(yaw);
    g.scale(scale, scale);
    g.imageSmoothingEnabled = true;
    this.compose(x, z);
    const span = (2 * MOSAIC + 1) * MAP_TILE;
    g.drawImage(this.mosaic, this.mx * MAP_TILE - x, this.mz * MAP_TILE - z, span, span);
    g.restore();

    // Landmarks stay upright as the map turns.
    g.save();
    g.beginPath();
    g.arc(r, r, inner, 0, Math.PI * 2);
    g.clip();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    for (const [tx, tz] of this.nearTiles(x, z)) {
      for (const f of this.tiles.get(`${tx},${tz}`)?.features ?? []) {
        const dx = (f.x - x) * scale, dz = (f.z - z) * scale;
        const sx = r + dx * cos - dz * sin, sy = r + dx * sin + dz * cos;
        g.font = `${(r * 0.2 * BIG[f.icon]).toFixed(1)}px system-ui, "Apple Color Emoji", sans-serif`;
        g.fillText(EMOJI[f.icon], sx, sy);
      }
    }
    for(const nest of nests){
      const dx=(nest.x-x)*scale, dz=(nest.z-z)*scale;
      const sx=r+dx*cos-dz*sin, sy=r+dx*sin+dz*cos;
      g.beginPath();
      g.arc(sx,sy,r*.15,0,Math.PI*2);
      g.fillStyle='#553050';
      g.fill();
      g.font=`${r*.23}px system-ui, "Apple Color Emoji", sans-serif`;
      g.fillText('🥚',sx,sy);
    }
    g.restore();

    // The dragon: a bright arrow in the middle, always pointing up.
    g.save();
    g.translate(r, r);
    const a = r * 0.13;
    g.beginPath();
    g.moveTo(0, -a * 1.25);
    g.lineTo(a * 0.9, a * 0.85);
    g.lineTo(0, a * 0.35);
    g.lineTo(-a * 0.9, a * 0.85);
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = a * 0.32;
    g.strokeStyle = '#3b1d06';
    g.stroke();
    g.fillStyle = '#ffd23a';
    g.fill();
    g.restore();

    // Compass ring, with north in red.
    g.save();
    g.translate(r, r);
    g.beginPath();
    g.arc(0, 0, r - ring / 2, 0, Math.PI * 2);
    g.lineWidth = ring;
    g.strokeStyle = 'rgba(22, 69, 104, 0.88)';
    g.stroke();
    g.beginPath();
    g.arc(0, 0, r - 1, 0, Math.PI * 2);
    g.lineWidth = Math.max(2, r * 0.025);
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    g.stroke();
    g.font = `bold ${(ring * 0.8).toFixed(1)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const mid = r - ring / 2;
    for (const [letter, bearing] of [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]] as const) {
      // North on screen sits at angle yaw from the top, measured clockwise.
      const angle = bearing + yaw;
      const lx = mid * Math.sin(angle), ly = -mid * Math.cos(angle);
      if (letter === 'N') {
        g.beginPath();
        g.arc(lx, ly, ring * 0.62, 0, Math.PI * 2);
        g.fillStyle = '#e5383b';
        g.fill();
      }
      g.fillStyle = '#ffffff';
      g.fillText(letter, lx, ly + ring * 0.04);
    }
    g.restore();
  }

  private compose(x: number, z: number): void {
    const mx = Math.floor(x / MAP_TILE) - MOSAIC, mz = Math.floor(z / MAP_TILE) - MOSAIC;
    if (!this.dirty && mx === this.mx && mz === this.mz) return;
    this.mx = mx;
    this.mz = mz;
    this.dirty = false;
    const n = 2 * MOSAIC + 1;
    if (this.mosaic.width !== n * MAP_PIXELS) this.mosaic.width = this.mosaic.height = n * MAP_PIXELS;
    const g = this.mosaic.getContext('2d')!;
    g.fillStyle = '#7fb6d6';
    g.fillRect(0, 0, n * MAP_PIXELS, n * MAP_PIXELS);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const tile = this.tiles.get(`${mx + i},${mz + j}`);
        if (tile) g.drawImage(tile.image, i * MAP_PIXELS, j * MAP_PIXELS);
      }
  }

  private nearTiles(x: number, z: number): [number, number][] {
    const reach = MAP_RANGE + MAP_TILE * 0.75;
    const out: [number, number][] = [];
    for (let tx = Math.floor((x - reach) / MAP_TILE); tx <= Math.floor((x + reach) / MAP_TILE); tx++)
      for (let tz = Math.floor((z - reach) / MAP_TILE); tz <= Math.floor((z + reach) / MAP_TILE); tz++) {
        const cx = Math.max(tx * MAP_TILE, Math.min(x, (tx + 1) * MAP_TILE));
        const cz = Math.max(tz * MAP_TILE, Math.min(z, (tz + 1) * MAP_TILE));
        if (Math.hypot(cx - x, cz - z) < reach) out.push([tx, tz]);
      }
    return out;
  }

  private request(x: number, z: number): void {
    if (this.busy >= IN_FLIGHT) return;
    let best: [number, number] | null = null, bestD = Infinity;
    for (const [tx, tz] of this.nearTiles(x, z)) {
      if (this.tiles.has(`${tx},${tz}`)) continue;
      const d = Math.hypot((tx + 0.5) * MAP_TILE - x, (tz + 0.5) * MAP_TILE - z);
      if (d < bestD) { bestD = d; best = [tx, tz]; }
    }
    if (best) {
      this.tiles.set(`${best[0]},${best[1]}`, null);
      this.busy++;
      this.worker.postMessage({ tx: best[0], tz: best[1] });
      return;
    }
    // Everything nearby is ready: forget tiles far behind.
    if (this.tiles.size > 120) {
      for (const [key, tile] of this.tiles) {
        const [tx, tz] = key.split(',').map(Number);
        if (tile && Math.hypot((tx + 0.5) * MAP_TILE - x, (tz + 0.5) * MAP_TILE - z) > MAP_RANGE * 3) this.tiles.delete(key);
      }
    }
  }
}
