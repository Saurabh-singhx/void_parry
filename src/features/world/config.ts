import type { MapId } from '@shared/types.ts';

export interface MapThemeConfig {
  id: MapId;
  name: string;
  clearColor: number;
  fogColor: number;
  fogDensity: number;
  platformRadiusM: number;
}

export const WORLD_CONFIG = {
  platformRadiusM: 4.0,
  maps: {
    void: { id: 'void', name: 'DEEP VOID', clearColor: 0x060a14, fogColor: 0x070c18, fogDensity: 0.014, platformRadiusM: 4.0 },
    rooftop: { id: 'rooftop', name: 'NEON ROOFTOP', clearColor: 0x0a0d1c, fogColor: 0x0d1226, fogDensity: 0.013, platformRadiusM: 4.0 },
    desert: { id: 'desert', name: 'RED CANYON', clearColor: 0x241118, fogColor: 0x381a1e, fogDensity: 0.011, platformRadiusM: 4.0 },
    overpass: { id: 'overpass', name: 'STORM OVERPASS', clearColor: 0x0d1522, fogColor: 0x132033, fogDensity: 0.014, platformRadiusM: 4.0 },
    arctic: { id: 'arctic', name: 'ARCTIC OUTPOST', clearColor: 0x06131f, fogColor: 0x0a1c2e, fogDensity: 0.012, platformRadiusM: 4.0 },
  } satisfies Record<MapId, MapThemeConfig>,
} as const;
