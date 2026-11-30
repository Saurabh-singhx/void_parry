import * as THREE from 'three';
import { WORLD_CONFIG } from '../config.ts';
import { addNebulaClouds, addPlatformDisc, addStarfield } from './shared.ts';
import type { MapBuilder } from './types.ts';

export const voidMap: MapBuilder = {
  id: 'void',
  build(group, lights, quality, state) {
    lights.hemi.color.setHex(0x5573a6);
    lights.hemi.groundColor.setHex(0x0c101d);
    lights.rim.color.setHex(0x44e6ff);
    lights.fill.color.setHex(0xfff1df);
    lights.accent.color.setHex(0xff6b2b);
    lights.accent.position.set(-3.1, 0.8, -1.7);

    addPlatformDisc(group, 'void', quality, 0x2fd6ff, 0.16, 0.75, 0x161d2b);
    const underGeo = new THREE.ConeGeometry(WORLD_CONFIG.platformRadiusM * 0.95, 2.5, 14);
    underGeo.rotateX(Math.PI);
    const under = new THREE.Mesh(underGeo, new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.92 }));
    under.position.y = -1.58;
    group.add(under);

    const wreck = new THREE.Group();
    wreck.position.set(-3.15, 0.05, -1.75);
    wreck.rotation.y = 0.65;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 0.72), new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.72, metalness: 0.65 }));
    hull.position.y = 0.18;
    hull.rotation.z = 0.24;
    const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xff5e1a }));
    coal.position.set(0.08, 0.22, 0.05);
    wreck.add(hull, coal);
    group.add(wreck);

    const ePos = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) {
      ePos[i * 3] = -3.1 + (Math.random() - 0.5) * 0.8;
      ePos[i * 3 + 1] = 0.2 + Math.random() * 1.8;
      ePos[i * 3 + 2] = -1.7 + (Math.random() - 0.5) * 0.8;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    state.wreckEmbers = new THREE.Points(eGeo, new THREE.PointsMaterial({ color: 0xff8c3a, size: 0.09, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    group.add(state.wreckEmbers);

    addStarfield(group, state, quality.starCount, 0.85);
    addNebulaClouds(group, quality, state, 'rgba(62, 92, 138, 0.34)', 0x3b5984);

    const count = quality.tier === 'low' ? 18 : quality.tier === 'medium' ? 36 : 56;
    state.debrisMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.65, 0), new THREE.MeshStandardMaterial({ color: 0x263147, roughness: 0.85, metalness: 0.2 }), count);
    for (let i = 0; i < count; i++) {
      state.debrisData.push({ angle: Math.random() * Math.PI * 2, radius: 14 + Math.random() * 28, y: -4 + Math.random() * 18, speed: (0.015 + Math.random() * 0.035) * (i % 2 === 0 ? 1 : -1), rotSpeed: 0.15 + Math.random() * 0.45, scale: 0.35 + Math.random() * 1.4 });
    }
    group.add(state.debrisMesh);
  },
};
