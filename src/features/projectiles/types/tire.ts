import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matRubber = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.88, metalness: 0.05 });
const matAlloy = new THREE.MeshStandardMaterial({ color: 0xb9c5d4, roughness: 0.25, metalness: 0.88 });

export const tireDef: ProjectileTypeDef = {
  kind: 'tire',
  label: 'CAR TIRE',
  isHeavyImpact: false,
  blockDamage: 6,
  missDamage: 20,
  scoreMultiplier: 1.4,
  travelTimeFactor: 0.98,
  radius: 0.52,
  weight: 0.34,
  spinSpeed: 6.4,
  curveArcHeight: 0.85,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    const rubber = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.16, 12, 22), matRubber);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), matAlloy);
    hub.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 16), matAlloy);
    g.add(rubber, hub, rim);
    return g;
  },
};
