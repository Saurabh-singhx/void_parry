export interface GameClockConfig {
  fixedStepMs: number;
  maxFrameDeltaMs: number;
  offsetMinMs: number;
  offsetMaxMs: number;
}

const DEFAULT_CLOCK_CONFIG: GameClockConfig = {
  fixedStepMs: 1000 / 120,
  maxFrameDeltaMs: 100,
  offsetMinMs: -100,
  offsetMaxMs: 100,
};

/**
 * Generic fixed-step simulation clock with hit-stop and cinematic pause support.
 * Knows nothing about game rules.
 */
export class GameClock {
  private readonly cfg: GameClockConfig;
  private gameTimeMs = 0;
  private hitStopRemainingMs = 0;
  private transformPauseRemainingMs = 0;
  private paused = false;
  private accumulatorMs = 0;
  private lastRealTimeMs = 0;
  private inputOffsetMs = 0;
  private timeScale = 1.0;

  constructor(cfg: Partial<GameClockConfig> = {}) {
    this.cfg = { ...DEFAULT_CLOCK_CONFIG, ...cfg };
  }

  public reset(nowRealMs: number): void {
    this.gameTimeMs = 0;
    this.hitStopRemainingMs = 0;
    this.transformPauseRemainingMs = 0;
    this.paused = false;
    this.accumulatorMs = 0;
    this.lastRealTimeMs = nowRealMs;
  }

  public getTimeMs(): number {
    return this.gameTimeMs;
  }

  public getTimeSec(): number {
    return this.gameTimeMs / 1000;
  }

  public setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.05, Math.min(2.0, scale));
  }

  public getTimeScale(): number {
    return this.timeScale;
  }

  public setPaused(paused: boolean, nowRealMs: number): void {
    this.paused = paused;
    this.lastRealTimeMs = nowRealMs;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public isHitStopped(): boolean {
    return this.hitStopRemainingMs > 0;
  }

  public isTransformPaused(): boolean {
    return this.transformPauseRemainingMs > 0;
  }

  public isSimulationFrozen(): boolean {
    return this.paused || this.hitStopRemainingMs > 0 || this.transformPauseRemainingMs > 0;
  }

  public triggerHitStop(durationMs: number): void {
    if (durationMs > this.hitStopRemainingMs) {
      this.hitStopRemainingMs = durationMs;
    }
  }

  public triggerTransformPause(durationMs: number): void {
    if (durationMs > this.transformPauseRemainingMs) {
      this.transformPauseRemainingMs = durationMs;
    }
  }

  public setInputOffsetMs(offsetMs: number): void {
    this.inputOffsetMs = Math.max(this.cfg.offsetMinMs, Math.min(this.cfg.offsetMaxMs, offsetMs));
  }

  public getInputOffsetMs(): number {
    return this.inputOffsetMs;
  }

  public eventTimestampToGameMs(eventTimestampMs: number, nowRealMs: number): number {
    if (this.isSimulationFrozen()) {
      return this.gameTimeMs + this.inputOffsetMs;
    }
    const ageMs = Math.max(0, Math.min(this.cfg.maxFrameDeltaMs, nowRealMs - eventTimestampMs));
    return this.gameTimeMs - ageMs + this.inputOffsetMs;
  }

  public tick(
    nowRealMs: number,
    onFixedStep: (dtSec: number, gameTimeMs: number) => void,
  ): { realDtSec: number; simAdvancedMs: number; hitStopJustEnded: boolean; transformJustEnded: boolean } {
    if (this.lastRealTimeMs === 0) {
      this.lastRealTimeMs = nowRealMs;
    }
    const rawRealDeltaMs =
      Math.max(0, Math.min(this.cfg.maxFrameDeltaMs, nowRealMs - this.lastRealTimeMs)) * this.timeScale;
    this.lastRealTimeMs = nowRealMs;

    if (this.paused) {
      return { realDtSec: 0, simAdvancedMs: 0, hitStopJustEnded: false, transformJustEnded: false };
    }

    let hitStopJustEnded = false;
    let transformJustEnded = false;
    let remainingForSimMs = rawRealDeltaMs;

    if (this.transformPauseRemainingMs > 0) {
      const consumed = Math.min(this.transformPauseRemainingMs, remainingForSimMs);
      this.transformPauseRemainingMs -= consumed;
      remainingForSimMs -= consumed;
      if (this.transformPauseRemainingMs <= 0) {
        this.transformPauseRemainingMs = 0;
        transformJustEnded = true;
      }
    }

    if (this.hitStopRemainingMs > 0 && remainingForSimMs > 0) {
      const consumed = Math.min(this.hitStopRemainingMs, remainingForSimMs);
      this.hitStopRemainingMs -= consumed;
      remainingForSimMs -= consumed;
      if (this.hitStopRemainingMs <= 0) {
        this.hitStopRemainingMs = 0;
        hitStopJustEnded = true;
      }
    }

    let simAdvancedMs = 0;
    if (remainingForSimMs > 0) {
      this.accumulatorMs += remainingForSimMs;
      const stepMs = this.cfg.fixedStepMs;
      const stepSec = stepMs / 1000;
      while (this.accumulatorMs >= stepMs) {
        this.accumulatorMs -= stepMs;
        this.gameTimeMs += stepMs;
        simAdvancedMs += stepMs;
        onFixedStep(stepSec, this.gameTimeMs);
      }
    }

    return {
      realDtSec: rawRealDeltaMs / 1000,
      simAdvancedMs,
      hitStopJustEnded,
      transformJustEnded,
    };
  }
}
