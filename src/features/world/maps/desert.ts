import * as THREE from 'three';
import { addNebulaClouds, addPlatformDisc, addWeatherParticles } from './shared.ts';
import type { MapBuilder } from './types.ts';

export const desertMap: MapBuilder = {
  id: 'desert',
  build(group, lights, quality, state) {
    lights.hemi.color.setHex(0xffa76c);
    lights.hemi.groundColor.setHex(0x2d1514);
    lights.rim.color.setHex(0xff8e3c);
    lights.fill.color.setHex(0xffe6cc);
    lights.accent.color.setHex(0xff6a24);
    lights.accent.position.set(0, 3.5, -6);

    addPlatformDisc(group, 'desert', quality, 0xffa630, 0.72, 0.12, 0x3b2c2a);
    const mesaBase = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 6.2, 8, 12), new THREE.MeshStandardMaterial({ color: 0x7c3824, roughness: 0.94, flatShading: true }));
    mesaBase.position.y = -4.34;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(95, 32), new THREE.MeshStandardMaterial({ color: 0x56261c, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -8.2;
    group.add(mesaBase, floor);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8f3e26, roughness: 0.92, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.12;
      const dist = 32 + (i % 3) * 14;
      const h = 10 + (i % 5) * 4.5;
      const rTop = 3 + (i % 3) * 2.4;
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rTop * 1.65, h, 7), rockMat);
      mesa.position.set(Math.cos(a) * dist, -8.2 + h * 0.5, Math.sin(a) * dist);
      group.add(mesa);
    }

    const sun = new THREE.Mesh(new THREE.CircleGeometry(11, 32), new THREE.MeshBasicMaterial({ color: 0xff8c42, transparent: true, opacity: 0.85, fog: false }));
    sun.position.set(0, 9.5, -82);
    group.add(sun);

    addNebulaClouds(group, quality, state, 'rgba(218, 96, 52, 0.3)', 0xb84826);
    addWeatherParticles(group, state, quality.tier === 'low' ? 140 : 320, 0xffbe88, 0.14, -0.8, 3.8);
  },
};
