import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matShell = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.35,
  metalness: 0.85,
});
const matArm = new THREE.MeshStandardMaterial({
  color: 0x475569,
  roughness: 0.4,
  metalness: 0.78,
});
const matEye = new THREE.MeshStandardMaterial({
  color: 0xff2e4c,
  emissive: 0xff1138,
  emissiveIntensity: 1.8,
  roughness: 0.15,
});
const matRotor = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
const matBlade = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 });

const hullGeo = new THREE.OctahedronGeometry(0.32, 1);
hullGeo.scale(1.2, 0.55, 1.35);
const eyeGeo = new THREE.SphereGeometry(0.11, 12, 10);
const armGeo = new THREE.BoxGeometry(0.55, 0.05, 0.06);
const guardGeo = new THREE.TorusGeometry(0.19, 0.022, 6, 18);
const bladeGeo = new THREE.BoxGeometry(0.32, 0.015, 0.035);

export const droneDef: ProjectileTypeDef = {
  kind: 'drone',
  label: 'HUNTER DRONE',
  isHeavyImpact: false,
  blockDamage: 7,
  missDamage: 24,
  scoreMultiplier: 2.3,
  travelTimeFactor: 0.84,
  radius: 0.58,
  weight: 0.24,
  spinSpeed: 2.6,
  curveArcHeight: 1.35,
  sideWaveAmp: 1.85,
  createMesh() {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(hullGeo, matShell);
    const eye = new THREE.Mesh(eyeGeo, matEye);
    eye.position.set(0, 0.02, 0.34);
    g.add(hull, eye);

    const offsets: Array<[number, number, number]> = [
      [0.42, 0.08, 0.36],
      [-0.42, 0.08, 0.36],
      [0.42, 0.08, -0.36],
      [-0.42, 0.08, -0.36],
    ];
    for (const [ox, oy, oz] of offsets) {
      const arm = new THREE.Mesh(armGeo, matArm);
      arm.position.set(ox * 0.55, oy * 0.5, oz * 0.55);
      arm.rotation.y = Math.atan2(ox, oz) + Math.PI / 2;

      const guard = new THREE.Mesh(guardGeo, matRotor);
      guard.rotation.x = Math.PI / 2;
      guard.position.set(ox, oy, oz);

      const blade = new THREE.Mesh(bladeGeo, matBlade);
      blade.position.set(ox, oy + 0.01, oz);
      blade.userData.localSpinY = 24.0;

      g.add(arm, guard, blade);
    }
    return g;
  },
};
