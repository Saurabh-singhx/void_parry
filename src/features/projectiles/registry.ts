import type { ObjectKind } from '@shared/types.ts';
import type { ProjectileTypeDef } from './types/base.ts';
import { anvilDef } from './types/anvil.ts';
import { asteroidDef } from './types/asteroid.ts';
import { barrelDef } from './types/barrel.ts';
import { coneDef } from './types/cone.ts';
import { coreDef } from './types/core.ts';
import { cryospikeDef } from './types/cryospike.ts';
import { droneDef } from './types/drone.ts';
import { heavyDef } from './types/heavy.ts';
import { hydrantDef } from './types/hydrant.ts';
import { prismDef } from './types/prism.ts';
import { satelliteDef } from './types/satellite.ts';
import { sawbladeDef } from './types/sawblade.ts';
import { shardDef } from './types/shard.ts';
import { signDef } from './types/sign.ts';
import { tireDef } from './types/tire.ts';
import { turbineDef } from './types/turbine.ts';
import { vendingDef } from './types/vending.ts';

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
  sawblade: sawbladeDef,
  vending: vendingDef,
  cryospike: cryospikeDef,
  drone: droneDef,
  anvil: anvilDef,
  turbine: turbineDef,
  satellite: satelliteDef,
  prism: prismDef,
};

export function getProjectileDef(kind: ObjectKind): ProjectileTypeDef {
  return PROJECTILE_REGISTRY[kind];
}
