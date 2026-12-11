// The played piano in the picture. The harness's own string model and action are handed a second
// performance (strikes and pedals added as the visitor plays) and given back the film's score
// for a replay. Nothing is rebuilt: the areas keep reading the same objects.
import { Performance } from '../physics/performance.js';
import { touchTime } from '../physics/kinematics.js';

export function createPlayer(harness) {
  const { physics, kinematics, score } = harness.ctx;
  const film = { perf: physics.perf, sym: physics._sym };
  let stamp = 1000;
  let live = null;

  function use(perf, sym, isLive) {
    // a version no one has seen, so the action and the string textures re-read everything
    perf.version = ++stamp * 1000;
    physics.perf = perf;
    kinematics.perf = perf;
    physics.live = isLive;
    physics._sym = sym;
    physics._version = -1;
    kinematics._version = -1;
  }

  /**
   * Take over at piano time `tau`: whatever the film had struck by then goes on ringing, keys
   * the score still holds come up as written, and the pedals are let go.
   * Returns the notes still sounding, for their voices.
   */
  function enter(tau) {
    live = new Performance(null);
    const ringing = [];
    const sustain = film.perf.pedalAt('sustain', tau);
    const soft = film.perf.pedalAt('soft', tau);
    if (sustain > 0.5) {
      live.setPedal('sustain', 1, tau - 1);
      live.setPedal('sustain', 0, tau + 0.35);
    }
    if (soft > 0.5) {
      live.setPedal('soft', 1, tau - 1);
      live.setPedal('soft', 0, tau + 0.35);
    }
    for (const n of score.notes) {
      if (n.tau > tau || n.tau < tau - 6) continue;
      const e = live.addStrike(n.note, n.vel, n.tau, { off: n.off });
      e.soft = soft > 0.5;
      if (tau - n.tau < 2.5) ringing.push(e);
    }
    use(live, null, true);
    return ringing;
  }

  function leave() {
    if (!live) return;
    live = null;
    use(film.perf, film.sym, false);
  }

  /**
   * A key goes down at piano time `now` with the clock running at `rate`. The hammer touches the
   * string a real touch time later; deep in slow motion only the end of its flight is kept, so
   * the visitor waits about a second, not half a minute.
   */
  function noteOn(note, vel, now, rate, soft) {
    if (!live) return null;
    const lead = Math.max(0.012 * rate, Math.min(touchTime(vel), 1.2 * rate));
    const strike = now + lead;
    live.prune(now);
    physics._touch(strike);
    const e = live.addStrike(note, vel, strike, { off: Infinity });
    e.soft = soft;
    return e;
  }

  function noteOff(e, now) {
    if (!live || !e || e.off < Infinity) return;
    e.off = Math.max(now, e.tau + 0.03);
    physics._touch(e.off);
    live.version++;
  }

  function pedal(name, down, now) {
    if (!live) return;
    physics._touch(now);
    live.setPedal(name, down ? 1 : 0, now);
  }

  /** How far the una corda has moved the keyboard, mm, for picking. */
  const shiftX = () => kinematics.shiftX ?? 0;

  return {
    enter,
    leave,
    noteOn,
    noteOff,
    pedal,
    shiftX,
    get live() { return live; },
    /** 0..1 how far a pedal is down, as the picture shows it. */
    pedalAt: (name, tau) => (live ? live.pedalAt(name, tau) : 0),
  };
}
