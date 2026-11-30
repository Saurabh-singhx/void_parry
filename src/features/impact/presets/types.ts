export type ImpactFrameStyle = 'parry' | 'heavy_parry' | 'core_parry' | 'awakened_hit' | 'miss';

export interface ParticleBurstSpec {
  colorHex: number;
  count: number;
  speed: number;
  scale: number;
}

export interface HitPreset {
  id: string;
  frameStyle: ImpactFrameStyle | null;
  frameDurationMs?: number;
  shake: number;
  cameraPushIn: boolean;
  cameraOrbitSnap: boolean;
  bursts: readonly ParticleBurstSpec[];
}
