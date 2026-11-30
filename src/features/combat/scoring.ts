import type { JudgementOutcome, ObjectCombatSpec } from '@shared/types.ts';
import { COMBAT_CONFIG } from './config.ts';

export function calculateStreakMultiplier(streak: number): number {
  const safeStreak = Math.max(0, Math.floor(streak));
  const raw =
    1 + COMBAT_CONFIG.scoring.streakStepBonus * Math.floor(safeStreak / COMBAT_CONFIG.scoring.streakStep);
  return Math.min(COMBAT_CONFIG.scoring.maxStreakMultiplier, raw);
}

export function calculatePoints(params: {
  outcome: JudgementOutcome;
  objectSpec: ObjectCombatSpec;
  streakAfterHit: number;
  isAwakened: boolean;
}): number {
  const base =
    params.outcome === 'parry'
      ? COMBAT_CONFIG.scoring.baseParry
      : params.outcome === 'block'
        ? COMBAT_CONFIG.scoring.baseBlock
        : 0;
  if (base === 0) return 0;

  const streakMultiplier =
    params.outcome === 'parry' ? calculateStreakMultiplier(params.streakAfterHit) : 1;
  const awakenedMultiplier = params.isAwakened ? COMBAT_CONFIG.awakened.scoreMultiplier : 1;

  return Math.round(base * params.objectSpec.scoreMultiplier * streakMultiplier * awakenedMultiplier);
}

export function computeRankLetter(accuracy: number, score: number): 'S' | 'A' | 'B' | 'C' | 'D' {
  if (accuracy >= 0.9 && score >= 5000) return 'S';
  if (accuracy >= 0.78 && score >= 2500) return 'A';
  if (accuracy >= 0.62 && score >= 1000) return 'B';
  if (accuracy >= 0.45 || score >= 400) return 'C';
  return 'D';
}
