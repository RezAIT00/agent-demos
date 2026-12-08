// Synthesises the soundtrack off the main thread. Given a seed and the grounded
// objects it re-runs the same deterministic strike the picture uses.
import { simulateStrike } from '../strike/lightning.js';
import { buildTimeMap } from '../strike/timemap.js';
import { STORM } from '../strike/site.js';
import { restrike } from '../strike/restrike.js';
import { renderAudio } from './audio.js';
import { listenerFor } from './listener.js';

self.onmessage = (e) => {
  const { id, seed, objects, view } = e.data;
  try {
    // the film's own strike, or a fresh one for the explorable page
    let sim, map;
    if (view) ({ sim, map } = restrike(seed, objects));
    else {
      sim = simulateStrike({ seed, objects, start: STORM.start, charge: STORM.charge, groundTarget: STORM.groundTarget });
      map = buildTimeMap(sim);
    }
    const a = renderAudio({ sim, map, ...listenerFor(view || undefined) });
    self.postMessage({ id, left: a.left, right: a.right }, [a.left.buffer, a.right.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};
