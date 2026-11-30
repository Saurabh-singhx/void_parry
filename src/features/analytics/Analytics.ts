import type { MapId, PlatformMode } from '@shared/types.ts';

export type AnalyticsPrimitive = string | number | boolean;
export type AnalyticsProperties = Record<string, AnalyticsPrimitive | undefined>;

export interface AnalyticsClient {
  capture(event: string, properties?: Record<string, AnalyticsPrimitive>): void;
  register?(properties: Record<string, AnalyticsPrimitive>): void;
}

export interface AnalyticsInitOptions {
  key?: string;
  host?: string;
  client?: AnalyticsClient;
}

const GAME_ID = 'void_parry';
const DEFAULT_POSTHOG_HOST = 'https://us.i.posthog.com';

let activeClient: AnalyticsClient | null = null;
let initialized = false;
let pendingEvents: Array<{ event: string; properties?: Record<string, AnalyticsPrimitive> }> = [];

function sanitizeProperties(
  properties?: AnalyticsProperties,
): Record<string, AnalyticsPrimitive> | undefined {
  if (!properties) return undefined;
  const clean: Record<string, AnalyticsPrimitive> = {};
  let hasKeys = false;
  for (const [k, v] of Object.entries(properties)) {
    if (v !== undefined) {
      clean[k] = v;
      hasKeys = true;
    }
  }
  return hasKeys ? clean : undefined;
}

/**
 * Initializes PostHog once when VITE_POSTHOG_KEY is configured.
 * Disables autocapture and session recording to avoid overhead during 60 Hz 3D gameplay.
 */
export function initAnalytics(options: AnalyticsInitOptions = {}): boolean {
  if (initialized) return true;

  const key = (options.key ?? import.meta.env.VITE_POSTHOG_KEY ?? '').trim();
  if (!key) return false;

  if (options.client) {
    activeClient = options.client;
    activeClient.register?.({ game: GAME_ID });
    initialized = true;
    return true;
  }

  if (typeof window === 'undefined') return false;

  const host = (options.host ?? import.meta.env.VITE_POSTHOG_HOST ?? DEFAULT_POSTHOG_HOST).trim();
  initialized = true;
  // Defer analytics chunk download & initialization past first paint.
  setTimeout(() => {
    void import('posthog-js')
      .then(({ default: posthog }) => {
        if (!initialized || activeClient) return;
        posthog.init(key, {
          api_host: host || DEFAULT_POSTHOG_HOST,
          autocapture: false,
          disable_session_recording: true,
          capture_pageview: true,
          capture_pageleave: true,
          persistence: 'localStorage',
        });
        posthog.register({ game: GAME_ID });
        activeClient = posthog;
        for (const item of pendingEvents) {
          posthog.capture(item.event, item.properties);
        }
        pendingEvents = [];
      })
      .catch(() => {
        pendingEvents = [];
      });
  }, 0);
  return true;
}

export function resetAnalyticsForTests(): void {
  activeClient = null;
  initialized = false;
  pendingEvents = [];
}

export function trackEvent(event: string, properties?: AnalyticsProperties): void {
  if (!initialized) return;
  const clean = sanitizeProperties(properties);
  if (!activeClient) {
    if (pendingEvents.length < 32) {
      pendingEvents.push({ event, properties: clean });
    }
    return;
  }
  activeClient.capture(event, clean);
}

export function trackRunStarted(mapId: MapId, platform: PlatformMode, practiceMode: boolean): void {
  trackEvent(practiceMode ? 'practice_started' : 'run_started', {
    mapId,
    platform,
    practiceMode,
  });
}

export function trackRunCompleted(payload: {
  mapId: MapId;
  platform: PlatformMode;
  score: number;
  bestStreak: number;
  parries: number;
  accuracyPct: number;
  durationSec: number;
}): void {
  trackEvent('run_completed', payload);
}

export function trackMapSelected(mapId: MapId): void {
  trackEvent('map_selected', { mapId });
}

export function trackAwakenedTriggered(mapId: MapId, streak: number): void {
  trackEvent('awakened_triggered', { mapId, streak });
}
