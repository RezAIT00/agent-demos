// What the pianist does: strikes, key releases and pedals, in tau seconds. Both the string
// physics and the action kinematics read it. The film fills it from the score; the live page
// adds to it while playing.
import { smootherstep } from '../core/interp.js';

export const PEDAL_MOVE = 0.12; // s for a pedal to travel
export const DAMPER_EDGE = 0.012; // s of felt touching or leaving the string

export class Performance {
  constructor(score = null) {
    this.strikes = []; // sorted by tau
    this.byNote = Array.from({ length: 89 }, () => []);
    this.pedals = { sustain: [], soft: [], sostenuto: [] };
    this.version = 0;
    if (score) {
      for (const name of ['sustain', 'soft', 'sostenuto']) {
        for (const e of score.pedals[name]) this.setPedal(name, e.value, e.tau);
      }
      for (const n of score.notes) this.addStrike(n.note, n.vel, n.tau, { off: n.off, id: n.id });
    }
  }

  addStrike(note, vel, tau, { off = Infinity, id = this.strikes.length, strings = null } = {}) {
    const soft = this.pedalAt('soft', tau) > 0.5;
    const e = { note, vel, tau, off, id, soft, strings };
    // re-striking a held key releases the previous press just before
    for (const p of this.byNote[note]) if (p.off > tau - 0.02 && p.tau < tau) p.off = Math.min(p.off, tau - 0.02);
    insert(this.strikes, e);
    insert(this.byNote[note], e);
    this.version++;
    return e;
  }

  release(note, tau) {
    const list = this.byNote[note];
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].tau <= tau) {
        list[i].off = Math.min(list[i].off, Math.max(tau, list[i].tau + 0.03));
        break;
      }
    }
    this.version++;
  }

  setPedal(name, value, tau) {
    const list = this.pedals[name];
    insert(list, { tau, value });
    this.version++;
  }

  /**
   * Forget what has long died away (live play only): strikes a minute old whose keys are up,
   * and pedal events before that, keeping each pedal's last position.
   */
  prune(now) {
    const dead = (e) => e.tau < now - 60 && e.off < now - 8;
    if (!this.strikes.some(dead)) return;
    this.strikes = this.strikes.filter((e) => !dead(e));
    this.byNote = this.byNote.map((list) => list.filter((e) => !dead(e)));
    for (const name of Object.keys(this.pedals)) {
      const list = this.pedals[name];
      const first = list.findIndex((e) => e.tau >= now - 70);
      const cut = (first < 0 ? list.length : first) - 1;
      if (cut > 0) list.splice(0, cut);
    }
    this.version++;
  }

  /** Pedal position 0..1 at tau, moving smoothly over PEDAL_MOVE seconds after each event. */
  pedalAt(name, tau) {
    const list = this.pedals[name];
    let v = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.tau > tau) break;
      const next = list[i + 1];
      const until = next && next.tau < tau ? next.tau : tau;
      const u = smootherstep((until - e.tau) / PEDAL_MOVE);
      v += (e.value - v) * u;
    }
    return v;
  }

  /** Intervals [a, b] during which the damper of `note` is off its string. */
  liftedIntervals(note) {
    const iv = [];
    for (const e of this.byNote[note]) {
      // the damper leaves the string around mid key travel, just before the strike
      iv.push([e.tau - 0.012, e.off === Infinity ? Infinity : e.off + 0.045]);
    }
    let down = null;
    for (const p of this.pedals.sustain) {
      if (p.value > 0.5 && down === null) down = p.tau + PEDAL_MOVE * 0.5;
      else if (p.value <= 0.5 && down !== null) {
        iv.push([down, p.tau + PEDAL_MOVE * 0.5]);
        down = null;
      }
    }
    if (down !== null) iv.push([down, Infinity]);
    iv.sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const [a, b] of iv) {
      const last = out[out.length - 1];
      if (last && a <= last[1] + DAMPER_EDGE) last[1] = Math.max(last[1], b);
      else out.push([a, b]);
    }
    return out;
  }
}

function insert(list, e) {
  let i = list.length;
  while (i > 0 && list[i - 1].tau > e.tau) i--;
  list.splice(i, 0, e);
}

/**
 * Damping clock for one note: damped(tau) = seconds before tau during which the damper rested
 * on the string (an integral, so decay under changing dampers is exact).
 */
export class DamperClock {
  constructor(intervals) {
    this.iv = intervals;
  }
  lifted(tau) {
    let s = 0;
    for (const [a, b] of this.iv) {
      if (tau <= a) break;
      s += Math.min(tau, b) - a;
    }
    return s;
  }
  damped(tau) {
    return tau - this.lifted(tau);
  }
  /** 1 resting on the string, 0 clear of it. */
  engaged(tau) {
    for (const [a, b] of this.iv) {
      if (tau < a - DAMPER_EDGE) return 1;
      if (tau <= b + DAMPER_EDGE) {
        if (tau < a) return (a - tau) / DAMPER_EDGE;
        if (tau > b) return (tau - b) / DAMPER_EDGE;
        return 0;
      }
    }
    return 1;
  }
}
