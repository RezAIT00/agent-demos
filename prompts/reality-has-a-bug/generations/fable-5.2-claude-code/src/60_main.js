// ---------- main: renderAt(t)
const SHUTTER = .6 / 60; let LASTS = null;
const filmFps = t => { const f = snapAt(histTime(t)).val.fps; return typeof f === 'number' && f > 0 ? Math.min(f, 60) : 60; };
const subsAt = t => { // faster camera, more sub-frames: otherwise a glint that crosses the frame within one exposure falls apart into a comb
  const a = state(t).cam, b = state(t + SHUTTER).cam, ang = (p, q) => Math.acos(clamp(V.dot(p, q), -1, 1)), px = ((ang(a.z, b.z) + .5 * ang(a.x, b.x)) / a.fov + V.len(V.sub(a.pos, b.pos)) / 140) * 1080; return Math.round(clamp(px / 1.6, NSUB, NSUB * 4));
};
async function renderAt(t, sub) { // the program's own fps decides which moment this frame shows
  const f = filmFps(t), tq = f < 60 ? Math.floor(t * f + 1e-6) / f : t, n = sub || subsAt(tq); let S;
  for (let i = 0; i < n; i++) { S = state(tq + i / n * SHUTTER); renderMoment(S, i, n, i === 0); }
  finishFrame(S, Math.round(t * 60) % 997); LASTS = S; return 1;
}
window.renderAt = renderAt;
// the code law, on demand: the text decoded back from the glyphs that were laid out must be the text that is running, and must evaluate to the same values
window.auditAt = t => { const S = state(t), src = S.snap.src; return { t, shown: S.shownText, running: src, same: S.shownText === src && JSON.stringify(execute(S.shownText)) === JSON.stringify(S.val) }; };
async function boot() {
  try {
    await initEngine(); for (const b of BLD) if (b.lift >= 0) BLDAMT[b.lift] = b.amt; bakeTracks();
    if (!QS.get('capture')) { const c = document.getElementById('c'); c.width = RW; c.height = RH; E.ctx = c.getContext('webgpu'); E.ctx.configure({ device: E.dev, format: navigator.gpu.getPreferredCanvasFormat() }); if (window.startPlayer) startPlayer(); }
    window.READY = true;
  } catch (e) { window.FAILED = String(e.stack || e); console.log('BOOT ' + window.FAILED); }
}
boot();
