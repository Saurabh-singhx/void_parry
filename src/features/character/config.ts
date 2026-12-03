import type { MapId, TransformOffset } from '@shared/types.ts';

export interface AwakenedVisualTheme {
  primaryHex: number;
  secondaryHex: number;
  emissiveHex: number;
  eyeHex: number;
}

export const AWAKENED_THEME_BY_MAP: Record<MapId, AwakenedVisualTheme> = {
  void: {
    primaryHex: 0x00f0ff,
    secondaryHex: 0xa855f7,
    emissiveHex: 0x2088aa,
    eyeHex: 0xe0fbff,
  },
  rooftop: {
    primaryHex: 0xff2e93,
    secondaryHex: 0x00f0ff,
    emissiveHex: 0xb01e6e,
    eyeHex: 0xff9ad0,
  },
  desert: {
    primaryHex: 0xff8c24,
    secondaryHex: 0xffd600,
    emissiveHex: 0xc24914,
    eyeHex: 0xffe08a,
  },
  overpass: {
    primaryHex: 0x38bdf8,
    secondaryHex: 0xfacc15,
    emissiveHex: 0x1b74b8,
    eyeHex: 0xfef08a,
  },
  arctic: {
    primaryHex: 0x4effc6,
    secondaryHex: 0x7dd3fc,
    emissiveHex: 0x1a8f72,
    eyeHex: 0xc4fff0,
  },
};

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
    swingFadeOutSec: 0.2,
    minWindupMs: 50,
    maxWindupMs: 300,
    awakenedTransformMs: 800,
    enableLeftArmIK: false,
    batLeftGripLocal: [0, -0.05, 0] as [number, number, number],
  },
} as const;
