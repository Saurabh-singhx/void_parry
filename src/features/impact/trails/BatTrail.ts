import * as THREE from 'three';
import { IMPACT_CONFIG } from '../config.ts';

export class BatTrail {
  public readonly mesh: THREE.Mesh;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly points: THREE.Vector3[] = [];
  private readonly maxSegs = IMPACT_CONFIG.maxTrailSegments;

  constructor() {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array((this.maxSegs + 1) * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < this.maxSegs; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setIndex(indices);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
  }

  public clear(): void {
    this.points.length = 0;
    this.mat.opacity = 0;
  }

  public update(sample: { base: THREE.Vector3; tip: THREE.Vector3; active: boolean; isWhiff: boolean; isAwakened: boolean } | null): void {
    if (!sample || !sample.active) {
      this.mat.opacity = Math.max(0, this.mat.opacity - 0.15);
      return;
    }
    this.points.unshift(sample.tip.clone(), sample.base.clone());
    const maxEntries = (this.maxSegs + 1) * 2;
    if (this.points.length > maxEntries) this.points.length = maxEntries;

    const posAttr = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const pairs = Math.floor(this.points.length / 2);
    for (let i = 0; i <= this.maxSegs; i++) {
      const idx = Math.min(i, Math.max(0, pairs - 1));
      const t = this.points[idx * 2] ?? sample.tip;
      const b = this.points[idx * 2 + 1] ?? sample.base;
      const taper = 1 - i / this.maxSegs;
      posAttr.setXYZ(i * 2, t.x, t.y, t.z);
      posAttr.setXYZ(i * 2 + 1, t.x + (b.x - t.x) * taper, t.y + (b.y - t.y) * taper, t.z + (b.z - t.z) * taper);
    }
    posAttr.needsUpdate = true;
    this.mat.color.setHex(sample.isWhiff ? 0x8aa4c2 : sample.isAwakened ? 0xffffff : 0x00f0ff);
    this.mat.opacity = sample.isWhiff ? 0.25 : 0.78;
  }
}
