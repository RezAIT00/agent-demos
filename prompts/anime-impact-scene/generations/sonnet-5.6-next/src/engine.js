// engine.js : shot list, layers and per-frame rendering
'use strict';
const SHOTS = [];
function shot(name, dur, draw) { SHOTS.push({ name, dur, draw }); }

const L = {
  base: newCanvas(), emit: newCanvas(), shard: newCanvas(960, 540)
};
const X = L.base.getContext('2d', { alpha: false });
const M = L.emit.getContext('2d', { alpha: false });
const S = L.shard.getContext('2d', { alpha: false });
let SKY = null, POST = null;

// draw the same camera transform on the colour and the glow layer
function camera(g, c, fn) {
  const px = c.px === undefined ? 960 : c.px, py = c.py === undefined ? 540 : c.py;
  for (const ctx of [g.x, g.e]) {
    ctx.save();
    ctx.translate(px + (c.x || 0), py + (c.y || 0));
    ctx.rotate(c.rot || 0);
    ctx.scale(c.zoom || 1, c.zoom || 1);
    ctx.translate(-px, -py);
  }
  fn();
  g.x.restore(); g.e.restore();
}
// solid things must also block the glow that is behind them
function occlude(g, path) { g.e.fillStyle = '#000'; g.e.fill(path); }
function additive(ctx, fn) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; fn(); ctx.restore(); }

// anime shake: a new random offset every frame, decaying from each hit
function shake(fx, f, hits, seed = 1) {
  let x = 0, y = 0, r = 0;
  for (const [f0, amp, decay = .16, hold = 0] of hits) {
    if (f < f0) continue;
    const k = amp * Math.exp(-Math.max(0, f - f0 - hold) * decay);
    if (k < .15) continue;
    const alt = (f % 2 ? 1 : -1);
    x += k * (hs(f * 1.7 + seed) * .75 + alt * .25);
    y += k * (alt * .6 + hs(f * 3.3 + seed + 5) * .5);
    r += k * hs(f * 5.1 + seed + 9) * .00055;
  }
  fx.shake = [fx.shake[0] + x, fx.shake[1] + y];
  fx.rot += r;
  // zoom in just enough that the shaken frame never shows its own edge
  fx.zoom *= 1 + Math.min(.17, Math.max(Math.abs(x) / 940, Math.abs(y) / 520) + Math.abs(r) * 1.7);
}
const on = (f, n = 2) => Math.floor(f / n) * n;   // animate "on twos"

function shotAt(F) {
  let start = 0;
  for (const s of SHOTS) {
    if (F < start + s.dur) return { s, start };
    start += s.dur;
  }
  const s = SHOTS[SHOTS.length - 1];
  return { s, start: start - s.dur };
}
function renderFrame(F) {
  const { s, start } = shotAt(F);
  for (const ctx of [X, M, S]) ctx.reset();   // no drawing state survives from the last frame
  for (const ctx of [X, M]) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  }
  S.setTransform(1, 0, 0, 1, 0, 0); S.fillStyle = 'rgb(128,128,128)'; S.fillRect(0, 0, 960, 540);
  const fx = defaultFX();
  fx.seed = F % 997; fx.time = F / FPS;
  const f = F - start;
  const g = { x: X, e: M, s: S, f, t: f / FPS, n: f / s.dur, dur: s.dur, F, T: F / FPS, fx, sky: o => SKY.render(o) };
  s.draw(g);
  POST.render(L.base, L.emit, L.shard, fx);
}
