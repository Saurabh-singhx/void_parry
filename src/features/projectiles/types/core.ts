import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const geo = new THREE.OctahedronGeometry(0.5, 0);
const mat = new THREE.MeshStandardMaterial({
  color: 0xffd600,
  emissive: 0xffa800,
  emissiveIntensity: 1.5,
  roughness: 0.15,
  metalness: 0.95,
});
const ringGeo = new THREE.TorusGeometry(0.68, 0.035, 8, 24);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });

export const coreDef: ProjectileTypeDef = {
  kind: 'core',
  label: 'VOID CORE',
  isHeavyImpact: false,
  blockDamage: 6,
  missDamage: 20,
  scoreMultiplier: 5.0,
  travelTimeFactor: 0.96,
  radius: 0.5,
  weight: 0.08,
  spinSpeed: 4.5,
  curveArcHeight: 1.25,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    const r1 = new THREE.Mesh(ringGeo, ringMat);
    const r2 = new THREE.Mesh(ringGeo, ringMat);
    r2.rotation.x = Math.PI / 2;
    g.add(new THREE.Mesh(geo, mat), r1, r2);
    return g;
  },
};
