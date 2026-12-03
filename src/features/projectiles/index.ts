export { PROJECTILES_CONFIG, type ProjectileUnlockRule } from './config.ts';
export { PROJECTILE_REGISTRY, getProjectileDef } from './registry.ts';
export {
  ProjectileSpawner,
  getEffectiveSpawnWeight,
  isProjectileUnlocked,
  sampleDifficulty,
} from './spawner.ts';
export { ProjectileViewPool } from './pool.ts';
export type { ProjectileTypeDef } from './types/base.ts';
