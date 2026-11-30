type Listener<T> = (payload: T) => void;

/**
 * Strongly typed pub/sub event bus for decoupled cross-feature communication.
 */
export class EventBus<EventMap extends Record<string, unknown>> {
  private readonly listeners = new Map<keyof EventMap, Set<Listener<unknown>>>();

  public on<K extends keyof EventMap>(event: K, listener: Listener<EventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const wrapped = listener as Listener<unknown>;
    set.add(wrapped);
    return () => set?.delete(wrapped);
  }

  public emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      fn(payload);
    }
  }

  public clear(): void {
    this.listeners.clear();
  }
}
