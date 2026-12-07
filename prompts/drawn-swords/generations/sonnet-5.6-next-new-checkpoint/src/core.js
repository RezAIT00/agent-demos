// Drawn Swords - core math, noise, curves and brush primitives. No libraries.
'use strict';
const W = 1920, H = 1080, FPS = 24, NF = 1440;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const sstep = (a, b, x) => smooth((x - a) / (b - a));
const E = {
  lin: (t) => t,
  in2: (t) => t * t,
  in3: (t) => t * t * t,
  in4: (t) => t * t * t * t,
  out2: (t) => 1 - (1 - t) * (1 - t),
  out3: (t) => 1 - Math.pow(1 - t, 3),
  out5: (t) => 1 - Math.pow(1 - t, 5),
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  io2: (t) => t * t * (3 - 2 * t),
  back: (t) => { const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  elas: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -8 * t) * Math.sin((t * 8 - 0.75) * (TAU / 3)) + 1),
  hold: (t) => (t < 1 ? 0 : 1),
  snap: (t) => (t > 0 ? 1 : 0),
};

function hash(n) {
  let x = (n | 0) ^ 0x5bd1e995;
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}
const hash2 = (a, b) => hash(Math.imul(a | 0, 73856093) ^ Math.imul((b | 0) + 7, 19349663));
function RNG(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function vnoise(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  return lerp(hash2(i, seed), hash2(i + 1, seed), f * f * (3 - 2 * f)) * 2 - 1;
}
function vnoise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(seed + 1, 1442695041));
  return lerp(lerp(h(ix, iy), h(ix + 1, iy), u), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), u), w) * 2 - 1;
}
function fbm(x, y, seed = 0, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise2(x * f, y * f, seed + i * 17); a *= 0.5; f *= 2.03; }
  return s;
}

// ---------- vectors ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const len = (a) => Math.hypot(a[0], a[1]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const norm = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const perp = (a) => [-a[1], a[0]];
const rot = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
const at = (o, a, r) => [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r];

// ---------- affine matrices [a,b,c,d,e,f] ----------
const M = {
  id: () => [1, 0, 0, 1, 0, 0],
  mul: (m, n) => [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ],
  tr: (x, y) => [1, 0, 0, 1, x, y],
  sc: (x, y = x) => [x, 0, 0, y, 0, 0],
  rot: (a) => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0],
  chain: (...ms) => ms.reduce(M.mul),
  ap: (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]],
  scaleOf: (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])),
  flip: (m) => (m[0] * m[3] - m[1] * m[2]) < 0,
};
const tx = (m, pts) => pts.map((p) => { const q = M.ap(m, p); if (p[2]) q[2] = 1; return q; });

// ---------- curves ----------
// Catmull-Rom through control points; a point with p[2] = 1 is a sharp corner.
function spline(pts, closed = false, step = 6) {
  const n = pts.length, out = [];
  if (n < 2) return pts.slice();
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p1 = pts[i], p2 = pts[(i + 1) % n];
    let p0 = closed || i > 0 ? pts[(i - 1 + n) % n] : p1;
    let p3 = closed || i + 2 < n ? pts[(i + 2) % n] : p2;
    if (p1[2]) p0 = p1;
    if (p2[2]) p3 = p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.min(40, Math.ceil(L / step)));
    for (let j = 0; j < k; j++) {
      const t = j / k, u = 1 - t;
      const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      out.push([a * p1[0] + b * c1x + c * c2x + d * p2[0], a * p1[1] + b * c1y + c * c2y + d * p2[1]]);
    }
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}
function bez(p0, p1, p2, p3, n = 24) {
  const out = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n, u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return out;
}
function quad(p0, p1, p2, n = 16) {
  const out = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n, u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
  return out;
}
function ellipsePts(c, rx, ry, a = 0, n = 32, a0 = 0, a1 = TAU) {
  const out = [];
  const full = Math.abs(a1 - a0 - TAU) < 1e-6;
  const m = full ? n : n + 1;
  for (let i = 0; i < m; i++) {
    const t = a0 + ((a1 - a0) * i) / n;
    const x = Math.cos(t) * rx, y = Math.sin(t) * ry;
    out.push([c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)]);
  }
  return out;
}
function area(poly) {
  let s = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n];
    s += p[0] * q[1] - q[0] * p[1];
  }
  return s / 2;
}
function bbox(poly) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of poly) {
    if (p[0] < x0) x0 = p[0];
    if (p[0] > x1) x1 = p[0];
    if (p[1] < y0) y0 = p[1];
    if (p[1] > y1) y1 = p[1];
  }
  return [x0, y0, x1 - x0, y1 - y0];
}
// Smooth hand wobble along a polyline (line boil). Continuous for closed shapes.
function boil(poly, seed, amp, freq = 0.035, closed = true) {
  if (!amp) return poly;
  const n = poly.length, out = new Array(n);
  let s = 0;
  const S = new Array(n);
  for (let i = 0; i < n; i++) { if (i) s += dist(poly[i], poly[i - 1]); S[i] = s; }
  const total = s + (closed ? dist(poly[n - 1], poly[0]) : 0) || 1;
  const R = (total * freq) / TAU;
  for (let i = 0; i < n; i++) {
    let dx, dy;
    if (closed) {
      const th = (S[i] / total) * TAU;
      dx = vnoise2(Math.cos(th) * R + 3.1, Math.sin(th) * R, seed);
      dy = vnoise2(Math.cos(th) * R + 11.7, Math.sin(th) * R, seed + 5);
    } else {
      dx = vnoise(S[i] * freq, seed);
      dy = vnoise(S[i] * freq, seed + 5);
    }
    out[i] = [poly[i][0] + dx * amp, poly[i][1] + dy * amp];
  }
  return out;
}

// ---------- drawing ----------
function trace(g, poly, close = true) {
  g.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0], poly[i][1]);
  if (close) g.closePath();
}
function pathOf(poly, close = true) {
  const p = new Path2D();
  p.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) p.lineTo(poly[i][0], poly[i][1]);
  if (close) p.closePath();
  return p;
}
function fill(g, poly, style, alpha = 1) {
  if (poly.length < 3) return;
  const a = g.globalAlpha;
  g.globalAlpha = a * alpha;
  g.fillStyle = style;
  g.beginPath();
  trace(g, poly, true);
  g.fill();
  g.globalAlpha = a;
}
function line(g, poly, width, style, close = false, alpha = 1) {
  if (poly.length < 2) return;
  const a = g.globalAlpha;
  g.globalAlpha = a * alpha;
  g.strokeStyle = style;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  trace(g, poly, close);
  g.stroke();
  g.globalAlpha = a;
}
// Tapered brush stroke along a polyline: filled ribbon, width = wf(u in 0..1).
function brush(g, poly, wf, style, alpha = 1) {
  const n = poly.length;
  if (n < 2) return;
  let total = 0;
  const S = [0];
  for (let i = 1; i < n; i++) { total += dist(poly[i], poly[i - 1]); S.push(total); }
  total = total || 1;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = poly[Math.max(0, i - 1)], b = poly[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    const w = Math.max(0, typeof wf === 'function' ? wf(S[i] / total) : wf) / 2;
    L.push([poly[i][0] - dy * w, poly[i][1] + dx * w]);
    R.push([poly[i][0] + dy * w, poly[i][1] - dx * w]);
  }
  const al = g.globalAlpha;
  g.globalAlpha = al * alpha;
  g.fillStyle = style;
  g.beginPath();
  g.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) g.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
  g.closePath();
  g.fill();
  g.globalAlpha = al;
}
const taper = (w, a = 0.15, b = 0.15) => (u) => w * Math.min(1, u / a + 0.12, (1 - u) / b + 0.12);
const swell = (w) => (u) => w * Math.pow(Math.sin(Math.PI * clamp(u * 0.94 + 0.03)), 0.7);

// Variable-weight contour of a closed shape: heavier away from the light, with pen pressure.
function contour(g, poly, w, color, opt = {}) {
  const n = poly.length;
  if (n < 3 || w <= 0) return;
  const lx = opt.lx ?? -0.55, ly = opt.ly ?? -0.83;
  const weight = opt.weight ?? 0.55, press = opt.press ?? 0.3, seed = opt.seed ?? 1;
  const sgn = area(poly) > 0 ? 1 : -1;
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const k = opt.chunk ?? 3;
  let s = 0;
  for (let i = 0; i < n; i += k) {
    const a = poly[i], mid = poly[(i + (k >> 1) + 1) % n], b = poly[(i + k) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    s += l;
    const nx = (dy / l) * sgn, ny = (-dx / l) * sgn;
    const away = -(nx * lx + ny * ly);
    let ww = w * (1 + weight * away) * (1 + press * vnoise(s * 0.02 + mid[0] * 0.003, seed));
    g.lineWidth = Math.max(0.35, ww);
    g.beginPath();
    g.moveTo(a[0], a[1]);
    for (let j = 1; j <= k; j++) { const p = poly[(i + j) % n]; g.lineTo(p[0], p[1]); }
    g.stroke();
  }
}

// ---------- colour ----------
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const hex2 = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
const toHex = (c) => '#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2]);
function cmix(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return toHex([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]);
}
const rgba = (h, a) => { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

function lingrad(g, p0, p1, stops) {
  const gr = g.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}
function radgrad(g, c, r0, r1, stops, c1 = c) {
  const gr = g.createRadialGradient(c[0], c[1], Math.max(0, r0), c1[0], c1[1], Math.max(0.001, r1));
  for (const [o, col] of stops) gr.addColorStop(o, col);
  return gr;
}
function circle(g, c, r, style, alpha = 1) {
  if (r <= 0) return;
  const a = g.globalAlpha;
  g.globalAlpha = a * alpha;
  g.fillStyle = style;
  g.beginPath();
  g.arc(c[0], c[1], r, 0, TAU);
  g.fill();
  g.globalAlpha = a;
}
function glow(g, c, r, color, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha *= alpha;
  g.fillStyle = radgrad(g, c, 0, r, [[0, rgba(color, 1)], [0.25, rgba(color, 0.45)], [1, rgba(color, 0)]]);
  g.fillRect(c[0] - r, c[1] - r, r * 2, r * 2);
  g.restore();
}
function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
const memo = new Map();
function cached(key, fn) {
  let v = memo.get(key);
  if (v === undefined) { v = fn(); memo.set(key, v); }
  return v;
}
