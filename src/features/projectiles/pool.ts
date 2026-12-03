import * as THREE from 'three';
import type { ProjectileSnapshot } from '@shared/types.ts';
import { getProjectileDef } from './registry.ts';

/**
 * Manages active 3D projectile meshes and the shrinking timing ring on the nearest target.
 */
export class ProjectileViewPool {
  public readonly group = new THREE.Group();
  public showTimingRing = true;

  private readonly activeMeshes = new Map<number, THREE.Group>();
  private readonly timingRingGroup = new THREE.Group();
  private readonly timingOuterRing: THREE.Mesh;
  private readonly timingInnerRing: THREE.Mesh;
  private readonly timingOuterMat: THREE.MeshBasicMaterial;
  private readonly timingInnerMat: THREE.MeshBasicMaterial;

  constructor() {
    this.timingOuterMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthTest: false });
    this.timingInnerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthTest: false });
    this.timingOuterRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.04, 36), this.timingOuterMat);
    this.timingInnerRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.69, 36), this.timingInnerMat);
    this.timingRingGroup.add(this.timingOuterRing, this.timingInnerRing);
    this.timingRingGroup.visible = false;
    this.timingRingGroup.renderOrder = 20;
    this.group.add(this.timingRingGroup);
  }

  public clear(): void {
    for (const m of this.activeMeshes.values()) this.group.remove(m);
    this.activeMeshes.clear();
    this.timingRingGroup.visible = false;
  }

  public sync(
    projectiles: readonly ProjectileSnapshot[],
    earliestId: number | null,
    gameTimeMs: number,
    dtSec: number,
    camera: THREE.Camera,
  ): void {
    const seen = new Set<number>();
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i]!;
      seen.add(p.id);
      let mesh = this.activeMeshes.get(p.id);
      if (!mesh) {
        mesh = getProjectileDef(p.kind).createMesh();
        this.activeMeshes.set(p.id, mesh);
        this.group.add(mesh);
      }
      mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
      const spin = getProjectileDef(p.kind).spinSpeed * dtSec;
      mesh.rotation.x += p.spinAxis.x * spin;
      mesh.rotation.y += p.spinAxis.y * spin;
      mesh.rotation.z += p.spinAxis.z * spin;
      for (const child of mesh.children) {
        const sx = child.userData.localSpinX as number | undefined;
        const sy = child.userData.localSpinY as number | undefined;
        const sz = child.userData.localSpinZ as number | undefined;
        if (sx) child.rotation.x += sx * dtSec;
        if (sy) child.rotation.y += sy * dtSec;
        if (sz) child.rotation.z += sz * dtSec;
      }
    }

    for (const [id, mesh] of this.activeMeshes) {
      if (!seen.has(id)) {
        this.group.remove(mesh);
        this.activeMeshes.delete(id);
      }
    }

    const nearest = earliestId !== null ? projectiles.find((p) => p.id === earliestId) : undefined;
    if (this.showTimingRing && nearest && nearest.state === 'incoming') {
      const remainingMs = nearest.arrivalTimeMs - gameTimeMs;
      const norm = Math.max(0, Math.min(1, remainingMs / Math.max(400, nearest.travelTimeMs)));
      this.timingRingGroup.visible = true;
      this.timingRingGroup.position.set(nearest.pos.x, nearest.pos.y, nearest.pos.z);
      this.timingRingGroup.lookAt(camera.position);
      this.timingOuterRing.scale.setScalar(0.65 + norm * 2.15);

      if (remainingMs <= 140 && remainingMs >= -40) {
        this.timingOuterMat.color.setHex(nearest.kind === 'core' ? 0xffd600 : 0x00f0ff);
        this.timingInnerMat.opacity = 0.95;
      } else if (remainingMs <= 320) {
        this.timingOuterMat.color.setHex(0xffb833);
        this.timingInnerMat.opacity = 0.55;
      } else {
        this.timingOuterMat.color.setHex(nearest.kind === 'core' ? 0xffd600 : 0x8bb6e8);
        this.timingInnerMat.opacity = 0.38;
      }
    } else {
      this.timingRingGroup.visible = false;
    }
  }
}
