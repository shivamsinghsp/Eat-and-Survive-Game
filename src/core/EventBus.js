// Minimal synchronous publish/subscribe bus. Decouples simulation from rendering, UI, audio and platform.
export class EventBus {
  constructor() {
    this.listeners = new Map();
    this.debug = false;
  }
  on(type, fn) {
    if (!type) throw new Error('EventBus.on: event type is required');
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(fn);
    return () => this.off(type, fn);
  }
  once(type, fn) {
    const off = this.on(type, (p) => {
      off();
      fn(p);
    });
    return off;
  }
  off(type, fn) {
    const set = this.listeners.get(type);
    if (set) set.delete(fn);
  }
  emit(type, payload) {
    if (this.debug) console.debug('[event]', type, payload);
    const set = this.listeners.get(type);
    if (!set || set.size === 0) return;
    for (const fn of [...set]) {
      try {
        fn(payload);
      } catch (err) {
        console.error(`[EventBus] listener for ${type} failed`, err);
      }
    }
  }
  clear() {
    this.listeners.clear();
  }
}
