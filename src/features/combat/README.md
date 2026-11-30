# Combat Feature

Pure game rules with zero Three.js, DOM, or Web Audio dependencies: timing judgement, health, streak scoring, Awakened mode, and whiff lockout.

- **Public API**: `index.ts` (`CombatState`, `judgePress`, `calculatePoints`, `COMBAT_CONFIG`).
- **Events**: Emits `CombatEvent` arrays consumed by `src/app/` (`swing_start`, `contact`, `miss`, `whiff`, `awakened_start`, `awakened_end`, `game_over`).
- **How to extend**: Adjust timing windows, damage, or Awakened charge in `config.ts`; add unit tests in `judgement.test.ts`.
