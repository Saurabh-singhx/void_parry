import type { MapId, ObjectKind } from '@shared/types.ts';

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
  mapPools: {
    void: ['asteroid', 'shard', 'heavy', 'tire', 'sign'],
    rooftop: ['cone', 'tire', 'sign', 'barrel', 'hydrant', 'shard'],
    desert: ['tire', 'barrel', 'sign', 'cone', 'asteroid', 'heavy'],
    overpass: ['cone', 'sign', 'tire', 'hydrant', 'barrel'],
    arctic: ['barrel', 'tire', 'hydrant', 'cone', 'shard', 'heavy'],
  } satisfies Record<MapId, readonly ObjectKind[]>,
} as const;
