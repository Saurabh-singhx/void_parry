export interface TimingWindowConfig {
  parryMinMs: number;
  parryMaxMs: number;
  blockMaxMs: number;
  lateGraceMs: number;
}

export const COMBAT_CONFIG = {
  arena: {
    platformRadiusM: 4.0,
    playerMoveSpeedMps: 5.2,
    accelMs: 120,
    stopMs: 100,
    turnDamping: 12.0,
    strikeZoneOffsetM: 1.55,
    smashFacingConeDeg: 70,
  },
  timing: {
    desktop: {
      parryMinMs: -30,
      parryMaxMs: 120,
      blockMaxMs: 300,
      lateGraceMs: 30,
    } satisfies TimingWindowConfig,
    mobile: {
      parryMinMs: -40,
      parryMaxMs: 140,
      blockMaxMs: 320,
      lateGraceMs: 40,
    } satisfies TimingWindowConfig,
    whiffLockoutMs: 400,
    hitRecoveryMs: 150,
    minWindupMs: 50,
    maxWindupMs: 300,
    lateGraceContactDelayMs: 50,
  },
  health: {
    max: 100,
    start: 100,
  },
  awakened: {
    chargeRequired: 8,
    durationMs: 10_000,
    scoreMultiplier: 2,
    transformDurationMs: 800,
    dissolveDurationMs: 400,
  },
  scoring: {
    baseParry: 100,
    baseBlock: 40,
    streakStep: 5,
    streakStepBonus: 0.5,
    maxStreakMultiplier: 3.0,
    storageKeyBestScore: 'void_parry_best_score_v1',
    storageKeyBestStreak: 'void_parry_best_streak_v1',
  },
  hitStopMs: {
    parry: 80,
    block: 35,
    miss: 60,
    whiff: 0,
    heavyParry: 130,
    heavyBlock: 70,
    coreParry: 160,
    coreBlock: 60,
    awakening: 800,
    awakenedHit: 90,
  },
  practice: {
    targetParries: 3,
  },
} as const;
