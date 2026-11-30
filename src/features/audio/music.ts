import { AUDIO_CONFIG } from './config.ts';

export class AdaptiveMusicLayer {
  private timerId: number | null = null;
  private step = 0;
  private isAwakened = false;
  private playing = false;

  public setAwakened(active: boolean): void {
    this.isAwakened = active;
  }

  public start(getNodes: () => { ctx: AudioContext | null; filter: BiquadFilterNode | null; volume: number }): void {
    if (this.playing) return;
    this.playing = true;
    this.step = 0;
    this.timerId = window.setInterval(() => {
      const { ctx, filter, volume } = getNodes();
      if (!ctx || !filter || ctx.state !== 'running' || volume <= 0.005) return;
      const now = ctx.currentTime;
      const notes = this.isAwakened
        ? [55, 55, 65.4, 73.4, 55, 82.4, 73.4, 65.4]
        : [55, 0, 55, 0, 61.7, 0, 49, 0];
      const freq = notes[this.step % notes.length] ?? 0;
      if (freq > 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = this.isAwakened ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(this.isAwakened ? 0.22 : 0.14, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + 0.23);
      }
      if (this.isAwakened && this.step % 2 === 1) {
        const arp = [220, 261.6, 329.6, 392][Math.floor(this.step / 2) % 4] ?? 220;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(arp, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + 0.16);
      }
      this.step = (this.step + 1) % 16;
    }, AUDIO_CONFIG.musicStepMs);
  }

  public stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
