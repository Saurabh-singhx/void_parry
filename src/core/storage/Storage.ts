/**
 * Safe localStorage wrapper that degrades gracefully inside sandboxed iframes or Node tests.
 */
export class SafeStorage {
  public getNumber(key: string, fallback = 0): number {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const val = Number(localStorage.getItem(key) ?? String(fallback));
      return Number.isFinite(val) ? val : fallback;
    } catch {
      return fallback;
    }
  }

  public setNumber(key: string, value: number): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(key, String(value));
    } catch {
      // Storage unavailable
    }
  }

  public getJson<T>(key: string): Partial<T> | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as Partial<T>;
    } catch {
      return null;
    }
  }

  public setJson(key: string, value: unknown): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage unavailable
    }
  }
}
