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

    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.85, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x2b3447, roughness: 0.6, metalness: 0.5 }),
    );
    hvac.position.set(-3.3, 0.42, -1.6);
    hvac.rotation.y = 0.5;
    group.add(hvac);

    // Grounded rooftop neon sign mounted on steel posts at the right perimeter
    const signGroup = new THREE.Group();
    signGroup.position.set(3.25, 0, -2.05);
    signGroup.rotation.y = -0.6;
    const postMat = new THREE.MeshStandardMaterial({ color: 0x22293a, roughness: 0.5, metalness: 0.75 });
    const postGeo = new THREE.CylinderGeometry(0.04, 0.045, 1.35, 8);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(-0.62, 0.675, 0);
    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(0.62, 0.675, 0);
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.26, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x121826, roughness: 0.6, metalness: 0.4 }),
    );
    backing.position.set(0, 1.24, 0);
    const neonTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.09, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xff2e93 }),
    );
    neonTrim.position.set(0, 1.24, 0.01);
    signGroup.add(leftPost, rightPost, backing, neonTrim);
    group.add(signGroup);

    const bldgMats = [0, 1, 2, 3].map((variant) => {
      const tex = createSkyscraperWindowTexture(variant);
      return new THREE.MeshStandardMaterial({
        color: 0x141b2e,
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.92,
        roughness: 0.5,
        metalness: 0.35,
      });
    });
    const crownMats = [0x00f0ff, 0xff2e93, 0xffd600, 0x34d399].map(
      (hex) => new THREE.MeshBasicMaterial({ color: hex }),
    );
    const spireMat = new THREE.MeshStandardMaterial({ color: 0x3a4760, metalness: 0.8, roughness: 0.3 });

    const count = quality.tier === 'low' ? 18 : 30;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (i % 2) * 0.04;
      const dist = 23 + (i % 4) * 7.5;
      const w = 3.0 + (i % 3) * 1.9;
      const d = 2.8 + ((i + 1) % 3) * 1.7;
      const h = 16 + ((i * 7) % 26);
      const mat = bldgMats[i % bldgMats.length]!;
      const crownMat = crownMats[i % crownMats.length]!;

      const tower = new THREE.Group();
      tower.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
      tower.rotation.y = -a + (i % 3) * 0.35;

      const style = i % 4;
      if (style === 0) {
        // Stepped two-tier skyscraper with neon crown
        const lowerH = h * 0.62;
        const upperH = h * 0.38;
        const lower = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, d), mat);
        lower.position.y = lowerH * 0.5 - 14;
        const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, upperH, d * 0.7), mat);
        upper.position.y = lowerH + upperH * 0.5 - 14;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.28, d * 0.72), crownMat);
        rim.position.y = h - 14;
        tower.add(lower, upper, rim);
      } else if (style === 1) {
        // Hexagonal / octagonal sleek glass tower with spire
        const sides = i % 8 === 1 ? 8 : 6;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.52, w * 0.58, h, sides), mat);
        body.position.y = h * 0.5 - 14;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.54, w * 0.54, 0.3, sides), crownMat);
        rim.position.y = h - 14;
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 4.5, 6), spireMat);
        spire.position.y = h - 14 + 2.25;
        tower.add(body, rim, spire);
      } else if (style === 2) {
        // Wide rectangular high-rise with twin neon roof trims
        const body = new THREE.Mesh(new THREE.BoxGeometry(w * 1.18, h, d * 0.85), mat);
        body.position.y = h * 0.5 - 14;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w * 1.2, 0.25, d * 0.87), crownMat);
        rim.position.y = h - 14;
        tower.add(body, rim);
      } else {
        // Tapered monolith + roof beacon
        const body = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.44, w * 0.65, h, 4), mat);
        body.position.y = h * 0.5 - 14;
        body.rotation.y = Math.PI / 4;
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), crownMat);
        beacon.position.y = h - 14 + 0.35;
        tower.add(body, beacon);
      }

      group.add(tower);
    }

    addNebulaClouds(group, quality, state, 'rgba(95, 48, 138, 0.28)', 0x4b2a78);
    addWeatherParticles(group, state, quality.tier === 'low' ? 220 : 480, 0x8ee8ff, 0.085, -4.5, -0.55);
  },
};
