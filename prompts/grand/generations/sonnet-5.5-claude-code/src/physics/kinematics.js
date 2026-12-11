// A real grand action as functions of tau: key dip, hammer (jack, let-off, free flight, felt
// contact, rebound, backcheck, repetition), dampers (key and sustain pedal), pedals, and the
// una corda shift of the whole action. Lengths in mm (world units).
//
// hammerGap = height of the hammer crown relative to the underside of the resting string:
// -45 at rest, 0 touching, positive while it bows the string.
import { simulateContact, CONTACT_DT } from './hammer.js';
import { DamperClock } from './performance.js';
import { hammerAngleForGap, BLOW, LETOFF, CHECK_GAP, KEY_DIP, DAMPER_LIFT, UNA_CORDA_SHIFT } from '../piano-data/layout.js';
import { clamp, smootherstep } from '../core/interp.js';

const ACCEL_POW = 2.5;
const KEY_RETURN = 0.075; // s for a released key to come up
const HAMMER_RETURN = 0.06;

/** Seconds from the start of the key's motion to the hammer touching the string. */
export function touchTime(vel) {
  const v = vel * 1000; // mm/s
  return (ACCEL_POW * (BLOW - LETOFF)) / v + LETOFF / v;
}
/** Seconds from the start of the key's motion to let-off. */
const accelTime = (vel) => (ACCEL_POW * (BLOW - LETOFF)) / (vel * 1000);

export class Kinematics {
  constructor(layout, performance) {
    this.layout = layout;
    this.perf = performance;
    this.keyDip = new Float32Array(88);
    this.hammerAngle = new Float32Array(88);
    this.hammerGap = new Float32Array(88);
    this.damperLift = new Float32Array(88);
    this.shiftX = 0;
    this.pedal = { sustain: 0, soft: 0, sostenuto: 0 };
    this._version = -1;
    this._press = [];
    this._events = null;
  }

  _sync() {
    if (this._version === this.perf.version) return;
    this._version = this.perf.version;
    this._events = null;
    for (let n = 1; n <= 88; n++) {
      this._press[n] = this.perf.byNote[n].map((e) => ({
        e,
        ts: e.tau - touchTime(e.vel),
        sim: simulateContact(n, e.vel, e.soft),
      }));
    }
    this._clocks = [];
    for (let n = 1; n <= 88; n++) this._clocks[n] = new DamperClock(this.perf.liftedIntervals(n));
  }

  // dip of one press (mm at the key front)
  _dipOf(p, tau) {
    if (tau <= p.ts) return 0;
    const { tau: ts0, off } = p.e;
    const down = Math.min(1, (tau - p.ts) / (ts0 - p.ts));
    let d = KEY_DIP * down ** 1.7;
    // a small aftertouch bounce on the key bed
    if (tau > ts0) d = KEY_DIP - 0.25 * Math.exp(-(tau - ts0) * 90) * Math.abs(Math.sin((tau - ts0) * 260));
    if (tau > off) d *= 1 - smootherstep((tau - off) / KEY_RETURN);
    return d;
  }

  keyDipAt(note, tau) {
    this._sync();
    let d = 0;
    for (const p of this._press[note]) d = Math.max(d, this._dipOf(p, tau));
    return d;
  }

  // hammer gap produced by one press, for tau >= p.ts; `from` is where the hammer was
  _gapOf(p, tau, from) {
    const v = p.e.vel * 1000;
    const hit = p.e.tau;
    const letoffAt = p.ts + accelTime(p.e.vel);
    if (tau < letoffAt) {
      const u = (tau - p.ts) / (letoffAt - p.ts);
      return from + (-LETOFF - from) * u ** ACCEL_POW;
    }
    if (tau < hit) return -LETOFF + v * (tau - letoffAt); // free flight
    const dt = tau - hit;
    const sim = p.sim;
    if (dt <= sim.tEnd) {
      const pos = dt / CONTACT_DT;
      const i = Math.min(Math.floor(pos), sim.samples - 2);
      const u = pos - i;
      return (sim.hammer[i] * (1 - u) + sim.hammer[i + 1] * u) * 1000;
    }
    // rebound: fall at the exit velocity, then the backcheck catches the tail
    const g0 = sim.hammer[sim.samples - 1] * 1000;
    const ve = Math.min(sim.hammerEndVelocity * 1000, -250);
    const room = g0 + CHECK_GAP;
    const t = dt - sim.tEnd;
    const tCatch = Math.max(0, (room - 2) / -ve);
    let gap;
    if (t < tCatch) gap = g0 + ve * t;
    else {
      // caught: the last 2 mm brake and settle with a tiny quiver
      const s = t - tCatch;
      const k = -ve / 2;
      gap = -CHECK_GAP + 2 * Math.exp(-s * k) - 0.35 * Math.exp(-s * 60) * Math.sin(s * 520);
    }
    // key released: the check lets go and the hammer sinks back to rest
    const off = p.e.off;
    if (tau > off) gap += (-BLOW - gap) * smootherstep((tau - off) / HAMMER_RETURN);
    return gap;
  }

  hammerGapAt(note, tau) {
    this._sync();
    const list = this._press[note];
    let gap = -BLOW;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (tau < p.ts) break;
      // where the hammer was when this press began (repetition lever)
      let from = -BLOW;
      if (i > 0) from = this._gapOf(list[i - 1], p.ts, -BLOW);
      const next = list[i + 1];
      if (next && tau >= next.ts) continue;
      gap = this._gapOf(p, tau, from);
    }
    return gap;
  }

  damperLiftAt(note, tau) {
    this._sync();
    if (!this.layout.notes[note - 1].damper) return 0;
    // key: the damper starts up when the key is a little under half way
    const key = clamp((this.keyDipAt(note, tau) - 4.2) / 4.3, 0, 1);
    const pedal = clamp((this.perf.pedalAt('sustain', tau) - 0.25) / 0.6, 0, 1);
    return DAMPER_LIFT * Math.max(key, pedal);
  }

  pedalAt(name, tau) {
    return this.perf.pedalAt(name, tau);
  }
  shiftAt(tau) {
    return UNA_CORDA_SHIFT * this.perf.pedalAt('soft', tau);
  }

  /** Fill keyDip, hammerGap, hammerAngle, damperLift, shiftX and pedal for tau. */
  update(tau) {
    this._sync();
    this.pedal.sustain = this.perf.pedalAt('sustain', tau);
    this.pedal.soft = this.perf.pedalAt('soft', tau);
    this.pedal.sostenuto = this.perf.pedalAt('sostenuto', tau);
    this.shiftX = UNA_CORDA_SHIFT * this.pedal.soft;
    const pedalLift = clamp((this.pedal.sustain - 0.25) / 0.6, 0, 1);
    for (let n = 1; n <= 88; n++) {
      const i = n - 1;
      const active = this._press[n].length > 0;
      const dip = active ? this.keyDipAt(n, tau) : 0;
      const gap = active ? this.hammerGapAt(n, tau) : -BLOW;
      const h = this.layout.notes[i].hammer;
      this.keyDip[i] = dip;
      this.hammerGap[i] = gap;
      this.hammerAngle[i] = hammerAngleForGap(h, gap);
      this.damperLift[i] = this.layout.notes[i].damper
        ? DAMPER_LIFT * Math.max(clamp((dip - 4.2) / 4.3, 0, 1), pedalLift)
        : 0;
    }
    return this;
  }

  /** Mechanical events for sound and city reactions, sorted by tau. */
  get events() {
    this._sync();
    if (this._events) return this._events;
    const ev = [];
    for (let n = 1; n <= 88; n++) {
      for (const p of this._press[n]) {
        const vel = p.e.vel;
        ev.push({ type: 'keyStart', tau: p.ts, note: n, vel });
        ev.push({ type: 'strike', tau: p.e.tau, note: n, vel, id: p.e.id });
        ev.push({ type: 'keyBed', tau: p.e.tau + 0.001, note: n, vel });
        ev.push({ type: 'backcheck', tau: p.e.tau + p.sim.tEnd + (CHECK_GAP / 1000) / Math.max(0.25, -p.sim.hammerEndVelocity), note: n, vel });
        if (p.e.off < Infinity) ev.push({ type: 'keyRelease', tau: p.e.off, note: n, vel });
      }
      if (this.layout.notes[n - 1].damper) {
        for (const [a, b] of this._clocks[n].iv) {
          ev.push({ type: 'damperUp', tau: a, note: n });
          if (b < Infinity) ev.push({ type: 'damperDown', tau: b, note: n });
        }
      }
    }
    for (const name of ['sustain', 'soft']) {
      for (const p of this.perf.pedals[name]) {
        ev.push({ type: p.value > 0.5 ? 'pedalDown' : 'pedalUp', tau: p.tau, pedal: name });
      }
    }
    ev.sort((a, b) => a.tau - b.tau);
    this._events = ev;
    return ev;
  }
}
