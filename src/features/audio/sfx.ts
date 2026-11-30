import { AUDIO_CONFIG } from './config.ts';

export interface SfxContext {
  ctx: AudioContext;
  out: GainNode;
  noise: AudioBuffer;
}

function jitter(): number {
  const v = AUDIO_CONFIG.sampleVariants[Math.floor(Math.random() * AUDIO_CONFIG.sampleVariants.length)] ?? 1;
  return v * (1 - AUDIO_CONFIG.pitchJitterRange * 0.5 + Math.random() * AUDIO_CONFIG.pitchJitterRange);
}

export function playNoiseBurst(s: SfxContext, durationSec: number, cutoffHz: number, volume: number): void {
  const now = s.ctx.currentTime;
  const src = s.ctx.createBufferSource();
  src.buffer = s.noise;
  const f = s.ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(cutoffHz, now);
  const g = s.ctx.createGain();
  g.gain.setValueAtTime(volume, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
  src.connect(f);
  f.connect(g);
  g.connect(s.out);
  src.start(now);
  src.stop(now + durationSec + 0.02);
}

export function playParryCrack(s: SfxContext, streak: number, isAwakened: boolean): void {
  const now = s.ctx.currentTime;
  const boost = Math.min(1.5, 1 + streak * 0.025) * jitter();
  const crack = s.ctx.createOscillator();
  const cg = s.ctx.createGain();
  crack.type = 'triangle';
  crack.frequency.setValueAtTime(1450 * boost, now);
  crack.frequency.exponentialRampToValueAtTime(320 * boost, now + 0.12);
  cg.gain.setValueAtTime(0.42, now);
  cg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  crack.connect(cg);
  cg.connect(s.out);
  crack.start(now);
  crack.stop(now + 0.15);

  const sub = s.ctx.createOscillator();
  const sg = s.ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(isAwakened ? 95 : 130, now);
  sub.frequency.exponentialRampToValueAtTime(isAwakened ? 28 : 42, now + 0.18);
  sg.gain.setValueAtTime(isAwakened ? 0.62 : 0.45, now);
  sg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  sub.connect(sg);
  sg.connect(s.out);
  sub.start(now);
  sub.stop(now + 0.23);
  playNoiseBurst(s, 0.07, 3600, 0.28);
}

export function playWoodenThud(s: SfxContext): void {
  const now = s.ctx.currentTime;
  const osc = s.ctx.createOscillator();
  const g = s.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(210 * jitter(), now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
  g.gain.setValueAtTime(0.4, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(g);
  g.connect(s.out);
  osc.start(now);
  osc.stop(now + 0.12);
}

export function playHeavyBoom(s: SfxContext): void {
  const now = s.ctx.currentTime;
  const osc = s.ctx.createOscillator();
  const g = s.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(115 * jitter(), now);
  osc.frequency.exponentialRampToValueAtTime(26, now + 0.45);
  g.gain.setValueAtTime(0.68, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
  osc.connect(g);
  g.connect(s.out);
  osc.start(now);
  osc.stop(now + 0.5);
  playNoiseBurst(s, 0.32, 340, 0.35);
}

export function playLowClang(s: SfxContext): void {
  const now = s.ctx.currentTime;
  for (const ratio of [1, 1.47]) {
    const osc = s.ctx.createOscillator();
    const g = s.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(185 * ratio * jitter(), now);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(s.out);
    osc.start(now);
    osc.stop(now + 0.24);
  }
}

export function playCoreChoirBell(s: SfxContext): void {
  const now = s.ctx.currentTime;
  for (const f of [587.3, 880, 1174.6, 1760]) {
    const osc = s.ctx.createOscillator();
    const g = s.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * jitter(), now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(g);
    g.connect(s.out);
    osc.start(now);
    osc.stop(now + 0.6);
  }
}

export function playCrackedChime(s: SfxContext): void {
  const now = s.ctx.currentTime;
  for (const f of [640, 695]) {
    const osc = s.ctx.createOscillator();
    const g = s.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f * jitter(), now);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(s.out);
    osc.start(now);
    osc.stop(now + 0.24);
  }
}

export function playAwakenedWhisper(s: SfxContext): void {
  const now = s.ctx.currentTime;
  const src = s.ctx.createBufferSource();
  src.buffer = s.noise;
  const f = s.ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(1900, now);
  f.Q.value = 4.5;
  const g = s.ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.24, now + 0.16);
  g.gain.linearRampToValueAtTime(0.0001, now + 0.19);
  src.connect(f);
  f.connect(g);
  g.connect(s.out);
  src.start(now);
  src.stop(now + 0.2);
}

export function playMissCrunch(s: SfxContext): void {
  const now = s.ctx.currentTime;
  playNoiseBurst(s, 0.22, 520, 0.52);
  const osc = s.ctx.createOscillator();
  const g = s.ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(110 * jitter(), now);
  osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
  g.gain.setValueAtTime(0.48, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  osc.connect(g);
  g.connect(s.out);
  osc.start(now);
  osc.stop(now + 0.27);
}
