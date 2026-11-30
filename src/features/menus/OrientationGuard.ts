type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type WebkitElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
};

export function isMobileTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const fine = window.matchMedia?.('(pointer: fine)').matches ?? false;
  const hasTouch = navigator.maxTouchPoints > 0;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent);
  return (
    coarse ||
    mobileUa ||
    (!fine && hasTouch && Math.min(window.innerWidth, window.innerHeight) <= 1024)
  );
}

export function isMobilePortrait(): boolean {
  if (typeof window === 'undefined') return false;
  const portrait = window.innerHeight > window.innerWidth;
  if (!portrait) return false;
  return isMobileTouchDevice() || window.innerWidth <= 650;
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as WebkitDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/** Enters fullscreen and attempts landscape orientation lock inside a user gesture. */
export async function enterFullscreenAndLandscape(): Promise<{
  fullscreen: boolean;
  locked: boolean;
}> {
  let fullscreen = isFullscreenActive();
  if (!fullscreen && typeof document !== 'undefined') {
    const el = document.documentElement as WebkitElement;
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        fullscreen = true;
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        fullscreen = true;
      }
    } catch {
      fullscreen = isFullscreenActive();
    }
  }

  let locked = false;
  if (typeof screen !== 'undefined' && screen.orientation) {
    const orientation = screen.orientation as LockableOrientation;
    try {
      if (orientation.lock) {
        await orientation.lock('landscape');
        locked = true;
      }
    } catch {
      locked = false;
    }
  }

  return { fullscreen, locked };
}

/** Exits fullscreen cleanly if currently active. */
export async function exitFullscreen(): Promise<void> {
  if (typeof document === 'undefined' || !isFullscreenActive()) return;
  const doc = document as WebkitDocument;
  try {
    if (doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // Ignore browser rejection.
  }
}
