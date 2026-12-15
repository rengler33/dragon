import { buildChunkData } from './chunkData';

// Builds terrain and forest geometry off the main thread, so flying stays smooth while new land streams in.
self.onmessage = (e: MessageEvent<{ cx: number; cz: number }>) => {
  const data = buildChunkData(e.data.cx, e.data.cz);
  (self as unknown as Worker).postMessage(data, [
    data.positions.buffer, data.normals.buffer, data.colors.buffer, data.surfaces.buffer,
    data.treePositions.buffer, data.treeNormals.buffer, data.treeColors.buffer,
  ]);
};
