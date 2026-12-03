import type { DebugPressRecord } from '@shared/types.ts';
import { HUD_CONFIG } from './config.ts';

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  score: number;
  streak: number;
  isAwakened: boolean;
  awakenedCharge: number;
  awakenedRemainingMs: number;
  practiceMode: boolean;
  practiceParries: number;
  lastPressDebug: DebugPressRecord | null;
}

export class HudController {
  private popupTimer: number | null = null;
  private bannerTimer: number | null = null;

  public bind(callbacks: { onPauseClick: () => void; onPracticeNext: () => void }): void {
    this.el('btn-pause-hud').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      callbacks.onPauseClick();
    });
    this.el('btn-practice-next').addEventListener('click', () => callbacks.onPracticeNext());
  }

  public showPopup(label: 'PARRY' | 'BLOCK' | 'MISS' | 'AWAKENED' | 'WHIFF', subtext?: string): void {
    const box = this.el('judgement-popup');
    const title = this.el('judgement-popup-text');
    const sub = this.el('judgement-popup-sub');
    box.className = `judgement-popup pop-${label.toLowerCase()}`;
    title.textContent = label;
    sub.textContent = subtext ?? '';
    sub.classList.toggle('hidden', !subtext);
    box.classList.remove('show');
    void box.offsetWidth;
    box.classList.add('show');
    if (this.popupTimer !== null) window.clearTimeout(this.popupTimer);
    this.popupTimer = window.setTimeout(() => box.classList.remove('show'), HUD_CONFIG.popupDurationMs);
  }

  public showStreakBanner(streak: number): void {
    const el = this.el('streak-banner');
    el.textContent = `${streak} PARRY STREAK!`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => el.classList.remove('show'), HUD_CONFIG.streakBannerDurationMs);
  }

  public showPracticeComplete(): void {
    this.el('practice-complete-banner').classList.remove('hidden');
  }

  public hidePracticeComplete(): void {
    this.el('practice-complete-banner').classList.add('hidden');
  }

  public clearPopups(): void {
    if (this.popupTimer !== null) {
      window.clearTimeout(this.popupTimer);
      this.popupTimer = null;
    }
    if (this.bannerTimer !== null) {
      window.clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }
    this.el('judgement-popup').classList.remove('show');
    this.el('streak-banner').classList.remove('show');
    this.hidePracticeComplete();
  }

  public update(snap: HudSnapshot, showDebug: boolean, fps: number, drawCalls: number, qualityTier: string): void {
    const hpPct = Math.max(0, Math.min(100, (snap.health / snap.maxHealth) * 100));
    this.el('hud-hp-value').textContent = `${Math.ceil(snap.health)}`;
    const segs = this.el('hud-hp-segments').children;
    for (let i = 0; i < segs.length; i++) {
      const fill = Math.max(0, Math.min(1, (hpPct - i * 10) / 10));
      const el = segs[i] as HTMLElement;
      el.style.opacity = fill > 0 ? String(0.35 + fill * 0.65) : '0.14';
      el.classList.toggle('low', snap.health <= HUD_CONFIG.lowHealthThreshold && (i + 1) * 10 <= snap.health + 10);
    }

    this.el('hud-score-value').textContent = snap.score.toLocaleString();
    this.el('hud-streak-box').classList.toggle('active', snap.streak > 0);
    this.el('hud-streak-value').textContent = String(snap.streak);
    const mult = Math.min(
      HUD_CONFIG.maxStreakMultiplier,
      1 + HUD_CONFIG.streakStepBonus * Math.floor(snap.streak / HUD_CONFIG.streakStep),
    );
    this.el('hud-streak-mult').textContent = `×${(mult * (snap.isAwakened ? 2 : 1)).toFixed(1)}`;

    const practicePill = this.el('hud-practice-pill');
    practicePill.classList.toggle('hidden', !snap.practiceMode);
    if (snap.practiceMode) {
      practicePill.textContent = `PRACTICE · PARRIES ${snap.practiceParries}/${HUD_CONFIG.practiceTargetParries}`;
    }

    this.el('awakened-ring-wrap').classList.toggle('awakened-active', snap.isAwakened);
    this.el('awakened-ring-label').textContent = snap.isAwakened
      ? `${(snap.awakenedRemainingMs / 1000).toFixed(1)}s`
      : `${snap.awakenedCharge}/${HUD_CONFIG.awakenedSegments}`;

    const ratio = snap.isAwakened
      ? snap.awakenedRemainingMs / HUD_CONFIG.awakenedDurationMs
      : snap.awakenedCharge / HUD_CONFIG.awakenedSegments;
    document.querySelectorAll<SVGPathElement>('.awk-seg').forEach((seg, idx) => {
      const lit = snap.isAwakened ? idx / HUD_CONFIG.awakenedSegments < ratio : idx < snap.awakenedCharge;
      seg.classList.toggle('lit', lit);
      seg.classList.toggle('burning', snap.isAwakened && lit);
    });

    const dbg = this.el('debug-overlay');
    dbg.classList.toggle('hidden', !showDebug);
    if (showDebug) {
      const last = snap.lastPressDebug;
      const dStr = !last ? '—' : last.deltaMs === null ? `${last.outcome.toUpperCase()} (no press)` : `${last.outcome.toUpperCase()} d=${last.deltaMs >= 0 ? '+' : ''}${Math.round(last.deltaMs)}ms`;
      dbg.textContent = `FPS: ${Math.round(fps)} | DC: ${drawCalls} | TIER: ${qualityTier.toUpperCase()} | LAST: ${dStr}`;
    }
  }

  private el(id: string): HTMLElement {
    const n = document.getElementById(id);
    if (!n) throw new Error(`Missing HUD element #${id}`);
    return n;
  }
}
