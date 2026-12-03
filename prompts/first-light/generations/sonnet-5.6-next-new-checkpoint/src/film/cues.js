// Sound sync points, derived from the same clock and events that drive the picture.
import { IGNITION, RELEASE, PASS_BY } from './timeline.js';
import { TITLE_IN } from './title.js';

export function buildCues(rig, shots, weldBursts) {
  const cues = [];
  const cue = (t, type, strength, extra = {}) => cues.push({ t: +t.toFixed(3), type, strength: +strength.toFixed(2), ...extra });

  cue(0, 'weld_start', 1, { dur: 9.6 });
  for (const b of weldBursts) if (b >= 0 && b < 5) cue(b, 'lock', 0.12);
  cue(2.25, 'pullback', 0.9, { dur: 6.5 });
  cue(4.6, 'whoosh', 0.55);
  cue(7.2, 'whoosh', 0.7, { dur: 1.8 });
  cue(11.6, 'weld_stop', 0.3);
  for (const s of shots.list) if (s.a > 0) cue(s.a, 'cut', s.id === 'ignition' ? 1 : 0.4);

  const locks = rig.events.filter((e) => e.t >= 9.5 && e.t <= 23.2);
  if (!locks.some((e) => Math.abs(e.t - shots.lockEvent.t) < 0.05)) locks.push(shots.lockEvent);
  let last = -1;
  for (const e of locks.sort((a, b) => a.t - b.t)) {
    const hero = Math.abs(e.t - shots.lockEvent.t) < 0.05;
    if (!hero && e.t - last < 0.28) continue;
    last = e.t;
    cue(e.t, 'lock', hero ? 1 : Math.min(0.75, 0.25 + e.strength * 0.5));
  }

  cue(15.6, 'whoosh', 0.9, { dur: 1.2 });
  // the lens passing through the three flight gates, then the whip back onto the ship
  cue(16.54, 'whoosh', 0.6, { pan: -0.4 });
  cue(17.61, 'whoosh', 0.75, { pan: 0.4 });
  cue(18.75, 'whoosh', 0.85, { pan: -0.5 });
  cue(19.35, 'whoosh', 0.55, { dur: 0.7, pan: 0.3 });
  cue(23.0, 'power_on', 1, { dur: 7 });
  cue(23.4, 'light_ripple', 0.9, { dur: 2.4 });
  cue(26.1, 'engine_spool', 0.9, { dur: IGNITION - 26.1 });
  cue(28.5, 'clamp_open', 1);
  cue(29.0, 'clamp_open', 0.7, { pan: -0.4 });
  cue(29.85, 'clamp_open', 0.55, { pan: 0.4 });
  cue(IGNITION, 'ignition', 1, { dur: 5.2 });
  cue(RELEASE, 'launch', 1, { dur: 5 });
  cue(PASS_BY, 'pass_by', 1, { dur: 1.2 });
  cue(35.4, 'whoosh', 0.45, { dur: 2 });
  cue(TITLE_IN, 'title', 0.8, { dur: 3.5 });
  return cues.sort((a, b) => a.t - b.t);
}
