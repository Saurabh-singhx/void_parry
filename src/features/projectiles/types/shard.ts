import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const geo = new THREE.OctahedronGeometry(0.44, 0);
geo.scale(1.6, 0.45, 0.9);
const mat = new THREE.MeshStandardMaterial({
  color: 0x9fd8ff,
  emissive: 0x0088cc,
  emissiveIntensity: 0.75,
  roughness: 0.25,
  metalness: 0.88,
  flatShading: true,
});

export const shardDef: ProjectileTypeDef = {
  kind: 'shard',
  label: 'SATELLITE SHARD',
  isHeavyImpact: false,
  blockDamage: 6,
  missDamage: 20,
  scoreMultiplier: 1.5,
  travelTimeFactor: 0.84,
  radius: 0.38,
  weight: 0.28,
  spinSpeed: 7.5,
  curveArcHeight: 1.45,
  sideWaveAmp: 1.15,
  createMesh() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat));
    return g;
  },
};
