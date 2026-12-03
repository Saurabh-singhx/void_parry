import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BAT_AXIS_LOCAL, BAT_AXIS_LOCAL_LEFT, LH_PALM_LOCAL, RH_PALM_LOCAL, updateBatGrip } from './batGrip.ts';

function makeHandRig(rhPos: THREE.Vector3, lhPos: THREE.Vector3) {
  const root = new THREE.Group();
  const rh = new THREE.Bone();
  rh.position.copy(rhPos);
  const lh = new THREE.Bone();
  lh.position.copy(lhPos);
  const batAnchor = new THREE.Group();
  rh.add(batAnchor);
  root.add(rh, lh);
  root.updateMatrixWorld(true);
  return { root, rh, lh, batAnchor };
}

describe('updateBatGrip', () => {
  it('aligns bat handle dead-center through both palms in two-handed grip (idle / walk)', () => {
    // Position bones so right palm is ~0.14m directly above left palm
    const rhPos = new THREE.Vector3(0, 1.0, 0);
    const lhPos = new THREE.Vector3(0.244, 0.86, 0.005);
    const { rh, lh, batAnchor } = makeHandRig(rhPos, lhPos);

    updateBatGrip(rh, lh, batAnchor);
    rh.updateMatrixWorld(true);

    const rhPalmW = RH_PALM_LOCAL.clone().applyMatrix4(rh.matrixWorld);
    const lhPalmW = LH_PALM_LOCAL.clone().applyMatrix4(lh.matrixWorld);
    const expectedDir = rhPalmW.clone().sub(lhPalmW).normalize();

    const batDirW = new THREE.Vector3(0, 1, 0)
      .applyQuaternion(batAnchor.getWorldQuaternion(new THREE.Quaternion()))
      .normalize();

    expect(batDirW.dot(expectedDir)).toBeGreaterThan(0.999);
  });

  it('uses calibrated single-hand fist axis when hands are separated (parry_1 / parry_2 / awaken)', () => {
    const rhPos = new THREE.Vector3(-0.4, 1.2, 0.2);
    const lhPos = new THREE.Vector3(0.5, 0.8, -0.3);
    const { rh, lh, batAnchor } = makeHandRig(rhPos, lhPos);

    updateBatGrip(rh, lh, batAnchor);
    rh.updateMatrixWorld(true);

    const batDirLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(batAnchor.quaternion).normalize();
    expect(batDirLocal.dot(BAT_AXIS_LOCAL)).toBeGreaterThan(0.999);
    expect(batAnchor.position.distanceTo(RH_PALM_LOCAL)).toBeLessThan(0.001);
  });

  it('mounts bat onto leftHandBone with mirrored fist axis during left-handed parry_2', () => {
    const rhPos = new THREE.Vector3(-0.4, 1.2, 0.2);
    const lhPos = new THREE.Vector3(0.5, 0.8, -0.3);
    const { rh, lh, batAnchor } = makeHandRig(rhPos, lhPos);

    updateBatGrip(rh, lh, batAnchor, true);
    expect(batAnchor.parent).toBe(lh);

    const batDirLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(batAnchor.quaternion).normalize();
    expect(batDirLocal.dot(BAT_AXIS_LOCAL_LEFT)).toBeGreaterThan(0.999);
    expect(batAnchor.position.distanceTo(LH_PALM_LOCAL)).toBeLessThan(0.001);

    updateBatGrip(rh, lh, batAnchor, false);
    expect(batAnchor.parent).toBe(rh);
  });
});
