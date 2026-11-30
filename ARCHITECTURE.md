# Void Parry — Architecture Guide

Dependencies flow strictly one way (enforced by ESLint via `npm run lint`):
`src/main.ts` -> `src/app/` -> `src/features/<name>/index.ts` -> `src/core/` & `src/shared/`.
Features never import other features; `features/combat/` imports zero Three.js, DOM, or Web Audio code.

## To Change X, Edit Y

| To change... | Edit... |
| :--- | :--- |
| Timing windows, damage, Awakened duration, streak multiplier | `src/features/combat/config.ts` |
| Pure judgement, scoring, or Awakened state rules | `src/features/combat/judgement.ts`, `scoring.ts`, `combatState.ts` |
| Character GLB paths, hat/bat bone offsets, IK toggle | `src/features/character/config.ts` |
| Swing clip names or contact-frame markers | `src/features/character/animation/swings.registry.ts` |
| Animation layers, locomotion, reactions, IK, lookAt | `src/features/character/animation/*.ts` |
| Projectile spawn pacing, difficulty ramp, map object pools | `src/features/projectiles/config.ts` |
| Individual projectile mesh, spin, or damage | `src/features/projectiles/types/<kind>.ts` |
| Hit particles, impact frames, or screen shake per event | `src/features/impact/presets/<event>.ts` |
| Camera offset, FOV, parry push-in, or Core orbit snap | `src/features/camera/config.ts` |
| SFX synth, adaptive music layers, or vibration patterns | `src/features/audio/config.ts`, `sfx.ts`, `music.ts` |
| Arena lighting, platforms, sky, or weather per map | `src/features/world/maps/<map>.ts` |
| HUD layout/popups, Menus, or Settings/Calibration | `src/features/hud/`, `menus/`, `settings/` |
| Quality tiers & DPR caps | `src/features/quality/config.ts` |

## Recipes

### 1. Add a New Projectile Object
1. Add the new union member to `ObjectKind` in `src/shared/types.ts`.
2. Create `src/features/projectiles/types/<name>.ts` exporting a `ProjectileTypeDef`.
3. Register it in `src/features/projectiles/registry.ts` and include its key in any map pools in `src/features/projectiles/config.ts`.

### 2. Add a New Swing
1. Add the new swing ID to `SwingType` in `src/shared/types.ts` and export the matching clip in `hero.glb`.
2. Add one entry to `SWING_REGISTRY` in `src/features/character/animation/swings.registry.ts` with its `clipName` and `contactFraction`.

### 3. Add a New Hit Effect
1. Create `src/features/impact/presets/<name>.ts` exporting a `HitPreset`.
2. Register it in `HIT_PRESET_REGISTRY` in `src/features/impact/registry.ts`.
