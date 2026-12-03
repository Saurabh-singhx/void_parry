import * as THREE from 'three';
import { createAuroraTexture, createGlacierIceTexture } from '../textures.ts';
import { addPlatformDisc, addStarfield, addWeatherParticles } from './shared.ts';
import type { MapBuilder } from './types.ts';

function buildGlacierRidge(
  width: number,
  height: number,
  iceMat: THREE.Material,
  deepIceMat: THREE.Material,
  snowMat: THREE.Material,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  // Broad snowy ice shelf base
  const shelf = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.78, width, height * 0.24, 7), snowMat);
  shelf.position.y = height * 0.12;
  shelf.rotation.y = seed * 0.5;
  g.add(shelf);

  // Main jagged peak + flanking crystalline peaks
  const mainPeak = new THREE.Mesh(new THREE.ConeGeometry(width * 0.52, height * 0.92, 6), iceMat);
  mainPeak.position.set(0, height * 0.52, 0);
  mainPeak.rotation.y = seed * 0.9;

  const sidePeakA = new THREE.Mesh(new THREE.ConeGeometry(width * 0.36, height * 0.68, 5), deepIceMat);
  sidePeakA.position.set(-width * 0.42, height * 0.38, width * 0.18);
  sidePeakA.rotation.z = 0.12;

  const sidePeakB = new THREE.Mesh(new THREE.ConeGeometry(width * 0.32, height * 0.56, 5), iceMat);
  sidePeakB.position.set(width * 0.44, height * 0.32, -width * 0.14);
  sidePeakB.rotation.z = -0.14;

  g.add(mainPeak, sidePeakA, sidePeakB);
  return g;
}

function buildIceSpireCluster(
  height: number,
  iceMat: THREE.Material,
  deepIceMat: THREE.Material,
  snowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const baseFloe = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.1, 0.9, 7), snowMat);
  baseFloe.position.y = 0.45;
  g.add(baseFloe);

  const spires = [
    { x: 0, z: 0, h: height, r: 1.55, tiltZ: 0.06, mat: iceMat },
    { x: 1.85, z: 0.9, h: height * 0.7, r: 1.15, tiltZ: -0.18, mat: deepIceMat },
    { x: -1.65, z: 1.1, h: height * 0.56, r: 0.95, tiltZ: 0.2, mat: iceMat },
  ];
  for (const s of spires) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 5), s.mat);
    m.position.set(s.x, s.h * 0.5 + 0.2, s.z);
    m.rotation.z = s.tiltZ;
    g.add(m);
  }
  return g;
}

function buildIceArch(span: number, height: number, iceMat: THREE.Material, deepIceMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pillarGeo = new THREE.CylinderGeometry(span * 0.13, span * 0.24, height * 0.85, 6);
  const leftPillar = new THREE.Mesh(pillarGeo, iceMat);
  leftPillar.position.set(-span * 0.42, height * 0.42, 0);
  leftPillar.rotation.z = -0.15;

  const rightPillar = new THREE.Mesh(pillarGeo, deepIceMat);
  rightPillar.position.set(span * 0.42, height * 0.42, 0);
  rightPillar.rotation.z = 0.15;

  const spanArc = new THREE.Mesh(new THREE.TorusGeometry(span * 0.4, span * 0.1, 5, 10, Math.PI), iceMat);
  spanArc.position.set(0, height * 0.58, 0);
  spanArc.scale.set(1, 0.78, 1.3);

  g.add(leftPillar, rightPillar, spanArc);
  return g;
}

function buildOutpostStation(snowMat: THREE.Material, deepIceMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xd9e6f2, roughness: 0.42, metalness: 0.45 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x29394d, roughness: 0.4, metalness: 0.8 });
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff9a3c });

  // Raised ice shelf foundation
  const shelf = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 1.4, 8), snowMat);
  shelf.position.y = 0.45;
  const subIce = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.7, 0.7, 8), deepIceMat);
  subIce.position.y = 0.15;

  // Main pressurized geodesic research dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hullMat,
  );
  dome.position.set(0, 1.05, 0);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.35, 0.45, 12), steelMat);
  collar.position.set(0, 1.25, 0);

  // Warm lit research windows around dome base
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.12), warmWinMat);
    win.position.set(Math.sin(a) * 2.1, 1.72, Math.cos(a) * 2.1);
    win.rotation.y = a;
    g.add(win);
  }

  // Side airlock module + radio mast with beacon
  const airlock = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.4), hullMat);
  airlock.position.set(2.15, 1.65, 0.4);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 3.6, 6), steelMat);
  mast.position.set(-1.6, 2.8, -0.9);
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.35, 10, 1, true), hullMat);
  dish.position.set(-1.6, 3.65, -0.75);
  dish.rotation.x = Math.PI * 0.7;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), beaconMat);
  beacon.position.set(-1.6, 4.68, -0.9);

  g.add(subIce, shelf, dome, collar, airlock, mast, dish, beacon);
  return g;
}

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

    const iceTex = createGlacierIceTexture();
    const iceMat = new THREE.MeshStandardMaterial({
      map: iceTex,
      emissive: 0x104460,
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.18,
      flatShading: true,
    });
    const deepIceMat = new THREE.MeshStandardMaterial({
      color: 0x266f96,
      emissive: 0x0b334d,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.22,
      flatShading: true,
    });
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xd9eef8,
      roughness: 0.72,
      metalness: 0.05,
      flatShading: true,
    });

    // Chiseled glacier pedestal anchoring the arena disc down into the frozen sea
    const arenaBase = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 5.8, 1.65, 12), deepIceMat);
    arenaBase.position.y = -0.98;
    const seaIce = new THREE.Mesh(
      new THREE.CircleGeometry(115, 40),
      new THREE.MeshStandardMaterial({ color: 0x0d2234, roughness: 0.24, metalness: 0.62 }),
    );
    seaIce.rotation.x = -Math.PI / 2;
    seaIce.position.y = -1.6;
    group.add(arenaBase, seaIce);

    // Grounded Arctic Research Outpost on the left flank (outside projectile corridor)
    const outpost = buildOutpostStation(snowMat, deepIceMat);
    outpost.position.set(-11.5, -1.6, -15.5);
    outpost.rotation.y = 0.55;
    group.add(outpost);

    // Secondary supply beacon pylon on right-mid ice floe
    const relayPylon = new THREE.Group();
    relayPylon.position.set(12.5, -1.6, -17.5);
    const pylonFloe = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.7, 0.75, 7), snowMat);
    pylonFloe.position.y = 0.35;
    const pylonTower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.32, 3.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x2b3c4e, metalness: 0.75, roughness: 0.4 }),
    );
    pylonTower.position.y = 2.4;
    const pylonLight = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4effc6 }));
    pylonLight.position.y = 4.35;
    relayPylon.add(pylonFloe, pylonTower, pylonLight);
    group.add(relayPylon);

    // Glacial formations framing an open central aurora corridor (-Z)
    const seaY = -1.6;
    const placements: Array<{ angleDeg: number; dist: number; kind: 'ridge' | 'spire' | 'arch'; scale: number }> = [
      // Left & right foreground/midground flanks
      { angleDeg: -38, dist: 36, kind: 'ridge', scale: 1.0 },
      { angleDeg: 36, dist: 38, kind: 'ridge', scale: 1.1 },
      { angleDeg: -58, dist: 28, kind: 'spire', scale: 0.9 },
      { angleDeg: 58, dist: 29, kind: 'spire', scale: 0.95 },
      // Mid-distance ice bridge & glacier walls
      { angleDeg: 27, dist: 58, kind: 'arch', scale: 1.05 },
      { angleDeg: -28, dist: 62, kind: 'ridge', scale: 1.25 },
      { angleDeg: -78, dist: 46, kind: 'ridge', scale: 1.15 },
      { angleDeg: 80, dist: 48, kind: 'arch', scale: 0.95 },
      // Low distant horizon glaciers leaving center aurora clear
      { angleDeg: -15, dist: 82, kind: 'spire', scale: 0.65 },
      { angleDeg: 16, dist: 84, kind: 'ridge', scale: 0.68 },
      { angleDeg: -108, dist: 42, kind: 'ridge', scale: 1.1 },
      { angleDeg: 110, dist: 44, kind: 'spire', scale: 1.05 },
      { angleDeg: -142, dist: 50, kind: 'ridge', scale: 1.15 },
      { angleDeg: 145, dist: 52, kind: 'ridge', scale: 1.1 },
      { angleDeg: -172, dist: 56, kind: 'spire', scale: 0.9 },
      { angleDeg: 170, dist: 58, kind: 'ridge', scale: 1.0 },
    ];

    const count = quality.tier === 'low' ? 10 : placements.length;
    for (let i = 0; i < count; i++) {
      const p = placements[i]!;
      const rad = (p.angleDeg * Math.PI) / 180;
      const x = Math.sin(rad) * p.dist;
      const z = -Math.cos(rad) * p.dist;

      let formation: THREE.Group;
      if (p.kind === 'arch') {
        formation = buildIceArch(10.5 * p.scale, 13.5 * p.scale, iceMat, deepIceMat);
        formation.rotation.y = -rad + Math.PI * 0.25;
      } else if (p.kind === 'spire') {
        formation = buildIceSpireCluster(12.5 * p.scale, iceMat, deepIceMat, snowMat);
        formation.rotation.y = i * 0.85;
      } else {
        formation = buildGlacierRidge(5.8 * p.scale, 14.5 * p.scale, iceMat, deepIceMat, snowMat, i + 1);
      }
      formation.position.set(x, seaY, z);
      group.add(formation);
    }

    // Scattered flat ice floes across the frozen sea floor
    const floeCount = quality.tier === 'low' ? 8 : 16;
    const floeGeo = new THREE.CylinderGeometry(1, 1.15, 0.35, 7);
    for (let i = 0; i < floeCount; i++) {
      const a = (i / floeCount) * Math.PI * 2 + 0.35;
      const dist = 10 + (i % 4) * 5.5;
      const floe = new THREE.Mesh(floeGeo, i % 2 === 0 ? snowMat : deepIceMat);
      const s = 1.1 + (i % 3) * 0.65;
      floe.scale.set(s * 1.3, 1, s);
      floe.position.set(Math.sin(a) * dist, seaY + 0.12, -Math.cos(a) * dist);
      floe.rotation.y = i * 1.2;
      group.add(floe);
    }

    // Soft-edged aurora curtains spanning the open night sky
    const auroraTex = createAuroraTexture();
    for (let i = 0; i < 3; i++) {
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(66, 22),
        new THREE.MeshBasicMaterial({
          map: auroraTex,
          color: i === 1 ? 0x56ffd0 : 0x4ad4ff,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      curtain.position.set(-14 + i * 14, 19 + i * 2.2, -52 - i * 6);
      curtain.rotation.y = -0.18 + i * 0.18;
      group.add(curtain);
      state.auroraMeshes.push(curtain);
    }

    addStarfield(group, state, Math.floor(quality.starCount * 0.7), 0.75);
    addWeatherParticles(group, state, quality.tier === 'low' ? 180 : 400, 0xe8f7ff, 0.1, -1.8, 0.9);
  },
};
