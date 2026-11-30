import * as THREE from 'three';
import type { TransformOffset } from '@shared/types.ts';
import { CHARACTER_CONFIG } from './config.ts';

export function normalizeProp(
  scene: THREE.Object3D,
  targetMeters: number,
  axis: 'width' | 'length',
): THREE.Group {
  const wrapper = new THREE.Group();
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const current = axis === 'width' ? Math.max(size.x, size.z) : Math.max(size.x, size.y, size.z);
  if (current > 0.001) {
    scene.scale.setScalar(targetMeters / current);
  }
  wrapper.add(scene);
  return wrapper;
}

export function attachProceduralHelicalWire(batWrapper: THREE.Group, lengthM: number): void {
  const pts: THREE.Vector3[] = [];
  const turns = 8;
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    const y = lengthM * (0.45 + t * 0.48);
    const r = 0.032 + t * 0.008;
    pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 96, 0.0055, 6, false);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.4, metalness: 0.88 });
  batWrapper.add(new THREE.Mesh(geo, mat));
}

export function findBoneOptional(
  root: THREE.Object3D,
  candidates: readonly string[],
): THREE.Bone | null {
  let found: THREE.Bone | null = null;
  root.traverse((o) => {
    if (found || !(o as THREE.Bone).isBone) return;
    const lower = o.name.toLowerCase();
    for (const c of candidates) {
      if (lower === c.toLowerCase() || lower.endsWith(c.toLowerCase())) {
        found = o as THREE.Bone;
        return;
      }
    }
  });
  return found;
}

export function findBoneOrThrow(
  root: THREE.Object3D,
  candidates: readonly string[],
  label: string,
): THREE.Bone {
  const found = findBoneOptional(root, candidates);
  if (!found) {
    const allBones: string[] = [];
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) allBones.push(o.name);
    });
    throw new Error(
      `Required bone "${label}" not found (tried: ${candidates.join(', ')}). ` +
        `Available bones: ${allBones.slice(0, 12).join(', ') || 'none'}.`,
    );
  }
  return found;
}

export function applyOffset(anchor: THREE.Group, offset: TransformOffset): void {
  anchor.position.set(...offset.position);
  anchor.rotation.set(...offset.rotation);
  anchor.scale.set(...offset.scale);
}

export function createBatMount(rightHandBone: THREE.Bone, batModel: THREE.Object3D): THREE.Group {
  const anchor = new THREE.Group();
  anchor.name = 'BatAnchor';
  rightHandBone.add(anchor);
  anchor.add(batModel);
  applyOffset(anchor, CHARACTER_CONFIG.batOffset);
  return anchor;
}

export function createHatMount(headBone: THREE.Bone, hatModel: THREE.Object3D | null): THREE.Group {
  const anchor = new THREE.Group();
  anchor.name = 'HatAnchor';
  headBone.add(anchor);
  if (hatModel) anchor.add(hatModel);
  applyOffset(anchor, CHARACTER_CONFIG.hatOffset);
  return anchor;
}
