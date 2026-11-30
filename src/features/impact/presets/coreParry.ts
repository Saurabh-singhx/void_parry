import type { HitPreset } from './types.ts';

export const coreParryPreset: HitPreset = {
  id: 'coreParry',
  frameStyle: 'core_parry', shake: 0.32, cameraPushIn: true, cameraOrbitSnap: true, bursts: [{ colorHex: 0xffd600, count: 32, speed: 16, scale: 1.45 }, { colorHex: 0xffffff, count: 14, speed: 12, scale: 1.1 }],
};
