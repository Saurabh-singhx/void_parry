import type { HitPreset } from './types.ts';

export const parryPreset: HitPreset = {
  id: 'parry',
  frameStyle: 'parry', shake: 0.2, cameraPushIn: true, cameraOrbitSnap: false, bursts: [{ colorHex: 0x00f0ff, count: 22, speed: 13, scale: 1.15 }, { colorHex: 0xffffff, count: 12, speed: 10, scale: 0.9 }],
};
