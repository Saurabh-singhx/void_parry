import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  initAnalytics,
  resetAnalyticsForTests,
  trackEvent,
  trackRunCompleted,
  trackRunStarted,
} from './Analytics.ts';

describe('Void Parry Analytics', () => {
  beforeEach(() => {
    resetAnalyticsForTests();
  });

  it('registers game id void_parry and captures run events with injected client', () => {
    const capture = vi.fn();
    const register = vi.fn();
    const ok = initAnalytics({
      key: 'phc_test_key',
      client: { capture, register },
    });

    expect(ok).toBe(true);
    expect(register).toHaveBeenCalledWith({ game: 'void_parry' });

    trackRunStarted('rooftop', 'mobile', false);
    trackRunCompleted({
      mapId: 'rooftop',
      platform: 'mobile',
      score: 4200,
      bestStreak: 11,
      parries: 24,
      accuracyPct: 86,
      durationSec: 65,
    });
    trackEvent('custom_ping', { a: 1, skipped: undefined });

    expect(capture).toHaveBeenNthCalledWith(1, 'run_started', {
      mapId: 'rooftop',
      platform: 'mobile',
      practiceMode: false,
    });
    expect(capture).toHaveBeenNthCalledWith(2, 'run_completed', {
      mapId: 'rooftop',
      platform: 'mobile',
      score: 4200,
      bestStreak: 11,
      parries: 24,
      accuracyPct: 86,
      durationSec: 65,
    });
    expect(capture).toHaveBeenNthCalledWith(3, 'custom_ping', { a: 1 });
  });
});
