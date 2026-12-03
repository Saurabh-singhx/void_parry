import { describe, expect, it } from 'vitest';
import type { ObjectKind } from '@shared/types.ts';
import {
  PROJECTILE_REGISTRY,
  ProjectileSpawner,
  getEffectiveSpawnWeight,
  isProjectileUnlocked,
} from './index.ts';

describe('Projectile time & score progression', () => {
  it('gates tiered objects behind time OR score thresholds', () => {
    expect(isProjectileUnlocked('asteroid', 0, 0)).toBe(true);
    expect(isProjectileUnlocked('sawblade', 0, 0)).toBe(false);
    expect(isProjectileUnlocked('vending', 0, 0)).toBe(false);
    expect(isProjectileUnlocked('prism', 0, 0)).toBe(false);

    // Unlock by time alone
    expect(isProjectileUnlocked('sawblade', 30, 0)).toBe(true);
    expect(isProjectileUnlocked('drone', 75, 0)).toBe(true);
    expect(isProjectileUnlocked('prism', 140, 0)).toBe(true);

    // Unlock early by high score even at low elapsed time
    expect(isProjectileUnlocked('sawblade', 10, 1000)).toBe(true);
    expect(isProjectileUnlocked('drone', 15, 3500)).toBe(true);
    expect(isProjectileUnlocked('prism', 25, 8500)).toBe(true);
  });

  it('spawns only starter objects at 0s/0pts and unlocks tiered objects as score or time climbs', () => {
    const spawner = new ProjectileSpawner();
    spawner.reset(false, 'rooftop');

    const earlyKinds = new Set<ObjectKind>();
    for (let i = 0; i < 20; i++) {
      const r = 0.09 + ((i * 0.045) % 0.9);
      const p = spawner.update(1000 + i * 1300, { x: 0, y: 0, z: 0 }, () => r, {
        score: 0,
        streak: 0,
      });
      if (p) earlyKinds.add(p.kind);
    }
    expect(earlyKinds.has('sawblade')).toBe(false);
    expect(earlyKinds.has('vending')).toBe(false);
    expect(earlyKinds.has('drone')).toBe(false);
    expect(earlyKinds.has('prism')).toBe(false);

    // High score unlocks all rooftop tiered objects immediately
    spawner.reset(false, 'rooftop');
    const lateKinds = new Set<ObjectKind>();
    for (let i = 0; i < 120; i++) {
      const r = 0.09 + ((i * 0.031) % 0.9);
      const p = spawner.update(150_000 + i * 1000, { x: 0, y: 0, z: 0 }, () => r, {
        score: 9000,
        streak: 15,
      });
      if (p) lateKinds.add(p.kind);
    }
    expect(lateKinds.has('sawblade')).toBe(true);
    expect(lateKinds.has('vending')).toBe(true);
    expect(lateKinds.has('drone')).toBe(true);
    expect(lateKinds.has('prism')).toBe(true);
  });

  it('shifts spawn weights away from starters toward tiered objects over a long run', () => {
    const earlyStarter = getEffectiveSpawnWeight('asteroid', 0, 0);
    const lateStarter = getEffectiveSpawnWeight('asteroid', 180, 10_000);
    const earlyTiered = getEffectiveSpawnWeight('sawblade', 30, 1000);
    const lateTiered = getEffectiveSpawnWeight('sawblade', 180, 10_000);

    expect(lateStarter).toBeLessThan(earlyStarter);
    expect(lateTiered).toBeGreaterThan(earlyTiered);
  });

  it('builds valid non-empty 3D meshes for all 17 registered projectile types', () => {
    const kinds = Object.keys(PROJECTILE_REGISTRY) as ObjectKind[];
    expect(kinds.length).toBe(17);
    for (const k of kinds) {
      const mesh = PROJECTILE_REGISTRY[k].createMesh();
      expect(mesh.children.length).toBeGreaterThan(0);
    }
  });
});
