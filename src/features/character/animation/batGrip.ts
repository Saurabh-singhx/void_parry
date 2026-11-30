import * as THREE from 'three';

/**
 * Exact palm centers in mixamorigRightHand / mixamorigLeftHand local space,
 * measured directly from the skinned hand mesh vertices of public/models/hero.glb.
 */
export const RH_PALM_LOCAL = new THREE.Vector3(0.121, 0.071, -0.01);
export const LH_PALM_LOCAL = new THREE.Vector3(-0.123, 0.075, -0.015);

/**
 * Calibrated natural single-hand grip axis (+Y of bat.glb, handle -> barrel)
 * in mixamorigRightHand local space (thumb-side up).
 */
export const BAT_AXIS_LOCAL = new THREE.Vector3(0.84, 0.09, -0.53).normalize();

const UP = new THREE.Vector3(0, 1, 0);
const TWO_HAND_MAX_DIST_M = 0.28;
const TWO_HAND_FULL_DIST_M = 0.20;

const tmpRhPalmW = new THREE.Vector3();
const tmpLhPalmW = new THREE.Vector3();
const tmpDirW = new THREE.Vector3();
const tmpNatDirW = new THREE.Vector3();
const tmpRhWorldQuat = new THREE.Quaternion();
const tmpRhInvQuat = new THREE.Quaternion();
const tmpTwoHandLocal = new THREE.Vector3();
const tmpFinalLocal = new THREE.Vector3();

/**
 * Keeps the bat locked inside the right palm across every animation and dynamically
 * aligns the bat's +Y axis through BOTH palms whenever the hands are in a two-handed
 * grip (idle, walk_f/b/l/r, parry_3), smoothly blending to the calibrated single-hand
 * fist axis when the left hand releases (parry_1, parry_2, hit_impact, awaken, defeat).
 */
export function updateBatGrip(
  rightHandBone: THREE.Bone,
  leftHandBone: THREE.Bone | null,
  batAnchor: THREE.Group,
): void {
  rightHandBone.updateWorldMatrix(true, false);
  rightHandBone.getWorldQuaternion(tmpRhWorldQuat);
  tmpRhInvQuat.copy(tmpRhWorldQuat).invert();

  tmpFinalLocal.copy(BAT_AXIS_LOCAL);
  let gripShiftAlongBat = 0;

  if (leftHandBone) {
    leftHandBone.updateWorldMatrix(true, false);
    tmpRhPalmW.copy(RH_PALM_LOCAL).applyMatrix4(rightHandBone.matrixWorld);
    tmpLhPalmW.copy(LH_PALM_LOCAL).applyMatrix4(leftHandBone.matrixWorld);

    const palmDist = tmpRhPalmW.distanceTo(tmpLhPalmW);
    if (palmDist > 0.02 && palmDist < TWO_HAND_MAX_DIST_M) {
      tmpDirW.subVectors(tmpRhPalmW, tmpLhPalmW).divideScalar(palmDist);
      tmpNatDirW.copy(BAT_AXIS_LOCAL).applyQuaternion(tmpRhWorldQuat);

      let rightHandIsUpper = true;
      if (tmpDirW.dot(tmpNatDirW) < 0) {
        tmpDirW.negate();
        rightHandIsUpper = false;
      }

      tmpTwoHandLocal.copy(tmpDirW).applyQuaternion(tmpRhInvQuat).normalize();
      const rawBlend = (TWO_HAND_MAX_DIST_M - palmDist) / (TWO_HAND_MAX_DIST_M - TWO_HAND_FULL_DIST_M);
      const blend = Math.max(0, Math.min(1, rawBlend));

      tmpFinalLocal.copy(BAT_AXIS_LOCAL).lerp(tmpTwoHandLocal, blend).normalize();
      // Shift slightly so the bat knob (-0.136m) sits right below the lower hand
      gripShiftAlongBat = (rightHandIsUpper ? -0.015 : 0.03) * blend;
    }
  }

  batAnchor.position.copy(RH_PALM_LOCAL).addScaledVector(tmpFinalLocal, gripShiftAlongBat);
  batAnchor.quaternion.setFromUnitVectors(UP, tmpFinalLocal);
}
