import type { ObjectKind } from '@shared/types.ts';
import { AUDIO_CONFIG } from './config.ts';
import { AdaptiveMusicLayer } from './music.ts';
import {
  playAwakenedWhisper,
  playCoreChoirBell,
  playCrackedChime,
  playHeavyBoom,
  playLowClang,
  playMissCrunch,
  playNoiseBurst,
  playParryCrack,
  playWoodenThud,
  type SfxContext,
} from './sfx.ts';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly music = new AdaptiveMusicLayer();

  private sfxVolume: number = AUDIO_CONFIG.defaultSfxVolume;
  private musicVolume: number = AUDIO_CONFIG.defaultMusicVolume;
  private vibrationEnabled = true;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.ctx.destination);

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 18000;
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  public setVolumes(sfx: number, music: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));
    if (this.sfxGain && this.ctx) this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.02);
  }

  public setVibrationEnabled(enabled: boolean): void {
    this.vibrationEnabled = enabled;
  }

  public startMusic(): void {
    this.music.start(() => ({ ctx: this.ctx, filter: this.musicFilter, volume: this.musicVolume }));
  }

  public stopMusic(): void {
    this.music.stop();
  }

  public setAwakenedMusic(active: boolean): void {
    this.music.setAwakened(active);
  }

  private getSfx(): SfxContext | null {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return null;
    return { ctx: this.ctx, out: this.sfxGain, noise: this.noiseBuffer };
  }

  public playContactSound(params: {
    outcome: 'parry' | 'block';
    objectKind: ObjectKind;
    isHeavyImpact: boolean;
    streak: number;
    isAwakened: boolean;
  }): void {
    const s = this.getSfx();
    if (!s) return;
    if (params.outcome === 'parry') {
      this.vibrate(AUDIO_CONFIG.vibrateParryMs);
      playParryCrack(s, params.streak, params.isAwakened);
      if (params.isHeavyImpact) { playHeavyBoom(s); this.duck(0.2, 0.35); }
      else if (params.objectKind === 'core') { playCoreChoirBell(s); this.duck(0.18, 0.4); }
      else { this.duck(0.45, 0.18); }
      if (params.isAwakened) playAwakenedWhisper(s);
    } else {
      if (params.isHeavyImpact) playLowClang(s);
      else if (params.objectKind === 'core') playCrackedChime(s);
      else playWoodenThud(s);
    }
  }

  public playMiss(): void {
    this.vibrate([...AUDIO_CONFIG.vibrateMissPattern]);
    const s = this.getSfx();
    if (!s) return;
    if (this.musicFilter) {
      const now = s.ctx.currentTime;
      this.musicFilter.frequency.cancelScheduledValues(now);
      this.musicFilter.frequency.setValueAtTime(340, now);
      this.musicFilter.frequency.exponentialRampToValueAtTime(18000, now + 0.45);
    }
    playMissCrunch(s);
  }

  public playWhiff(): void {
    const s = this.getSfx();
    if (s) playNoiseBurst(s, 0.14, 1400, 0.14);
  }

  public playCoreSpawnChime(): void {
    const s = this.getSfx();
    if (!s) return;
    const now = s.ctx.currentTime;
    [880, 1174.6, 1760].forEach((f, i) => {
      const osc = s.ctx.createOscillator();
      const g = s.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.055;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
      osc.connect(g);
      g.connect(s.out);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  public playAwakeningSequence(): void {
    this.vibrate([...AUDIO_CONFIG.vibrateAwakenPattern]);
    const s = this.getSfx();
    if (!s) return;
    this.duck(0.05, 0.85);
    const now = s.ctx.currentTime;
    const riser = s.ctx.createOscillator();
    const rg = s.ctx.createGain();
    riser.type = 'sawtooth';
    riser.frequency.setValueAtTime(140, now);
    riser.frequency.exponentialRampToValueAtTime(980, now + 0.52);
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.28, now + 0.5);
    rg.gain.setValueAtTime(0.0001, now + 0.53);
    riser.connect(rg);
    rg.connect(s.out);
    riser.start(now);
    riser.stop(now + 0.55);

    const sub = s.ctx.createOscillator();
    const sg = s.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, now + 0.62);
    sub.frequency.exponentialRampToValueAtTime(32, now + 1.17);
    sg.gain.setValueAtTime(0.7, now + 0.62);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.22);
    sub.connect(sg);
    sg.connect(s.out);
    sub.start(now + 0.62);
    sub.stop(now + 1.24);
  }

  public playStreakMilestone(): void {
    const s = this.getSfx();
    if (!s) return;
    const now = s.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = s.ctx.createOscillator();
      const g = s.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.18, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g);
      g.connect(s.out);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  public playCalibrationTick(accent: boolean): void {
    const s = this.getSfx();
    if (!s) return;
    const now = s.ctx.currentTime;
    const osc = s.ctx.createOscillator();
    const g = s.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1200 : 840, now);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(s.out);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  private duck(depth: number, durationSec: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(this.musicVolume * depth, now);
    this.musicGain.gain.linearRampToValueAtTime(this.musicVolume, now + durationSec);
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.vibrationEnabled) return;
    try { navigator.vibrate?.(pattern); } catch { /* unsupported */ }
  }
}
