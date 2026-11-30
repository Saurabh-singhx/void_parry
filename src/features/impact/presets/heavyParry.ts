import type { HitPreset } from './types.ts';

export const heavyParryPreset: HitPreset = {
  id: 'heavyParry',
  frameStyle: 'heavy_parry', shake: 0.48, cameraPushIn: true, cameraOrbitSnap: false, bursts: [{ colorHex: 0xffffff, count: 28, speed: 15, scale: 1.6 }, { colorHex: 0xff6e30, count: 16, speed: 11, scale: 1.3 }],
};
