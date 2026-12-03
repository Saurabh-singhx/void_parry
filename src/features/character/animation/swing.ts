import { clamp } from '@core/math/angles.ts';
import type { SwingType } from '@shared/types.ts';
import { CHARACTER_CONFIG } from '../config.ts';
import { getSwingDefinition } from './swings.registry.ts';

export interface SwingPlaybackSpec {
  clipName: string;
  timeScale: number;
  startTimeSec: number;
  contactTimeSec: number;
  activeEndSec: number;
  followDurationMs: number;
  twoHanded: boolean;
  leftHanded: boolean;
}

const MAX_WINDUP_TIMESCALE = 3.2;

export function computeSwingPlayback(
  swingType: SwingType,
  windupMs: number,
  clipDurationSec: number,
  isWhiff: boolean,
): SwingPlaybackSpec {
  const def = getSwingDefinition(isWhiff ? 'parry_1' : swingType);
  const contactTimeSec = clipDurationSec * def.contactFraction;
  const activeEndSec = clipDurationSec * def.activeEndFraction;

  if (isWhiff) {
    return {
      clipName: 'parry_1',
      timeScale: clamp(activeEndSec / 0.38, 1.5, 4.2),
      startTimeSec: Math.max(0, contactTimeSec - 0.18),
      contactTimeSec,
      activeEndSec,
      followDurationMs: 380,
      twoHanded: true,
      leftHanded: false,
    };
  }

  const clampedWindupSec =
    clamp(windupMs, CHARACTER_CONFIG.animation.minWindupMs, CHARACTER_CONFIG.animation.maxWindupMs) /
    1000;
  const maxWindupScale = def.maxWindupTimeScale ?? MAX_WINDUP_TIMESCALE;
  const idealTimeScale = contactTimeSec / clampedWindupSec;

  if (idealTimeScale <= maxWindupScale) {
    return {
      clipName: def.clipName,
      timeScale: clamp(idealTimeScale, 1.0, maxWindupScale),
      startTimeSec: 0,
      contactTimeSec,
      activeEndSec,
      followDurationMs: def.followDurationMs,
      twoHanded: def.twoHanded,
      leftHanded: Boolean(def.leftHanded),
    };
  }

  // Short parry wind-up: enter right into the active wind-up so bat hits exact contact pose on impact
  const timeScale = maxWindupScale;
  const startTimeSec = Math.max(0, contactTimeSec - clampedWindupSec * timeScale);
  return {
    clipName: def.clipName,
    timeScale,
    startTimeSec,
    contactTimeSec,
    activeEndSec,
    followDurationMs: def.followDurationMs,
    twoHanded: def.twoHanded,
    leftHanded: Boolean(def.leftHanded),
  };
}
