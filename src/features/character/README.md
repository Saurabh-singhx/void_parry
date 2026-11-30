# Character Feature

Loads rigged PBR GLB models (`hero.glb`, `awakened.glb`, `hat.glb`, `bat.glb`), attaches props to bones, and drives skeletal animations.

- **Public API**: `index.ts` (`CharacterController`, `CHARACTER_CONFIG`, `SWING_REGISTRY`).
- **Events**: Driven by `src/app/` in response to `combat:swing_start`, `combat:contact`, `combat:miss`, `combat:awakened_start`, `combat:game_over`.
- **How to extend**: Add a swing clip to `animation/swings.registry.ts`; tune bone offsets or contact frames in `config.ts`.
