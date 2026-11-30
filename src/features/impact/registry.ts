import type { ObjectKind } from '@shared/types.ts';
import type { HitPreset } from './presets/types.ts';
import { awakenedHitPreset } from './presets/awakenedHit.ts';
import { awakeningPreset } from './presets/awakening.ts';
import { blockPreset } from './presets/block.ts';
import { coreBlockPreset } from './presets/coreBlock.ts';
import { coreParryPreset } from './presets/coreParry.ts';
import { heavyBlockPreset } from './presets/heavyBlock.ts';
import { heavyParryPreset } from './presets/heavyParry.ts';
import { missPreset } from './presets/miss.ts';
import { parryPreset } from './presets/parry.ts';
import { whiffPreset } from './presets/whiff.ts';

export const HIT_PRESET_REGISTRY = {
  parry: parryPreset,
  block: blockPreset,
  miss: missPreset,
  whiff: whiffPreset,
  heavyParry: heavyParryPreset,
  heavyBlock: heavyBlockPreset,
  coreParry: coreParryPreset,
  coreBlock: coreBlockPreset,
  awakenedHit: awakenedHitPreset,
  awakening: awakeningPreset,
} as const satisfies Record<string, HitPreset>;

export function resolveContactPreset(params: {
  outcome: 'parry' | 'block';
  objectKind: ObjectKind;
  isHeavyImpact: boolean;
  isAwakened: boolean;
}): HitPreset {
  if (params.outcome === 'parry') {
    if (params.isAwakened) return HIT_PRESET_REGISTRY.awakenedHit;
    if (params.objectKind === 'core') return HIT_PRESET_REGISTRY.coreParry;
    if (params.isHeavyImpact) return HIT_PRESET_REGISTRY.heavyParry;
    return HIT_PRESET_REGISTRY.parry;
  }
  if (params.objectKind === 'core') return HIT_PRESET_REGISTRY.coreBlock;
  if (params.isHeavyImpact) return HIT_PRESET_REGISTRY.heavyBlock;
  return HIT_PRESET_REGISTRY.block;
}
