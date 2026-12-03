import { wrapAngleRad } from '@core/math/angles.ts';
import { SafeStorage } from '@core/storage/Storage.ts';
import type {
  DebugPressRecord,
  MapId,
  ObjectCombatSpec,
  ObjectKind,
  PlatformMode,
  ProjectileProgressContext,
  ProjectileSnapshot,
  RunSummary,
  SwingType,
  Vec3Like,
} from '@shared/types.ts';
import { COMBAT_CONFIG } from './config.ts';
import { getDamageForOutcome, getHitStopMs, isMissConfirmed, isWithinFacingCone, judgePress } from './judgement.ts';
import { calculatePoints, computeRankLetter } from './scoring.ts';

export type CombatEvent =
  | {
      type: 'swing_start';
      swingType: SwingType;
      windupMs: number;
      outcome: 'parry' | 'block' | 'whiff';
      targetPos: Vec3Like | null;
      snapAngleRad: number | null;
      deltaMs: number;
      projectileId: number | null;
    }
  | {
      type: 'contact';
      outcome: 'parry' | 'block';
      rawOutcome: 'parry' | 'block';
      convertedByAwakened: boolean;
      objectKind: ObjectKind;
      isHeavyImpact: boolean;
      deltaMs: number;
      points: number;
      damage: number;
      hitStopMs: number;
      streak: number;
      isAwakened: boolean;
      pos: Vec3Like;
      projectileId: number;
      milestoneBanner: number | null;
    }
  | {
      type: 'miss';
      objectKind: ObjectKind;
      damage: number;
      hitStopMs: number;
      pos: Vec3Like;
      projectileId: number;
      endedAwakened: boolean;
    }
  | { type: 'whiff'; deltaMs: number | null; pos: Vec3Like }
  | { type: 'awakened_start' }
  | { type: 'awakened_end'; reason: 'expired' | 'miss' }
  | { type: 'core_spawn'; projectileId: number }
  | { type: 'practice_complete' }
  | { type: 'game_over' };

export interface ProjectileProvider {
  reset(practiceMode: boolean, mapId: MapId): void;
  update(
    gameTimeMs: number,
    playerPos: Vec3Like,
    rng?: () => number,
    progress?: ProjectileProgressContext,
  ): ProjectileSnapshot | null;
  evaluatePosition(proj: ProjectileSnapshot, gameTimeMs: number, playerPos: Vec3Like, out: Vec3Like): void;
  getObjectSpec(kind: ObjectKind): ObjectCombatSpec;
}

export class CombatState {
  public health: number = COMBAT_CONFIG.health.start;
  public score = 0;
  public streak = 0;
  public bestStreak = 0;
  public awakenedCharge = 0;
  public isAwakened = false;
  public awakenedRemainingMs = 0;
  public dissolveRemainingMs = 0;

  public parries = 0;
  public blocks = 0;
  public misses = 0;
  public whiffs = 0;

  public playerPos: Vec3Like = { x: 0, y: 0, z: 0 };
  public playerVel: Vec3Like = { x: 0, y: 0, z: 0 };
  public playerFacingRad = 0;
  public smashReadyAtMs = 0;
  public bufferedPressTimeMs: number | null = null;
  public gameOver = false;
  public practiceMode = false;
  public practiceParries = 0;
  public persistStats = true;

  public readonly projectiles: ProjectileSnapshot[] = [];
  public lastPressDebug: DebugPressRecord | null = null;

  private readonly provider: ProjectileProvider;
  private readonly storage = new SafeStorage();
  private parryComboStep = 0;
  private allTimeBestScore = 0;
  private allTimeBestStreak = 0;

  constructor(provider: ProjectileProvider) {
    this.provider = provider;
    this.allTimeBestScore = this.storage.getNumber(COMBAT_CONFIG.scoring.storageKeyBestScore, 0);
    this.allTimeBestStreak = this.storage.getNumber(COMBAT_CONFIG.scoring.storageKeyBestStreak, 0);
  }

  public getBestScore(): number {
    return Math.max(this.allTimeBestScore, this.score);
  }

  public getAllTimeBestStreak(): number {
    return Math.max(this.allTimeBestStreak, this.bestStreak);
  }

  public reset(practiceMode: boolean, mapId: MapId = 'void'): void {
    this.health = COMBAT_CONFIG.health.start;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.awakenedCharge = 0;
    this.isAwakened = false;
    this.awakenedRemainingMs = 0;
    this.dissolveRemainingMs = 0;
    this.parries = 0;
    this.blocks = 0;
    this.misses = 0;
    this.whiffs = 0;
    this.playerPos = { x: 0, y: 0, z: 0 };
    this.playerVel = { x: 0, y: 0, z: 0 };
    this.playerFacingRad = 0;
    this.smashReadyAtMs = 0;
    this.bufferedPressTimeMs = null;
    this.gameOver = false;
    this.practiceMode = practiceMode;
    this.practiceParries = 0;
    this.projectiles.length = 0;
    this.lastPressDebug = null;
    this.parryComboStep = 0;
    this.provider.reset(practiceMode, mapId);
  }

  public configureLabState(opts: {
    health?: number;
    streak?: number;
    parryComboStep?: number;
    awakenedCharge?: number;
    isAwakened?: boolean;
    awakenedRemainingMs?: number;
    facingRad?: number;
  }): void {
    if (opts.health !== undefined) this.health = opts.health;
    if (opts.streak !== undefined) this.streak = opts.streak;
    if (opts.parryComboStep !== undefined) this.parryComboStep = opts.parryComboStep;
    if (opts.awakenedCharge !== undefined) this.awakenedCharge = opts.awakenedCharge;
    if (opts.isAwakened !== undefined) this.isAwakened = opts.isAwakened;
    if (opts.awakenedRemainingMs !== undefined) this.awakenedRemainingMs = opts.awakenedRemainingMs;
    if (opts.facingRad !== undefined) this.playerFacingRad = opts.facingRad;
  }

  public updateMovement(moveX: number, moveZ: number, dtSec: number): void {
    if (this.gameOver) return;
    const mag = Math.hypot(moveX, moveZ);
    const maxSpd = COMBAT_CONFIG.arena.playerMoveSpeedMps;

    let targetVx = 0;
    let targetVz = 0;
    if (mag > 0.05) {
      const clampedMag = Math.min(1, mag);
      const nx = moveX / mag;
      const nz = moveZ / mag;
      targetVx = nx * maxSpd * clampedMag;
      targetVz = nz * maxSpd * clampedMag;

      // Damped turning toward movement direction
      const targetAngle = Math.atan2(nx, -nz);
      const diff = wrapAngleRad(targetAngle - this.playerFacingRad);
      const turnAlpha = 1 - Math.exp(-COMBAT_CONFIG.arena.turnDamping * dtSec);
      this.playerFacingRad = wrapAngleRad(this.playerFacingRad + diff * turnAlpha);
    }

    // Accelerate in 120 ms, stop cleanly in 100 ms
    const rampSec = (mag > 0.05 ? COMBAT_CONFIG.arena.accelMs : COMBAT_CONFIG.arena.stopMs) / 1000;
    const maxDelta = (maxSpd / Math.max(0.01, rampSec)) * dtSec;
    const dvx = targetVx - this.playerVel.x;
    const dvz = targetVz - this.playerVel.z;
    const dvLen = Math.hypot(dvx, dvz);
    if (dvLen <= maxDelta) {
      this.playerVel.x = targetVx;
      this.playerVel.z = targetVz;
    } else if (dvLen > 1e-6) {
      this.playerVel.x += (dvx / dvLen) * maxDelta;
      this.playerVel.z += (dvz / dvLen) * maxDelta;
    }

    this.playerPos.x += this.playerVel.x * dtSec;
    this.playerPos.z += this.playerVel.z * dtSec;

    const dist = Math.hypot(this.playerPos.x, this.playerPos.z);
    const maxR = COMBAT_CONFIG.arena.platformRadiusM - 0.35;
    if (dist > maxR) {
      const scale = maxR / dist;
      this.playerPos.x *= scale;
      this.playerPos.z *= scale;
    }
  }

  public getEarliestUnresolved(): ProjectileSnapshot | null {
    let best: ProjectileSnapshot | null = null;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i]!;
      if (p.state !== 'incoming') continue;
      if (!best || p.arrivalTimeMs < best.arrivalTimeMs) best = p;
    }
    return best;
  }

  public handleSmashPress(
    pressTimeMs: number,
    platform: PlatformMode,
    isHitStopped: boolean,
  ): CombatEvent[] {
    if (this.gameOver) return [];
    if (isHitStopped) {
      this.bufferedPressTimeMs = pressTimeMs;
      return [];
    }
    if (pressTimeMs < this.smashReadyAtMs) return [];

    const events: CombatEvent[] = [];
    const target = this.getEarliestUnresolved();
    if (!target) {
      this.applyWhiff(pressTimeMs, null, null, events);
      return events;
    }

    const targetAngleRad = Math.atan2(
      target.pos.x - this.playerPos.x,
      -(target.pos.z - this.playerPos.z),
    );
    const withinCone = isWithinFacingCone(
      this.playerFacingRad,
      targetAngleRad,
      COMBAT_CONFIG.arena.smashFacingConeDeg,
    );

    const judgement = judgePress({
      arrivalTimeMs: target.arrivalTimeMs,
      pressTimeMs,
      platform,
      isAwakened: this.isAwakened,
      withinFacingCone: withinCone,
    });

    if (judgement.outcome === 'whiff') {
      this.applyWhiff(pressTimeMs, judgement.deltaMs, target.kind, events);
      return events;
    }

    target.state = 'pending_contact';
    target.scheduledContactTimeMs = judgement.contactTimeMs;
    target.scheduledOutcome = judgement.outcome;
    target.scheduledDeltaMs = judgement.deltaMs;
    target.scheduledConverted = judgement.convertedByAwakened;
    target.holdAtStrikeZone = judgement.holdAtStrikeZone;

    this.playerFacingRad = targetAngleRad;
    this.smashReadyAtMs = judgement.contactTimeMs + COMBAT_CONFIG.timing.hitRecoveryMs;

    const swingType = this.pickComboSwing(judgement.outcome);
    this.lastPressDebug = {
      deltaMs: judgement.deltaMs,
      outcome: judgement.outcome,
      objectKind: target.kind,
      timeMs: pressTimeMs,
    };

    events.push({
      type: 'swing_start',
      swingType,
      windupMs: judgement.windupMs,
      outcome: judgement.outcome,
      targetPos: { ...target.pos },
      snapAngleRad: targetAngleRad,
      deltaMs: judgement.deltaMs,
      projectileId: target.id,
    });

    return events;
  }

  public step(
    dtSec: number,
    gameTimeMs: number,
    platform: PlatformMode,
    rng: () => number = Math.random,
  ): CombatEvent[] {
    if (this.gameOver) return [];
    const events: CombatEvent[] = [];

    if (this.bufferedPressTimeMs !== null) {
      const buffered = this.bufferedPressTimeMs;
      this.bufferedPressTimeMs = null;
      events.push(...this.handleSmashPress(Math.max(buffered, gameTimeMs), platform, false));
    }

    if (this.isAwakened) {
      this.awakenedRemainingMs -= dtSec * 1000;
      if (this.awakenedRemainingMs <= 0) {
        this.isAwakened = false;
        this.awakenedRemainingMs = 0;
        this.awakenedCharge = 0;
        this.dissolveRemainingMs = COMBAT_CONFIG.awakened.dissolveDurationMs;
        events.push({ type: 'awakened_end', reason: 'expired' });
      }
    } else if (this.dissolveRemainingMs > 0) {
      this.dissolveRemainingMs = Math.max(0, this.dissolveRemainingMs - dtSec * 1000);
    }

    const spawned = this.provider.update(gameTimeMs, this.playerPos, rng, {
      score: this.score,
      streak: this.streak,
    });
    if (spawned) {
      this.provider.evaluatePosition(spawned, gameTimeMs, this.playerPos, spawned.pos);
      this.projectiles.push(spawned);
      if (spawned.kind === 'core') {
        spawned.warningPlayed = true;
        events.push({ type: 'core_spawn', projectileId: spawned.id });
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!;
      if (p.state === 'incoming') {
        this.provider.evaluatePosition(p, gameTimeMs, this.playerPos, p.pos);
        if (isMissConfirmed(p.arrivalTimeMs, gameTimeMs, platform)) {
          this.applyMiss(p, gameTimeMs, events);
        }
      } else if (p.state === 'pending_contact') {
        this.provider.evaluatePosition(p, gameTimeMs, this.playerPos, p.pos);
        if (p.scheduledContactTimeMs !== null && gameTimeMs >= p.scheduledContactTimeMs) {
          this.applyContact(p, gameTimeMs, events);
        }
      } else {
        p.pos.x += p.launchVel.x * dtSec;
        p.pos.y += p.launchVel.y * dtSec;
        p.pos.z += p.launchVel.z * dtSec;
        if (gameTimeMs - p.postStateTimeMs > 1200) this.projectiles.splice(i, 1);
      }
    }

    return events;
  }

  private applyWhiff(
    pressTimeMs: number,
    deltaMs: number | null,
    objectKind: ObjectKind | null,
    events: CombatEvent[],
  ): void {
    this.whiffs += 1;
    this.streak = 0;
    if (!this.isAwakened) this.awakenedCharge = 0;
    this.smashReadyAtMs = pressTimeMs + COMBAT_CONFIG.timing.whiffLockoutMs;
    this.lastPressDebug = { deltaMs, outcome: 'whiff', objectKind, timeMs: pressTimeMs };

    this.parryComboStep = 0;
    const swingType: SwingType = 'parry_1';
    events.push({
      type: 'swing_start',
      swingType,
      windupMs: 110,
      outcome: 'whiff',
      targetPos: null,
      snapAngleRad: null,
      deltaMs: deltaMs ?? 0,
      projectileId: null,
    });
    events.push({
      type: 'whiff',
      deltaMs,
      pos: {
        x: this.playerPos.x + Math.sin(this.playerFacingRad) * 1.4,
        y: 1.25,
        z: this.playerPos.z - Math.cos(this.playerFacingRad) * 1.4,
      },
    });
  }

  private applyContact(p: ProjectileSnapshot, gameTimeMs: number, events: CombatEvent[]): void {
    const outcome = p.scheduledOutcome ?? 'parry';
    const rawOutcome = p.scheduledConverted ? 'block' : outcome;
    const spec = this.provider.getObjectSpec(p.kind);
    const damage = this.practiceMode ? 0 : getDamageForOutcome(outcome, spec);

    let milestoneBanner: number | null = null;
    if (outcome === 'parry') {
      this.parries += 1;
      this.streak += 1;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;
      if (this.streak > 0 && this.streak % COMBAT_CONFIG.scoring.streakStep === 0) {
        milestoneBanner = this.streak;
      }
      if (!this.isAwakened) {
        this.awakenedCharge = Math.min(COMBAT_CONFIG.awakened.chargeRequired, this.awakenedCharge + 1);
      }
      if (this.practiceMode) this.practiceParries += 1;
    } else {
      this.blocks += 1;
      this.streak = 0;
      if (!this.isAwakened) this.awakenedCharge = 0;
    }

    const points = calculatePoints({
      outcome,
      objectSpec: spec,
      streakAfterHit: this.streak,
      isAwakened: this.isAwakened,
    });
    this.score += points;
    if (damage > 0) this.health = Math.max(0, this.health - damage);

    const hitStopMs = getHitStopMs(outcome, spec, this.isAwakened);
    const awayX = Math.sin(this.playerFacingRad);
    const awayZ = -Math.cos(this.playerFacingRad);
    if (outcome === 'parry') {
      p.state = 'parried_away';
      const launchSpeed = spec.isHeavyImpact ? 32 : 46;
      p.launchVel = { x: awayX * launchSpeed + (p.id % 2 === 0 ? 4 : -4), y: 9.5, z: awayZ * launchSpeed };
    } else {
      p.state = 'blocked_away';
      p.launchVel = { x: awayX * 14 + (p.id % 2 === 0 ? 7 : -7), y: 4.5, z: awayZ * 14 };
    }
    p.postStateTimeMs = gameTimeMs;

    events.push({
      type: 'contact',
      outcome,
      rawOutcome,
      convertedByAwakened: p.scheduledConverted,
      objectKind: p.kind,
      isHeavyImpact: spec.isHeavyImpact,
      deltaMs: p.scheduledDeltaMs,
      points,
      damage,
      hitStopMs,
      streak: this.streak,
      isAwakened: this.isAwakened,
      pos: { ...p.pos },
      projectileId: p.id,
      milestoneBanner,
    });

    if (!this.isAwakened && !this.practiceMode && this.awakenedCharge >= COMBAT_CONFIG.awakened.chargeRequired) {
      this.isAwakened = true;
      this.awakenedRemainingMs = COMBAT_CONFIG.awakened.durationMs;
      this.awakenedCharge = COMBAT_CONFIG.awakened.chargeRequired;
      events.push({ type: 'awakened_start' });
    }

    if (this.practiceMode && this.practiceParries >= COMBAT_CONFIG.practice.targetParries) {
      events.push({ type: 'practice_complete' });
    }

    if (!this.practiceMode && this.health <= 0) {
      this.gameOver = true;
      this.savePersistence();
      events.push({ type: 'game_over' });
    } else {
      this.savePersistence();
    }
  }

  private applyMiss(p: ProjectileSnapshot, gameTimeMs: number, events: CombatEvent[]): void {
    const spec = this.provider.getObjectSpec(p.kind);
    this.misses += 1;
    this.streak = 0;
    this.parryComboStep = 0;

    let endedAwakened = false;
    if (this.isAwakened) {
      this.isAwakened = false;
      this.awakenedRemainingMs = 0;
      this.awakenedCharge = 0;
      this.dissolveRemainingMs = COMBAT_CONFIG.awakened.dissolveDurationMs;
      endedAwakened = true;
      events.push({ type: 'awakened_end', reason: 'miss' });
    } else {
      this.awakenedCharge = 0;
    }

    const damage = this.practiceMode ? 0 : getDamageForOutcome('miss', spec);
    if (damage > 0) this.health = Math.max(0, this.health - damage);

    p.state = 'missed_past';
    p.postStateTimeMs = gameTimeMs;
    const dx = this.playerPos.x - p.startPos.x;
    const dz = this.playerPos.z - p.startPos.z;
    const len = Math.hypot(dx, dz) || 1;
    p.launchVel = { x: (dx / len) * 20, y: -1.5, z: (dz / len) * 20 };

    this.lastPressDebug = { deltaMs: null, outcome: 'miss', objectKind: p.kind, timeMs: gameTimeMs };
    events.push({
      type: 'miss',
      objectKind: p.kind,
      damage,
      hitStopMs: COMBAT_CONFIG.hitStopMs.miss,
      pos: { ...p.pos },
      projectileId: p.id,
      endedAwakened,
    });

    if (!this.practiceMode && this.health <= 0) {
      this.gameOver = true;
      this.savePersistence();
      events.push({ type: 'game_over' });
    }
  }

  /**
   * Streak-driven parry animation selection:
   * - 0 parry streak -> parry_1
   * - 1 parry streak -> parry_2
   * - 2+ parry streak -> parry_3 (stays on parry_3 until block, whiff, or miss resets streak to 0)
   * A block always plays parry_1 and resets the parry streak to 0.
   */
  private pickComboSwing(outcome: 'parry' | 'block'): SwingType {
    if (outcome === 'block') {
      this.parryComboStep = 0;
      return 'parry_1';
    }
    const chosen: SwingType =
      this.parryComboStep === 0
        ? 'parry_1'
        : this.parryComboStep === 1
          ? 'parry_2'
          : 'parry_3';
    this.parryComboStep = Math.min(2, this.parryComboStep + 1);
    return chosen;
  }

  public getRunSummary(durationSec: number): RunSummary {
    const totalAttempts = this.parries + this.blocks + this.misses;
    const accuracy = totalAttempts > 0 ? (this.parries + this.blocks * 0.5) / totalAttempts : 0;
    this.savePersistence();
    return {
      score: this.score,
      bestScore: this.getBestScore(),
      bestStreak: this.bestStreak,
      allTimeBestStreak: this.getAllTimeBestStreak(),
      parries: this.parries,
      blocks: this.blocks,
      misses: this.misses,
      whiffs: this.whiffs,
      accuracy,
      rank: computeRankLetter(accuracy, this.score),
      durationSec,
    };
  }

  private savePersistence(): void {
    if (this.practiceMode || !this.persistStats) return;
    if (this.score > this.allTimeBestScore) this.allTimeBestScore = this.score;
    if (this.bestStreak > this.allTimeBestStreak) this.allTimeBestStreak = this.bestStreak;
    this.storage.setNumber(COMBAT_CONFIG.scoring.storageKeyBestScore, this.allTimeBestScore);
    this.storage.setNumber(COMBAT_CONFIG.scoring.storageKeyBestStreak, this.allTimeBestStreak);
  }
}
