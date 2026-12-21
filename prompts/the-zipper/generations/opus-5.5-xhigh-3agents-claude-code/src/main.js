import * as THREE from 'three';
import { Engine } from './engine/core.js';
import { Film } from './film/film.js';
import { IFACE, CROSS } from './film/ifaces.js';
import * as W0 from './worlds/w0_manhattan.js'; import * as W1 from './worlds/w1_ocean.js'; import * as W2 from './worlds/w2_desert.js'; import * as W3 from './worlds/w3_city.js'; import * as W4 from './worlds/w4_jungle.js'; import * as W5 from './worlds/w5_ice.js';
import { bakeSky } from './worlds/manhattan/sky.js'; import { bakePuffer } from './worlds/child/puffer.js'; import { bakeDetail } from './worlds/ocean/coral.js'; import { bakeDunes, bakeRipples } from './worlds/desert/dunes.js'; import { bakeCirrus } from './worlds/desert/sky.js'; import { bakeWater } from './worlds/jungle/water.js'; import { heightMap } from './worlds/ice/peaks.js'; import { crackMap } from './worlds/ice/surface.js'; import { Aurora } from './worlds/ice/aurora.js';
import { renderAudio } from './sound/sound.js';
import { startLive } from './live/live.js';
const q = new URLSearchParams(location.search), film = q.has('render'); const num = (k, d) => q.has(k) ? +q.get(k) : d;
const canvas = document.getElementById('c');
async function boot(progress) {
  const E = new Engine(canvas, { film, shRes: num('sh'), vsRes: num('vs') }); const ow = num('w', 1080), oh = Math.round(ow * 1.25), ss = num('ss', film ? 1.5 : 1);
  canvas.width = ow; canvas.height = oh; E.r.setSize(ow, oh, false); E.resize(Math.round(ow * ss), Math.round(oh * ss));
  const only = q.has('only') ? q.get('only').split(',').map(Number) : null, mods = [W0, W1, W2, W3, W4, W5], worlds = []; const t0 = performance.now(), log = [];
  if (!only) E.early(bakeDunes, bakeSky, bakeDetail, bakeRipples, bakeCirrus, bakeWater, heightMap, crackMap, e => new Aurora(e).update(31), bakePuffer); // the slowest shaders start compiling first
  log.push('early ' + Math.round(performance.now() - t0)); for (let i = 0; i < 6; i++) { if (only && !only.includes(i)) { const ph = await import('./worlds/stub.js'); worlds.push(await ph.create(E, i, mods[i])); } else { const w = await mods[i].create(E); worlds.push(w); if (!film && !q.has('bench')) E.precompile(w); } progress((i + .5) / 8); const a = performance.now(); log.push(Math.round(a - t0)); await new Promise(r => setTimeout(r)); }
  for (const w of worlds) { if (w.bake) w.bake(); await new Promise(r => setTimeout(r)); } log.push('bake ' + Math.round(performance.now() - t0)); progress(.85);
  const F = new Film(E, worlds, IFACE, { cross: CROSS, subs: num('subs', 24) }); window.__log = log; return { E, F, worlds, ow, oh };
}
const ring = document.getElementById('ring'); const prog = x => { if (ring) ring.style.setProperty('--p', x); };
window.ready = boot(prog).then(async R => {
  window.Z = { THREE, ...R }; const { E, F, ow, oh } = R; if (!film && !q.has('bench')) { await E.compiled(x => prog(.85 + .07 * x)); window.__log.push('compiled ' + Math.round(performance.now())); await F.warm(x => prog(.92 + .08 * x)); window.__log.push('warm ' + Math.round(performance.now())); } prog(1);
  window.renderAt = (t, o = {}) => F.frame(t, { w: ow, h: oh, ...o }); window.renderAudio = renderAudio;
  if (film) { document.body.classList.add('render'); for (const t of [36, 0]) { F.sub(t, 0, 1, [0, 0], {}); await F.sync(); } F.post.clear(); /* one unseen sub-frame, so that the first picture after loading is made in the same state as every later one */ } else if (!q.has('bench')) startLive(R, { renderAudio }); return true;
});
window.ready.catch(e => { console.error('BOOT', e && e.stack || e); });
