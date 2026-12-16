import { times } from '../world/daylight';
import { destinations, type Destination } from './destinations';
import * as T from 'three';
import { Dragon } from './dragon';
import { roster, styles } from './roster';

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
  private label = document.querySelector<HTMLElement>('#dragon-name')!;
  private sky = new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{tint:{value:new T.Color()},accent:{value:new T.Color()},time:{value:0}},
    vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform vec3 tint,accent;
      uniform float time;
      void main(){
        vec2 p=st-.5;
        vec3 sky=mix(mix(vec3(.44,.75,.99),tint,.27),mix(vec3(.9,.94,1.),accent,.29),1.-st.y);
        sky=mix(sky,vec3(1.,.99,.93),.7*exp(-dot(p,p)*11.));
        vec2 grid=st*vec2(19.,11.);
        float noise=fract(sin(dot(floor(grid),vec2(47.1,31.5)))*6730.);
        vec2 d=abs(fract(grid)-.5);
        float sparkle=max(0.,1.-min(d.x*42.+d.y*6.,d.x*6.+d.y*42.));
        sky+=step(.76,noise)*sparkle*(.46+.4*sin(time*2.+noise*150.));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  });
  private camera = new T.PerspectiveCamera(37, 1, 0.1, 120);
  private models: Dragon[] = [];
  private menu = document.querySelector<HTMLElement>('#chooser')!;
  private button = document.querySelector<HTMLButtonElement>('#choose')!;
  private dots = document.querySelector<HTMLElement>('#dots')!;
  private places = document.querySelector<HTMLDialogElement>('#places')!;
  private jump = document.querySelector<HTMLButtonElement>('#jump')!;
  private skyButtons:HTMLButtonElement[]=[];
  private cards: HTMLButtonElement[] = [];
  private previous = new Set<string>();
  private time = 0;

  constructor(private select: (index: number, destination?: Destination, hour?: number) => void) {
    const sun = new T.DirectionalLight(0xfff0d5, 2.6);
    sun.position.set(5, 8, 5);
    this.scene.add(sun, new T.HemisphereLight(0xf4faff, 0xffdaca, 1.8));
    const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),this.sky);
    backdrop.frustumCulled=false;
    backdrop.renderOrder=-10;
    this.scene.add(backdrop);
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
    this.setupJump();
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
      if (import.meta.env.DEV && this.open && (e.code === 'KeyJ' || (document.activeElement === this.jump && ['Enter','Space'].includes(e.code)))) {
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

  private setupJump() {
    if (!import.meta.env.DEV) {
      this.jump.remove();
      this.places.remove();
      return;
    }
    this.jump.onclick = () => this.openPlaces();
    this.places.querySelector<HTMLButtonElement>('#back')!.onclick = () => this.places.close();
    const timeRow=this.places.querySelector('#times')!;
    for(const preset of times){
      const button=document.createElement('button');
      const icon=document.createElement('span');
      icon.textContent=preset.icon;
      icon.setAttribute('aria-hidden','true');
      button.append(icon,preset.name);
      button.onclick=()=>this.toggle(false,undefined,preset.hour);
      timeRow.append(button);
      this.skyButtons.push(button);
    }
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
  }

  private openPlaces() {
    if (!import.meta.env.DEV) return;
    this.places.showModal();
    this.cards[0].focus();
  }

  private moveFocus(step: number) {
    const index = this.cards.indexOf(document.activeElement as HTMLButtonElement);
    const skyIndex=this.skyButtons.indexOf(document.activeElement as HTMLButtonElement);
    if(skyIndex>=0){
      if(Math.abs(step)===1)this.skyButtons[(skyIndex+step+4)%4].focus();
      else if(step>0)this.cards[Math.floor(skyIndex/2)].focus();
      else this.cards.at(-1)!.focus();
      return;
    }
    if(step===-2 && (index===0 || index===1)){
      this.skyButtons[index===0?1:3].focus();
      return;
    }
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

  private toggle(cancel = false, destination?: Destination, hour?: number) {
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
        this.select(this.index, destination, hour);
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
    const selected=roster[this.index];
    this.label.children[0].textContent=styles[selected.name].icon;
    this.label.children[1].textContent=selected.name;
    this.sky.uniforms.tint.value.setHex(selected.skin);
    this.sky.uniforms.accent.value.setHex(selected.fin);
    this.dots.replaceChildren();
    roster.forEach((b, i) => {
      const dot = document.createElement('i');
      dot.style.background = '#' + b.skin.toString(16).padStart(6, '0');
      if (i === this.index) dot.className = 'active';
      this.dots.append(dot);
    });
    // Keep the current and adjacent dragons warm for rapid back-and-forth browsing.
    const previous=this.models;
    this.models=[-1,0,1].map(offset=>{
      const breed=roster[wrap(this.index+offset)];
      const existing=previous.find(d=>d.breed===breed);
      if(existing)return existing;
      const d=new Dragon(breed);
      this.scene.add(d.group);
      return d;
    });
    for(const d of previous)if(!this.models.includes(d)){
      this.scene.remove(d.group);
      d.dispose();
    }
    this.menu.setAttribute('aria-label', roster[this.index].name);
  }

  poll() {
    const held = new Set<string>();
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected || pad.mapping !== 'standard') continue;
      const down = (i: number) => pad.buttons[i]?.pressed;
      if (import.meta.env.DEV && down(2)) held.add('jump');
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
    this.sky.uniforms.time.value+=dt;
    const aspect = innerWidth / innerHeight;
    this.camera.aspect = aspect;
    // Keep the wing patterns in view when pulling back for portrait screens.
    const distance = Math.max(32, 39 / aspect);
    this.camera.position.set(0, 8.3 * distance / 32, distance);
    this.camera.lookAt(0,0,0);
    this.camera.updateProjectionMatrix();
    this.models.forEach((d, i) => {
      const side = i - 1;
      const wide=d.breed.family==='wyvern';
      const center=wide?-1.18:d.breed.family==='river'?-.81:-.32;
      d.group.position.set(side ? side * aspect * 8.56 * this.camera.position.z / 32 : center, .02, 0);
      d.group.visible = !side || aspect > 1.59;
      d.group.scale.setScalar(side ? 0.27 : wide ? 1.15 : d.breed.family === 'river' ? 1.16 : 1.33);
      d.group.rotation.y = side ? Math.PI - side * 0.94 : Math.PI - (wide?1.09:.94) + 0.16 * Math.sin(this.time * 0.7);
      d.animate(dt, 0, 0, 0, true);
      d.rider?.lookAtViewer(Math.PI - d.group.rotation.y);
    });
    renderer.render(this.scene, this.camera);
  }
}
