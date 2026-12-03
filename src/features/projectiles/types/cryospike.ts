import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matIce = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0369a1,
  emissiveIntensity: 1.05,
  roughness: 0.14,
  metalness: 0.45,
  flatShading: true,
});
const matCore = new THREE.MeshStandardMaterial({
  color: 0xe0f2fe,
  emissive: 0x00f0ff,
  emissiveIntensity: 1.65,
  roughness: 0.1,
});
const matRing = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

const mainGeo = new THREE.ConeGeometry(0.24, 1.35, 6);
const buttGeo = new THREE.ConeGeometry(0.24, 0.38, 6);
const shardGeo = new THREE.ConeGeometry(0.1, 0.62, 5);
const ringGeo = new THREE.TorusGeometry(0.32, 0.024, 6, 18);

export const cryospikeDef: ProjectileTypeDef = {
  kind: 'cryospike',
  label: 'CRYO LANCE',
  isHeavyImpact: false,
  blockDamage: 6,
  missDamage: 22,
  scoreMultiplier: 1.85,
  travelTimeFactor: 0.78,
  radius: 0.46,
  weight: 0.28,
  spinSpeed: 6.2,
  curveArcHeight: 1.1,
  sideWaveAmp: 0.65,
  createMesh() {
    const g = new THREE.Group();
    const spear = new THREE.Mesh(mainGeo, matIce);
    spear.position.y = 0.22;
    const tail = new THREE.Mesh(buttGeo, matCore);
    tail.rotation.x = Math.PI;
    tail.position.y = -0.64;

    const ring = new THREE.Mesh(ringGeo, matRing);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.3;
    ring.userData.localSpinZ = 8.0;

    g.add(spear, tail, ring);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const s = new THREE.Mesh(shardGeo, matIce);
      s.position.set(Math.cos(a) * 0.2, -0.25, Math.sin(a) * 0.2);
      s.rotation.z = -Math.cos(a) * 0.45;
      s.rotation.x = Math.sin(a) * 0.45;
      g.add(s);
    }
    return g;
  },
};
