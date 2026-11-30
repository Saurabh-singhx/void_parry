import * as THREE from 'three';
import { createSkyscraperWindowTexture } from '../textures.ts';
import { addNebulaClouds, addPlatformDisc, addWeatherParticles } from './shared.ts';
import type { MapBuilder } from './types.ts';

export const rooftopMap: MapBuilder = {
  id: 'rooftop',
  build(group, lights, quality, state) {
    lights.hemi.color.setHex(0x6376c4);
    lights.hemi.groundColor.setHex(0x131628);
    lights.rim.color.setHex(0x00f0ff);
    lights.fill.color.setHex(0xffd6ec);
    lights.accent.color.setHex(0xff2e93);
    lights.accent.position.set(3.2, 1.8, -2.5);

    addPlatformDisc(group, 'rooftop', quality, 0xffd600, 0.14, 0.65, 0x232938);
    const roofBase = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 18, 24), new THREE.MeshStandardMaterial({ color: 0x161b29, roughness: 0.85 }));
    roofBase.position.y = -9.34;
    group.add(roofBase);

    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.9), new THREE.MeshStandardMaterial({ color: 0x2b3447, roughness: 0.6, metalness: 0.5 }));
    hvac.position.set(-3.3, 0.42, -1.6);
    hvac.rotation.y = 0.5;
    const neonBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0xff2e93 }));
    neonBar.position.set(3.1, 1.35, -2.1);
    neonBar.rotation.y = -0.6;
    group.add(hvac, neonBar);

    const winTex = createSkyscraperWindowTexture();
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x101628, map: winTex, emissive: 0x1a3052, emissiveMap: winTex, emissiveIntensity: 0.85, roughness: 0.55, metalness: 0.4 });
    const count = quality.tier === 'low' ? 18 : 30;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = 24 + (i % 4) * 7;
      const w = 3.2 + (i % 3) * 1.8;
      const h = 16 + ((i * 7) % 24);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bldgMat);
      b.position.set(Math.cos(a) * dist, h * 0.5 - 14, Math.sin(a) * dist);
      group.add(b);
    }

    addNebulaClouds(group, quality, state, 'rgba(95, 48, 138, 0.28)', 0x4b2a78);
    addWeatherParticles(group, state, quality.tier === 'low' ? 220 : 520, 0x8ee8ff, 0.11, -18, -1.5);
  },
};
