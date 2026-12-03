import * as THREE from 'three';
import { createCanyonStrataTexture, createRadialCloudTexture } from '../textures.ts';
import { addNebulaClouds, addPlatformDisc, addWeatherParticles } from './shared.ts';
import type { MapBuilder } from './types.ts';

function buildSteppedMesa(
  rBase: number,
  height: number,
  strataMat: THREE.Material,
  darkMat: THREE.Material,
  capMat: THREE.Material,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  const baseH = height * 0.36;
  const midH = height * 0.44;
  const capH = height * 0.2;

  const talus = new THREE.Mesh(new THREE.CylinderGeometry(rBase * 0.72, rBase, baseH, 9), darkMat);
  talus.position.y = baseH * 0.5;
  talus.rotation.y = seed * 0.4;

  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(rBase * 0.52, rBase * 0.74, midH, 8), strataMat);
  cliff.position.y = baseH + midH * 0.5 - 0.15;
  cliff.rotation.y = seed * 0.7;

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(rBase * 0.46, rBase * 0.53, capH, 7), capMat);
  cap.position.y = baseH + midH + capH * 0.5 - 0.3;
  cap.rotation.y = seed * 1.1;

  // Flanking shoulder buttress for asymmetric natural silhouette
  const shoulderH = height * 0.55;
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(rBase * 0.26, rBase * 0.46, shoulderH, 6), strataMat);
  const sAng = seed * 1.9;
  shoulder.position.set(Math.cos(sAng) * rBase * 0.58, shoulderH * 0.5, Math.sin(sAng) * rBase * 0.58);

  g.add(talus, cliff, cap, shoulder);
  return g;
}

function buildHoodooCluster(
  height: number,
  strataMat: THREE.Material,
  capMat: THREE.Material,
  darkMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const configs = [
    { x: 0, z: 0, h: height, r: 1.9 },
    { x: 2.8, z: 1.4, h: height * 0.72, r: 1.45 },
    { x: -2.4, z: 1.8, h: height * 0.54, r: 1.2 },
  ];
  for (const cfg of configs) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(cfg.r * 0.48, cfg.r, cfg.h * 0.85, 7), strataMat);
    shaft.position.set(cfg.x, cfg.h * 0.425, cfg.z);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(cfg.r * 0.65, cfg.r * 0.42, cfg.h * 0.15, 7), capMat);
    cap.position.set(cfg.x, cfg.h * 0.9, cfg.z);
    const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.r * 0.9, 0), darkMat);
    baseRock.scale.set(1.3, 0.55, 1.1);
    baseRock.position.set(cfg.x, cfg.r * 0.3, cfg.z);
    g.add(shaft, cap, baseRock);
  }
  return g;
}

function buildCanyonArch(span: number, height: number, strataMat: THREE.Material, capMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pillarGeo = new THREE.CylinderGeometry(span * 0.14, span * 0.24, height * 0.82, 7);
  const leftPillar = new THREE.Mesh(pillarGeo, strataMat);
  leftPillar.position.set(-span * 0.44, height * 0.41, 0);
  leftPillar.rotation.z = -0.14;

  const rightPillar = new THREE.Mesh(pillarGeo, strataMat);
  rightPillar.position.set(span * 0.44, height * 0.41, 0);
  rightPillar.rotation.z = 0.14;

  const bridge = new THREE.Mesh(new THREE.TorusGeometry(span * 0.42, span * 0.12, 6, 12, Math.PI), capMat);
  bridge.position.set(0, height * 0.58, 0);
  bridge.scale.set(1, 0.72, 1.35);

  g.add(leftPillar, rightPillar, bridge);
  return g;
}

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

    const strataTex = createCanyonStrataTexture();
    const strataMat = new THREE.MeshStandardMaterial({
      map: strataTex,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    });
    const darkRockMat = new THREE.MeshStandardMaterial({
      color: 0x5c2417,
      roughness: 0.95,
      flatShading: true,
    });
    const capRockMat = new THREE.MeshStandardMaterial({
      color: 0xc26332,
      roughness: 0.88,
      flatShading: true,
    });

    // Multi-tiered mesa pedestal directly under the arena platform
    const mesaPedestal = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 6.8, 8.2, 14), strataMat);
    mesaPedestal.position.y = -4.42;
    const mesaCollar = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 4.75, 1.2, 16), darkRockMat);
    mesaCollar.position.y = -0.9;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(115, 40),
      new THREE.MeshStandardMaterial({ color: 0x4f2117, roughness: 0.96 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -8.2;
    group.add(mesaPedestal, mesaCollar, floor);

    // Canyon formations arranged to frame a wide, sunlit central valley (-Z) without blocking projectile lanes
    const floorY = -8.2;
    const placements: Array<{ angleDeg: number; dist: number; kind: 'mesa' | 'hoodoo' | 'arch'; scale: number }> = [
      // Left & right foreground canyon walls framing the central valley
      { angleDeg: -36, dist: 38, kind: 'mesa', scale: 1.05 },
      { angleDeg: 35, dist: 40, kind: 'mesa', scale: 1.15 },
      { angleDeg: -56, dist: 28, kind: 'hoodoo', scale: 0.9 },
      { angleDeg: 58, dist: 30, kind: 'hoodoo', scale: 0.95 },
      // Mid-distance canyon arches & dramatic stepped buttes
      { angleDeg: -26, dist: 62, kind: 'arch', scale: 1.1 },
      { angleDeg: 28, dist: 66, kind: 'mesa', scale: 1.35 },
      { angleDeg: -72, dist: 48, kind: 'mesa', scale: 1.2 },
      { angleDeg: 76, dist: 50, kind: 'arch', scale: 1.0 },
      // Distant skyline mesas (low enough near center to keep the setting sun clear!)
      { angleDeg: -15, dist: 84, kind: 'mesa', scale: 0.72 },
      { angleDeg: 17, dist: 86, kind: 'hoodoo', scale: 0.75 },
      { angleDeg: -102, dist: 44, kind: 'mesa', scale: 1.1 },
      { angleDeg: 105, dist: 46, kind: 'mesa', scale: 1.15 },
      { angleDeg: -135, dist: 52, kind: 'hoodoo', scale: 1.0 },
      { angleDeg: 138, dist: 54, kind: 'mesa', scale: 1.25 },
      { angleDeg: -168, dist: 58, kind: 'mesa', scale: 1.1 },
      { angleDeg: 170, dist: 60, kind: 'hoodoo', scale: 0.95 },
    ];

    const count = quality.tier === 'low' ? 10 : placements.length;
    for (let i = 0; i < count; i++) {
      const p = placements[i]!;
      const rad = (p.angleDeg * Math.PI) / 180;
      const x = Math.sin(rad) * p.dist;
      const z = -Math.cos(rad) * p.dist;

      let formation: THREE.Group;
      if (p.kind === 'arch') {
        formation = buildCanyonArch(11 * p.scale, 15 * p.scale, strataMat, capRockMat);
        formation.rotation.y = -rad + Math.PI * 0.25;
      } else if (p.kind === 'hoodoo') {
        formation = buildHoodooCluster(14.5 * p.scale, strataMat, capRockMat, darkRockMat);
        formation.rotation.y = i * 0.8;
      } else {
        formation = buildSteppedMesa(5.4 * p.scale, 16.5 * p.scale, strataMat, darkRockMat, capRockMat, i + 1);
      }
      formation.position.set(x, floorY, z);
      group.add(formation);
    }

    // Scattered desert boulders along the valley floor for scale & depth
    const boulderGeo = new THREE.DodecahedronGeometry(1, 0);
    const boulderCount = quality.tier === 'low' ? 10 : 20;
    for (let i = 0; i < boulderCount; i++) {
      const a = ((i / boulderCount) * Math.PI * 2) + 0.2;
      const dist = 12 + (i % 5) * 5.2;
      const b = new THREE.Mesh(boulderGeo, i % 2 === 0 ? darkRockMat : capRockMat);
      const s = 0.7 + (i % 4) * 0.55;
      b.scale.set(s * 1.4, s * 0.65, s);
      b.position.set(Math.sin(a) * dist, floorY + s * 0.25, -Math.cos(a) * dist);
      b.rotation.set(i * 0.3, i * 1.1, i * 0.2);
      group.add(b);
    }

    // Setting desert sun + soft atmospheric glow halo centered cleanly in the canyon gap
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 32),
      new THREE.MeshBasicMaterial({ color: 0xff9a44, transparent: true, opacity: 0.9, fog: false }),
    );
    sun.position.set(0, 10.5, -92);
    const sunHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.MeshBasicMaterial({
        map: createRadialCloudTexture('rgba(255, 160, 75, 0.55)', 'rgba(255, 90, 30, 0)'),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    sunHalo.position.set(0, 10.5, -93);
    group.add(sunHalo, sun);

    addNebulaClouds(group, quality, state, 'rgba(218, 96, 52, 0.3)', 0xb84826);
    addWeatherParticles(group, state, quality.tier === 'low' ? 140 : 320, 0xffbe88, 0.11, -0.7, 3.2);
  },
};
