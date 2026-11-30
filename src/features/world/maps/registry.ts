import type { MapId } from '@shared/types.ts';
import { arcticMap } from './arctic.ts';
import { desertMap } from './desert.ts';
import { overpassMap } from './overpass.ts';
import { rooftopMap } from './rooftop.ts';
import type { MapBuilder } from './types.ts';
import { voidMap } from './void.ts';

export const MAP_REGISTRY: Record<MapId, MapBuilder> = {
  void: voidMap,
  rooftop: rooftopMap,
  desert: desertMap,
  overpass: overpassMap,
  arctic: arcticMap,
};
