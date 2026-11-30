import type { TransformOffset } from '@shared/types.ts';

export const CHARACTER_CONFIG = {
  models: {
    hero: './models/hero.glb',
    awakened: './models/awakened.glb',
    hat: './models/hat.glb',
    bat: './models/bat.glb',
  },
  proportions: {
    targetHeightM: 1.8,
    targetHatWidthM: 0.48,
    targetBatLengthM: 0.85,
  },
  useHat: false,
  addHelicalWireToBat: false,
  bones: {
    hips: ['mixamorigHips', 'Hips', 'hips'],
    head: ['mixamorigHead', 'Head', 'head'],
    spine: ['mixamorigSpine', 'Spine', 'spine'],
    chest: ['mixamorigChest', 'Chest', 'Spine2'],
    rightHand: ['mixamorigRightHand', 'RightHand', 'hand_r'],
    leftArm: ['mixamorigLeftArm', 'LeftUpperArm', 'upperarm_l'],
    leftForeArm: ['mixamorigLeftForeArm', 'LeftLowerArm', 'lowerarm_l'],
    leftHand: ['mixamorigLeftHand', 'LeftHand', 'hand_l'],
  },
  hatOffset: {
    position: [0, 0.135, 0.008],
    rotation: [0.16, 0, 0],
    scale: [1.14, 1.12, 1.14],
  } satisfies TransformOffset,
  batOffset: {
    position: [0.121, 0.071, -0.01],
    rotation: [-0.95, 0.0, -1.46],
    scale: [1, 1, 1],
  } satisfies TransformOffset,
  locomotion: {
    /** Natural forward/strafe walk speed of the clip at timeScale = 1 (m/s) */
    clipNaturalSpeedMps: 2.8,
    maxMoveSpeedMps: 5.2,
    accelMs: 120,
    stopMs: 100,
    turnDamping: 12.0,
    minTimeScale: 0.4,
    maxTimeScale: 2.2,
    weightBlendRate: 16.0,
  },
  animation: {
    crossfadeSec: 0.09,
    swingFadeInSec: 0.05,
    swingFadeOutSec: 0.15,
    minWindupMs: 50,
    maxWindupMs: 300,
    awakenedTransformMs: 800,
    enableLeftArmIK: false,
    batLeftGripLocal: [0, -0.05, 0] as [number, number, number],
  },
} as const;
