import * as THREE from 'three';
import type { MapId, QualityProfile } from '@shared/types.ts';
import { WORLD_CONFIG } from '../config.ts';
import { createPlatformTexture, createRadialCloudTexture } from '../textures.ts';
import type { MapRuntimeState } from './types.ts';

export function addPlatformDisc(
  group: THREE.Group,
  mapId: MapId,
  quality: QualityProfile,
  ringHex: number,
  roughness: number,
  metalness: number,
  baseColorHex: number,
): void {
  const r = WORLD_CONFIG.platformRadiusM;
  const mat = new THREE.MeshStandardMaterial({
    color: baseColorHex,
    map: createPlatformTexture(mapId),
    roughness: quality.enableReflections ? roughness : Math.min(0.85, roughness + 0.25),
    metalness: quality.enableReflections ? metalness : metalness * 0.5,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.97, 0.34, 48), mat);
  disc.position.y = -0.17;
  group.add(disc);

  const ringGeo = new THREE.RingGeometry(r - 0.09, r + 0.02, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({ color: ringHex, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  ring.position.y = 0.012;
  group.add(ring);
}

export function addStarfield(group: THREE.Group, state: MapRuntimeState, count: number, opacity: number): void {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 55 + Math.random() * 65;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) - 6;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    colors[i * 3] = 0.86;
    colors[i * 3 + 1] = 0.94;
    colors[i * 3 + 2] = 1.0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  state.starPoints = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, opacity }));
  group.add(state.starPoints);
}

export function addNebulaClouds(
  group: THREE.Group,
  quality: QualityProfile,
  state: MapRuntimeState,
  innerRgba: string,
  colorHex: number,
): void {
  if (!quality.enableNebulaClouds) return;
  const tex = createRadialCloudTexture(innerRgba, 'rgba(6, 10, 20, 0)');
  for (const [x, y, z, size] of [[-18, 12, -52, 44], [20, 9, -56, 48], [0, 18, -62, 56]] as const) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size * 0.72),
      new THREE.MeshBasicMaterial({ map: tex, color: colorHex, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    mesh.position.set(x, y, z);
    group.add(mesh);
    state.nebulaMeshes.push(mesh);
  }
}

export function addWeatherParticles(
  group: THREE.Group,
  state: MapRuntimeState,
  count: number,
  colorHex: number,
  size: number,
  speedY: number,
  driftX: number,
): void {
  state.weatherSpeedY = speedY;
  state.weatherDriftX = driftX;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 32;
    pos[i * 3 + 1] = Math.random() * 18;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 32 - 4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  state.weatherPoints = new THREE.Points(geo, new THREE.PointsMaterial({ color: colorHex, size, transparent: true, opacity: 0.72, depthWrite: false }));
  group.add(state.weatherPoints);
}
