import { mkdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { crc32, deflateSync } from 'node:zlib';

const usage = `pnpm map [minutes]   e.g. pnpm map 15
pnpm map --km <km>   e.g. pnpm map --km 50
Distance is from spawn to each edge. Default: 15 minutes at cruise speed.
Writes a north-up terrain PNG to maps/.`;
const tile = 50;

if (isMainThread) {
  const args = process.argv.slice(2);
  if (args[0] === '--help' || args[0] === '-h') {
    console.log(usage);
    process.exit(0);
  }
  const km = args[0] === '--km';
  const value = Number(km ? args[1] : args[0] ?? 15);
  if (args.length > (km ? 2 : 1) || !Number.isFinite(value) || value <= 0) {
    console.error(usage);
    process.exit(1);
  }

  // Compile the same TypeScript as the game, without running its PWA build.
  const { build } = await import('vite');
  const result = await build({
    configFile: false, logLevel: 'error',
    build: { write: false, lib: { entry: 'scripts/map-source.ts', formats: ['es'] } },
  });
  const { code } = (Array.isArray(result) ? result[0] : result).output[0];
  const source = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const { FLIGHT } = await import(source);
  const radius = value * (km ? 1000 : FLIGHT.cruiseSpeed * 60);
  if (!Number.isFinite(radius) || radius > 1e9) throw Error('Map radius exceeds coordinate range.');
  // Bound memory for long flights. Keep the requested extent exact by
  // adjusting metres per pixel, with an even tile count centred on spawn.
  const size = Math.min(8100, Math.max(500, Math.ceil(radius / 1000) * 100));
  const step = 2 * radius / size;
  const file = resolve('maps', 'dragon-' + value + (km ? 'km' : 'min') + '.png');
  console.log(`Rendering ${radius / 1000} km in each direction, ${size} × ${size} pixels`);
  const buffer = new SharedArrayBuffer(size * (1 + 3 * size));
  const rows = size / tile;
  const threads = Math.min(12, availableParallelism(), rows);
  let done = 0;
  await Promise.all(Array.from({ length: threads }, (_, index) => new Promise((ok, fail) => {
    const worker = new Worker(new URL(import.meta.url), {
      workerData: { source, buffer, size, step, threads, index },
    });
    worker.on('message', () => {
      const previous = Math.floor(done * 10 / rows);
      const current = Math.floor(++done * 10 / rows);
      if (current > previous) console.log(current * 10 + '%');
    });
    worker.on('error', fail);
    worker.on('exit', status => status ? fail(Error('Map worker exited ' + status)) : ok());
  })));
  await mkdir('maps', { recursive: true });
  await writeFile(file, png(size, Buffer.from(buffer)));
  console.log(file);
} else {
  const { source, buffer, size, step, threads, index } = workerData;
  const { renderTerrain } = await import(source);
  const data = new Uint8Array(buffer);
  const half = size / tile / 2;
  for (let row = index; row < half * 2; row += threads) {
    for (let col = 0; col < half * 2; col++) {
      const rgba = renderTerrain(col - half, row - half, tile, step);
      for (let y = 0; y < tile; y++) {
        let p = (row * tile + y) * (size * 3 + 1) + 1 + col * tile * 3;
        for (let i = y * tile * 4; i < (y + 1) * tile * 4; i += 4) {
          data[p++] = rgba[i];
          data[p++] = rgba[i + 1];
          data[p++] = rgba[i + 2];
        }
      }
    }
    // PNG Sub filter, right to left to preserve each previous pixel.
    for (let y = row * tile; y < (row + 1) * tile; y++) {
      const start = y * (size * 3 + 1);
      data[start] = 1;
      for (let k = start + size * 3; k > start + 3; k--) data[k] -= data[k - 3];
    }
    parentPort.postMessage(row);
  }
}

function png(size, pixels) {
  function uint(n) {
    const bytes = Buffer.alloc(4);
    bytes.writeUInt32BE(n);
    return bytes;
  }
  function chunk(name, payload = Buffer.alloc(0)) {
    const body = Buffer.concat([Buffer.from(name), payload]);
    return Buffer.concat([uint(payload.length), body, uint(crc32(body))]);
  }
  const header = Buffer.concat([uint(size), uint(size), Buffer.from([8, 2, 0, 0, 0])]);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)), chunk('IEND'),
  ]);
}
