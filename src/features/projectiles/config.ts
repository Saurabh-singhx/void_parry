import type { MapId, ObjectKind } from '@shared/types.ts';

export interface ProjectileUnlockRule {
  readonly minTimeSec: number;
  readonly minScore: number;
}

export const PROJECTILES_CONFIG = {
  spawnDistanceM: 34.0,
  strikeZoneOffsetM: 1.55,
  spawnFrontArcDeg: 120,
  minArrivalSpacingMs: 450,
  difficulty: {
    rampDurationSec: 180,
    startTravelTimeSec: 1.8,
    endTravelTimeSec: 0.9,
    startSpawnGapSec: 1.4,
    endSpawnGapSec: 0.55,
    coreSpawnChance: 0.08,
  },
  practice: {
    spawnIntervalMs: 1950,
    travelTimeMs: 1650,
  },
  unlockRules: {
    sawblade: { minTimeSec: 30, minScore: 1000 },
    vending: { minTimeSec: 40, minScore: 1400 },
    cryospike: { minTimeSec: 30, minScore: 1000 },
    drone: { minTimeSec: 75, minScore: 3500 },
    anvil: { minTimeSec: 80, minScore: 3800 },
    turbine: { minTimeSec: 90, minScore: 4500 },
    satellite: { minTimeSec: 125, minScore: 7000 },
    prism: { minTimeSec: 140, minScore: 8500 },
  } satisfies Partial<Record<ObjectKind, ProjectileUnlockRule>>,
  mapPools: {
    void: ['asteroid', 'shard', 'heavy', 'tire', 'sign', 'sawblade', 'cryospike', 'anvil', 'satellite', 'prism'],
    rooftop: ['cone', 'tire', 'sign', 'barrel', 'hydrant', 'shard', 'sawblade', 'vending', 'drone', 'prism'],
    desert: ['tire', 'barrel', 'sign', 'cone', 'asteroid', 'heavy', 'anvil', 'turbine', 'satellite', 'prism'],
    overpass: ['cone', 'sign', 'tire', 'hydrant', 'barrel', 'sawblade', 'vending', 'drone', 'anvil', 'turbine', 'prism'],
    arctic: ['barrel', 'tire', 'hydrant', 'cone', 'shard', 'heavy', 'cryospike', 'drone', 'turbine', 'satellite', 'prism'],
  } satisfies Record<MapId, readonly ObjectKind[]>,
} as const;
