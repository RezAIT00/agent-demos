// The machine's blueprint. Physics colliders and rendered meshes are both built from these numbers.
import { DEG, TAU, add, sub, mul, mad, cross, norm, dot, polar, radialDir, tangentDir, freqOf, makePath, clamp } from './math.js';

export const BALL_R = 0.028;
export const HEAVY_R = 0.062;
export const ballMass = (r) => 7850 * (4 / 3) * Math.PI * r * r * r;

export const T_BOX = 0, T_DISC = 1, T_CAP = 2, T_NET = 3;

// e = restitution, mu = Coulomb friction, tau = compliant contact duration in s (0 = hard impulse contact).
export const MAT = {
  rosewood: { name: 'rosewood', e: 0.56, mu: 0.22, tau: 0.0028 },
  glock: { name: 'glock', e: 0.66, mu: 0.16, tau: 0.0016 },
  // a tensioned head under a 0.72 kg steel ball behaves like a ~10 kN/m spring: tens of milliseconds, centimetres deep
  tom: { name: 'tom', e: 0.62, mu: 0.30, tau: 0.023 },
  snare: { name: 'snare', e: 0.56, mu: 0.28, tau: 0.019 },
  kick: { name: 'kick', e: 0.40, mu: 0.35, tau: 0.027 },
  cymbal: { name: 'cymbal', e: 0.52, mu: 0.15, tau: 0.0022 },
  bell: { name: 'bell', e: 0.50, mu: 0.14, tau: 0.0018 },
  tongue: { name: 'tongue', e: 0.50, mu: 0.20, tau: 0.0030 },
  gong: { name: 'gong', e: 0.40, mu: 0.20, tau: 0.0075 },
  string: { name: 'string', e: 0.12, mu: 0.0, tau: 0 },
  shell: { name: 'shell', e: 0.42, mu: 0.30, tau: 0 },
  brass: { name: 'brass', e: 0.55, mu: 0.18, tau: 0 },
  rail: { name: 'rail', e: 0.50, mu: 0.15, tau: 0 },
  net: { name: 'net', e: 0.08, mu: 0.42, tau: 0 },
  floor: { name: 'floor', e: 0.34, mu: 0.45, tau: 0 },
};

// ---------------------------------------------------------------- turret
export const TURRET = {
  N: 24, pivotR: 0.345, pivotY: 1.50, barrelL: 0.25,
  yawMax: 22.5 * DEG, pitchMin: -10 * DEG, pitchMax: 76 * DEG,
};
const SPIN = [[-6, 0], [0, 0], [2, 0.05], [5, 0.13], [15, 0.13], [16, 0.28], [30, 0.28], [32.5, 0.9], [35.6, 2.3], [36.8, 2.3], [37.5, 0.5], [40, 0.28], [44, 0.0], [60, 0]];
export function turretOmega(t) {
  for (let i = 1; i < SPIN.length; i++) if (t < SPIN[i][0]) {
    const [t0, w0] = SPIN[i - 1], [t1, w1] = SPIN[i];
    return w0 + (w1 - w0) * clamp((t - t0) / (t1 - t0), 0, 1);
  }
  return 0;
}
export function turretTheta(t) {
  let th = 0;
  for (let i = 1; i < SPIN.length; i++) {
    const [t0, w0] = SPIN[i - 1], [t1, w1] = SPIN[i];
    if (t <= t0) break;
    const u = Math.min(t, t1) - t0;
    th += w0 * u + 0.5 * (w1 - w0) * u * u / (t1 - t0);
  }
  return th;
}
export const tubeAz = (i, t) => turretTheta(t) + (i * TAU) / TURRET.N;
export function tubePivot(az) { return [TURRET.pivotR * Math.sin(az), TURRET.pivotY, TURRET.pivotR * Math.cos(az)]; }
export function aimVec(yaw, pitch) { const c = Math.cos(pitch); return [c * Math.sin(yaw), Math.sin(pitch), c * Math.cos(yaw)]; }

// The heavy "gong cannon" sits on the static collar between the tube ring and the hopper.
export const MORTAR = { pivot: polar(0.26, 178, 1.875), barrelL: 0.40 };

// ---------------------------------------------------------------- hopper, sump, elevator
export const HOPPER = { cx: 0, cz: 0, y0: 2.035, k: 0.88, R: 0.335, top: 2.56 };
const ELEV_AZ = 205;
const ELEV_UP = polar(0.655, ELEV_AZ, 0);
const ELEV_DOWN = polar(0.80, ELEV_AZ, 0);
export const ELEV = {
  az: ELEV_AZ, up: ELEV_UP, down: ELEV_DOWN, yBot: 0.205, yTop: 2.66,
  speed: 1.15, spacing: 0.105, chute: 0.42,
};
export const SUMP = { cx: ELEV_UP[0], cz: ELEV_UP[2], y0: 0.162, k: 0.34, R: 0.215, top: 0.42 };

// ---------------------------------------------------------------- catch nets (curved bowls in stage-polar space)
function net(id, rc, psi, halfR, halfPsi, yRim, yThroat, extra = {}) {
  return { id, rc, psi: psi * DEG, psiDeg: psi, halfR, halfPsi: halfPsi * DEG, yRim, yThroat, throatR: 0.062, ...extra };
}
export const NETS = [
  net('marimba', 2.96, 0, 0.86, 24.5, 0.64, 0.47, { side: -1, lane: 0.98 }),
  net('toms', 2.92, -62, 0.88, 33, 0.64, 0.47, { side: -1, lane: 1.07 }),
  net('drums', 3.02, -113.5, 0.96, 20.5, 0.64, 0.47, { side: -1, lane: 1.16 }),
  net('kick', 1.58, -139, 0.42, 16, 0.40, 0.31, { side: -1, lane: 1.25 }),
  net('zither', 2.66, 40.8, 0.92, 16.6, 0.64, 0.47, { side: 1, lane: 0.98 }),
  net('bells', 1.80, 116, 0.68, 27, 0.62, 0.46, { side: 1, lane: 1.07 }),
  net('crash2', 3.14, 152, 0.88, 13, 0.64, 0.47, { side: 1, lane: 1.16 }),
  net('gong', 2.26, 178, 0.56, 12, 0.55, 0.44, { side: 1, lane: 1.38, heavy: true, throatR: 0.1 }),
];
export function netRho(n, x, z) {
  const r = Math.sqrt(x * x + z * z);
  let d = Math.atan2(x, z) - n.psi;
  if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
  const u = (r - n.rc) / n.halfR, v = d / n.halfPsi;
  const au = Math.abs(u), av = Math.abs(v);
  return Math.cbrt(au * au * au + av * av * av);
}
export const netProfile = (n, rho) => n.yThroat + (n.yRim - n.yThroat) * (0.38 * rho + 0.62 * rho * rho);
export const netHeight = (n, x, z) => netProfile(n, netRho(n, x, z));
// Point on a net's surface from its normalised (u: radial, v: azimuthal) coordinates.
export function netPoint(n, u, v) {
  const r = n.rc + u * n.halfR, a = n.psi + v * n.halfPsi;
  const rho = Math.cbrt(Math.abs(u) ** 3 + Math.abs(v) ** 3);
  return [r * Math.sin(a), netProfile(n, rho), r * Math.cos(a)];
}

// ---------------------------------------------------------------- return rails
function railPoints(n) {
  const s = n.side, pd = n.psiDeg;
  const throat = polar(n.rc, pd, n.yThroat - 0.012);
  const target = s > 0 ? ELEV_AZ : ELEV_AZ - 360;
  const pts = [throat, [throat[0], throat[1] - 0.04, throat[2]]];
  if (n.id === 'kick') {
    pts.push(polar(1.55, pd - 3.5, 0.272), polar(1.33, pd - 8, 0.268), polar(1.12, -149, 0.264), ...sumpEntry(220));
    return pts;
  }
  const hr = 0.088, hc = n.rc - hr;
  const H = polar(hc, pd, 0);
  const y0 = throat[1] - 0.045, y1 = 0.292;
  for (let i = 1; i <= 18; i++) {
    const f = i / 18;
    const a = pd - s * 540 * f;
    const d = radialDir(a);
    pts.push([H[0] + hr * d[0], y0 + (y1 - y0) * f, H[2] + hr * d[2]]);
  }
  if (n.heavy) {
    pts.push(polar(1.82, pd + 6, 0.282), polar(1.50, pd + 13, 0.272), polar(1.40, pd + 21, 0.262), polar(1.38, pd + 27, 0.258));
    return pts;
  }
  const lane = n.lane;
  // leave the spiral along its own tangent and bend gently inward, so the spline never doubles back
  const inner = n.rc - 2 * hr;
  const end = pts[pts.length - 1], tg = mul(tangentDir(pd), s), rad = radialDir(pd);
  const ease = (along, inward, y) => [end[0] + tg[0] * along - rad[0] * inward, y, end[2] + tg[2] * along - rad[2] * inward];
  pts.push(ease(0.075, 0.018, 0.2915), ease(0.14, 0.072, 0.2908), ease(0.185, 0.16, 0.29));
  pts.push(polar(lerpN(inner, lane, 0.5), pd + s * 9.5, 0.2885), polar(lerpN(inner, lane, 0.87), pd + s * 14, 0.286), polar(lane, pd + s * 19.5, 0.2845));
  const li = Math.round((lane - 0.98) / 0.09);
  // each lane peels off its ring before it reaches its own entry on the rim; inner lanes peel off first
  const from = pd + s * 18, to = target - s * (s < 0 ? [39, 29, 23][li] ?? 21 : [38, 29, 21][li] ?? 21);
  const span = (to - from) * s;
  if (span > 6) {
    const m = Math.ceil(span / 9);
    for (let i = 1; i <= m; i++) pts.push(polar(lane, from + s * span * (i / m), 0.2845 - 0.0165 * (i / m)));
  }
  // every rail meets the sump rim at its own place: inner lanes swing furthest round the bowl
  pts.push(...sumpEntry(s < 0 ? 288 - 23 * li : 122 + 26 * li));
  return pts;
}
function sumpEntry(beta) {
  const S = polar(0.655, 205, 0), d = radialDir(beta);
  return [[S[0] + d[0] * 0.315, 0.264, S[2] + d[2] * 0.315], [S[0] + d[0] * 0.188, 0.262, S[2] + d[2] * 0.188]];
}
function lerpN(a, b, t) { return a + (b - a) * t; }
export const RAILS = NETS.map((n) => ({ net: n.id, path: makePath(railPoints(n), 0.012), heavy: !!n.heavy }));

// ---------------------------------------------------------------- tuned instruments
export const colliders = [];
export const elements = [];
export const elementByKey = new Map();
export const pendulums = [];

function addCollider(c) {
  c.id = colliders.length;
  if (c.pend === undefined) c.pend = -1;
  colliders.push(c);
  return c.id;
}
function addElement(el) {
  el.index = elements.length;
  elements.push(el);
  elementByKey.set(el.key, el);
  return el;
}
const box = (name, c, ax, ay, az, h, mat, extra = {}) => addCollider({ name, type: T_BOX, c, ax, ay, az, h, mat, ...extra });
const disc = (name, c, n, R, hh, mat, extra = {}) => addCollider({ name, type: T_DISC, c, n, R, hh, mat, ...extra });
const cap = (name, a, b, rr, mat, extra = {}) => addCollider({ name, type: T_CAP, a, b, rr, mat, ...extra });

function addPendulum(p) { p.id = pendulums.length; pendulums.push(p); return p.id; }
// Small-angle displacement of a rigidly attached point for pendulum angles (a, b).
export function pendMove(P, p, a, b) {
  if (!P) return p;
  const d = sub(p, P.pivot);
  const u = cross(P.axes[0], d), v = cross(P.axes[1], d);
  return [p[0] + a * u[0] + b * v[0], p[1] + a * u[1] + b * v[1], p[2] + a * u[2] + b * v[2]];
}
export function pendRotate(P, n, a, b) {
  const u = cross(P.axes[0], n), v = cross(P.axes[1], n);
  return norm([n[0] + a * u[0] + b * v[0], n[1] + a * u[1] + b * v[1], n[2] + a * u[2] + b * v[2]]);
}

const tiltNormal = (psi, deg) => { const r = radialDir(psi); return norm([r[0] * Math.sin(deg * DEG), Math.cos(deg * DEG), r[2] * Math.sin(deg * DEG)]); };

function boxElement(key, inst, pitch, colId, extra) {
  const c = colliders[colId];
  return addElement({
    key, inst, pitch, freq: freqOf(pitch), coll: colId, ...extra,
    strike(u, v, r) {
      const top = mad(mad(mad(c.c, c.ay, c.h[1]), c.ax, u * 2 * c.h[0]), c.az, v * 2 * c.h[2]);
      return { C: mad(top, c.ay, r), n: c.ay, P: top };
    },
    local(p) { const d = sub(p, c.c); return [dot(d, c.ax) / (2 * c.h[0]), dot(d, c.az) / (2 * c.h[2])]; },
  });
}

// ---- marimba: rosewood bars, length from free-bar theory with the tuning arch factor
export const MARIMBA_NOTES = ['D4', 'E4', 'F4', 'G4', 'A4', 'Bb4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'Bb5', 'C6', 'D6'];
export function barLength(f, h, cs, arch) { return Math.sqrt((arch * 22.373 * h * cs) / (TAU * f * Math.sqrt(12))); }
export const MARIMBA = { r: 1.70, y: 0.985, tilt: 15, step: 2.87, thick: 0.022, width: 0.064 };
MARIMBA_NOTES.forEach((pn, i) => {
  const psi = (i - (MARIMBA_NOTES.length - 1) / 2) * MARIMBA.step;
  const f = freqOf(pn);
  const L = barLength(f, MARIMBA.thick, 4000, 0.45);
  const ay = tiltNormal(psi, MARIMBA.tilt);
  const az = tangentDir(psi);
  const ax = norm(cross(ay, az));
  const top = polar(MARIMBA.r, psi, MARIMBA.y);
  const c = mad(top, ay, -MARIMBA.thick / 2);
  const id = box('mar:' + pn, c, ax, ay, az, [L / 2, MARIMBA.thick / 2, MARIMBA.width / 2], MAT.rosewood, { tuned: true });
  const resL = 343 / (4 * f) - 0.61 * 0.031;
  boxElement('mar:' + pn, 'marimba', pn, id, { L, psi, resL, barIndex: i });
  const rt = mad(c, ay, -0.05);
  cap('res:' + pn, [rt[0], rt[1] - 0.012, rt[2]], [rt[0], rt[1] - 0.012 - resL, rt[2]], 0.025, MAT.shell, { group: 'resonator' });
});
// frame beams under the nodal points (22.4 % in from each end)
export const marimbaBeams = [[], []];
for (let i = 0; i < MARIMBA_NOTES.length; i++) {
  const el = elementByKey.get('mar:' + MARIMBA_NOTES[i]);
  const c = colliders[el.coll];
  for (let s = 0; s < 2; s++) marimbaBeams[s].push(mad(mad(c.c, c.ax, (s ? 1 : -1) * 0.276 * el.L), c.ay, -0.036));
}
marimbaBeams.forEach((pts) => { for (let i = 0; i + 1 < pts.length; i++) cap('mframe', pts[i], pts[i + 1], 0.011, MAT.shell); });

// ---- drums: head disc + shell cylinder
export const drums = [];
function drum(key, inst, pitch, freq, r, psi, y, diam, n, depth, mat) {
  const c = polar(r, psi, y);
  const R = diam / 2;
  const head = disc(key, c, n, R, 0.004, mat, { tuned: true });
  disc(key + ':shell', mad(c, n, -(0.052 + depth / 2)), n, R + 0.008, depth / 2, MAT.shell);
  const e1 = norm(cross([0, 1, 0], n));
  const e2 = norm(cross(n, e1));
  const el = addElement({
    key, inst, pitch, freq, coll: head, c, n, R, depth, e1, e2, psi,
    strike(u, v, rb) { const P = mad(mad(mad(c, n, 0.004), e1, u * R), e2, v * R); return { C: mad(P, n, rb), n, P }; },
    local(p) { const d = sub(p, c); return [dot(d, e1) / R, dot(d, e2) / R]; },
  });
  drums.push(el);
  return el;
}
const TOM_NOTES = [['F2', 0.37], ['G2', 0.35], ['A2', 0.33], ['Bb2', 0.31], ['C3', 0.29], ['D3', 0.275]];
TOM_NOTES.forEach(([pn, d], i) => {
  const psi = -90 + i * 11;
  drum('tom:' + pn, 'tom', pn, freqOf(pn), 1.74, psi, 0.95, d, tiltNormal(psi, 12), 0.20 + d * 0.15, MAT.tom);
});
drum('snare', 'snare', 'F#3', 185, 1.74, -108, 1.04, 0.35, tiltNormal(-108, 13), 0.12, MAT.snare);
{
  const rd = radialDir(-134);
  drum('kick', 'kick', 'A1', 55, 1.96, -134, 0.67, 0.56, norm([-rd[0], 0.13, -rd[2]]), 0.30, MAT.kick);
}

// ---- cymbals on rocking stands
export const cymbals = [];
function cymbal(key, inst, r, psi, y, R, tilt, I, omega, gamma, freq) {
  const c = polar(r, psi, y);
  const n = tiltNormal(psi, tilt);
  const w1 = tangentDir(psi);
  const w2 = norm(cross(w1, n));
  const pend = addPendulum({ pivot: c, axes: [w1, w2], I: [I, I], omega: [omega, omega * 1.07], gamma: [gamma, gamma], kind: 'cymbal', key });
  const id = disc(key, c, n, R, 0.004, MAT.cymbal, { tuned: true, pend });
  const e1 = w1, e2 = norm(cross(n, e1));
  const el = addElement({
    key, inst, pitch: null, freq, coll: id, c, n, R, e1, e2, psi, pend,
    strike(u, v, rb, a = 0, b = 0) {
      const P0 = mad(mad(mad(c, n, 0.004), e1, u * R), e2, v * R);
      const P = pendMove(pendulums[pend], P0, a, b), nn = pendRotate(pendulums[pend], n, a, b);
      return { C: mad(P, nn, rb), n: nn, P };
    },
    local(p) { const d = sub(p, c); return [dot(d, e1) / R, dot(d, e2) / R]; },
  });
  cymbals.push(el);
  cap(key + ':stand', [c[0], 0.0, c[2]], [c[0], c[1] - 0.085, c[2]], 0.013, MAT.brass);
  return el;
}
cymbal('hat', 'hat', 2.18, -99.5, 1.24, 0.17, 12, 0.065, 31, 3.4, 420);
cymbal('crash1', 'crash', 2.12, -122, 1.70, 0.235, 12, 0.13, 22, 1.15, 190);
cymbal('crash2', 'crash', 2.10, 150, 1.74, 0.255, 12, 0.14, 21, 1.1, 165);

// ---- tubular bells on cords
export const BELLS = { r: 2.28, notes: ['D4', 'F4', 'G4', 'A4', 'C5', 'D5', 'E5', 'F5'], psi0: 108.5, step: 4.55, yPivot: 2.66, cord: 0.27, rr: 0.022 };
BELLS.notes.forEach((pn, i) => {
  const psi = BELLS.psi0 + i * BELLS.step;
  const f = freqOf(pn);
  const L = 1.40 * Math.sqrt(freqOf('D4') / f);
  const pivot = polar(BELLS.r, psi, BELLS.yPivot);
  const top = [pivot[0], pivot[1] - BELLS.cord, pivot[2]];
  const bot = [pivot[0], top[1] - L, pivot[2]];
  const M = 2.2 * L;
  const dcm = BELLS.cord + L / 2;
  const I = M * (L * L / 12 + dcm * dcm);
  const w = Math.sqrt((9.81 * M * dcm) / I);
  const w1 = tangentDir(psi), w2 = radialDir(psi);
  const pend = addPendulum({ pivot, axes: [w1, w2], I: [I, I], omega: [w, w * 1.03], gamma: [0.2, 0.22], kind: 'bell', key: 'bell:' + pn });
  const id = cap('bell:' + pn, top, bot, BELLS.rr, MAT.bell, { tuned: true, pend });
  const toT = mul(radialDir(psi), -1);
  addElement({
    key: 'bell:' + pn, inst: 'bell', pitch: pn, freq: f, coll: id, L, psi, pend, top, bot,
    strike(u, v, rb, a = 0, b = 0) {
      const depth = BELLS.cord + 0.065 + u * 0.06;
      const A = pendMove(pendulums[pend], [pivot[0], pivot[1] - depth, pivot[2]], a, b);
      const side = norm(mad(toT, tangentDir(psi), v));
      return { C: mad(A, side, BELLS.rr + rb), n: side, P: mad(A, side, BELLS.rr) };
    },
    local(p) { return [(pivot[1] - p[1] - BELLS.cord) / L, 0]; },
  });
});
export const bellFrame = (() => {
  const a = BELLS.psi0 - 4.6, b = BELLS.psi0 + (BELLS.notes.length - 1) * BELLS.step + 4.6;
  const y = BELLS.yPivot + 0.035;
  const arc = [];
  for (let i = 0; i <= 10; i++) arc.push(polar(BELLS.r, a + ((b - a) * i) / 10, y));
  for (let i = 0; i < 10; i++) cap('bframe', arc[i], arc[i + 1], 0.022, MAT.brass);
  const posts = [[polar(BELLS.r + 0.03, a, 0), polar(BELLS.r + 0.03, a, y)], [polar(BELLS.r + 0.03, b, 0), polar(BELLS.r + 0.03, b, y)]];
  posts.forEach(([p, q]) => cap('bpost', p, q, 0.026, MAT.brass));
  return { arc, posts };
})();

// ---- zither: twelve taut strings; balls fall through the plane and pluck one on the way
export const ZITHER = { r: 2.25, psi: 40, y: 1.27, gap: 0.073, rs: 0.0014, notes: ['D4', 'F4', 'G4', 'A4', 'Bb4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'Bb5'] };
export const zitherStrings = [];
{
  const along = radialDir(ZITHER.psi), side = tangentDir(ZITHER.psi);
  const base = polar(ZITHER.r, ZITHER.psi, ZITHER.y);
  ZITHER.notes.forEach((pn, j) => {
    const f = freqOf(pn);
    const L = 0.60 * Math.pow(freqOf('D4') / f, 0.42);
    const off = (j - (ZITHER.notes.length - 1) / 2) * ZITHER.gap;
    const mid = mad(base, side, off);
    const a = mad(mid, along, -L / 2), b = mad(mid, along, L / 2);
    const id = cap('zith:' + pn, a, b, ZITHER.rs, MAT.string, { tuned: true, string: true });
    zitherStrings.push({ a, b, pitch: pn });
    addElement({
      key: 'zith:' + pn, inst: 'string', pitch: pn, freq: f, coll: id, a, b, L,
      strike(u, v, rb) {
        const Q = mad(mid, along, u * L);
        const R = rb + ZITHER.rs, lat = 0.0215 * (v < 0 ? -1 : 1);
        const h = Math.sqrt(R * R - lat * lat);
        return { C: [Q[0] + side[0] * lat, Q[1] + h, Q[2] + side[2] * lat], n: norm([side[0] * lat, h, side[2] * lat]), P: Q };
      },
      local(p) { return [dot(sub(p, mid), along) / L, 0]; },
    });
  });
}
export const zitherFrame = (() => {
  const along = radialDir(ZITHER.psi), side = tangentDir(ZITHER.psi);
  const S = zitherStrings;
  const ext = (s, d) => mad(s, along, d);
  const inner = [mad(ext(S[0].a, -0.025), side, -0.095), ...S.map((s) => ext(s.a, -0.025)), mad(ext(S[S.length - 1].a, -0.025), side, 0.095)];
  const outer = [mad(ext(S[0].b, 0.025), side, -0.095), ...S.map((s) => ext(s.b, 0.025)), mad(ext(S[S.length - 1].b, 0.025), side, 0.095)];
  for (const line of [inner, outer]) for (let i = 0; i + 1 < line.length; i++) cap('zframe', line[i], line[i + 1], 0.011, MAT.brass);
  const ends = [[inner[0], outer[0]], [inner[inner.length - 1], outer[outer.length - 1]]];
  ends.forEach(([p, q]) => cap('zframe', p, q, 0.014, MAT.brass));
  const posts = [inner[0], inner[inner.length - 1]].map((p) => [[p[0], 0, p[2]], [p[0], p[1] - 0.02, p[2]]]);
  posts.forEach(([p, q]) => cap('zpost', p, q, 0.015, MAT.brass));
  return { inner, outer, ends, posts };
})();

// ---- steel tongue drum
export const TONGUE = { r: 1.47, psi: 32.5, y: 0.87, R: 0.235, ring: 0.138, notes: ['D4', 'A4', 'F4', 'C5', 'G4', 'D5', 'A3', 'F5'] };
{
  const n = tiltNormal(TONGUE.psi, 7);
  const c = polar(TONGUE.r, TONGUE.psi, TONGUE.y);
  const id = disc('tongue', c, n, TONGUE.R, 0.010, MAT.tongue, { tuned: true });
  disc('tongue:body', mad(c, n, -0.083), n, TONGUE.R - 0.004, 0.072, MAT.shell);
  cap('tongue:stand', [c[0], 0, c[2]], [c[0], c[1] - 0.17, c[2]], 0.035, MAT.brass);
  const e1 = norm(cross([0, 1, 0], n)), e2 = norm(cross(n, e1));
  const centres = TONGUE.notes.map((_, i) => { const a = (i / TONGUE.notes.length) * TAU + 0.39; return [Math.cos(a) * TONGUE.ring, Math.sin(a) * TONGUE.ring, a]; });
  TONGUE.geo = { c, n, e1, e2, centres, coll: id };
  TONGUE.notes.forEach((pn, i) => {
    const [x, y, ang] = centres[i];
    addElement({
      key: 'tongue:' + pn, inst: 'tongue', pitch: pn, freq: freqOf(pn), coll: id, c, n, e1, e2, tx: x, ty: y, ang,
      strike(u, v, rb) { const P = mad(mad(mad(c, n, 0.010), e1, x + u * 0.05), e2, y + v * 0.05); return { C: mad(P, n, rb), n, P }; },
      local(p) { const d = sub(p, c); return [(dot(d, e1) - x) / 0.05, (dot(d, e2) - y) / 0.05]; },
    });
  });
}

// ---- the great gong
export const GONG = { r: 2.82, psi: 178, y: 1.70, R: 0.80, hang: 1.02 };
{
  const c = polar(GONG.r, GONG.psi, GONG.y);
  const rd = radialDir(GONG.psi);
  const n = [-rd[0], 0, -rd[2]];
  const pivot = [c[0], c[1] + GONG.hang, c[2]];
  const pend = addPendulum({ pivot, axes: [tangentDir(GONG.psi), rd], I: [74, 74], omega: [2.95, 3.05], gamma: [0.16, 0.18], kind: 'gong', key: 'gong' });
  const id = disc('gong', c, n, GONG.R, 0.014, MAT.gong, { tuned: true, pend });
  const e1 = norm(cross([0, 1, 0], n));
  GONG.geo = { c, n, e1, pivot, pend, coll: id };
  addElement({
    key: 'gong', inst: 'gong', pitch: 'D2', freq: freqOf('D2'), coll: id, c, n, R: GONG.R, e1, pend,
    strike(u, v, rb, a = 0, b = 0) {
      const P0 = mad(mad(mad(c, n, 0.014), e1, u * GONG.R), [0, 1, 0], v * GONG.R);
      const P = pendMove(pendulums[pend], P0, a, b), nn = pendRotate(pendulums[pend], n, a, b);
      return { C: mad(P, nn, rb), n: nn, P };
    },
    local(p) { const d = sub(p, c); return [dot(d, e1) / GONG.R, d[1] / GONG.R]; },
  });
  const t = tangentDir(GONG.psi);
  const back = polar(GONG.r + 0.06, GONG.psi, 0);
  const posts = [-1, 1].map((s) => { const p = mad(back, t, s * 0.96); return [[p[0], 0, p[2]], [p[0], 2.80, p[2]]]; });
  posts.forEach(([p, q]) => cap('gpost', p, q, 0.036, MAT.brass));
  GONG.frame = { posts, beam: [posts[0][1], posts[1][1]] };
  cap('gbeam', posts[0][1], posts[1][1], 0.04, MAT.brass);
}

// ---- spiral glockenspiel staircase (bar poses are solved from the simulation itself)
export const STAIR = {
  notes: ['D7', 'C7', 'Bb6', 'A6', 'G6', 'F6', 'E6', 'D6', 'C6', 'Bb5', 'A5', 'G5', 'F5', 'E5', 'D5'],
  r: 2.06, psi0: 58.5, psi1: 98.5, y0: 2.02, thick: 0.009, width: 0.062,
};
STAIR.waypoints = STAIR.notes.map((_, i) => polar(STAIR.r, STAIR.psi0 + ((STAIR.psi1 - STAIR.psi0) * i) / (STAIR.notes.length - 1), 0));
{
  const stepPsi = (STAIR.psi1 - STAIR.psi0) / (STAIR.notes.length - 1);
  STAIR.exit = polar(STAIR.r - 0.01, STAIR.psi1 + stepPsi * 1.5, 0);
}
export function stairBarGeom(k, surfacePoint, nrm) {
  const f = freqOf(STAIR.notes[k]);
  const L = barLength(f, 0.008, 5050, 1.0);
  const rd = radialDir(STAIR.psi0 + ((STAIR.psi1 - STAIR.psi0) * k) / (STAIR.notes.length - 1));
  const ay = norm(nrm);
  const ax = norm(sub(rd, mul(ay, dot(rd, ay))));
  const az = norm(cross(ax, ay));
  const c = mad(surfacePoint, ay, -STAIR.thick / 2);
  return { name: 'stair:' + k, type: T_BOX, c, ax, ay, az, h: [L / 2, STAIR.thick / 2, STAIR.width / 2], mat: MAT.glock, tuned: true, pend: -1, L };
}
export function addStairBar(k, surfacePoint, nrm) {
  const g = stairBarGeom(k, surfacePoint, nrm);
  const id = addCollider(g);
  return boxElement('stair:' + k, 'glock', STAIR.notes[k], id, { L: g.L, stairIndex: k });
}

// The staircase is fed by a catch cup and an escapement gate: the turret lobs a ball into the cup, it rolls
// down a short chute, waits at the gate and is released so it leaves the lip at exactly the right instant.
export const ESCAPE = (() => {
  const t = tangentDir(STAIR.psi0);
  const vLip = 0.34, tauFall = 0.19;
  const first = STAIR.waypoints[0];
  const lip = [first[0] - t[0] * vLip * tauFall, STAIR.y0 + 0.5 * 9.81 * tauFall * tauFall, first[2] - t[2] * vLip * tauFall];
  const gateDist = 0.07;
  const gate = [lip[0] - t[0] * gateDist, lip[1] + 0.0085, lip[2] - t[2] * gateDist];
  const cupPsi = STAIR.psi0 - 10.4;
  const cup = { rc: STAIR.r, psi: cupPsi, yThroat: lip[1] + 0.085, yRim: lip[1] + 0.215 };
  const th = polar(cup.rc, cupPsi, cup.yThroat - 0.012);
  const chute = makePath([
    th, [th[0], th[1] - 0.035, th[2]], polar(STAIR.r, STAIR.psi0 - 8.2, lip[1] + 0.038),
    polar(STAIR.r, STAIR.psi0 - 5.6, lip[1] + 0.020), gate,
  ], 0.008);
  return { lip, gate, gateDist, vLip, tauFall, dir: t, cup, chute };
})();
// ---------------------------------------------------------------- structure and catchers
cap('turret:pedestal', [0, 0.05, 0], [0, 1.02, 0], 0.30, MAT.brass);
disc('turret:core', [0, 1.30, 0], [0, 1, 0], 0.30, 0.15, MAT.brass);
disc('turret:collar', [0, 1.88, 0], [0, 1, 0], 0.17, 0.12, MAT.brass);
disc('hopper:body', [0, 2.33, 0], [0, 1, 0], 0.34, 0.22, MAT.brass, { group: 'hopper' });
cap('elev:up', [ELEV.up[0], 0.12, ELEV.up[2]], [ELEV.up[0], ELEV.yTop + 0.1, ELEV.up[2]], 0.05, MAT.brass);
cap('elev:down', [ELEV.down[0], 0.12, ELEV.down[2]], [ELEV.down[0], ELEV.yTop + 0.1, ELEV.down[2]], 0.05, MAT.brass);

export const CUP = net('cup', STAIR.r, STAIR.psi0 - 10.4, 0.17, (0.17 / STAIR.r) / DEG, ESCAPE.cup.yRim, ESCAPE.cup.yThroat, { cup: true, throatR: 0.05 });
NETS.push(CUP);
{
  // the post that carries the staircase catch cup is as solid as everything else
  const cp = polar(CUP.rc + 0.14, CUP.psiDeg, 0);
  cap('cup:post', cp, [cp[0], CUP.yRim - 0.02, cp[2]], 0.012, MAT.brass);
}
export const netColliders = NETS.map((n) => addCollider({ name: 'net:' + n.id, type: T_NET, net: n, mat: MAT.net }));
// Return rails are also solid to anything in free flight.
RAILS.forEach((rl) => {
  const P = rl.path;
  for (let s = 0.2; s < P.length - 0.26; s += 0.14) {
    const a = P.at(s), b = P.at(Math.min(P.length - 0.12, s + 0.14));
    cap('rail:' + rl.net, [a[0], a[1] - 0.03, a[2]], [b[0], b[1] - 0.03, b[2]], 0.022, MAT.rail, { rail: true, railNet: rl.net });
  }
});
export { addCollider, cap, disc, box };
