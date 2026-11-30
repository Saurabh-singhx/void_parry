import type { HitPreset } from './types.ts';

export const missPreset: HitPreset = {
  id: 'miss',
  frameStyle: 'miss', frameDurationMs: 180, shake: 0.35, cameraPushIn: false, cameraOrbitSnap: false, bursts: [{ colorHex: 0xff2e4c, count: 18, speed: 9, scale: 1.1 }],
};
