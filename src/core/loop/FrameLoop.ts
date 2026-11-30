/**
 * Thin requestAnimationFrame loop wrapper with clean start/stop lifecycle.
 */
export class FrameLoop {
  private rafId: number | null = null;
  private readonly onFrame: (nowMs: number) => void;

  constructor(onFrame: (nowMs: number) => void) {
    this.onFrame = onFrame;
  }

  public start(): void {
    if (this.rafId !== null) return;
    const tick = (nowMs: number) => {
      this.rafId = window.requestAnimationFrame(tick);
      this.onFrame(nowMs);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
