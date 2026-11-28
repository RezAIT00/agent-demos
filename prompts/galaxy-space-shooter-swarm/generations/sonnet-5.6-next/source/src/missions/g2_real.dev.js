// WP-G2 dev entry: boots the REAL game (src/main.js) and installs missions the moment the game reports ready, so screenshots show the real HUD with the
// objective list + scan ring (until the integrator wires installMissions into main.js).
//   node build.mjs g2_real && node tools/shot.mjs dev/g2_real --q "autostart=1&seed=7&scenario=orbit&hud=1&hold=interact&mframes=80" --out shots/g2_real.png
// Params: hold=<input action held while stepping>  mframes=<frames stepped after install>
import '../main.js';
import { installMissions } from './index.js';

let ready = false, started = false;
Object.defineProperty(window, '__ready', {
  configurable: true,
  get() { return ready; },
  set(v) {
    if (!v) { ready = false; return; }
    if (started) { ready = true; return; }
    started = true;
    (async () => {
      try {
        const e = window.engine, q = new URLSearchParams(location.search), hold = q.get('hold');
        window.__missions = installMissions(e);
        if (hold) e.input.inject({ [hold]: 1 });
        for (let i = 0, n = +(q.get('mframes') || 40); i < n; i++) await e.stepAsync(1 / 60);
      } catch (err) { (window.__errors = window.__errors || []).push('[g2_real] ' + String((err && err.stack) || err)); }
      ready = true;
    })();
  },
});
