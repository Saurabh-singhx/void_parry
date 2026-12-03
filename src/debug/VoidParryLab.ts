import * as THREE from 'three';
import { GameClock } from '@core/clock/GameClock.ts';
import { AudioEngine } from '@features/audio';
import { CameraController, type LabCameraView } from '@features/camera';
import { CharacterController } from '@features/character';
import { COMBAT_CONFIG, CombatState, type CombatEvent, type ProjectileProvider } from '@features/combat';
import { HudController } from '@features/hud';
import { ImpactController } from '@features/impact';
import {
  PROJECTILES_CONFIG,
  PROJECTILE_REGISTRY,
  ProjectileSpawner,
  ProjectileViewPool,
  getProjectileDef,
} from '@features/projectiles';
import { WORLD_CONFIG, WorldController } from '@features/world';
import type {
  MapId,
  ObjectCombatSpec,
  ObjectKind,
  PlatformMode,
  ProjectileSnapshot,
  QualityTier,
  Vec3Like,
} from '@shared/types.ts';
import { LabGuides3D, TimingBarView } from './LabGuides.ts';
import {
  buildLabSequence,
  getLabCatalog,
  type LabCatalog,
  type LabCatalogItem,
  type LabCategory,
  type LabSequence,
  type LabSimFrame,
} from './LabScenarios.ts';

export interface LabHostContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  cameraCtrl: CameraController;
  world: WorldController;
  character: CharacterController;
  projectileViews: ProjectileViewPool;
  impact: ImpactController;
  hud: HudController;
  audio: AudioEngine;
  initialMapId: MapId;
  initialPlatform: PlatformMode;
  initialQuality: QualityTier;
  onApplyMap: (mapId: MapId) => void;
  onApplyQuality: (tier: QualityTier) => void;
  onExitLab: () => void;
}

export interface LabBridgeApi {
  getCatalog(): LabCatalog;
  loadScenario(req: {
    category: LabCategory;
    id: string;
    mapId?: MapId;
    platform?: PlatformMode;
    spawnAngleDeg?: number;
    pressDeltaMs?: number | null;
  }): {
    label: string;
    subtitle: string;
    totalFrames: number;
    keyFrames: readonly { label: string; frame: number }[];
  };
  seekFrame(frameIndex: number): void;
  setPlaying(playing: boolean): void;
  setUiHidden(hidden: boolean, hideChip?: boolean): void;
  setGuidesVisible(visible: boolean): void;
  setCameraView(view: LabCameraView): void;
  setQuality(tier: QualityTier): void;
  getInfo(): {
    mode: 'sequence' | 'sandbox';
    category: LabCategory;
    id: string;
    mapId: MapId;
    platform: PlatformMode;
    frameIndex: number;
    totalFrames: number;
    playing: boolean;
    uiHidden: boolean;
  };
}

class SandboxProjectileProvider implements ProjectileProvider {
  private readonly spawner = new ProjectileSpawner();
  private readonly queue: Array<{ kind: ObjectKind; angleDeg: number; travelMs: number }> = [];
  private nextId = 1;
  private autoSpawn = false;
  private nextAutoMs = 900;

  public setAutoSpawn(enabled: boolean, nowGameMs: number): void {
    this.autoSpawn = enabled;
    if (enabled) this.nextAutoMs = nowGameMs + 350;
  }

  public enqueue(kind: ObjectKind, angleDeg: number, travelMs = 1100): void {
    this.queue.push({ kind, angleDeg, travelMs });
  }

  public reset(practiceMode: boolean, mapId: MapId): void {
    this.spawner.reset(practiceMode, mapId);
    this.queue.length = 0;
    this.nextId = 1;
    this.nextAutoMs = 600;
  }

  public update(gameTimeMs: number, playerPos: Vec3Like, rng: () => number = Math.random): ProjectileSnapshot | null {
    const manual = this.queue.shift();
    if (manual) {
      return this.makeSnapshot(manual.kind, manual.angleDeg, manual.travelMs, gameTimeMs, playerPos);
    }
    if (this.autoSpawn && gameTimeMs >= this.nextAutoMs) {
      this.nextAutoMs = gameTimeMs + 1250;
      const kind = ALL_KINDS[Math.floor(rng() * ALL_KINDS.length)] ?? 'asteroid';
      const angleDeg = (rng() * 2 - 1) * 45;
      return this.makeSnapshot(kind, angleDeg, 1200, gameTimeMs, playerPos);
    }
    return null;
  }

  private makeSnapshot(
    kind: ObjectKind,
    angleDeg: number,
    travelTimeMs: number,
    gameTimeMs: number,
    playerPos: Vec3Like,
  ): ProjectileSnapshot {
    const angleRad = (angleDeg * Math.PI) / 180;
    const dist = PROJECTILES_CONFIG.spawnDistanceM;
    const targetHeightM = 1.25;
    const startX = playerPos.x + Math.sin(angleRad) * dist;
    const startZ = playerPos.z - Math.cos(angleRad) * dist;
    const startY = targetHeightM + 1.8;
    const id = this.nextId++;
    return {
      id,
      kind,
      state: 'incoming',
      spawnTimeMs: gameTimeMs,
      arrivalTimeMs: gameTimeMs + travelTimeMs,
      travelTimeMs,
      spawnAngleRad: angleRad,
      targetHeightM,
      startPos: { x: startX, y: startY, z: startZ },
      pos: { x: startX, y: startY, z: startZ },
      launchVel: { x: 0, y: 0, z: 0 },
      postStateTimeMs: 0,
      holdAtStrikeZone: false,
      scheduledContactTimeMs: null,
      scheduledOutcome: null,
      scheduledDeltaMs: 0,
      scheduledConverted: false,
      warningPlayed: false,
      spinAxis: { x: 0.45, y: 0.72, z: -0.52 },
    };
  }

  public evaluatePosition(proj: ProjectileSnapshot, gameTimeMs: number, playerPos: Vec3Like, out: Vec3Like): void {
    this.spawner.evaluatePosition(proj, gameTimeMs, playerPos, out);
  }

  public getObjectSpec(kind: ObjectKind): ObjectCombatSpec {
    return this.spawner.getObjectSpec(kind);
  }
}

const ALL_KINDS = Object.keys(PROJECTILE_REGISTRY) as ObjectKind[];

/**
 * Interactive Void Parry Mechanics & Animation Lab (?lab=1).
 * Inspects every parry combo, timing judgement, Awakened transformation, projectile type,
 * and locomotion blend frame-by-frame, plus includes a Live Sandbox mode.
 */
export class VoidParryLab {
  private readonly host: LabHostContext;
  private readonly catalog = getLabCatalog();
  private readonly guides3D = new LabGuides3D();
  private readonly timingBar = new TimingBarView();

  private readonly root: HTMLDivElement;
  private readonly topBar: HTMLDivElement;
  private readonly bottomBar: HTMLDivElement;
  private readonly showChip: HTMLButtonElement;

  private readonly categoryBtns = new Map<LabCategory | 'sandbox', HTMLButtonElement>();
  private readonly itemSelect: HTMLSelectElement;
  private readonly prevBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly mapSelect: HTMLSelectElement;
  private readonly platformSelect: HTMLSelectElement;
  private readonly cameraSelect: HTMLSelectElement;

  private readonly seqParamsRow: HTMLDivElement;
  private readonly sandboxRow: HTMLDivElement;
  private readonly angleSlider: HTMLInputElement;
  private readonly angleReadout: HTMLSpanElement;
  private readonly deltaSlider: HTMLInputElement;
  private readonly deltaReadout: HTMLSpanElement;
  private readonly subtitleEl: HTMLDivElement;

  private readonly playBtn: HTMLButtonElement;
  private readonly back1Btn: HTMLButtonElement;
  private readonly fwd1Btn: HTMLButtonElement;
  private readonly replayBtn: HTMLButtonElement;
  private readonly loopCheck: HTMLInputElement;
  private readonly loopWrapLabel: HTMLLabelElement;
  private readonly speedSelect: HTMLSelectElement;
  private readonly scrubber: HTMLInputElement;
  private readonly frameReadout: HTMLSpanElement;
  private readonly keyframeWrap: HTMLDivElement;
  private readonly stateReadout: HTMLDivElement;

  private readonly guidesCheck: HTMLInputElement;
  private readonly timingBarCheck: HTMLInputElement;
  private readonly ringCheck: HTMLInputElement;
  private readonly fxCheck: HTMLInputElement;
  private readonly hudCheck: HTMLInputElement;
  private readonly sfxCheck: HTMLInputElement;
  private readonly qualitySelect: HTMLSelectElement;
  private readonly autoSpawnCheck: HTMLInputElement;

  private category: LabCategory = 'parry';
  private itemId = 'parry_1';
  private sandboxMode = false;
  private mapId: MapId;
  private platform: PlatformMode;
  private spawnAngleOverrideDeg: number | null = null;
  private pressDeltaOverrideMs: number | null | undefined = undefined;
  private cameraView: LabCameraView = 'game';
  private orbitState = { yawRad: 0.45, pitchRad: 0.34, distanceM: 4.5 };

  private sequence!: LabSequence;
  private frameIndex = 0;
  private playing = true;
  private loop = true;
  private speed = 1;
  private accumulatorMs = 0;
  private lastTickRealMs = 0;
  private uiHidden = false;
  private showHudInLab = true;
  private sfxEnabled = false;
  private impactFxEnabled = true;

  // Live sandbox runtime
  private readonly sandboxClock = new GameClock();
  private readonly sandboxProvider = new SandboxProjectileProvider();
  private readonly sandboxCombat = new CombatState(this.sandboxProvider);
  private readonly sandboxKeys = new Set<string>();
  private sandboxElapsedSec = 0;

  // Orbit drag tracking
  private draggingOrbit = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragMoved = false;

  constructor(host: LabHostContext, initialHideUi = false) {
    this.host = host;
    this.mapId = host.initialMapId;
    this.platform = host.initialPlatform;
    this.uiHidden = initialHideUi;
    this.sfxEnabled = false;

    this.sandboxCombat.persistStats = false;
    this.host.scene.add(this.guides3D.group);

    this.root = document.createElement('div');
    this.root.id = 'void-parry-lab';
    this.root.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:60;font-family:"Barlow Condensed",system-ui,sans-serif;color:#f5f9ff;';

    // Top Control Bar
    this.topBar = document.createElement('div');
    this.topBar.style.cssText =
      'pointer-events:auto;position:absolute;top:10px;left:12px;right:12px;display:flex;flex-wrap:wrap;align-items:center;gap:7px;padding:9px 12px;background:rgba(10,14,26,0.9);border:1px solid rgba(0,240,255,0.45);border-radius:8px;backdrop-filter:blur(6px);box-shadow:0 6px 24px rgba(0,0,0,0.45);';

    const title = document.createElement('div');
    title.textContent = 'VOID PARRY LAB';
    title.style.cssText =
      'font-size:13px;font-weight:800;letter-spacing:1.4px;color:#00f0ff;padding-right:6px;';
    this.topBar.appendChild(title);

    const cats: Array<{ id: LabCategory | 'sandbox'; label: string }> = [
      { id: 'parry', label: `Parries (${this.catalog.parries.length})` },
      { id: 'outcome', label: `Outcomes (${this.catalog.outcomes.length})` },
      { id: 'awakened', label: `Awakened (${this.catalog.awakened.length})` },
      { id: 'projectile', label: `Projectiles (${this.catalog.projectiles.length})` },
      { id: 'state', label: `States (${this.catalog.states.length})` },
      { id: 'sandbox', label: 'Sandbox (Live)' },
    ];
    for (const c of cats) {
      const btn = this.makeBtn(c.label);
      btn.dataset.testid = `lab-cat-${c.id}`;
      btn.onclick = () => {
        if (c.id === 'sandbox') this.enterSandbox();
        else this.selectCategory(c.id);
      };
      this.categoryBtns.set(c.id, btn);
      this.topBar.appendChild(btn);
    }

    this.prevBtn = this.makeBtn('◀');
    this.prevBtn.title = 'Previous scenario ([)';
    this.prevBtn.onclick = () => this.stepItem(-1);

    this.itemSelect = this.makeSelect('Lab Scenario');
    this.itemSelect.style.minWidth = '205px';
    this.itemSelect.onchange = () => {
      this.itemId = this.itemSelect.value;
      this.spawnAngleOverrideDeg = null;
      this.pressDeltaOverrideMs = undefined;
      this.reloadSequence();
    };

    this.nextBtn = this.makeBtn('▶');
    this.nextBtn.title = 'Next scenario (])';
    this.nextBtn.onclick = () => this.stepItem(1);

    this.mapSelect = this.makeSelect('Arena Map');
    for (const id of Object.keys(WORLD_CONFIG.maps) as MapId[]) {
      this.mapSelect.appendChild(new Option(`Map: ${WORLD_CONFIG.maps[id].name}`, id));
    }
    this.mapSelect.value = this.mapId;
    this.mapSelect.onchange = () => {
      this.mapId = this.mapSelect.value as MapId;
      this.host.onApplyMap(this.mapId);
      if (this.sandboxMode) this.resetSandbox();
      else this.reloadSequence(true);
    };

    this.platformSelect = this.makeSelect('Timing Profile');
    this.platformSelect.append(new Option('Timing: Desktop', 'desktop'), new Option('Timing: Mobile', 'mobile'));
    this.platformSelect.value = this.platform;
    this.platformSelect.onchange = () => {
      this.platform = this.platformSelect.value as PlatformMode;
      if (!this.sandboxMode) this.reloadSequence(true);
    };

    this.cameraSelect = this.makeSelect('Camera View');
    for (const [val, lbl] of [
      ['game', 'Cam: Game'],
      ['front', 'Cam: Front'],
      ['back', 'Cam: Back'],
      ['side', 'Cam: Side'],
      ['top', 'Cam: Top-Down'],
      ['close', 'Cam: Close 3/4'],
      ['orbit', 'Cam: Orbit (Drag)'],
    ] as const) {
      this.cameraSelect.appendChild(new Option(lbl, val));
    }
    this.cameraSelect.value = this.cameraView;
    this.cameraSelect.onchange = () => {
      this.cameraView = this.cameraSelect.value as LabCameraView;
      if (!this.sandboxMode && !this.playing) this.seekFrame(this.frameIndex);
    };

    const exitBtn = this.makeBtn('Exit Lab');
    exitBtn.style.borderColor = '#ff2e4c';
    exitBtn.style.color = '#ffd6de';
    exitBtn.onclick = () => this.host.onExitLab();

    this.topBar.append(
      this.prevBtn,
      this.itemSelect,
      this.nextBtn,
      this.mapSelect,
      this.platformSelect,
      this.cameraSelect,
      exitBtn,
    );

    // Row 2A: Sequence parameters (Spawn Angle + Timing Offset)
    this.seqParamsRow = document.createElement('div');
    this.seqParamsRow.style.cssText =
      'width:100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-top:5px;border-top:1px solid rgba(255,255,255,0.1);';

    const angleWrap = document.createElement('label');
    angleWrap.style.cssText = 'display:inline-flex;align-items:center;gap:5px;font-size:12px;';
    const angleTitle = document.createElement('span');
    angleTitle.textContent = 'Angle';
    angleTitle.style.color = '#7dd3fc';
    this.angleSlider = document.createElement('input');
    this.angleSlider.type = 'range';
    this.angleSlider.min = '-110';
    this.angleSlider.max = '110';
    this.angleSlider.step = '5';
    this.angleSlider.style.cssText = 'width:110px;accent-color:#00f0ff;cursor:pointer;';
    this.angleReadout = document.createElement('span');
    this.angleReadout.style.cssText = 'font-family:monospace;font-size:11px;color:#ffd600;min-width:40px;';
    this.angleSlider.oninput = () => {
      this.spawnAngleOverrideDeg = Number(this.angleSlider.value);
      this.reloadSequence(true);
    };
    angleWrap.append(angleTitle, this.angleSlider, this.angleReadout);

    const deltaWrap = document.createElement('label');
    deltaWrap.style.cssText = 'display:inline-flex;align-items:center;gap:5px;font-size:12px;';
    const deltaTitle = document.createElement('span');
    deltaTitle.textContent = 'Press Δms';
    deltaTitle.style.color = '#7dd3fc';
    this.deltaSlider = document.createElement('input');
    this.deltaSlider.type = 'range';
    this.deltaSlider.min = '-50';
    this.deltaSlider.max = '380';
    this.deltaSlider.step = '5';
    this.deltaSlider.style.cssText = 'width:120px;accent-color:#ffd600;cursor:pointer;';
    this.deltaReadout = document.createElement('span');
    this.deltaReadout.style.cssText = 'font-family:monospace;font-size:11px;color:#ffd600;min-width:56px;';
    this.deltaSlider.oninput = () => {
      this.pressDeltaOverrideMs = Number(this.deltaSlider.value);
      this.reloadSequence(true);
    };
    deltaWrap.append(deltaTitle, this.deltaSlider, this.deltaReadout);

    const makeMini = (text: string, fn: () => void) => {
      const b = this.makeBtn(text);
      b.style.padding = '2px 7px';
      b.style.minHeight = '23px';
      b.style.fontSize = '11px';
      b.onclick = fn;
      return b;
    };

    const pParry = makeMini('Parry +60', () => {
      this.pressDeltaOverrideMs = 60;
      this.reloadSequence(true);
    });
    const pLate = makeMini('Late -20', () => {
      this.pressDeltaOverrideMs = -20;
      this.reloadSequence(true);
    });
    const pBlock = makeMini('Block +200', () => {
      this.pressDeltaOverrideMs = 200;
      this.reloadSequence(true);
    });
    const pWhiff = makeMini('Whiff +350', () => {
      this.pressDeltaOverrideMs = 350;
      this.reloadSequence(true);
    });
    const pMiss = makeMini('No Press', () => {
      this.pressDeltaOverrideMs = null;
      this.reloadSequence(true);
    });
    const pAuto = makeMini('Auto', () => {
      this.spawnAngleOverrideDeg = null;
      this.pressDeltaOverrideMs = undefined;
      this.reloadSequence(true);
    });

    this.subtitleEl = document.createElement('div');
    this.subtitleEl.style.cssText = 'font-size:12px;color:#cbd5e1;margin-left:auto;';

    this.seqParamsRow.append(
      angleWrap,
      deltaWrap,
      pParry,
      pLate,
      pBlock,
      pWhiff,
      pMiss,
      pAuto,
      this.subtitleEl,
    );

    // Row 2B: Live Sandbox Controls
    this.sandboxRow = document.createElement('div');
    this.sandboxRow.style.cssText =
      'width:100%;display:none;flex-wrap:wrap;align-items:center;gap:6px;padding-top:5px;border-top:1px solid rgba(255,255,255,0.1);';

    for (const kind of ALL_KINDS) {
      const def = getProjectileDef(kind);
      const b = makeMini(`+ ${def.label}`, () => {
        const angle = this.spawnAngleOverrideDeg ?? 0;
        this.sandboxProvider.enqueue(kind, angle, 1150);
      });
      if (kind === 'core') b.style.borderColor = '#ffd600';
      if (kind === 'heavy') b.style.borderColor = '#f97316';
      this.sandboxRow.appendChild(b);
    }

    const smashBtn = makeMini('SMASH (Space)', () => this.triggerSandboxSmash());
    smashBtn.style.background = '#00f0ff';
    smashBtn.style.color = '#04070f';

    const awakenBtn = makeMini('Awaken', () => {
      this.sandboxCombat.configureLabState({
        isAwakened: true,
        awakenedCharge: COMBAT_CONFIG.awakened.chargeRequired,
        awakenedRemainingMs: COMBAT_CONFIG.awakened.durationMs,
        streak: Math.max(8, this.sandboxCombat.streak),
      });
      this.host.character.setAwakened(true);
      this.host.impact.triggerAwakening(this.sandboxCombat.playerPos);
      if (this.sfxEnabled) this.host.audio.playAwakeningSequence();
    });
    awakenBtn.style.borderColor = '#ffd600';
    awakenBtn.style.color = '#ffd600';

    const resetSbBtn = makeMini('Reset', () => this.resetSandbox());

    const autoWrap = this.makeCheck('Auto-Spawn', false);
    this.autoSpawnCheck = autoWrap.input;
    this.autoSpawnCheck.onchange = () => {
      this.sandboxProvider.setAutoSpawn(this.autoSpawnCheck.checked, this.sandboxClock.getTimeMs());
    };

    const sbHint = document.createElement('span');
    sbHint.textContent = 'WASD Move · Space/J Smash · Drag=Orbit';
    sbHint.style.cssText = 'font-size:11px;color:#94a3b8;margin-left:auto;';

    this.sandboxRow.append(smashBtn, awakenBtn, resetSbBtn, autoWrap.label, sbHint);
    this.topBar.append(this.seqParamsRow, this.sandboxRow);

    // Bottom Playback + Scrubber + Timing Bar
    this.bottomBar = document.createElement('div');
    this.bottomBar.style.cssText =
      'pointer-events:auto;position:absolute;bottom:10px;left:12px;right:12px;display:flex;flex-direction:column;gap:7px;padding:9px 12px;background:rgba(10,14,26,0.9);border:1px solid rgba(0,240,255,0.45);border-radius:8px;backdrop-filter:blur(6px);box-shadow:0 -4px 24px rgba(0,0,0,0.45);';

    const row1 = document.createElement('div');
    row1.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:7px;';

    this.playBtn = this.makeBtn('Pause');
    this.playBtn.style.minWidth = '68px';
    this.playBtn.onclick = () => this.setPlaying(!this.playing);

    this.back1Btn = this.makeBtn('-1f');
    this.back1Btn.onclick = () => {
      this.setPlaying(false);
      this.seekFrame(this.frameIndex - 1);
    };
    this.fwd1Btn = this.makeBtn('+1f');
    this.fwd1Btn.onclick = () => {
      this.setPlaying(false);
      this.seekFrame(this.frameIndex + 1);
    };
    this.replayBtn = this.makeBtn('Restart');
    this.replayBtn.onclick = () => {
      if (this.sandboxMode) {
        this.resetSandbox();
      } else {
        this.seekFrame(0);
        this.setPlaying(true);
      }
    };

    this.speedSelect = this.makeSelect('Playback Speed');
    for (const s of [
      { v: '0.1', t: '0.1x' },
      { v: '0.25', t: '0.25x' },
      { v: '0.5', t: '0.5x' },
      { v: '1', t: '1x' },
    ]) {
      this.speedSelect.appendChild(new Option(s.t, s.v));
    }
    this.speedSelect.value = '1';
    this.speedSelect.onchange = () => {
      this.speed = Number(this.speedSelect.value) || 1;
      if (this.sandboxMode) this.sandboxClock.setTimeScale(this.speed);
    };

    const loopWrap = this.makeCheck('Loop', true);
    this.loopWrapLabel = loopWrap.label;
    this.loopCheck = loopWrap.input;
    this.loopCheck.onchange = () => {
      this.loop = this.loopCheck.checked;
    };

    this.scrubber = document.createElement('input');
    this.scrubber.type = 'range';
    this.scrubber.min = '0';
    this.scrubber.max = '100';
    this.scrubber.value = '0';
    this.scrubber.style.cssText = 'flex:1;min-width:150px;accent-color:#00f0ff;cursor:pointer;';
    this.scrubber.oninput = () => {
      this.setPlaying(false);
      this.seekFrame(Number(this.scrubber.value));
    };

    this.frameReadout = document.createElement('span');
    this.frameReadout.style.cssText =
      'font-family:monospace;font-size:11.5px;color:#ffd600;min-width:130px;text-align:right;';

    row1.append(
      this.playBtn,
      this.back1Btn,
      this.fwd1Btn,
      this.replayBtn,
      this.speedSelect,
      this.loopWrapLabel,
      this.scrubber,
      this.frameReadout,
    );

    const row2 = document.createElement('div');
    row2.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;';

    this.keyframeWrap = document.createElement('div');
    this.keyframeWrap.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:5px;';

    const toggles = document.createElement('div');
    toggles.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:9px;';

    const guidesWrap = this.makeCheck('Guides (F1)', false);
    this.guidesCheck = guidesWrap.input;
    this.guidesCheck.onchange = () => this.setGuidesVisible(this.guidesCheck.checked);

    const barWrap = this.makeCheck('Timing Bar', true);
    this.timingBarCheck = barWrap.input;
    this.timingBarCheck.onchange = () => this.timingBar.setVisible(this.timingBarCheck.checked);

    const ringWrap = this.makeCheck('Ring', true);
    this.ringCheck = ringWrap.input;
    this.ringCheck.onchange = () => {
      this.host.projectileViews.showTimingRing = this.ringCheck.checked;
      if (!this.sandboxMode && !this.playing) this.seekFrame(this.frameIndex);
    };

    const fxWrap = this.makeCheck('Impact FX', true);
    this.fxCheck = fxWrap.input;
    this.fxCheck.onchange = () => {
      this.impactFxEnabled = this.fxCheck.checked;
      this.host.impact.frames.enableFlashes = this.impactFxEnabled;
      this.host.impact.shake.enabled = this.impactFxEnabled;
      if (!this.impactFxEnabled) this.host.impact.frames.clear();
    };

    const hudWrap = this.makeCheck('HUD', this.showHudInLab);
    this.hudCheck = hudWrap.input;
    this.hudCheck.onchange = () => {
      this.showHudInLab = this.hudCheck.checked;
      this.syncHudVisibility();
    };

    const sfxWrap = this.makeCheck('SFX', this.sfxEnabled);
    this.sfxCheck = sfxWrap.input;
    this.sfxCheck.onchange = () => {
      this.sfxEnabled = this.sfxCheck.checked;
      if (this.sfxEnabled) this.host.audio.unlock();
    };

    this.qualitySelect = this.makeSelect('Quality');
    this.qualitySelect.append(
      new Option('High', 'high'),
      new Option('Medium', 'medium'),
      new Option('Low', 'low'),
    );
    this.qualitySelect.value = host.initialQuality;
    this.qualitySelect.onchange = () => {
      this.host.onApplyQuality(this.qualitySelect.value as QualityTier);
    };

    const hideBtn = this.makeBtn('Hide UI (H)');
    hideBtn.onclick = () => this.setUiHidden(true);

    toggles.append(
      guidesWrap.label,
      barWrap.label,
      ringWrap.label,
      fxWrap.label,
      hudWrap.label,
      sfxWrap.label,
      this.qualitySelect,
      hideBtn,
    );

    row2.append(this.keyframeWrap, toggles);

    this.stateReadout = document.createElement('div');
    this.stateReadout.style.cssText = 'font-family:monospace;font-size:11px;color:#a5f3fc;';

    this.bottomBar.append(row1, this.timingBar.root, row2, this.stateReadout);

    this.showChip = this.makeBtn('Show Lab (H)');
    this.showChip.style.cssText +=
      'pointer-events:auto;position:absolute;top:10px;right:12px;display:none;z-index:65;border-color:#00f0ff;';
    this.showChip.onclick = () => this.setUiHidden(false);

    this.root.append(this.topBar, this.bottomBar, this.showChip);
    document.body.appendChild(this.root);

    this.bindEvents();
    this.syncCategoryButtons();
    this.populateItemSelect();
    this.reloadSequence();
    this.setUiHidden(this.uiHidden, initialHideUi);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    const canvas = this.host.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('pointermove', this.onWindowPointerMove);
    window.addEventListener('pointerup', this.onWindowPointerUp);
    canvas.addEventListener('wheel', this.onCanvasWheel, { passive: false });
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    const canvas = this.host.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    window.removeEventListener('pointermove', this.onWindowPointerMove);
    window.removeEventListener('pointerup', this.onWindowPointerUp);
    canvas.removeEventListener('wheel', this.onCanvasWheel);
    this.host.scene.remove(this.guides3D.group);
    this.root.remove();
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
      if (e.code !== 'KeyH' && e.code !== 'F1') return;
    }
    this.sandboxKeys.add(e.code);

    if (e.code === 'KeyH') {
      e.preventDefault();
      this.setUiHidden(!this.uiHidden);
      return;
    }
    if (e.code === 'F1') {
      e.preventDefault();
      this.guidesCheck.checked = !this.guidesCheck.checked;
      this.setGuidesVisible(this.guidesCheck.checked);
      return;
    }

    if (this.sandboxMode) {
      if ((e.code === 'Space' || e.code === 'KeyJ') && !e.repeat) {
        e.preventDefault();
        this.triggerSandboxSmash(e.timeStamp);
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      this.setPlaying(!this.playing);
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      this.setPlaying(false);
      this.seekFrame(this.frameIndex - 1);
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      this.setPlaying(false);
      this.seekFrame(this.frameIndex + 1);
    } else if (e.code === 'BracketLeft') {
      e.preventDefault();
      this.stepItem(-1);
    } else if (e.code === 'BracketRight') {
      e.preventDefault();
      this.stepItem(1);
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.sandboxKeys.delete(e.code);
  };

  private readonly onCanvasPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.button !== 2) return;
    this.draggingOrbit = true;
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
  };

  private readonly onWindowPointerMove = (e: PointerEvent): void => {
    if (!this.draggingOrbit) return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    if (!this.dragMoved && Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 5) {
      this.dragMoved = true;
      if (this.cameraView !== 'orbit') {
        this.cameraView = 'orbit';
        this.cameraSelect.value = 'orbit';
      }
    }
    if (this.dragMoved) {
      this.orbitState.yawRad -= dx * 0.008;
      this.orbitState.pitchRad = Math.max(-0.2, Math.min(1.25, this.orbitState.pitchRad + dy * 0.008));
      if (!this.sandboxMode && !this.playing) {
        const f = this.sequence.frames[this.frameIndex];
        if (f) {
          this.host.cameraCtrl.updateLabView('orbit', 0, f.playerPos, { x: 0, y: 0 }, this.orbitState);
        }
      }
    }
  };

  private readonly onWindowPointerUp = (e: PointerEvent): void => {
    if (!this.draggingOrbit) return;
    this.draggingOrbit = false;
    if (!this.dragMoved && this.sandboxMode && e.target === this.host.renderer.domElement && e.button === 0) {
      this.triggerSandboxSmash(e.timeStamp);
    }
  };

  private readonly onCanvasWheel = (e: WheelEvent): void => {
    if (this.cameraView !== 'orbit') return;
    e.preventDefault();
    this.orbitState.distanceM = Math.max(2.0, Math.min(12.0, this.orbitState.distanceM + e.deltaY * 0.004));
    if (!this.sandboxMode && !this.playing) {
      const f = this.sequence.frames[this.frameIndex];
      if (f) {
        this.host.cameraCtrl.updateLabView('orbit', 0, f.playerPos, { x: 0, y: 0 }, this.orbitState);
      }
    }
  };

  private makeBtn(text: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText =
      'padding:4px 9px;min-height:28px;background:#141d33;color:#f5f9ff;border:1px solid #36496e;border-radius:5px;font-size:12px;font-weight:700;cursor:pointer;';
    return b;
  }

  private makeSelect(ariaLabel: string): HTMLSelectElement {
    const s = document.createElement('select');
    s.setAttribute('aria-label', ariaLabel);
    s.style.cssText =
      'padding:4px 8px;min-height:28px;background:#141d33;color:#f5f9ff;border:1px solid #36496e;border-radius:5px;font-size:12px;font-weight:600;';
    return s;
  }

  private makeCheck(labelText: string, checked: boolean): { label: HTMLLabelElement; input: HTMLInputElement } {
    const label = document.createElement('label');
    label.style.cssText = 'display:inline-flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;color:#e2e8f0;';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.style.accentColor = '#00f0ff';
    label.append(input, document.createTextNode(labelText));
    return { label, input };
  }

  private getItemsForCategory(cat: LabCategory): readonly LabCatalogItem[] {
    switch (cat) {
      case 'parry':
        return this.catalog.parries;
      case 'outcome':
        return this.catalog.outcomes;
      case 'awakened':
        return this.catalog.awakened;
      case 'projectile':
        return this.catalog.projectiles;
      case 'state':
        return this.catalog.states;
    }
  }

  private selectCategory(cat: LabCategory): void {
    this.sandboxMode = false;
    this.category = cat;
    const list = this.getItemsForCategory(cat);
    this.itemId = list[0]?.id ?? '';
    this.spawnAngleOverrideDeg = null;
    this.pressDeltaOverrideMs = undefined;
    this.syncModeLayout();
    this.syncCategoryButtons();
    this.populateItemSelect();
    this.reloadSequence();
  }

  private enterSandbox(): void {
    this.sandboxMode = true;
    this.syncModeLayout();
    this.syncCategoryButtons();
    this.resetSandbox();
  }

  private syncModeLayout(): void {
    const sb = this.sandboxMode;
    this.prevBtn.style.display = sb ? 'none' : 'inline-flex';
    this.itemSelect.style.display = sb ? 'none' : 'inline-flex';
    this.nextBtn.style.display = sb ? 'none' : 'inline-flex';
    this.seqParamsRow.style.display = sb ? 'none' : 'flex';
    this.sandboxRow.style.display = sb ? 'flex' : 'none';
    this.playBtn.style.display = sb ? 'none' : 'inline-flex';
    this.back1Btn.style.display = sb ? 'none' : 'inline-flex';
    this.fwd1Btn.style.display = sb ? 'none' : 'inline-flex';
    this.loopWrapLabel.style.display = sb ? 'none' : 'inline-flex';
    this.scrubber.style.display = sb ? 'none' : 'block';
    this.keyframeWrap.style.display = sb ? 'none' : 'flex';
  }

  private syncCategoryButtons(): void {
    for (const [cat, btn] of this.categoryBtns.entries()) {
      const active = this.sandboxMode ? cat === 'sandbox' : cat === this.category;
      btn.style.background = active ? '#00f0ff' : '#141d33';
      btn.style.color = active ? '#04070f' : '#f5f9ff';
      btn.style.borderColor = active ? '#7dd3fc' : '#36496e';
    }
  }

  private populateItemSelect(): void {
    const list = this.getItemsForCategory(this.category);
    this.itemSelect.textContent = '';
    for (const item of list) {
      this.itemSelect.appendChild(new Option(`${item.label} — ${item.detail}`, item.id));
    }
    this.itemSelect.value = this.itemId;
  }

  private stepItem(delta: number): void {
    const list = this.getItemsForCategory(this.category);
    if (list.length === 0) return;
    const idx = Math.max(0, list.findIndex((i) => i.id === this.itemId));
    const next = list[(idx + delta + list.length) % list.length]!;
    this.itemId = next.id;
    this.itemSelect.value = this.itemId;
    this.spawnAngleOverrideDeg = null;
    this.pressDeltaOverrideMs = undefined;
    this.reloadSequence();
  }

  private reloadSequence(preserveFrame = false): void {
    const prevFrame = this.frameIndex;
    this.sequence = buildLabSequence({
      category: this.category,
      id: this.itemId,
      mapId: this.mapId,
      platform: this.platform,
      ...(this.spawnAngleOverrideDeg !== null ? { spawnAngleDeg: this.spawnAngleOverrideDeg } : {}),
      ...(this.pressDeltaOverrideMs !== undefined ? { pressDeltaMs: this.pressDeltaOverrideMs } : {}),
    });

    this.angleSlider.value = String(this.sequence.spawnAngleDeg);
    this.angleReadout.textContent = `${this.sequence.spawnAngleDeg}°`;

    const dVal = this.sequence.pressDeltaMs;
    this.deltaSlider.value = String(dVal ?? 60);
    this.deltaReadout.textContent = dVal === null ? 'NONE' : `${dVal >= 0 ? '+' : ''}${dVal}ms`;
    this.subtitleEl.textContent = this.sequence.subtitle;

    this.scrubber.max = String(Math.max(0, this.sequence.frames.length - 1));
    this.renderKeyframes();
    const nextIdx = preserveFrame ? Math.min(prevFrame, Math.max(0, this.sequence.frames.length - 1)) : 0;
    this.seekFrame(nextIdx);
  }

  private renderKeyframes(): void {
    this.keyframeWrap.textContent = '';
    for (const kf of this.sequence.keyFrames) {
      const btn = this.makeBtn(`${kf.label} (f${kf.frame})`);
      btn.style.padding = '2px 7px';
      btn.style.minHeight = '23px';
      btn.style.fontSize = '11px';
      btn.onclick = () => {
        this.setPlaying(false);
        this.seekFrame(kf.frame);
      };
      this.keyframeWrap.appendChild(btn);
    }
  }

  public setPlaying(playing: boolean): void {
    this.playing = playing;
    this.playBtn.textContent = playing ? 'Pause' : 'Play';
    if (!this.sandboxMode && !playing) {
      this.seekFrame(this.frameIndex);
    }
  }

  public setUiHidden(hidden: boolean, hideToggleChip = false): void {
    this.uiHidden = hidden;
    this.topBar.style.display = hidden ? 'none' : 'flex';
    this.bottomBar.style.display = hidden ? 'none' : 'flex';
    this.showChip.style.display = hidden && !hideToggleChip ? 'inline-flex' : 'none';
    this.syncHudVisibility();
  }

  private syncHudVisibility(): void {
    const hudLayer = document.getElementById('hud-layer');
    if (hudLayer) {
      hudLayer.classList.toggle('hidden', this.uiHidden || !this.showHudInLab);
    }
  }

  public setGuidesVisible(visible: boolean): void {
    this.guidesCheck.checked = visible;
    this.guides3D.setVisible(visible);
    if (!this.sandboxMode) this.updateVisualHelpers(this.sequence.frames[this.frameIndex]!);
  }

  public setCameraView(view: LabCameraView): void {
    this.cameraView = view;
    this.cameraSelect.value = view;
    if (!this.sandboxMode) {
      const f = this.sequence.frames[this.frameIndex];
      if (f) {
        this.host.cameraCtrl.updateLabView(view, 0, f.playerPos, { x: 0, y: 0 }, this.orbitState);
      }
    }
  }

  private resetVisualRuntime(initialAwakened: boolean): void {
    this.host.character.resetPose();
    if (initialAwakened) this.host.character.setAwakened(true);
    this.host.projectileViews.clear();
    this.host.impact.clear();
    this.host.cameraCtrl.resetEffects();
    this.host.world.resetEffects();
    this.host.hud.clearPopups();
  }

  private applyEventsToVisuals(
    events: readonly CombatEvent[],
    playerPos: Vec3Like,
    simNowMs: number,
    withAudio: boolean,
    withHudPopup: boolean,
  ): void {
    for (const ev of events) {
      if (ev.type === 'swing_start') {
        this.host.character.startSwing(ev.swingType, ev.windupMs, ev.outcome === 'whiff');
      } else if (ev.type === 'whiff') {
        if (withAudio) this.host.audio.playWhiff();
        if (withHudPopup) {
          this.host.hud.showPopup('WHIFF', ev.deltaMs !== null ? `${Math.round(ev.deltaMs)} ms` : 'TOO EARLY');
        }
      } else if (ev.type === 'core_spawn') {
        if (withAudio) this.host.audio.playCoreSpawnChime();
      } else if (ev.type === 'contact') {
        if (ev.outcome === 'parry') {
          this.host.character.triggerParryFollowThrough();
          if (withHudPopup) {
            this.host.hud.showPopup('PARRY', ev.convertedByAwakened ? `AWAKENED +${ev.points}` : `+${ev.points}`);
          }
        } else {
          this.host.character.triggerBlockStagger();
          if (withHudPopup) {
            this.host.hud.showPopup('BLOCK', `+${Math.max(0, Math.round(ev.deltaMs))} ms EARLY`);
          }
        }
        const camCue = this.host.impact.triggerContact({
          outcome: ev.outcome,
          objectKind: ev.objectKind,
          isHeavyImpact: ev.isHeavyImpact,
          isAwakened: ev.isAwakened,
          pos: ev.pos,
          camera: this.host.cameraCtrl.camera,
          nowRealMs: simNowMs,
        });
        if (camCue.pushIn) this.host.cameraCtrl.triggerParryPushIn();
        if (camCue.orbitSnap) this.host.cameraCtrl.triggerCoreOrbitSnap();
        if (withAudio) {
          this.host.audio.playContactSound({
            outcome: ev.outcome,
            objectKind: ev.objectKind,
            isHeavyImpact: ev.isHeavyImpact,
            streak: ev.streak,
            isAwakened: ev.isAwakened,
          });
        }
        if (ev.milestoneBanner !== null && withHudPopup) {
          if (withAudio) this.host.audio.playStreakMilestone();
          this.host.hud.showStreakBanner(ev.milestoneBanner);
        }
      } else if (ev.type === 'miss') {
        this.host.character.triggerMissReaction();
        this.host.impact.triggerMiss(ev.pos, this.host.cameraCtrl.camera, simNowMs);
        if (withAudio) this.host.audio.playMiss();
        if (withHudPopup) {
          this.host.hud.showPopup('MISS', ev.damage > 0 ? `-${ev.damage} HP` : undefined);
        }
      } else if (ev.type === 'awakened_start') {
        this.host.character.setAwakened(true);
        this.host.impact.triggerAwakening(playerPos);
        if (withAudio) this.host.audio.playAwakeningSequence();
        if (withHudPopup) this.host.hud.showPopup('AWAKENED', '2× SCORE · BLOCKS PARRY');
      } else if (ev.type === 'awakened_end') {
        this.host.character.setAwakened(false);
      } else if (ev.type === 'practice_complete' && withHudPopup) {
        this.host.hud.showPracticeComplete();
      } else if (ev.type === 'game_over') {
        this.host.character.triggerDefeat();
      }
    }
  }

  private stepVisualFrame(frame: LabSimFrame, isPausedTarget: boolean, withAudio: boolean, withPopup: boolean): void {
    const simStamp = 10_000 + frame.realTimeMs;
    if (frame.events.length > 0) {
      this.applyEventsToVisuals(frame.events, frame.playerPos, simStamp, withAudio, withPopup);
    }
    this.host.character.update(
      frame.charDtSec,
      frame.realTimeMs / 1000,
      frame.playerPos,
      frame.playerFacingRad,
      frame.playerVel.x,
      frame.playerVel.z,
    );
    this.host.impact.trail.update(this.host.character.getBatWorldEndpoints());
    this.host.projectileViews.sync(
      frame.projectiles,
      frame.earliestId,
      frame.gameTimeMs,
      frame.simDtSec,
      this.host.cameraCtrl.camera,
    );
    this.host.impact.update(isPausedTarget ? 0 : frame.realDtSec);
    const shake = isPausedTarget ? { x: 0, y: 0 } : this.host.impact.shake.sample(frame.realDtSec);
    this.host.cameraCtrl.updateLabView(this.cameraView, frame.realDtSec, frame.playerPos, shake, this.orbitState);
    this.host.world.update(frame.realDtSec, frame.realTimeMs / 1000, frame.isAwakened);
  }

  /** Deterministically reconstructs exact simulation, animation, trail, particles & camera at frameIndex. */
  public seekFrame(rawIndex: number): void {
    const maxIdx = Math.max(0, this.sequence.frames.length - 1);
    const target = Math.max(0, Math.min(maxIdx, Math.round(rawIndex)));
    this.frameIndex = target;
    this.accumulatorMs = 0;

    this.resetVisualRuntime(this.sequence.initialAwakened);
    for (let i = 0; i <= target; i++) {
      const f = this.sequence.frames[i]!;
      const isTarget = i === target;
      const showPopup = target - i <= 20;
      this.stepVisualFrame(f, isTarget && !this.playing, false, showPopup);
    }

    const curr = this.sequence.frames[target]!;
    this.updateVisualHelpers(curr);
    this.syncSequenceReadouts(curr);
  }

  private updateVisualHelpers(frame: LabSimFrame): void {
    this.guides3D.update({
      playerPos: frame.playerPos,
      playerFacingRad: frame.playerFacingRad,
      projectiles: frame.projectiles,
      earliestId: frame.earliestId,
      batSample: this.host.character.getBatWorldEndpoints(),
      camera: this.host.cameraCtrl.camera,
    });

    const earliest =
      frame.earliestId !== null
        ? frame.projectiles.find((p) => p.id === frame.earliestId && p.state === 'incoming')
        : undefined;
    this.timingBar.update({
      platform: this.platform,
      isAwakened: frame.isAwakened,
      gameTimeMs: frame.gameTimeMs,
      earliestIncoming: earliest,
      lastPressDebug: frame.lastPressDebug,
    });

    if (this.showHudInLab && !this.uiHidden) {
      this.host.hud.update(
        {
          health: frame.health,
          maxHealth: COMBAT_CONFIG.health.max,
          score: frame.score,
          streak: frame.streak,
          isAwakened: frame.isAwakened,
          awakenedCharge: frame.awakenedCharge,
          awakenedRemainingMs: frame.awakenedRemainingMs,
          practiceMode: frame.practiceMode,
          practiceParries: frame.practiceParries,
          lastPressDebug: frame.lastPressDebug,
        },
        false,
        60,
        this.host.renderer.info.render.calls,
        this.qualitySelect.value,
      );
    }
  }

  private syncSequenceReadouts(curr: LabSimFrame): void {
    const maxIdx = Math.max(0, this.sequence.frames.length - 1);
    this.scrubber.value = String(this.frameIndex);
    this.frameReadout.textContent = `f${this.frameIndex} / ${maxIdx} · ${Math.round(curr.realTimeMs)}ms`;

    const clip = this.host.character.getActiveOverrideClipName();
    const animState = this.host.character.getAnimState();
    const animLabel = clip ? `${animState}(${clip})` : animState;
    const proj = curr.projectiles[0];
    const projStr = proj ? `${proj.kind}(${proj.state})` : 'none';
    const dStr =
      curr.lastPressDebug?.deltaMs !== null && curr.lastPressDebug?.deltaMs !== undefined
        ? `${curr.lastPressDebug.deltaMs >= 0 ? '+' : ''}${Math.round(curr.lastPressDebug.deltaMs)}ms(${curr.lastPressDebug.outcome})`
        : curr.lastPressDebug
          ? curr.lastPressDebug.outcome
          : '—';
    const flags = [curr.isHitStopped ? 'HITSTOP' : '', curr.isTransformPaused ? 'TRANSFORM' : '']
      .filter(Boolean)
      .join(',');

    const lw = this.host.character.getLocomotionWeights();
    const locoStr =
      animState === 'move'
        ? ` | loco[F:${lw.walk_f.toFixed(2)} B:${lw.walk_b.toFixed(2)} L:${lw.walk_l.toFixed(2)} R:${lw.walk_r.toFixed(2)}]`
        : '';

    this.stateReadout.textContent =
      `anim=${animLabel} | hp=${Math.round(curr.health)} | streak=${curr.streak} | awk=${curr.isAwakened ? `ON(${(curr.awakenedRemainingMs / 1000).toFixed(1)}s)` : `${curr.awakenedCharge}/8`} | proj=${projStr} | last=${dStr}${flags ? ` | [${flags}]` : ''}${locoStr}`;
  }

  private resetSandbox(): void {
    const now = performance.now();
    this.sandboxCombat.reset(false, this.mapId);
    this.sandboxClock.reset(now);
    this.sandboxClock.setTimeScale(this.speed);
    this.sandboxProvider.setAutoSpawn(this.autoSpawnCheck.checked, 0);
    this.sandboxElapsedSec = 0;
    this.resetVisualRuntime(false);
    this.frameReadout.textContent = 'LIVE SANDBOX';
  }

  private triggerSandboxSmash(eventTs = performance.now()): void {
    if (!this.sandboxMode || this.sandboxClock.isTransformPaused()) return;
    const now = performance.now();
    const pressMs = this.sandboxClock.eventTimestampToGameMs(eventTs, now);
    const evs = this.sandboxCombat.handleSmashPress(pressMs, this.platform, this.sandboxClock.isHitStopped());
    if (evs.length > 0) {
      this.applyEventsToVisuals(evs, this.sandboxCombat.playerPos, now, this.sfxEnabled, true);
    }
  }

  private readSandboxMove(): { x: number; z: number } {
    let x = 0;
    let z = 0;
    if (this.sandboxKeys.has('KeyA') || this.sandboxKeys.has('ArrowLeft')) x -= 1;
    if (this.sandboxKeys.has('KeyD') || this.sandboxKeys.has('ArrowRight')) x += 1;
    if (this.sandboxKeys.has('KeyW') || this.sandboxKeys.has('ArrowUp')) z -= 1;
    if (this.sandboxKeys.has('KeyS') || this.sandboxKeys.has('ArrowDown')) z += 1;
    return { x, z };
  }

  /** Called every animation frame by GameApp when Lab mode is active. */
  public tick(nowRealMs: number): void {
    const dtMs = this.lastTickRealMs === 0 ? 16.667 : Math.min(100, Math.max(0, nowRealMs - this.lastTickRealMs));
    this.lastTickRealMs = nowRealMs;

    if (this.sandboxMode) {
      this.tickSandbox(nowRealMs);
      return;
    }

    if (!this.sequence || this.sequence.frames.length === 0) return;

    const stepMs = 1000 / 60;
    if (this.playing) {
      this.accumulatorMs += dtMs * this.speed;
      while (this.accumulatorMs >= stepMs) {
        this.accumulatorMs -= stepMs;
        if (this.frameIndex + 1 < this.sequence.frames.length) {
          this.frameIndex += 1;
          const curr = this.sequence.frames[this.frameIndex]!;
          this.stepVisualFrame(curr, false, this.sfxEnabled, true);
          this.updateVisualHelpers(curr);
          this.syncSequenceReadouts(curr);
        } else if (this.loop) {
          this.seekFrame(0);
          break;
        } else {
          this.setPlaying(false);
          break;
        }
      }
    }

    this.host.renderer.render(this.host.scene, this.host.cameraCtrl.camera);
  }

  private tickSandbox(nowRealMs: number): void {
    const mv = this.readSandboxMove();
    const tick = this.sandboxClock.tick(nowRealMs, (dtSec, gameTimeMs) => {
      this.sandboxCombat.updateMovement(mv.x, mv.z, dtSec);
      const evs = this.sandboxCombat.step(dtSec, gameTimeMs, this.platform);
      for (const ev of evs) {
        if (ev.type === 'contact' || ev.type === 'miss') {
          this.sandboxClock.triggerHitStop(ev.hitStopMs);
        } else if (ev.type === 'awakened_start') {
          this.sandboxClock.triggerTransformPause(COMBAT_CONFIG.awakened.transformDurationMs);
        }
      }
      if (evs.length > 0) {
        this.applyEventsToVisuals(evs, this.sandboxCombat.playerPos, nowRealMs, this.sfxEnabled, true);
      }
    });

    const realDtSec = tick.realDtSec || 1 / 60;
    const simDtSec = tick.simAdvancedMs / 1000;
    const charDt = this.sandboxClock.isTransformPaused() ? realDtSec : simDtSec;
    this.sandboxElapsedSec += realDtSec;

    this.host.character.update(
      charDt,
      this.sandboxElapsedSec,
      this.sandboxCombat.playerPos,
      this.sandboxCombat.playerFacingRad,
      this.sandboxCombat.playerVel.x,
      this.sandboxCombat.playerVel.z,
    );
    this.host.impact.trail.update(this.host.character.getBatWorldEndpoints());
    const earliest = this.sandboxCombat.getEarliestUnresolved();
    this.host.projectileViews.sync(
      this.sandboxCombat.projectiles,
      earliest ? earliest.id : null,
      this.sandboxClock.getTimeMs(),
      simDtSec,
      this.host.cameraCtrl.camera,
    );
    this.host.impact.update(realDtSec);
    this.host.cameraCtrl.updateLabView(
      this.cameraView,
      realDtSec,
      this.sandboxCombat.playerPos,
      this.host.impact.shake.sample(realDtSec),
      this.orbitState,
    );
    this.host.world.update(realDtSec, this.sandboxElapsedSec, this.sandboxCombat.isAwakened);

    this.guides3D.update({
      playerPos: this.sandboxCombat.playerPos,
      playerFacingRad: this.sandboxCombat.playerFacingRad,
      projectiles: this.sandboxCombat.projectiles,
      earliestId: earliest ? earliest.id : null,
      batSample: this.host.character.getBatWorldEndpoints(),
      camera: this.host.cameraCtrl.camera,
    });
    this.timingBar.update({
      platform: this.platform,
      isAwakened: this.sandboxCombat.isAwakened,
      gameTimeMs: this.sandboxClock.getTimeMs(),
      earliestIncoming: earliest ?? undefined,
      lastPressDebug: this.sandboxCombat.lastPressDebug,
    });

    if (this.showHudInLab && !this.uiHidden) {
      this.host.hud.update(
        {
          health: this.sandboxCombat.health,
          maxHealth: COMBAT_CONFIG.health.max,
          score: this.sandboxCombat.score,
          streak: this.sandboxCombat.streak,
          isAwakened: this.sandboxCombat.isAwakened,
          awakenedCharge: this.sandboxCombat.awakenedCharge,
          awakenedRemainingMs: this.sandboxCombat.awakenedRemainingMs,
          practiceMode: false,
          practiceParries: 0,
          lastPressDebug: this.sandboxCombat.lastPressDebug,
        },
        false,
        60,
        this.host.renderer.info.render.calls,
        this.qualitySelect.value,
      );
    }

    const clip = this.host.character.getActiveOverrideClipName();
    const animState = this.host.character.getAnimState();
    this.stateReadout.textContent =
      `SANDBOX | anim=${clip ? `${animState}(${clip})` : animState} | hp=${Math.round(this.sandboxCombat.health)} | score=${this.sandboxCombat.score} | streak=${this.sandboxCombat.streak} | activeProj=${this.sandboxCombat.projectiles.length}`;

    this.host.renderer.render(this.host.scene, this.host.cameraCtrl.camera);
  }

  public getCurrentFrame(): LabSimFrame | null {
    return this.sandboxMode ? null : (this.sequence.frames[this.frameIndex] ?? null);
  }

  public getBridgeApi(): LabBridgeApi {
    return {
      getCatalog: () => this.catalog,
      loadScenario: (req) => {
        this.sandboxMode = false;
        this.category = req.category;
        this.itemId = req.id;
        if (req.mapId) {
          this.mapId = req.mapId;
          this.mapSelect.value = req.mapId;
          this.host.onApplyMap(req.mapId);
        }
        if (req.platform) {
          this.platform = req.platform;
          this.platformSelect.value = req.platform;
        }
        this.spawnAngleOverrideDeg = req.spawnAngleDeg ?? null;
        this.pressDeltaOverrideMs = req.pressDeltaMs;
        this.syncModeLayout();
        this.syncCategoryButtons();
        this.populateItemSelect();
        this.setPlaying(false);
        this.reloadSequence();
        return {
          label: this.sequence.label,
          subtitle: this.sequence.subtitle,
          totalFrames: this.sequence.frames.length,
          keyFrames: this.sequence.keyFrames,
        };
      },
      seekFrame: (idx) => {
        this.setPlaying(false);
        this.seekFrame(idx);
      },
      setPlaying: (p) => this.setPlaying(p),
      setUiHidden: (hidden, hideChip = false) => this.setUiHidden(hidden, hideChip),
      setGuidesVisible: (visible) => this.setGuidesVisible(visible),
      setCameraView: (view) => this.setCameraView(view),
      setQuality: (tier) => {
        this.qualitySelect.value = tier;
        this.host.onApplyQuality(tier);
      },
      getInfo: () => ({
        mode: this.sandboxMode ? 'sandbox' : 'sequence',
        category: this.category,
        id: this.itemId,
        mapId: this.mapId,
        platform: this.platform,
        frameIndex: this.frameIndex,
        totalFrames: this.sequence.frames.length,
        playing: this.playing,
        uiHidden: this.uiHidden,
      }),
    };
  }
}
