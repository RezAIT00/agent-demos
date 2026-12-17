// ---------- small maths kit: vectors, matrices (column-major), easing, seeded random
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const lin = (a, b, x) => clamp((x - a) / (b - a));
const easeOut = (x, p = 3) => 1 - Math.pow(1 - clamp(x), p), easeIn = (x, p = 3) => Math.pow(clamp(x), p);
const easeIO = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const backOut = (x, s = 1.70158) => { x = clamp(x) - 1; return x * x * ((s + 1) * x + s) + 1; };
const spring = (t, f = 3, z = 6) => t <= 0 ? 0 : 1 - Math.exp(-z * t) * Math.cos(TAU * f * t);
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash1 = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)],
};
// quaternions [x,y,z,w]
const Qt = {
  id: () => [0, 0, 0, 1],
  axis: (a, r) => { a = V.norm(a); const s = Math.sin(r / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(r / 2)]; },
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  rot: (q, v) => { const t = V.mul(V.cross(q, v), 2); return V.add(V.mad(v, t, q[3]), V.cross(q, t)); },
  eul: (x, y, z) => Qt.mul(Qt.mul(Qt.axis([0, 1, 0], y), Qt.axis([1, 0, 0], x)), Qt.axis([0, 0, 1], z)),
  basis: (x, y, z) => { // from orthonormal columns
    const t = x[0] + y[1] + z[2]; let q;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
    else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
    else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
    else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
    return q;
  },
  slerp: (a, b, k) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(v => -v); d = -d; } if (d > .9995) { const r = a.map((v, i) => mix(v, b[i], k)), l = Math.hypot(...r); return r.map(v => v / l); } const th = Math.acos(d), s = Math.sin(th), p = Math.sin((1 - k) * th) / s, q = Math.sin(k * th) / s; return a.map((v, i) => v * p + b[i] * q); },
};
const M4 = {
  mul: (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp: (fovy, asp, n) => { const f = 1 / Math.tan(fovy / 2); return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, 0, -1, 0, 0, n, 0]); }, // reverse-z, infinite far
  ortho: (w, h, n, f) => new Float32Array([2 / w, 0, 0, 0, 0, 2 / h, 0, 0, 0, 0, 1 / (f - n), 0, 0, 0, f / (f - n), 1]),
  view: (e, x, y, z) => new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]),
  inv: m => { const a = m, o = new Float64Array(16), b = []; for (let i = 0; i < 4; i++) { b.push([a[i], a[4 + i], a[8 + i], a[12 + i], i == 0 ? 1 : 0, i == 1 ? 1 : 0, i == 2 ? 1 : 0, i == 3 ? 1 : 0]); }
    for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(b[r][i]) > Math.abs(b[p][i])) p = r; [b[i], b[p]] = [b[p], b[i]]; const d = b[i][i]; for (let c = 0; c < 8; c++) b[i][c] /= d; for (let r = 0; r < 4; r++) if (r != i) { const f = b[r][i]; for (let c = 0; c < 8; c++) b[r][c] -= f * b[i][c]; } }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = b[r][4 + c]; return new Float32Array(o); },
};
// value noise used on the CPU (terrain bake, camera shake)
const _P = (() => { const r = rng(77), p = new Uint8Array(512), v = new Float32Array(256); for (let i = 0; i < 256; i++) { p[i] = i; v[i] = r() * 2 - 1; } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 256; i++) p[i + 256] = p[i]; return { p, v }; })();
function gnoise(x, y) { // gradient noise, about -1..1
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, p = _P.p, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (ix, iy, dx, dy) => { const h = p[(p[ix & 255] + iy) & 255] * (TAU / 256); return Math.cos(h) * dx + Math.sin(h) * dy; };
  return 1.5 * mix(mix(g(X, Y, fx, fy), g(X + 1, Y, fx - 1, fy), u), mix(g(X, Y + 1, fx, fy - 1), g(X + 1, Y + 1, fx - 1, fy - 1), u), v);
}
const noise1 = (x, s = 0) => gnoise(x, s * 17.31 + .37);
