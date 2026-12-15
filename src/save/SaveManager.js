import { SAVE_KEY } from '../utils/Constants.js';
import { LocalSave } from './LocalSave.js';
import { createDefaultSave, sanitizeSave, migrate } from './schema.js';

/**
 * Versioned, validated persistence. Holds the in-memory save (`data`), loads with migration +
 * corruption recovery, and writes on important events only (debounced) – never every frame.
 */
export class SaveManager {
  constructor({ local = new LocalSave(), cloud = null, key = SAVE_KEY } = {}) {
    this.local = local;
    this.cloud = cloud;
    this.key = key;
    this.data = createDefaultSave();
    this.lastLoadStatus = 'new';
    this._timer = null;
    this.writes = 0;
  }

  /** Load from cloud (if newer) or local storage. Returns status: new | loaded | migrated | corrupted. */
  load() {
    let raw = null;
    let text = this.local.read(this.key);
    const cloudText = this.cloud?.read(this.key);
    if (cloudText) {
      try {
        const c = JSON.parse(cloudText);
        const l = text ? JSON.parse(text) : null;
        if (!l || (c.updatedAt || 0) > (l.updatedAt || 0)) text = cloudText;
      } catch {
        /* fall back to local */
      }
    }
    if (!text) {
      this.data = createDefaultSave();
      this.lastLoadStatus = 'new';
      return this.lastLoadStatus;
    }
    try {
      raw = JSON.parse(text);
    } catch {
      this._backupCorrupt(text);
      this.data = createDefaultSave();
      this.lastLoadStatus = 'corrupted';
      this.saveNow();
      return this.lastLoadStatus;
    }
    const wasVersion = raw && typeof raw === 'object' ? raw.version : undefined;
    const migrated = migrate(raw);
    if (!migrated || typeof migrated !== 'object') {
      this._backupCorrupt(text);
      this.data = createDefaultSave();
      this.lastLoadStatus = 'corrupted';
      this.saveNow();
      return this.lastLoadStatus;
    }
    this.data = sanitizeSave(migrated);
    this.lastLoadStatus = wasVersion !== this.data.version ? 'migrated' : 'loaded';
    if (this.lastLoadStatus === 'migrated') this.saveNow();
    return this.lastLoadStatus;
  }

  _backupCorrupt(text) {
    try {
      this.local.write(`${this.key}-corrupt-backup`, String(text).slice(0, 20000));
    } catch {
      /* ignore */
    }
  }

  saveNow(forceCloud = false) {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    this.data.updatedAt = Date.now();
    const text = JSON.stringify(this.data);
    this.local.write(this.key, text);
    this.cloud?.write(this.key, text, forceCloud);
    this.writes++;
    return true;
  }

  /** Debounced save for frequent-but-important events (level ups, missions). */
  requestSave(delayMs = 800) {
    if (this._timer) return;
    this._timer = setTimeout(() => {
      this._timer = null;
      this.saveNow();
    }, delayMs);
  }

  flush() {
    if (this._timer) this.saveNow();
  }

  reset() {
    const settings = { ...this.data.settings };
    this.data = createDefaultSave();
    this.data.settings = settings; // keep audio/graphics preferences
    this.saveNow(true);
  }
}
