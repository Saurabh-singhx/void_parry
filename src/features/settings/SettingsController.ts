import { SafeStorage } from '@core/storage/Storage.ts';
import type { MapId, QualitySetting, UserSettings } from '@shared/types.ts';
import { SETTINGS_CONFIG } from './config.ts';

export interface SettingsCallbacks {
  onChanged: (settings: UserSettings) => void;
  onCalibrationTick: (accent: boolean) => void;
  onFirstGesture: () => void;
}

export class SettingsController {
  public settings: UserSettings;
  private readonly storage = new SafeStorage();
  private callbacks!: SettingsCallbacks;
  private openState = false;

  private calActive = false;
  private calStartMs = 0;
  private calTimer: number | null = null;
  private calBeat = 0;
  private calOffsets: number[] = [];

  constructor() {
    const saved = this.storage.getJson<UserSettings>(SETTINGS_CONFIG.storageKey);
    this.settings = { ...SETTINGS_CONFIG.defaults, ...(saved ?? {}) };
  }

  public bind(callbacks: SettingsCallbacks): void {
    this.callbacks = callbacks;
    this.el('btn-settings-close').addEventListener('click', () => this.close());

    const offsetSlider = this.el('set-offset') as HTMLInputElement;
    const sfxSlider = this.el('set-sfx') as HTMLInputElement;
    const musicSlider = this.el('set-music') as HTMLInputElement;
    const qualitySelect = this.el('set-quality') as HTMLSelectElement;
    const ringCheck = this.el('set-ring') as HTMLInputElement;
    const flashesCheck = this.el('set-flashes') as HTMLInputElement;
    const shakeCheck = this.el('set-shake') as HTMLInputElement;
    const vibCheck = this.el('set-vibration') as HTMLInputElement;
    const debugCheck = this.el('set-debug') as HTMLInputElement;

    const emit = () => {
      this.settings.inputOffsetMs = Number(offsetSlider.value);
      this.settings.sfxVolume = Number(sfxSlider.value) / 100;
      this.settings.musicVolume = Number(musicSlider.value) / 100;
      this.settings.quality = qualitySelect.value as QualitySetting;
      this.settings.showTimingRing = ringCheck.checked;
      this.settings.enableFlashes = flashesCheck.checked;
      this.settings.enableShake = shakeCheck.checked;
      this.settings.enableVibration = vibCheck.checked;
      this.settings.showDebug = debugCheck.checked;
      this.syncUI();
      this.persist();
      this.callbacks.onChanged({ ...this.settings });
    };

    [offsetSlider, sfxSlider, musicSlider].forEach((i) => i.addEventListener('input', emit));
    [qualitySelect, ringCheck, flashesCheck, shakeCheck, vibCheck, debugCheck].forEach((i) => i.addEventListener('change', emit));

    this.el('btn-calibrate').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.callbacks.onFirstGesture();
      if (!this.calActive) this.startCalibration();
      else this.recordCalibrationTap();
    });

    this.syncUI();
  }

  public setMapId(mapId: MapId): void {
    this.settings.mapId = mapId;
    this.persist();
    this.callbacks.onChanged({ ...this.settings });
  }

  public isOpen(): boolean {
    return this.openState;
  }

  public open(): void {
    this.openState = true;
    this.syncUI();
    this.el('modal-settings').classList.remove('hidden');
  }

  public close(): void {
    this.stopCalibration();
    this.openState = false;
    this.el('modal-settings').classList.add('hidden');
  }

  private startCalibration(): void {
    this.calActive = true;
    this.calBeat = 0;
    this.calOffsets = [];
    const intervalMs = 60000 / SETTINGS_CONFIG.calibrationBpm;
    this.calStartMs = performance.now();
    this.el('btn-calibrate').textContent = `TAP ON BEAT (0/${SETTINGS_CONFIG.calibrationBeats})`;
    this.el('cal-status').textContent = 'Listen and tap on each chime...';
    this.callbacks.onCalibrationTick(true);
    this.calTimer = window.setInterval(() => {
      this.calBeat += 1;
      if (this.calBeat >= SETTINGS_CONFIG.calibrationBeats + 2) {
        this.finishCalibration();
        return;
      }
      this.callbacks.onCalibrationTick(this.calBeat % 4 === 0);
    }, intervalMs);
  }

  private recordCalibrationTap(): void {
    const intervalMs = 60000 / SETTINGS_CONFIG.calibrationBpm;
    const elapsed = performance.now() - this.calStartMs;
    const nearest = Math.round(elapsed / intervalMs) * intervalMs;
    const err = Math.max(SETTINGS_CONFIG.offsetMinMs, Math.min(SETTINGS_CONFIG.offsetMaxMs, Math.round(nearest - elapsed)));
    this.calOffsets.push(err);
    this.el('btn-calibrate').textContent = `TAP ON BEAT (${this.calOffsets.length}/${SETTINGS_CONFIG.calibrationBeats})`;
    if (this.calOffsets.length >= SETTINGS_CONFIG.calibrationBeats) this.finishCalibration();
  }

  private finishCalibration(): void {
    const offsets = [...this.calOffsets];
    this.stopCalibration();
    if (offsets.length >= 3) {
      offsets.sort((a, b) => a - b);
      const median = offsets[Math.floor(offsets.length / 2)] ?? 0;
      this.settings.inputOffsetMs = median;
      this.syncUI();
      this.persist();
      this.callbacks.onChanged({ ...this.settings });
      this.el('cal-status').textContent = `Calibrated offset: ${median >= 0 ? '+' : ''}${median} ms`;
    } else {
      this.el('cal-status').textContent = 'Calibration cancelled — tap at least 3 beats.';
    }
  }

  private stopCalibration(): void {
    this.calActive = false;
    if (this.calTimer !== null) { window.clearInterval(this.calTimer); this.calTimer = null; }
    const btn = document.getElementById('btn-calibrate');
    if (btn) btn.textContent = 'TAP-TO-BEAT CALIBRATION';
  }

  private syncUI(): void {
    (this.el('set-offset') as HTMLInputElement).value = String(this.settings.inputOffsetMs);
    this.el('set-offset-val').textContent = `${this.settings.inputOffsetMs >= 0 ? '+' : ''}${this.settings.inputOffsetMs} ms`;
    (this.el('set-sfx') as HTMLInputElement).value = String(Math.round(this.settings.sfxVolume * 100));
    this.el('set-sfx-val').textContent = `${Math.round(this.settings.sfxVolume * 100)}%`;
    (this.el('set-music') as HTMLInputElement).value = String(Math.round(this.settings.musicVolume * 100));
    this.el('set-music-val').textContent = `${Math.round(this.settings.musicVolume * 100)}%`;
    (this.el('set-quality') as HTMLSelectElement).value = this.settings.quality;
    (this.el('set-ring') as HTMLInputElement).checked = this.settings.showTimingRing;
    (this.el('set-flashes') as HTMLInputElement).checked = this.settings.enableFlashes;
    (this.el('set-shake') as HTMLInputElement).checked = this.settings.enableShake;
    (this.el('set-vibration') as HTMLInputElement).checked = this.settings.enableVibration;
    (this.el('set-debug') as HTMLInputElement).checked = this.settings.showDebug;
  }

  private persist(): void {
    this.storage.setJson(SETTINGS_CONFIG.storageKey, this.settings);
  }

  private el(id: string): HTMLElement {
    const n = document.getElementById(id);
    if (!n) throw new Error(`Missing settings element #${id}`);
    return n;
  }
}
