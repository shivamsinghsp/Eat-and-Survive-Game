/**
 * Advertising policy. Ads are only ever shown at natural breaks:
 *  - rewarded: player-initiated (Revive on the death screen), optional;
 *  - midgame: when restarting / returning to the menu after a run, max once per `minInterval`.
 * Never during gameplay, evolution or boss fights. Game audio is muted and the loop paused while an
 * ad plays; failures resolve gracefully.
 */
export class AdsManager {
  constructor(platform, hooks = {}) {
    this.platform = platform;
    this.hooks = hooks; // { pause(), resume(), mute(bool) }
    this.lastMidgame = Date.now(); // no ad right after the first load
    this.minInterval = 180000;
    this.busy = false;
  }

  get rewardedAvailable() {
    return !!this.platform?.available;
  }

  async _show(type) {
    if (this.busy) return { shown: false, error: 'busy' };
    this.busy = true;
    const res = await this.platform.requestAd(type, {
      onStart: () => {
        this.hooks.mute?.(true);
        this.hooks.pause?.();
      },
      onEnd: () => {
        this.hooks.mute?.(false);
      },
    });
    this.busy = false;
    return res;
  }

  async rewarded() {
    if (!this.rewardedAvailable) return { shown: false, error: 'unavailable' };
    return this._show('rewarded');
  }

  /** Call at a natural break. Resolves immediately when no ad is due. */
  async midgameBreak() {
    if (!this.platform?.available) return { shown: false };
    if (Date.now() - this.lastMidgame < this.minInterval) return { shown: false };
    this.lastMidgame = Date.now();
    return this._show('midgame');
  }
}
