import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { computeLocomotionWeights, stripHorizontalHipTranslation } from './locomotion.ts';

describe('PART B Step 1 — Locomotion', () => {
  it('strips horizontal X/Z hip translation while preserving vertical Y bob', () => {
    const posTrack = new THREE.VectorKeyframeTrack(
      'mixamorigHips.position',
      [0, 0.5, 1.0],
      [0.0, 0.94, 0.0, 0.4, 0.99, 1.2, 0.8, 0.94, 2.4],
    );
    const clip = new THREE.AnimationClip('walk_f', 1.0, [posTrack]);
    const stripped = stripHorizontalHipTranslation(clip);
    const vals = stripped.tracks[0]!.values;

    // X and Z stay locked at frame-0 rest values (0, 0), while Y bob (0.94, 0.99, 0.94) is preserved
    expect(vals[0]).toBeCloseTo(0);
    expect(vals[1]).toBeCloseTo(0.94);
    expect(vals[2]).toBeCloseTo(0);
    expect(vals[3]).toBeCloseTo(0);
    expect(vals[4]).toBeCloseTo(0.99);
    expect(vals[5]).toBeCloseTo(0);
    expect(vals[6]).toBeCloseTo(0);
    expect(vals[7]).toBeCloseTo(0.94);
    expect(vals[8]).toBeCloseTo(0);

    // With explicit origin anchors (0, 0), even clips starting with an offset (like parry_3) stay centered
    const offsetTrack = new THREE.VectorKeyframeTrack(
      'mixamorigHips.position',
      [0, 0.5],
      [-0.02, 0.83, 1.51, 0.18, 0.94, 2.54],
    );
    const anchored = stripHorizontalHipTranslation(
      new THREE.AnimationClip('parry_3', 0.5, [offsetTrack]),
      undefined,
      0,
      0,
    );
    const aVals = anchored.tracks[0]!.values;
    expect(aVals[0]).toBe(0);
    expect(aVals[1]).toBeCloseTo(0.83);
    expect(aVals[2]).toBe(0);
    expect(aVals[3]).toBe(0);
    expect(aVals[4]).toBeCloseTo(0.94);
    expect(aVals[5]).toBe(0);
  });

  it('blends 4-way directional weights cleanly and computes anti-foot-slide timeScale', () => {
    // Standing still -> 100% idle
    const idleW = computeLocomotionWeights(0, 0, 0, 5.2, 2.8);
    expect(idleW.idle).toBe(1);
    expect(idleW.walk_f).toBe(0);

    // Moving straight forward (-Z) at 2.8 m/s (natural speed) -> timeScale = 1.0
    const fwd = computeLocomotionWeights(0, -2.8, 0, 5.2, 2.8);
    expect(fwd.walk_f).toBeGreaterThan(0.5);
    expect(fwd.walk_b).toBe(0);
    expect(fwd.timeScale).toBeCloseTo(1.0, 3);

    // Diagonal forward-right (vx > 0, vz < 0) -> blends walk_f and walk_r equally
    const diag = computeLocomotionWeights(3.0, -3.0, 0, 5.2, 2.8);
    expect(diag.walk_f).toBeCloseTo(diag.walk_r, 3);
    expect(diag.walk_b).toBe(0);
    expect(diag.walk_l).toBe(0);
    expect(diag.idle + diag.walk_f + diag.walk_r).toBeCloseTo(1.0, 4);
    expect(diag.timeScale).toBeCloseTo(Math.hypot(3, 3) / 2.8, 3);
  });
});
