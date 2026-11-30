export const AUDIO_CONFIG = {
  defaultSfxVolume: 0.85,
  defaultMusicVolume: 0.45,
  musicStepMs: 250,
  pitchJitterRange: 0.1,
  sampleVariants: [0.97, 1.0, 1.03] as readonly number[],
  vibrateParryMs: 25,
  vibrateMissPattern: [45, 40, 55] as readonly number[],
  vibrateAwakenPattern: [30, 30, 80] as readonly number[],
} as const;
