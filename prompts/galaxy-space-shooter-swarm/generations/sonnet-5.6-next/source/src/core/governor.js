// Frame-time governor (WP-A): dynamic render scale for the REAL-TIME loop only.
//   p95 frame time > 16.7 ms (+0.8 tolerance) over the last ~2 s  ->  render scale -0.1 (min 0.8);  p95 < 13.5 ms for 6 s  ->  +0.1 (max 1.0).
//   engine.governor.enabled = false  turns it off.  It is ALSO inert whenever the frame loop is driven deterministically:
//     * it is only ticked from Engine.start()'s requestAnimationFrame loop (engine.step()/stepAsync() used by tests and capture never call it),
//     * engine.captureMode === true or window.__capture (WP-I showcase capture) disables it explicitly.
// Effective pixel ratio = base * scale, where base = the pixel ratio the page chose (engine.fitToWindow / resize). If the page later changes the
// pixel ratio itself, that becomes the new base and the scale resets to 1.
export class FrameGovernor {
  constructor(engine) {
    this.engine = engine;
    this.enabled = true;
    this.min = 0.8; this.max = 1.0; this.stepSize = 0.1;
    this.downMs = 16.7; this.tolMs = 0.8; this.upMs = 13.5; this.upSeconds = 6; this.cooldownSeconds = 3;
    this.scale = 1; this.base = 0; this.changes = 0; this.p95 = 0;
    this._buf = new Float32Array(120); this._n = 0; this._i = 0; this._tmp = new Float32Array(120);
    this._since = 0; this._good = 0; this._cool = 0; this._applied = 0;
  }
  get active() {
    if (!this.enabled || this.engine.captureMode) return false;
    if (typeof window !== 'undefined' && (window.__capture || (window.__game && window.__game.governor))) return false;   // capture mode / the integrated game has its own governor (boot/governor.js): never two
    return true;
  }

  /** Call once per real frame with the raw frame delta in ms (Engine.start does). */
  tick(ms) {
    if (!(ms > 0) || ms > 250) return;                       // tab was hidden / long stall: not a sample
    const e = this.engine;
    if (this._applied && Math.abs(e.pixelRatio - this._applied) > 1e-3) { this.scale = 1; this._applied = 0; this._n = 0; this._i = 0; this._good = 0; }  // page changed it
    if (!this._applied) this.base = e.pixelRatio;
    this._buf[this._i] = ms; this._i = (this._i + 1) % this._buf.length; if (this._n < this._buf.length) this._n++;
    this._since++; this._cool -= ms / 1000;
    if (this._since < 15 || this._n < this._buf.length || this._cool > 0) return;   // evaluate 4x/s once a full ~2 s window exists and the last change settled
    this._since = 0;
    const t = this._tmp; t.set(this._buf); t.sort();
    const p95 = (this.p95 = t[Math.floor(t.length * 0.95)]);
    if (p95 > this.downMs + this.tolMs && this.scale > this.min + 1e-6) { this._set(Math.max(this.min, this.scale - this.stepSize)); this._good = 0; }
    else if (p95 < this.upMs && this.scale < this.max - 1e-6) { this._good += 0.25; if (this._good >= this.upSeconds) { this._set(Math.min(this.max, this.scale + this.stepSize)); this._good = 0; } }
    else this._good = 0;
  }
  _set(s) {
    const e = this.engine;
    this.scale = +s.toFixed(3); this.changes++;
    this._applied = this.base * this.scale;
    e.resize(e.width, e.height, this._applied);
    this._n = 0; this._i = 0; this._cool = this.cooldownSeconds;       // fresh window at the new resolution
    e.emit('governor', { scale: this.scale, pixelRatio: this._applied });
  }
}
