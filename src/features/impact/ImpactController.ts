import * as THREE from 'three';
import type { ObjectKind, QualityProfile, Vec3Like } from '@shared/types.ts';
import { IMPACT_CONFIG } from './config.ts';
import { ImpactFrameOverlay } from './frames/ImpactFrameOverlay.ts';
import { ParticlePool } from './particles/ParticlePool.ts';
import { HIT_PRESET_REGISTRY, resolveContactPreset } from './registry.ts';
import { ScreenShake } from './shake/ScreenShake.ts';
import { BatTrail } from './trails/BatTrail.ts';

export class ImpactController {
  public readonly group = new THREE.Group();
  public readonly particles: ParticlePool;
  public readonly frames = new ImpactFrameOverlay();
  public readonly shake = new ScreenShake();
  public readonly trail = new BatTrail();

  private readonly shockwaveMesh: THREE.Mesh;
  private readonly shockwaveMat: THREE.MeshBasicMaterial;
  private shockwaveTimer = 0;
  private readonly tmpVec = new THREE.Vector3();

  constructor(quality: QualityProfile) {
    this.particles = new ParticlePool(quality.particlePoolSize);
    this.group.add(this.particles.group, this.trail.mesh);

    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockwaveMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), this.shockwaveMat);
    this.shockwaveMesh.visible = false;
    this.group.add(this.shockwaveMesh);
  }

  public applyQuality(quality: QualityProfile): void {
    this.particles.resize(quality.particlePoolSize);
  }

  public clear(): void {
    this.particles.clear();
    this.frames.clear();
    this.shake.reset();
    this.trail.clear();
    this.shockwaveTimer = 0;
    this.shockwaveMesh.visible = false;
  }

  public triggerContact(params: {
    outcome: 'parry' | 'block';
    objectKind: ObjectKind;
    isHeavyImpact: boolean;
    isAwakened: boolean;
    pos: Vec3Like;
    camera: THREE.Camera;
    nowRealMs: number;
  }): { pushIn: boolean; orbitSnap: boolean } {
    const preset = resolveContactPreset(params);
    for (const b of preset.bursts) {
      this.particles.spawnBurst(params.pos, b.colorHex, b.count, b.speed, b.scale);
    }
    this.shake.add(preset.shake);
    if (preset.frameStyle) {
      const s = this.project(params.pos, params.camera);
      this.frames.trigger(preset.frameStyle, s.x, s.y, params.nowRealMs, preset.frameDurationMs);
    }
    return {
      pushIn: preset.cameraPushIn,
      orbitSnap: preset.cameraOrbitSnap || (params.outcome === 'parry' && params.objectKind === 'core'),
    };
  }

  public triggerMiss(pos: Vec3Like, camera: THREE.Camera, nowRealMs: number): void {
    const preset = HIT_PRESET_REGISTRY.miss;
    for (const b of preset.bursts) {
      this.particles.spawnBurst(pos, b.colorHex, b.count, b.speed, b.scale);
    }
    this.shake.add(preset.shake);
    const s = this.project(pos, camera);
    this.frames.trigger('miss', s.x, s.y, nowRealMs, preset.frameDurationMs);
  }

  public triggerAwakening(playerPos: Vec3Like): void {
    const preset = HIT_PRESET_REGISTRY.awakening;
    this.shockwaveTimer = IMPACT_CONFIG.awakeningShockwaveDurationSec;
    this.shockwaveMesh.visible = true;
    this.shockwaveMesh.position.set(playerPos.x, 1.1, playerPos.z);
    this.shockwaveMesh.scale.setScalar(0.5);
    for (const b of preset.bursts) {
      this.particles.spawnBurst({ x: playerPos.x, y: 1.1, z: playerPos.z }, b.colorHex, b.count, b.speed, b.scale);
    }
    this.shake.add(preset.shake);
  }

  public update(realDtSec: number): void {
    this.particles.update(realDtSec);
    this.frames.update(realDtSec);
    if (this.shockwaveTimer > 0) {
      this.shockwaveTimer = Math.max(0, this.shockwaveTimer - realDtSec);
      const p = 1 - this.shockwaveTimer / IMPACT_CONFIG.awakeningShockwaveDurationSec;
      this.shockwaveMesh.scale.setScalar(0.5 + p * 9.5);
      this.shockwaveMat.opacity = (1 - p) * 0.85;
      if (this.shockwaveTimer <= 0) this.shockwaveMesh.visible = false;
    }
  }

  private project(pos: Vec3Like, camera: THREE.Camera): { x: number; y: number } {
    this.tmpVec.set(pos.x, pos.y, pos.z).project(camera);
    return { x: this.tmpVec.x * 0.5 + 0.5, y: -this.tmpVec.y * 0.5 + 0.5 };
  }
}
