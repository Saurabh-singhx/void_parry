import type { ObjectKind } from '@shared/types.ts';
import type { ProjectileTypeDef } from './types/base.ts';
import { asteroidDef } from './types/asteroid.ts';
import { barrelDef } from './types/barrel.ts';
import { coneDef } from './types/cone.ts';
import { coreDef } from './types/core.ts';
import { heavyDef } from './types/heavy.ts';
import { hydrantDef } from './types/hydrant.ts';
import { shardDef } from './types/shard.ts';
import { signDef } from './types/sign.ts';
import { tireDef } from './types/tire.ts';

/**
 * Adding a new object = 1 file in types/ + 1 line in PROJECTILE_REGISTRY.
 */
export const PROJECTILE_REGISTRY: Record<ObjectKind, ProjectileTypeDef> = {
  asteroid: asteroidDef,
  shard: shardDef,
  heavy: heavyDef,
  core: coreDef,
  cone: coneDef,
  tire: tireDef,
  barrel: barrelDef,
  sign: signDef,
  hydrant: hydrantDef,
};

export function getProjectileDef(kind: ObjectKind): ProjectileTypeDef {
  return PROJECTILE_REGISTRY[kind];
}
