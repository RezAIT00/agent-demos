// ASCENDANT - WP-H3 settings: schema (drives the Settings menu), persistence lives in GameState (game.settings / saveSettings), and
// installSettings() APPLIES every setting live to the engine (quality, resolution scale, volumes, mouse / invert / mouse-flight, FOV, camera,
// shake, effects intensity). Nothing here uses timers: continuous work happens in a system (engine.time / frames), so captures stay deterministic.
// In automation (?fresh / frames / scenario / autostart / capture -> game.noSave) the stored defaults are NOT applied at boot (the integrator's / capture's engine config wins);
// only settings the user changes in the menu during that session take effect.

export const SETTING_TABS = [
  { id: 'video', label: 'VIDEO' }, { id: 'audio', label: 'AUDIO' }, { id: 'input', label: 'INPUT' }, { id: 'game', label: 'GAMEPLAY' }, { id: 'controls', label: 'CONTROLS' },
];
/** type: slider (display min..max, stored = shown * scale) | seg (options [value, label]) ; parse: string/number from the UI -> stored value */
export const SETTING_DEFS = [
  { key: 'quality', tab: 'video', label: 'GRAPHICS QUALITY', type: 'seg', options: [['medium', 'MEDIUM'], ['high', 'HIGH'], ['ultra', 'ULTRA']], def: 'high' },
  { key: 'resScale', tab: 'video', label: 'RESOLUTION SCALE', type: 'slider', min: 50, max: 100, step: 5, scale: 0.01, unit: '%', def: 1 },
  { key: 'fov', tab: 'video', label: 'FIELD OF VIEW', type: 'slider', min: 50, max: 75, step: 1, scale: 1, unit: '°', def: 58 },
  { key: 'fx', tab: 'video', label: 'WARP / HEAT / HIT EFFECTS', type: 'slider', min: 0, max: 100, step: 5, scale: 0.01, unit: '%', def: 1 },
  { key: 'hud', tab: 'video', label: 'HUD LAYOUT', type: 'seg', options: [['full', 'FULL'], ['minimal', 'MINIMAL'], ['off', 'OFF']], def: 'full' },
  { key: 'master', tab: 'audio', label: 'MASTER VOLUME', type: 'slider', min: 0, max: 100, step: 5, scale: 0.01, unit: '', def: 0.8 },
  { key: 'music', tab: 'audio', label: 'MUSIC', type: 'slider', min: 0, max: 100, step: 5, scale: 0.01, unit: '', def: 0.55 },
  { key: 'sfx', tab: 'audio', label: 'EFFECTS', type: 'slider', min: 0, max: 100, step: 5, scale: 0.01, unit: '', def: 0.9 },
  { key: 'muted', tab: 'audio', label: 'AUDIO', type: 'seg', options: [['0', 'ENABLED'], ['1', 'MUTED']], def: false, bool: true },
  { key: 'mouseFlight', tab: 'input', label: 'FLIGHT INPUT', type: 'seg', options: [['1', 'MOUSE + KEYS'], ['0', 'KEYBOARD ONLY']], def: true, bool: true },
  { key: 'mouseSens', tab: 'input', label: 'MOUSE SENSITIVITY', type: 'slider', min: 25, max: 300, step: 5, scale: 0.01, unit: '%', def: 1 },
  { key: 'invertY', tab: 'input', label: 'INVERT Y AXIS', type: 'seg', options: [['0', 'OFF'], ['1', 'ON']], def: false, bool: true },
  { key: 'camera', tab: 'game', label: 'DEFAULT CAMERA', type: 'seg', options: [['chase', 'CHASE'], ['cockpit', 'COCKPIT']], def: 'chase' },
  { key: 'shake', tab: 'game', label: 'SCREEN SHAKE', type: 'slider', min: 0, max: 100, step: 5, scale: 0.01, unit: '%', def: 1 },
  { key: 'tips', tab: 'game', label: 'TIPS', type: 'seg', options: [['1', 'ON'], ['0', 'OFF']], def: true, bool: true },
];
export const SETTING_BY_KEY = Object.fromEntries(SETTING_DEFS.map((d) => [d.key, d]));
export const DEFAULT_SETTINGS = Object.fromEntries(SETTING_DEFS.map((d) => [d.key, d.def]));
/** UI value (string / number as typed) -> stored value */
export function parseSetting(key, v) {
  const d = SETTING_BY_KEY[key]; if (!d) return v;
  if (d.type === 'slider') { const x = +v * d.scale; return Math.min(d.max * d.scale, Math.max(d.min * d.scale, d.scale === 1 ? Math.round(x) : +x.toFixed(3))); }
  if (d.bool) return v === true || v === '1' || v === 1;
  return String(v);
}
/** stored value -> string used by the segmented control (`data-v`) */
export const segValue = (key, v) => { const d = SETTING_BY_KEY[key]; return d && d.bool ? (v ? '1' : '0') : String(v); };
/** stored value -> slider display units */
export const sliderValue = (key, v) => { const d = SETTING_BY_KEY[key]; return Math.round((+v) / d.scale); };

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Applies settings live. Returns the api (also engine.settingsApi). */
export function installSettings(engine) {
  const g = engine.game; if (!g || engine.settingsApi) return engine.settingsApi;
  const S = g.settings, urlHas = (k) => { try { return new URLSearchParams(location.search).has(k); } catch (e) { return false; } };
  const auto = !!g.noSave;                                        // automation / capture: leave the engine exactly as configured by the page
  const st = { fullPR: engine.pixelRatio, lastPR: engine.pixelRatio, camWrapped: false, fxWrapped: false, baseSens: engine.input ? engine.input.sensitivity : 0.0035, pendingCam: false, ready: false, touched: new Set() };
  const live = (k) => !auto || st.touched.has(k);                 // in automation only settings the USER changed this session take effect (boot defaults never clobber the page's config)

  const syncPR = () => {                                          // learn the "full" pixel ratio the page chose (it can change on window resize)
    const cur = engine.pixelRatio, gov = engine.governor;
    const known = Math.abs(cur - st.lastPR) < 1e-3 || (gov && gov._applied && Math.abs(cur - gov._applied) < 1e-3);
    if (!known) st.fullPR = cur;
    st.lastPR = cur; return !known;
  };
  const applyRes = () => {
    syncPR();
    const target = st.fullPR * clamp(+S.resScale || 1, 0.5, 1);
    if (Math.abs(target - engine.pixelRatio) > 1e-3) { engine.resize(engine.width, engine.height, target); st.lastPR = target; }
  };
  const input = () => engine.input;
  const cam = () => engine.player && engine.player.camera;
  const A = {
    quality: () => { if (!urlHas('quality') && engine.setQuality) { try { engine.setQuality(S.quality); } catch (e) { /* ignore */ } } },
    resScale: applyRes,
    master: () => engine.audio && engine.audio.setVolume && engine.audio.setVolume('master', S.master),
    music: () => engine.audio && engine.audio.setVolume && engine.audio.setVolume('music', S.music),
    sfx: () => engine.audio && engine.audio.setVolume && engine.audio.setVolume('sfx', S.sfx),
    muted: () => engine.audio && engine.audio.setMuted && engine.audio.setMuted(!!S.muted),
    hud: () => { const h = engine.ui && engine.ui.hud; if (h && h.setMode) h.setMode(S.hud, false); },
    mouseFlight: () => { const i = input(); if (!i) return; i.sensitivity = S.mouseFlight ? st.baseSens * clamp(+S.mouseSens || 1, 0.25, 3) : 0; i.autoLock = !!S.mouseFlight; },
    mouseSens: () => A.mouseFlight(),
    invertY: () => { const i = input(); if (i) i.invertY = !!S.invertY; },
    fov: () => { const c = cam(); if (c) c.baseFov = clamp(+S.fov || 58, 50, 75); },
    camera: () => { const c = cam(); if (c && g.started && c.mode !== 'cinematic' && c.setMode) c.setMode(S.camera); },
    shake: () => { const c = cam(); if (c) c.shakeScale = clamp(+S.shake, 0, 1); },
    fx: () => { engine.post && (engine.post.fxScale = clamp(+S.fx, 0, 1)); },
    tips: () => {},
  };
  const wrapOnce = () => {
    const c = cam();
    if (c && !st.camWrapped && typeof c._applyShake === 'function') {            // scales BOTH impact shake and continuous rumble (boost / reentry)
      st.camWrapped = true; const o = c._applyShake; c._applyShake = function (a) { return o.call(this, a * clamp(+S.shake, 0, 1)); };
    }
    if (!st.fxWrapped && typeof engine.render === 'function') {                  // scales warp / hit / heat post effects for the render only (other systems' own state untouched)
      st.fxWrapped = true; const r = engine.render.bind(engine);
      engine.render = function (...args) {
        const k = clamp(+S.fx, 0, 1), fx = engine.post && engine.post.fx;
        if (!(k < 0.999) || !fx) return r(...args);
        const w = fx.warp, h = fx.hit, he = fx.heat; fx.warp = w * k; fx.hit = h * k; fx.heat = he * k;
        try { return r(...args); } finally { fx.warp = w; fx.hit = h; fx.heat = he; }
      };
    }
  };
  const api = {
    /** apply one setting (or all) now */
    apply(key) { if (key) { st.touched.add(key); const f = A[key]; if (f) f(); } else { for (const k in A) if (live(k)) A[k](); } },
    applyAll() { api.apply(); },
    A, state: st,
  };
  engine.settingsApi = api;
  engine.on('game:start', () => { st.pendingCam = true; });
  engine.on('player:respawn', () => { st.pendingCam = true; });
  engine.addSystem({ order: 92, update() {
    wrapOnce();                                                   // pass-through at the defaults (x1 exactly), so captures stay bit-identical
    if (!st.ready && engine.player && engine.player.camera) { st.ready = true; if (live('fov')) A.fov(); if (live('shake')) A.shake(); }       // camera exists now
    if (st.pendingCam && g.started && cam()) { st.pendingCam = false; if (live('camera')) A.camera(); }                                      // one frame after game:start (the integrator may reset the camera first)
    if (live('resScale') && syncPR() && S.resScale < 0.999) applyRes();                                                                      // the page changed the pixel ratio (window resize): keep the user's scale
  } });
  if (!auto) api.applyAll();
  return api;
}
