export class ScreenShake {
  public enabled = true;
  private intensity = 0;

  public reset(): void {
    this.intensity = 0;
  }

  public add(amount: number): void {
    if (!this.enabled) return;
    this.intensity = Math.min(0.65, Math.max(this.intensity, amount));
  }

  public sample(dtSec: number): { x: number; y: number } {
    if (this.intensity <= 0.002) {
      this.intensity = 0;
      return { x: 0, y: 0 };
    }
    const x = (Math.random() * 2 - 1) * this.intensity;
    const y = (Math.random() * 2 - 1) * this.intensity;
    this.intensity *= Math.pow(0.015, dtSec);
    return { x, y };
  }
}
