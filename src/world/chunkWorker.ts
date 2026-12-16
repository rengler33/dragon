import { buildChunk, transferables } from './chunkBuild';

// Builds each chunk's ground, forest, buildings and waterfalls off the main thread, so flying stays smooth while new land streams in.
self.onmessage = (e: MessageEvent<{ cx: number; cz: number }>) => {
  const chunk = buildChunk(e.data.cx, e.data.cz);
  (self as unknown as Worker).postMessage(chunk, transferables(chunk));
};
