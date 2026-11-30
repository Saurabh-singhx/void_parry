import * as THREE from 'three';

export type AnimationLayerId = 'lowerBody' | 'rightArmCarry' | 'upperBody';

export const LAYER_BONE_SETS: Record<AnimationLayerId, ReadonlySet<string>> = {
  lowerBody: new Set([
    'mixamorigHips',
    'mixamorigLeftUpLeg',
    'mixamorigLeftLeg',
    'mixamorigLeftFoot',
    'mixamorigRightUpLeg',
    'mixamorigRightLeg',
    'mixamorigRightFoot',
  ]),
  rightArmCarry: new Set(['mixamorigRightArm', 'mixamorigRightForeArm', 'mixamorigRightHand']),
  upperBody: new Set([
    'mixamorigSpine',
    'mixamorigChest',
    'mixamorigNeck',
    'mixamorigHead',
    'mixamorigLeftArm',
    'mixamorigLeftForeArm',
    'mixamorigLeftHand',
  ]),
};

/**
 * Returns a filtered clone of an AnimationClip retaining only tracks targeting bones in `boneSet`.
 */
export function filterClipByBones(
  clip: THREE.AnimationClip,
  boneSet: ReadonlySet<string>,
  suffix: string,
): THREE.AnimationClip {
  const tracks = clip.tracks.filter((track) => {
    const boneName = track.name.split('.')[0] ?? '';
    return boneSet.has(boneName);
  });
  return new THREE.AnimationClip(`${clip.name}_${suffix}`, clip.duration, tracks);
}
