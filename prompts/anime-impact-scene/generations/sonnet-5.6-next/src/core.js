// core.js : math, deterministic noise, and the anime drawing toolkit
'use strict';
const W = 1920, H = 1080, TAU = Math.PI * 2, FPS = 24;

const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
const E = {
  in: t => t * t * t,
  in2: t => t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  out5: t => 1 - Math.pow(1 - t, 5),
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  inExpo: t => t <= 0 ? 0 : Math.pow(2, 10 * t - 10),
  back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2)
};

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); };
const hs = n => hash(n) * 2 - 1;
function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hs(i + seed * 57.31), hs(i + 1 + seed * 57.31), u);
}
const fbm1 = (x, seed = 0) => noise1(x, seed) * .6 + noise1(x * 2.13, seed + 3) * .27 + noise1(x * 4.7, seed + 9) * .13;

// ---------- colour ----------
function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(c, a = 1) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; }
function mix(a, b, t) {
  const x = hex(a), y = hex(b);
  return '#' + [0, 1, 2].map(i => Math.round(lerp(x[i], y[i], clamp(t))).toString(16).padStart(2, '0')).join('');
}

// ---------- shapes ----------
// points are [x, y] or [x, y, 1] (1 = hard corner). Smooth points use Catmull-Rom.
function segs(pts, closed = true) {
  const n = pts.length, out = [];
  const get = i => closed ? pts[(i + n * 4) % n] : pts[clamp(i, 0, n - 1)];
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1 = p1[2] ? [p1[0], p1[1]] : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = p2[2] ? [p2[0], p2[1]] : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    out.push([p1, c1, c2, p2]);
  }
  return out;
}
function shape(pts, closed = true) {
  const p = new Path2D(), s = segs(pts, closed);
  p.moveTo(s[0][0][0], s[0][0][1]);
  for (const [, c1, c2, e] of s) p.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
  if (closed) p.closePath();
  return p;
}
function poly(pts, closed = true) {
  const p = new Path2D();
  pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]));
  if (closed) p.closePath();
  return p;
}
function sample(pts, closed = false, k = 14) {
  const out = [];
  for (const [a, b, c, d] of segs(pts, closed)) {
    for (let i = 0; i < k; i++) {
      const t = i / k, u = 1 - t;
      out.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
                u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]);
    }
  }
  const last = closed ? pts[0] : pts[pts.length - 1];
  out.push([last[0], last[1]]);
  return out;
}
const mir = pts => pts.map(p => p[2] ? [-p[0], p[1], 1] : [-p[0], p[1]]);
// symmetric closed shape from a right-hand half that starts and ends on x = 0
function sym(half) {
  const left = mir(half.slice(1, -1)).reverse();
  return half.concat(left);
}
const move = (pts, dx, dy, s = 1) => pts.map(p => p[2] ? [p[0] * s + dx, p[1] * s + dy, 1] : [p[0] * s + dx, p[1] * s + dy]);
const jitterPts = (pts, amt, seed) => pts.map((p, i) => {
  const q = [p[0] + hs(seed + i * 3.1) * amt, p[1] + hs(seed + i * 7.7) * amt];
  if (p[2]) q.push(1);
  return q;
});

function fill(ctx, path, color) { ctx.fillStyle = color; ctx.fill(path); }
function stroke(ctx, path, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(path);
}
function clipped(ctx, path, fn) { ctx.save(); ctx.clip(path); fn(); ctx.restore(); }

// The part of `path` that is NOT covered by a copy of itself shifted by (dx,dy).
// Shift away from the light -> rim light. Shift toward the light -> cel shadow.
function crescent(ctx, path, color, dx, dy) {
  ctx.save();
  ctx.clip(path);
  const p = new Path2D();
  p.rect(-6000, -6000, 14000, 14000);
  p.addPath(path, new DOMMatrix([1, 0, 0, 1, dx, dy]));
  ctx.fillStyle = color;
  ctx.fill(p, 'evenodd');
  ctx.restore();
}
// one-call cel shading: base, shadow, rim, line
function cel(ctx, path, o) {
  if (o.base) fill(ctx, path, o.base);
  if (o.grad) clipped(ctx, path, () => { ctx.fillStyle = o.grad; ctx.fillRect(-6000, -6000, 14000, 14000); });
  const L = o.light || [.7, -.7];
  if (o.shadow) crescent(ctx, path, o.shadow, L[0] * (o.sw || 24), L[1] * (o.sw || 24));
  if (o.rim) crescent(ctx, path, o.rim, -L[0] * (o.rw || 7), -L[1] * (o.rw || 7));
  if (o.rim2) crescent(ctx, path, o.rim2, L[0] * (o.rw2 || 5), L[1] * (o.rw2 || 5));
  if (o.line) stroke(ctx, path, o.line, o.lw || 3);
}

// tapered ink stroke along a polyline
function brush(ctx, line, w, color, tin = .25, tout = .35, wob = 0, seed = 1) {
  if (line.length < 2) return;
  const L = [], R = [], n = line.length;
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    const u = i / (n - 1);
    let k = Math.min(1, u / (tin || 1e-6), (1 - u) / (tout || 1e-6));
    k = Math.pow(clamp(k), .7);
    const ww = w * .5 * k * (1 + (wob ? noise1(i * .35, seed) * wob : 0));
    L.push([line[i][0] - ty * ww, line[i][1] + tx * ww]);
    R.push([line[i][0] + ty * ww, line[i][1] - tx * ww]);
  }
  ctx.fillStyle = color;
  ctx.fill(poly(L.concat(R.reverse())));
}
const ink = (ctx, pts, w, color, tin, tout) => brush(ctx, sample(pts, false), w, color, tin, tout);

function glow(ctx, x, y, r, color, a = 1, sy = 1) {
  if (r <= 0 || a <= 0) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, sy);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(.25, rgba(color, a * .55));
  g.addColorStop(.6, rgba(color, a * .14));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}
function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function radial(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

// ---------- lightning ----------
function boltPts(x0, y0, x1, y1, seed, disp = .22, depth = 6) {
  let pts = [[x0, y0], [x1, y1]];
  const r = rng(seed);
  let amp = Math.hypot(x1 - x0, y1 - y0) * disp;
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0];
      const l = Math.hypot(nx, ny) || 1;
      const o = (r() - .5) * amp;
      next.push([(a[0] + b[0]) / 2 + nx / l * o, (a[1] + b[1]) / 2 + ny / l * o], b);
    }
    pts = next; amp *= .54;
  }
  return pts;
}
function bolt(ctx, x0, y0, x1, y1, seed, w, color, o = {}) {
  const main = boltPts(x0, y0, x1, y1, seed, o.disp || .24, o.depth || 6);
  brush(ctx, main, w, color, .04, o.tout || .7);
  const r = rng(seed + 99);
  const nb = o.branches === undefined ? 3 : o.branches;
  for (let i = 0; i < nb; i++) {
    const k = 4 + Math.floor(r() * (main.length - 10));
    const a = main[k], dx = x1 - x0, dy = y1 - y0;
    const ang = Math.atan2(dy, dx) + (r() - .5) * 2.1;
    const len = Math.hypot(dx, dy) * (.14 + r() * .32);
    brush(ctx, boltPts(a[0], a[1], a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len, seed + i * 13 + 5, .3, 4), w * .5, color, .04, .9);
  }
  return main;
}

// ---------- rocks, smoke, lines ----------
function rockPts(seed, r, n = 7, sq = 1) {
  const q = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + (q() - .5) * (TAU / n) * .8;
    const k = r * (.62 + q() * .55);
    out.push([Math.cos(a) * k, Math.sin(a) * k * sq, 1]);
  }
  return out;
}
function rock(ctx, x, y, r, rot, seed, c) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  const pts = rockPts(seed, r, 6 + (seed % 4), .78);
  const p = poly(pts);
  fill(ctx, p, c.base);
  // facets
  const q = rng(seed + 7);
  const hub = [(q() - .5) * r * .5, (q() - .5) * r * .4];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const world = Math.atan2(my, mx) + rot;
    const lit = Math.cos(world - (c.ang === undefined ? -1.2 : c.ang));
    if (lit > .35) fill(ctx, poly([hub, a, b]), c.lit);
    else if (lit < -.3) fill(ctx, poly([hub, a, b]), c.dark);
  }
  const la = (c.ang === undefined ? -1.2 : c.ang) - rot;
  if (c.rim) crescent(ctx, p, c.rim, -Math.cos(la) * Math.max(2, r * .07), -Math.sin(la) * Math.max(2, r * .07));
  stroke(ctx, p, c.line || '#05060c', Math.max(1, r * .035));
  ctx.restore();
}

// anime billow smoke: cel-shaded cluster of circles
function billow(ctx, circles, c, lx = .6, ly = -.8) {
  // one lumpy silhouette, shaded in three flat tones by sliding copies of itself
  const union = new Path2D(), ragged = [];
  let size = 0;
  circles.forEach(([x, y, r], i) => {
    union.moveTo(x + r, y); union.arc(x, y, r, 0, TAU);
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU + i * 2.3, rr = r * (.2 + hash(i * 7 + k) * .24);
      const bx = x + Math.cos(a) * r * .88, by = y + Math.sin(a) * r * .88;
      union.moveTo(bx + rr, by); union.arc(bx, by, rr, 0, TAU);
    }
    size += r;
    ragged.push([x, y, r]);
  });
  const d = size / Math.max(1, circles.length);
  const shifted = k => { const p = new Path2D(); p.addPath(union, new DOMMatrix([1, 0, 0, 1, -lx * k, -ly * k])); return p; };
  fill(ctx, union, c.lit);
  clipped(ctx, union, () => {
    fill(ctx, shifted(d * .2), c.mid);
    fill(ctx, shifted(d * .85), c.dark);
    // curls of shadow and light that turn the lumps into volume
    ragged.forEach(([x, y, r], i) => {
      if (i % 3) return;
      const a0 = Math.atan2(ly, lx);
      const arcPts = (rad, from, to) => Array.from({ length: 9 }, (_, k) => {
        const a = lerp(from, to, k / 8);
        return [x + Math.cos(a) * rad, y + Math.sin(a) * rad];
      });
      brush(ctx, arcPts(r * .94, a0 - 1.25, a0 + .75), r * .16, c.lit, .35, .5);
      brush(ctx, arcPts(r * .7, a0 + 1.5, a0 + 3.5), r * .22, c.dark, .35, .5);
    });
  });
}

function radialLines(ctx, cx, cy, o) {
  const r = rng(o.seed || 1);
  ctx.fillStyle = o.color;
  for (let i = 0; i < o.n; i++) {
    const a = r() * TAU, wdt = (o.w || .012) * (.25 + r() * r() * 1.6);
    const r0 = o.r0 * (.8 + r() * .7), r1 = o.r1 || 2400;
    const p = new Path2D();
    p.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    p.lineTo(cx + Math.cos(a - wdt) * r1, cy + Math.sin(a - wdt) * r1);
    p.lineTo(cx + Math.cos(a + wdt) * r1, cy + Math.sin(a + wdt) * r1);
    p.closePath();
    ctx.fill(p);
  }
}
function dirLines(ctx, ang, o) {
  const r = rng(o.seed || 1);
  const dx = Math.cos(ang), dy = Math.sin(ang);
  for (let i = 0; i < o.n; i++) {
    const off = (r() - .5) * 2400, span = 2800;
    const len = (o.len || 500) * (.35 + r() * 1.3);
    let s = ((r() * span + (o.t || 0) * (o.speed || 5000) * (.6 + r() * .8)) % span) - span / 2;
    const x = 960 + dx * s - dy * off, y = 540 + dy * s + dx * off;
    brush(ctx, [[x, y], [x - dx * len * .5, y - dy * len * .5], [x - dx * len, y - dy * len]],
      (o.w || 5) * (.3 + r() * 1.4), o.color, .1, .8);
  }
}

// flowing cloth ribbon (scarf, sash, paper streamers)
function ribbonPts(x, y, ang, len, t, o = {}) {
  const n = 28, spine = [];
  let px = x, py = y;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = ang + Math.sin(u * (o.freq || 7) - t * (o.speed || 9) + (o.phase || 0)) * (o.wave || .45) * (.2 + u)
      + fbm1(u * 3 - t * 2.2, o.seed || 2) * .35 * u + (o.droop || 0) * u * u;
    spine.push([px, py]);
    px += Math.cos(a) * len / n; py += Math.sin(a) * len / n;
  }
  return spine;
}
function ribbon(ctx, spine, w0, w1, c, t = 0, phase = 0) {
  const n = spine.length, A = [], B = [], tw = [];
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    const u = i / (n - 1);
    const twist = Math.cos(u * 8.5 - t * 7 + phase);
    const w = lerp(w0, w1, u) * (.3 + .7 * Math.abs(twist)) * .5;
    A.push([spine[i][0] - ty * w, spine[i][1] + tx * w]);
    B.push([spine[i][0] + ty * w, spine[i][1] - tx * w]);
    tw.push(twist);
  }
  // torn end
  const e = spine[n - 1], p = spine[n - 2];
  const ex = e[0] - p[0], ey = e[1] - p[1];
  const tail = [[e[0] - ex * .9, e[1] - ey * .9]];
  const outline = A.concat([[A[n - 1][0] + ex * 1.4, A[n - 1][1] + ey * 1.4]], tail,
    [[B[n - 1][0] + ex * .5, B[n - 1][1] + ey * .5]], B.slice().reverse());
  const path = poly(outline);
  fill(ctx, path, c.base);
  // cel folds: each run of twisted cloth becomes one slanted, pointed shape
  const lerpP = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
  const folds = (test, color, reach, slant) => {
    let i = 0;
    while (i < n) {
      if (!test(tw[i])) { i++; continue; }
      let j = i;
      while (j + 1 < n && test(tw[j + 1])) j++;
      const top = [], bot = [];
      for (let k = i; k <= j; k++) top.push(A[k]);
      for (let k = Math.min(n - 1, j + slant); k >= Math.min(n - 1, i + slant); k--) {
        const u = (k - i - slant) / Math.max(1, j - i);
        bot.push(lerpP(A[k], B[k], reach * (.55 + .45 * Math.sin(clamp(u) * Math.PI))));
      }
      if (top.length + bot.length > 2) fill(ctx, poly(top.concat(bot)), color);
      i = j + 1;
    }
  };
  ctx.save(); ctx.clip(path);
  folds(v => v < -.1, c.shadow, 1.15, 3);
  folds(v => v < -.72, rgba('#000000', .2), .55, 2);
  if (c.hi) folds(v => v > .55, c.hi, .52, 2);
  ink(ctx, spine.filter((_, k) => k % 4 === 0), Math.max(2, w0 * .06), rgba('#2a0008', .55), .2, .5);
  ctx.restore();
  stroke(ctx, path, c.line || '#12040a', c.lw || 2.5);
  if (c.rim) brush(ctx, A, Math.max(2, w0 * .09), c.rim, .1, .4);
}

// jagged ink burst (star of spikes) for impact drawings
function burst(ctx, cx, cy, o) {
  const r = rng(o.seed || 3), pts = [], n = o.n || 40;
  for (let i = 0; i < n; i++) {
    const a = (i + (r() - .5) * .8) / n * TAU + (o.rot || 0);
    const long = r() < (o.longP || .3);
    const R = o.r1 * (long ? 1 + r() * (o.ex || 1.4) : .55 + r() * .5);
    pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R * (o.sy || 1), 1]);
    const a2 = a + TAU / n * .5;
    const R2 = o.r0 * (.65 + r() * .7);
    pts.push([cx + Math.cos(a2) * R2, cy + Math.sin(a2) * R2 * (o.sy || 1), 1]);
  }
  ctx.fillStyle = o.color;
  ctx.fill(poly(pts));
}

// branching fracture lines (for molten cracks)
function crackTree(seed, x, y, ang, len, depth = 3) {
  const r = rng(seed), out = [];
  function grow(px, py, a, L, d, w) {
    const pts = [[px, py]];
    const n = 5;
    for (let i = 0; i < n; i++) {
      a += (r() - .5) * .95;
      px += Math.cos(a) * L / n; py += Math.sin(a) * L / n;
      pts.push([px, py]);
      if (d > 0 && r() < .36) grow(px, py, a + (r() < .5 ? -1 : 1) * (.5 + r() * .8), L * (.4 + r() * .25), d - 1, w * .58);
    }
    out.push({ pts, w });
  }
  grow(x, y, ang, len, depth, 1);
  return out;
}
function drawCracks(base, emit, cracks, w, glowAmt = 1, pal = ['#ff3a0a', '#ffb13d', '#fff1c0']) {
  for (const c of cracks) {
    brush(base, c.pts, w * c.w * 1.9, '#160407', .02, .6);
    brush(base, c.pts, w * c.w, mix('#6b1004', pal[0], glowAmt), .02, .6);
    brush(base, c.pts, w * c.w * .42, mix('#a82a06', pal[1], glowAmt), .02, .6);
    if (emit) {
      brush(emit, c.pts, w * c.w * 1.1, rgba(pal[0], .75 * glowAmt), .02, .6);
      brush(emit, c.pts, w * c.w * .35, rgba(pal[2], .8 * glowAmt), .02, .6);
    }
  }
}
function newCanvas(w = W, h = H) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
