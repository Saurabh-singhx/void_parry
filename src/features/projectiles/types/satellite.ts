import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matGoldFoil = new THREE.MeshStandardMaterial({
  color: 0xfbbf24,
  roughness: 0.28,
  metalness: 0.88,
});
const matSolar = new THREE.MeshStandardMaterial({
  color: 0x1d4ed8,
  emissive: 0x0a1e5e,
  emissiveIntensity: 0.55,
  roughness: 0.2,
  metalness: 0.7,
});
const matStrut = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.85 });
const matBeacon = new THREE.MeshStandardMaterial({
  color: 0x00f0ff,
  emissive: 0x00f0ff,
  emissiveIntensity: 1.8,
});

const busGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.52, 8);
const wingGeo = new THREE.BoxGeometry(0.68, 0.025, 0.36);
const boomGeo = new THREE.BoxGeometry(1.75, 0.035, 0.035);
const dishGeo = new THREE.ConeGeometry(0.26, 0.16, 14, 1, true);
const beaconGeo = new THREE.SphereGeometry(0.065, 10, 10);

export const satelliteDef: ProjectileTypeDef = {
  kind: 'satellite',
  label: 'ORBITAL RELAY',
  isHeavyImpact: true,
  blockDamage: 10,
  missDamage: 32,
  scoreMultiplier: 3.4,
  travelTimeFactor: 0.92,
  radius: 0.86,
  weight: 0.18,
  spinSpeed: 2.9,
  curveArcHeight: 1.9,
  sideWaveAmp: 1.1,
  createMesh() {
    const g = new THREE.Group();
    const bus = new THREE.Mesh(busGeo, matGoldFoil);
    const boom = new THREE.Mesh(boomGeo, matStrut);

    const leftWing = new THREE.Mesh(wingGeo, matSolar);
    leftWing.position.set(-0.62, 0, 0);
    leftWing.rotation.x = 0.35;

    const rightWing = new THREE.Mesh(wingGeo, matSolar);
    rightWing.position.set(0.62, 0, 0);
    rightWing.rotation.x = -0.35;

    const dishGroup = new THREE.Group();
    dishGroup.position.set(0, 0.34, 0.06);
    dishGroup.userData.localSpinY = 4.2;
    const dish = new THREE.Mesh(dishGeo, matStrut);
    dish.rotation.x = Math.PI * 0.75;
    const beacon = new THREE.Mesh(beaconGeo, matBeacon);
    beacon.position.set(0, 0.09, 0.09);
    dishGroup.add(dish, beacon);

    g.add(bus, boom, leftWing, rightWing, dishGroup);
    return g;
  },
};
