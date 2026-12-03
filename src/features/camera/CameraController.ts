import * as THREE from 'three';
import type { Vec3Like } from '@shared/types.ts';
import { CAMERA_CONFIG } from './config.ts';

export type DebugCameraView = 'game' | 'front' | 'back' | 'side' | 'midswing';
export type LabCameraView = DebugCameraView | 'top' | 'close' | 'orbit';

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private pushInTimerMs = 0;
  private orbitSnapTimerMs = 0;
  private orbitSnapDir = 1;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(CAMERA_CONFIG.baseFov, aspect, 0.1, 200);
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public resetEffects(): void {
    this.pushInTimerMs = 0;
    this.orbitSnapTimerMs = 0;
    this.orbitSnapDir = 1;
  }

  public triggerParryPushIn(): void {
    this.pushInTimerMs = CAMERA_CONFIG.parryPushInDurationMs;
  }

  public triggerCoreOrbitSnap(): void {
    this.orbitSnapTimerMs = CAMERA_CONFIG.coreOrbitDurationMs;
    this.orbitSnapDir *= -1;
  }

  public updateGameplay(realDtSec: number, playerPos: Vec3Like, shake: { x: number; y: number }): void {
    let pushIn = 0;
    if (this.pushInTimerMs > 0) {
      this.pushInTimerMs = Math.max(0, this.pushInTimerMs - realDtSec * 1000);
      pushIn =
        Math.sin((this.pushInTimerMs / CAMERA_CONFIG.parryPushInDurationMs) * Math.PI) *
        CAMERA_CONFIG.parryPushInM;
    }

    let orbitRad = 0;
    if (this.orbitSnapTimerMs > 0) {
      this.orbitSnapTimerMs = Math.max(0, this.orbitSnapTimerMs - realDtSec * 1000);
      const p = this.orbitSnapTimerMs / CAMERA_CONFIG.coreOrbitDurationMs;
      orbitRad = Math.sin(p * Math.PI) * ((CAMERA_CONFIG.coreOrbitSnapDeg * Math.PI) / 180) * this.orbitSnapDir;
    }

    const baseBack = CAMERA_CONFIG.offsetBackM - pushIn;
    const baseRight = CAMERA_CONFIG.offsetRightM;
    const camX = playerPos.x * 0.55 + baseRight * Math.cos(orbitRad) + baseBack * Math.sin(orbitRad) + shake.x;
    const camZ = playerPos.z * 0.55 - baseRight * Math.sin(orbitRad) + baseBack * Math.cos(orbitRad);
    const camY = CAMERA_CONFIG.offsetUpM + shake.y;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(playerPos.x * 0.4, CAMERA_CONFIG.lookUpM, playerPos.z * 0.4 - CAMERA_CONFIG.lookAheadM);
  }

  public updateShowcase(view: DebugCameraView): void {
    if (view === 'front') {
      this.camera.position.set(0, 1.35, -3.1);
      this.camera.lookAt(0, 1.0, 0);
    } else if (view === 'back') {
      this.camera.position.set(0, 1.35, 3.1);
      this.camera.lookAt(0, 1.0, 0);
    } else if (view === 'side' || view === 'midswing') {
      this.camera.position.set(3.2, 1.3, 0.2);
      this.camera.lookAt(0, 1.0, 0);
    } else {
      this.camera.position.set(-0.75, 1.48, 3.35);
      this.camera.lookAt(-0.55, 1.05, 0);
    }
  }

  public updateLabView(
    view: LabCameraView,
    realDtSec: number,
    playerPos: Vec3Like,
    shake: { x: number; y: number },
    orbit?: { yawRad: number; pitchRad: number; distanceM: number },
  ): void {
    if (view === 'game') {
      this.updateGameplay(realDtSec, playerPos, shake);
      return;
    }
    const px = playerPos.x;
    const pz = playerPos.z;
    if (view === 'front') {
      this.camera.position.set(px + shake.x, 1.35 + shake.y, pz - 3.3);
      this.camera.lookAt(px, 1.0, pz);
    } else if (view === 'back') {
      this.camera.position.set(px + shake.x, 1.45 + shake.y, pz + 3.4);
      this.camera.lookAt(px, 1.0, pz);
    } else if (view === 'side' || view === 'midswing') {
      this.camera.position.set(px + 3.4 + shake.x, 1.35 + shake.y, pz + 0.15);
      this.camera.lookAt(px, 1.0, pz);
    } else if (view === 'top') {
      this.camera.position.set(px + shake.x, 9.5 + shake.y, pz + 2.8);
      this.camera.lookAt(px, 0.4, pz - 1.2);
    } else if (view === 'close') {
      this.camera.position.set(px + 1.45 + shake.x, 1.38 + shake.y, pz - 1.95);
      this.camera.lookAt(px, 1.05, pz);
    } else if (view === 'orbit') {
      const yaw = orbit?.yawRad ?? 0.55;
      const pitch = orbit?.pitchRad ?? 0.35;
      const dist = orbit?.distanceM ?? 4.6;
      const cosP = Math.cos(pitch);
      this.camera.position.set(
        px + Math.sin(yaw) * cosP * dist + shake.x,
        1.1 + Math.sin(pitch) * dist + shake.y,
        pz + Math.cos(yaw) * cosP * dist,
      );
      this.camera.lookAt(px, 1.05, pz);
    }
  }
}
