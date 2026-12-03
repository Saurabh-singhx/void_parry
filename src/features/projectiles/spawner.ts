import type { MapId, ObjectKind, ProjectileProgressContext, ProjectileSnapshot, Vec3Like } from '@shared/types.ts';
import { PROJECTILES_CONFIG } from './config.ts';
import { getProjectileDef } from './registry.ts';

export function sampleDifficulty(elapsedSec: number): { travelTimeSec: number; spawnGapSec: number; progress: number } {
  const d = PROJECTILES_CONFIG.difficulty;
  const progress = Math.max(0, Math.min(1, elapsedSec / d.rampDurationSec));
  return {
    travelTimeSec: d.startTravelTimeSec + (d.endTravelTimeSec - d.startTravelTimeSec) * progress,
    spawnGapSec: d.startSpawnGapSec + (d.endSpawnGapSec - d.startSpawnGapSec) * progress,
    progress,
  };
}

export function isProjectileUnlocked(kind: ObjectKind, elapsedSec: number, score: number): boolean {
  const rule = (PROJECTILES_CONFIG.unlockRules as Partial<Record<ObjectKind, { minTimeSec: number; minScore: number }>>)[kind];
  if (!rule) return true;
  return elapsedSec >= rule.minTimeSec || score >= rule.minScore;
}

export function getEffectiveSpawnWeight(kind: ObjectKind, elapsedSec: number, score: number): number {
  const baseWeight = getProjectileDef(kind).weight;
  const isTiered = kind in PROJECTILES_CONFIG.unlockRules;
  const progress = Math.max(0, Math.min(1, Math.max(elapsedSec / 180, score / 10_000)));
  if (isTiered) {
    return baseWeight * (1 + progress * 0.6);
  }
  return baseWeight * (1 - progress * 0.35);
}

export class ProjectileSpawner {
  private nextId = 1;
  private nextSpawnTimeMs = 900;
  private lastScheduledArrivalMs = -10_000;
  private practiceMode = false;
  private practiceIndex = 0;
  private mapId: MapId = 'void';

  public reset(practiceMode: boolean, mapId: MapId = 'void'): void {
    this.nextId = 1;
    this.practiceMode = practiceMode;
    this.mapId = mapId;
    this.practiceIndex = 0;
    this.nextSpawnTimeMs = practiceMode ? 750 : 900;
    this.lastScheduledArrivalMs = -10_000;
  }

  public getObjectSpec(kind: ObjectKind) {
    return getProjectileDef(kind);
  }

  public update(
    gameTimeMs: number,
    playerPos: Vec3Like,
    rng: () => number = Math.random,
    progress?: ProjectileProgressContext,
  ): ProjectileSnapshot | null {
    if (gameTimeMs < this.nextSpawnTimeMs) return null;

    const elapsedSec = gameTimeMs / 1000;
    const score = progress?.score ?? 0;
    const diff = sampleDifficulty(elapsedSec);
    let kind: ObjectKind;
    let travelTimeMs: number;
    let spawnAngleRad: number;
    let targetHeightM: number;

    if (this.practiceMode) {
      const pool = PROJECTILES_CONFIG.mapPools[this.mapId];
      kind = this.practiceIndex % 4 === 3 ? 'core' : (pool[0] ?? 'asteroid');
      travelTimeMs = PROJECTILES_CONFIG.practice.travelTimeMs;
      const patternDeg = [0, -22, 22, 0, -15, 15];
      spawnAngleRad = ((patternDeg[this.practiceIndex % patternDeg.length] ?? 0) * Math.PI) / 180;
      targetHeightM = 1.25;
      this.practiceIndex += 1;
    } else {
      kind = this.pickKind(rng, elapsedSec, score);
      const spec = getProjectileDef(kind);
      travelTimeMs = Math.round(diff.travelTimeSec * spec.travelTimeFactor * 1000);
      const halfArc = ((PROJECTILES_CONFIG.spawnFrontArcDeg * 0.5) * Math.PI) / 180;
      spawnAngleRad = (rng() * 2 - 1) * halfArc;
      targetHeightM = 0.85 + rng() * 0.9;
    }

    let arrivalTimeMs = gameTimeMs + travelTimeMs;
    if (arrivalTimeMs < this.lastScheduledArrivalMs + PROJECTILES_CONFIG.minArrivalSpacingMs) {
      arrivalTimeMs = this.lastScheduledArrivalMs + PROJECTILES_CONFIG.minArrivalSpacingMs;
      travelTimeMs = arrivalTimeMs - gameTimeMs;
    }
    this.lastScheduledArrivalMs = arrivalTimeMs;

    const gapMs = this.practiceMode
      ? PROJECTILES_CONFIG.practice.spawnIntervalMs
      : Math.max(PROJECTILES_CONFIG.minArrivalSpacingMs, diff.spawnGapSec * 1000);
    this.nextSpawnTimeMs = gameTimeMs + gapMs;

    const dist = PROJECTILES_CONFIG.spawnDistanceM;
    const startX = playerPos.x + Math.sin(spawnAngleRad) * dist;
    const startZ = playerPos.z - Math.cos(spawnAngleRad) * dist;
    const startY = targetHeightM + 1.8 + (rng() - 0.5) * 1.4;
    const sx = rng() * 2 - 1;
    const sy = rng() * 2 - 1;
    const sz = rng() * 2 - 1;
    const sl = Math.hypot(sx, sy, sz) || 1;

    return {
      id: this.nextId++,
      kind,
      state: 'incoming',
      spawnTimeMs: gameTimeMs,
      arrivalTimeMs,
      travelTimeMs,
      spawnAngleRad,
      targetHeightM,
      startPos: { x: startX, y: startY, z: startZ },
      pos: { x: startX, y: startY, z: startZ },
      launchVel: { x: 0, y: 0, z: 0 },
      postStateTimeMs: 0,
      holdAtStrikeZone: false,
      scheduledContactTimeMs: null,
      scheduledOutcome: null,
      scheduledDeltaMs: 0,
      scheduledConverted: false,
      warningPlayed: false,
      spinAxis: { x: sx / sl, y: sy / sl, z: sz / sl },
    };
  }

  public evaluatePosition(proj: ProjectileSnapshot, gameTimeMs: number, playerPos: Vec3Like, out: Vec3Like): void {
    const spec = getProjectileDef(proj.kind);
    const dx = proj.startPos.x - playerPos.x;
    const dz = proj.startPos.z - playerPos.z;
    const len = Math.hypot(dx, dz) || 1;
    const dirX = dx / len;
    const dirZ = dz / len;

    const strikeX = playerPos.x + dirX * PROJECTILES_CONFIG.strikeZoneOffsetM;
    const strikeY = proj.targetHeightM;
    const strikeZ = playerPos.z + dirZ * PROJECTILES_CONFIG.strikeZoneOffsetM;

    if (proj.holdAtStrikeZone && proj.state === 'pending_contact') {
      out.x = strikeX;
      out.y = strikeY;
      out.z = strikeZ;
      return;
    }

    const rawT = (gameTimeMs - proj.spawnTimeMs) / Math.max(1, proj.travelTimeMs);
    if (rawT <= 1) {
      const t = Math.max(0, rawT);
      const u = 0.72 * t + 0.28 * t * t;
      const arc = Math.sin(t * Math.PI) * spec.curveArcHeight;
      const sideWave = spec.sideWaveAmp > 0 ? Math.sin(t * Math.PI) * spec.sideWaveAmp : 0;
      out.x = proj.startPos.x + (strikeX - proj.startPos.x) * u - dirZ * sideWave;
      out.y = proj.startPos.y + (strikeY - proj.startPos.y) * u + arc;
      out.z = proj.startPos.z + (strikeZ - proj.startPos.z) * u + dirX * sideWave;
    } else {
      const overSec = (gameTimeMs - proj.arrivalTimeMs) / 1000;
      const speed = PROJECTILES_CONFIG.spawnDistanceM / Math.max(0.4, proj.travelTimeMs / 1000);
      out.x = strikeX - dirX * speed * overSec;
      out.y = strikeY - 0.4 * overSec;
      out.z = strikeZ - dirZ * speed * overSec;
    }
  }

  private pickKind(rng: () => number, elapsedSec: number, score: number): ObjectKind {
    if (rng() < PROJECTILES_CONFIG.difficulty.coreSpawnChance) return 'core';
    const pool = PROJECTILES_CONFIG.mapPools[this.mapId];
    const unlocked = pool.filter((k) => isProjectileUnlocked(k, elapsedSec, score));
    const candidates = unlocked.length > 0 ? unlocked : pool;

    let total = 0;
    for (const k of candidates) total += getEffectiveSpawnWeight(k, elapsedSec, score);
    let r = rng() * total;
    for (const k of candidates) {
      r -= getEffectiveSpawnWeight(k, elapsedSec, score);
      if (r <= 0) return k;
    }
    return candidates[0] ?? 'asteroid';
  }
}
