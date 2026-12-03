import { IMPACT_CONFIG } from '../config.ts';
import type { ImpactFrameStyle } from '../presets/types.ts';

export class ImpactFrameOverlay {
  public enableFlashes = true;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private remainingMs = 0;
  private style: ImpactFrameStyle = 'parry';
  private screenX = 0.5;
  private screenY = 0.5;
  private readonly flashTimestamps: number[] = [];

  public bind(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  public clear(): void {
    this.remainingMs = 0;
    this.flashTimestamps.length = 0;
    if (this.canvas && this.ctx) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  public trigger(
    style: ImpactFrameStyle,
    screenX: number,
    screenY: number,
    nowRealMs: number,
    durationMs: number = IMPACT_CONFIG.impactFrameDurationMs,
  ): void {
    if (style !== 'miss') {
      if (!this.enableFlashes) return;
      while (this.flashTimestamps.length > 0 && nowRealMs - this.flashTimestamps[0]! > 1000) {
        this.flashTimestamps.shift();
      }
      if (this.flashTimestamps.length >= IMPACT_CONFIG.maxFlashesPerSecond) return;
      this.flashTimestamps.push(nowRealMs);
    }
    this.style = style;
    this.screenX = screenX;
    this.screenY = screenY;
    this.remainingMs = durationMs;
  }

  public update(realDtSec: number): void {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (this.remainingMs <= 0) {
      ctx.clearRect(0, 0, w, h);
      return;
    }

    this.remainingMs = Math.max(0, this.remainingMs - realDtSec * 1000);
    ctx.clearRect(0, 0, w, h);

    if (this.style === 'miss') {
      const alpha = Math.min(0.62, (this.remainingMs / IMPACT_CONFIG.missVignetteDurationMs) * 0.62);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.22, w * 0.5, h * 0.5, w * 0.65);
      grad.addColorStop(0, 'rgba(255, 46, 76, 0)');
      grad.addColorStop(1, `rgba(255, 30, 62, ${alpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const cx = Math.max(0.15, Math.min(0.85, this.screenX)) * w;
    const cy = Math.max(0.15, Math.min(0.85, this.screenY)) * h;
    const maxR = Math.hypot(w, h);
    let bg = 'rgba(0, 240, 255, 0.28)';
    let line = '#ffffff';
    let ink = '#050811';
    if (this.style === 'heavy_parry') { bg = 'rgba(255,255,255,0.68)'; line = '#080b12'; ink = '#000000'; }
    else if (this.style === 'core_parry') { bg = 'rgba(255,214,0,0.42)'; line = '#fff7cc'; ink = '#1c1200'; }
    else if (this.style === 'awakened_hit') { bg = 'rgba(6,8,14,0.72)'; line = '#ffffff'; ink = '#00f0ff'; }

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (i % 3) * 0.04;
      const inner = 48 + (i % 4) * 32;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a + 0.018) * maxR, cy + Math.sin(a + 0.018) * maxR);
      ctx.lineTo(cx + Math.cos(a - 0.018) * maxR, cy + Math.sin(a - 0.018) * maxR);
      ctx.closePath();
      ctx.fillStyle = i % 3 === 0 ? ink : line;
      ctx.globalAlpha = i % 3 === 0 ? 0.55 : 0.85;
      ctx.fill();
    }
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 === 0 ? 130 : 34;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = line;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.restore();
  }
}
