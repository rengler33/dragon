import { updateLights } from './world/nightLights';
import { advanceHour, daylight, illuminate, skyDome } from './world/daylight';
import { FOG_START } from './world/visibility';
import { coast } from './world/coasts';
import { MarineLife } from './world/marine';
import { keepCameraClear } from './world/mountain';
import { arrive } from './game/destinations';
import { avoidAirship } from './world/airship';
import { Sanctuaries } from "./world/sanctuaries";
import { districtAt } from "./world/districts";
import { Transport } from "./world/transport";
import { resume, autosave } from './game/resume';
import { GlassGarden } from "./world/glassGarden";
import { Weather } from './world/weather';
import { Magic } from './world/magic';
import { Flyby } from './game/flyby';
import { Flocks } from './world/flocks';
import { skirtIslands } from './world/islands';
import * as THREE from 'three';
import { ChaseCamera } from './game/camera';
import { Chooser, lastChoice } from './game/chooser';
import { roster } from './game/roster';
import { Dragon } from './game/dragon';
import { createFlightState, FLIGHT, stepFlight } from './game/flight';
import { Input } from './game/input';
import { DragonNests } from './world/dragonNests';
import { RegionalMap } from './game/regionalMap';
import { Minimap } from './game/minimap';
import { Pace } from './game/pace';
import { pixelRatio } from './game/resolution';
import { ChunkManager, VIEW_DISTANCE } from './world/chunks';
import { flightFloor, groundAt } from './world/terrain';
import { Budget } from './world/steps';
import { revealStep, setCompiler } from './world/reveal';

// Offline play once installed to the home screen; the worker only exists in builds.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* Play online only. */ });
}

const params = new URLSearchParams(location.search);
const debug = params.has('debug');
// For scripts/power.mjs: the same handles and clock controls as ?debug, without the cost of drawing the HUD.
const probe = debug || params.has('probe');

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// Reading back each shader's log makes the browser wait for it to compile.
renderer.debug.checkShaderErrors = import.meta.env.DEV;

const HORIZON = new THREE.Color(0xcfeaf7);
const ZENITH = new THREE.Color(0x4f9fe6);

const scene = new THREE.Scene();
scene.background = HORIZON;
const fog = scene.fog = new THREE.Fog(HORIZON, VIEW_DISTANCE * FOG_START, VIEW_DISTANCE);

const weather = new Weather(HORIZON,ZENITH,fog,VIEW_DISTANCE);
scene.add(weather.precipitation);
const garden=new GlassGarden(fog);
scene.add(garden.group);

const camera = new THREE.PerspectiveCamera(60, 1, 0.5, VIEW_DISTANCE * 1.6);

const fill=new THREE.HemisphereLight(0xdff1ff, 0x6f8f5a, 1.5);
scene.add(fill);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
sun.position.set(0.5, 1, 0.35);
scene.add(sun);

const sky=skyDome(HORIZON,ZENITH);
sky.scale.setScalar(VIEW_DISTANCE * 1.4);
scene.add(sky);

const nests=new DragonNests();
scene.add(nests.group);
const chunks = new ChunkManager();
const marine=new MarineLife();
scene.add(marine.group);
const flocks = new Flocks();
const flyby = new Flyby();
const magic = new Magic();
const sanctuaries=new Sanctuaries();
scene.add(sanctuaries.group);
const ocean=new THREE.Color(0x3f9fd8);
const polarSea=new THREE.Color(0x285c92);
const waters={torrent:new THREE.Color(0x157f90),karstlakes:new THREE.Color(0x08abab),
  fuji:new THREE.Color(0x34719a),mars:ocean,beehives:ocean,sonora:ocean,vlei:ocean,moonwood:new THREE.Color(0x137abb),aurora:new THREE.Color(0x182e58),falls:new THREE.Color(0x258d94),
  hollow:new THREE.Color(0x409d8a),tussock:new THREE.Color(0x50b5c5),glacial:new THREE.Color(0x1595ad),
  paddies:new THREE.Color(0x639c86),geysers:new THREE.Color(0x0563b4),reef:new THREE.Color(0x05b6cf),
  dunes:new THREE.Color(0x06b6c7),windows:ocean,icefall:new THREE.Color(0x27749b),baobabs:ocean,flamingos:new THREE.Color(0x4ea5ae),redwoods:new THREE.Color(0x227879),pillars:new THREE.Color(0x218681),basalt:new THREE.Color(0x1e6380),socotra:new THREE.Color(0x18b8c7),springs:ocean,grove:ocean,lagoon:new THREE.Color(0x0ebac4),cove:new THREE.Color(0x08a8ac),bay:new THREE.Color(0x118f99),caldera:new THREE.Color(0x21bcb5),forge:ocean,fjord:new THREE.Color(0x257f9e),river:new THREE.Color(0x359d98),marsh:new THREE.Color(0x33756c),surf:new THREE.Color(0x175da4),salt:new THREE.Color(0xeb83a0),spire:ocean,chimneys:ocean};
const transport=new Transport();
scene.add(transport.group);
scene.add(chunks.group, flocks.group, flyby.group, magic.group);

function startCoordinate(key: string) {
  const value = Number(params.get(key));
  return Number.isSafeInteger(Math.trunc(value)) ? value : 0;
}
const startX = startCoordinate('x');
const homeStart = !params.has('x') && !params.has('z');
const startZ = homeStart ? 375 : startCoordinate('z');
const startY = Math.max(groundAt(startX,startZ)+(homeStart ? 135 : 45),
  flightFloor(startX,startZ)+11, Math.min(FLIGHT.ceiling,startCoordinate('y')));
// ?yaw= is in degrees, anticlockwise from north, for lining up screenshots.
const saved=resume(params);
// A separate clock lets a sky jump leave boats, weather and wildlife in motion.
let hour=saved?.hour ?? (probe && params.has('hour') ? THREE.MathUtils.euclideanModulo(startCoordinate('hour'),24) : 10);
const state = saved?.state ?? createFlightState(startX,startY,startZ,startCoordinate('yaw')*Math.PI/180);
let dragon = new Dragon(roster[lastChoice()]);
scene.add(dragon.group, dragon.shadow);
let chase = new ChaseCamera(camera, state);
const chooser = new Chooser(dragon, (chosen, destination, jumpHour) => {
  if(jumpHour!==undefined)hour=jumpHour;
  if (destination) {
    Object.assign(state, arrive(destination));
    camera.fov = 60;
    camera.updateProjectionMatrix();
    chase = new ChaseCamera(camera, state);
    chunks.prime(state.x, state.z, 3);
    last = performance.now();
  }
  if (chosen !== dragon) scene.remove(dragon.shadow);
  dragon = chosen;
  scene.add(dragon.group, dragon.shadow);
});

// Pick the current animated dragon, including its wings. Give small fingers
// a little extra room around the saddle on narrow screens.
const pointerRay = new THREE.Raycaster();
const input = new Input(canvas,(x,y)=>{
  const rect=canvas.getBoundingClientRect();
  const pointer=new THREE.Vector2(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
  const saddle=dragon.group.position.clone().project(camera);
  const padding=Math.max(32,Math.min(rect.width,rect.height)*0.1);
  if(Math.hypot((pointer.x-saddle.x)*rect.width/2,(pointer.y-saddle.y)*rect.height/2)<padding) return true;
  pointerRay.setFromCamera(pointer,camera);
  return pointerRay.intersectObject(dragon.group,true).length>0;
});
const minimap = new Minimap();
const atlas = new RegionalMap(minimap, state, () => nests.hints, () => !chooser.open);

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // `pr` lets the power benchmark compare resolutions.
  renderer.setPixelRatio(probe && params.has('pr') ? Number(params.get('pr')) : pixelRatio(w, h, window.devicePixelRatio));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let hud: HTMLElement | null = null;
if (debug) {
  hud = document.createElement('div');
  hud.id = 'hud';
  document.body.appendChild(hud);
}
let fps = 60;

canvas.addEventListener('webglcontextrestored', () => chunks.restore());

// Build the nearby ground before the first frame. The workers fill in the
// rest of the view during the first second.
chunks.prime(state.x, state.z, 3);

// Scenery beyond the view is built a little each frame, then its shaders are
// compiled out of sight, so neither can freeze a frame when it comes into view.
const BUILD_MS = 3;
const building = new Budget();
setCompiler(sample => renderer.compile(sample, camera, scene));

const pace = new Pace(params.get('fps') === '30' ? 30 : 60);
let last = performance.now();
let worldTime = saved?.time ?? (probe ? Math.max(0,startCoordinate('time')) : 0);
autosave(state,()=>worldTime,()=>hour);
let loading = document.getElementById('loading');
function revealGame() {
  if (!loading) return;
  const splash = loading;
  loading = null;
  splash.addEventListener('animationend', e => {
    if (e.target === splash) splash.remove();
  });
  splash.classList.add('ready');
}

function frame(now: number): void {
  if (!pace.draw(now)) return;
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.25));
  last = now;

  if (atlas.open) return;
  chooser.poll();
  minimap.visible = !chooser.open;
  if (chooser.open) {
    // Keep the land streaming in behind the menu, so it is all there when she picks.
    chunks.update(state.x, state.z, 4);
    chunks.send(renderer);
    chooser.render(renderer, dt);
    revealGame();
    return;
  }
  const controls=input.poll();
  building.reset(BUILD_MS);
  garden.prepare(state.x,state.z,building);
  stepFlight(state, controls, dt, flightFloor, skirtIslands, (s,elapsed,step)=>{
    avoidAirship(s,worldTime+elapsed,step,flightFloor);
    garden.avoid(s,worldTime+elapsed,step,s.yaw,flightFloor);
  });
  dragon.update(dt, state);
  const family = dragon.breed.family;
  const district=districtAt(state.x,state.z);
  const overlook=district?.zone.kind==='reef'
    ? .85*district.weight*THREE.MathUtils.smoothstep(state.y,90,380)
    : district?.zone.kind==='mars' ? .60*district.weight*THREE.MathUtils.smoothstep(state.y,165,390) : 0;
  chase.update(dt, state, flightFloor, family === 'river' ? 9 : family === 'wyvern' ? 4 : 2, overlook);
  keepCameraClear(camera.position,state);
  avoidAirship(camera.position,worldTime+dt,0);
  garden.avoid(camera.position,worldTime+dt,0,state.yaw);
  chunks.update(state.x, state.z, 4);
  chunks.detail(camera.position, canvas.clientHeight / (2 * Math.tan(camera.fov * Math.PI / 360)), renderer.getPixelRatio(), fog);
  worldTime += dt;
  hour=advanceHour(hour,dt);
  chunks.animate(worldTime);
  nests.update(state.x,state.y,state.z,worldTime,building);
  marine.update(state.x,state.z,worldTime);
  flocks.update(state.x,state.z,worldTime);
  flyby.update(dt,state,dragon.breed);
  magic.update(dt,worldTime,state,building);
  transport.update(state.x,state.z,worldTime,building);
  sanctuaries.update(state.x,state.z,worldTime,building);
  const moon=district?.zone.kind==='moonwood'?district.weight:0;
  const localNight=district?.zone.kind==='aurora'?district.weight:moon;
  const light=daylight(hour,localNight);
  updateLights(light.night,worldTime,canvas.height);
  illuminate(sky,sun,fill,light,localNight,moon,worldTime);
  chunks.seaMaterial.uniforms.night.value=light.night;
  chunks.seaMaterial.uniforms.lightDir.value.copy(sky.material.uniforms.sunDir.value).lerp(sky.material.uniforms.moonDir.value,light.night).normalize();
  chunks.seaMaterial.uniforms.lightColor.value.copy(sun.color);
  chunks.seaMaterial.uniforms.tint.value.copy(ocean);
  if(district){
    const style=district.zone.kind==='bay'?coast(district.zone):null;
    const tint=style==='glacier'||style==='ice'?polarSea:waters[district.zone.kind];
    chunks.seaMaterial.uniforms.tint.value.lerp(tint,district.weight);
  }

  weather.update(camera,worldTime,canvas.height,light,localNight);
  garden.update(state.x,state.z,worldTime,building);
  sky.position.copy(camera.position);
  revealStep();
  chunks.send(renderer);

  renderer.render(scene, camera);
  revealGame();
  atlas.prefetch(now);
  minimap.update(state.x, state.z, state.yaw, nests.hints);

  if (hud && dt > 0) {
    fps += (1 / dt - fps) * 0.05;
    hud.textContent =
      `fps ${fps.toFixed(0)}  calls ${renderer.info.render.calls}  tris ${(renderer.info.render.triangles / 1000).toFixed(0)}k\n` +
      `pos ${state.x.toFixed(0)}, ${state.y.toFixed(0)}, ${state.z.toFixed(0)}  alt ${(state.y - groundAt(state.x, state.z)).toFixed(0)}\n` +
      `speed ${state.speed.toFixed(0)}  chunks ${chunks.loadedCount} (+${chunks.pendingCount})  input ${input.source}` +
      (controls.hover ? '  HOVER' : '') + (state.scraping ? '  SCRAPING' : '');
  }
}
renderer.setAnimationLoop(frame);

if (probe) {
  // Handles for automated checks and for poking at the game from the console.
  Object.assign(window, { game: { state, chunks, renderer, camera, flyby } });
}
