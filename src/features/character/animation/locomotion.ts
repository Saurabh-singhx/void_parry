import * as THREE from 'three';
import { clamp } from '@core/math/angles.ts';
import { CHARACTER_CONFIG } from '../config.ts';

export interface LocomotionWeights {
  idle: number;
  walk_f: number;
  walk_b: number;
  walk_l: number;
  walk_r: number;
  timeScale: number;
}

/**
 * Strips horizontal (X and Z) root translation from hip position tracks while preserving
 * vertical (Y) pelvic bob so code moves the character cleanly with zero root-motion drift.
 */
export function stripHorizontalHipTranslation(
  clip: THREE.AnimationClip,
  hipBoneNames: readonly string[] = CHARACTER_CONFIG.bones.hips,
  anchorX?: number,
  anchorZ?: number,
): THREE.AnimationClip {
  const lowerSet = new Set(hipBoneNames.map((n) => n.toLowerCase()));
  const tracks = clip.tracks.map((track) => {
    const parts = track.name.split('.');
    const bone = (parts[0] ?? '').toLowerCase();
    const prop = (parts[1] ?? '').toLowerCase();
    if (prop !== 'position' || !lowerSet.has(bone)) return track;

    const cloned = track.clone();
    const values = cloned.values;
    if (values.length >= 3) {
      const restX = anchorX ?? values[0] ?? 0;
      const restZ = anchorZ ?? values[2] ?? 0;
      for (let i = 0; i < values.length; i += 3) {
        values[i] = restX;
        values[i + 2] = restZ;
      }
    }
    return cloned;
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/**
 * Computes continuous 4-way directional weights + idle weight from world velocity
 * projected into the character's local frame (0 rad = facing -Z).
 */
export function computeLocomotionWeights(
  velX: number,
  velZ: number,
  facingRad: number,
  maxSpeedMps: number = CHARACTER_CONFIG.locomotion.maxMoveSpeedMps,
  clipNaturalSpeedMps: number = CHARACTER_CONFIG.locomotion.clipNaturalSpeedMps,
): LocomotionWeights {
  const actualSpeed = Math.hypot(velX, velZ);
  const speedRatio = clamp(actualSpeed / Math.max(0.001, maxSpeedMps), 0, 1);

  if (speedRatio < 0.02) {
    return { idle: 1, walk_f: 0, walk_b: 0, walk_l: 0, walk_r: 0, timeScale: 1 };
  }

  const cosF = Math.cos(facingRad);
  const sinF = Math.sin(facingRad);
  const localX = velX * cosF + velZ * sinF;
  const localZ = -velX * sinF + velZ * cosF;

  // Forward is localZ < 0 (-Z); right is localX > 0 (+X)
  const rawF = Math.max(0, -localZ);
  const rawB = Math.max(0, localZ);
  const rawL = Math.max(0, -localX);
  const rawR = Math.max(0, localX);
  const sum = rawF + rawB + rawL + rawR || 1;

  const timeScale = clamp(
    actualSpeed / Math.max(0.001, clipNaturalSpeedMps),
    CHARACTER_CONFIG.locomotion.minTimeScale,
    CHARACTER_CONFIG.locomotion.maxTimeScale,
  );

  return {
    idle: 1 - speedRatio,
    walk_f: (rawF / sum) * speedRatio,
    walk_b: (rawB / sum) * speedRatio,
    walk_l: (rawL / sum) * speedRatio,
    walk_r: (rawR / sum) * speedRatio,
    timeScale,
  };
}

/**
 * Phase-locked 4-way locomotion blend controller.
 * Keeps walk_f, walk_b, walk_l, and walk_r strictly in phase during diagonal/direction changes
 * and scales playback speed by `actualSpeed / clipNaturalSpeed` to eliminate foot sliding.
 */
export class LocomotionBlender {
  private readonly actions: Partial<Record<'idle' | 'walk_f' | 'walk_b' | 'walk_l' | 'walk_r', THREE.AnimationAction>> = {};
  private readonly currentWeights: LocomotionWeights = {
    idle: 1,
    walk_f: 0,
    walk_b: 0,
    walk_l: 0,
    walk_r: 0,
    timeScale: 1,
  };
  private cyclePhase = 0;
  private baseWalkDurationSec = 0.72;

  public bind(actionMap: Map<string, THREE.AnimationAction>): void {
    const keys = ['idle', 'walk_f', 'walk_b', 'walk_l', 'walk_r'] as const;
    for (const k of keys) {
      const a = actionMap.get(k);
      if (!a) continue;
      a.reset();
      a.setLoop(THREE.LoopRepeat, Infinity);
      a.setEffectiveWeight(k === 'idle' ? 1 : 0);
      a.setEffectiveTimeScale(1);
      a.play();
      this.actions[k] = a;
    }
    const wf = this.actions.walk_f;
    if (wf) this.baseWalkDurationSec = Math.max(0.1, wf.getClip().duration);
    this.cyclePhase = 0;
  }

  public getWeights(): Readonly<LocomotionWeights> {
    return this.currentWeights;
  }

  public reset(): void {
    this.currentWeights.idle = 1;
    this.currentWeights.walk_f = 0;
    this.currentWeights.walk_b = 0;
    this.currentWeights.walk_l = 0;
    this.currentWeights.walk_r = 0;
    this.currentWeights.timeScale = 1;
    this.cyclePhase = 0;
    if (this.actions.idle) {
      this.actions.idle.reset();
      this.actions.idle.setEffectiveWeight(1);
      this.actions.idle.setEffectiveTimeScale(1);
      this.actions.idle.play();
    }
    for (const k of ['walk_f', 'walk_b', 'walk_l', 'walk_r'] as const) {
      const act = this.actions[k];
      if (!act) continue;
      act.reset();
      act.setEffectiveWeight(0);
      act.setEffectiveTimeScale(1);
      act.play();
    }
  }

  public update(dtSec: number, velX: number, velZ: number, facingRad: number, layerGain = 1): void {
    const target = computeLocomotionWeights(velX, velZ, facingRad);
    const alpha = Math.min(1, dtSec * CHARACTER_CONFIG.locomotion.weightBlendRate);
    const lerp = (a: number, b: number) => a + (b - a) * alpha;

    this.currentWeights.idle = lerp(this.currentWeights.idle, target.idle);
    this.currentWeights.walk_f = lerp(this.currentWeights.walk_f, target.walk_f);
    this.currentWeights.walk_b = lerp(this.currentWeights.walk_b, target.walk_b);
    this.currentWeights.walk_l = lerp(this.currentWeights.walk_l, target.walk_l);
    this.currentWeights.walk_r = lerp(this.currentWeights.walk_r, target.walk_r);
    this.currentWeights.timeScale = lerp(this.currentWeights.timeScale, target.timeScale);

    // Advance shared phase for all 4 walk clips so footfalls stay locked in phase across blends
    const walkWeightSum =
      this.currentWeights.walk_f +
      this.currentWeights.walk_b +
      this.currentWeights.walk_l +
      this.currentWeights.walk_r;
    if (walkWeightSum > 0.01) {
      this.cyclePhase =
        (this.cyclePhase + (dtSec * this.currentWeights.timeScale) / this.baseWalkDurationSec) % 1;
    }

    if (this.actions.idle) {
      this.actions.idle.setEffectiveWeight(this.currentWeights.idle * layerGain);
      this.actions.idle.setEffectiveTimeScale(1);
    }

    const walkKeys = ['walk_f', 'walk_b', 'walk_l', 'walk_r'] as const;
    for (const k of walkKeys) {
      const act = this.actions[k];
      if (!act) continue;
      act.setEffectiveWeight(this.currentWeights[k] * layerGain);
      // Sync exact normalized phase across all 4 directional clips
      act.setEffectiveTimeScale(this.currentWeights.timeScale);
      act.time = this.cyclePhase * act.getClip().duration;
    }
  }
}
