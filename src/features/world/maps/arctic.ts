import * as THREE from 'three';
import { createAuroraTexture } from '../textures.ts';
import { addPlatformDisc, addStarfield, addWeatherParticles } from './shared.ts';
import type { MapBuilder } from './types.ts';

export const arcticMap: MapBuilder = {
  id: 'arctic',
  build(group, lights, quality, state) {
    lights.hemi.color.setHex(0x88f2e0);
    lights.hemi.groundColor.setHex(0x0c1e2e);
    lights.rim.color.setHex(0x4effc6);
    lights.fill.color.setHex(0xeaf7ff);
    lights.accent.color.setHex(0xff9a3c);
    lights.accent.position.set(-4.5, 1.5, -5.5);

    addPlatformDisc(group, 'arctic', quality, 0x5affd6, 0.12, 0.48, 0xa8d4e6);
    const seaIce = new THREE.Mesh(new THREE.CircleGeometry(95, 32), new THREE.MeshStandardMaterial({ color: 0x0f2538, roughness: 0.25, metalness: 0.6 }));
    seaIce.rotation.x = -Math.PI / 2;
    seaIce.position.y = -1.6;
    group.add(seaIce);

    const iceMat = new THREE.MeshStandardMaterial({ color: 0xaad8ec, emissive: 0x12384c, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.15, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 22 + (i % 4) * 10;
      const h = 7 + (i % 5) * 4;
      const berg = new THREE.Mesh(new THREE.ConeGeometry(3.2 + (i % 3) * 1.8, h, 5), iceMat);
      berg.position.set(Math.cos(a) * dist, -1.6 + h * 0.46, Math.sin(a) * dist);
      berg.rotation.y = i * 0.9;
      group.add(berg);
    }

    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), new THREE.MeshStandardMaterial({ color: 0xd9e4ed, roughness: 0.5, metalness: 0.3 }));
    dome.position.set(-8.5, -0.8, -11);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa63a }));
    beacon.position.set(-8.5, 1.5, -11);
    group.add(dome, beacon);

    const auroraTex = createAuroraTexture();
    for (let i = 0; i < 3; i++) {
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(54, 18),
        new THREE.MeshBasicMaterial({ map: auroraTex, color: i === 1 ? 0x56ffd0 : 0x4ad4ff, transparent: true, opacity: 0.52, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      curtain.position.set(-14 + i * 14, 19 + i * 2.5, -48 - i * 6);
      curtain.rotation.y = -0.18 + i * 0.18;
      group.add(curtain);
      state.auroraMeshes.push(curtain);
    }

    addStarfield(group, state, Math.floor(quality.starCount * 0.7), 0.75);
    addWeatherParticles(group, state, quality.tier === 'low' ? 180 : 420, 0xe8f7ff, 0.16, -2.6, 1.4);
  },
};
