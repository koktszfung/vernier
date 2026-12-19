/**
 * VERNIER — Synthesized Horological Web Audio Engine
 * Zero external assets. Produces tactile watchmaker clicks, escapement ticks,
 * brass collision clinks, crown chimes, and celesta completion chords.
 */

export class HorologyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /**
   * Short filtered metallic/woody impulse click (watch escapement detent).
   */
  playTurn({ kind = 'cell', isRatchet = false, isLinked = false, turnDir = 1 } = {}) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Crisp mechanical tick burst
    const bufLen = Math.floor(ctx.sampleRate * 0.028);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.pow(1 - i / bufLen, 3.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = kind === 'vertex' ? 1450 : isRatchet ? 2800 : 2100;
    filter.Q.value = 3.5;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2. Resonant brass body ping (slightly higher for CW, warmer for CCW)
    const baseFreq =
      kind === 'vertex'
        ? 392 // G4 crown resonance
        : isRatchet
        ? 587.33 // D5 crisp escapement
        : 493.88; // B4 standard brass arbor
    const pitch = turnDir === 1 ? baseFreq * 1.04 : baseFreq * 0.96;

    this._tone(ctx, pitch, now, 0.095, 'triangle', 0.075);

    // 3. Settle detent click at end of 90° swing (~145ms)
    this._tone(ctx, pitch * 1.5, now + 0.145, 0.045, 'sine', 0.045);

    if (isLinked) {
      // Twin harmonic overtone for synchronized linkage
      this._tone(ctx, pitch * 1.25, now + 0.015, 0.11, 'sine', 0.055);
    }
    if (isRatchet) {
      // Quick double escapement pawl tick
      this._tone(ctx, 1320, now + 0.045, 0.022, 'square', 0.018);
    }
  }

  /**
   * Metallic recoil clink when blocked by a stopper, piece, ratchet, or straddle jam.
   */
  playBlocked(reason = 'wall') {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (reason === 'ratchet' || reason === 'jammed') {
      // Tight metallic double-lock knock
      this._tone(ctx, 210, now, 0.06, 'triangle', 0.09);
      this._tone(ctx, 185, now + 0.055, 0.07, 'triangle', 0.07);
    } else {
      // Brass-on-ebony clink at impact point (~75ms into recoil)
      this._tone(ctx, 880, now + 0.05, 0.055, 'sine', 0.06);
      this._tone(ctx, 310, now + 0.05, 0.07, 'triangle', 0.075);
    }
  }

  /**
   * Soft brass click for undo / reset / UI controls.
   */
  playUndo() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._tone(ctx, 440, now, 0.05, 'triangle', 0.045);
    this._tone(ctx, 349.23, now + 0.04, 0.06, 'triangle', 0.035);
  }

  /**
   * Subtle crystalline lock chime when a piece aligns into its target recess.
   */
  playPieceAlign() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime + 0.14;
    this._tone(ctx, 783.99, now, 0.22, 'sine', 0.055);
    this._tone(ctx, 1174.66, now + 0.03, 0.2, 'sine', 0.03);
  }

  /**
   * Warm horological music-box celesta chord on level completion.
   */
  playSolve() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime + 0.16;
    // D major 9th horological chime: D5, F#5, A5, E6
    const notes = [587.33, 739.99, 880.0, 1174.66, 1318.51];
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      this._tone(ctx, freq, t, 0.72, 'sine', 0.075);
      this._tone(ctx, freq * 2, t, 0.32, 'sine', 0.022);
    });
  }

  _tone(ctx, freq, startTime, duration, type, volume) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}
