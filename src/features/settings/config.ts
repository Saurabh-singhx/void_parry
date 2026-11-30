import type { UserSettings } from '@shared/types.ts';

export const SETTINGS_CONFIG = {
  storageKey: 'void_parry_settings_v1',
  offsetMinMs: -100,
  offsetMaxMs: 100,
  calibrationBpm: 100,
  calibrationBeats: 8,
  defaults: {
    inputOffsetMs: 0,
    sfxVolume: 0.85,
    musicVolume: 0.45,
    quality: 'auto',
    mapId: 'void',
    showTimingRing: true,
    enableFlashes: true,
    enableShake: true,
    enableVibration: true,
    showDebug: false,
  } satisfies UserSettings,
} as const;
