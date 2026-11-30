# Camera Feature

Right-shoulder third-person camera with parry push-in, Core orbit snap, and debug showcase angles.

- **Public API**: `index.ts` (`CameraController`, `CAMERA_CONFIG`, `DebugCameraView`).
- **Events**: Receives push-in/orbit cues and screen-shake offsets from `src/app/`.
- **How to extend**: Tune framing, FOV, or push-in curves in `config.ts`.
