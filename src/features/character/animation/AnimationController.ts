import * as THREE from 'three';
import type { SwingType } from '@shared/types.ts';
import { CHARACTER_CONFIG } from '../config.ts';
import { updateBatGrip } from './batGrip.ts';
import { solveLeftArmGripIK } from './ik.ts';
import { LocomotionBlender, type LocomotionWeights } from './locomotion.ts';
import { applyThreatLookAt } from './lookAt.ts';
import { REACTION_SPECS, type ReactionKind } from './reactions.ts';
import { computeSwingPlayback, type SwingPlaybackSpec } from './swing.ts';
import { getSwingDefinition } from './swings.registry.ts';

export type CharacterAnimState =
  | 'idle'
  | 'move'
  | 'swing'
  | 'parry_follow'
  | 'block_stagger'
  | 'miss_reaction'
  | 'whiff'
  | 'awaken'
  | 'defeat';

export interface RigAnimationBinding {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  headBone: THREE.Bone;
  spineBone: THREE.Bone | null;
  leftArmBone: THREE.Bone | null;
  leftForeArmBone: THREE.Bone | null;
  leftHandBone: THREE.Bone | null;
  rightHandBone: THREE.Bone;
  batAnchor: THREE.Group;
}

const LOCOMOTION_KEYS = new Set(['idle', 'walk_f', 'walk_b', 'walk_l', 'walk_r']);

export class AnimationController {
  private binding: RigAnimationBinding | null = null;
  private readonly locomotion = new LocomotionBlender();
  private overrideAction: THREE.AnimationAction | null = null;
  private fadingOutAction: THREE.AnimationAction | null = null;
  private activeSwingSpec: SwingPlaybackSpec | null = null;
  private activeSwingLeftHanded = false;
  private activeFollowDurationMs = REACTION_SPECS.parry_follow.durationMs;
  private animState: CharacterAnimState = 'idle';
  private stateElapsedMs = 0;
  private locomotionLayerGain = 1;
  private leftHandIkWeight = 0;

  public bind(binding: RigAnimationBinding): void {
    this.binding = binding;
    this.overrideAction = null;
    this.fadingOutAction = null;
    this.activeSwingSpec = null;
    this.activeSwingLeftHanded = false;
    this.animState = 'idle';
    this.stateElapsedMs = 0;
    this.locomotionLayerGain = 1;
    this.locomotion.bind(binding.actions);
    binding.mixer.update(0);
    updateBatGrip(binding.rightHandBone, binding.leftHandBone, binding.batAnchor);
  }

  public getState(): CharacterAnimState {
    return this.animState;
  }

  public getActiveOverrideClipName(): string | null {
    return this.overrideAction ? this.overrideAction.getClip().name : null;
  }

  public getLocomotionWeights(): Readonly<LocomotionWeights> {
    return this.locomotion.getWeights();
  }

  public isSwingActive(): boolean {
    return (
      this.animState === 'swing' ||
      this.animState === 'parry_follow' ||
      this.animState === 'block_stagger' ||
      this.animState === 'whiff'
    );
  }

  public startSwing(swingType: SwingType, windupMs: number, isWhiff: boolean): void {
    this.animState = isWhiff ? 'whiff' : 'swing';
    this.stateElapsedMs = 0;
    if (!this.binding) return;

    const def = getSwingDefinition(isWhiff ? 'parry_1' : swingType);
    const clipAction = this.binding.actions.get(def.clipName.toLowerCase());
    const duration = clipAction ? clipAction.getClip().duration : 1.67;
    const spec = computeSwingPlayback(swingType, windupMs, duration, isWhiff);
    this.activeSwingSpec = spec;
    this.activeSwingLeftHanded = spec.leftHanded;
    this.activeFollowDurationMs = spec.followDurationMs;

    const played = this.playOverride(spec.clipName, spec.startTimeSec, spec.timeScale);
    if (played && isWhiff) {
      this.activeFollowDurationMs = REACTION_SPECS.whiff.durationMs;
    }
  }

  public triggerReaction(kind: ReactionKind): void {
    const spec = REACTION_SPECS[kind];
    this.animState =
      kind === 'miss'
        ? 'miss_reaction'
        : kind === 'parry_follow'
          ? 'parry_follow'
          : kind === 'block_stagger'
            ? 'block_stagger'
            : kind;
    this.stateElapsedMs = 0;

    // Both parry follow-through and block keep the active parry_1/2/3 swing playing cleanly to completion!
    if ((kind === 'parry_follow' || kind === 'block_stagger') && this.overrideAction) {
      const clipDur = this.overrideAction.getClip().duration;
      const swingSpec = this.activeSwingSpec;
      const contactTime = swingSpec ? swingSpec.contactTimeSec : clipDur * 0.45;
      const activeEnd = swingSpec ? swingSpec.activeEndSec : clipDur * 0.9;
      const targetMs =
        kind === 'block_stagger'
          ? REACTION_SPECS.block_stagger.durationMs
          : (swingSpec?.followDurationMs ?? REACTION_SPECS.parry_follow.durationMs);
      this.activeFollowDurationMs = targetMs;

      if (this.overrideAction.time < contactTime - 0.04) {
        this.overrideAction.time = contactTime - 0.04;
      }
      const remainingSec = Math.max(0.12, activeEnd - this.overrideAction.time);
      const targetSec = targetMs / 1000;
      this.overrideAction.timeScale = Math.max(0.85, Math.min(3.8, remainingSec / targetSec));
      return;
    }

    this.activeSwingSpec = null;
    this.activeSwingLeftHanded = false;
    const clipAction = this.binding?.actions.get(spec.clipName.toLowerCase());
    const duration = clipAction ? clipAction.getClip().duration : 1.0;
    const targetSec = spec.durationMs / 1000;
    const timeScale = kind === 'defeat' ? 1 : Math.max(1.0, Math.min(4.0, duration / targetSec));
    this.playOverride(spec.clipName, 0, timeScale);
  }

  public reset(): void {
    this.animState = 'idle';
    this.stateElapsedMs = 0;
    this.activeSwingSpec = null;
    this.activeSwingLeftHanded = false;
    this.locomotionLayerGain = 1;
    this.leftHandIkWeight = 0;
    this.stopAllOverrides();
    this.locomotion.reset();
    if (this.binding) {
      this.binding.headBone.rotation.set(0, 0, 0);
      if (this.binding.spineBone) this.binding.spineBone.rotation.set(0, 0, 0);
      this.binding.mixer.update(0);
      updateBatGrip(this.binding.rightHandBone, this.binding.leftHandBone, this.binding.batAnchor, false);
    }
  }

  public update(dtSec: number, facingRad: number, velX: number, velZ: number): void {
    if (!this.binding) return;
    this.stateElapsedMs += dtSec * 1000;

    const swingFinished =
      (this.animState === 'parry_follow' && this.stateElapsedMs >= this.activeFollowDurationMs) ||
      (this.animState === 'block_stagger' && this.stateElapsedMs >= this.activeFollowDurationMs) ||
      (this.animState === 'miss_reaction' && this.stateElapsedMs >= REACTION_SPECS.miss.durationMs) ||
      (this.animState === 'whiff' && this.stateElapsedMs >= REACTION_SPECS.whiff.durationMs) ||
      (this.animState === 'awaken' && this.stateElapsedMs >= REACTION_SPECS.awaken.durationMs);

    if (swingFinished) {
      this.animState = 'idle';
      this.activeSwingSpec = null;
      this.activeSwingLeftHanded = false;
      if (this.overrideAction) {
        const fadeSec = CHARACTER_CONFIG.animation.swingFadeOutSec;
        this.overrideAction.fadeOut(fadeSec);
        this.fadingOutAction = this.overrideAction;
        this.overrideAction = null;
      }
    }

    const isLocomoting = this.animState === 'idle' || this.animState === 'move';
    if (isLocomoting) {
      this.animState = Math.hypot(velX, velZ) > 0.12 ? 'move' : 'idle';
      const fadeRate = 1 / Math.max(0.05, CHARACTER_CONFIG.animation.swingFadeOutSec);
      this.locomotionLayerGain = Math.min(1, this.locomotionLayerGain + dtSec * fadeRate);
      if (this.fadingOutAction && this.locomotionLayerGain >= 0.99) {
        this.fadingOutAction.stop();
        this.fadingOutAction.setEffectiveWeight(0);
        this.fadingOutAction = null;
      }
    } else {
      this.locomotionLayerGain = 0;
    }

    this.locomotion.update(dtSec, velX, velZ, facingRad, this.locomotionLayerGain);
    this.binding.mixer.update(dtSec);
    updateBatGrip(
      this.binding.rightHandBone,
      this.binding.leftHandBone,
      this.binding.batAnchor,
      this.activeSwingLeftHanded,
    );

    const targetIk =
      CHARACTER_CONFIG.animation.enableLeftArmIK &&
      (this.animState === 'swing' || this.animState === 'parry_follow')
        ? 1
        : 0;
    const ikRate = targetIk > this.leftHandIkWeight ? 18 : 10;
    this.leftHandIkWeight += (targetIk - this.leftHandIkWeight) * Math.min(1, dtSec * ikRate);
    if (this.leftHandIkWeight > 0.01) {
      solveLeftArmGripIK(
        this.binding.root,
        this.binding.leftArmBone,
        this.binding.leftForeArmBone,
        this.binding.leftHandBone,
        this.binding.batAnchor,
        this.leftHandIkWeight,
      );
    }

    applyThreatLookAt(this.binding.headBone, this.binding.spineBone, null, dtSec);
  }

  private stopAllOverrides(): void {
    if (this.binding) {
      for (const [key, act] of this.binding.actions) {
        if (!LOCOMOTION_KEYS.has(key)) {
          act.stop();
          act.setEffectiveWeight(0);
        }
      }
    }
    this.overrideAction = null;
    this.fadingOutAction = null;
  }

  private playOverride(
    name: string,
    startTimeSec: number,
    timeScale: number,
  ): THREE.AnimationAction | null {
    if (!this.binding) return null;
    const key = name.toLowerCase();
    const next = this.binding.actions.get(key) ?? null;
    if (!next) return null;

    // Stop every other override action immediately so no fading clip fights parry_1/2/3
    for (const [otherKey, act] of this.binding.actions) {
      if (!LOCOMOTION_KEYS.has(otherKey) && act !== next) {
        act.stop();
        act.setEffectiveWeight(0);
      }
    }
    this.fadingOutAction = null;
    this.locomotionLayerGain = 0;

    next.stop();
    next.reset();
    next.enabled = true;
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(timeScale);
    next.time = startTimeSec;
    next.play();

    // Immediately evaluate pose on the same frame so there is zero 1-frame delay or bind-pose flash
    this.locomotion.update(0, 0, 0, 0, 0);
    this.binding.mixer.update(0);
    updateBatGrip(
      this.binding.rightHandBone,
      this.binding.leftHandBone,
      this.binding.batAnchor,
      this.activeSwingLeftHanded,
    );

    this.overrideAction = next;
    return next;
  }
}
