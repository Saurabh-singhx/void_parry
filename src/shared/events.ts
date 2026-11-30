import type { MapId, ObjectKind, SwingType, UserSettings, Vec3Like } from './types.ts';

export interface GameEvents extends Record<string, unknown> {
  'combat:swing_start': {
    swingType: SwingType;
    windupMs: number;
    outcome: 'parry' | 'block' | 'whiff';
    targetPos: Vec3Like | null;
    snapAngleRad: number | null;
    deltaMs: number;
    projectileId: number | null;
  };
  'combat:contact': {
    outcome: 'parry' | 'block';
    rawOutcome: 'parry' | 'block';
    convertedByAwakened: boolean;
    objectKind: ObjectKind;
    isHeavyImpact: boolean;
    deltaMs: number;
    points: number;
    damage: number;
    hitStopMs: number;
    streak: number;
    isAwakened: boolean;
    pos: Vec3Like;
    projectileId: number;
    milestoneBanner: number | null;
  };
  'combat:miss': {
    objectKind: ObjectKind;
    damage: number;
    hitStopMs: number;
    pos: Vec3Like;
    projectileId: number;
    endedAwakened: boolean;
  };
  'combat:whiff': { deltaMs: number | null; pos: Vec3Like };
  'combat:awakened_start': Record<string, never>;
  'combat:awakened_end': { reason: 'expired' | 'miss' };
  'combat:core_spawn': { projectileId: number };
  'combat:practice_complete': Record<string, never>;
  'combat:game_over': Record<string, never>;
  'settings:changed': UserSettings;
  'map:selected': { mapId: MapId };
}
