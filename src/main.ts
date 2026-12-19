import { initAnalytics } from '@features/analytics';
import { MenusController } from '@features/menus';
import { detectPlatformMode } from '@features/quality';
import type { MapId } from '@shared/types.ts';

function readCachedNumber(key: string): number {
  try {
    const raw = window.localStorage.getItem(key);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  initAnalytics();

  const menus = new MenusController();
  const platform = detectPlatformMode();
  let selectedMap: MapId = 'void';

  menus.updateTitleBest(
    readCachedNumber('void_parry_best_score_v1'),
    readCachedNumber('void_parry_best_streak_v1'),
  );

  let appInstance: import('@app/GameApp.ts').GameApp | null = null;
  let appPromise: Promise<import('@app/GameApp.ts').GameApp> | null = null;

  const ensureApp = (): Promise<import('@app/GameApp.ts').GameApp> => {
    if (appInstance) return Promise.resolve(appInstance);
    if (!appPromise) {
      appPromise = import('@app/GameApp.ts').then(async ({ GameApp }) => {
        const instance = new GameApp();
        await instance.bootstrap(menus);
        instance.setSelectedMap(selectedMap);
        appInstance = instance;
        return instance;
      });
    }
    return appPromise;
  };

  const launchWhenReady = async (practiceMode: boolean): Promise<void> => {
    if (!appInstance) {
      menus.setScreen('loading', false);
    }
    const app = await ensureApp();
    app.startRun(practiceMode);
  };

  const params = new URLSearchParams(window.location.search);
  const labParam = params.get('lab');
  const isLabMode = labParam === '1' || labParam === 'true';
  const labHideUi = params.get('hideUi') === '1';

  // Show Title immediately for instant LCP, then lazily load Three.js + GLBs past first paint.
  menus.init(platform, selectedMap, {
    onStartGame: () => {
      void launchWhenReady(false);
    },
    onStartPractice: () => {
      void launchWhenReady(true);
    },
    onResumeRequest: () => {},
    onRestart: () => {
      void launchWhenReady(false);
    },
    onReturnTitle: () => menus.setScreen('title'),
    onOpenSettings: () => {
      void ensureApp().then((app) => app.openSettings());
    },
    onOpenCommunity: () => {
      void ensureApp().then((app) => app.openCommunity());
    },
    onMapSelect: (id) => {
      selectedMap = id;
      if (appInstance) appInstance.setSelectedMap(id);
    },
    onFirstGesture: () => {
      void ensureApp();
    },
  });

  if (isLabMode) {
    menus.setScreen('loading', false);
    void ensureApp().then((app) => app.enterLab(labHideUi));
    return;
  }

  if (params.get('autoplay') === '1') {
    void launchWhenReady(false);
    return;
  }

  requestAnimationFrame(() => {
    window.setTimeout(() => {
      void ensureApp();
    }, 0);
  });
});
