/** Thin LocalStorage wrapper that never throws (private mode, quota, disabled storage → memory fallback). */
export class LocalSave {
  constructor(storage = globalThis.localStorage) {
    this.memory = new Map();
    this.storage = null;
    try {
      if (storage) {
        const k = '__me_probe__';
        storage.setItem(k, '1');
        storage.removeItem(k);
        this.storage = storage;
      }
    } catch {
      this.storage = null;
    }
  }
  get persistent() {
    return !!this.storage;
  }
  read(key) {
    try {
      if (this.storage) return this.storage.getItem(key);
    } catch (e) {
      console.warn('[LocalSave] read failed', e);
    }
    return this.memory.has(key) ? this.memory.get(key) : null;
  }
  write(key, value) {
    this.memory.set(key, value);
    try {
      if (this.storage) this.storage.setItem(key, value);
      return true;
    } catch (e) {
      console.warn('[LocalSave] write failed', e);
      return false;
    }
  }
  remove(key) {
    this.memory.delete(key);
    try {
      this.storage?.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}
