import * as THREE from 'three';

/**
 * Post-mixer head/spine lookAt hook (expanded in PART B Step 6).
 */
export function applyThreatLookAt(
  _headBone: THREE.Bone | null,
  _spineBone: THREE.Bone | null,
  _threatWorldPos: THREE.Vector3 | null,
  _dtSec: number,
): void {
  // No behaviour change in PART A; full clamped head->spine lookAt implemented in PART B Step 6.
}
