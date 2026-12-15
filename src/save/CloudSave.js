/**
 * Optional cloud-save adapter backed by the CrazyGames SDK data module (SDK.data.getItem/setItem).
 * Only active when the platform adapter reports the data module as available; otherwise every call
 * is a no-op and LocalStorage remains the source of truth.
 */
export class CloudSave {
  constructor(platform) {
    this.platform = platform;
    this.lastWrite = 0;
    this.minInterval = 30000; // avoid hammering the platform; LocalSave already holds the latest copy
    this.pending = null;
    this.timer = null;
  }
  get available() {
    return !!this.platform?.dataAvailable;
  }
  read(key) {
    if (!this.available) return null;
    try {
      return this.platform.dataGet(key);
    } catch (e) {
      console.warn('[CloudSave] read failed', e);
      return null;
    }
  }
  write(key, value, force = false) {
    if (!this.available) return false;
    const now = Date.now();
    const doWrite = () => {
      try {
        this.platform.dataSet(key, this.pending);
        this.lastWrite = Date.now();
      } catch (e) {
        console.warn('[CloudSave] write failed', e);
      }
      this.pending = null;
      this.timer = null;
    };
    this.pending = value;
    if (force || now - this.lastWrite >= this.minInterval) {
      if (this.timer) clearTimeout(this.timer);
      doWrite();
    } else if (!this.timer) {
      this.timer = setTimeout(doWrite, this.minInterval - (now - this.lastWrite));
    }
    return true;
  }
}
