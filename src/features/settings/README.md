# Settings Feature

Persisted user preferences modal, input/audio offset slider, tap-to-beat calibration, volume sliders, quality tier, and accessibility toggles.

- **Public API**: `index.ts` (`SettingsController`, `SETTINGS_CONFIG`, `SettingsCallbacks`).
- **Events**: Emits `onChanged` and `onCalibrationTick` to `src/app/`.
- **How to extend**: Add fields to `UserSettings` in `@shared/types.ts`, defaults in `config.ts`, and controls in `index.html`.
