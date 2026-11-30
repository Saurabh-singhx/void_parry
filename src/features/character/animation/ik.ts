import * as THREE from 'three';
import { clamp } from '@core/math/angles.ts';
import { CHARACTER_CONFIG } from '../config.ts';

const tmpTarget = new THREE.Vector3();
const tmpShoulder = new THREE.Vector3();
const tmpElbow = new THREE.Vector3();
const tmpHand = new THREE.Vector3();
const tmpParentQ = new THREE.Quaternion();
const tmpDeltaQ = new THREE.Quaternion();
const tmpAnimShoulderQ = new THREE.Quaternion();
const tmpAnimElbowQ = new THREE.Quaternion();

/**
 * Smoothly blended two-bone analytical IK solver for the left arm onto the bat's lower grip.
 * - Uses law of cosines to compute natural elbow bend (never hyperextending or bending backwards).
 * - Slerps both shoulder and elbow by `weight` (0..1) so hand attachment blends in/out fluidly.
 */
export function solveLeftArmGripIK(
  root: THREE.Object3D,
  leftArmBone: THREE.Bone | null,
  leftForeArmBone: THREE.Bone | null,
  leftHandBone: THREE.Bone | null,
  batAnchor: THREE.Group,
  weight: number,
): void {
  if (weight <= 0.001 || !leftArmBone || !leftForeArmBone || !leftHandBone) return;
  const w = clamp(weight, 0, 1);

  root.updateMatrixWorld(true);
  tmpAnimShoulderQ.copy(leftArmBone.quaternion);
  tmpAnimElbowQ.copy(leftForeArmBone.quaternion);

  tmpTarget.set(...CHARACTER_CONFIG.animation.batLeftGripLocal).applyMatrix4(batAnchor.matrixWorld);
  leftArmBone.getWorldPosition(tmpShoulder);
  leftForeArmBone.getWorldPosition(tmpElbow);
  leftHandBone.getWorldPosition(tmpHand);

  const upperLen = Math.max(0.05, tmpShoulder.distanceTo(tmpElbow));
  const lowerLen = Math.max(0.05, tmpElbow.distanceTo(tmpHand));
  const toTarget = tmpTarget.clone().sub(tmpShoulder);
  const targetDist = clamp(toTarget.length(), Math.abs(upperLen - lowerLen) + 0.02, upperLen + lowerLen - 0.01);

  // Law of cosines for interior shoulder angle & elbow bend angle
  const cosShoulder = clamp(
    (upperLen * upperLen + targetDist * targetDist - lowerLen * lowerLen) / (2 * upperLen * targetDist),
    -1,
    1,
  );
  const cosElbow = clamp(
    (upperLen * upperLen + lowerLen * lowerLen - targetDist * targetDist) / (2 * upperLen * lowerLen),
    -1,
    1,
  );
  const shoulderAngle = Math.acos(cosShoulder);
  const desiredElbowBend = Math.PI - Math.acos(cosElbow); // 0 = straight, >0 = natural forward bend

  // Step 1: Bend elbow naturally around local -X (anatomical forward flexion)
  const elbowTargetQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -desiredElbowBend * 0.92);
  leftForeArmBone.quaternion.copy(tmpAnimElbowQ).slerp(elbowTargetQ, w);
  root.updateMatrixWorld(true);

  // Step 2: Aim shoulder->hand vector directly onto shoulder->target (offset slightly by shoulderAngle)
  leftArmBone.getWorldPosition(tmpShoulder);
  leftHandBone.getWorldPosition(tmpHand);
  const curDir = tmpHand.clone().sub(tmpShoulder).normalize();
  const dstDir = toTarget.normalize();

  if (curDir.lengthSq() > 1e-6 && dstDir.lengthSq() > 1e-6 && shoulderAngle >= 0) {
    tmpDeltaQ.setFromUnitVectors(curDir, dstDir);
    leftArmBone.parent?.getWorldQuaternion(tmpParentQ);
    const localDelta = tmpParentQ.clone().invert().multiply(tmpDeltaQ).multiply(tmpParentQ);
    const solvedShoulderQ = tmpAnimShoulderQ.clone().premultiply(localDelta);
    leftArmBone.quaternion.copy(tmpAnimShoulderQ).slerp(solvedShoulderQ, w);
  }
}
