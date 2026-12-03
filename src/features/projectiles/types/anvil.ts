import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matIron = new THREE.MeshStandardMaterial({
  color: 0x262b36,
  roughness: 0.55,
  metalness: 0.86,
});
const matMolten = new THREE.MeshStandardMaterial({
  color: 0xff6b1a,
  emissive: 0xff4500,
  emissiveIntensity: 1.35,
  roughness: 0.35,
});

const baseGeo = new THREE.BoxGeometry(0.74, 0.16, 0.44);
const waistGeo = new THREE.BoxGeometry(0.46, 0.28, 0.32);
const topGeo = new THREE.BoxGeometry(0.76, 0.24, 0.4);
const hornGeo = new THREE.ConeGeometry(0.16, 0.48, 8);
const heelGeo = new THREE.BoxGeometry(0.28, 0.18, 0.36);
const veinGeo = new THREE.BoxGeometry(0.78, 0.04, 0.42);

export const anvilDef: ProjectileTypeDef = {
  kind: 'anvil',
  label: 'VOLCANIC ANVIL',
  isHeavyImpact: true,
  blockDamage: 12,
  missDamage: 34,
  scoreMultiplier: 2.6,
  travelTimeFactor: 1.2,
  radius: 0.7,
  weight: 0.2,
  spinSpeed: 2.0,
  curveArcHeight: 0.6,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(baseGeo, matIron);
    base.position.y = -0.3;

    const waist = new THREE.Mesh(waistGeo, matIron);
    waist.position.y = -0.08;

    const top = new THREE.Mesh(topGeo, matIron);
    top.position.y = 0.16;

    const vein = new THREE.Mesh(veinGeo, matMolten);
    vein.position.y = 0.05;

    const horn = new THREE.Mesh(hornGeo, matIron);
    horn.rotation.z = -Math.PI / 2;
    horn.position.set(0.56, 0.18, 0);

    const heel = new THREE.Mesh(heelGeo, matIron);
    heel.position.set(-0.46, 0.19, 0);

    g.add(base, waist, top, vein, horn, heel);
    return g;
  },
};
