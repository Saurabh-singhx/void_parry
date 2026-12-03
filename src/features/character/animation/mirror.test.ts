import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mirrorClipSagittal } from './mirror.ts';

describe('mirrorClipSagittal', () => {
  it('swaps Left/Right bone names and reflects quaternion and position tracks across X=0', () => {
    const qTrack = new THREE.QuaternionKeyframeTrack(
      'mixamorigRightArm.quaternion',
      [0, 1],
      [0.1, 0.2, 0.3, 0.927, -0.1, -0.2, 0.4, 0.888],
    );
    const pTrack = new THREE.VectorKeyframeTrack(
      'mixamorigHips.position',
      [0, 1],
      [0.25, 1.0, -0.1, -0.3, 0.95, 0.2],
    );
    const src = new THREE.AnimationClip('parry_1', 1.667, [qTrack, pTrack]);
    const mirrored = mirrorClipSagittal(src, 'parry_2');

    expect(mirrored.name).toBe('parry_2');
    expect(mirrored.duration).toBeCloseTo(1.667, 5);

    const mQ = mirrored.tracks.find((t) => t.name === 'mixamorigLeftArm.quaternion');
    expect(mQ).toBeDefined();
    expect(mQ!.values).toEqual(new Float32Array([0.1, -0.2, -0.3, 0.927, -0.1, 0.2, -0.4, 0.888]));

    const mP = mirrored.tracks.find((t) => t.name === 'mixamorigHips.position');
    expect(mP).toBeDefined();
    expect(mP!.values).toEqual(new Float32Array([-0.25, 1.0, -0.1, 0.3, 0.95, 0.2]));
  });
});
