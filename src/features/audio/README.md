# Audio Feature

Procedural Web Audio API sound effects, adaptive two-layer music, hit ducking, miss muffling, and mobile haptics.

- **Public API**: `index.ts` (`AudioEngine`, `AUDIO_CONFIG`).
- **Events**: Triggered by `src/app/` on combat events and calibration ticks.
- **How to extend**: Add a synth helper in `sfx.ts` and wire it in `AudioEngine.ts`.
