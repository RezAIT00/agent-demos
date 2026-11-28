// URL parameters understood by the game (all optional). Used by QA (tools/playtest.mjs, tools/shot.mjs) and the showcase capture.
//   ?autostart=1        skip the title, go straight to play
//   ?seed=N             galaxy seed (default DEFAULT_SEED)
//   ?scenario=NAME      title|orbit|approach|reentry|low|land|combat|warp  (deterministic teleport, see scenarios.js)
//   ?tier=1..5          player ship tier
//   ?hud=0|1            hide / show HUD + menus (hud=0 for clean video frames)
//   ?frames=N           DETERMINISTIC mode: step N frames at fixed dt (waiting for async jobs) then set __ready; no real-time loop afterwards
//   ?dt=1/60            fixed dt used by frames/scenario settle
//   ?pr=1               pixel ratio override (default: min(devicePixelRatio, 2) with a pixel budget)
//   ?quality=ultra|high|medium
//   ?alt=m  ?sunel=deg  scenario tuning overrides (altitude above terrain, sun elevation for 'low')
//   ?fresh=1            ignore / do not write the save game (always on in automation)
//   ?capture=1          video capture (WP-I): implies frames=0, boots straight into a neutral orbit (no title), no audio init / pointer lock
//   ?mute=1             no audio
//   ?prof=1             wrap systems with CPU timers (window.__game.profile())
export const DEFAULT_SEED = 7;

export function readParams(search = (typeof location !== 'undefined' ? location.search : '')) {
  const q = new URLSearchParams(search);
  const has = (k) => q.has(k) && q.get(k) !== '';
  const num = (k, d) => { if (!has(k)) return d; const n = +q.get(k); return Number.isFinite(n) ? n : d; };
  const str = (k, d) => (has(k) ? q.get(k) : d);
  const flag = (k, d) => { if (!has(k)) return d; const v = q.get(k).toLowerCase(); return !(v === '0' || v === 'false' || v === 'no' || v === 'off'); };
  const dtRaw = str('dt', null);
  let dt = 1 / 60;
  if (dtRaw) { const m = /^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(dtRaw); const v = m ? +m[1] / +m[2] : +dtRaw; if (Number.isFinite(v) && v > 0) dt = v; }
  const scenario = str('scenario', null);
  const autostart = flag('autostart', false);
  const capture = flag('capture', false);                // tools/capture.mjs: deterministic, no title / audio / pointer lock / rAF loop
  const frames = has('frames') ? Math.max(0, Math.round(num('frames', 0))) : (capture ? 0 : null);
  return {
    seed: (Math.floor(num('seed', DEFAULT_SEED)) >>> 0) || DEFAULT_SEED,
    autostart,
    scenario,
    tier: Math.max(1, Math.min(5, Math.round(num('tier', 1)))),
    hud: flag('hud', true),
    frames,
    dt,
    pr: num('pr', 0),
    quality: str('quality', null),
    alt: has('alt') ? num('alt', null) : null,
    sunel: has('sunel') ? num('sunel', null) : null,
    site: str('site', null),                           // scenario=site: coast|forest|jungle|mountains|desert|snow|canyon|plains|lowland-near-ocean
    yaw: has('yaw') ? num('yaw', null) : null,         // approach: heading offset from the planet centre (deg, + = planet to the left)
    theta: has('theta') ? num('theta', null) : null,   // orbit/approach: angle from the sub-solar point (deg)
    fresh: flag('fresh', false),
    mute: flag('mute', false),
    prof: flag('prof', false),
    debug: flag('debug', false),
    warmstation: flag('warmstation', false),            // include the orbital station in the warm-up tour (+~5 s cold start; off by default - the first station approach may hitch once)
    warm: flag('warm', true),                          // shader warm-up tour behind the loading card (real-time only)
    prewarm: flag('prewarm', true),                    // A's engine.prewarm() (parallel shader compile) behind the loading card
    // automation = anything that must be reproducible (no save-game load, no random-ish title behaviour)
    capture,
    automation: autostart || !!scenario || frames != null || capture,
    title: has('title') ? q.get('title').split(',').map((x) => (x === '' ? null : +x)) : null, // tuning: theta0deg,az0deg,elevdeg,dist(xlen),fov,altFrac,shift,drop
    w: has('w') ? num('w', 0) : 0,
    h: has('h') ? num('h', 0) : 0,
  };
}
