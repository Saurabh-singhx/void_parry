import * as THREE from 'three';
import { addNebulaClouds, addPlatformDisc, addWeatherParticles } from './shared.ts';
import type { MapBuilder } from './types.ts';

export const overpassMap: MapBuilder = {
  id: 'overpass',
  build(group, lights, quality, state) {
    lights.hemi.color.setHex(0x6d8bb5);
    lights.hemi.groundColor.setHex(0x161d29);
    lights.rim.color.setHex(0x7cd8ff);
    lights.fill.color.setHex(0xffe1b8);
    lights.accent.color.setHex(0xffb444);
    lights.accent.position.set(-4.2, 4.2, -3.5);

    addPlatformDisc(group, 'overpass', quality, 0xffc83d, 0.42, 0.28, 0x2c3340);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.6, 110), new THREE.MeshStandardMaterial({ color: 0x1d232e, roughness: 0.55, metalness: 0.2 }));
    deck.position.set(0, -0.55, -18);
    group.add(deck);

    const railMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.82 });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 110), railMat);
      rail.position.set(side * 5.0, 0.1, -18);
      group.add(rail);
    }

    const towerMat = new THREE.MeshStandardMaterial({ color: 0x263245, roughness: 0.5, metalness: 0.72 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc966 });
    for (const zPos of [-16, -42]) {
      for (const side of [-1, 1]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 22, 0.95), towerMat);
        pylon.position.set(side * 5.4, 9.5, zPos);
        group.add(pylon);
      }
      const cross = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.1, 0.95), towerMat);
      cross.position.set(0, 17.5, zPos);
      group.add(cross);
    }

    for (let i = 0; i < 6; i++) {
      const zPos = -5 - i * 11;
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.4, 8), towerMat);
        pole.position.set(side * 4.8, 2.5, zPos);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.26), bulbMat);
        bulb.position.set(side * 4.3, 5.1, zPos);
        group.add(pole, bulb);
      }
    }

    addNebulaClouds(group, quality, state, 'rgba(72, 102, 146, 0.34)', 0x3a5275);
    addWeatherParticles(group, state, quality.tier === 'low' ? 200 : 480, 0xb8d8ff, 0.1, -16, -2.2);
  },
};
