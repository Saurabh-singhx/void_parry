import type * as THREE from 'three';
import type { ObjectCombatSpec } from '@shared/types.ts';

export interface ProjectileTypeDef extends ObjectCombatSpec {
  radius: number;
  spinSpeed: number;
  sideWaveAmp: number;
  createMesh(): THREE.Group;
}
