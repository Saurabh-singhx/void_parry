import * as THREE from 'three';
import type { Vec3Like } from '@shared/types.ts';

interface PooledParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
}

export class ParticlePool {
  public readonly group = new THREE.Group();
  private mesh!: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor(poolSize: number) {
    this.init(poolSize);
  }

  public resize(poolSize: number): void {
    if (this.particles.length === poolSize) return;
    this.group.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.init(poolSize);
  }

  private init(size: number): void {
    const geo = new THREE.OctahedronGeometry(0.11, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, size);
    this.mesh.frustumCulled = false;
    this.particles = [];
    for (let i = 0; i < size; i++) {
      this.particles.push({ active: false, life: 0, maxLife: 0.5, x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, scale: 0, color: new THREE.Color(0xffffff) });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.group.add(this.mesh);
  }

  public clear(): void {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i]!;
      if (!pt.active) continue;
      pt.active = false;
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      dirty = true;
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }

  public spawnBurst(pos: Vec3Like, colorHex: number, count: number, speed: number, scale = 1): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const pt = this.particles[i]!;
      if (pt.active) continue;
      pt.active = true;
      pt.life = 0;
      pt.maxLife = 0.25 + Math.random() * 0.35;
      pt.x = pos.x;
      pt.y = pos.y;
      pt.z = pos.z;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speed * (0.45 + Math.random() * 0.75);
      pt.vx = Math.sin(phi) * Math.cos(theta) * spd;
      pt.vy = Math.abs(Math.cos(phi)) * spd + 1.5;
      pt.vz = Math.sin(phi) * Math.sin(theta) * spd;
      pt.scale = scale * (0.6 + Math.random() * 0.9);
      pt.color.setHex(colorHex);
      spawned++;
    }
  }

  public update(dtSec: number): void {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i]!;
      if (!pt.active) continue;
      pt.life += dtSec;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        dirty = true;
        continue;
      }
      const t = pt.life / pt.maxLife;
      pt.x += pt.vx * dtSec;
      pt.y += pt.vy * dtSec;
      pt.z += pt.vz * dtSec;
      pt.vy -= 14 * dtSec;
      this.dummy.position.set(pt.x, pt.y, pt.z);
      this.dummy.rotation.set(pt.life * 8, pt.life * 6, 0);
      this.dummy.scale.setScalar(pt.scale * (1 - t));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, pt.color);
      dirty = true;
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }
}
