// WP-G dev entry: boots the REAL game and enables engine.combat.demoPilot (and missions if present) the moment the game reports ready, then steps N frames
// so the screenshot shows a dogfight in progress with H's HUD.   node build.mjs g_real
//   node tools/shot.mjs dev/g_real --q "autostart=1&seed=7&scenario=combat&hud=1&dseed=3&mframes=700" --out shots/g_real.png
import '../main.js';
import { installMissions } from '../missions/index.js';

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
        const e = window.engine, q = new URLSearchParams(location.search);
        if (q.get('missions') !== '0') window.__missions = installMissions(e);
        if (e.combat && e.combat.demoPilot) e.combat.demoPilot.enable({ seed: +(q.get('dseed') || 1), autoSpawn: q.get('spawn') !== '0', difficulty: +(q.get('diff') || 0.4) });
        for (let i = 0, n = +(q.get('mframes') || 600); i < n; i++) await e.stepAsync(1 / 60);
      } catch (err) { (window.__errors = window.__errors || []).push('[g_real] ' + String((err && err.stack) || err)); }
      ready = true;
    })();
  },
});
