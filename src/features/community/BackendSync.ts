import { bgClient } from '@shared/api/bgClient.ts';
import type { PlayerProfile } from '@shared/api/types.ts';
import type { MapId, RunSummary } from '@shared/types.ts';

/** Non-blocking backend sync for Void Parry runs, leaderboards, and comments. */
export class BackendSync {
  private player: PlayerProfile | null = null;
  private activeSessionId: string | null = null;
  private activeMapId: MapId | null = null;

  public async ensureSession(): Promise<PlayerProfile | null> {
    if (this.player) return this.player;
    try {
      const res = await bgClient.ensureSession();
      this.player = res.player;
      return this.player;
    } catch {
      return null;
    }
  }

  public getPlayer(): PlayerProfile | null {
    return this.player;
  }

  public setLocalHandle(handle: string): void {
    if (this.player) {
      this.player = { ...this.player, handle };
    }
  }

  public async beginRun(mapId: MapId, practiceMode: boolean): Promise<void> {
    this.activeSessionId = null;
    this.activeMapId = mapId;
    if (practiceMode) return;
    try {
      const player = await this.ensureSession();
      if (!player) return;
      const res = await bgClient.startRun('void_parry', `map:${mapId}`);
      if (this.activeMapId === mapId) {
        this.activeSessionId = res.sessionId;
      }
    } catch {
      // Non-blocking on offline or unreachable API.
    }
  }

  public async finishRun(mapId: MapId, summary: RunSummary, durationSec: number): Promise<void> {
    const sessionId = this.activeSessionId;
    this.activeSessionId = null;
    if (!sessionId || this.activeMapId !== mapId || summary.score < 1) return;
    try {
      await bgClient.submitRun({
        sessionId,
        gameId: 'void_parry',
        boardKey: `map:${mapId}:score`,
        scoreValue: Math.round(summary.score),
        durationMs: Math.max(2000, Math.round(durationSec * 1000)),
        extra: {
          bestStreak: summary.bestStreak,
          parries: summary.parries,
          accuracy: Math.round(summary.accuracy * 100),
        },
      });
    } catch {
      // Non-blocking.
    }
  }
}
