import { GameClock } from '@core/clock/GameClock.ts';
import { COMBAT_CONFIG, CombatState, type CombatEvent, type ProjectileProvider } from '@features/combat';
import { PROJECTILES_CONFIG, PROJECTILE_REGISTRY, ProjectileSpawner, getProjectileDef } from '@features/projectiles';
import type {
  DebugPressRecord,
  MapId,
  ObjectCombatSpec,
  ObjectKind,
  PlatformMode,
  ProjectileSnapshot,
  Vec3Like,
} from '@shared/types.ts';

export type LabCategory = 'parry' | 'outcome' | 'awakened' | 'projectile' | 'state';

export interface LabCatalogItem {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
}

export interface LabCatalog {
  readonly parries: readonly LabCatalogItem[];
  readonly outcomes: readonly LabCatalogItem[];
  readonly awakened: readonly LabCatalogItem[];
  readonly projectiles: readonly LabCatalogItem[];
  readonly states: readonly LabCatalogItem[];
}

export interface LabKeyFrame {
  readonly label: string;
  readonly frame: number;
}

export interface LabSimFrame {
  readonly frameIndex: number;
  readonly realTimeMs: number;
  readonly gameTimeMs: number;
  readonly realDtSec: number;
  readonly simDtSec: number;
  readonly charDtSec: number;
  readonly isHitStopped: boolean;
  readonly isTransformPaused: boolean;
  readonly playerPos: Vec3Like;
  readonly playerVel: Vec3Like;
  readonly playerFacingRad: number;
  readonly health: number;
  readonly score: number;
  readonly streak: number;
  readonly isAwakened: boolean;
  readonly awakenedCharge: number;
  readonly awakenedRemainingMs: number;
  readonly practiceMode: boolean;
  readonly practiceParries: number;
  readonly lastPressDebug: DebugPressRecord | null;
  readonly projectiles: readonly ProjectileSnapshot[];
  readonly earliestId: number | null;
  readonly events: readonly CombatEvent[];
}

export interface LabScenarioRequest {
  readonly category: LabCategory;
  readonly id: string;
  readonly mapId: MapId;
  readonly platform: PlatformMode;
  readonly spawnAngleDeg?: number;
  readonly pressDeltaMs?: number | null;
}

export interface LabSequence {
  readonly category: LabCategory;
  readonly id: string;
  readonly label: string;
  readonly subtitle: string;
  readonly mapId: MapId;
  readonly platform: PlatformMode;
  readonly spawnAngleDeg: number;
  readonly pressDeltaMs: number | null;
  readonly initialAwakened: boolean;
  readonly frames: readonly LabSimFrame[];
  readonly keyFrames: readonly LabKeyFrame[];
}

interface ScriptedProjectile {
  readonly spawnTimeMs: number;
  readonly travelTimeMs: number;
  readonly kind: ObjectKind;
  readonly spawnAngleDeg: number;
  readonly targetHeightM: number;
  readonly pressDeltaMs: number | null;
}

interface ScenarioBlueprint {
  readonly label: string;
  readonly subtitle: string;
  readonly totalRealMs: number;
  readonly practiceMode?: boolean;
  readonly initialState?: {
    health?: number;
    streak?: number;
    parryComboStep?: number;
    awakenedCharge?: number;
    isAwakened?: boolean;
    awakenedRemainingMs?: number;
    facingRad?: number;
  };
  readonly defaultSpawnAngleDeg: number;
  readonly defaultPressDeltaMs: number | null;
  readonly projectiles: readonly ScriptedProjectile[];
  readonly extraPressesMs?: readonly number[];
  readonly moveAtTime?: (gameTimeMs: number) => { x: number; z: number };
}

const ALL_OBJECT_KINDS = Object.keys(PROJECTILE_REGISTRY) as ObjectKind[];

export const LAB_PARRY_ITEMS: readonly LabCatalogItem[] = [
  { id: 'parry_1', label: 'Parry Strike 1', detail: 'Streak 0 -> parry_1 swing (+60ms)' },
  { id: 'parry_2', label: 'Parry Strike 2', detail: 'Streak 1 -> parry_2 combo swing (+55ms)' },
  { id: 'parry_3', label: 'Parry Strike 3', detail: 'Streak 2+ -> parry_3 spinning swing (+50ms)' },
  { id: 'parry_combo_3', label: '3-Hit Parry Chain', detail: 'Sequential parry_1 -> parry_2 -> parry_3 combo' },
  { id: 'parry_late_grace', label: 'Late Grace Parry', detail: 'Negative delta (-20ms) held at strike zone' },
  { id: 'parry_early_edge', label: 'Early Edge Parry', detail: 'Edge of parry window (+112ms windup)' },
  { id: 'parry_heavy', label: 'Heavy Boulder Parry', detail: '130ms hit-stop + manga heavy impact frame' },
  { id: 'parry_core', label: 'Void Core Parry', detail: '160ms hit-stop + gold flash + camera orbit snap' },
];

export const LAB_OUTCOME_ITEMS: readonly LabCatalogItem[] = [
  { id: 'block_early', label: 'Early Block', detail: '+200ms early press · chip damage & streak reset' },
  { id: 'whiff_early', label: 'Early Whiff', detail: '+350ms too early · 400ms lockout penalty' },
  { id: 'whiff_empty', label: 'Empty Whiff', detail: 'Smash with no incoming projectile' },
  { id: 'whiff_cone', label: 'Out-of-Cone Whiff', detail: 'Target at 95° outside 70° facing cone' },
  { id: 'miss_late', label: 'Late Miss', detail: 'Past late grace -> hit_impact + red vignette' },
  { id: 'defeat_ko', label: 'Defeat / KO', detail: 'Lethal miss -> defeat animation & game_over' },
];

export const LAB_AWAKENED_ITEMS: readonly LabCatalogItem[] = [
  { id: 'awakened_transform', label: 'Awakened Transform (8th)', detail: '8th parry -> 800ms freeze, shockwave & dark form' },
  { id: 'awakened_parry', label: 'Awakened Parry (2×)', detail: 'Awakened impact frame, white bat trail & 2× score' },
  { id: 'awakened_convert', label: 'Block -> Parry Convert', detail: 'Early +210ms Block auto-converts to full Parry' },
  { id: 'awakened_expire', label: 'Awakened Expiry', detail: 'Timer expires cleanly -> dissolve back to normal' },
  { id: 'awakened_miss_break', label: 'Awakened Miss Break', detail: 'Single miss ends Awakened form immediately' },
];

export const LAB_STATE_ITEMS: readonly LabCatalogItem[] = [
  { id: 'showcase_normal', label: 'Hero Idle Showcase', detail: 'Neutral stance, bat grip & rim lighting check' },
  { id: 'showcase_awakened', label: 'Awakened Showcase', detail: 'Shadowed silhouette, glowing eyes, smoke & shards' },
  { id: 'walk_f', label: 'Walk Forward (-Z)', detail: 'Full forward stride locomotion cycle' },
  { id: 'walk_b', label: 'Walk Backward (+Z)', detail: 'Backpedal locomotion cycle' },
  { id: 'walk_l', label: 'Strafe Left (-X)', detail: 'Left strafe locomotion cycle' },
  { id: 'walk_r', label: 'Strafe Right (+X)', detail: 'Right strafe locomotion cycle' },
  { id: 'circle_strafe', label: '8-Way Phase Blend', detail: 'Continuous circle movement & turn damping' },
  { id: 'practice_wave', label: 'Practice Mode (3 Parries)', detail: 'Zero-damage 3-parry practice completion' },
];

/** Returns the complete catalog of Void Parry mechanics inspectable in the Lab. */
export function getLabCatalog(): LabCatalog {
  const projectiles: LabCatalogItem[] = ALL_OBJECT_KINDS.map((kind) => {
    const def = getProjectileDef(kind);
    return {
      id: kind,
      label: def.label,
      detail: `${def.isHeavyImpact ? 'Heavy · ' : ''}block ${def.blockDamage} dmg · miss ${def.missDamage} dmg · ×${def.scoreMultiplier} pts`,
    };
  });

  return {
    parries: LAB_PARRY_ITEMS,
    outcomes: LAB_OUTCOME_ITEMS,
    awakened: LAB_AWAKENED_ITEMS,
    projectiles,
    states: LAB_STATE_ITEMS,
  };
}

class LabProjectileProvider implements ProjectileProvider {
  private readonly spawner = new ProjectileSpawner();
  private readonly script: readonly ScriptedProjectile[];
  private cursor = 0;
  private nextId = 1;

  constructor(script: readonly ScriptedProjectile[]) {
    this.script = script;
  }

  public reset(practiceMode: boolean, mapId: MapId): void {
    this.spawner.reset(practiceMode, mapId);
    this.cursor = 0;
    this.nextId = 1;
  }

  public update(gameTimeMs: number, playerPos: Vec3Like): ProjectileSnapshot | null {
    const item = this.script[this.cursor];
    if (!item || gameTimeMs < item.spawnTimeMs) return null;
    this.cursor += 1;

    const angleRad = (item.spawnAngleDeg * Math.PI) / 180;
    const dist = PROJECTILES_CONFIG.spawnDistanceM;
    const startX = playerPos.x + Math.sin(angleRad) * dist;
    const startZ = playerPos.z - Math.cos(angleRad) * dist;
    const startY = item.targetHeightM + 1.8;

    const id = this.nextId++;
    const sx = ((id * 37) % 10) / 10 - 0.5;
    const sy = ((id * 53) % 10) / 10 - 0.3;
    const sz = ((id * 71) % 10) / 10 - 0.5;
    const sl = Math.hypot(sx, sy, sz) || 1;

    return {
      id,
      kind: item.kind,
      state: 'incoming',
      spawnTimeMs: gameTimeMs,
      arrivalTimeMs: gameTimeMs + item.travelTimeMs,
      travelTimeMs: item.travelTimeMs,
      spawnAngleRad: angleRad,
      targetHeightM: item.targetHeightM,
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
      spinAxis: { x: sx / sl, y: sy / sl, z: sz / sl },
    };
  }

  public evaluatePosition(proj: ProjectileSnapshot, gameTimeMs: number, playerPos: Vec3Like, out: Vec3Like): void {
    this.spawner.evaluatePosition(proj, gameTimeMs, playerPos, out);
  }

  public getObjectSpec(kind: ObjectKind): ObjectCombatSpec {
    return this.spawner.getObjectSpec(kind);
  }
}

function cloneProjectiles(list: readonly ProjectileSnapshot[]): ProjectileSnapshot[] {
  return list.map((p) => ({
    ...p,
    startPos: { ...p.startPos },
    pos: { ...p.pos },
    launchVel: { ...p.launchVel },
    spinAxis: { ...p.spinAxis },
  }));
}

function buildBlueprint(req: LabScenarioRequest): ScenarioBlueprint {
  const angleOverride = req.spawnAngleDeg;
  const deltaOverride = req.pressDeltaMs;

  const singleProj = (
    kind: ObjectKind,
    defaultDeltaMs: number | null,
    defaultAngleDeg = 0,
    travelTimeMs = 780,
  ): ScriptedProjectile => ({
    spawnTimeMs: 60,
    travelTimeMs,
    kind,
    spawnAngleDeg: angleOverride ?? defaultAngleDeg,
    targetHeightM: 1.25,
    pressDeltaMs: deltaOverride !== undefined ? deltaOverride : defaultDeltaMs,
  });

  if (req.category === 'parry') {
    switch (req.id) {
      case 'parry_1':
        return {
          label: 'Parry Strike 1',
          subtitle: 'Streak 0 -> parry_1 · +60ms press timing',
          totalRealMs: 1650,
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: 60,
          projectiles: [singleProj('asteroid', 60)],
        };
      case 'parry_2':
        return {
          label: 'Parry Strike 2',
          subtitle: 'Streak 1 -> parry_2 combo follow-up · +55ms timing',
          totalRealMs: 1650,
          initialState: { streak: 1, parryComboStep: 1, awakenedCharge: 1 },
          defaultSpawnAngleDeg: -14,
          defaultPressDeltaMs: 55,
          projectiles: [singleProj('shard', 55, -14)],
        };
      case 'parry_3':
        return {
          label: 'Parry Strike 3',
          subtitle: 'Streak 2+ -> parry_3 spinning deflect · +50ms timing',
          totalRealMs: 1650,
          initialState: { streak: 2, parryComboStep: 2, awakenedCharge: 2 },
          defaultSpawnAngleDeg: 14,
          defaultPressDeltaMs: 50,
          projectiles: [singleProj('tire', 50, 14)],
        };
      case 'parry_combo_3':
        return {
          label: '3-Hit Parry Chain',
          subtitle: 'parry_1 -> parry_2 -> parry_3 across multi-angle targets',
          totalRealMs: 3150,
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: 55,
          projectiles: [
            { spawnTimeMs: 60, travelTimeMs: 750, kind: 'asteroid', spawnAngleDeg: angleOverride ?? -18, targetHeightM: 1.25, pressDeltaMs: deltaOverride ?? 55 },
            { spawnTimeMs: 760, travelTimeMs: 750, kind: 'shard', spawnAngleDeg: angleOverride ?? 18, targetHeightM: 1.2, pressDeltaMs: deltaOverride ?? 55 },
            { spawnTimeMs: 1460, travelTimeMs: 750, kind: 'cone', spawnAngleDeg: angleOverride ?? 0, targetHeightM: 1.3, pressDeltaMs: deltaOverride ?? 50 },
          ],
        };
      case 'parry_late_grace':
        return {
          label: 'Late Grace Parry',
          subtitle: 'Pressed 20ms AFTER arrival -> holdAtStrikeZone + 50ms windup',
          totalRealMs: 1650,
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: -20,
          projectiles: [singleProj('sign', -20)],
        };
      case 'parry_early_edge':
        return {
          label: 'Early Edge Parry',
          subtitle: 'Pressed +112ms early -> full 112ms windup before contact',
          totalRealMs: 1650,
          defaultSpawnAngleDeg: 10,
          defaultPressDeltaMs: 112,
          projectiles: [singleProj('barrel', 112, 10)],
        };
      case 'parry_heavy':
        return {
          label: 'Heavy Boulder Parry',
          subtitle: '130ms hit-stop + manga black/white speed-line impact frame',
          totalRealMs: 1850,
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: 60,
          projectiles: [singleProj('heavy', 60, 0, 860)],
        };
      case 'parry_core':
      default:
        return {
          label: 'Void Core Parry',
          subtitle: '160ms hit-stop + gold impact frame + 14° camera orbit snap',
          totalRealMs: 1900,
          defaultSpawnAngleDeg: 8,
          defaultPressDeltaMs: 60,
          projectiles: [singleProj('core', 60, 8, 860)],
        };
    }
  }

  if (req.category === 'outcome') {
    switch (req.id) {
      case 'block_early':
        return {
          label: 'Early Block',
          subtitle: '+200ms early press · chip damage, resets streak, parry_1 follow-through',
          totalRealMs: 1750,
          initialState: { streak: 4, parryComboStep: 2, awakenedCharge: 4 },
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: 200,
          projectiles: [singleProj('heavy', 200)],
        };
      case 'whiff_early':
        return {
          label: 'Early Whiff',
          subtitle: '+350ms too early · 400ms smash lockout, projectile misses after',
          totalRealMs: 1750,
          initialState: { streak: 3, awakenedCharge: 3 },
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: 350,
          projectiles: [singleProj('asteroid', 350)],
        };
      case 'whiff_empty':
        return {
          label: 'Empty Whiff',
          subtitle: 'Smash pressed with no incoming projectile -> 400ms lockout',
          totalRealMs: 1100,
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: null,
          projectiles: [],
          extraPressesMs: [220],
        };
      case 'whiff_cone':
        return {
          label: 'Out-of-Cone Whiff',
          subtitle: 'Target at 95° outside ±70° facing cone -> whiff + miss',
          totalRealMs: 1700,
          defaultSpawnAngleDeg: 95,
          defaultPressDeltaMs: 60,
          projectiles: [singleProj('shard', 60, 95)],
        };
      case 'miss_late':
        return {
          label: 'Late Miss',
          subtitle: 'No press past late grace -> hit_impact stagger + red vignette',
          totalRealMs: 1650,
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: null,
          projectiles: [singleProj('hydrant', null)],
        };
      case 'defeat_ko':
      default:
        return {
          label: 'Defeat / KO',
          subtitle: 'Lethal miss at 15 HP -> defeat animation & game_over event',
          totalRealMs: 2600,
          initialState: { health: 15, streak: 2, awakenedCharge: 2 },
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: null,
          projectiles: [singleProj('heavy', null)],
        };
    }
  }

  if (req.category === 'awakened') {
    switch (req.id) {
      case 'awakened_transform':
        return {
          label: 'Awakened Transform (8th Parry)',
          subtitle: '7/8 -> 8th parry ignites 800ms transform pause, shockwave & dark form',
          totalRealMs: 2700,
          initialState: { streak: 7, parryComboStep: 2, awakenedCharge: 7 },
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: 60,
          projectiles: [singleProj('core', 60)],
        };
      case 'awakened_parry':
        return {
          label: 'Awakened Parry (2×)',
          subtitle: 'Awakened dark-cyan impact frame, white bat trail & 2× score multiplier',
          totalRealMs: 1750,
          initialState: { streak: 9, parryComboStep: 2, awakenedCharge: 8, isAwakened: true, awakenedRemainingMs: 8500 },
          defaultSpawnAngleDeg: -10,
          defaultPressDeltaMs: 55,
          projectiles: [singleProj('asteroid', 55, -10)],
        };
      case 'awakened_convert':
        return {
          label: 'Block -> Parry Conversion',
          subtitle: 'Pressed +210ms early (Block window) -> Awakened converts to full Parry!',
          totalRealMs: 1750,
          initialState: { streak: 10, parryComboStep: 1, awakenedCharge: 8, isAwakened: true, awakenedRemainingMs: 7200 },
          defaultSpawnAngleDeg: 12,
          defaultPressDeltaMs: 210,
          projectiles: [singleProj('barrel', 210, 12)],
        };
      case 'awakened_expire':
        return {
          label: 'Awakened Expiry',
          subtitle: 'Awakened timer hits 0 -> awakened_end & form dissolves back to Hero',
          totalRealMs: 1800,
          initialState: { streak: 8, awakenedCharge: 8, isAwakened: true, awakenedRemainingMs: 750 },
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: null,
          projectiles: [],
        };
      case 'awakened_miss_break':
      default:
        return {
          label: 'Awakened Miss Break',
          subtitle: 'Single missed hit cancels Awakened form immediately',
          totalRealMs: 1750,
          initialState: { streak: 11, awakenedCharge: 8, isAwakened: true, awakenedRemainingMs: 8000 },
          defaultSpawnAngleDeg: 0,
          defaultPressDeltaMs: null,
          projectiles: [singleProj('tire', null)],
        };
    }
  }

  if (req.category === 'projectile') {
    const kind = ALL_OBJECT_KINDS.includes(req.id as ObjectKind) ? (req.id as ObjectKind) : 'asteroid';
    const def = getProjectileDef(kind);
    return {
      label: `Projectile · ${def.label}`,
      subtitle: `${def.isHeavyImpact ? 'Heavy impact · ' : ''}arc=${def.curveArcHeight}m · spin=${def.spinSpeed} · ×${def.scoreMultiplier} score`,
      totalRealMs: 1800,
      defaultSpawnAngleDeg: 12,
      defaultPressDeltaMs: 60,
      projectiles: [singleProj(kind, 60, 12, Math.round(780 * Math.max(0.85, def.travelTimeFactor)))],
    };
  }

  // States & locomotion
  switch (req.id) {
    case 'showcase_normal':
      return {
        label: 'Hero Idle Showcase',
        subtitle: 'Neutral Hero silhouette, bat grip & idle breathing loop',
        totalRealMs: 2000,
        defaultSpawnAngleDeg: 0,
        defaultPressDeltaMs: null,
        projectiles: [],
      };
    case 'showcase_awakened':
      return {
        label: 'Awakened Showcase',
        subtitle: 'Awakened dark silhouette, glowing eyes, rising smoke & orbiting fragments',
        totalRealMs: 2000,
        initialState: { streak: 8, awakenedCharge: 8, isAwakened: true, awakenedRemainingMs: 9500 },
        defaultSpawnAngleDeg: 0,
        defaultPressDeltaMs: null,
        projectiles: [],
      };
    case 'walk_f':
      return {
        label: 'Walk Forward (-Z)',
        subtitle: 'Forward locomotion clip scaled to 5.2 m/s arena movement',
        totalRealMs: 1400,
        defaultSpawnAngleDeg: 0,
        defaultPressDeltaMs: null,
        projectiles: [],
        moveAtTime: (t) => (t < 850 ? { x: 0, z: -1 } : { x: 0, z: 0 }),
      };
    case 'walk_b':
      return {
        label: 'Walk Backward (+Z)',
        subtitle: 'Backward locomotion clip (camera-relative retreat)',
        totalRealMs: 1400,
        defaultSpawnAngleDeg: 0,
        defaultPressDeltaMs: null,
        projectiles: [],
        moveAtTime: (t) => (t < 850 ? { x: 0, z: 1 } : { x: 0, z: 0 }),
      };
    case 'walk_l':
      return {
        label: 'Strafe Left (-X)',
        subtitle: 'Left strafe locomotion + turn damping',
        totalRealMs: 1400,
        defaultSpawnAngleDeg: 0,
        defaultPressDeltaMs: null,
        projectiles: [],
        moveAtTime: (t) => (t < 850 ? { x: -1, z: 0 } : { x: 0, z: 0 }),
      };
    case 'walk_r':
      return {
        label: 'Strafe Right (+X)',
        subtitle: 'Right strafe locomotion + turn damping',
        totalRealMs: 1400,
        defaultSpawnAngleDeg: 0,
        defaultPressDeltaMs: null,
        projectiles: [],
        moveAtTime: (t) => (t < 850 ? { x: 1, z: 0 } : { x: 0, z: 0 }),
      };
    case 'circle_strafe':
      return {
        label: '8-Way Phase-Locked Blend',
        subtitle: 'Circular movement testing diagonal walk blend + arena boundary clamp',
        totalRealMs: 2400,
        defaultSpawnAngleDeg: 0,
        defaultPressDeltaMs: null,
        projectiles: [],
        moveAtTime: (t) => {
          const a = (t / 1000) * Math.PI * 1.4;
          return { x: Math.cos(a), z: Math.sin(a) };
        },
      };
    case 'practice_wave':
    default:
      return {
        label: 'Practice Mode (3 Parries)',
        subtitle: 'Zero damage · 3 parries trigger practice_complete banner',
        totalRealMs: 3200,
        practiceMode: true,
        defaultSpawnAngleDeg: 0,
        defaultPressDeltaMs: 60,
        projectiles: [
          { spawnTimeMs: 60, travelTimeMs: 760, kind: 'asteroid', spawnAngleDeg: angleOverride ?? 0, targetHeightM: 1.25, pressDeltaMs: deltaOverride ?? 60 },
          { spawnTimeMs: 820, travelTimeMs: 760, kind: 'asteroid', spawnAngleDeg: angleOverride ?? -20, targetHeightM: 1.25, pressDeltaMs: deltaOverride ?? 60 },
          { spawnTimeMs: 1580, travelTimeMs: 760, kind: 'core', spawnAngleDeg: angleOverride ?? 20, targetHeightM: 1.25, pressDeltaMs: deltaOverride ?? 60 },
        ],
      };
  }
}

function dedupeKeyFrames(items: LabKeyFrame[], maxFrame: number): LabKeyFrame[] {
  const out: LabKeyFrame[] = [];
  for (const item of items) {
    const f = Math.max(0, Math.min(maxFrame, item.frame));
    if (!out.some((x) => x.label === item.label)) {
      out.push({ label: item.label, frame: f });
    }
  }
  return out;
}

/**
 * Simulates a deterministic 60fps sequence using the real GameClock + CombatState rules.
 */
export function buildLabSequence(req: LabScenarioRequest): LabSequence {
  const bp = buildBlueprint(req);
  const provider = new LabProjectileProvider(bp.projectiles);
  const combat = new CombatState(provider);
  combat.persistStats = false;
  combat.reset(bp.practiceMode ?? false, req.mapId);
  if (bp.initialState) {
    combat.configureLabState(bp.initialState);
  }

  const clock = new GameClock();
  clock.reset(0);

  const scheduledPresses = new Set<number>();
  const pressTimesMs: number[] = [...(bp.extraPressesMs ?? [])];
  for (const sp of bp.projectiles) {
    if (sp.pressDeltaMs !== null) {
      const arrival = sp.spawnTimeMs + sp.travelTimeMs;
      pressTimesMs.push(Math.max(10, arrival - sp.pressDeltaMs));
    }
  }
  pressTimesMs.sort((a, b) => a - b);

  const FRAME_MS = 1000 / 60;
  const SUB_MS = FRAME_MS * 0.5;
  const totalFrames = Math.max(2, Math.round(bp.totalRealMs / FRAME_MS));
  const frames: LabSimFrame[] = [];
  const keyFrames: LabKeyFrame[] = [{ label: 'Start', frame: 0 }];

  let pressCursor = 0;
  let realMs = 0;

  const pushFrame = (
    frameIndex: number,
    realDtSec: number,
    simDtSec: number,
    charDtSec: number,
    events: CombatEvent[],
  ) => {
    const earliest = combat.getEarliestUnresolved();
    frames.push({
      frameIndex,
      realTimeMs: realMs,
      gameTimeMs: clock.getTimeMs(),
      realDtSec,
      simDtSec,
      charDtSec,
      isHitStopped: clock.isHitStopped(),
      isTransformPaused: clock.isTransformPaused(),
      playerPos: { ...combat.playerPos },
      playerVel: { ...combat.playerVel },
      playerFacingRad: combat.playerFacingRad,
      health: combat.health,
      score: combat.score,
      streak: combat.streak,
      isAwakened: combat.isAwakened,
      awakenedCharge: combat.awakenedCharge,
      awakenedRemainingMs: combat.awakenedRemainingMs,
      practiceMode: combat.practiceMode,
      practiceParries: combat.practiceParries,
      lastPressDebug: combat.lastPressDebug ? { ...combat.lastPressDebug } : null,
      projectiles: cloneProjectiles(combat.projectiles),
      earliestId: earliest ? earliest.id : null,
      events,
    });
  };

  pushFrame(0, 0, 0, 0, []);

  let recordedWarning = false;
  let recordedSwing = 0;
  let recordedContact = 0;
  let recordedMiss = false;
  let recordedWhiff = false;
  let recordedAwakened = false;

  for (let frameIdx = 1; frameIdx < totalFrames; frameIdx++) {
    const frameEvents: CombatEvent[] = [];
    let simAdvancedMs = 0;
    let realAdvancedMs = 0;

    for (let sub = 0; sub < 2; sub++) {
      realMs += SUB_MS;
      const tick = clock.tick(realMs, (dtSec, gameTimeMs) => {
        const mv = bp.moveAtTime ? bp.moveAtTime(gameTimeMs) : { x: 0, z: 0 };
        combat.updateMovement(mv.x, mv.z, dtSec);

        while (pressCursor < pressTimesMs.length && !scheduledPresses.has(pressCursor)) {
          const targetPress = pressTimesMs[pressCursor]!;
          if (gameTimeMs >= targetPress) {
            scheduledPresses.add(pressCursor);
            pressCursor += 1;
            const pressEvs = combat.handleSmashPress(targetPress, req.platform, clock.isHitStopped());
            for (const ev of pressEvs) {
              frameEvents.push(ev);
            }
          } else {
            break;
          }
        }

        const stepEvs = combat.step(dtSec, gameTimeMs, req.platform, () => 0.5);
        for (const ev of stepEvs) {
          frameEvents.push(ev);
          if (ev.type === 'contact' || ev.type === 'miss') {
            clock.triggerHitStop(ev.hitStopMs);
          } else if (ev.type === 'awakened_start') {
            clock.triggerTransformPause(COMBAT_CONFIG.awakened.transformDurationMs);
          }
        }
      });
      realAdvancedMs += tick.realDtSec * 1000;
      simAdvancedMs += tick.simAdvancedMs;
    }

    const realDtSec = realAdvancedMs / 1000;
    const simDtSec = simAdvancedMs / 1000;
    const charDtSec = clock.isTransformPaused() ? realDtSec : simDtSec;

    pushFrame(frameIdx, realDtSec, simDtSec, charDtSec, frameEvents);

    const currGameMs = clock.getTimeMs();
    const earliest = combat.getEarliestUnresolved();
    if (!recordedWarning && earliest && earliest.arrivalTimeMs - currGameMs <= 300) {
      recordedWarning = true;
      keyFrames.push({ label: 'Timing Zone', frame: frameIdx });
    }

    for (const ev of frameEvents) {
      if (ev.type === 'swing_start') {
        recordedSwing += 1;
        keyFrames.push({ label: recordedSwing > 1 ? `Smash #${recordedSwing}` : 'Smash Press', frame: frameIdx });
      } else if (ev.type === 'contact') {
        recordedContact += 1;
        keyFrames.push({
          label: recordedContact > 1 ? `${ev.outcome === 'parry' ? 'Parry' : 'Block'} #${recordedContact}` : ev.outcome === 'parry' ? 'Parry Contact' : 'Block Contact',
          frame: frameIdx,
        });
      } else if (ev.type === 'miss' && !recordedMiss) {
        recordedMiss = true;
        keyFrames.push({ label: 'Miss Impact', frame: frameIdx });
      } else if (ev.type === 'whiff' && !recordedWhiff) {
        recordedWhiff = true;
        keyFrames.push({ label: 'Whiff', frame: frameIdx });
      } else if (ev.type === 'awakened_start' && !recordedAwakened) {
        recordedAwakened = true;
        keyFrames.push({ label: 'Awaken Transform', frame: frameIdx });
      } else if (ev.type === 'awakened_end') {
        keyFrames.push({ label: 'Awaken End', frame: frameIdx });
      } else if (ev.type === 'game_over') {
        keyFrames.push({ label: 'Game Over', frame: frameIdx });
      }
    }
  }

  return {
    category: req.category,
    id: req.id,
    label: bp.label,
    subtitle: bp.subtitle,
    mapId: req.mapId,
    platform: req.platform,
    spawnAngleDeg: req.spawnAngleDeg ?? bp.defaultSpawnAngleDeg,
    pressDeltaMs: req.pressDeltaMs !== undefined ? req.pressDeltaMs : bp.defaultPressDeltaMs,
    initialAwakened: Boolean(bp.initialState?.isAwakened),
    frames,
    keyFrames: dedupeKeyFrames(keyFrames, frames.length - 1),
  };
}
