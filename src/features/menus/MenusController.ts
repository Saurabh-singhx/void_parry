import type { MapId, PlatformMode, RunSummary, ScreenName } from '@shared/types.ts';
import {
  enterFullscreenAndLandscape,
  exitFullscreen,
  isFullscreenActive,
  isMobilePortrait,
  isMobileTouchDevice,
} from './OrientationGuard.ts';

export interface MenuCallbacks {
  onStartGame: () => void;
  onStartPractice: () => void;
  onResumeRequest: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenSettings: () => void;
  onOpenCommunity: () => void;
  onMapSelect: (mapId: MapId) => void;
  onFirstGesture: () => void;
  onPortraitChange?: (portrait: boolean) => void;
}

export class MenusController {
  private currentScreen: ScreenName = 'title';
  private wipeEl!: HTMLElement;
  private lastPortrait = false;
  private initialized = false;
  private isEmbedMode = false;
  private gameOpened = false;
  private cb!: MenuCallbacks;

  public init(platform: PlatformMode, initialMap: MapId, cb: MenuCallbacks): void {
    document.body.dataset.platform = platform;
    const params = new URLSearchParams(window.location.search);
    this.isEmbedMode = params.get('embed') === '1' || params.get('lab') === '1' || params.get('lab') === 'true';
    if (this.isEmbedMode) {
      document.body.dataset.embed = 'true';
      this.gameOpened = true;
    }
    this.syncBodyView();
    this.wipeEl = this.el('screen-wipe');
    this.cb = cb;

    if (!this.initialized) {
      this.initialized = true;
      const syncFs = () => {
        const btn = document.getElementById('btn-fullscreen');
        if (btn) {
          btn.textContent = isFullscreenActive() ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
        }
        this.syncPortraitPrompt();
      };

      const maybeMobileFs = () => {
        if (isMobileTouchDevice()) {
          void enterFullscreenAndLandscape().then(() => syncFs());
        }
      };

      this.el('btn-play').addEventListener('click', () => {
        this.cb.onFirstGesture();
        maybeMobileFs();
        this.cb.onStartGame();
      });
      this.el('btn-howto').addEventListener('click', () => {
        this.cb.onFirstGesture();
        this.setScreen('howto');
      });
      this.el('btn-settings-title').addEventListener('click', () => {
        this.cb.onFirstGesture();
        this.cb.onOpenSettings();
      });
      this.el('btn-community-title').addEventListener('click', () => {
        this.cb.onFirstGesture();
        this.cb.onOpenCommunity();
      });
      this.el('btn-fullscreen').addEventListener('click', () => {
        void this.toggleFullscreen().then(() => syncFs());
      });
      this.el('btn-start-practice').addEventListener('click', () => {
        this.cb.onFirstGesture();
        maybeMobileFs();
        this.cb.onStartPractice();
      });
      this.el('btn-howto-back').addEventListener('click', () => this.setScreen('title'));
      this.el('btn-resume').addEventListener('click', () => {
        maybeMobileFs();
        this.cb.onResumeRequest();
      });
      this.el('btn-restart-pause').addEventListener('click', () => {
        maybeMobileFs();
        this.cb.onRestart();
      });
      this.el('btn-settings-pause').addEventListener('click', () => this.cb.onOpenSettings());
      this.el('btn-quit-pause').addEventListener('click', () => this.cb.onReturnTitle());
      this.el('btn-play-again').addEventListener('click', () => {
        maybeMobileFs();
        this.cb.onRestart();
      });
      this.el('btn-community-results').addEventListener('click', () => this.cb.onOpenCommunity());
      this.el('btn-results-title').addEventListener('click', () => this.cb.onReturnTitle());

      const rotateBtn = document.getElementById('btn-enter-landscape');
      rotateBtn?.addEventListener('click', () => {
        void enterFullscreenAndLandscape().then(() => syncFs());
      });

      document.querySelectorAll<HTMLElement>('[data-open-game]').forEach((btn) => {
        btn.addEventListener('click', () => this.openGameMenu());
      });
      document.getElementById('btn-back-site')?.addEventListener('click', () => {
        this.closeGameMenu();
      });

      document.addEventListener('fullscreenchange', syncFs);
      document.addEventListener('webkitfullscreenchange', syncFs);
      window.addEventListener('resize', () => this.syncPortraitPrompt());
      window.addEventListener('orientationchange', () => this.syncPortraitPrompt());
      syncFs();
    }

    const pills = document.querySelectorAll<HTMLButtonElement>('.map-pill');
    const syncPills = (activeId: MapId) =>
      pills.forEach((b) => b.classList.toggle('active', b.dataset.map === activeId));
    pills.forEach((b) => {
      b.onclick = () => {
        const id = (b.dataset.map as MapId) || 'void';
        syncPills(id);
        this.cb.onMapSelect(id);
      };
    });
    syncPills(initialMap);
  }

  public syncPortraitPrompt(): void {
    const portrait = isMobilePortrait();
    const inActivePlay = this.currentScreen === 'playing' || this.currentScreen === 'paused';
    const promptEl = document.getElementById('rotate-prompt');
    promptEl?.classList.toggle('visible', portrait && inActivePlay);
    if (portrait !== this.lastPortrait) {
      this.lastPortrait = portrait;
      this.cb?.onPortraitChange?.(portrait);
    }
  }

  public setLoadingProgress(fraction: number, label: string): void {
    this.el('loading-bar-fill').style.width = `${Math.round(fraction * 100)}%`;
    this.el('loading-label').textContent = label.toUpperCase();
  }

  public showMissingAssetError(message: string): void {
    const loading = this.el('screen-loading');
    loading.classList.remove('hidden');
    loading.innerHTML = `<div class="comic-panel modal-card" style="max-width:580px;border-color:#ff2e4c"><h2 class="modal-title" style="color:#ff2e4c">MISSING 3D ASSET</h2><p style="font-size:1.1rem;line-height:1.45;color:#f5f9ff;margin-bottom:14px">${message}</p></div>`;
  }

  public getScreen(): ScreenName {
    return this.currentScreen;
  }

  public openGameMenu(): void {
    this.gameOpened = true;
    this.cb?.onFirstGesture();
    this.setScreen('title', false);
  }

  public closeGameMenu(): void {
    if (this.isEmbedMode) return;
    this.gameOpened = false;
    this.setScreen('title', false);
  }

  private syncBodyView(): void {
    const view = this.isEmbedMode || this.gameOpened || this.currentScreen !== 'title' ? 'game' : 'site';
    document.body.dataset.view = view;
    if (view === 'game') {
      window.scrollTo(0, 0);
    }
  }

  public setScreen(screen: ScreenName, withWipe = true): void {
    if (withWipe && this.currentScreen !== screen && this.currentScreen !== 'loading') {
      this.wipeEl.classList.remove('active');
      void this.wipeEl.offsetWidth;
      this.wipeEl.classList.add('active');
    }
    this.currentScreen = screen;
    this.syncBodyView();

    const map: Record<ScreenName, string> = {
      loading: 'screen-loading',
      title: 'screen-title',
      howto: 'screen-howto',
      playing: 'hud-layer',
      paused: 'screen-pause',
      results: 'screen-results',
    };
    for (const [key, id] of Object.entries(map)) {
      const visible = key === screen || (key === 'playing' && screen === 'paused');
      this.el(id).classList.toggle('hidden', !visible);
    }
    this.el('mobile-controls').classList.toggle('hidden', screen !== 'playing');
    this.syncPortraitPrompt();
  }

  public showCountdown(count: number | null): void {
    const overlay = this.el('countdown-overlay');
    const num = this.el('countdown-number');
    if (count === null) {
      overlay.classList.add('hidden');
      return;
    }
    overlay.classList.remove('hidden');
    num.textContent = String(count);
    num.classList.remove('pop');
    void num.offsetWidth;
    num.classList.add('pop');
  }

  public updateTitleBest(bestScore: number, bestStreak: number): void {
    this.el('title-best-score').textContent = bestScore.toLocaleString();
    this.el('title-best-streak').textContent = String(bestStreak);
  }

  public showResults(summary: RunSummary): void {
    this.el('res-rank').textContent = summary.rank;
    this.el('res-score').textContent = summary.score.toLocaleString();
    this.el('res-best-score').textContent = summary.bestScore.toLocaleString();
    this.el('res-streak').textContent = String(summary.bestStreak);
    this.el('res-accuracy').textContent = `${Math.round(summary.accuracy * 100)}%`;
    this.el('res-breakdown').textContent =
      `PARRY ${summary.parries}  ·  BLOCK ${summary.blocks}  ·  MISS ${summary.misses}  ·  WHIFF ${summary.whiffs}`;
    this.setScreen('results');
  }

  private async toggleFullscreen(): Promise<void> {
    if (isFullscreenActive()) {
      await exitFullscreen();
    } else {
      await enterFullscreenAndLandscape();
    }
  }

  private el(id: string): HTMLElement {
    const n = document.getElementById(id);
    if (!n) throw new Error(`Missing menu element #${id}`);
    return n;
  }
}
