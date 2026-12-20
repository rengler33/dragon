// Measures what the game costs to run, as a stand-in for battery drain on a tablet.
//
// It plays the built game (dist/) in headless Chrome at an iPad's resolution, flies
// fixed routes, and reports for each one:
//   - cpu:   CPU seconds used per second of play, by every browser process (main thread, workers, GPU process)
//   - gpu:   GPU seconds used per second of play by the browser alone, as macOS accounts it. It barely moves
//            with the load, so it is no measure of the work done: use the gpu watts from a --draws 4 run
//   - watts: CPU, GPU and memory power of this Mac's chip above idle, read by `macmon` (brew install macmon).
//            This is the whole machine, so other programs make it noisy. The two figures above are not.
//   - what the GPU was asked to draw: pixels, draw calls and triangles per frame
//   - frame pacing, to show that play stayed smooth
//
//   pnpm build && node scripts/power.mjs                 every route, 30 s each
//   node scripts/power.mjs --only home,forest --seconds 20
//   node scripts/power.mjs --dist /path/to/other/build --json before.json
//   node scripts/power.mjs --compare before.json after.json
//   node scripts/power.mjs --draws 4 --json after-gpu.json      the run to read gpu watts from: see `draws` below
//   node scripts/power.mjs --query pr=2                         at two drawn pixels to the CSS pixel, as it was before
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i < 0 ? fallback : args[i + 1];
};
const has = name => args.includes('--' + name);
if (has('help')) {
  // The notes at the top of this file, and each option's own note.
  const source = readFileSync(new URL(import.meta.url), 'utf8').split('\n');
  console.log(source.slice(0, source.findIndex(l => !l.startsWith('//'))).map(l => l.slice(3)).join('\n'));
  console.log('\nOptions: --dist <folder> --only <routes> --seconds <n> --warmup <n> --idle <n> --device ipad|iphone|tv\n' +
    '  --draws <n> --query <url query> --json <file> --label <text> --compare <before.json> <after.json>\n' +
    '  --shots <folder> --still "x,y,z,tx,ty,tz" --profile <folder> --eval <js> --report <js|@file> --uncapped');
  process.exit(0);
}

const DEVICES = {
  // CSS size, and the browser's pixels per CSS pixel.
  ipad: { width: 1180, height: 820, scale: 2 },      // iPad Air 11"
  iphone: { width: 852, height: 393, scale: 3 },     // iPhone 15/16, landscape
  tv: { width: 1920, height: 1080, scale: 1 },
};

/**
 * Routes. `keys` are held in turn as [code, seconds]; '' means hands off.
 * The pattern repeats until the time is up.
 */
const ROUTES = {
  home: { about: 'Straight over the home meadow and castle, hands off', query: '' },
  weave: { about: 'Fast travel from home, weaving left and right', query: '',
    keys: [['Space+ArrowRight', 2], ['Space', 3], ['Space+ArrowLeft', 2], ['Space', 3]] },
  forest: { about: 'Low over Redwood Creek', query: 'x=-12000&z=790&y=76' },
  sea: { about: 'Out over the water at Tideweave Village', query: 'x=-28000&z=33075&y=68' },
  night: { about: 'Lantern River at midnight', query: 'x=0&z=-3220&y=96&hour=0' },
  snow: { about: 'Blue Glacier, with snow falling', query: 'x=-12000&z=-15190&y=106' },
  hover: { about: 'Hovering in place over home', query: '', keys: [['KeyH', 1000]] },
  chooser: { about: 'Sitting in the dragon chooser', query: '', press: 'KeyC' },
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
const mean = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
const quantile = (list, q) => {
  if (!list.length) return 0;
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};

if (has('compare')) {
  const i = args.indexOf('--compare');
  compare(JSON.parse(readFileSync(args[i + 1], 'utf8')), JSON.parse(readFileSync(args[i + 2], 'utf8')));
  process.exit(0);
}

const dist = resolve(flag('dist', 'dist'));
if (!existsSync(join(dist, 'index.html'))) {
  console.error(`No build at ${dist}. Run "pnpm build" first.`);
  process.exit(1);
}
const seconds = Number(flag('seconds', 30));
const warmup = Number(flag('warmup', 12));
const idleSeconds = Number(flag('idle', 6));
const device = DEVICES[flag('device', 'ipad')];
const extraQuery = flag('query', '');
const names = (flag('only', Object.keys(ROUTES).join(','))).split(',');
const shots = flag('shots', '');
const profileDir = flag('profile', '');
/** Draw as fast as possible, not at 60 a second. The graphics chip then runs flat out, so its watts divided by the frame rate is the energy one frame costs. */
const uncapped = has('uncapped');
/**
 * Draw every frame this many times. At 60 frames a second a Mac's graphics chip is nearly idle, and its
 * watts drown in noise. A tablet's chip is around a quarter of the size, so 4 loads the Mac about as a
 * tablet is loaded, and the gpu watts then follow the work asked of it closely enough to compare builds.
 * The cpu figures are inflated by the extra draw calls: read those from a run without this.
 */
const draws = Number(flag('draws', 1));
/** JavaScript to run in the page once it has loaded, for trying something out without a rebuild. */
const tweak = (draws > 1 ? `(() => { const r = game.renderer, once = r.render.bind(r); r.render = (s, c) => { for (let i = 0; i < ${draws}; i++) once(s, c); }; })();` : '') + flag('eval', '');
/** With --shots: "x,y,z,tx,ty,tz" stops the game and takes the picture from x,y,z looking at tx,ty,tz. */
const still = flag('still', '');
/** JavaScript (or @file) to run when the measured stretch ends; what it returns is printed. */
const report = flag('report', '');

// ---- A static server for the build -------------------------------------------------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.css': 'text/css' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  let file = join(dist, path);
  if (!file.startsWith(dist) || !existsSync(file)) { res.writeHead(404).end(); return; }
  if (statSync(file).isDirectory()) file = join(file, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

// ---- Chrome ------------------------------------------------------------------------
const profile = mkdtempSync(join(tmpdir(), 'dragon-power-'));
const debugPort = 9400 + Math.floor(Math.random() * 500);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${debugPort}`, `--window-size=${device.width},${device.height}`,
  '--hide-scrollbars', '--use-angle=metal', '--enable-gpu', '--no-first-run', '--mute-audio',
  // A window nobody is looking at would otherwise be slowed down.
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  ...(uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
  `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });

// ---- Power readings ----------------------------------------------------------------
const power = [];
let macmon = null;
if (spawnSync('which', ['macmon']).status === 0) {
  macmon = spawn('macmon', ['pipe', '-i', '200'], { stdio: ['ignore', 'pipe', 'ignore'] });
  let buffer = '';
  macmon.stdout.on('data', chunk => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      try {
        const s = JSON.parse(buffer.slice(0, end));
        power.push({ at: performance.now(), cpu: s.cpu_power, gpu: s.gpu_power, ram: s.ram_power ?? 0,
          gpuBusy: s.gpu_usage?.[1] ?? 0, gpuMhz: s.gpu_usage?.[0] ?? 0 });
      } catch { /* A partial line. */ }
      buffer = buffer.slice(end + 1);
    }
  });
} else {
  console.error('macmon is not installed, so watts will be missing. brew install macmon');
}
const watts = (from, to) => {
  const window = power.filter(s => s.at >= from && s.at <= to);
  // The median shrugs off a burst from some other program on this Mac.
  return { cpu: quantile(window.map(s => s.cpu), 0.5), gpu: quantile(window.map(s => s.gpu), 0.5),
    ram: quantile(window.map(s => s.ram), 0.5), cpuMean: mean(window.map(s => s.cpu)), gpuMean: mean(window.map(s => s.gpu)),
    gpuBusy: mean(window.map(s => s.gpuBusy)), gpuMhz: mean(window.map(s => s.gpuMhz)) };
};

/** Time the graphics chip has spent on one process's work, from the macOS graphics driver's own accounts. */
function gpuSeconds(pid) {
  const listing = spawnSync('ioreg', ['-r', '-c', 'IOGPUDeviceUserClient', '-w', '0'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout ?? '';
  let total = 0;
  for (const client of listing.split('+-o ')) {
    if (!new RegExp(`"IOUserClientCreator" = "pid ${pid},`).test(client)) continue;
    for (const m of client.matchAll(/"accumulatedGPUTime"=(\d+)/g)) total += Number(m[1]) / 1e9;
  }
  return total;
}

const results = [];
try {
  let version;
  for (let i = 0; i < 60 && !version; i++) {
    await sleep(200);
    try { version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json(); } catch { /* Not up yet. */ }
  }
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  const logs = [];
  const workers = new Set();
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d.result ?? { error: d.error }); waiting.delete(d.id); }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map(a => a.value ?? a.description).join(' '));
    if (d.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text));
    if (d.method === 'Target.attachedToTarget' && d.params.targetInfo.type === 'worker') workers.add(d.params.sessionId);
    if (d.method === 'Target.detachedFromTarget') workers.delete(d.params.sessionId);
  };
  const send = (method, params = {}, sessionId) => new Promise(r => {
    waiting.set(++id, r);
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  const cpuTimes = async () => {
    const { processInfo } = await send('SystemInfo.getProcessInfo');
    const out = { renderer: 0, gpu: 0, browser: 0, other: 0, gpuTime: 0 };
    for (const p of processInfo) {
      const type = p.type.toLowerCase();
      out[type in out ? type : 'other'] += p.cpuTime;
      if (type === 'gpu') out.gpuTime = gpuSeconds(p.id);
    }
    return out;
  };

  for (const name of names) {
    const route = ROUTES[name];
    if (!route) throw new Error(`No route called ${name}. Routes: ${Object.keys(ROUTES).join(', ')}`);
    // A fresh tab each time, so one route's leftovers can't weigh on the next.
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    await page('Runtime.enable');
    await page('Page.enable');
    await page('Performance.enable');
    await page('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    await page('Emulation.setDeviceMetricsOverride', { width: device.width, height: device.height, deviceScaleFactor: device.scale, mobile: true });
    await page('Emulation.setTouchEmulationEnabled', { enabled: true });
    const evaluate = async expression => (await page('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
    const metrics = async () => Object.fromEntries((await page('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));

    await sleep(1500);
    const idleFrom = performance.now();
    await sleep(idleSeconds * 1000);
    const idle = watts(idleFrom, performance.now());

    const query = ['probe', route.query, extraQuery].filter(Boolean).join('&');
    await page('Page.navigate', { url: `${origin}/?${query}` });
    const held = new Set();
    const hold = async codes => {
      for (const code of held) if (!codes.includes(code)) { await page('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code }); held.delete(code); }
      for (const code of codes) if (!held.has(code)) { await page('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code }); held.add(code); }
    };
    // Steering runs through the warm-up too, so the measured stretch starts in full flow.
    let flying = true;
    const pilot = (async () => {
      await sleep(1500);
      if (route.press) {
        await page('Input.dispatchKeyEvent', { type: 'keyDown', code: route.press, key: route.press });
        await page('Input.dispatchKeyEvent', { type: 'keyUp', code: route.press, key: route.press });
      }
      for (let k = 0; flying && route.keys; k = (k + 1) % route.keys.length) {
        const [codes, time] = route.keys[k];
        await hold(codes ? codes.split('+') : []);
        for (let waited = 0; flying && waited < time * 1000; waited += 100) await sleep(100);
      }
      await hold([]);
    })();
    if (tweak) { await sleep(2500); await evaluate(tweak); }
    await sleep(warmup * 1000);

    if (profileDir) {
      for (const s of [sessionId, ...workers]) { await send('Profiler.enable', {}, s); await send('Profiler.start', {}, s); }
    }
    await evaluate(`(() => {
      const rec = window.__rec = { times: [], calls: 0, triangles: 0, frames: 0, done: false };
      const info = window.game.renderer.info.render;
      const loop = now => {
        if (rec.done) return;
        rec.times.push(now); rec.calls += info.calls; rec.triangles += info.triangles; rec.frames++;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    })()`);
    const from = performance.now(), cpu0 = await cpuTimes(), main0 = await metrics();
    await sleep(seconds * 1000);
    const cpu1 = await cpuTimes(), main1 = await metrics(), to = performance.now();
    const rec = JSON.parse(await evaluate(`(() => {
      const rec = window.__rec; rec.done = true;
      const g = window.game, gl = g.renderer.getContext(), c = g.renderer.domElement;
      return JSON.stringify({ ...rec, width: c.width, height: c.height, samples: gl.getParameter(gl.SAMPLES),
        chunks: g.chunks.loadedCount, x: g.state.x, z: g.state.z, y: g.state.y });
    })()`));
    if (profileDir) {
      let k = 0;
      for (const s of [sessionId, ...workers]) {
        const { profile: p } = await send('Profiler.stop', {}, s);
        if (p) writeFileSync(join(profileDir, `${name}-${s === sessionId ? 'main' : 'worker' + k++}.cpuprofile`), JSON.stringify(p));
      }
    }
    if (report) console.log(await evaluate(report.startsWith('@') ? readFileSync(report.slice(1), 'utf8') : report));
    flying = false;
    await pilot;
    if (shots) {
      // A fixed viewpoint, with the game stopped, gives pictures that can be laid over each other.
      if (still) {
        await evaluate(`(() => {
          const g = window.game, [x, y, z, tx, ty, tz] = [${still}], scene = g.chunks.group.parent;
          g.renderer.setAnimationLoop(null);
          g.camera.position.set(x, y, z);
          g.camera.lookAt(tx, ty, tz);
          g.camera.updateMatrixWorld();
          for (let k = 0; k < 3; k++) {
            g.chunks.detail?.(g.camera.position, g.renderer.domElement.clientHeight / (2 * Math.tan(g.camera.fov * Math.PI / 360)), g.renderer.getPixelRatio(), scene.fog);
            g.chunks.send?.(g.renderer);
            g.renderer.render(scene, g.camera);
          }
        })()`);
        await sleep(400);
      }
      const { data } = await page('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(shots, name + '.png'), Buffer.from(data, 'base64'));
    }
    await send('Target.closeTarget', { targetId });

    const wall = (to - from) / 1000;
    const gaps = rec.times.slice(1).map((t, i) => t - rec.times[i]);
    const busy = watts(from, to);
    const frames = Math.max(1, rec.frames);
    const per = (a, b, key) => (b[key] - a[key]) / wall;
    const result = {
      name, about: route.about,
      cpu: {
        total: per(cpu0, cpu1, 'renderer') + per(cpu0, cpu1, 'gpu') + per(cpu0, cpu1, 'browser') + per(cpu0, cpu1, 'other'),
        renderer: per(cpu0, cpu1, 'renderer'), gpuProcess: per(cpu0, cpu1, 'gpu'), browser: per(cpu0, cpu1, 'browser'),
        mainThread: per(main0, main1, 'TaskDuration'), script: per(main0, main1, 'ScriptDuration'),
      },
      gpuTime: per(cpu0, cpu1, 'gpuTime'),
      watts: macmon ? {
        cpu: busy.cpu - idle.cpu, gpu: busy.gpu - idle.gpu, ram: busy.ram - idle.ram,
        total: busy.cpu + busy.gpu + busy.ram - idle.cpu - idle.gpu - idle.ram,
        idle: idle.cpu + idle.gpu + idle.ram,
      } : null,
      // The share of this Mac's graphics chip in use, counted as if it ran at full clock speed the whole time.
      gpuLoad: macmon ? busy.gpuBusy - idle.gpuBusy : null,
      gpuMhz: busy.gpuMhz,
      gpu: {
        pixels: rec.width * rec.height, samples: rec.samples, size: `${rec.width}x${rec.height}`,
        calls: rec.calls / frames, triangles: rec.triangles / frames,
        pixelsPerSecond: rec.width * rec.height * rec.frames / wall,
        trianglesPerSecond: rec.triangles / wall,
      },
      frames: {
        fps: rec.frames / wall, median: quantile(gaps, 0.5), p99: quantile(gaps, 0.99), worst: Math.max(0, ...gaps),
        over25: gaps.filter(g => g > 25).length,
      },
      end: { x: rec.x, y: rec.y, z: rec.z, chunks: rec.chunks },
    };
    // Per frame, which is what to compare when the frame rate is uncapped.
    result.perFrame = {
      gpuMillijoules: result.watts ? 1000 * result.watts.gpu / result.frames.fps : null,
      // Milliseconds of this Mac's whole graphics chip at full clock.
      gpuMs: result.gpuLoad === null ? null : 1000 * result.gpuLoad / result.frames.fps,
      mainThreadMs: 1000 * result.cpu.mainThread / result.frames.fps,
      cpuMs: 1000 * result.cpu.total / result.frames.fps,
    };
    results.push(result);
    console.log(line(result));
  }
  if (logs.length) console.log('Page errors:\n' + [...new Set(logs)].join('\n'));
  ws.close();
} finally {
  chrome.kill();
  macmon?.kill();
  server.close();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}

const out = { label: flag('label', ''), device, seconds, dist, at: new Date().toISOString(), results };
if (flag('json', '')) writeFileSync(flag('json'), JSON.stringify(out, null, 1));

function line(r) {
  const w = r.watts;
  return `${r.name.padEnd(8)} cpu ${r.cpu.total.toFixed(3)} s/s (main ${r.cpu.mainThread.toFixed(3)}, renderer ${r.cpu.renderer.toFixed(3)}, gpu proc ${r.cpu.gpuProcess.toFixed(3)})` +
    `  gpu ${r.gpuTime.toFixed(3)} s/s` +
    (w ? `  watts ${w.total.toFixed(2)} (cpu ${w.cpu.toFixed(2)}, gpu ${w.gpu.toFixed(2)}, idle ${w.idle.toFixed(2)})` : '') +
    `  ${r.gpu.size} x${r.gpu.samples}  calls ${r.gpu.calls.toFixed(0)}  tris ${(r.gpu.triangles / 1000).toFixed(0)}k` +
    `  gpu load ${(100 * r.gpuLoad).toFixed(1)}% @${r.gpuMhz.toFixed(0)}MHz` +
    (uncapped ? `  PER FRAME gpu ${r.perFrame.gpuMs?.toFixed(3)} ms ${r.perFrame.gpuMillijoules?.toFixed(1)} mJ, main ${r.perFrame.mainThreadMs.toFixed(2)} ms, cpu ${r.perFrame.cpuMs.toFixed(2)} ms` : '') +
    `  fps ${r.frames.fps.toFixed(1)}  p99 ${r.frames.p99.toFixed(1)} ms  worst ${r.frames.worst.toFixed(0)} ms  >25ms ${r.frames.over25}`;
}

function compare(before, after) {
  const pct = (a, b) => a ? ((b / a - 1) * 100).toFixed(0).padStart(4) + '%' : '    –';
  console.log(`before: ${before.label || before.dist}\nafter:  ${after.label || after.dist}\n`);
  console.log('route     cpu s/s           gpu watts         pixels/s  triangles/s   fps          worst frame');
  const sums = { cpuA: 0, cpuB: 0, wA: 0, wB: 0 };
  for (const a of before.results) {
    const b = after.results.find(r => r.name === a.name);
    if (!b) continue;
    sums.cpuA += a.cpu.total; sums.cpuB += b.cpu.total;
    if (a.watts && b.watts) { sums.wA += a.watts.gpu; sums.wB += b.watts.gpu; }
    console.log(`${a.name.padEnd(8)}  ${a.cpu.total.toFixed(2)} → ${b.cpu.total.toFixed(2)} ${pct(a.cpu.total, b.cpu.total)}` +
      (a.watts && b.watts ? `  ${a.watts.gpu.toFixed(2)} → ${b.watts.gpu.toFixed(2)} ${pct(a.watts.gpu, b.watts.gpu)}` : '  '.padEnd(19)) +
      `  ${pct(a.gpu.pixelsPerSecond, b.gpu.pixelsPerSecond)}     ${pct(a.gpu.trianglesPerSecond, b.gpu.trianglesPerSecond)}` +
      `         ${a.frames.fps.toFixed(0)} → ${b.frames.fps.toFixed(0)}      ${a.frames.worst.toFixed(0)} → ${b.frames.worst.toFixed(0)} ms`);
  }
  console.log(`\n${'all'.padEnd(8)}  ${sums.cpuA.toFixed(2)} → ${sums.cpuB.toFixed(2)} ${pct(sums.cpuA, sums.cpuB)}` +
    (sums.wA ? `  ${sums.wA.toFixed(2)} → ${sums.wB.toFixed(2)} ${pct(sums.wA, sums.wB)}` : ''));
}
