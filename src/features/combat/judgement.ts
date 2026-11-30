import { wrapAngleRad } from '@core/math/angles.ts';
import type { JudgementOutcome, ObjectCombatSpec, PlatformMode } from '@shared/types.ts';
import { COMBAT_CONFIG } from './config.ts';

export interface PressJudgementInput {
  arrivalTimeMs: number;
  pressTimeMs: number;
  platform: PlatformMode;
  isAwakened: boolean;
  withinFacingCone: boolean;
}

export interface PressJudgementResult {
  outcome: Exclude<JudgementOutcome, 'miss'>;
  rawOutcome: Exclude<JudgementOutcome, 'miss'>;
  convertedByAwakened: boolean;
  deltaMs: number;
  windupMs: number;
  contactTimeMs: number;
  holdAtStrikeZone: boolean;
}

export function getTimingWindow(platform: PlatformMode) {
  return platform === 'mobile' ? COMBAT_CONFIG.timing.mobile : COMBAT_CONFIG.timing.desktop;
}

export function isWithinFacingCone(
  facingAngleRad: number,
  targetAngleRad: number,
  maxHalfAngleDeg: number = COMBAT_CONFIG.arena.smashFacingConeDeg,
): boolean {
  const diff = wrapAngleRad(targetAngleRad - facingAngleRad);
  const maxRad = (maxHalfAngleDeg * Math.PI) / 180;
  return Math.abs(diff) <= maxRad + 1e-9;
}

export function judgePress(input: PressJudgementInput): PressJudgementResult {
  const win = getTimingWindow(input.platform);
  const deltaMs = input.arrivalTimeMs - input.pressTimeMs;

  if (!input.withinFacingCone || deltaMs > win.blockMaxMs || deltaMs < win.parryMinMs) {
    return {
      outcome: 'whiff',
      rawOutcome: 'whiff',
      convertedByAwakened: false,
      deltaMs,
      windupMs: 120,
      contactTimeMs: input.pressTimeMs + 120,
      holdAtStrikeZone: false,
    };
  }

  const rawOutcome: 'parry' | 'block' =
    deltaMs >= win.parryMinMs && deltaMs <= win.parryMaxMs ? 'parry' : 'block';
  const convertedByAwakened = input.isAwakened && rawOutcome === 'block';
  const outcome: 'parry' | 'block' = convertedByAwakened ? 'parry' : rawOutcome;

  if (deltaMs < 0) {
    const windupMs = COMBAT_CONFIG.timing.lateGraceContactDelayMs;
    return {
      outcome,
      rawOutcome,
      convertedByAwakened,
      deltaMs,
      windupMs,
      contactTimeMs: input.pressTimeMs + windupMs,
      holdAtStrikeZone: true,
    };
  }
  if (deltaMs < COMBAT_CONFIG.timing.minWindupMs) {
    const windupMs = COMBAT_CONFIG.timing.minWindupMs;
    return {
      outcome,
      rawOutcome,
      convertedByAwakened,
      deltaMs,
      windupMs,
      contactTimeMs: input.pressTimeMs + windupMs,
      holdAtStrikeZone: true,
    };
  }

  const windupMs = Math.min(COMBAT_CONFIG.timing.maxWindupMs, deltaMs);
  return {
    outcome,
    rawOutcome,
    convertedByAwakened,
    deltaMs,
    windupMs,
    contactTimeMs: input.pressTimeMs + windupMs,
    holdAtStrikeZone: false,
  };
}

export function isMissConfirmed(
  arrivalTimeMs: number,
  currentGameTimeMs: number,
  platform: PlatformMode,
): boolean {
  const win = getTimingWindow(platform);
  return currentGameTimeMs - arrivalTimeMs > win.lateGraceMs;
}

export function getDamageForOutcome(outcome: JudgementOutcome, spec: ObjectCombatSpec): number {
  if (outcome === 'parry' || outcome === 'whiff') return 0;
  return outcome === 'block' ? spec.blockDamage : spec.missDamage;
}

export function getHitStopMs(
  outcome: JudgementOutcome,
  spec: ObjectCombatSpec,
  isAwakened: boolean,
): number {
  if (outcome === 'whiff') return COMBAT_CONFIG.hitStopMs.whiff;
  if (outcome === 'miss') return COMBAT_CONFIG.hitStopMs.miss;
  if (outcome === 'block') {
    if (spec.isHeavyImpact) return COMBAT_CONFIG.hitStopMs.heavyBlock;
    if (spec.kind === 'core') return COMBAT_CONFIG.hitStopMs.coreBlock;
    return COMBAT_CONFIG.hitStopMs.block;
  }
  const baseHitStop =
    spec.kind === 'core'
      ? COMBAT_CONFIG.hitStopMs.coreParry
      : spec.isHeavyImpact
        ? COMBAT_CONFIG.hitStopMs.heavyParry
        : COMBAT_CONFIG.hitStopMs.parry;
  return isAwakened ? Math.max(baseHitStop, COMBAT_CONFIG.hitStopMs.awakenedHit) : baseHitStop;
}
