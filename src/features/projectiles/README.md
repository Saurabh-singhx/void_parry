# Projectiles Feature

Scripted-curve projectile spawner, 9 Void/Earth object definitions, and 3D mesh/timing-ring view pool.

- **Public API**: `index.ts` (`ProjectileSpawner`, `ProjectileViewPool`, `PROJECTILE_REGISTRY`).
- **Events**: Passed to `CombatState` via the `ProjectileProvider` interface in `src/app/`.
- **How to extend**: Add one file in `types/<name>.ts` and register it in `registry.ts` + `config.ts` map pools.
