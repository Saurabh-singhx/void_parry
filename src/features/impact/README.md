# Impact Feature

Hit feedback visual system: per-event hit presets, stylized 2D impact frames (≤3/s), instanced particles, bat trails, and screen shake.

- **Public API**: `index.ts` (`ImpactController`, `HIT_PRESET_REGISTRY`, `IMPACT_CONFIG`).
- **Events**: Triggered by `src/app/` on `combat:contact`, `combat:miss`, and `combat:awakened_start`.
- **How to extend**: Add a preset file in `presets/<name>.ts` and register it in `registry.ts`.
