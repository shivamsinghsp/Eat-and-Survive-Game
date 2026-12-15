/**
 * Procedural audio (WebAudio): all sound effects and the per-world generative music are synthesised
 * at runtime, so the game ships zero audio files. Handles browser autoplay restrictions (unlock on
 * first gesture), volume settings, platform mute (ads / CrazyGames settings) and tab visibility.
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.sfxVolume = 0.8;
    this.musicVolume = 0.6;
    this.muted = false; // user toggle
    this.platformMuted = false; // ads / platform setting
    this.suspendedByVisibility = false;
    this.music = null;
    this._lastPlay = new Map();
    this.unlocked = false;
    const unlock = () => this.unlock();
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, unlock, { once: false, passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend().catch(() => {});
      else if (this.unlocked) this.ctx.resume().catch(() => {});
    });
  }

  unlock() {
    if (this.unlocked && this.ctx?.state === 'running') return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.master);
        this.musicGain.connect(this.master);
        const comp = this.ctx.createDynamicsCompressor();
        this.master.disconnect();
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        this._noise = this._makeNoise();
        this._applyVolumes();
      }
      this.ctx.resume().catch(() => {});
      this.unlocked = true;
      if (this._pendingMusic) {
        const m = this._pendingMusic;
        this._pendingMusic = null;
        this.playMusic(m);
      }
    } catch (e) {
      console.warn('[Audio] unavailable', e);
    }
  }

  _makeNoise() {
    const len = this.ctx.sampleRate * 1;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _applyVolumes() {
    if (!this.ctx) return;
    const silent = this.muted || this.platformMuted;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(silent ? 0 : 1, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.7, t, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.32, t, 0.1);
  }

  setVolumes(music, sfx) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this._applyVolumes();
  }

  setMuted(m) {
    this.muted = m;
    this._applyVolumes();
  }

  setPlatformMuted(m) {
    this.platformMuted = m;
    this._applyVolumes();
  }

  // ───────────── synthesis helpers ─────────────
  _tone(type, freq, dur, vol = 0.3, { slide = 0, attack = 0.005, delay = 0, dest = null } = {}) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || this.sfxGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _noiseBurst(dur, vol = 0.3, { freq = 1200, q = 1, type = 'bandpass', delay = 0, slide = 1 } = {}) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this._noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slide !== 1) f.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  /** Play a named sound effect. Rate-limited per sound to avoid clipping when many events fire. */
  play(name, intensity = 1) {
    if (!this.ctx || !this.unlocked || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const last = this._lastPlay.get(name) || 0;
    if (now - last < 0.045) return;
    this._lastPlay.set(name, now);
    const r = 0.92 + Math.random() * 0.16;
    switch (name) {
      case 'chomp':
        this._noiseBurst(0.09, 0.4, { freq: 900 * r, q: 2 });
        this._tone('square', 220 * r, 0.08, 0.12, { slide: 0.5 });
        this._tone('sine', 520 * r, 0.12, 0.15, { slide: 1.6, delay: 0.05 });
        break;
      case 'bite':
        this._noiseBurst(0.07, 0.3, { freq: 600 * r, q: 3 });
        this._tone('triangle', 160 * r, 0.08, 0.2, { slide: 0.6 });
        break;
      case 'hit':
        this._tone('square', 140 * r, 0.12, 0.18, { slide: 0.5 });
        this._noiseBurst(0.1, 0.25, { freq: 400, q: 1 });
        break;
      case 'hurt':
        this._tone('sawtooth', 300, 0.25, 0.22, { slide: 0.4 });
        this._noiseBurst(0.18, 0.2, { freq: 300, q: 1, type: 'lowpass' });
        break;
      case 'xp':
        this._tone('sine', 880 * r, 0.08, 0.08);
        break;
      case 'levelup':
        [523, 659, 784, 1047].forEach((f, i) => this._tone('triangle', f, 0.22, 0.2, { delay: i * 0.08 }));
        this._tone('sine', 1568, 0.5, 0.1, { delay: 0.32 });
        break;
      case 'evolve':
        [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => this._tone('triangle', f, 0.35, 0.18, { delay: i * 0.07 }));
        this._noiseBurst(1.2, 0.2, { freq: 3000, q: 0.5, slide: 0.2, type: 'highpass' });
        this._tone('sine', 110, 1.2, 0.3, { slide: 2 });
        break;
      case 'fire':
        this._noiseBurst(0.6, 0.45, { freq: 1800, q: 0.7, slide: 0.2, type: 'lowpass' });
        this._tone('sawtooth', 90, 0.45, 0.2, { slide: 0.5 });
        break;
      case 'poison':
        this._noiseBurst(0.35, 0.3, { freq: 2500, q: 4, slide: 0.4 });
        for (let i = 0; i < 4; i++) this._tone('sine', 600 + i * 120, 0.1, 0.08, { delay: i * 0.04, slide: 0.6 });
        break;
      case 'shadow':
      case 'dash':
        this._noiseBurst(0.25, 0.3, { freq: 900, q: 0.8, slide: 3 });
        this._tone('sine', name === 'shadow' ? 200 : 400, 0.2, 0.12, { slide: 2.5 });
        break;
      case 'slash':
        this._noiseBurst(0.3, 0.4, { freq: 3500, q: 2, slide: 0.3 });
        this._tone('sawtooth', 300, 0.25, 0.12, { slide: 0.3 });
        break;
      case 'stomp':
        this._tone('sine', 70, 0.5, 0.5, { slide: 0.5 });
        this._noiseBurst(0.4, 0.4, { freq: 200, q: 0.5, type: 'lowpass' });
        break;
      case 'apex':
        this._tone('sawtooth', 55, 1.0, 0.35, { slide: 0.6 });
        this._noiseBurst(1.0, 0.5, { freq: 2400, q: 0.5, slide: 0.1, type: 'lowpass' });
        [392, 523, 784].forEach((f, i) => this._tone('triangle', f, 0.6, 0.12, { delay: 0.1 * i }));
        break;
      case 'roar':
        this._tone('sawtooth', 110, 1.1, 0.35, { slide: 0.55 });
        this._tone('square', 82, 1.1, 0.2, { slide: 0.6 });
        this._noiseBurst(1.0, 0.35, { freq: 500, q: 0.6, type: 'lowpass' });
        break;
      case 'boom':
        this._tone('sine', 60, 0.6, 0.5 * intensity, { slide: 0.4 });
        this._noiseBurst(0.5, 0.4 * intensity, { freq: 300, type: 'lowpass' });
        break;
      case 'warning':
        this._tone('square', 880, 0.12, 0.1);
        this._tone('square', 660, 0.12, 0.1, { delay: 0.14 });
        break;
      case 'pickup':
        this._tone('sine', 660, 0.1, 0.15);
        this._tone('sine', 990, 0.15, 0.15, { delay: 0.06 });
        break;
      case 'mission':
        [659, 784, 988, 1319].forEach((f, i) => this._tone('sine', f, 0.25, 0.14, { delay: i * 0.09 }));
        break;
      case 'achievement':
        [784, 988, 1175, 1568].forEach((f, i) => this._tone('triangle', f, 0.3, 0.14, { delay: i * 0.07 }));
        break;
      case 'click':
        this._tone('sine', 700, 0.05, 0.12, { slide: 1.4 });
        break;
      case 'hover':
        this._tone('sine', 1100, 0.03, 0.04);
        break;
      case 'death':
        [392, 330, 262, 196].forEach((f, i) => this._tone('triangle', f, 0.35, 0.2, { delay: i * 0.15 }));
        break;
      case 'victory':
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this._tone('triangle', f, 0.3, 0.18, { delay: i * 0.12 }));
        break;
      case 'portal':
        this._tone('sine', 220, 1.2, 0.2, { slide: 4 });
        this._noiseBurst(1.0, 0.2, { freq: 1500, q: 3, slide: 3 });
        break;
      default:
        break;
    }
  }

  // ───────────── generative music ─────────────
  playMusic(cfg) {
    if (!cfg) return;
    if (!this.ctx || !this.unlocked) {
      this._pendingMusic = cfg;
      return;
    }
    if (this.music && this.music.cfg === cfg) return;
    this.stopMusic();
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.gain.setTargetAtTime(1, ctx.currentTime, 1.5);
    bus.connect(this.musicGain);
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 60 / cfg.tempo * 0.75;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(bus);
    const state = { cfg, bus, delay, step: 0, next: ctx.currentTime + 0.1, timer: null, pads: [] };
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const beat = 60 / cfg.tempo / 2; // eighth notes
    const progression = [0, 3, 4, 2];
    const scheduler = () => {
      while (state.next < ctx.currentTime + 0.25) {
        const s = state.step;
        const bar = Math.floor(s / 16) % progression.length;
        const deg = progression[bar];
        const scale = cfg.scale;
        // pad chord at bar start
        if (s % 16 === 0) {
          for (const iv of [0, 2, 4]) {
            const note = cfg.root - 12 + scale[(deg + iv) % scale.length] + (deg + iv >= scale.length ? 12 : 0);
            this._musicNote(bus, cfg.pad, midi(note), beat * 16, 0.05, state.next, 0.6);
          }
        }
        // melody: sparse, pentatonic-feel pseudo-random walk
        const h = Math.sin(s * 12.9898 + bar * 78.233) * 43758.5453;
        const rnd = h - Math.floor(h);
        if (s % 2 === 0 && rnd > 0.35) {
          const idx = (deg + Math.floor(rnd * 7)) % scale.length;
          const oct = rnd > 0.85 ? 12 : 0;
          const note = cfg.root + scale[idx] + oct;
          this._musicNote(bus, cfg.wave, midi(note), beat * 1.6, 0.06, state.next, 0.01, delay);
        }
        // soft bass on beats
        if (s % 4 === 0) this._musicNote(bus, 'sine', midi(cfg.root - 24 + scale[deg % scale.length]), beat * 3, 0.12, state.next, 0.01);
        // percussion tick
        if (s % 4 === 2) this._tick(bus, state.next);
        state.step++;
        state.next += beat;
      }
      state.timer = setTimeout(scheduler, 90);
    };
    scheduler();
    this.music = state;
  }

  _musicNote(dest, type, freq, dur, vol, t, attack = 0.01, send = null) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest);
    if (send) g.connect(send);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  _tick(dest, t) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this._noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 6000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.03, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.06);
  }

  stopMusic() {
    const m = this.music;
    if (!m) return;
    clearTimeout(m.timer);
    const t = this.ctx.currentTime;
    m.bus.gain.setTargetAtTime(0, t, 0.4);
    setTimeout(() => {
      try {
        m.bus.disconnect();
        m.delay.disconnect();
      } catch {
        /* already disconnected */
      }
    }, 2000);
    this.music = null;
  }
}
