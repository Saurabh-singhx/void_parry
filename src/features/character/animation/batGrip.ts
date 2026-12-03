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
export const BAT_AXIS_LOCAL_LEFT = new THREE.Vector3(-0.84, 0.09, -0.53).normalize();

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
  leftHanded = false,
): void {
  const useLeft = leftHanded && leftHandBone !== null;
  const primaryHand = useLeft ? leftHandBone : rightHandBone;
  const secondaryHand = useLeft ? rightHandBone : leftHandBone;
  const primaryPalm = useLeft ? LH_PALM_LOCAL : RH_PALM_LOCAL;
  const secondaryPalm = useLeft ? RH_PALM_LOCAL : LH_PALM_LOCAL;
  const natAxisLocal = useLeft ? BAT_AXIS_LOCAL_LEFT : BAT_AXIS_LOCAL;

  if (batAnchor.parent !== primaryHand) {
    primaryHand.add(batAnchor);
  }

  primaryHand.updateWorldMatrix(true, false);
  primaryHand.getWorldQuaternion(tmpRhWorldQuat);
  tmpRhInvQuat.copy(tmpRhWorldQuat).invert();

  tmpFinalLocal.copy(natAxisLocal);
  let gripShiftAlongBat = 0;

  if (secondaryHand) {
    secondaryHand.updateWorldMatrix(true, false);
    tmpRhPalmW.copy(primaryPalm).applyMatrix4(primaryHand.matrixWorld);
    tmpLhPalmW.copy(secondaryPalm).applyMatrix4(secondaryHand.matrixWorld);

    const palmDist = tmpRhPalmW.distanceTo(tmpLhPalmW);
    if (palmDist > 0.02 && palmDist < TWO_HAND_MAX_DIST_M) {
      tmpDirW.subVectors(tmpRhPalmW, tmpLhPalmW).divideScalar(palmDist);
      tmpNatDirW.copy(natAxisLocal).applyQuaternion(tmpRhWorldQuat);

      let primaryHandIsUpper = true;
      if (tmpDirW.dot(tmpNatDirW) < 0) {
        tmpDirW.negate();
        primaryHandIsUpper = false;
      }

      tmpTwoHandLocal.copy(tmpDirW).applyQuaternion(tmpRhInvQuat).normalize();
      const rawBlend = (TWO_HAND_MAX_DIST_M - palmDist) / (TWO_HAND_MAX_DIST_M - TWO_HAND_FULL_DIST_M);
      const blend = Math.max(0, Math.min(1, rawBlend));

      tmpFinalLocal.copy(natAxisLocal).lerp(tmpTwoHandLocal, blend).normalize();
      // Shift slightly so the bat knob (-0.136m) sits right below the lower hand
      gripShiftAlongBat = (primaryHandIsUpper ? -0.015 : 0.03) * blend;
    }
  }

  batAnchor.position.copy(primaryPalm).addScaledVector(tmpFinalLocal, gripShiftAlongBat);
  batAnchor.quaternion.setFromUnitVectors(UP, tmpFinalLocal);
}
