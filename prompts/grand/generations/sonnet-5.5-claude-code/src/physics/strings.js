// The string model. Every string is a stiff string with partials f_n = n f0 sqrt(1 + B n^2).
// A blow is simulated against the felt (hammer.js); after contact each mode is analytic, so any
// tau can be evaluated directly.
//
// Unisons (Weinreich 1977): the two or three strings of a note share the bridge, which both
// absorbs and couples them. Per partial, the complex envelopes obey
//     dz_j/dt = (i*dw_j - alpha) z_j - gamma * sum_k z_k
// solved by eigen-decomposition: the in-phase motion dies fast (prompt sound), the residue
// lingers and beats (aftersound).
// Dampers add decay while they rest on the string; sympathetic resonance of every undamped
// string is integrated from the motion the bridge actually receives.
import { NOTES, partialFrequency } from '../piano-data/scale.js';
import { simulateContact, decayRate, modeCount, CONTACT_DT } from './hammer.js';
import { DamperClock } from './performance.js';
import { rng } from '../core/rng.js';
import { pchip, clamp } from '../core/interp.js';

export const VIS_MODES = 64;
const TWO_PI = 2 * Math.PI;
const M2MM = 1000;
const DEAD = 2e-4; // mm: strikes below this are dropped from evaluation

// bridge coupling (1/s per string): sets how much faster the prompt sound dies
// (prompt decay = alpha + 3 gamma; tuned to Weinreich's grand Eb4, about 8 dB/s prompt and under
// 2-3 dB/s aftersound)
const coupling = pchip([[9, 0.08], [21, 0.1], [40, 0.15], [52, 0.2], [64, 0.34], [76, 0.9], [88, 2.0]]);
// felt damper: extra amplitude decay (1/s) when resting
const damperRate = pchip([[1, 13], [28, 18], [52, 28], [71, 40]]);

// sympathetic resonance
const SYM_H = 0.01; // s
const SYM_GAIN = 0.045; // 1/s: sympathetic partials peak around a fifth of a struck string
const SYM_SRC_MODES = 10;
const SYM_DST_MODES = 16;

export class PianoModel {
  constructor(layout, performance, { live = false } = {}) {
    this.layout = layout;
    this.perf = performance;
    this.live = live;
    this.stringCount = layout.strings.length;
    this.notes = [];
    for (let n = 1; n <= 88; n++) this.notes[n] = this._noteData(n);
    this._strikeCache = new Map();
    this._version = -1;
    this._clocks = [];
    this._sym = null;
    this._sync();
  }

  _noteData(n) {
    const sc = NOTES[n - 1];
    const ids = this.layout.notes[n - 1].stringIds;
    const k = ids.length;
    const r = rng('unison' + n);
    const base = k === 3 ? [-0.42, 0.04, 0.5] : k === 2 ? [-0.34, 0.38] : [0];
    const detune = base.map((c) => c + (k > 1 ? r.range(-0.08, 0.08) : 0)); // cents
    const M = modeCount(n);
    const f = new Float64Array(M);
    const alpha = new Float64Array(M);
    const beta = new Float64Array(M);
    const d = this.layout.notes[n - 1].damper;
    for (let i = 0; i < M; i++) {
      f[i] = partialFrequency(i + 1, sc.f0, sc.B);
      alpha[i] = decayRate(n, f[i]);
      beta[i] = d ? damperRate(n) * (0.35 + 1.3 * Math.sin((i + 1) * Math.PI * d.s) ** 2) : 0;
    }
    return {
      n,
      sc,
      ids,
      k,
      M,
      f,
      alpha,
      beta,
      detune,
      ratio: detune.map((c) => 2 ** (c / 1200)),
    };
  }

  // ---- events --------------------------------------------------------------------------
  addStrike(note, vel, tau, opts) {
    this._touch(tau);
    if (this.live) {
      this.perf.prune(tau);
      vel = Math.max(0.5, Math.round(vel * 4) / 4); // 0.25 m/s steps, so contacts are reused
    }
    return this.perf.addStrike(note, vel, tau, opts);
  }
  release(note, tau) {
    this._touch(tau);
    this.perf.release(note, tau);
  }
  setPedal(name, value, tau) {
    this._touch(tau);
    this.perf.setPedal(name, value, tau);
  }
  _touch(tau) {
    if (this._sym) this._sym.dirtyFrom = Math.min(this._sym.dirtyFrom, tau);
  }
  _sync() {
    if (this._version === this.perf.version) return;
    this._version = this.perf.version;
    for (let n = 1; n <= 88; n++) this._clocks[n] = new DamperClock(this.perf.liftedIntervals(n));
  }
  damperClock(note) {
    this._sync();
    return this._clocks[note];
  }

  // ---- strikes -------------------------------------------------------------------------
  _strikeData(e) {
    const key = e.note + '|' + e.vel.toFixed(3) + '|' + (e.soft ? 1 : 0) + '|' + (e.strings ? e.strings.join('') : '');
    let s = this._strikeCache.get(key);
    if (s) return s;
    const nd = this.notes[e.note];
    const k = nd.k;
    // the una corda shift makes the hammer miss the bass-side string of a unison
    const struck = e.strings ?? Array.from({ length: k }, (_, j) => (e.soft && k > 1 && j === 0 ? 0 : 1));
    const sim = simulateContact(e.note, e.vel, e.soft);
    const M = sim.M;
    const lam = new Float64Array(M * k * 2); // eigenvalues (re, im) per mode
    const w = new Float64Array(M * k * k * 2); // [mode][eigen][string] complex weight, mm
    const t1 = sim.tEnd;
    for (let i = 0; i < M; i++) {
      const wBar = TWO_PI * nd.f[i];
      const a = nd.alpha[i];
      const q = sim.qEnd[i] * M2MM;
      const v = sim.vEnd[i] * M2MM;
      const z0re = q;
      const z0im = -(v + a * q) / wBar;
      const g = k > 1 ? coupling(e.note) / (1 + nd.f[i] / 6000) : 0;
      const dw = nd.ratio.map((r) => wBar * (r - 1));
      const eig = eigenUnison(dw, g, 0.25 * g);
      for (let a2 = 0; a2 < k; a2++) {
        lam[(i * k + a2) * 2] = eig.lre[a2] - a;
        lam[(i * k + a2) * 2 + 1] = eig.lim[a2];
      }
      // solve V c = z0 for the weights
      const rhsRe = struck.map((s2) => s2 * z0re);
      const rhsIm = struck.map((s2) => s2 * z0im);
      const c = solveComplex(eig.vre, eig.vim, rhsRe, rhsIm);
      for (let a2 = 0; a2 < k; a2++) {
        for (let j = 0; j < k; j++) {
          const o = (i * k * k + a2 * k + j) * 2;
          w[o] = c.re[a2] * eig.vre[j][a2] - c.im[a2] * eig.vim[j][a2];
          w[o + 1] = c.re[a2] * eig.vim[j][a2] + c.im[a2] * eig.vre[j][a2];
        }
      }
    }
    // peak bound and slowest decay, for culling
    let peak = 0;
    for (let i = 0; i < M; i++) {
      let m = 0;
      for (let a2 = 0; a2 < k; a2++) {
        const o = (i * k * k + a2 * k) * 2;
        let mm = 0;
        for (let j = 0; j < k; j++) mm = Math.max(mm, Math.hypot(w[o + 2 * j], w[o + 2 * j + 1]));
        m += mm;
      }
      peak += m;
    }
    let slow = Infinity;
    for (let i = 0; i < M * k; i++) slow = Math.min(slow, -lam[2 * i]);
    s = { sim, struck, k, M, lam, w, t1, peak, slow: Math.max(slow, 0.05) };
    this._strikeCache.set(key, s);
    return s;
  }

  /**
   * Add the modal amplitudes (mm) of one note at tau into out, laid out [stringId*modes + n-1].
   * Struck motion only (sympathetic resonance is added by _addSympathy).
   */
  _addNote(note, tau, out, modes, offsets) {
    const strikes = this.perf.byNote[note];
    if (!strikes.length) return;
    const nd = this.notes[note];
    const clock = this._clocks[note];
    const k = nd.k;
    for (const e of strikes) {
      const dt = tau - e.tau;
      if (dt <= 0) break;
      const s = this._strikeData(e);
      const damped = clock.damped(tau) - clock.damped(e.tau);
      if (s.peak * Math.exp(-s.slow * dt) < DEAD) continue;
      const M = Math.min(s.M, modes);
      if (dt < s.t1) {
        const pos = dt / CONTACT_DT;
        let i0 = Math.floor(pos);
        if (i0 > s.sim.samples - 2) i0 = s.sim.samples - 2;
        const u = pos - i0;
        const tab = s.sim.table;
        for (let i = 0; i < M; i++) {
          const v = (tab[i0 * s.M + i] * (1 - u) + tab[(i0 + 1) * s.M + i] * u) * M2MM;
          for (let j = 0; j < k; j++) if (s.struck[j]) out[offsets[j] + i] += v;
        }
        continue;
      }
      const t = dt - s.t1;
      const lam = s.lam;
      const w = s.w;
      for (let i = 0; i < M; i++) {
        const damp = damped > 0 ? Math.exp(-nd.beta[i] * damped) : 1;
        if (damp < 1e-6) continue;
        const ph = (TWO_PI * nd.f[i] * t) % TWO_PI;
        const c = Math.cos(ph) * damp;
        const sn = Math.sin(ph) * damp;
        for (let a = 0; a < k; a++) {
          const lre = lam[(i * k + a) * 2];
          const lim = lam[(i * k + a) * 2 + 1];
          const env = Math.exp(lre * t);
          const th = lim * t;
          const ct = Math.cos(th);
          const st = Math.sin(th);
          // rotating factor e^{lambda t} e^{i wBar t}
          const re = env * (c * ct - sn * st);
          const im = env * (sn * ct + c * st);
          const o = (i * k * k + a * k) * 2;
          for (let j = 0; j < k; j++) out[offsets[j] + i] += w[o + 2 * j] * re - w[o + 2 * j + 1] * im;
        }
      }
    }
  }

  // ---- sympathetic resonance -----------------------------------------------------------
  _symInit(tau0, capacity) {
    this._sym = {
      tau0,
      cap: capacity,
      k: 0, // last integrated grid index
      dirtyFrom: Infinity,
      sources: new Map(), // note -> { listeners: per mode [{target, g}] }
      targets: [], // { note, mode, w, alpha, beta, re: Float32Array(cap), im, born }
      index: new Map(),
    };
  }

  _symSource(note) {
    const sym = this._sym;
    let src = sym.sources.get(note);
    if (src) return src;
    const nd = this.notes[note];
    src = { note, modes: [] };
    for (let n = 0; n < Math.min(SYM_SRC_MODES, nd.M); n++) {
      const f = nd.f[n];
      const listeners = [];
      for (let m = 1; m <= 88; m++) {
        if (m === note) continue;
        const od = this.notes[m];
        for (let l = 0; l < Math.min(SYM_DST_MODES, od.M); l++) {
          if (Math.abs(od.f[l] - f) > Math.max(1.4, 0.0022 * f)) continue;
          const key = m * 256 + l;
          let ti = sym.index.get(key);
          if (ti === undefined) {
            ti = sym.targets.length;
            sym.index.set(key, ti);
            sym.targets.push({
              note: m,
              mode: l,
              w: TWO_PI * od.f[l],
              alpha: od.alpha[l] + (od.k > 1 ? coupling(m) * 0.5 : 0),
              beta: od.beta[l],
              re: new Float32Array(sym.cap),
              im: new Float32Array(sym.cap),
              peak: 0,
            });
          }
          listeners.push({ ti, g: SYM_GAIN / Math.sqrt((l + 1) * (n + 1)) });
        }
      }
      src.modes.push(listeners);
    }
    sym.sources.set(note, src);
    return src;
  }

  /** Integrate the sympathetic envelopes up to tau. */
  _symAdvance(tau) {
    const sym = this._sym;
    if (sym.dirtyFrom < Infinity) {
      sym.k = Math.min(sym.k, Math.max(0, Math.floor((sym.dirtyFrom - sym.tau0) / SYM_H) - 1));
      sym.dirtyFrom = Infinity;
    }
    let kEnd = Math.floor((tau - sym.tau0) / SYM_H) + 2;
    if (!this.live) kEnd = Math.min(kEnd, sym.cap - 2); // film history is never overwritten
    if (kEnd <= sym.k) return;
    // live use: skip a long idle gap instead of integrating through it
    if (this.live && kEnd - sym.k > sym.cap - 2) {
      sym.k = kEnd - sym.cap + 2;
      for (const t of sym.targets) {
        t.re.fill(0);
        t.im.fill(0);
      }
    }
    const active = [];
    for (let note = 1; note <= 88; note++) {
      if (this.perf.byNote[note].length) active.push(this._symSource(note));
    }
    const T = sym.targets;
    const cap = sym.cap;
    const driveRe = new Float64Array(T.length);
    const driveIm = new Float64Array(T.length);
    const srcRe = new Float64Array(SYM_SRC_MODES);
    const srcIm = new Float64Array(SYM_SRC_MODES);
    for (let k = sym.k + 1; k <= kEnd; k++) {
      const tm = sym.tau0 + (k - 0.5) * SYM_H;
      driveRe.fill(0);
      driveIm.fill(0);
      for (const src of active) {
        if (!this._bridgeEnvelope(src.note, tm, srcRe, srcIm, src.modes.length)) continue;
        for (let n = 0; n < src.modes.length; n++) {
          const re = srcRe[n];
          const im = srcIm[n];
          if (re === 0 && im === 0) continue;
          for (const L of src.modes[n]) {
            driveRe[L.ti] += L.g * re;
            driveIm[L.ti] += L.g * im;
          }
        }
      }
      const prev = (k - 1) % cap;
      const cur = k % cap;
      for (let i = 0; i < T.length; i++) {
        const t = T[i];
        const e = this._clocks[t.note].engaged(tm);
        const dec = Math.exp(-(t.alpha + t.beta * e) * SYM_H);
        let re = t.re[prev] * dec;
        let im = t.im[prev] * dec;
        const dr = driveRe[i];
        const di = driveIm[i];
        if (dr !== 0 || di !== 0) {
          // rotate the drive into the target's frame
          const ph = (t.w * tm) % TWO_PI;
          const c = Math.cos(ph);
          const s = Math.sin(ph);
          const free = e < 0.5 ? 1 : 0.04; // a resting damper hardly lets a string start
          re += SYM_H * free * (dr * c + di * s);
          im += SYM_H * free * (di * c - dr * s);
        }
        t.re[cur] = re;
        t.im[cur] = im;
        const a = Math.abs(re) + Math.abs(im);
        if (a > t.peak) t.peak = a;
      }
    }
    sym.k = kEnd;
  }

  /** Sum over the strings of a note of its complex motion (what the bridge feels), per mode. */
  _bridgeEnvelope(note, tau, outRe, outIm, count) {
    const strikes = this.perf.byNote[note];
    let any = false;
    outRe.fill(0);
    outIm.fill(0);
    const nd = this.notes[note];
    const clock = this._clocks[note];
    const k = nd.k;
    for (const e of strikes) {
      const dt = tau - e.tau;
      if (dt <= 0) break;
      const s = this._strikeData(e);
      const t = dt - s.t1;
      if (t < 0 || s.peak * Math.exp(-s.slow * t) < 2e-3) continue;
      const damped = clock.damped(tau) - clock.damped(e.tau);
      for (let i = 0; i < Math.min(count, s.M); i++) {
        const damp = damped > 0 ? Math.exp(-nd.beta[i] * damped) : 1;
        if (damp < 1e-4) continue;
        const ph = (TWO_PI * nd.f[i] * t) % TWO_PI;
        let re = 0;
        let im = 0;
        for (let a = 0; a < k; a++) {
          const env = Math.exp(s.lam[(i * k + a) * 2] * t) * damp;
          const th = ph + s.lam[(i * k + a) * 2 + 1] * t;
          let wr = 0;
          let wi = 0;
          const o = (i * k * k + a * k) * 2;
          for (let j = 0; j < k; j++) {
            wr += s.w[o + 2 * j];
            wi += s.w[o + 2 * j + 1];
          }
          const c = Math.cos(th) * env;
          const sn = Math.sin(th) * env;
          re += wr * c - wi * sn;
          im += wr * sn + wi * c;
        }
        outRe[i] += re;
        outIm[i] += im;
        any = true;
      }
    }
    return any;
  }

  _ensureSym(tau) {
    if (!this._sym) {
      if (this.live) this._symInit(tau - 0.05, Math.round(4 / SYM_H));
      else {
        const first = this.perf.strikes.length ? this.perf.strikes[0].tau : 0;
        let last = first;
        for (const s of this.perf.strikes) last = Math.max(last, s.tau);
        const tau0 = first - 0.05;
        this._symInit(tau0, Math.ceil((last + 4 - tau0) / SYM_H) + 4);
      }
    }
    this._symAdvance(tau);
  }

  /** Complex sympathetic envelope of target i at tau (mm). */
  _symAt(target, tau, out) {
    const sym = this._sym;
    const pos = (tau - sym.tau0) / SYM_H;
    let k = Math.floor(pos);
    const u = pos - k;
    if (k < 0 || k + 1 > sym.k || k <= sym.k - sym.cap) {
      out[0] = 0;
      out[1] = 0;
      return;
    }
    const a = k % sym.cap;
    const b = (k + 1) % sym.cap;
    out[0] = target.re[a] * (1 - u) + target.re[b] * u;
    out[1] = target.im[a] * (1 - u) + target.im[b] * u;
  }

  _addSympathy(tau, out, modes) {
    this._ensureSym(tau);
    const z = [0, 0];
    for (const t of this._sym.targets) {
      if (t.mode >= modes || t.peak < DEAD) continue;
      this._symAt(t, tau, z);
      if (Math.abs(z[0]) + Math.abs(z[1]) < DEAD) continue;
      const nd = this.notes[t.note];
      for (let j = 0; j < nd.k; j++) {
        const ph = (t.w * nd.ratio[j] * tau) % TWO_PI;
        out[nd.ids[j] * modes + t.mode] += z[0] * Math.cos(ph) - z[1] * Math.sin(ph);
      }
    }
  }

  // ---- public evaluation ----------------------------------------------------------------
  /**
   * Modal amplitudes of every string at tau, in mm. out[stringId*modes + (n-1)].
   * Transverse displacement u(s) = sum_n q_n sin(n pi s), s = 0 at agraffe/capo, 1 at bridge.
   */
  modalState(tau, out = null, modes = VIS_MODES) {
    this._sync();
    if (!out) out = new Float32Array(this.stringCount * modes);
    else out.fill(0);
    const offsets = [0, 0, 0];
    for (let note = 1; note <= 88; note++) {
      if (!this.perf.byNote[note].length) continue;
      const ids = this.notes[note].ids;
      for (let j = 0; j < ids.length; j++) offsets[j] = ids[j] * modes;
      this._addNote(note, tau, out, modes, offsets);
    }
    this._addSympathy(tau, out, modes);
    return out;
  }

  /** Modal amplitudes (mm) of the strings of one note: array [k][modes]. */
  noteState(note, tau, modes = VIS_MODES) {
    this._sync();
    const nd = this.notes[note];
    const buf = new Float64Array(nd.k * modes);
    const offsets = nd.ids.map((_, j) => j * modes);
    this._addNote(note, tau, buf, modes, offsets);
    this._ensureSym(tau);
    const z = [0, 0];
    for (const t of this._sym.targets) {
      if (t.note !== note || t.mode >= modes) continue;
      this._symAt(t, tau, z);
      for (let j = 0; j < nd.k; j++) {
        const ph = (t.w * nd.ratio[j] * tau) % TWO_PI;
        buf[j * modes + t.mode] += z[0] * Math.cos(ph) - z[1] * Math.sin(ph);
      }
    }
    return nd.ids.map((_, j) => buf.subarray(j * modes, (j + 1) * modes));
  }

  /** Displacement (mm, up positive) of one string at s in [0,1]. */
  displacement(stringId, s, tau, modes = VIS_MODES) {
    const st = this.layout.strings[stringId];
    const q = this.noteState(st.note, tau, modes)[st.k];
    let u = 0;
    for (let n = 0; n < modes; n++) if (q[n] !== 0) u += q[n] * Math.sin((n + 1) * Math.PI * s);
    return u;
  }

  modes(note) {
    const nd = this.notes[note];
    return {
      n: Array.from({ length: nd.M }, (_, i) => i + 1),
      f: nd.f,
      alpha: nd.alpha,
      damperAlpha: nd.beta,
      detuneCents: nd.detune,
      coupling: nd.k > 1 ? coupling(note) : 0,
    };
  }

  // ---- bridge force for the audio -------------------------------------------------------
  /**
   * Force (N) pushed into the bridge by all strings, in piano real time, split into spatial
   * groups by bridge x position (for stereo radiation).
   */
  bridgeSignal({ tau0 = -0.2, tau1, sampleRate = 48000, groups = 8, maxFreq = 12000 } = {}) {
    this._sync();
    const len = Math.ceil((tau1 - tau0) * sampleRate) + 4;
    const out = Array.from({ length: groups }, () => new Float32Array(len));
    const xs = this.layout.notes.map((n) => n.bridge[0]);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const groupOf = (note) => clamp(Math.floor(((xs[note - 1] - xMin) / (xMax - xMin)) * groups), 0, groups - 1);
    const dtS = 1 / sampleRate;
    const BLOCK = 64;

    // One damped sinusoid re/im rotating by a fixed complex step, with a slowly varying damper gain.
    const oscillate = (buf, i0, i1, aRe, aIm, sigma, omega, gainAt) => {
      const r = Math.exp(sigma * dtS);
      const cr = r * Math.cos(omega * dtS);
      const ci = r * Math.sin(omega * dtS);
      let re = aRe;
      let im = aIm;
      let g0 = gainAt ? gainAt(i0) : 1;
      for (let b = i0; b < i1; b += BLOCK) {
        const end = Math.min(i1, b + BLOCK);
        const g1 = gainAt ? gainAt(end) : 1;
        const step = (g1 - g0) / (end - b);
        let g = g0;
        for (let i = b; i < end; i++) {
          buf[i] += g * re;
          const t = re * cr - im * ci;
          im = re * ci + im * cr;
          re = t;
          g += step;
        }
        g0 = g1;
        if (g1 < 1e-5) break;
      }
    };

    for (let note = 1; note <= 88; note++) {
      const strikes = this.perf.byNote[note];
      if (!strikes.length) continue;
      const nd = this.notes[note];
      const clock = this._clocks[note];
      const buf = out[groupOf(note)];
      const T = nd.sc.T;
      const L = nd.sc.L;
      const bridgeGain = (i) => (-(T / L) * (i + 1) * Math.PI * (i % 2 ? 1 : -1)) / M2MM; // N per mm
      const k = nd.k;
      for (const e of strikes) {
        const s = this._strikeData(e);
        const iStart = Math.max(0, Math.ceil((e.tau - tau0) * sampleRate));
        const iMid = Math.max(0, Math.ceil((e.tau + s.t1 - tau0) * sampleRate));
        if (iStart >= len) continue;
        // contact phase from the table
        const nStruck = s.struck.reduce((a, b) => a + b, 0);
        const M = Math.min(s.M, nd.f.findIndex((f) => f > maxFreq) + 1 || s.M);
        for (let i = iStart; i < Math.min(iMid, len); i++) {
          const dt = Math.max(0, tau0 + i * dtS - e.tau);
          const pos = dt / CONTACT_DT;
          let a = Math.floor(pos);
          if (a > s.sim.samples - 2) a = s.sim.samples - 2;
          const u = pos - a;
          let sum = 0;
          for (let n = 0; n < M; n++) {
            const q = (s.sim.table[a * s.M + n] * (1 - u) + s.sim.table[(a + 1) * s.M + n] * u) * M2MM;
            sum += q * bridgeGain(n);
          }
          buf[i] += sum * nStruck;
        }
        // analytic tails
        const t0 = tau0 + iMid * dtS - (e.tau + s.t1);
        const damped0 = clock.damped(e.tau);
        for (let n = 0; n < M; n++) {
          const gain = bridgeGain(n);
          const beta = nd.beta[n];
          for (let a = 0; a < k; a++) {
            let wr = 0;
            let wi = 0;
            const o = (n * k * k + a * k) * 2;
            for (let j = 0; j < k; j++) {
              wr += s.w[o + 2 * j];
              wi += s.w[o + 2 * j + 1];
            }
            const sigma = s.lam[(n * k + a) * 2];
            const omega = TWO_PI * nd.f[n] + s.lam[(n * k + a) * 2 + 1];
            const amp = Math.hypot(wr, wi) * Math.abs(gain);
            if (amp < 3e-4) continue;
            const life = Math.log(amp / 3e-4) / -sigma;
            const iEnd = Math.min(len, iMid + Math.ceil(life * sampleRate));
            const env = Math.exp(sigma * t0);
            const c = Math.cos(omega * t0);
            const sn = Math.sin(omega * t0);
            const aRe = gain * env * (wr * c - wi * sn);
            const aIm = gain * env * (wr * sn + wi * c);
            const gainAt = beta > 0
              ? (i) => Math.exp(-beta * (clock.damped(tau0 + i * dtS) - damped0))
              : null;
            oscillate(buf, iMid, iEnd, aRe, aIm, sigma, omega, gainAt);
          }
        }
      }
    }

    // sympathetic strings
    this._ensureSym(tau1 + SYM_H);
    const z = [0, 0];
    const symBlock = Math.round(SYM_H * sampleRate);
    for (const t of this._sym.targets) {
      if (t.peak < DEAD || t.w / TWO_PI > maxFreq) continue;
      const nd = this.notes[t.note];
      const buf = out[groupOf(t.note)];
      const gain = (-(nd.sc.T / nd.sc.L) * (t.mode + 1) * Math.PI * (t.mode % 2 ? 1 : -1)) / M2MM;
      const step = t.w * dtS;
      const cr = Math.cos(step);
      const ci = Math.sin(step);
      let re = Math.cos(t.w * tau0);
      let im = Math.sin(t.w * tau0);
      this._symAt(t, tau0, z);
      let a0 = z[0];
      let b0 = z[1];
      for (let b = 0; b < len; b += symBlock) {
        const end = Math.min(len, b + symBlock);
        this._symAt(t, tau0 + end * dtS, z);
        const quiet = Math.abs(a0) + Math.abs(b0) + Math.abs(z[0]) + Math.abs(z[1]) < DEAD;
        const da = (z[0] - a0) / (end - b);
        const db = (z[1] - b0) / (end - b);
        let a = a0;
        let c = b0;
        for (let i = b; i < end; i++) {
          if (!quiet) buf[i] += gain * nd.k * (a * re - c * im);
          const r2 = re * cr - im * ci;
          im = re * ci + im * cr;
          re = r2;
          a += da;
          c += db;
        }
        a0 = z[0];
        b0 = z[1];
      }
    }

    return {
      sampleRate,
      tau0,
      length: len,
      groups: out.map((force, g) => ({ x: xMin + ((g + 0.5) / groups) * (xMax - xMin), force })),
    };
  }
}

// ---- small complex algebra ------------------------------------------------------------
/** Eigen-decomposition of diag(i*dw) - (gr + i*gi) J for k = 1..3. */
export function eigenUnison(dw, gr, gi) {
  const k = dw.length;
  if (k === 1) return { lre: [0], lim: [dw[0]], vre: [[1]], vim: [[0]] };
  const lre = [];
  const lim = [];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const div = (a, b) => {
    const d = b[0] * b[0] + b[1] * b[1];
    return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
  };
  const d = dw.map((x) => [0, x]);
  const g = [gr, gi];
  if (k === 2) {
    const tr = sub(add(d[0], d[1]), [2 * gr, 2 * gi]);
    const det = sub(mul(d[0], d[1]), mul(g, add(d[0], d[1])));
    const disc = sub(mul(tr, tr), [4 * det[0], 4 * det[1]]);
    const r = Math.hypot(disc[0], disc[1]);
    const sq = [Math.sqrt((r + disc[0]) / 2), Math.sign(disc[1] || 1) * Math.sqrt(Math.max(0, (r - disc[0]) / 2))];
    for (const l of [[(tr[0] + sq[0]) / 2, (tr[1] + sq[1]) / 2], [(tr[0] - sq[0]) / 2, (tr[1] - sq[1]) / 2]]) {
      lre.push(l[0]);
      lim.push(l[1]);
    }
  } else {
    const s1 = add(add(d[0], d[1]), d[2]);
    const s2 = add(add(mul(d[0], d[1]), mul(d[0], d[2])), mul(d[1], d[2]));
    const s3 = mul(mul(d[0], d[1]), d[2]);
    // l^3 + c2 l^2 + c1 l + c0
    const c2 = sub(mul([3, 0], g), s1);
    const c1 = sub(s2, mul([2, 0], mul(g, s1)));
    const c0 = sub(mul(g, s2), s3);
    const scale = Math.abs(gr) * 3 + Math.max(...dw.map(Math.abs)) + 1e-3;
    const roots = [[-scale, 0.1 * scale], [0.1 * scale, 0.7 * scale], [-0.2 * scale, -0.8 * scale]];
    for (let it = 0; it < 60; it++) {
      let move = 0;
      for (let i = 0; i < 3; i++) {
        const x = roots[i];
        const p = add(mul(add(mul(add(x, c2), x), c1), x), c0);
        let den = [1, 0];
        for (let j = 0; j < 3; j++) if (j !== i) den = mul(den, sub(x, roots[j]));
        const dx = div(p, den);
        roots[i] = sub(x, dx);
        move += Math.abs(dx[0]) + Math.abs(dx[1]);
      }
      if (move < 1e-12) break;
    }
    for (const r of roots) {
      lre.push(r[0]);
      lim.push(r[1]);
    }
  }
  // eigenvector: v_j = 1 / (d_j - lambda)
  const vre = Array.from({ length: k }, () => new Array(k));
  const vim = Array.from({ length: k }, () => new Array(k));
  for (let e = 0; e < k; e++) {
    let norm = 0;
    const col = [];
    for (let j = 0; j < k; j++) {
      let den = sub(d[j], [lre[e], lim[e]]);
      if (Math.abs(den[0]) + Math.abs(den[1]) < 1e-9) den = [1e-9, 0];
      const v = div([1, 0], den);
      col.push(v);
      norm += v[0] * v[0] + v[1] * v[1];
    }
    norm = Math.sqrt(norm);
    for (let j = 0; j < k; j++) {
      vre[j][e] = col[j][0] / norm;
      vim[j][e] = col[j][1] / norm;
    }
  }
  return { lre, lim, vre, vim };
}

/** Solve V c = z for complex square V given as vre[row][col], vim[row][col]. */
export function solveComplex(vre, vim, zre, zim) {
  const n = zre.length;
  const A = vre.map((r, i) => r.map((x, j) => [x, vim[i][j]]).concat([[zre[i], zim[i]]]));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.hypot(...A[r][c]) > Math.hypot(...A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    const [pr, pi] = A[c][c];
    const den = pr * pr + pi * pi;
    for (let r = c + 1; r < n; r++) {
      const [ar, ai] = A[r][c];
      const fr = (ar * pr + ai * pi) / den;
      const fi = (ai * pr - ar * pi) / den;
      for (let k = c; k <= n; k++) {
        const [br, bi] = A[c][k];
        A[r][k] = [A[r][k][0] - (fr * br - fi * bi), A[r][k][1] - (fr * bi + fi * br)];
      }
    }
  }
  const re = new Array(n).fill(0);
  const im = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let [sr, si] = A[r][n];
    for (let k = r + 1; k < n; k++) {
      const [ar, ai] = A[r][k];
      sr -= ar * re[k] - ai * im[k];
      si -= ar * im[k] + ai * re[k];
    }
    const [pr, pi] = A[r][r];
    const den = pr * pr + pi * pi;
    re[r] = (sr * pr + si * pi) / den;
    im[r] = (si * pr - sr * pi) / den;
  }
  return { re, im };
}
