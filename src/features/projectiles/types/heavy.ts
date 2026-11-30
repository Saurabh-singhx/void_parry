import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const geo = new THREE.IcosahedronGeometry(0.95, 1);
const mat = new THREE.MeshStandardMaterial({
  color: 0x4b3b36,
  emissive: 0xc94218,
  emissiveIntensity: 0.9,
  roughness: 0.9,
  metalness: 0.2,
  flatShading: true,
});
const wireGeo = new THREE.IcosahedronGeometry(0.99, 0);
const wireMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f, wireframe: true, transparent: true, opacity: 0.45 });

export const heavyDef: ProjectileTypeDef = {
  kind: 'heavy',
  label: 'HEAVY METEOR',
  isHeavyImpact: true,
  blockDamage: 10,
  missDamage: 30,
  scoreMultiplier: 2.0,
  travelTimeFactor: 1.24,
  radius: 0.95,
  weight: 0.2,
  spinSpeed: 1.0,
  curveArcHeight: 0.55,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat), new THREE.Mesh(wireGeo, wireMat));
    return g;
  },
};
