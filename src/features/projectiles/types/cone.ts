import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matOrange = new THREE.MeshStandardMaterial({ color: 0xff5a14, roughness: 0.45, metalness: 0.05 });
const matWhite = new THREE.MeshStandardMaterial({ color: 0xf4f7fc, emissive: 0x333c4a, emissiveIntensity: 0.35, roughness: 0.3 });
const matRubber = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.88, metalness: 0.05 });

export const coneDef: ProjectileTypeDef = {
  kind: 'cone',
  label: 'TRAFFIC CONE',
  isHeavyImpact: false,
  blockDamage: 6,
  missDamage: 20,
  scoreMultiplier: 1.2,
  travelTimeFactor: 0.94,
  radius: 0.45,
  weight: 0.36,
  spinSpeed: 5.2,
  curveArcHeight: 1.15,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.56), matRubber);
    base.position.y = -0.36;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.24, 0.72, 14), matOrange);
    const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 0.14, 14), matWhite);
    s1.position.y = 0.14;
    const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.195, 0.11, 14), matWhite);
    s2.position.y = -0.06;
    g.add(base, cone, s1, s2);
    return g;
  },
};
