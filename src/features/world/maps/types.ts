import type * as THREE from 'three';
import type { MapId, QualityProfile } from '@shared/types.ts';

export interface MapLights {
  hemi: THREE.HemisphereLight;
  rim: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  accent: THREE.PointLight;
}

export interface MapRuntimeState {
  starPoints: THREE.Points | null;
  weatherPoints: THREE.Points | null;
  weatherSpeedY: number;
  weatherDriftX: number;
  nebulaMeshes: THREE.Mesh[];
  auroraMeshes: THREE.Mesh[];
  wreckEmbers: THREE.Points | null;
  debrisMesh: THREE.InstancedMesh | null;
  debrisData: Array<{ angle: number; radius: number; y: number; speed: number; rotSpeed: number; scale: number }>;
}

export interface MapBuilder {
  id: MapId;
  build(group: THREE.Group, lights: MapLights, quality: QualityProfile, state: MapRuntimeState): void;
}
