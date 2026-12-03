// ------------------------------------------------------------------ director: timeline, dissolves, live playback
const SET_BUILDERS = {
  raid: typeof buildAct1 === 'function' ? buildAct1 : null,
  bridge: typeof buildAct2 === 'function' ? buildAct2 : null,
  nest: typeof buildAct3 === 'function' ? buildAct3 : null,
};
const SHOTS = [{ set: 'raid', from: 0, to: 5 }, { set: 'bridge', from: 5, to: 12 }, { set: 'nest', from: 12, to: 24.001 }];
const DISSOLVES = [{ at: 12.0, half: 0.27, a: 'bridge', b: 'nest' }];
const SETS = {};

function renderAt(t) {
  t = clamp(t, 0, FILM_LEN);
  renderer.info.reset();
  const d = DISSOLVES.find(k => Math.abs(t - k.at) < k.half && SETS[k.a] && SETS[k.b]);
  if (d) {
    renderSet(SETS[d.a], t, ldrA);
    renderSet(SETS[d.b], t, ldrB);
    mixPass.u.uK.value = smooth(d.at - d.half, d.at + d.half, t);
    mixPass.run(null);
  } else {
    let shot = SHOTS.find(s => t >= s.from && t < s.to) || SHOTS[SHOTS.length - 1];
    renderSet(SETS[shot.set] || SETS[Object.keys(SETS)[0]], t, null);
  }
  // individual animated ants submitted for the current shot (after view culling)
  const shown = SETS[(SHOTS.find(s => t >= s.from && t < s.to) || SHOTS[SHOTS.length - 1]).set];
  const ants = shown ? ANT_FIELDS.reduce((n, f) => n + (f.scene === shown.scene ? f.total : 0), 0) : 0;
  window.__stats = { ants, tris: renderer.info.render.triangles, calls: renderer.info.render.calls };
}

async function main() {
  const loadEl = document.getElementById('load');
  if (RENDER_MODE) loadEl.remove();
  await new Promise(r => setTimeout(r, 30));
  renderer.info.autoReset = false;
  const only = Q.get('only');
  const timings = {};
  for (const [name, fn] of Object.entries(SET_BUILDERS)) {
    if (!fn || (only && !only.split(',').includes(name))) continue;
    const t0 = performance.now();
    SETS[name] = fn();
    timings[name] = Math.round(performance.now() - t0);
    await new Promise(r => setTimeout(r, 0));
  }
  console.log('built sets (ms): ' + JSON.stringify(timings));
  console.log('ant triangles per level of detail: ' + JSON.stringify({ worker: ANT_GEO.worker.map(g => g.userData.tris), soldier: ANT_GEO.soldier.map(g => g.userData.tris) }));
  window.renderAt = renderAt;
  // compile every program once so the first captured frame matches all later ones
  for (const s of SHOTS) if (SETS[s.set]) renderAt((s.from + Math.min(s.to, FILM_LEN)) / 2);
  renderAt(0);
  renderer.getContext().finish();
  window.__ready = true;
  if (!RENDER_MODE) {
    loadEl.remove();
    const fit = () => { const s = Math.min(innerWidth, innerHeight) + 'px'; renderer.domElement.style.width = s; renderer.domElement.style.height = s; };
    fit(); addEventListener('resize', fit);
    let start = null, paused = false, pauseAt = 0, last = 0;
    addEventListener('keydown', e => { if (e.code === 'Space') { paused = !paused; if (!paused) start = performance.now() - pauseAt * 1000; else pauseAt = last; } });
    const loop = now => {
      if (start === null) start = now;
      if (!paused) { last = (Math.max(0, now - start) / 1000) % FILM_LEN; renderAt(last); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
main().catch(e => { console.error(e && e.stack || e); window.__error = String(e && e.stack || e); });
