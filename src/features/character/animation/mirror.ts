import * as THREE from 'three';

function mirrorBoneName(boneName: string): string {
  if (boneName.includes('Left')) return boneName.replace('Left', 'Right');
  if (boneName.includes('Right')) return boneName.replace('Right', 'Left');
  if (boneName.includes('_l')) return boneName.replace('_l', '_r');
  if (boneName.includes('_r')) return boneName.replace('_r', '_l');
  return boneName;
}

/**
 * Mirrors a Mixamo skeletal AnimationClip across the sagittal plane (X -> -X),
 * swapping Left/Right bone tracks and reflecting quaternions [x, -y, -z, w]
 * and positions [-x, y, z].
 */
export function mirrorClipSagittal(clip: THREE.AnimationClip, newName: string): THREE.AnimationClip {
  const mirroredTracks = clip.tracks.map((track) => {
    const cloned = track.clone();
    const dotIdx = cloned.name.indexOf('.');
    if (dotIdx > 0) {
      const bone = cloned.name.slice(0, dotIdx);
      const prop = cloned.name.slice(dotIdx + 1);
      cloned.name = `${mirrorBoneName(bone)}.${prop}`;

      const lowerProp = prop.toLowerCase();
      const vals = cloned.values;
      if (lowerProp === 'quaternion') {
        for (let i = 0; i < vals.length; i += 4) {
          vals[i + 1] = -(vals[i + 1] ?? 0);
          vals[i + 2] = -(vals[i + 2] ?? 0);
        }
      } else if (lowerProp === 'position') {
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = -(vals[i] ?? 0);
        }
      }
    }
    return cloned;
  });

  return new THREE.AnimationClip(newName, clip.duration, mirroredTracks);
}
