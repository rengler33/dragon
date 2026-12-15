import { CHUNK_SIZE } from './chunkData';

// Fade to the sky half a chunk inside the streamed terrain. Large and
// moving landmarks add their own extent to this distance when loading.
export const VIEW_RADIUS_CHUNKS = 8;
export const VIEW_DISTANCE = (VIEW_RADIUS_CHUNKS - 0.5) * CHUNK_SIZE;
export const FOG_START = 0.23;
