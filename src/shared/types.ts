export type PlatformMode = 'desktop' | 'mobile';
export type MapId = 'void' | 'rooftop' | 'desert' | 'overpass' | 'arctic';
export type ObjectKind =
  | 'asteroid'
  | 'shard'
  | 'heavy'
  | 'core'
  | 'cone'
  | 'tire'
  | 'barrel'
  | 'sign'
  | 'hydrant'
  | 'sawblade'
  | 'vending'
  | 'cryospike'
  | 'drone'
  | 'anvil'
  | 'turbine'
  | 'satellite'
  | 'prism';
export type QualityTier = 'low' | 'medium' | 'high';
export type QualitySetting = 'auto' | QualityTier;
export type JudgementOutcome = 'parry' | 'block' | 'whiff' | 'miss';
export type SwingType = 'parry_1' | 'parry_2' | 'parry_3';
export type ScreenName = 'loading' | 'title' | 'howto' | 'playing' | 'paused' | 'results';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface TransformOffset {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface QualityProfile {
  tier: QualityTier;
  dprCap: number;
  particlePoolSize: number;
  starCount: number;
  enableReflections: boolean;
  enableNebulaClouds: boolean;
  enableShadows: boolean;
  enableLightShafts: boolean;
}

export interface UserSettings {
  inputOffsetMs: number;
  sfxVolume: number;
  musicVolume: number;
  quality: QualitySetting;
  mapId: MapId;
  showTimingRing: boolean;
  enableFlashes: boolean;
  enableShake: boolean;
  enableVibration: boolean;
  showDebug: boolean;
}

export interface ProjectileProgressContext {
  score: number;
  streak: number;
}

export interface ObjectCombatSpec {
  kind: ObjectKind;
  label: string;
  isHeavyImpact: boolean;
  blockDamage: number;
  missDamage: number;
  scoreMultiplier: number;
  travelTimeFactor: number;
  weight: number;
  curveArcHeight: number;
}

export interface ProjectileSnapshot {
  id: number;
  kind: ObjectKind;
  state: 'incoming' | 'pending_contact' | 'parried_away' | 'blocked_away' | 'missed_past';
  spawnTimeMs: number;
  arrivalTimeMs: number;
  travelTimeMs: number;
  spawnAngleRad: number;
  targetHeightM: number;
  startPos: Vec3Like;
  pos: Vec3Like;
  launchVel: Vec3Like;
  postStateTimeMs: number;
  holdAtStrikeZone: boolean;
  scheduledContactTimeMs: number | null;
  scheduledOutcome: 'parry' | 'block' | null;
  scheduledDeltaMs: number;
  scheduledConverted: boolean;
  warningPlayed: boolean;
  spinAxis: Vec3Like;
}

export interface DebugPressRecord {
  deltaMs: number | null;
  outcome: JudgementOutcome;
  objectKind: ObjectKind | null;
  timeMs: number;
}

export interface RunSummary {
  score: number;
  bestScore: number;
  bestStreak: number;
  allTimeBestStreak: number;
  parries: number;
  blocks: number;
  misses: number;
  whiffs: number;
  accuracy: number;
  rank: 'S' | 'A' | 'B' | 'C' | 'D';
  durationSec: number;
}
