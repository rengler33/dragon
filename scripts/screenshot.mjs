// Drives headless Chrome over the DevTools protocol: loads the game, holds keys, takes screenshots.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [,, url, outDir, ...steps] = process.argv; // steps: "name:keys:seconds" e.g. "turn:ArrowRight+Space:3"
const port = 9333;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${port}`, '--window-size=1920,1080', '--hide-scrollbars',
  '--use-angle=metal', '--enable-gpu', '--no-first-run', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'shoot-'))}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {}
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const waiting = new Map(); const logs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d.result ?? d.error); waiting.delete(d.id); }
    if (d.method === 'Runtime.consoleAPICalled') logs.push(d.params.type + ': ' + d.params.args.map((a) => a.value ?? a.description).join(' '));
    if (d.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text));
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await sleep(2500);
  const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.value;
  const shot = async (name) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, name + '.png'), Buffer.from(data, 'base64'));
    console.log(name, await evalJs(`document.getElementById('hud')?.textContent`));
  };
  for (const step of steps) {
    const [name, keys, secs] = step.split(':');
    const list = keys ? keys.split('+') : [];
    for (const code of list) await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code });
    await sleep(Number(secs) * 1000);
    await shot(name);
    for (const code of list) await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code });
  }
  console.log(logs.length ? logs.join('\n') : 'no console output');
  ws.close();
} finally { chrome.kill(); }
