import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matRed = new THREE.MeshStandardMaterial({ color: 0xe22626, roughness: 0.36, metalness: 0.32 });
const matAlloy = new THREE.MeshStandardMaterial({ color: 0xb9c5d4, roughness: 0.25, metalness: 0.88 });

export const hydrantDef: ProjectileTypeDef = {
  kind: 'hydrant',
  label: 'FIRE HYDRANT',
  isHeavyImpact: true,
  blockDamage: 8,
  missDamage: 25,
  scoreMultiplier: 1.8,
  travelTimeFactor: 1.12,
  radius: 0.56,
  weight: 0.24,
  spinSpeed: 3.1,
  curveArcHeight: 0.75,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.78, 12), matRed);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), matRed);
    dome.position.y = 0.39;
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), matAlloy);
    nut.position.y = 0.62;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.62, 10), matAlloy);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.y = 0.16;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.12, 12), matRed);
    base.position.y = -0.38;
    g.add(body, dome, nut, nozzle, base);
    return g;
  },
};
