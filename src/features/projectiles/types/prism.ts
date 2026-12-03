import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matCrystal = new THREE.MeshStandardMaterial({
  color: 0xc084fc,
  emissive: 0x9333ea,
  emissiveIntensity: 1.45,
  roughness: 0.1,
  metalness: 0.85,
  flatShading: true,
});
const matInnerCore = new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true });
const matRingA = new THREE.MeshBasicMaterial({ color: 0xffd600 });
const matRingB = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

const crystalGeo = new THREE.OctahedronGeometry(0.42, 0);
const wireGeo = new THREE.IcosahedronGeometry(0.49, 0);
const ringAGeo = new THREE.TorusGeometry(0.68, 0.032, 8, 28);
const ringBGeo = new THREE.TorusGeometry(0.82, 0.025, 8, 28);
const nodeGeo = new THREE.OctahedronGeometry(0.09, 0);

export const prismDef: ProjectileTypeDef = {
  kind: 'prism',
  label: 'VOID PRISM',
  isHeavyImpact: true,
  blockDamage: 10,
  missDamage: 35,
  scoreMultiplier: 6.0,
  travelTimeFactor: 0.88,
  radius: 0.76,
  weight: 0.14,
  spinSpeed: 3.4,
  curveArcHeight: 1.4,
  sideWaveAmp: 1.35,
  createMesh() {
    const g = new THREE.Group();
    const crystal = new THREE.Mesh(crystalGeo, matCrystal);
    crystal.scale.set(0.85, 1.45, 0.85);
    crystal.userData.localSpinY = 5.5;

    const cage = new THREE.Mesh(wireGeo, matInnerCore);
    cage.userData.localSpinX = -4.2;

    const ringA = new THREE.Mesh(ringAGeo, matRingA);
    ringA.rotation.x = Math.PI / 3;
    ringA.userData.localSpinZ = 7.0;

    const ringB = new THREE.Mesh(ringBGeo, matRingB);
    ringB.rotation.y = Math.PI / 3;
    ringB.userData.localSpinX = 6.0;

    const nodeOrbiter = new THREE.Group();
    nodeOrbiter.userData.localSpinY = -6.5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const n = new THREE.Mesh(nodeGeo, matRingB);
      n.position.set(Math.cos(a) * 0.76, 0, Math.sin(a) * 0.76);
      nodeOrbiter.add(n);
    }

    g.add(crystal, cage, ringA, ringB, nodeOrbiter);
    return g;
  },
};
