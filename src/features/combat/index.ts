export { COMBAT_CONFIG } from './config.ts';
export {
  getDamageForOutcome,
  getHitStopMs,
  getTimingWindow,
  isMissConfirmed,
  isWithinFacingCone,
  judgePress,
  type PressJudgementInput,
  type PressJudgementResult,
} from './judgement.ts';
export { calculatePoints, calculateStreakMultiplier, computeRankLetter } from './scoring.ts';
export { CombatState, type CombatEvent, type ProjectileProvider } from './combatState.ts';
