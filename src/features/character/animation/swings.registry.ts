import type { SwingType } from '@shared/types.ts';

export interface SwingDefinition {
  id: SwingType;
  clipName: string;
  /** Normalized contact frame inside Mixamo clip (0..1) where bat speed peaks */
  contactFraction: number;
  /** Normalized end of active follow-through (0..1), trimming idle return tail */
  activeEndFraction: number;
  /** Target real-time follow-through duration (ms) so the swing finishes cleanly before the next object */
  followDurationMs: number;
  /** Optional cap on windup playback speed so long clips don't rush into contact */
  maxWindupTimeScale?: number;
  twoHanded: boolean;
  /** True when the swing is mirrored and wielded primarily by LeftHand */
  leftHanded?: boolean;
}

export const SWING_REGISTRY: Record<SwingType, SwingDefinition> = {
  parry_1: {
    id: 'parry_1',
    clipName: 'parry_1',
    contactFraction: 0.48,
    activeEndFraction: 0.90,
    followDurationMs: 360,
    twoHanded: true,
  },
  parry_2: {
    id: 'parry_2',
    clipName: 'parry_2',
    contactFraction: 0.48,
    activeEndFraction: 0.90,
    followDurationMs: 360,
    twoHanded: true,
    leftHanded: true,
  },
  parry_3: {
    id: 'parry_3',
    clipName: 'parry_3',
    contactFraction: 0.36,
    activeEndFraction: 0.90,
    followDurationMs: 370,
    twoHanded: true,
  },
};

export function getSwingDefinition(type: SwingType): SwingDefinition {
  return SWING_REGISTRY[type];
}
