import * as THREE from 'three';
import type { MapId, QualityProfile } from '@shared/types.ts';
import { MAP_REGISTRY } from './maps/registry.ts';
import type { MapLights, MapRuntimeState } from './maps/types.ts';

export class WorldController {
  public readonly group = new THREE.Group();
  private readonly mapGroup = new THREE.Group();
  private readonly lights: MapLights;
  private readonly dummyObj = new THREE.Object3D();

  private currentMap: MapId;
  private quality: QualityProfile;
  private lightShafts: THREE.Mesh[] = [];
  private awakenedFactor = 0;
  private state: MapRuntimeState = this.emptyState();

  constructor(quality: QualityProfile, initialMap: MapId = 'void') {
    this.quality = quality;
    this.currentMap = initialMap;

    const hemi = new THREE.HemisphereLight(0x5573a6, 0x0c101d, 0.65);
    const rim = new THREE.DirectionalLight(0x44e6ff, 2.8);
    rim.position.set(2, 6.5, -10);
    const fill = new THREE.DirectionalLight(0xfff1df, 1.45);
    fill.position.set(-5.5, 5.5, 7.5);
    const accent = new THREE.PointLight(0xff6b2b, 3.0, 11, 1.5);
    accent.position.set(-3.1, 0.9, -1.7);

    this.lights = { hemi, rim, fill, accent };
    this.group.add(hemi, rim, fill, accent, this.mapGroup);
    this.buildMap(initialMap);
  }

  public setMap(mapId: MapId): void {
    if (this.currentMap === mapId && this.mapGroup.children.length > 0) return;
    this.currentMap = mapId;
    this.buildMap(mapId);
  }

  public applyQuality(quality: QualityProfile): void {
    this.quality = quality;
    this.buildMap(this.currentMap);
  }

  public resetEffects(): void {
    this.awakenedFactor = 0;
  }

  private emptyState(): MapRuntimeState {
    return { starPoints: null, weatherPoints: null, weatherSpeedY: -12, weatherDriftX: 0, nebulaMeshes: [], auroraMeshes: [], wreckEmbers: null, debrisMesh: null, debrisData: [] };
  }

  private buildMap(mapId: MapId): void {
    this.mapGroup.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    this.mapGroup.clear();
    this.lightShafts = [];
    this.state = this.emptyState();

    if (this.quality.enableLightShafts) {
      const geo = new THREE.PlaneGeometry(5.5, 42);
      for (let i = 0; i < 4; i++) {
        const shaft = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({
            color: mapId === 'desert' ? 0xffc87a : mapId === 'arctic' ? 0x8cffdf : 0xbfe8ff,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
          }),
        );
        shaft.position.set(-18 + i * 12, 14, -42 - (i % 2) * 8);
        shaft.rotation.z = -0.22 + i * 0.14;
        this.mapGroup.add(shaft);
        this.lightShafts.push(shaft);
      }
    }

    MAP_REGISTRY[mapId].build(this.mapGroup, this.lights, this.quality, this.state);
  }

  public update(dtSec: number, elapsedSec: number, isAwakened: boolean): void {
    this.awakenedFactor += ((isAwakened ? 1 : 0) - this.awakenedFactor) * Math.min(1, dtSec * 3.5);
    this.lights.accent.intensity = 2.8 + Math.sin(elapsedSec * 7.2) * 0.45;
    this.lights.rim.intensity = 2.7 + this.awakenedFactor * 1.6;

    if (this.state.wreckEmbers) {
      const ep = this.state.wreckEmbers.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (ep) {
        for (let i = 0; i < ep.count; i++) {
          let y = ep.getY(i) + dtSec * (0.45 + (i % 4) * 0.12);
          if (y > 2.2) y = 0.18;
          ep.setY(i, y);
        }
        ep.needsUpdate = true;
      }
    }

    if (this.state.starPoints) {
      this.state.starPoints.rotation.y += dtSec * (0.008 + this.awakenedFactor * 0.025);
    }

    if (this.state.weatherPoints) {
      const wp = this.state.weatherPoints.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (wp) {
        for (let i = 0; i < wp.count; i++) {
          let x = wp.getX(i) + this.state.weatherDriftX * dtSec;
          let y = wp.getY(i) + this.state.weatherSpeedY * dtSec;
          if (y < 0) y = 18;
          if (x > 16) x = -16;
          if (x < -16) x = 16;
          wp.setXY(i, x, y);
        }
        wp.needsUpdate = true;
      }
    }

    for (let i = 0; i < this.state.nebulaMeshes.length; i++) {
      const m = this.state.nebulaMeshes[i]!;
      m.rotation.z += dtSec * (0.015 + this.awakenedFactor * 0.16) * (i % 2 === 0 ? 1 : -1);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.42 + this.awakenedFactor * 0.28;
    }

    for (let i = 0; i < this.state.auroraMeshes.length; i++) {
      const a = this.state.auroraMeshes[i]!;
      a.position.x = -14 + i * 14 + Math.sin(elapsedSec * 0.65 + i) * 3.5;
      (a.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(elapsedSec * 1.8 + i) * 0.15 + this.awakenedFactor * 0.3;
    }

    for (let i = 0; i < this.lightShafts.length; i++) {
      const s = this.lightShafts[i]!;
      (s.material as THREE.MeshBasicMaterial).opacity = this.awakenedFactor * 0.26 * (0.65 + 0.35 * Math.sin(elapsedSec * 3.2 + i * 1.4));
    }

    if (this.state.debrisMesh) {
      for (let i = 0; i < this.state.debrisData.length; i++) {
        const d = this.state.debrisData[i]!;
        d.angle += d.speed * dtSec;
        this.dummyObj.position.set(Math.cos(d.angle) * d.radius, d.y, Math.sin(d.angle) * d.radius);
        this.dummyObj.rotation.set(elapsedSec * d.rotSpeed, elapsedSec * d.rotSpeed * 0.7, 0);
        this.dummyObj.scale.setScalar(d.scale);
        this.dummyObj.updateMatrix();
        this.state.debrisMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.state.debrisMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
