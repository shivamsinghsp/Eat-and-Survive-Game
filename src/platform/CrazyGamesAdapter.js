/**
 * CrazyGames HTML5 SDK v3 adapter. The game never calls the SDK directly – only through this adapter,
 * so it runs identically with the SDK missing, blocked, or failing.
 *
 * SDK surface used (v3): window.CrazyGames.SDK
 *   init(): Promise                 environment: 'local' | 'crazygames' | 'disabled'
 *   game.loadingStart() / loadingStop() / gameplayStart() / gameplayStop() / happytime()
 *   game.settings.muteAudio, game.addSettingsChangeListener(fn)
 *   ad.requestAd('midgame' | 'rewarded', { adStarted, adFinished, adError(error) })
 *   data.getItem(key) / setItem(key, value) / removeItem(key)
 * See docs/CRAZYGAMES_DEPLOYMENT.md (method names must be re-verified against the official docs before release).
 */
export const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

/**
 * True when the page runs on CrazyGames (their game iframes are served from crazygames domains) or when
 * forced with ?sdk. Elsewhere (Vercel, itch, localhost) the SDK is skipped entirely so loading is instant.
 */
export function isCrazyGamesHost(loc = globalThis.location, doc = globalThis.document) {
  try {
    if (!loc) return false;
    const q = new URLSearchParams(loc.search);
    if (q.has('sdk')) return true;
    if (q.has('nosdk')) return false;
    const hosts = [loc.hostname, doc?.referrer ? new URL(doc.referrer).hostname : '', ...(loc.ancestorOrigins ? [...loc.ancestorOrigins].map((o) => new URL(o).hostname) : [])];
    return hosts.some((h) => /(^|\.)crazygames\.[a-z.]+$/i.test(h || ''));
  } catch {
    return false;
  }
}

export class CrazyGamesAdapter {
  constructor({ enabled = true, timeoutMs = 4000, onMuteChange = null } = {}) {
    this.enabled = enabled;
    this.timeoutMs = timeoutMs;
    this.sdk = null;
    this.environment = 'none';
    this.ready = false;
    this.error = null;
    this.inGameplay = false;
    this.loading = false;
    this.onMuteChange = onMuteChange;
  }

  get available() {
    return this.ready && !!this.sdk && this.environment !== 'disabled';
  }

  get dataAvailable() {
    return this.available && this.environment === 'crazygames' && !!this.sdk.data;
  }

  _loadScript() {
    return new Promise((resolve, reject) => {
      if (window.CrazyGames?.SDK) return resolve();
      const s = document.createElement('script');
      s.src = SDK_URL;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('SDK script failed to load'));
      document.head.appendChild(s);
    });
  }

  async init() {
    if (!this.enabled || typeof window === 'undefined') return false;
    try {
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('SDK init timeout')), this.timeoutMs));
      await Promise.race([
        (async () => {
          await this._loadScript();
          const sdk = window.CrazyGames?.SDK;
          if (!sdk) throw new Error('SDK global missing');
          await sdk.init();
          this.sdk = sdk;
        })(),
        timeout,
      ]);
      this.environment = this.sdk.environment || 'unknown';
      this.ready = true;
      try {
        this.sdk.game.addSettingsChangeListener?.((settings) => this.onMuteChange?.(!!settings?.muteAudio));
        if (this.sdk.game.settings?.muteAudio) this.onMuteChange?.(true);
      } catch {
        /* optional */
      }
      console.info(`[CrazyGames] SDK ready (environment: ${this.environment})`);
    } catch (err) {
      this.error = err;
      this.ready = false;
      this.sdk = null;
      console.info('[CrazyGames] SDK not available – running standalone.', err?.message || err);
    }
    return this.ready;
  }

  _call(fn) {
    if (!this.available) return;
    try {
      const r = fn(this.sdk);
      if (r && typeof r.catch === 'function') r.catch((e) => console.warn('[CrazyGames] call failed', e));
    } catch (e) {
      console.warn('[CrazyGames] call failed', e);
    }
  }

  loadingStart() {
    if (this.loading) return;
    this.loading = true;
    this._call((s) => s.game.loadingStart());
  }
  loadingStop() {
    if (!this.loading) return;
    this.loading = false;
    this._call((s) => s.game.loadingStop());
  }
  gameplayStart() {
    if (this.inGameplay) return;
    this.inGameplay = true;
    this._call((s) => s.game.gameplayStart());
  }
  gameplayStop() {
    if (!this.inGameplay) return;
    this.inGameplay = false;
    this._call((s) => s.game.gameplayStop());
  }
  happytime() {
    this._call((s) => s.game.happytime());
  }

  /**
   * Request an ad. Resolves { shown: boolean, error?: string } and NEVER rejects, so a failing
   * or blocked ad can never break the game.
   */
  requestAd(type, { onStart, onEnd } = {}) {
    return new Promise((resolve) => {
      if (!this.available || !this.sdk.ad) return resolve({ shown: false, error: 'unavailable' });
      let settled = false;
      const done = (res) => {
        if (settled) return;
        settled = true;
        onEnd?.();
        resolve(res);
      };
      try {
        this.sdk.ad.requestAd(type, {
          adStarted: () => onStart?.(),
          adFinished: () => done({ shown: true }),
          adError: (e) => done({ shown: false, error: String(e?.code || e?.message || e || 'error') }),
        });
      } catch (e) {
        done({ shown: false, error: String(e?.message || e) });
      }
      // safety net: never hang the game waiting for an ad callback
      setTimeout(() => done({ shown: false, error: 'timeout' }), 90000);
    });
  }

  dataGet(key) {
    if (!this.dataAvailable) return null;
    return this.sdk.data.getItem(key);
  }
  dataSet(key, value) {
    if (!this.dataAvailable) return;
    this.sdk.data.setItem(key, value);
  }
}
