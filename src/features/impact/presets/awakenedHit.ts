import type { HitPreset } from './types.ts';

export const awakenedHitPreset: HitPreset = {
  id: 'awakenedHit',
  frameStyle: 'awakened_hit', shake: 0.3, cameraPushIn: true, cameraOrbitSnap: false, bursts: [{ colorHex: 0xffffff, count: 24, speed: 14, scale: 1.35 }, { colorHex: 0x151822, count: 18, speed: 9, scale: 1.8 }],
};
