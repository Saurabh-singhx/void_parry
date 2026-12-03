import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameClock } from '@core/clock/GameClock.ts';
import { FrameLoop } from '@core/loop/FrameLoop.ts';
import {
  trackAwakenedTriggered,
  trackMapSelected,
  trackRunCompleted,
  trackRunStarted,
} from '@features/analytics';
import { AudioEngine } from '@features/audio';
import { CameraController, type DebugCameraView } from '@features/camera';
import { CharacterController } from '@features/character';
import { COMBAT_CONFIG, CombatState, type CombatEvent } from '@features/combat';
import { BackendSync, CommunityModal } from '@features/community';
import { HudController } from '@features/hud';
import { ImpactController } from '@features/impact';
import { InputController } from '@features/input';
import { MENUS_CONFIG, MenusController } from '@features/menus';
import { ProjectileSpawner, ProjectileViewPool } from '@features/projectiles';
import { detectPlatformMode, resolveQualityProfile } from '@features/quality';
import { SettingsController } from '@features/settings';
import { WORLD_CONFIG, WorldController } from '@features/world';
import type { MapId, QualityProfile, QualityTier, UserSettings } from '@shared/types.ts';
import { mountDebugPanel } from '../debug/DebugPanel.ts';
import type { LabBridgeApi, VoidParryLab } from '../debug/VoidParryLab.ts';

declare global {
  interface Window {
    __VOID_PARRY__?: {
      lab?: LabBridgeApi;
    };
  }
}

export class GameApp {
  private readonly platform = detectPlatformMode();
  private quality: QualityProfile;

  private readonly clock = new GameClock();
  private readonly spawner = new ProjectileSpawner();
  private readonly combat = new CombatState(this.spawner);
  private readonly audio = new AudioEngine();
  private readonly hud = new HudController();
  private menus = new MenusController();
  private readonly settings = new SettingsController();
  private readonly backendSync = new BackendSync();
  private readonly communityModal = new CommunityModal(this.backendSync);
  private readonly input: InputController;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cameraCtrl: CameraController;
  private readonly world: WorldController;
  private readonly character: CharacterController;
  private readonly projectileViews: ProjectileViewPool;
  private readonly impact: ImpactController;
  private readonly loop: FrameLoop;

  private readonly canvas: HTMLCanvasElement;
  private readonly impactCanvas: HTMLCanvasElement;
  private resumeTimer: number | null = null;
  private realElapsedSec = 0;
  private smoothedFps = 60;
  private debugView: DebugCameraView = 'game';
  private readonly isDebugUrl = new URLSearchParams(window.location.search).has('debug');
  private readonly isLabUrl = (() => {
    const v = new URLSearchParams(window.location.search).get('lab');
    return v === '1' || v === 'true';
  })();
  private lab: VoidParryLab | null = null;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.impactCanvas = document.getElementById('impact-canvas') as HTMLCanvasElement;
    this.quality = resolveQualityProfile(this.settings.settings.quality, this.platform);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.quality.tier !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.cameraCtrl = new CameraController(window.innerWidth / Math.max(1, window.innerHeight));
    this.world = new WorldController(this.quality, this.settings.settings.mapId);
    this.character = new CharacterController();
    this.projectileViews = new ProjectileViewPool();
    this.impact = new ImpactController(this.quality);
    this.impact.frames.bind(this.impactCanvas);

    this.scene.add(this.world.group, this.character.group, this.projectileViews.group, this.impact.group);

    this.input = new InputController({
      onSmash: (ts) => this.handleSmash(ts),
      onPauseToggle: () => this.togglePause(),
      onFirstGesture: () => this.audio.unlock(),
    });
    this.loop = new FrameLoop((now) => this.onFrame(now));
  }

  public async bootstrap(sharedMenus?: MenusController): Promise<void> {
    if (sharedMenus) {
      this.menus = sharedMenus;
    }
    if (!this.isLabUrl) {
      void this.backendSync.ensureSession();
    }
    this.menus.init(this.platform, this.settings.settings.mapId, {
      onStartGame: () => this.startRun(false),
      onStartPractice: () => this.startRun(true),
      onResumeRequest: () => this.beginResumeCountdown(),
      onRestart: () => this.startRun(this.combat.practiceMode),
      onReturnTitle: () => this.returnToTitle(),
      onOpenSettings: () => this.settings.open(),
      onOpenCommunity: () => this.communityModal.open(this.settings.settings.mapId),
      onMapSelect: (id) => {
        this.settings.setMapId(id);
        trackMapSelected(id);
      },
      onFirstGesture: () => this.audio.unlock(),
      onPortraitChange: (portrait) => {
        if (portrait && this.menus.getScreen() === 'playing') {
          this.pauseGame();
        }
      },
    });
    this.hud.bind({ onPauseClick: () => this.togglePause(), onPracticeNext: () => this.startRun(false) });
    this.settings.bind({
      onChanged: (s) => this.applySettings(s),
      onCalibrationTick: (a) => this.audio.playCalibrationTick(a),
      onFirstGesture: () => this.audio.unlock(),
    });
    this.applySettings(this.settings.settings);

    this.input.bind({
      canvas: this.canvas,
      joystickZone: document.getElementById('joystick-zone')!,
      joystickBase: document.getElementById('joystick-base')!,
      joystickKnob: document.getElementById('joystick-knob')!,
      smashButton: document.getElementById('btn-smash-mobile')!,
    });

    window.addEventListener('resize', () => this.handleResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.menus.getScreen() === 'playing') this.pauseGame();
    });
    window.addEventListener('blur', () => {
      if (this.menus.getScreen() === 'playing') this.pauseGame();
    });
    this.handleResize();

    try {
      await this.character.preloadAssets((f, lbl) => this.menus.setLoadingProgress(f, lbl));
    } catch (err) {
      this.menus.showMissingAssetError(err instanceof Error ? err.message : String(err));
      return;
    }

    if (this.isDebugUrl) {
      mountDebugPanel({
        hatOffset: this.character.hatOffset,
        batOffset: this.character.batOffset,
        applyOffsets: () => this.character.applyAttachmentOffsets(),
        onSelectView: (v) => {
          this.debugView = v;
          if (v === 'midswing') this.character.startSwing('parry_1', 180, false);
        },
        onTimeScale: (scale) => this.clock.setTimeScale(scale),
        getDebugText: () => {
          const w = this.character.getLocomotionWeights();
          const spd = Math.hypot(this.combat.playerVel.x, this.combat.playerVel.z);
          return `SPD:${spd.toFixed(2)}m/s TS:${w.timeScale.toFixed(2)}\nI:${w.idle.toFixed(2)} F:${w.walk_f.toFixed(2)} B:${w.walk_b.toFixed(2)} L:${w.walk_l.toFixed(2)} R:${w.walk_r.toFixed(2)}`;
        },
      });
    }

    this.menus.updateTitleBest(this.combat.getBestScore(), this.combat.getAllTimeBestStreak());
    if (this.menus.getScreen() === 'loading' && !this.isLabUrl) {
      this.menus.setScreen('title', false);
    }
    this.clock.reset(performance.now());
    this.loop.start();
  }

  public async enterLab(hideUi = false): Promise<void> {
    if (this.lab) return;
    const { VoidParryLab: LabCtor } = await import('../debug/VoidParryLab.ts');
    if (this.lab) return;

    this.cancelCountdown();
    this.input.setGameplayActive(false);
    this.audio.stopMusic();
    this.audio.setVibrationEnabled(false);
    this.clock.setPaused(true, performance.now());

    for (const id of [
      'screen-loading',
      'screen-title',
      'screen-howto',
      'screen-pause',
      'screen-results',
      'mobile-controls',
    ]) {
      document.getElementById(id)?.classList.add('hidden');
    }

    const applyMap = (mapId: MapId) => {
      const theme = WORLD_CONFIG.maps[mapId] ?? WORLD_CONFIG.maps.void;
      this.renderer.setClearColor(theme.clearColor, 1);
      this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
      this.world.setMap(theme.id);
      this.character.setMapTheme(theme.id);
    };
    applyMap(this.settings.settings.mapId);

    const applyQuality = (tier: QualityTier) => {
      const nextQ = resolveQualityProfile(tier, this.platform);
      this.quality = nextQ;
      this.world.applyQuality(this.quality);
      this.impact.applyQuality(this.quality);
      this.handleResize();
    };

    this.lab = new LabCtor(
      {
        renderer: this.renderer,
        scene: this.scene,
        cameraCtrl: this.cameraCtrl,
        world: this.world,
        character: this.character,
        projectileViews: this.projectileViews,
        impact: this.impact,
        hud: this.hud,
        audio: this.audio,
        initialMapId: this.settings.settings.mapId,
        initialPlatform: this.platform,
        initialQuality: this.quality.tier,
        onApplyMap: applyMap,
        onApplyQuality: applyQuality,
        onExitLab: () => {
          const url = new URL(window.location.href);
          url.searchParams.delete('lab');
          url.searchParams.delete('hideUi');
          window.location.href = url.toString();
        },
      },
      hideUi,
    );

    window.__VOID_PARRY__ = { lab: this.lab.getBridgeApi() };
  }

  private handleResize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.dprCap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.cameraCtrl.resize(w / h);
    this.impactCanvas.width = Math.round(w * dpr);
    this.impactCanvas.height = Math.round(h * dpr);
  }

  public openSettings(): void {
    this.settings.open();
  }

  public openCommunity(): void {
    this.communityModal.open(this.settings.settings.mapId);
  }

  public setSelectedMap(id: MapId): void {
    this.settings.setMapId(id);
    trackMapSelected(id);
  }

  private applySettings(s: UserSettings): void {
    this.clock.setInputOffsetMs(s.inputOffsetMs);
    this.audio.setVolumes(s.sfxVolume, s.musicVolume);
    this.audio.setVibrationEnabled(s.enableVibration);
    this.projectileViews.showTimingRing = s.showTimingRing;
    this.impact.frames.enableFlashes = s.enableFlashes;
    this.impact.shake.enabled = s.enableShake;

    const mapTheme = WORLD_CONFIG.maps[s.mapId] ?? WORLD_CONFIG.maps.void;
    this.renderer.setClearColor(mapTheme.clearColor, 1);
    this.scene.fog = new THREE.FogExp2(mapTheme.fogColor, mapTheme.fogDensity);
    this.world.setMap(mapTheme.id);
    this.character.setMapTheme(mapTheme.id);

    const nextQ = resolveQualityProfile(s.quality, this.platform);
    if (nextQ.tier !== this.quality.tier || nextQ.dprCap !== this.quality.dprCap) {
      this.quality = nextQ;
      this.world.applyQuality(this.quality);
      this.impact.applyQuality(this.quality);
      this.handleResize();
    }
  }

  public startRun(practiceMode: boolean): void {
    this.cancelCountdown();
    this.combat.reset(practiceMode, this.settings.settings.mapId);
    this.character.resetPose();
    this.projectileViews.clear();
    this.impact.trail.clear();
    this.hud.hidePracticeComplete();
    this.clock.reset(performance.now());
    this.input.setGameplayActive(true);
    this.audio.unlock();
    this.audio.setAwakenedMusic(false);
    this.audio.startMusic();
    this.menus.setScreen('playing');
    trackRunStarted(this.settings.settings.mapId, this.platform, practiceMode);
    void this.backendSync.beginRun(this.settings.settings.mapId, practiceMode);
  }

  private returnToTitle(): void {
    this.cancelCountdown();
    this.input.setGameplayActive(false);
    this.clock.setPaused(true, performance.now());
    this.audio.stopMusic();
    this.audio.setAwakenedMusic(false);
    this.combat.reset(false, this.settings.settings.mapId);
    this.character.resetPose();
    this.projectileViews.clear();
    this.impact.trail.clear();
    this.menus.updateTitleBest(this.combat.getBestScore(), this.combat.getAllTimeBestStreak());
    this.menus.setScreen('title');
  }

  private togglePause(): void {
    if (this.settings.isOpen()) { this.settings.close(); return; }
    if (this.menus.getScreen() === 'playing') this.pauseGame();
    else if (this.menus.getScreen() === 'paused') this.beginResumeCountdown();
  }

  private pauseGame(): void {
    this.cancelCountdown();
    this.clock.setPaused(true, performance.now());
    this.input.setGameplayActive(false);
    this.menus.setScreen('paused', false);
  }

  private beginResumeCountdown(): void {
    this.cancelCountdown();
    this.menus.setScreen('playing', false);
    let rem = 3;
    this.menus.showCountdown(rem);
    this.audio.playCalibrationTick(false);
    this.resumeTimer = window.setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        this.cancelCountdown();
        this.clock.setPaused(false, performance.now());
        this.input.setGameplayActive(true);
        this.audio.playCalibrationTick(true);
      } else {
        this.menus.showCountdown(rem);
        this.audio.playCalibrationTick(false);
      }
    }, MENUS_CONFIG.resumeCountdownStepMs);
  }

  private cancelCountdown(): void {
    if (this.resumeTimer !== null) { window.clearInterval(this.resumeTimer); this.resumeTimer = null; }
    this.menus.showCountdown(null);
  }

  private handleSmash(eventTs: number): void {
    if (this.menus.getScreen() !== 'playing' || this.clock.isPaused() || this.clock.isTransformPaused()) return;
    const now = performance.now();
    const pressMs = this.clock.eventTimestampToGameMs(eventTs, now);
    this.processCombatEvents(this.combat.handleSmashPress(pressMs, this.platform, this.clock.isHitStopped()), now);
  }

  private processCombatEvents(events: CombatEvent[], nowRealMs: number): void {
    for (const ev of events) {
      if (ev.type === 'swing_start') {
        this.character.startSwing(ev.swingType, ev.windupMs, ev.outcome === 'whiff');
      } else if (ev.type === 'whiff') {
        this.audio.playWhiff();
        this.hud.showPopup('WHIFF', ev.deltaMs !== null ? `${Math.round(ev.deltaMs)} ms` : 'TOO EARLY');
      } else if (ev.type === 'core_spawn') {
        this.audio.playCoreSpawnChime();
      } else if (ev.type === 'contact') {
        this.clock.triggerHitStop(ev.hitStopMs);
        if (ev.outcome === 'parry') {
          this.character.triggerParryFollowThrough();
          this.hud.showPopup('PARRY', ev.convertedByAwakened ? `AWAKENED +${ev.points}` : `+${ev.points}`);
        } else {
          this.character.triggerBlockStagger();
          this.hud.showPopup('BLOCK', `+${Math.max(0, Math.round(ev.deltaMs))} ms EARLY`);
        }
        const camCue = this.impact.triggerContact({
          outcome: ev.outcome,
          objectKind: ev.objectKind,
          isHeavyImpact: ev.isHeavyImpact,
          isAwakened: ev.isAwakened,
          pos: ev.pos,
          camera: this.cameraCtrl.camera,
          nowRealMs,
        });
        if (camCue.pushIn) this.cameraCtrl.triggerParryPushIn();
        if (camCue.orbitSnap) this.cameraCtrl.triggerCoreOrbitSnap();
        this.audio.playContactSound({
          outcome: ev.outcome,
          objectKind: ev.objectKind,
          isHeavyImpact: ev.isHeavyImpact,
          streak: ev.streak,
          isAwakened: ev.isAwakened,
        });
        if (ev.milestoneBanner !== null) {
          this.audio.playStreakMilestone();
          this.hud.showStreakBanner(ev.milestoneBanner);
        }
      } else if (ev.type === 'miss') {
        this.clock.triggerHitStop(ev.hitStopMs);
        this.character.triggerMissReaction();
        this.impact.triggerMiss(ev.pos, this.cameraCtrl.camera, nowRealMs);
        this.audio.playMiss();
        this.hud.showPopup('MISS', ev.damage > 0 ? `-${ev.damage} HP` : undefined);
      } else if (ev.type === 'awakened_start') {
        this.clock.triggerTransformPause(COMBAT_CONFIG.awakened.transformDurationMs);
        this.character.setAwakened(true);
        this.impact.triggerAwakening(this.combat.playerPos);
        this.audio.playAwakeningSequence();
        this.audio.setAwakenedMusic(true);
        this.hud.showPopup('AWAKENED', '2× SCORE · BLOCKS PARRY');
        trackAwakenedTriggered(this.settings.settings.mapId, this.combat.streak);
      } else if (ev.type === 'awakened_end') {
        this.character.setAwakened(false);
        this.audio.setAwakenedMusic(false);
      } else if (ev.type === 'practice_complete') {
        this.hud.showPracticeComplete();
      } else if (ev.type === 'game_over') {
        this.character.triggerDefeat();
        this.input.setGameplayActive(false);
        this.audio.stopMusic();
        const durationSec = this.clock.getTimeSec();
        const summary = this.combat.getRunSummary(durationSec);
        trackRunCompleted({
          mapId: this.settings.settings.mapId,
          platform: this.platform,
          score: summary.score,
          bestStreak: summary.bestStreak,
          parries: summary.parries,
          accuracyPct: Math.round(summary.accuracy * 100),
          durationSec: Math.round(durationSec),
        });
        void this.backendSync.finishRun(this.settings.settings.mapId, summary, durationSec);
        window.setTimeout(() => this.menus.showResults(summary), 700);
      }
    }
  }

  private onFrame(nowRealMs: number): void {
    if (this.lab) {
      this.lab.tick(nowRealMs);
      return;
    }

    const isPlaying = this.menus.getScreen() === 'playing' && !this.clock.isPaused() && !this.combat.gameOver;
    let realDtSec = 1 / 60;

    if (isPlaying) {
      const move = this.input.getMoveVector();
      const tick = this.clock.tick(nowRealMs, (dtSec, gameTimeMs) => {
        this.combat.updateMovement(move.x, move.z, dtSec);
        const evs = this.combat.step(dtSec, gameTimeMs, this.platform);
        if (evs.length > 0) this.processCombatEvents(evs, nowRealMs);
      });
      realDtSec = tick.realDtSec || 1 / 60;
      const simDtSec = tick.simAdvancedMs / 1000;
      const charDt = this.clock.isTransformPaused() ? realDtSec : simDtSec;

      this.character.update(charDt, this.realElapsedSec, this.combat.playerPos, this.combat.playerFacingRad, this.combat.playerVel.x, this.combat.playerVel.z);
      this.impact.trail.update(this.character.getBatWorldEndpoints());

      const earliest = this.combat.getEarliestUnresolved();
      this.projectileViews.sync(this.combat.projectiles, earliest ? earliest.id : null, this.clock.getTimeMs(), simDtSec, this.cameraCtrl.camera);
      this.impact.update(realDtSec);
      this.cameraCtrl.updateGameplay(realDtSec, this.combat.playerPos, this.impact.shake.sample(realDtSec));
      this.world.update(realDtSec, this.realElapsedSec, this.combat.isAwakened);

      if (realDtSec > 0.001) this.smoothedFps = this.smoothedFps * 0.92 + (1 / realDtSec) * 0.08;
      this.hud.update(
        {
          health: this.combat.health,
          maxHealth: COMBAT_CONFIG.health.max,
          score: this.combat.score,
          streak: this.combat.streak,
          isAwakened: this.combat.isAwakened,
          awakenedCharge: this.combat.awakenedCharge,
          awakenedRemainingMs: this.combat.awakenedRemainingMs,
          practiceMode: this.combat.practiceMode,
          practiceParries: this.combat.practiceParries,
          lastPressDebug: this.combat.lastPressDebug,
        },
        this.settings.settings.showDebug,
        this.smoothedFps,
        this.renderer.info.render.calls,
        this.quality.tier,
      );
    } else {
      this.character.update(realDtSec, this.realElapsedSec, { x: 0, y: 0, z: 0 }, 0, 0, 0);
      this.world.update(realDtSec, this.realElapsedSec, false);
      this.cameraCtrl.updateShowcase(this.debugView);
    }

    this.realElapsedSec += realDtSec;
    this.renderer.render(this.scene, this.cameraCtrl.camera);
  }
}
