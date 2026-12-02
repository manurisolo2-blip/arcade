/**
 * Retro 8-bit Web Audio synthesizer (no external audio assets).
 * Starts muted by default; AudioContext is initialized only when enabled.
 */
export class ArcadeAudio {
  constructor() {
    this.enabled = false;
    this.ctx = null;
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(next) {
    this.enabled = Boolean(next);
    if (this.enabled) {
      this._ensureContext();
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, { type = 'square', gain = 0.11, delay = 0, slideTo = null } = {}) {
    if (!this.enabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playSwitch() {
    this._tone(523.25, 0.055, { type: 'square', gain: 0.09 });
    this._tone(659.25, 0.07, { type: 'square', gain: 0.09, delay: 0.05 });
  }

  /** Metallic 8-bit arcade coin insert clink */
  playCoin() {
    this._tone(987.77, 0.07, { type: 'square', gain: 0.13 });
    this._tone(1318.51, 0.24, { type: 'square', gain: 0.13, delay: 0.075 });
    this._tone(2637.02, 0.14, { type: 'triangle', gain: 0.06, delay: 0.08 });
  }

  playStart() {
    this._tone(440, 0.06, { type: 'square', gain: 0.1 });
    this._tone(659.25, 0.06, { type: 'square', gain: 0.1, delay: 0.06 });
    this._tone(880, 0.11, { type: 'square', gain: 0.11, delay: 0.12 });
  }

  playRotate() {
    this._tone(440, 0.05, { type: 'triangle', gain: 0.12, slideTo: 640 });
  }

  playDrop() {
    this._tone(190, 0.06, { type: 'triangle', gain: 0.1, slideTo: 105 });
  }

  playLineClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.09, { type: 'square', gain: 0.11, delay: idx * 0.055 });
    });
  }

  playLaser() {
    this._tone(940, 0.085, { type: 'square', gain: 0.09, slideTo: 240 });
  }

  playInvaderHit() {
    this._tone(320, 0.07, { type: 'sawtooth', gain: 0.11, slideTo: 95 });
    this._tone(160, 0.09, { type: 'square', gain: 0.09, delay: 0.05, slideTo: 70 });
  }

  playShieldHit() {
    this._tone(140, 0.06, { type: 'triangle', gain: 0.1, slideTo: 80 });
  }

  playWaveClear() {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.08, { type: 'square', gain: 0.1, delay: idx * 0.06 });
    });
  }

  playNewRecord() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this._tone(n, 0.1, { type: 'square', gain: 0.12, delay: idx * 0.07 });
    });
  }

  playSecretUnlock() {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((n, idx) => {
      this._tone(n, 0.09, { type: 'triangle', gain: 0.13, delay: idx * 0.055 });
    });
  }

  playCountdownTick() {
    this._tone(587.33, 0.06, { type: 'triangle', gain: 0.08 });
  }

  playGameOver() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this._tone(n, 0.15, { type: 'square', gain: 0.11, delay: idx * 0.13 });
    });
  }
}
