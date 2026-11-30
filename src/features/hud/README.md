# HUD Feature

In-game comic-book HUD overlay: segmented health bar, 8-segment Awakened charge ring, score, streak counter, popups, and debug strip.

- **Public API**: `index.ts` (`HudController`, `HUD_CONFIG`, `HudSnapshot`).
- **Events**: Updated each frame by `src/app/` and triggered on combat contact/miss/whiff/streak milestones.
- **How to extend**: Adjust popup timings or segment counts in `config.ts`.
