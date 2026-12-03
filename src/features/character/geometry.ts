import * as THREE from 'three';

/** Smooth the noisy imported normals across UV seams without changing the rig. */
export function smoothHeroNormals(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const index = geometry.index;
  if (!position || !normal || !index) return;

  const lookup = new Map<string, number>();
  const vertexIds: number[] = [];
  const neighbors: Set<number>[] = [];
  let normals: THREE.Vector3[] = [];
  for (let i = 0; i < position.count; i++) {
    const key = `${position.getX(i)},${position.getY(i)},${position.getZ(i)}`;
    let id = lookup.get(key);
    if (id === undefined) {
      id = lookup.size;
      lookup.set(key, id);
      normals.push(new THREE.Vector3());
      neighbors.push(new Set());
    }
    vertexIds.push(id);
    normals[id]!.x += normal.getX(i);
    normals[id]!.y += normal.getY(i);
    normals[id]!.z += normal.getZ(i);
  }
  normals.forEach((n) => n.normalize());

  for (let i = 0; i < index.count; i += 3) {
    const triangle = [vertexIds[index.getX(i)]!, vertexIds[index.getX(i + 1)]!, vertexIds[index.getX(i + 2)]!];
    for (const a of triangle) {
      for (const b of triangle) if (a !== b) neighbors[a]!.add(b);
    }
  }
  for (let pass = 0; pass < 6; pass++) {
    normals = normals.map((n, id) => {
      const average = n.clone().multiplyScalar(2);
      for (const neighbor of neighbors[id]!) average.add(normals[neighbor]!);
      return average.normalize();
    });
  }
  for (let i = 0; i < normal.count; i++) {
    const n = normals[vertexIds[i]!]!;
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  normal.needsUpdate = true;
}
