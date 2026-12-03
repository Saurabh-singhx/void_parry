import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AnimationController } from './AnimationController.ts';

function makeBinding() {
  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'mixamorigHips';
  const head = new THREE.Bone();
  head.name = 'mixamorigHead';
  hips.add(head);
  root.add(hips);

  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map<string, THREE.AnimationAction>();

  const specs: Array<[string, number]> = [
    ['idle', 2.0],
    ['walk_f', 1.35],
    ['walk_b', 1.28],
    ['walk_l', 1.08],
    ['walk_r', 1.15],
    ['parry_1', 1.667],
    ['parry_2', 1.667],
    ['parry_3', 1.717],
    ['hit_impact', 0.7],
    ['awaken', 2.367],
    ['defeat', 2.4],
  ];

  for (const [name, dur] of specs) {
    const track = new THREE.QuaternionKeyframeTrack(
      'mixamorigHips.quaternion',
      [0, dur],
      [0, 0, 0, 1, 0, 0.707, 0, 0.707],
    );
    const clip = new THREE.AnimationClip(name, dur, [track]);
    actions.set(name, mixer.clipAction(clip));
  }

  const leftHand = new THREE.Bone();
  leftHand.name = 'mixamorigLeftHand';
  const rightHand = new THREE.Bone();
  rightHand.name = 'mixamorigRightHand';
  const batAnchor = new THREE.Group();
  rightHand.add(batAnchor);
  hips.add(leftHand, rightHand);

  return {
    root,
    mixer,
    actions,
    headBone: head,
    spineBone: null,
    leftArmBone: null,
    leftForeArmBone: null,
    leftHandBone: leftHand,
    rightHandBone: rightHand,
    batAnchor,
  };
}

describe('AnimationController parry_1 / parry_2 / parry_3 playback', () => {
  it('applies parry_1, parry_2, parry_3 exclusively with zero leftover weight from prior clips', () => {
    const binding = makeBinding();
    const ctrl = new AnimationController();
    ctrl.bind(binding);

    // 1st parry -> parry_1
    ctrl.startSwing('parry_1', 60, false);
    expect(ctrl.getActiveOverrideClipName()).toBe('parry_1');
    expect(binding.actions.get('parry_1')!.getEffectiveWeight()).toBe(1);
    expect(binding.actions.get('idle')!.getEffectiveWeight()).toBe(0);

    ctrl.update(0.06, 0, 0, 0);
    ctrl.triggerReaction('parry_follow');
    expect(ctrl.getActiveOverrideClipName()).toBe('parry_1');
    // Should finish cleanly within 360 ms
    ctrl.update(0.37, 0, 0, 0);
    expect(ctrl.getState()).toBe('idle');

    // 2nd parry -> mirrored parry_2 (even while parry_1 is mid-fadeout, parry_1 must be stopped immediately!)
    ctrl.startSwing('parry_2', 50, false);
    expect(ctrl.getActiveOverrideClipName()).toBe('parry_2');
    expect(binding.batAnchor.parent).toBe(binding.leftHandBone);
    expect(binding.actions.get('parry_2')!.getEffectiveWeight()).toBe(1);
    expect(binding.actions.get('parry_1')!.getEffectiveWeight()).toBe(0);
    expect(binding.actions.get('parry_1')!.isRunning()).toBe(false);

    ctrl.update(0.05, 0, 0, 0);
    ctrl.triggerReaction('parry_follow');
    expect(ctrl.getActiveOverrideClipName()).toBe('parry_2');
    expect(binding.batAnchor.parent).toBe(binding.leftHandBone);
    ctrl.update(0.37, 0, 0, 0);
    expect(ctrl.getState()).toBe('idle');
    expect(binding.batAnchor.parent).toBe(binding.rightHandBone);

    // 3rd parry -> parry_3
    ctrl.startSwing('parry_3', 50, false);
    expect(ctrl.getActiveOverrideClipName()).toBe('parry_3');
    expect(binding.actions.get('parry_3')!.getEffectiveWeight()).toBe(1);
    expect(binding.actions.get('parry_2')!.getEffectiveWeight()).toBe(0);
    expect(binding.actions.get('parry_2')!.isRunning()).toBe(false);
  });

  it('keeps parry_1 playing through on block instead of overwriting with hit_impact', () => {
    const binding = makeBinding();
    const ctrl = new AnimationController();
    ctrl.bind(binding);

    ctrl.startSwing('parry_1', 180, false);
    ctrl.update(0.18, 0, 0, 0);
    ctrl.triggerReaction('block_stagger');

    expect(ctrl.getActiveOverrideClipName()).toBe('parry_1');
    expect(binding.actions.get('parry_1')!.getEffectiveWeight()).toBe(1);
    expect(binding.actions.get('hit_impact')!.isRunning()).toBe(false);
  });
});
