import { destinations, type Destination } from './destinations';
import * as T from 'three';
import { Dragon } from './dragon';
import { roster } from './roster';

const key = 'dragon.breed';
export function lastChoice() {
  try { return Math.max(0, roster.findIndex(b => b.name === localStorage.getItem(key))); }
  catch { return 0; }
}
export const wrap = (n: number) => (n + roster.length) % roster.length;

export class Chooser {
  open = false;
  private index = lastChoice();
  private original = this.index;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(37, 1, 0.1, 120);
  private models: Dragon[] = [];
  private menu = document.querySelector<HTMLElement>('#chooser')!;
  private button = document.querySelector<HTMLButtonElement>('#choose')!;
  private dots = document.querySelector<HTMLElement>('#dots')!;
  private places = document.querySelector<HTMLDialogElement>('#places')!;
  private jump = document.querySelector<HTMLButtonElement>('#jump')!;
  private cards: HTMLButtonElement[] = [];
  private previous = new Set<string>();
  private time = 0;

  constructor(private select: (index: number, destination?: Destination) => void) {
    const sun = new T.DirectionalLight(0xfff0d5, 2.6);
    sun.position.set(5, 8, 5);
    this.scene.add(sun, new T.HemisphereLight(0xf4faff, 0xffdaca, 1.8));
    this.scene.background = new T.Color(0xbce6fa);
    this.camera.position.set(0, 5, 32);
    this.camera.lookAt(0, 0, 0);
    this.menu.onclick = e => {
      if (e.target !== this.menu) return;
      const x = e.clientX / innerWidth;
      if (x < 0.24 || x > 0.76) this.browse(x < 0.24 ? -1 : 1);
      else this.toggle();
    };
    this.button.onclick = () => this.toggle();
    for (const el of this.menu.querySelectorAll<HTMLButtonElement>('#prev, #next, #fly')) {
      el.onclick = () => el.dataset.step ? this.browse(Number(el.dataset.step)) : this.toggle();
    }
    this.jump.onclick = () => this.openPlaces();
    this.places.querySelector<HTMLButtonElement>('#back')!.onclick = () => this.places.close();
    const grid = this.places.querySelector('#destinations')!;
    for (const place of destinations) {
      const card = document.createElement('button');
      const icon = document.createElement('span');
      icon.textContent = place.icon;
      icon.setAttribute('aria-hidden', 'true');
      card.append(icon, place.name);
      card.onclick = () => this.toggle(false, place);
      this.cards.push(card);
      grid.append(card);
    }
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      if (this.places.open) {
        const steps: Record<string, number> = {
          ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1,
          ArrowUp: -2, KeyW: -2, ArrowDown: 2, KeyS: 2,
        };
        if (steps[e.code]) this.moveFocus(steps[e.code]);
        else if (['Escape','KeyJ','KeyC'].includes(e.code)) this.places.close();
        else if (['Enter','Space'].includes(e.code)) this.confirmPlace();
        else return;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (this.open && (e.code === 'KeyJ' || (document.activeElement === this.jump && ['Enter','Space'].includes(e.code)))) {
        e.preventDefault();
        this.openPlaces();
        return;
      }
      if (e.code === 'KeyC' || (this.open && ['Enter','Space','Escape'].includes(e.code))) {
        e.preventDefault();
        this.toggle(e.code === 'Escape');
      } else if (this.open && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
        this.browse(e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 1);
      }
    });
  }

  private openPlaces() {
    this.places.showModal();
    this.cards[0].focus();
  }

  private moveFocus(step: number) {
    const index = this.cards.indexOf(document.activeElement as HTMLButtonElement);
    const count = this.cards.length;
    let next = (index + step + count) % count;
    // The last card spans both columns when the grid has an odd number of places.
    if (count % 2 && Math.abs(step) === 2) {
      if (index + step < 0 || index + step === count) next = count - 1;
      else if (index === count - 1 && step > 0) next = 0;
    }
    this.cards[index < 0 ? 0 : next].focus();
  }

  private confirmPlace() {
    const button = document.activeElement;
    if (button instanceof HTMLButtonElement && this.places.contains(button)) button.click();
  }

  private toggle(cancel = false, destination?: Destination) {
    if (this.places.open) this.places.close();
    this.open = !this.open;
    this.button.hidden = this.open;
    this.menu.hidden = !this.open;
    if (this.open) {
      this.original = this.index;
      this.browse(0);
    }
    else {
      this.clear();
      if (cancel) this.index = this.original;
      else {
        this.select(this.index, destination);
        try { localStorage.setItem(key, roster[this.index].name); } catch { /* private browsing */ }
      }
    }
  }

  private clear() {
    for (const d of this.models) {
      this.scene.remove(d.group);
      d.dispose();
    }
    this.models = [];
  }

  private browse(step: number) {
    this.index = wrap(this.index + step);
    this.time = 0;
    this.clear();
    this.dots.replaceChildren();
    roster.forEach((b, i) => {
      const dot = document.createElement('i');
      dot.style.background = '#' + b.skin.toString(16).padStart(6, '0');
      if (i === this.index) dot.className = 'active';
      this.dots.append(dot);
    });
    for (const offset of [-1, 0, 1]) {
      const d = new Dragon(roster[wrap(this.index + offset)]);
      this.scene.add(d.group);
      this.models.push(d);
    }
    this.menu.setAttribute('aria-label', roster[this.index].name);
  }

  poll() {
    const held = new Set<string>();
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected || pad.mapping !== 'standard') continue;
      const down = (i: number) => pad.buttons[i]?.pressed;
      if (down(2)) held.add('jump');
      if (down(12) || pad.axes[1] < -0.55) held.add('up');
      if (down(13) || pad.axes[1] > 0.55) held.add('down');
      if (down(3)) held.add('choose');
      if (down(0)) held.add('ok');
      if (down(1)) held.add('back');
      if (down(14) || down(4) || pad.axes[0] < -0.55) held.add('left');
      if (down(15) || down(5) || pad.axes[0] > 0.55) held.add('right');
    }
    const pressed = (s: string) => held.has(s) && !this.previous.has(s);
    if (this.places.open) {
      if (pressed('back') || pressed('choose') || pressed('jump')) this.places.close();
      else if (pressed('ok')) this.confirmPlace();
      else if (pressed('left') || pressed('right')) this.moveFocus(pressed('left') ? -1 : 1);
      else if (pressed('up') || pressed('down')) this.moveFocus(pressed('up') ? -2 : 2);
    } else if (this.open && pressed('jump')) this.openPlaces();
    else if (pressed('choose') || (this.open && pressed('ok'))) this.toggle();
    else if (this.open && pressed('back')) this.toggle(true);
    else if (this.open && (pressed('left') || pressed('right'))) this.browse(pressed('left') ? -1 : 1);
    this.previous = held;
  }

  render(renderer: T.WebGLRenderer, dt: number) {
    this.time += dt;
    const aspect = innerWidth / innerHeight;
    this.camera.aspect = aspect;
    this.camera.position.z = Math.max(32, 33 / aspect);
    this.camera.updateProjectionMatrix();
    this.models.forEach((d, i) => {
      const side = i - 1;
      d.group.position.set(side * aspect * 8.1 * this.camera.position.z / 32, 0.5, 0);
      d.group.visible = !side || aspect > 1.5;
      d.group.scale.setScalar(side ? 0.31 : d.breed.family === 'river' ? 1.13 : 1.28);
      d.group.rotation.y = side ? Math.PI - side * 0.94 : Math.PI - 0.93 + 0.21 * Math.sin(this.time * 0.7);
      d.animate(dt, 0, 0, 0, true);
      d.rider?.lookAtViewer(Math.PI - d.group.rotation.y);
    });
    renderer.render(this.scene, this.camera);
  }
}
