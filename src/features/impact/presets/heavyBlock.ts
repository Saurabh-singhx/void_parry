import type { HitPreset } from './types.ts';

export const heavyBlockPreset: HitPreset = {
  id: 'heavyBlock',
  frameStyle: null, shake: 0.26, cameraPushIn: false, cameraOrbitSnap: false, bursts: [{ colorHex: 0xff9f1a, count: 20, speed: 10, scale: 1.2 }],
};
