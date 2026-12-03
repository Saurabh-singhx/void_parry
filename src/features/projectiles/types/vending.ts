import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matBody = new THREE.MeshStandardMaterial({
  color: 0x162238,
  roughness: 0.38,
  metalness: 0.68,
});
const matTrim = new THREE.MeshStandardMaterial({
  color: 0xff2a85,
  emissive: 0xd90b66,
  emissiveIntensity: 0.85,
  roughness: 0.25,
});
const matScreen = new THREE.MeshStandardMaterial({
  color: 0x80f5ff,
  emissive: 0x00d8ff,
  emissiveIntensity: 0.9,
  roughness: 0.15,
  metalness: 0.2,
});
const matDark = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 });
const matCan = new THREE.MeshStandardMaterial({ color: 0xffd600, emissive: 0x7a5500, emissiveIntensity: 0.5 });

const bodyGeo = new THREE.BoxGeometry(0.84, 1.32, 0.62);
const screenGeo = new THREE.BoxGeometry(0.56, 0.72, 0.06);
const slotGeo = new THREE.BoxGeometry(0.56, 0.18, 0.08);
const railGeo = new THREE.BoxGeometry(0.06, 1.34, 0.66);
const shelfGeo = new THREE.BoxGeometry(0.5, 0.03, 0.08);
const canGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.11, 8);

export const vendingDef: ProjectileTypeDef = {
  kind: 'vending',
  label: 'CYBER VENDING',
  isHeavyImpact: true,
  blockDamage: 11,
  missDamage: 32,
  scoreMultiplier: 2.4,
  travelTimeFactor: 1.26,
  radius: 0.82,
  weight: 0.22,
  spinSpeed: 1.8,
  curveArcHeight: 0.52,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, matBody);
    const screen = new THREE.Mesh(screenGeo, matScreen);
    screen.position.set(-0.07, 0.2, 0.3);

    const slot = new THREE.Mesh(slotGeo, matDark);
    slot.position.set(-0.07, -0.38, 0.3);

    const leftRail = new THREE.Mesh(railGeo, matTrim);
    leftRail.position.set(-0.42, 0, 0);
    const rightRail = new THREE.Mesh(railGeo, matTrim);
    rightRail.position.set(0.42, 0, 0);

    const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.06), matTrim);
    keypad.position.set(0.29, 0.12, 0.31);

    g.add(body, screen, slot, leftRail, rightRail, keypad);

    for (const sy of [0.36, 0.14, -0.06]) {
      const shelf = new THREE.Mesh(shelfGeo, matDark);
      shelf.position.set(-0.07, sy, 0.33);
      g.add(shelf);
      for (const cx of [-0.2, -0.07, 0.06]) {
        const can = new THREE.Mesh(canGeo, matCan);
        can.position.set(cx, sy + 0.07, 0.33);
        g.add(can);
      }
    }
    return g;
  },
};
