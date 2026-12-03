import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { smoothHeroNormals } from './geometry.ts';

describe('hero surface normals', () => {
  it('softens isolated normal spikes without changing the mesh or animation attributes', () => {
    const geometry = new THREE.PlaneGeometry(1, 1, 4, 4);
    const normal = geometry.getAttribute('normal');
    normal.setXYZ(12, 1, 0, 0);
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(normal.count * 4).fill(0.25), 4));
    const preserved = ['position', 'uv', 'skinWeight'].map((name) => ({ name, values: Array.from(geometry.getAttribute(name).array) }));
    const indices = Array.from(geometry.index!.array);

    smoothHeroNormals(geometry);

    expect(normal.getZ(12)).toBeGreaterThan(0.95);
    for (const { name, values } of preserved) expect(Array.from(geometry.getAttribute(name).array)).toEqual(values);
    expect(Array.from(geometry.index!.array)).toEqual(indices);
    for (let i = 0; i < normal.count; i++) {
      expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 5);
    }
  });

  it('keeps shading continuous across duplicated UV seam vertices', () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, 1, 0, 0, 0, 1, 0,
      0, 0, 0, 0, 1, 0, -1, 0, 0,
    ], 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([
      1, 0, 0, 0, 0, 1, 0, 0, 1,
      0, 0, 1, 0, 0, 1, 0, 0, 1,
    ], 3));
    geometry.setIndex([0, 1, 2, 3, 4, 5]);

    smoothHeroNormals(geometry);

    const normal = geometry.getAttribute('normal');
    expect(new THREE.Vector3().fromBufferAttribute(normal, 0))
      .toEqual(new THREE.Vector3().fromBufferAttribute(normal, 3));
    expect(new THREE.Vector3().fromBufferAttribute(normal, 2))
      .toEqual(new THREE.Vector3().fromBufferAttribute(normal, 4));
  });
});
