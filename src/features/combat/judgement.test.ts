import { describe, expect, it } from 'vitest';
import type { MapId, ObjectCombatSpec, ObjectKind, ProjectileSnapshot, Vec3Like } from '@shared/types.ts';
import {
  calculatePoints,
  calculateStreakMultiplier,
  CombatState,
  getDamageForOutcome,
  isMissConfirmed,
  isWithinFacingCone,
  judgePress,
  type ProjectileProvider,
} from './index.ts';

const TEST_SPECS: Record<ObjectKind, ObjectCombatSpec> = {
  asteroid: { kind: 'asteroid', label: 'ASTEROID', isHeavyImpact: false, blockDamage: 6, missDamage: 20, scoreMultiplier: 1, travelTimeFactor: 1, weight: 0.5, curveArcHeight: 0.9 },
  shard: { kind: 'shard', label: 'SHARD', isHeavyImpact: false, blockDamage: 6, missDamage: 20, scoreMultiplier: 1.5, travelTimeFactor: 0.84, weight: 0.3, curveArcHeight: 1.4 },
  heavy: { kind: 'heavy', label: 'HEAVY', isHeavyImpact: true, blockDamage: 10, missDamage: 30, scoreMultiplier: 2, travelTimeFactor: 1.24, weight: 0.2, curveArcHeight: 0.5 },
  core: { kind: 'core', label: 'CORE', isHeavyImpact: false, blockDamage: 6, missDamage: 20, scoreMultiplier: 5, travelTimeFactor: 0.96, weight: 0.08, curveArcHeight: 1.2 },
  cone: { kind: 'cone', label: 'CONE', isHeavyImpact: false, blockDamage: 6, missDamage: 20, scoreMultiplier: 1.2, travelTimeFactor: 0.94, weight: 0.3, curveArcHeight: 1.1 },
  tire: { kind: 'tire', label: 'TIRE', isHeavyImpact: false, blockDamage: 6, missDamage: 20, scoreMultiplier: 1.4, travelTimeFactor: 0.98, weight: 0.3, curveArcHeight: 0.85 },
  barrel: { kind: 'barrel', label: 'BARREL', isHeavyImpact: true, blockDamage: 10, missDamage: 30, scoreMultiplier: 2.2, travelTimeFactor: 1.22, weight: 0.2, curveArcHeight: 0.65 },
  sign: { kind: 'sign', label: 'SIGN', isHeavyImpact: false, blockDamage: 6, missDamage: 20, scoreMultiplier: 1.6, travelTimeFactor: 0.86, weight: 0.28, curveArcHeight: 1.35 },
  hydrant: { kind: 'hydrant', label: 'HYDRANT', isHeavyImpact: true, blockDamage: 8, missDamage: 25, scoreMultiplier: 1.8, travelTimeFactor: 1.12, weight: 0.24, curveArcHeight: 0.75 },
  sawblade: { kind: 'sawblade', label: 'SAWBLADE', isHeavyImpact: false, blockDamage: 7, missDamage: 22, scoreMultiplier: 1.9, travelTimeFactor: 0.8, weight: 0.28, curveArcHeight: 0.9 },
  vending: { kind: 'vending', label: 'VENDING', isHeavyImpact: true, blockDamage: 11, missDamage: 32, scoreMultiplier: 2.4, travelTimeFactor: 1.26, weight: 0.22, curveArcHeight: 0.52 },
  cryospike: { kind: 'cryospike', label: 'CRYO LANCE', isHeavyImpact: false, blockDamage: 6, missDamage: 22, scoreMultiplier: 1.85, travelTimeFactor: 0.78, weight: 0.28, curveArcHeight: 1.1 },
  drone: { kind: 'drone', label: 'DRONE', isHeavyImpact: false, blockDamage: 7, missDamage: 24, scoreMultiplier: 2.3, travelTimeFactor: 0.84, weight: 0.24, curveArcHeight: 1.35 },
  anvil: { kind: 'anvil', label: 'ANVIL', isHeavyImpact: true, blockDamage: 12, missDamage: 34, scoreMultiplier: 2.6, travelTimeFactor: 1.2, weight: 0.2, curveArcHeight: 0.6 },
  turbine: { kind: 'turbine', label: 'TURBINE', isHeavyImpact: true, blockDamage: 10, missDamage: 30, scoreMultiplier: 2.5, travelTimeFactor: 1.05, weight: 0.22, curveArcHeight: 0.75 },
  satellite: { kind: 'satellite', label: 'SATELLITE', isHeavyImpact: true, blockDamage: 10, missDamage: 32, scoreMultiplier: 3.4, travelTimeFactor: 0.92, weight: 0.18, curveArcHeight: 1.9 },
  prism: { kind: 'prism', label: 'VOID PRISM', isHeavyImpact: true, blockDamage: 10, missDamage: 35, scoreMultiplier: 6.0, travelTimeFactor: 0.88, weight: 0.14, curveArcHeight: 1.4 },
};

function createStubProvider(): ProjectileProvider {
  let id = 1;
  let nextSpawn = 900;
  return {
    reset(_practice: boolean, _mapId: MapId) {
      id = 1;
      nextSpawn = 900;
    },
    update(gameTimeMs: number, playerPos: Vec3Like) {
      if (gameTimeMs < nextSpawn) return null;
      nextSpawn = gameTimeMs + 1200;
      return {
        id: id++,
        kind: 'asteroid',
        state: 'incoming',
        spawnTimeMs: gameTimeMs,
        arrivalTimeMs: gameTimeMs + 1500,
        travelTimeMs: 1500,
        spawnAngleRad: 0,
        targetHeightM: 1.25,
        startPos: { x: playerPos.x, y: 2.5, z: playerPos.z - 30 },
        pos: { x: playerPos.x, y: 2.5, z: playerPos.z - 30 },
        launchVel: { x: 0, y: 0, z: 0 },
        postStateTimeMs: 0,
        holdAtStrikeZone: false,
        scheduledContactTimeMs: null,
        scheduledOutcome: null,
        scheduledDeltaMs: 0,
        scheduledConverted: false,
        warningPlayed: false,
        spinAxis: { x: 0, y: 1, z: 0 },
      };
    },
    evaluatePosition(proj: ProjectileSnapshot, gameTimeMs: number, playerPos: Vec3Like, out: Vec3Like) {
      const t = Math.min(1, Math.max(0, (gameTimeMs - proj.spawnTimeMs) / proj.travelTimeMs));
      out.x = playerPos.x;
      out.y = 1.25;
      out.z = playerPos.z - 30 * (1 - t) - 1.55;
    },
    getObjectSpec(kind: ObjectKind) {
      return TEST_SPECS[kind];
    },
  };
}

describe('Void Parry — Timing Window Edges (Desktop)', () => {
  const T = 2000;

  it('parries on exact desktop edges: d = -30 ms, d = 0 ms, d = 120 ms', () => {
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T + 30, platform: 'desktop', isAwakened: false, withinFacingCone: true }).outcome).toBe('parry');
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T, platform: 'desktop', isAwakened: false, withinFacingCone: true }).outcome).toBe('parry');
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T - 120, platform: 'desktop', isAwakened: false, withinFacingCone: true }).outcome).toBe('parry');
  });

  it('blocks just past desktop parry edge (121 ms) through 300 ms', () => {
    const b1 = judgePress({ arrivalTimeMs: T, pressTimeMs: T - 121, platform: 'desktop', isAwakened: false, withinFacingCone: true });
    expect(b1.outcome).toBe('block');
    expect(b1.deltaMs).toBe(121);
    const b2 = judgePress({ arrivalTimeMs: T, pressTimeMs: T - 300, platform: 'desktop', isAwakened: false, withinFacingCone: true });
    expect(b2.outcome).toBe('block');
    expect(b2.deltaMs).toBe(300);
  });

  it('whiffs at 301 ms early and beyond late grace (-31 ms)', () => {
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T - 301, platform: 'desktop', isAwakened: false, withinFacingCone: true }).outcome).toBe('whiff');
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T + 31, platform: 'desktop', isAwakened: false, withinFacingCone: true }).outcome).toBe('whiff');
  });

  it('confirms miss only after 30 ms late grace on desktop', () => {
    expect(isMissConfirmed(T, T + 30, 'desktop')).toBe(false);
    expect(isMissConfirmed(T, T + 31, 'desktop')).toBe(true);
  });
});

describe('Void Parry — Timing Window Edges (Mobile)', () => {
  const T = 3000;

  it('parries on exact mobile edges: d = -40 ms and d = 140 ms', () => {
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T + 40, platform: 'mobile', isAwakened: false, withinFacingCone: true }).outcome).toBe('parry');
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T - 140, platform: 'mobile', isAwakened: false, withinFacingCone: true }).outcome).toBe('parry');
  });

  it('blocks from 141 ms to 320 ms and whiffs at 321 ms on mobile', () => {
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T - 141, platform: 'mobile', isAwakened: false, withinFacingCone: true }).outcome).toBe('block');
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T - 320, platform: 'mobile', isAwakened: false, withinFacingCone: true }).outcome).toBe('block');
    expect(judgePress({ arrivalTimeMs: T, pressTimeMs: T - 321, platform: 'mobile', isAwakened: false, withinFacingCone: true }).outcome).toBe('whiff');
  });

  it('confirms miss only after 40 ms late grace on mobile', () => {
    expect(isMissConfirmed(T, T + 40, 'mobile')).toBe(false);
    expect(isMissConfirmed(T, T + 41, 'mobile')).toBe(true);
  });
});

describe('Void Parry — Contact Time-Warping & Facing Cone', () => {
  const T = 2000;

  it('clamps wind-up to 50-300 ms and holds object at strike zone on late-grace hit', () => {
    const late = judgePress({ arrivalTimeMs: T, pressTimeMs: T + 20, platform: 'desktop', isAwakened: false, withinFacingCone: true });
    expect(late.outcome).toBe('parry');
    expect(late.windupMs).toBe(50);
    expect(late.contactTimeMs).toBe(T + 70);
    expect(late.holdAtStrikeZone).toBe(true);

    const exact = judgePress({ arrivalTimeMs: T, pressTimeMs: T - 100, platform: 'desktop', isAwakened: false, withinFacingCone: true });
    expect(exact.windupMs).toBe(100);
    expect(exact.contactTimeMs).toBe(T);
    expect(exact.holdAtStrikeZone).toBe(false);
  });

  it('requires object within 70 deg of facing direction', () => {
    const degToRad = (d: number) => (d * Math.PI) / 180;
    expect(isWithinFacingCone(0, degToRad(70))).toBe(true);
    expect(isWithinFacingCone(0, degToRad(-70))).toBe(true);
    expect(isWithinFacingCone(0, degToRad(71))).toBe(false);
  });
});

describe('Void Parry — Awakened Mode & Scoring Formula', () => {
  it('converts blocks to parries while Awakened', () => {
    const res = judgePress({ arrivalTimeMs: 2000, pressTimeMs: 1800, platform: 'desktop', isAwakened: true, withinFacingCone: true });
    expect(res.rawOutcome).toBe('block');
    expect(res.outcome).toBe('parry');
    expect(res.convertedByAwakened).toBe(true);
  });

  it('computes streak multiplier capped at 3', () => {
    expect(calculateStreakMultiplier(0)).toBe(1);
    expect(calculateStreakMultiplier(5)).toBe(1.5);
    expect(calculateStreakMultiplier(10)).toBe(2.0);
    expect(calculateStreakMultiplier(20)).toBe(3.0);
    expect(calculateStreakMultiplier(50)).toBe(3.0);
  });

  it('computes points and damage across Void and Earth objects', () => {
    expect(calculatePoints({ outcome: 'parry', objectSpec: TEST_SPECS.core, streakAfterHit: 10, isAwakened: true })).toBe(2000);
    expect(calculatePoints({ outcome: 'block', objectSpec: TEST_SPECS.heavy, streakAfterHit: 0, isAwakened: false })).toBe(80);
    expect(getDamageForOutcome('block', TEST_SPECS.barrel)).toBe(10);
    expect(getDamageForOutcome('miss', TEST_SPECS.barrel)).toBe(30);
    expect(getDamageForOutcome('block', TEST_SPECS.asteroid)).toBe(6);
    expect(getDamageForOutcome('miss', TEST_SPECS.asteroid)).toBe(20);
  });

  it('triggers Awakened after 8 parries, converts blocks, and ends on 1 miss', () => {
    const state = new CombatState(createStubProvider());
    state.reset(false, 'void');
    let t = 0;
    const stepMs = 1000 / 120;

    let awakenedTriggered = false;
    let convertedBlockSeen = false;

    for (let i = 0; i < 4000 && !awakenedTriggered; i++) {
      t += stepMs;
      for (const e of state.step(stepMs / 1000, t, 'desktop')) {
        if (e.type === 'awakened_start') awakenedTriggered = true;
      }
      const target = state.getEarliestUnresolved();
      if (target && target.arrivalTimeMs - t <= 60 && target.arrivalTimeMs - t >= 40) {
        state.handleSmashPress(t, 'desktop', false);
      }
    }
    expect(awakenedTriggered).toBe(true);
    expect(state.isAwakened).toBe(true);

    for (let i = 0; i < 1000 && !convertedBlockSeen; i++) {
      t += stepMs;
      for (const e of state.step(stepMs / 1000, t, 'desktop')) {
        if (e.type === 'contact' && e.convertedByAwakened && e.outcome === 'parry') convertedBlockSeen = true;
      }
      const target = state.getEarliestUnresolved();
      if (target && target.arrivalTimeMs - t <= 220 && target.arrivalTimeMs - t >= 190) {
        state.handleSmashPress(t, 'desktop', false);
      }
    }
    expect(convertedBlockSeen).toBe(true);

    let endedByMiss = false;
    for (let i = 0; i < 1000 && !endedByMiss; i++) {
      t += stepMs;
      for (const e of state.step(stepMs / 1000, t, 'desktop')) {
        if (e.type === 'awakened_end' && e.reason === 'miss') endedByMiss = true;
      }
    }
    expect(endedByMiss).toBe(true);
    expect(state.isAwakened).toBe(false);
  });

  it('punishes mashing smash clearly worse than timed play', () => {
    const runSim = (mash: boolean) => {
      const state = new CombatState(createStubProvider());
      state.reset(false, 'void');
      let t = 0;
      const stepMs = 1000 / 120;
      for (let i = 0; i < 2500 && !state.gameOver; i++) {
        t += stepMs;
        state.step(stepMs / 1000, t, 'desktop');
        const target = state.getEarliestUnresolved();
        if (mash) {
          if (i % 12 === 0) state.handleSmashPress(t, 'desktop', false);
        } else if (target && target.arrivalTimeMs - t <= 60 && target.arrivalTimeMs - t >= 40) {
          state.handleSmashPress(t, 'desktop', false);
        }
      }
      return { score: state.score, health: state.health };
    };
    const timed = runSim(false);
    const mashed = runSim(true);
    expect(timed.score).toBeGreaterThan(mashed.score * 3);
    expect(timed.health).toBeGreaterThan(mashed.health);
  });

  it('advances parry_1 -> parry_2 -> parry_3 on consecutive parries, and resets to parry_1 on block', () => {
    const state = new CombatState(createStubProvider());
    state.reset(false, 'void');
    let t = 0;
    const stepMs = 1000 / 120;
    const swings: string[] = [];

    const waitAndPress = (targetDeltaMs: number) => {
      for (let i = 0; i < 600; i++) {
        t += stepMs;
        state.step(stepMs / 1000, t, 'desktop');
        const target = state.getEarliestUnresolved();
        if (target && target.arrivalTimeMs - t <= targetDeltaMs + 10 && target.arrivalTimeMs - t >= targetDeltaMs - 10) {
          const evs = state.handleSmashPress(t, 'desktop', false);
          for (const e of evs) if (e.type === 'swing_start') swings.push(e.swingType);
          return;
        }
      }
    };

    waitAndPress(50);  // streak 0 -> parry_1 (streak becomes 1)
    waitAndPress(50);  // streak 1 -> parry_2 (streak becomes 2)
    waitAndPress(50);  // streak 2 -> parry_3 (stays >= 2)
    waitAndPress(50);  // streak 3 -> parry_3 (stays on parry_3 until whiff/block/miss!)
    waitAndPress(200); // Block -> parry_1 & resets streak to 0
    waitAndPress(50);  // streak 0 -> parry_1
    waitAndPress(50);  // streak 1 -> parry_2

    expect(swings).toEqual(['parry_1', 'parry_2', 'parry_3', 'parry_3', 'parry_1', 'parry_1', 'parry_2']);
  });
});
