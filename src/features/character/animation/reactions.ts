export type ReactionKind = 'parry_follow' | 'block_stagger' | 'miss' | 'whiff' | 'awaken' | 'defeat';

export interface ReactionSpec {
  clipName: string;
  durationMs: number;
  priority: number;
}

export const REACTION_SPECS: Record<ReactionKind, ReactionSpec> = {
  defeat: { clipName: 'defeat', durationMs: 999_999, priority: 6 },
  awaken: { clipName: 'awaken', durationMs: 800, priority: 5 },
  miss: { clipName: 'hit_impact', durationMs: 400, priority: 4 },
  block_stagger: { clipName: 'hit_impact', durationMs: 320, priority: 3 },
  parry_follow: { clipName: 'parry_1', durationMs: 340, priority: 2 },
  whiff: { clipName: 'parry_1', durationMs: 380, priority: 2 },
};
