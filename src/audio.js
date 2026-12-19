// Procedural Web Audio frontier soundscape for Almond Valley.
// Zero external audio assets; auto-unlocks on first user gesture and respects mute preference.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensure() {
    if (this.muted || typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setMuted(m) { this.muted = !!m; }

  _tone(freq, dur, type = 'triangle', gain = 0.08, endFreq = null, delay = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playClick() {
    this._tone(520, 0.045, 'triangle', 0.04, 340);
  }

  playPlace() {
    // Timber/stone placement thud + brass confirmation tick
    this._tone(135, 0.14, 'triangle', 0.12, 62);
    this._tone(440, 0.09, 'sine', 0.05, 580, 0.04);
  }

  playRepair() {
    // Wrench clank + metallic ring
    this._tone(680, 0.08, 'square', 0.04, 420);
    this._tone(960, 0.14, 'triangle', 0.06, 720, 0.06);
  }

  playOverdrive(on) {
    if (on) {
      this._tone(110, 0.35, 'sawtooth', 0.06, 220);
      this._tone(165, 0.35, 'triangle', 0.06, 330, 0.04);
    } else {
      this._tone(210, 0.28, 'triangle', 0.06, 95);
    }
  }

  playTrainHorn() {
    // Dual-tone frontier steam locomotive horn
    this._tone(196, 0.55, 'sawtooth', 0.045, 192);
    this._tone(247, 0.55, 'sawtooth', 0.040, 243);
    this._tone(196, 0.42, 'sawtooth', 0.040, 190, 0.62);
    this._tone(247, 0.42, 'sawtooth', 0.035, 240, 0.62);
  }

  playAlert() {
    this._tone(440, 0.16, 'triangle', 0.07, 370);
    this._tone(370, 0.22, 'triangle', 0.07, 310, 0.15);
  }

  playDilemma() {
    // Dramatic low brass frontier chime
    this._tone(220, 0.32, 'triangle', 0.08, 218);
    this._tone(330, 0.36, 'triangle', 0.06, 326, 0.10);
    this._tone(262, 0.45, 'sine', 0.07, 258, 0.22);
  }

  playGathering(kind) {
    const notes = kind === 'assembly' ? [148,148,110] : kind === 'vigil' || kind === 'memorial'
      ? [293,440,392,220] : [392,494,587,494,659];
    notes.forEach((n,i) => this._tone(n,.58,'sine',.045,n*.995,.24*i));
  }

  playRankUp() {
    // Warm rising major triad
    this._tone(294, 0.22, 'triangle', 0.08, null, 0.00);
    this._tone(370, 0.22, 'triangle', 0.08, null, 0.12);
    this._tone(440, 0.28, 'triangle', 0.08, null, 0.24);
    this._tone(587, 0.45, 'triangle', 0.09, null, 0.36);
  }
}

export const sound = new SoundEngine();
