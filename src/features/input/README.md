# Input Feature

Unified desktop (WASD/Arrows, Space/J/Left-click, Esc/P) and mobile multi-touch (floating joystick + Smash button) controller.

- **Public API**: `index.ts` (`InputController`, `INPUT_CONFIG`).
- **Events**: Emits `onSmash`, `onPauseToggle`, and `onFirstGesture` callbacks to `src/app/`.
- **How to extend**: Adjust joystick radius in `config.ts` or add bindings in `InputController.ts`.
