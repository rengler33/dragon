import type { FlightInput } from './flight';

/**
 * Radial deadzone: ignores small stick drift, then rescales so the output
 * still reaches full deflection, and clamps to the unit circle.
 */
export function applyDeadzone(x: number, y: number, deadzone = 0.18): [number, number] {
  const mag = Math.sqrt(x * x + y * y);
  if (!(mag > deadzone)) return [0, 0];
  const scaled = Math.min((mag - deadzone) / (1 - deadzone), 1);
  return [(x / mag) * scaled, (y / mag) * scaled];
}

const TOUCH_STICK_RADIUS = 90;

/**
 * Merges every way of steering into one FlightInput:
 * - gamepad: left stick or d-pad steers, A or right trigger boosts, X hovers
 * - keyboard (for development): arrows or WASD steer, space boosts, H hovers
 * - touch: hold the dragon to hover, drag anywhere to steer
 * Up on the stick always means fly up.
 */
export class Input {
  private readonly keys = new Set<string>();
  private touchId: number | null = null;
  private holdingDragon = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchX = 0;
  private touchY = 0;
  /** Which source drove the last poll, for the debug HUD. */
  source = 'none';

  constructor(target: HTMLElement, hitsDragon: (x:number,y:number)=>boolean) {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    const clear = () => {
      this.keys.clear();
      this.touchId = null;
      this.holdingDragon = false;
    };
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });

    target.addEventListener('pointerdown', (e) => {
      if (this.touchId !== null || e.button !== 0) return;
      target.setPointerCapture(e.pointerId);
      this.touchId = e.pointerId;
      this.holdingDragon = hitsDragon(e.clientX,e.clientY);
      this.touchStartX = e.clientX;
      this.touchStartY = e.clientY;
      this.touchX = 0;
      this.touchY = 0;
    });
    target.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.touchId) return;
      if (this.holdingDragon) {
        if (Math.hypot(e.clientX-this.touchStartX,e.clientY-this.touchStartY)<16) return;
        this.holdingDragon = false;
      }
      this.touchX = (e.clientX - this.touchStartX) / TOUCH_STICK_RADIUS;
      this.touchY = (e.clientY - this.touchStartY) / TOUCH_STICK_RADIUS;
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.touchId) {
        this.touchId = null;
        this.holdingDragon = false;
      }
    };
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
    target.addEventListener('lostpointercapture', end);
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  poll(): FlightInput {
    let x = 0;
    let y = 0;
    let boost = 0;
    let hover = false;
    this.source = 'none';

    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad || !pad.connected) continue;
      let [px, py] = applyDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
      // D-pad, on controllers that report the standard layout.
      if (pad.mapping === 'standard') {
        if (pad.buttons[14]?.pressed) px -= 1;
        if (pad.buttons[15]?.pressed) px += 1;
        if (pad.buttons[12]?.pressed) py -= 1;
        if (pad.buttons[13]?.pressed) py += 1;
      }
      const padBoost = Math.max(pad.buttons[0]?.value ?? 0, pad.buttons[7]?.value ?? 0);
      const padHover = pad.mapping === 'standard' && pad.buttons[2]?.pressed;
      if (padHover) hover = true;
      if (padHover || px !== 0 || py !== 0 || padBoost > 0) this.source = 'gamepad';
      x += px;
      y -= py; // stick up reports negative; up means fly up
      boost = Math.max(boost, padBoost);
    }

    const k = this.keys;
    let kx = 0;
    let ky = 0;
    if (k.has('ArrowLeft') || k.has('KeyA')) kx -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) kx += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) ky += 1;
    if (k.has('ArrowDown') || k.has('KeyS')) ky -= 1;
    const fastTravel = k.has('Space') || boost > 0;
    const keyBoost = k.has('Space') || k.has('ShiftLeft') ? 1 : 0;
    if (k.has('KeyH')) hover = true;
    if (k.has('KeyH') || kx !== 0 || ky !== 0 || keyBoost) this.source = 'keyboard';
    x += kx;
    y += ky;
    boost = Math.max(boost, keyBoost);

    if (this.touchId !== null) {
      const [tx, ty] = applyDeadzone(this.touchX, this.touchY, 0.1);
      if (this.holdingDragon) hover = true;
      if (this.holdingDragon || tx !== 0 || ty !== 0) this.source = 'touch';
      x += tx;
      y -= ty; // dragging up the screen means fly up
    }

    const mag = Math.sqrt(x * x + y * y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    return { steerX: x, steerY: y, boost, fastTravel, hover };
  }
}
