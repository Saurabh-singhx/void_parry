import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const geo = new THREE.DodecahedronGeometry(0.55, 1);
const mat = new THREE.MeshStandardMaterial({
  color: 0x6b778d,
  emissive: 0x1e2c44,
  emissiveIntensity: 0.45,
  roughness: 0.85,
  metalness: 0.15,
  flatShading: true,
});

export const asteroidDef: ProjectileTypeDef = {
  kind: 'asteroid',
  label: 'ASTEROID',
  isHeavyImpact: false,
  blockDamage: 6,
  missDamage: 20,
  scoreMultiplier: 1.0,
  travelTimeFactor: 1.0,
  radius: 0.55,
  weight: 0.52,
  spinSpeed: 2.2,
  curveArcHeight: 0.9,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat));
    return g;
  },
};
