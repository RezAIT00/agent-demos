// Animals at true size, facing +x. Quadruped bones: 0 body, 1 neck, 2 head, 3/4 front-left
// upper/lower, 5/6 front-right, 7/8 hind-left, 9/10 hind-right, 11 tail, 12 trunk, 13 ears.
// HIDE param selects a coat: 0.2 zebra, 0.4 giraffe, 0.6 pied, 0.8 brindled, 1.0 scales.
import { Geo, M } from '../geo.js';
import { TAU, lerp } from '../../lib/math.js';

const hide = (c, b = 0, p = 0) => ({ c, m: M.HIDE, p, b });
const flat = (c, b = 0, m = M.PLAIN, p = 0) => ({ c, m, p, b });

// loft along +x through [x, yCentre, ry, rz]
function barrel(g, specs, n) {
  g.loft(specs.map(([x, y, ry, rz]) => {
    const out = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      out.push([x, y + Math.sin(a) * ry, Math.cos(a) * rz]);
    }
    return out;
  }), { flip: true, caps: true });
}

// generic four-legged body from a description
function quadruped(d, lod) {
  const g = new Geo();
  const coat = (b, c = d.color) => hide(c, b, d.pattern || 0);
  const n = lod === 0 ? 14 : lod === 1 ? 7 : 4;
  g.style(coat(0));
  barrel(g, lod === 2 ? d.body.filter((_, i) => i % 2 === 0 || i === d.body.length - 1) : d.body, n);
  if (d.belly && lod < 2) {
    g.style(coat(0, d.belly));
    barrel(g, d.body.slice(1, -1).map(([x, y, ry, rz]) => [x, y - ry * 0.34, ry * 0.7, rz * 0.9]), n);
  }
  const sides = lod === 0 ? 9 : lod === 1 ? 5 : 3;
  // legs
  const leg = (x, kx, fx, z, upB, lowB, front) => {
    g.style(coat(upB));
    const top = d.legTop, knee = d.knee;
    const [r0, r1, r2] = front ? d.legR : d.hindR || d.legR;
    if (lod === 2) g.tube([[x, top + d.legR[0] * 0.8, z], [kx, knee, z]], [r0, r1], 3);
    else g.tube([[x - (front ? 0 : d.legR[0] * 0.3), top + r0 * 1.3, z * 0.86], [x, top - (top - knee) * 0.18, z], [(x + kx) / 2, (top + knee) / 2, z], [kx, knee - 0.02, z]], [r0 * 1.15, r0, (r0 + r1) / 2, r1], sides);
    g.style(coat(lowB, d.lower || d.color));
    g.tube([[kx, knee + 0.03, z], [(kx + fx) / 2, knee * 0.5, z], [fx, d.hoof ? d.hoof : 0.06, z]], [r1 * 1.02, r2, r2 * 0.95], sides);
    if (lod < 2) {
      if (lod === 0) { g.style(coat(upB)); g.sphere(kx, knee, z, r1 * 1.12, r1 * 1.12, r1 * 1.12, 7, 5); }
      g.style(flat(d.hoofColor || [0.03, 0.025, 0.02], lowB));
      g.lathe(fx + r2 * 0.25, 0, z, [[r2 * (d.footR || 1.35), 0], [r2 * (d.footR || 1.35) * 0.85, (d.hoof || 0.06) * 1.25]], sides);
    }
  };
  const lz = d.lz, fx = d.frontX, hx = d.hindX;
  leg(fx, fx + (d.kneeFwd || 0), fx + (d.footFwd ?? 0.02), -lz, 3, 4, true);
  leg(fx, fx + (d.kneeFwd || 0), fx + (d.footFwd ?? 0.02), lz, 5, 6, true);
  leg(hx, hx - (d.hock || 0.1), hx - (d.hindFootBack || 0.02), -lz, 7, 8, false);
  leg(hx, hx - (d.hock || 0.1), hx - (d.hindFootBack || 0.02), lz, 9, 10, false);
  // neck
  g.style(coat(1));
  g.tube(d.neck.pts, d.neck.r, lod === 0 ? 11 : sides);
  d.head(g, lod, coat, sides);
  if (d.tail) {
    g.style(coat(11, d.tail.color || d.color));
    g.tube(d.tail.pts, d.tail.r, lod === 0 ? 7 : 3);
    if (d.tail.tuft && lod < 2) {
      g.style(flat(d.tail.tuftColor || [0.04, 0.03, 0.02], 11, M.HIDE));
      const e = d.tail.pts[d.tail.pts.length - 1];
      g.sphere(e[0], e[1] - d.tail.tuft * 0.5, e[2], d.tail.tuft * 0.6, d.tail.tuft * 1.5, d.tail.tuft * 0.6, 7, 5);
    }
  }
  d.extra?.(g, lod, coat, sides);
  return g.build({ bones: true });
}

const eyes = (g, x, y, z, r, b = 2, c = [0.008, 0.005, 0.004]) => {
  g.style(flat(c, b, M.PAINT, 0.15));
  for (const s of [-1, 1]) g.sphere(x, y, s * z, r, r, r, 6, 4);
};
const ear = (g, x, y, z, len, wid, color, b = 2, back = 0.3) => {
  for (const s of [-1, 1]) {
    g.style(flat(color, b, M.HIDE));
    g.tube([[x, y, s * z], [x - len * back * 0.5, y + len * 0.55, s * (z + len * 0.12)], [x - len * back, y + len, s * (z + len * 0.2)]], [[wid * 0.55, wid * 0.35], [wid * 0.5, wid * 0.22], [0.006, 0.006]], 6);
  }
};
const horn = (g, pts, r, color = [0.10, 0.085, 0.06], b = 2) => {
  g.style(flat(color, b, M.PLAIN, 0.45));
  g.tube(pts, pts.map((_, i) => r * (1 - (i / pts.length) * 0.82)), 6);
};

// ---- species ---------------------------------------------------------------
export const SPECIES = {};
const def = (name, d, rig, extra = {}) => { SPECIES[name] = { d, rig, ...extra }; };

const pivots = (d) => {
  const n = d.neck.pts;
  return [
    [0, d.legTop, 0], n[0], n[n.length - 1], [d.frontX, d.legTop, d.lz], [d.frontX + (d.kneeFwd || 0), d.knee, d.lz], [d.frontX + (d.kneeFwd || 0), d.knee, d.lz],
    [d.hindX, d.legTop, d.lz], [d.hindX - (d.hock || 0.1), d.knee, d.lz], d.tail ? d.tail.pts[0] : [d.hindX, d.legTop, 0], d.aux || n[n.length - 1], [0, 0, 0], [0, 0, 0],
  ];
};
const rig = (swing, knee, graze, bounce, { hop = 0, nod = 0.04, tail = 0.35, lie = 0.6 } = {}) => ({ gait: [swing, knee, graze, bounce], style: [hop, nod, tail, lie] });

// African elephant, 3.0 m at the shoulder
{
  const grey = [0.135, 0.115, 0.105];
  def('elephant', {
    color: grey, legTop: 1.75, knee: 0.9, lz: 0.55, frontX: 1.05, hindX: -1.15, hock: -0.02, legR: [0.34, 0.25, 0.24], hoof: 0.14, footR: 1.12, hoofColor: [0.09, 0.075, 0.07],
    body: [[-1.78, 2.25, 0.35, 0.4], [-1.55, 2.2, 0.82, 0.72], [-0.9, 2.18, 1.0, 0.92], [-0.1, 2.1, 1.02, 0.98], [0.7, 2.25, 1.0, 0.86], [1.3, 2.4, 0.86, 0.72], [1.7, 2.5, 0.55, 0.5]],
    neck: { pts: [[1.4, 2.5, 0], [1.8, 2.65, 0], [2.1, 2.75, 0]], r: [0.62, 0.56, 0.5] },
    tail: { pts: [[-1.75, 2.45, 0], [-2.0, 1.9, 0], [-2.03, 1.2, 0]], r: [0.09, 0.05, 0.035], tuft: 0.09 },
    aux: [2.5, 2.6, 0],
    head(g, lod, coat) {
      g.style(coat(2));
      g.sphere(2.25, 2.75, 0, 0.52, 0.66, 0.46, lod === 0 ? 16 : 8, lod === 0 ? 12 : 6);
      g.style(coat(12));
      g.tube([[2.55, 2.6, 0], [2.8, 2.15, 0], [2.88, 1.6, 0], [2.84, 1.05, 0], [2.86, 0.65, 0], [3.02, 0.46, 0]], [0.27, 0.2, 0.155, 0.12, 0.09, 0.065], lod === 0 ? 10 : 5);
      for (const s of [-1, 1]) {
        g.style(flat([0.62, 0.52, 0.34], 2, M.PLAIN, 0.35));
        g.tube([[2.42, 2.3, s * 0.27], [2.78, 1.88, s * 0.34], [3.12, 1.72, s * 0.38], [3.42, 1.86, s * 0.34]], [0.085, 0.07, 0.05, 0.012], lod === 0 ? 7 : 3);
        // the great fan ears
        g.style(coat(13));
        const pts = [];
        const N = lod === 0 ? 16 : 7;
        for (let k = 0; k < N; k++) {
          const a = (k / N) * TAU;
          const rx = 0.55 + 0.12 * Math.sin(a * 2 + 1), ry = 0.78;
          pts.push([1.9 + Math.cos(a) * rx - 0.25, 2.62 + Math.sin(a) * ry - 0.12, s * (0.5 + 0.26 * (1 - Math.cos(a)) * 0.5)]);
        }
        const c = [2.0, 2.7, s * 0.46];
        for (let k = 0; k < N; k++) g.card(c, pts[k], pts[(k + 1) % N], c);
      }
      if (lod === 0) eyes(g, 2.6, 2.82, 0.36, 0.035);
    },
  }, rig(0.3, 0.55, -0.55, 0.03, { nod: 0.025, tail: 0.28, lie: 1.1 }), { radius: 3.2 });
}

// giraffe, about 5.4 m to the horns
{
  const cream = [0.62, 0.42, 0.17];
  def('giraffe', {
    color: cream, pattern: 0.4, lower: [0.58, 0.45, 0.24], legTop: 2.15, knee: 1.15, lz: 0.28, frontX: 0.62, hindX: -0.68, hock: 0.12, legR: [0.17, 0.095, 0.065], hoof: 0.11,
    body: [[-1.05, 2.45, 0.2, 0.18], [-0.8, 2.45, 0.46, 0.34], [-0.2, 2.5, 0.52, 0.42], [0.35, 2.65, 0.62, 0.42], [0.72, 2.85, 0.55, 0.34], [0.92, 2.95, 0.3, 0.22]],
    neck: { pts: [[0.72, 2.95, 0], [1.12, 3.65, 0], [1.46, 4.45, 0], [1.72, 5.0, 0]], r: [0.36, 0.23, 0.165, 0.13] },
    tail: { pts: [[-1.02, 2.62, 0], [-1.22, 2.0, 0], [-1.22, 1.45, 0]], r: [0.055, 0.035, 0.025], tuft: 0.1 },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.tube([[1.62, 5.08, 0], [1.88, 5.1, 0], [2.16, 4.94, 0], [2.34, 4.84, 0]], [0.15, 0.155, 0.095, 0.065], sides);
      for (const s of [-1, 1]) {
        g.style(coat(2));
        g.tube([[1.72, 5.2, s * 0.07], [1.68, 5.42, s * 0.085]], 0.028, 5);
        g.style(flat([0.05, 0.035, 0.02], 2));
        g.sphere(1.68, 5.43, s * 0.085, 0.045, 0.04, 0.045, 6, 4);
      }
      ear(g, 1.62, 5.14, 0.12, 0.2, 0.08, cream, 13, 0.7);
      if (lod === 0) eyes(g, 1.92, 5.15, 0.135, 0.028);
    },
    extra(g, lod) {
      if (lod === 2) return;
      g.style(flat([0.22, 0.10, 0.035], 1, M.HIDE));
      g.tube([[0.62, 3.25, 0], [0.98, 3.9, 0], [1.32, 4.65, 0], [1.6, 5.18, 0]], [[0.025, 0.09], [0.025, 0.08], [0.02, 0.065], [0.015, 0.04]], 5);
    },
  }, rig(0.34, 0.6, -0.2, 0.05, { nod: 0.05, tail: 0.5, lie: 1.5 }), { radius: 3.2 });
}

// plains zebra
{
  const white = [0.66, 0.62, 0.54];
  def('zebra', {
    color: white, pattern: 0.2, legTop: 0.86, knee: 0.45, lz: 0.17, frontX: 0.46, hindX: -0.5, hock: 0.09, legR: [0.1, 0.055, 0.04], hoof: 0.08,
    body: [[-0.78, 1.07, 0.14, 0.12], [-0.64, 1.07, 0.29, 0.25], [-0.2, 1.02, 0.31, 0.30], [0.25, 1.03, 0.31, 0.27], [0.58, 1.12, 0.29, 0.21], [0.74, 1.16, 0.16, 0.12]],
    neck: { pts: [[0.55, 1.18, 0], [0.78, 1.42, 0], [0.94, 1.66, 0]], r: [0.21, 0.13, 0.1] },
    tail: { pts: [[-0.75, 1.2, 0], [-0.94, 0.92, 0], [-0.96, 0.68, 0]], r: [0.045, 0.035, 0.02], tuft: 0.075 },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.tube([[0.88, 1.73, 0], [1.06, 1.68, 0], [1.22, 1.48, 0]], [0.115, 0.1, 0.062], sides);
      g.style(flat([0.03, 0.025, 0.022], 2, M.HIDE));
      g.sphere(1.23, 1.47, 0, 0.068, 0.062, 0.062, 7, 5);
      ear(g, 0.9, 1.8, 0.065, 0.17, 0.07, white, 13, 0.1);
      if (lod === 0) eyes(g, 1.02, 1.74, 0.095, 0.018);
    },
    extra(g, lod) {
      if (lod === 2) return;
      g.style(flat([0.07, 0.055, 0.045], 1, M.HIDE));
      g.tube([[0.5, 1.36, 0], [0.72, 1.62, 0], [0.9, 1.86, 0]], [[0.02, 0.075], [0.02, 0.07], [0.015, 0.04]], 5);
    },
  }, rig(0.42, 0.75, -1.35, 0.045, { nod: 0.05, tail: 0.6, lie: 0.65 }), { radius: 1.5 });
}

// blue wildebeest
{
  const dark = [0.07, 0.055, 0.045];
  def('wildebeest', {
    color: dark, pattern: 0.8, lower: [0.12, 0.085, 0.055], legTop: 0.82, knee: 0.43, lz: 0.16, frontX: 0.47, hindX: -0.48, hock: 0.1, legR: [0.095, 0.045, 0.033], hoof: 0.07,
    body: [[-0.8, 1.0, 0.12, 0.1], [-0.62, 1.0, 0.24, 0.2], [-0.2, 1.0, 0.27, 0.25], [0.2, 1.1, 0.36, 0.26], [0.5, 1.22, 0.38, 0.23], [0.72, 1.14, 0.2, 0.14]],
    neck: { pts: [[0.55, 1.2, 0], [0.8, 1.22, 0], [0.96, 1.2, 0]], r: [0.23, 0.17, 0.12] },
    tail: { pts: [[-0.78, 1.06, 0], [-0.98, 0.82, 0], [-1.0, 0.55, 0]], r: [0.04, 0.03, 0.025], tuft: 0.09 },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.tube([[0.92, 1.24, 0], [1.1, 1.14, 0], [1.22, 0.9, 0]], [0.14, 0.12, 0.085], sides);
      for (const s of [-1, 1]) horn(g, [[1.0, 1.34, s * 0.06], [1.0, 1.36, s * 0.23], [1.03, 1.46, s * 0.31], [1.08, 1.56, s * 0.28]], 0.045);
      ear(g, 0.94, 1.3, 0.11, 0.14, 0.06, dark, 13, 0.9);
      if (lod === 0) eyes(g, 1.12, 1.19, 0.1, 0.016, 2, [0.05, 0.03, 0.01]);
      if (lod < 2) {
        g.style(flat([0.03, 0.022, 0.018], 2, M.HIDE));
        g.tube([[0.9, 1.06, 0], [0.98, 0.9, 0], [1.1, 0.8, 0]], [[0.05, 0.03], [0.045, 0.025], [0.015, 0.01]], 5);
        g.style(flat([0.035, 0.028, 0.022], 1, M.HIDE));
        g.tube([[0.35, 1.58, 0], [0.62, 1.52, 0], [0.9, 1.34, 0]], [[0.04, 0.05], [0.05, 0.055], [0.03, 0.03]], 5);
      }
    },
  }, rig(0.46, 0.8, -0.75, 0.06, { nod: 0.07, tail: 0.7, lie: 0.62 }), { radius: 1.5 });
}

function lionDef(name, mane) {
  const tawny = [0.46, 0.27, 0.085];
  def(name, {
    color: tawny, belly: [0.58, 0.42, 0.2], legTop: 0.66, knee: 0.34, lz: 0.17, frontX: 0.47, hindX: -0.52, hock: 0.12, legR: [0.13, 0.075, 0.062], hoof: 0.09, hoofColor: tawny, footR: 1.35,
    body: [[-0.84, 0.82, 0.12, 0.1], [-0.66, 0.82, 0.24, 0.2], [-0.2, 0.78, 0.25, 0.23], [0.22, 0.8, 0.28, 0.23], [0.55, 0.88, 0.28, 0.22], [0.74, 0.9, 0.17, 0.14]],
    neck: { pts: [[0.6, 0.9, 0], [0.8, 1.02, 0], [0.92, 1.1, 0]], r: [0.21, 0.16, 0.14] },
    tail: { pts: [[-0.82, 0.88, 0], [-1.15, 0.6, 0], [-1.42, 0.5, 0], [-1.58, 0.62, 0]], r: [0.055, 0.035, 0.03, 0.025], tuft: 0.06, tuftColor: [0.09, 0.05, 0.02] },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.sphere(0.98, 1.13, 0, 0.17, 0.165, 0.155, lod === 0 ? 14 : 7, lod === 0 ? 10 : 5);
      // long square muzzle, whisker pads and chin
      g.tube([[1.03, 1.12, 0], [1.16, 1.09, 0], [1.24, 1.065, 0]], [[0.09, 0.115], [0.07, 0.082], [0.052, 0.062]], sides);
      g.style(flat([0.44, 0.3, 0.14], 2, M.HIDE));
      for (const s of [-1, 1]) g.sphere(1.21, 1.035, s * 0.034, 0.048, 0.034, 0.042, 8, 5);
      g.sphere(1.15, 0.992, 0, 0.075, 0.03, 0.055, 8, 5);
      g.style(flat([0.07, 0.03, 0.02], 2));
      g.sphere(1.258, 1.083, 0, 0.018, 0.02, 0.036, 6, 4);
      if (lod === 0) {
        g.tube([[1.258, 1.075, 0], [1.252, 1.032, 0]], 0.005, 3);
        g.tube([[1.25, 1.015, -0.05], [1.248, 1.025, 0], [1.25, 1.015, 0.05]], 0.006, 3);
        // the dark tear line running from each eye
        for (const s of [-1, 1]) g.tube([[1.138, 1.155, s * 0.07], [1.15, 1.115, s * 0.064]], [0.007, 0.003], 3);
      }
      ear(g, 0.93, 1.24, 0.11, 0.1, 0.075, tawny, 13, 0.1);
      if (lod === 0) eyes(g, 1.128, 1.172, 0.082, 0.019, 2, [0.42, 0.22, 0.015]);
      if (mane) {
        // a deep ruff from the brow back over the shoulders and down the chest
        const dark = [0.16, 0.076, 0.022], mid = [0.23, 0.115, 0.032], gold = [0.33, 0.18, 0.052];
        // spine of the ruff: x, centre height, half height, half width
        const spine = [[0.4, 0.95, 0.14, 0.14], [0.56, 0.96, 0.31, 0.25], [0.72, 1.0, 0.37, 0.29], [0.86, 1.07, 0.31, 0.27], [0.95, 1.13, 0.22, 0.215]];
        const n = lod === 0 ? 16 : 7;
        const lump = (i, k) => 1 + 0.09 * Math.sin(k * 2.7 + i * 1.9) + 0.06 * Math.sin(k * 5.3 - i * 3.1);
        g.style(flat(mid, 1, M.HIDE));
        g.loft(spine.map(([x, y, ry, rz], i) => {
          const out = [];
          for (let k = 0; k < n; k++) {
            const a = (k / n) * TAU, m = lod === 0 ? lump(i, k) : 1;
            out.push([x, y + Math.sin(a) * ry * m, Math.cos(a) * rz * m]);
          }
          return out;
        }), { flip: true, caps: true, smooth: true });
        if (lod === 0) {
          // locks of hair lying back along it
          for (let i = 0; i < 460; i++) {
            const h = (v) => { const q = Math.sin(i * 12.9898 + v * 78.233) * 43758.5453; return q - Math.floor(q); };
            const u = h(1) * (spine.length - 1.001), j = Math.floor(u), f = u - j;
            const P = spine[j].map((v, m) => lerp(v, spine[j + 1][m], f));
            const a = h(2) * TAU, sa = Math.sin(a), ca = Math.cos(a);
            const front = u > 2.7;
            const col = sa < -0.45 || u < 1.0 ? dark : front ? gold : h(3) < 0.5 ? mid : dark;
            g.style(flat(col, front ? 2 : 1, M.HIDE));
            const len = 0.1 + h(4) * 0.11 + (sa < -0.5 ? 0.07 : 0);
            const p0 = [P[0], P[1] + sa * P[2] * 0.9, ca * P[3] * 0.9];
            const p1 = [P[0] - len * (front ? 0.55 : 1.15), P[1] + sa * (P[2] * 1.06) - (sa < 0 ? len * 0.55 : len * 0.2), ca * P[3] * 1.07];
            g.tube([p0, [(p0[0] + p1[0]) / 2, P[1] + sa * P[2] * 1.06, ca * P[3] * 1.06], p1], [0.019, 0.014, 0.002], 3);
          }
          // the paler halo round the face
          for (let i = 0; i < 46; i++) {
            const a = (i / 46) * TAU, sa = Math.sin(a), ca = Math.cos(a), j = (i * 7) % 5;
            g.style(flat(sa < -0.5 ? mid : gold, 2, M.HIDE));
            g.tube([[0.965, 1.12 + sa * 0.165, ca * 0.16], [0.9 - j * 0.014, 1.11 + sa * (0.225 + j * 0.008), ca * (0.215 + j * 0.007)]], [0.042, 0.012], 4);
          }
        }
      }
    },
  }, rig(0.42, 0.7, -0.9, 0.04, { nod: 0.04, tail: 0.5, lie: 0.5 }), { radius: 1.6 });
}
lionDef('lion', true);
lionDef('lioness', false);

// hippopotamus
{
  const skinC = [0.17, 0.095, 0.09];
  def('hippo', {
    color: skinC, belly: [0.34, 0.16, 0.14], legTop: 0.68, knee: 0.36, lz: 0.45, frontX: 0.86, hindX: -0.92, hock: 0.02, legR: [0.25, 0.17, 0.15], hoof: 0.08, footR: 1.15,
    body: [[-1.55, 1.0, 0.25, 0.28], [-1.3, 1.02, 0.55, 0.62], [-0.55, 0.98, 0.65, 0.76], [0.25, 0.98, 0.64, 0.7], [0.95, 1.04, 0.52, 0.56], [1.3, 1.05, 0.38, 0.4]],
    neck: { pts: [[1.1, 1.05, 0], [1.4, 1.1, 0], [1.6, 1.1, 0]], r: [0.46, 0.38, 0.34] },
    tail: { pts: [[-1.52, 1.15, 0], [-1.7, 0.88, 0]], r: [0.07, 0.03] },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.tube([[1.45, 1.16, 0], [1.85, 1.08, 0], [2.18, 0.98, 0], [2.4, 0.95, 0]], [[0.34, 0.32], [0.24, 0.25], [0.28, 0.31], [0.2, 0.25]], lod === 0 ? 12 : sides);
      for (const s of [-1, 1]) {
        g.sphere(1.72, 1.4, s * 0.17, 0.09, 0.085, 0.075, 8, 6);
        g.sphere(2.34, 1.19, s * 0.12, 0.07, 0.06, 0.065, 7, 5);
      }
      ear(g, 1.5, 1.42, 0.22, 0.12, 0.08, skinC, 13, 0.2);
      if (lod === 0) eyes(g, 1.79, 1.44, 0.2, 0.025);
    },
  }, rig(0.26, 0.4, -0.35, 0.02, { nod: 0.02, tail: 0.5, lie: 0.45 }), { radius: 2.2 });
}

// Nile crocodile, 4.2 m
{
  const olive = [0.075, 0.082, 0.030];
  def('croc', {
    color: olive, pattern: 1.0, belly: [0.3, 0.25, 0.09], legTop: 0.27, knee: 0.13, lz: 0.34, frontX: 0.5, hindX: -0.45, hock: 0.06, legR: [0.09, 0.062, 0.048], hoof: 0.03,
    body: [[-0.8, 0.29, 0.15, 0.22], [-0.4, 0.31, 0.2, 0.34], [0.1, 0.31, 0.2, 0.36], [0.55, 0.31, 0.18, 0.3], [0.85, 0.31, 0.13, 0.2]],
    neck: { pts: [[0.75, 0.31, 0], [0.95, 0.31, 0], [1.08, 0.31, 0]], r: [[0.19, 0.12], [0.17, 0.115], [0.15, 0.1]] },
    tail: { pts: [[-0.75, 0.29, 0], [-1.35, 0.23, 0], [-1.95, 0.17, 0], [-2.55, 0.12, 0]], r: [[0.22, 0.15], [0.12, 0.12], [0.055, 0.085], [0.012, 0.02]] },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.tube([[1.0, 0.32, 0], [1.3, 0.32, 0], [1.55, 0.29, 0], [1.9, 0.27, 0], [2.0, 0.27, 0]], [[0.17, 0.1], [0.14, 0.09], [0.075, 0.055], [0.055, 0.045], [0.06, 0.045]], sides);
      for (const s of [-1, 1]) g.sphere(1.2, 0.43, s * 0.09, 0.055, 0.045, 0.045, 7, 5);
      g.sphere(1.96, 0.315, 0, 0.045, 0.035, 0.05, 6, 4);
      if (lod < 2) {
        g.style(flat([0.6, 0.55, 0.38], 2));
        for (let i = 0; i < 8; i++) for (const s of [-1, 1]) g.tube([[1.38 + i * 0.075, 0.245, s * (0.085 - i * 0.004)], [1.385 + i * 0.075, 0.2, s * (0.087 - i * 0.004)]], [0.012, 0.002], 3);
        eyes(g, 1.235, 0.455, 0.1, 0.018, 2, [0.4, 0.3, 0.02]);
      }
    },
    extra(g, lod, coat) {
      if (lod === 2) return;
      for (let i = 0; i < 17; i++) {
        const x = 0.7 - i * 0.18;
        const tailing = x < -0.75;
        const y = tailing ? lerp(0.43, 0.15, (-0.75 - x) / 1.8) : 0.5;
        g.style(coat(tailing ? 11 : 0));
        for (const s of [-1, 1]) g.tube([[x, y - 0.05, s * 0.07], [x - 0.04, y + 0.035, s * 0.07]], [0.03, 0.004], 3);
      }
    },
  }, rig(0.3, 0.3, -0.1, 0.01, { nod: 0.02, tail: 0.16, lie: 0.1 }), { radius: 2.5 });
}

function horseLike(name, o) {
  def(name, {
    color: o.color, pattern: o.pattern, belly: o.belly, lower: o.lower, legTop: o.legTop, knee: o.legTop * 0.52, lz: o.lz, frontX: o.len * 0.30, hindX: -o.len * 0.32, hock: 0.09 * o.len / 1.6, legR: o.legR, hoof: 0.08,
    body: [[-o.len * 0.5, o.back - o.girth * 0.4, o.girth * 0.45, o.girth * 0.38], [-o.len * 0.4, o.back - o.girth * 0.82, o.girth * 0.86, o.girth * 0.8], [-o.len * 0.12, o.back - o.girth, o.girth * 0.95, o.girth * 0.95], [o.len * 0.16, o.back - o.girth, o.girth * 0.97, o.girth * 0.87], [o.len * 0.37, o.back - o.girth * 0.8, o.girth * 0.92, o.girth * 0.68], [o.len * 0.47, o.back - o.girth * 0.6, o.girth * 0.55, o.girth * 0.4]],
    neck: { pts: o.neck, r: o.neckR },
    tail: o.tail,
    head: o.head,
    extra: o.extra,
    aux: o.aux,
  }, o.rig, { radius: o.len });
}

// Icelandic horse: short, deep, shaggy
horseLike('horse', {
  color: [0.24, 0.10, 0.035], len: 1.55, back: 1.34, girth: 0.31, legTop: 0.8, lz: 0.17, legR: [0.11, 0.062, 0.048],
  neck: [[0.52, 1.18, 0], [0.76, 1.38, 0], [0.9, 1.58, 0]], neckR: [0.23, 0.15, 0.11],
  tail: { pts: [[-0.76, 1.2, 0], [-0.98, 0.9, 0], [-1.0, 0.45, 0]], r: [0.07, 0.11, 0.03], color: [0.62, 0.5, 0.3] },
  head(g, lod, coat, sides) {
    g.style(coat(2));
    g.tube([[0.86, 1.66, 0], [1.04, 1.58, 0], [1.2, 1.36, 0]], [0.125, 0.105, 0.07], sides);
    ear(g, 0.88, 1.73, 0.07, 0.14, 0.06, [0.2, 0.085, 0.03], 13, 0.1);
    if (lod === 0) eyes(g, 1.0, 1.65, 0.095, 0.018);
  },
  extra(g, lod) {
    if (lod === 2) return;
    g.style(flat([0.62, 0.5, 0.3], 1, M.HIDE));
    g.tube([[0.45, 1.4, 0], [0.66, 1.62, 0], [0.86, 1.77, 0]], [[0.05, 0.12], [0.055, 0.135], [0.04, 0.085]], 7);
    g.style(flat([0.62, 0.5, 0.3], 2, M.HIDE));
    g.tube([[0.9, 1.78, 0], [1.05, 1.66, 0.02]], [0.06, 0.015], 5);
  },
  rig: rig(0.42, 0.72, -1.3, 0.04, { nod: 0.05, tail: 0.5, lie: 0.62 }),
});

horseLike('cow', {
  color: [0.62, 0.56, 0.46], pattern: 0.6, len: 1.95, back: 1.42, girth: 0.42, legTop: 0.74, lz: 0.24, legR: [0.13, 0.068, 0.05],
  neck: [[0.78, 1.18, 0], [1.02, 1.24, 0], [1.14, 1.28, 0]], neckR: [0.26, 0.18, 0.14],
  tail: { pts: [[-0.98, 1.34, 0], [-1.12, 0.95, 0], [-1.12, 0.55, 0]], r: [0.045, 0.03, 0.025], tuft: 0.09 },
  head(g, lod, coat, sides) {
    g.style(coat(2));
    g.tube([[1.12, 1.34, 0], [1.34, 1.24, 0], [1.48, 1.04, 0]], [0.15, 0.125, 0.095], sides);
    g.style(flat([0.42, 0.2, 0.16], 2));
    g.sphere(1.5, 1.02, 0, 0.085, 0.08, 0.1, 8, 5);
    for (const s of [-1, 1]) horn(g, [[1.16, 1.46, s * 0.08], [1.18, 1.53, s * 0.2], [1.26, 1.62, s * 0.2]], 0.035, [0.45, 0.4, 0.28]);
    ear(g, 1.13, 1.38, 0.13, 0.17, 0.09, [0.4, 0.3, 0.2], 13, 1.2);
    if (lod === 0) eyes(g, 1.32, 1.33, 0.11, 0.02);
  },
  extra(g, lod) {
    if (lod === 2) return;
    g.style(flat([0.5, 0.28, 0.2], 0, M.HIDE));
    g.sphere(-0.35, 0.66, 0, 0.2, 0.15, 0.19, 8, 6);
  },
  rig: rig(0.34, 0.6, -1.2, 0.025, { nod: 0.04, tail: 0.55, lie: 0.7 }),
});

horseLike('zebu', {
  color: [0.46, 0.41, 0.33], len: 1.8, back: 1.35, girth: 0.37, legTop: 0.75, lz: 0.21, legR: [0.11, 0.06, 0.045],
  neck: [[0.7, 1.15, 0], [0.92, 1.28, 0], [1.05, 1.38, 0]], neckR: [0.22, 0.15, 0.12],
  tail: { pts: [[-0.9, 1.28, 0], [-1.04, 0.9, 0], [-1.04, 0.52, 0]], r: [0.04, 0.028, 0.022], tuft: 0.08 },
  head(g, lod, coat, sides) {
    g.style(coat(2));
    g.tube([[1.02, 1.45, 0], [1.24, 1.34, 0], [1.4, 1.12, 0]], [0.13, 0.11, 0.075], sides);
    for (const s of [-1, 1]) horn(g, [[1.05, 1.56, s * 0.07], [1.04, 1.72, s * 0.17], [1.12, 1.88, s * 0.14]], 0.038, [0.16, 0.12, 0.08]);
    ear(g, 1.03, 1.47, 0.11, 0.22, 0.085, [0.55, 0.5, 0.4], 13, 1.4);
    if (lod === 0) eyes(g, 1.22, 1.43, 0.095, 0.019);
  },
  extra(g, lod, coat) {
    g.style(coat(0));
    g.sphere(0.42, 1.4, 0, 0.26, 0.2, 0.15, lod === 0 ? 10 : 5, lod === 0 ? 7 : 4);
    if (lod < 2) {
      // the loose dewlap swinging under the neck
      g.style(coat(1));
      g.tube([[0.64, 0.88, 0], [0.9, 0.94, 0], [1.08, 1.14, 0], [1.2, 1.2, 0]], [[0.16, 0.025], [0.22, 0.02], [0.12, 0.018], [0.03, 0.012]], 6);
      g.style(flat([0.8, 0.28, 0.01], 1, M.GARLAND));
      const pts = [];
      for (let k = 0; k <= 14; k++) { const a = (k / 14) * TAU; pts.push([0.86 + Math.sin(a) * 0.05, 1.22 + Math.cos(a) * 0.2, Math.sin(a) * 0.19]); }
      g.tube(pts, 0.032, 5, { caps: false });
    }
  },
  rig: rig(0.34, 0.6, -1.15, 0.025, { nod: 0.04, tail: 0.5, lie: 0.7 }),
});

horseLike('buffalo', {
  color: [0.045, 0.040, 0.040], len: 2.1, back: 1.45, girth: 0.46, legTop: 0.72, lz: 0.27, legR: [0.16, 0.085, 0.068],
  neck: [[0.82, 1.15, 0], [1.08, 1.17, 0], [1.2, 1.18, 0]], neckR: [0.28, 0.2, 0.16],
  tail: { pts: [[-1.04, 1.3, 0], [-1.18, 0.92, 0], [-1.18, 0.55, 0]], r: [0.05, 0.03, 0.025], tuft: 0.09 },
  head(g, lod, coat, sides) {
    g.style(coat(2));
    g.tube([[1.18, 1.24, 0], [1.4, 1.14, 0], [1.56, 0.94, 0]], [0.17, 0.135, 0.1], sides);
    for (const s of [-1, 1]) horn(g, [[1.2, 1.37, s * 0.1], [1.07, 1.4, s * 0.36], [0.86, 1.45, s * 0.5], [0.7, 1.55, s * 0.4]], 0.068, [0.07, 0.065, 0.055]);
    ear(g, 1.15, 1.26, 0.17, 0.18, 0.09, [0.05, 0.045, 0.045], 13, 1.3);
    if (lod === 0) eyes(g, 1.38, 1.23, 0.125, 0.02);
  },
  rig: rig(0.3, 0.55, -1.0, 0.02, { nod: 0.035, tail: 0.5, lie: 0.7 }),
});

horseLike('donkey', {
  color: [0.17, 0.14, 0.12], belly: [0.5, 0.45, 0.36], len: 1.35, back: 1.17, girth: 0.25, legTop: 0.7, lz: 0.14, legR: [0.085, 0.048, 0.037],
  neck: [[0.46, 1.02, 0], [0.66, 1.2, 0], [0.78, 1.36, 0]], neckR: [0.17, 0.11, 0.09],
  tail: { pts: [[-0.66, 1.05, 0], [-0.8, 0.78, 0], [-0.8, 0.52, 0]], r: [0.032, 0.025, 0.02], tuft: 0.065 },
  head(g, lod, coat, sides) {
    g.style(coat(2));
    g.tube([[0.74, 1.43, 0], [0.92, 1.36, 0], [1.07, 1.16, 0]], [0.1, 0.088, 0.062], sides);
    g.style(flat([0.55, 0.5, 0.42], 2, M.HIDE));
    g.sphere(1.075, 1.15, 0, 0.065, 0.062, 0.065, 7, 5);
    ear(g, 0.76, 1.5, 0.06, 0.29, 0.07, [0.14, 0.115, 0.1], 13, 0.15);
    if (lod === 0) eyes(g, 0.9, 1.43, 0.08, 0.016);
  },
  extra(g, lod) {
    g.style(flat([0.4, 0.06, 0.03], 0, M.CARPET));
    if (lod < 2) g.rbox(-0.02, 1.1, 0, 0.5, 0.1, 0.56, 0.04);
    g.style(flat([0.07, 0.05, 0.035], 1, M.HIDE));
    if (lod < 2) g.tube([[0.4, 1.2, 0], [0.6, 1.4, 0], [0.74, 1.54, 0]], [[0.02, 0.05], [0.02, 0.05], [0.015, 0.03]], 5);
  },
  rig: rig(0.38, 0.65, -1.15, 0.035, { nod: 0.05, tail: 0.55, lie: 0.55 }),
});

// dromedary, 2.0 m at the withers
{
  const tan = [0.46, 0.28, 0.125];
  def('camel', {
    color: tan, legTop: 1.36, knee: 0.74, lz: 0.22, frontX: 0.56, hindX: -0.66, hock: 0.12, legR: [0.13, 0.065, 0.048], hoof: 0.08, footR: 1.6, hoofColor: [0.2, 0.13, 0.07],
    body: [[-1.05, 1.62, 0.16, 0.14], [-0.82, 1.62, 0.36, 0.29], [-0.25, 1.66, 0.42, 0.36], [0.3, 1.6, 0.46, 0.34], [0.68, 1.65, 0.36, 0.27], [0.86, 1.7, 0.2, 0.16]],
    neck: { pts: [[0.7, 1.62, 0], [1.1, 1.5, 0], [1.38, 1.86, 0], [1.46, 2.34, 0]], r: [0.24, 0.15, 0.12, 0.1] },
    tail: { pts: [[-1.02, 1.74, 0], [-1.18, 1.35, 0], [-1.18, 1.05, 0]], r: [0.045, 0.028, 0.02], tuft: 0.06 },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.tube([[1.4, 2.42, 0], [1.6, 2.43, 0], [1.82, 2.32, 0], [1.9, 2.28, 0]], [0.11, 0.105, 0.065, 0.055], sides);
      ear(g, 1.44, 2.5, 0.09, 0.11, 0.06, tan, 13, 0.4);
      if (lod === 0) eyes(g, 1.62, 2.48, 0.09, 0.019);
    },
    extra(g, lod, coat) {
      g.style(coat(0));
      g.sphere(-0.15, 2.0, 0, 0.45, 0.32, 0.24, lod === 0 ? 14 : 6, lod === 0 ? 9 : 4);
      if (lod === 2) return;
      // saddle blanket, tassels and a wooden saddle for riders
      g.style(flat([0.45, 0.03, 0.02], 0, M.CARPET));
      for (const s of [-1, 1]) g.card([-0.55, 1.55, s * 0.4], [0.28, 1.55, s * 0.4], [0.24, 2.18, s * 0.2], [-0.5, 2.18, s * 0.2], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      g.style(flat([0.1, 0.05, 0.02], 0, M.WOOD));
      g.tube([[0.08, 2.24, 0], [0.12, 2.5, 0]], 0.035, 6);
      g.tube([[-0.4, 2.24, 0], [-0.44, 2.48, 0]], 0.035, 6);
      g.style(flat([0.02, 0.1, 0.35], 0, M.FABRIC));
      g.rbox(-0.16, 2.23, 0, 0.45, 0.09, 0.4, 0.04);
      g.style(flat([0.2, 0.1, 0.04], 2, M.ROPE));
      for (const s of [-1, 1]) g.tube([[1.7, 2.36, s * 0.09], [1.2, 2.0, s * 0.17], [0.3, 2.3, s * 0.12]], 0.012, 4);
    },
  }, rig(0.34, 0.62, -1.25, 0.05, { nod: 0.07, tail: 0.4, lie: 1.1 }), { radius: 2.2 });
}

// sheep
{
  const wool = [0.62, 0.58, 0.47];
  def('sheep', {
    color: wool, lower: [0.03, 0.025, 0.02], legTop: 0.42, knee: 0.22, lz: 0.12, frontX: 0.23, hindX: -0.25, hock: 0.04, legR: [0.05, 0.03, 0.025], hoof: 0.05,
    body: [[-0.5, 0.6, 0.1, 0.09], [-0.4, 0.6, 0.21, 0.2], [-0.1, 0.6, 0.25, 0.26], [0.2, 0.61, 0.24, 0.24], [0.38, 0.64, 0.18, 0.17]],
    neck: { pts: [[0.32, 0.66, 0], [0.46, 0.76, 0], [0.52, 0.82, 0]], r: [0.14, 0.1, 0.085] },
    tail: { pts: [[-0.49, 0.66, 0], [-0.55, 0.45, 0]], r: [0.065, 0.045] },
    head(g, lod, coat, sides) {
      g.style(flat([0.05, 0.04, 0.035], 2, M.HIDE));
      g.tube([[0.5, 0.86, 0], [0.62, 0.84, 0], [0.74, 0.74, 0]], [0.085, 0.07, 0.04], sides);
      ear(g, 0.52, 0.88, 0.07, 0.11, 0.055, [0.05, 0.04, 0.035], 13, 1.6);
      if (lod === 0) eyes(g, 0.65, 0.88, 0.062, 0.012, 2, [0.5, 0.35, 0.05]);
    },
    extra(g, lod, coat) {
      if (lod === 2) return;
      g.style(coat(0));
      for (let i = 0; i < (lod === 0 ? 30 : 10); i++) {
        const u = (i * 0.618) % 1, a = (i * 2.399) % TAU;
        g.sphere(-0.38 + u * 0.7, 0.61 + Math.sin(a) * 0.19, Math.cos(a) * 0.2, 0.1, 0.09, 0.09, 7, 5);
      }
      g.style(coat(2));
      g.sphere(0.5, 0.92, 0, 0.08, 0.05, 0.075, 7, 5);
    },
  }, rig(0.4, 0.6, -1.3, 0.03, { nod: 0.04, tail: 0.5, lie: 0.32 }), { radius: 0.8 });
}

// red kangaroo
{
  const red = [0.42, 0.17, 0.062];
  def('kangaroo', {
    color: red, belly: [0.62, 0.45, 0.28], legTop: 0.62, knee: 0.3, lz: 0.17, frontX: 0.3, hindX: -0.18, hock: -0.22, hindFootBack: -0.14, kneeFwd: 0.1, footFwd: 0.16,
    legR: [0.045, 0.028, 0.025], hindR: [0.17, 0.07, 0.045], hoof: 0.05,
    body: [[-0.45, 0.62, 0.13, 0.12], [-0.28, 0.7, 0.28, 0.2], [0.0, 0.83, 0.27, 0.19], [0.22, 1.02, 0.21, 0.15], [0.36, 1.18, 0.13, 0.1]],
    neck: { pts: [[0.3, 1.18, 0], [0.42, 1.34, 0], [0.5, 1.46, 0]], r: [0.11, 0.075, 0.065] },
    tail: { pts: [[-0.4, 0.62, 0], [-0.82, 0.32, 0], [-1.28, 0.12, 0], [-1.65, 0.1, 0]], r: [0.12, 0.085, 0.055, 0.03] },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.tube([[0.48, 1.52, 0], [0.62, 1.53, 0], [0.78, 1.46, 0]], [0.082, 0.068, 0.038], sides);
      ear(g, 0.5, 1.58, 0.05, 0.19, 0.075, red, 13, 0.2);
      if (lod === 0) eyes(g, 0.6, 1.56, 0.062, 0.014);
    },
    extra(g, lod, coat) {
      // long hind feet lie flat on the ground
      for (const [s, b] of [[-1, 8], [1, 10]]) {
        g.style(coat(b));
        g.tube([[0.04, 0.07, s * 0.17], [0.36, 0.035, s * 0.17]], [0.052, 0.028], lod === 0 ? 6 : 3);
      }
    },
  }, rig(0.55, 0.7, -0.75, 0.085, { hop: 1, nod: 0.05, tail: 0.12, lie: 0.35 }), { radius: 1.6 });
}

// grey langur / macaque
{
  const grey = [0.30, 0.24, 0.16];
  def('monkey', {
    color: grey, belly: [0.55, 0.48, 0.36], legTop: 0.3, knee: 0.16, lz: 0.085, frontX: 0.15, hindX: -0.16, hock: -0.05, legR: [0.045, 0.027, 0.02], hoof: 0.03,
    body: [[-0.25, 0.4, 0.06, 0.06], [-0.17, 0.39, 0.12, 0.11], [0.02, 0.38, 0.11, 0.1], [0.17, 0.44, 0.11, 0.09], [0.25, 0.48, 0.07, 0.06]],
    neck: { pts: [[0.2, 0.48, 0], [0.25, 0.55, 0], [0.28, 0.6, 0]], r: [0.06, 0.05, 0.045] },
    tail: { pts: [[-0.24, 0.43, 0], [-0.46, 0.5, 0], [-0.55, 0.74, 0], [-0.44, 0.9, 0], [-0.34, 0.84, 0]], r: [0.028, 0.022, 0.019, 0.016, 0.012] },
    head(g, lod, coat) {
      g.style(coat(2));
      g.sphere(0.3, 0.63, 0, 0.075, 0.072, 0.07, lod === 0 ? 12 : 6, lod === 0 ? 9 : 4);
      g.style(flat([0.08, 0.05, 0.04], 2));
      g.sphere(0.355, 0.62, 0, 0.032, 0.045, 0.042, 7, 5);
      ear(g, 0.29, 0.65, 0.065, 0.04, 0.035, grey, 13, 0.2);
      if (lod === 0) eyes(g, 0.38, 0.645, 0.022, 0.009, 2, [0.2, 0.1, 0.01]);
    },
  }, rig(0.5, 0.8, -0.6, 0.03, { nod: 0.08, tail: 0.5, lie: 0.16 }), { radius: 0.6 });
}

// aardvark
{
  const dun = [0.30, 0.17, 0.11];
  def('aardvark', {
    color: dun, legTop: 0.36, knee: 0.18, lz: 0.16, frontX: 0.3, hindX: -0.34, hock: 0.04, legR: [0.09, 0.055, 0.045], hoof: 0.04,
    body: [[-0.58, 0.48, 0.1, 0.09], [-0.42, 0.52, 0.24, 0.2], [-0.08, 0.57, 0.26, 0.22], [0.26, 0.53, 0.2, 0.19], [0.46, 0.48, 0.13, 0.12]],
    neck: { pts: [[0.42, 0.5, 0], [0.56, 0.48, 0], [0.64, 0.46, 0]], r: [0.12, 0.09, 0.075] },
    tail: { pts: [[-0.56, 0.5, 0], [-0.85, 0.3, 0], [-1.1, 0.14, 0]], r: [0.1, 0.055, 0.015] },
    head(g, lod, coat, sides) {
      g.style(coat(2));
      g.tube([[0.62, 0.48, 0], [0.8, 0.42, 0], [0.98, 0.32, 0]], [0.08, 0.05, 0.042], sides);
      g.style(flat([0.4, 0.2, 0.16], 2));
      g.sphere(0.99, 0.315, 0, 0.042, 0.045, 0.05, 7, 5);
      ear(g, 0.64, 0.54, 0.055, 0.22, 0.06, [0.36, 0.2, 0.14], 13, 0.25);
      if (lod === 0) eyes(g, 0.74, 0.49, 0.055, 0.012);
    },
  }, rig(0.38, 0.55, -0.45, 0.02, { nod: 0.06, tail: 0.15, lie: 0.3 }), { radius: 1.1 });
}

export function animalGeometry(name, lod) {
  return quadruped(SPECIES[name].d, lod);
}
export function animalRig(name) {
  const S = SPECIES[name];
  return { pivots: pivots(S.d), gait: S.rig.gait, style: S.rig.style, radius: S.radius || 2 };
}

// ---- birds -----------------------------------------------------------------
// bones: 1/2 one wing (inner, outer), 3/4 the other, 5 legs, 6 a long neck and its head
export const BIRDS = {};
function bird(name, o) {
  BIRDS[name] = o;
}
bird('puffin', { len: 0.3, r: 0.075, span: 0.55, chord: 0.09, body: [0.02, 0.02, 0.025], belly: [0.8, 0.8, 0.76], wing: [0.018, 0.018, 0.022], head: [0.02, 0.02, 0.025], face: [0.75, 0.74, 0.7], beak: [0.85, 0.2, 0.01], beakLen: 0.07, beakH: 0.045, legs: [0.9, 0.3, 0.01], legLen: 0.055, upright: 0.9, flap: [15, 0.9], tail: 0.06, stripe: [0.08, 0.1, 0.16] });
bird('gull', { len: 0.52, r: 0.09, span: 1.35, chord: 0.17, body: [0.8, 0.8, 0.8], belly: [0.84, 0.84, 0.84], wing: [0.36, 0.40, 0.45], tip: [0.03, 0.03, 0.035], head: [0.82, 0.82, 0.82], beak: [0.9, 0.55, 0.02], beakLen: 0.07, beakH: 0.022, legs: [0.8, 0.5, 0.3], legLen: 0.12, upright: 0.15, flap: [6.5, 0.5], tail: 0.14 });
bird('condor', { len: 1.2, r: 0.2, span: 3.0, chord: 0.52, body: [0.012, 0.011, 0.012], belly: [0.016, 0.014, 0.014], wing: [0.012, 0.011, 0.013], tip: [0.008, 0.008, 0.01], head: [0.45, 0.16, 0.12], collar: [0.75, 0.73, 0.68], beak: [0.45, 0.38, 0.22], beakLen: 0.11, beakH: 0.06, legs: [0.2, 0.18, 0.15], legLen: 0.22, upright: 0.3, flap: [3.2, 0.5], tail: 0.34, fingers: true, bar: [0.6, 0.6, 0.62] });
bird('raven', { len: 0.62, r: 0.095, span: 1.2, chord: 0.2, body: [0.008, 0.008, 0.012], belly: [0.01, 0.01, 0.014], wing: [0.008, 0.009, 0.014], head: [0.008, 0.008, 0.012], beak: [0.015, 0.014, 0.014], beakLen: 0.09, beakH: 0.04, legs: [0.02, 0.018, 0.016], legLen: 0.11, upright: 0.3, flap: [6.0, 0.6], tail: 0.2, fingers: true });
bird('vulture', { len: 0.9, r: 0.17, span: 2.4, chord: 0.46, body: [0.09, 0.055, 0.028], belly: [0.3, 0.2, 0.11], wing: [0.075, 0.048, 0.026], tip: [0.02, 0.015, 0.012], head: [0.38, 0.28, 0.2], collar: [0.5, 0.4, 0.26], beak: [0.16, 0.12, 0.07], beakLen: 0.09, beakH: 0.055, legs: [0.28, 0.22, 0.14], legLen: 0.2, upright: 0.45, flap: [3.4, 0.55], tail: 0.22, fingers: true });
bird('cockatoo', { len: 0.5, r: 0.095, span: 1.0, chord: 0.21, body: [0.83, 0.82, 0.76], belly: [0.85, 0.84, 0.78], wing: [0.82, 0.81, 0.74], head: [0.85, 0.84, 0.78], crest: [0.95, 0.7, 0.02], beak: [0.05, 0.045, 0.04], beakLen: 0.05, beakH: 0.055, legs: [0.1, 0.09, 0.085], legLen: 0.07, upright: 0.6, flap: [8.0, 0.8], tail: 0.18 });
bird('toucan', { len: 0.5, r: 0.09, span: 0.9, chord: 0.18, body: [0.01, 0.01, 0.012], belly: [0.012, 0.012, 0.014], wing: [0.01, 0.01, 0.014], head: [0.012, 0.012, 0.014], face: [0.85, 0.72, 0.2], beak: [0.95, 0.36, 0.005], beakLen: 0.19, beakH: 0.065, legs: [0.1, 0.16, 0.3], legLen: 0.06, upright: 0.55, flap: [9.0, 0.7], tail: 0.17, rump: [0.5, 0.02, 0.015] });
bird('macaw', { len: 0.5, r: 0.085, span: 1.05, chord: 0.19, body: [0.55, 0.012, 0.008], belly: [0.6, 0.03, 0.01], wing: [0.012, 0.09, 0.5], tip: [0.01, 0.03, 0.2], head: [0.55, 0.012, 0.008], face: [0.82, 0.75, 0.62], beak: [0.7, 0.62, 0.45], beakLen: 0.065, beakH: 0.07, legs: [0.08, 0.07, 0.065], legLen: 0.06, upright: 0.6, flap: [8.5, 0.75], tail: 0.42, midWing: [0.9, 0.55, 0.01] });
bird('pigeon', { len: 0.3, r: 0.06, span: 0.62, chord: 0.12, body: [0.17, 0.18, 0.21], belly: [0.25, 0.24, 0.25], wing: [0.22, 0.24, 0.28], tip: [0.05, 0.05, 0.06], head: [0.08, 0.1, 0.13], beak: [0.1, 0.09, 0.09], beakLen: 0.028, beakH: 0.018, legs: [0.6, 0.15, 0.12], legLen: 0.045, upright: 0.2, flap: [11, 0.9], tail: 0.09 });
bird('egret', { len: 0.62, r: 0.085, span: 1.3, chord: 0.2, body: [0.86, 0.86, 0.84], belly: [0.86, 0.86, 0.84], wing: [0.85, 0.85, 0.83], head: [0.86, 0.86, 0.84], beak: [0.9, 0.6, 0.02], beakLen: 0.13, beakH: 0.022, legs: [0.03, 0.028, 0.02], legLen: 0.46, upright: 0.25, flap: [4.0, 0.65], tail: 0.1, neck: 0.3 });
bird('ostrich', { len: 1.25, r: 0.36, span: 1.5, chord: 0.46, body: [0.012, 0.01, 0.009], belly: [0.018, 0.014, 0.012], wing: [0.02, 0.016, 0.014], tip: [0.7, 0.68, 0.6], head: [0.46, 0.27, 0.2], face: null, beak: [0.5, 0.3, 0.15], beakLen: 0.09, beakH: 0.04, legs: [0.52, 0.29, 0.2], legLen: 1.12, upright: 0.12, flap: [1.2, 0.08], tail: 0.34, rump: [0.72, 0.7, 0.62], neck: 1.05 });

export function birdGeometry(name, lod) {
  const o = BIRDS[name];
  const g = new Geo();
  const n = lod === 0 ? 10 : 5;
  const L = o.len, r = o.r;
  const y0 = o.legLen + r * 0.9;
  const tilt = o.upright * 0.75;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const P = (x, y, z = 0) => [x * ct - y * st, y0 + x * st + y * ct, z];
  const body = (spec, style) => {
    g.style(style);
    g.tube(spec.map((s) => P(s[0], s[1])), spec.map((s) => [s[2], s[3]]), n);
  };
  body([[-L * 0.34, 0, r * 0.25, r * 0.2], [-L * 0.18, 0, r * 0.85, r * 0.72], [L * 0.04, 0, r, r * 0.92], [L * 0.22, r * 0.12, r * 0.8, r * 0.72], [L * 0.3, r * 0.3, r * 0.42, r * 0.4]], flat(o.body, 0, M.FOLIAGE));
  if (lod === 0) body([[-L * 0.14, -r * 0.3, r * 0.6, r * 0.62], [L * 0.07, -r * 0.34, r * 0.74, r * 0.8], [L * 0.24, -r * 0.02, r * 0.52, r * 0.58]], flat(o.belly, 0));
  // head
  const neck = o.neck || 0;
  const hb = neck ? 6 : 0;
  const hx = L * 0.33 + neck * 0.45, hy = r * 0.72 + neck;
  if (neck) { g.style(flat(o.body, hb)); g.tube([P(L * 0.24, r * 0.2), P(L * 0.36, r * 0.5 + neck * 0.35), P(hx - 0.02, hy - 0.02)], [r * 0.42, r * 0.24, r * 0.22], n); }
  g.style(flat(o.head, hb));
  const H = P(hx, hy);
  const hr = r * (neck ? 0.34 : 0.55);
  g.sphere(H[0], H[1], 0, hr * 1.05, hr, hr * 0.92, lod === 0 ? 10 : 6, lod === 0 ? 7 : 4);
  if (o.face && lod === 0) { g.style(flat(o.face, hb)); for (const s of [-1, 1]) g.sphere(H[0] + hr * 0.38, H[1] - hr * 0.08, s * hr * 0.52, hr * 0.62, hr * 0.6, hr * 0.45, 8, 6); }
  if (o.collar) { g.style(flat(o.collar, 0)); const c = P(L * 0.27, r * 0.34); g.sphere(c[0], c[1], 0, r * 0.3, r * 0.6, r * 0.62, 8, 5); }
  g.style(flat(o.beak, hb, M.PAINT, 0.28));
  g.tube([[H[0] + hr * 0.7, H[1] - hr * 0.05, 0], [H[0] + hr * 0.7 + o.beakLen * 0.55, H[1] - hr * 0.1, 0], [H[0] + hr * 0.7 + o.beakLen, H[1] - hr * 0.1 - o.beakH * 0.45, 0]], [[o.beakH * 0.28, o.beakH * 0.5], [o.beakH * 0.22, o.beakH * 0.42], [0.003, 0.004]], lod === 0 ? 6 : 3);
  if (o.stripe && lod === 0) { g.style(flat(o.stripe, hb)); g.tube([[H[0] + hr * 0.7, H[1] - hr * 0.05, 0], [H[0] + hr * 0.7 + o.beakLen * 0.38, H[1] - hr * 0.07, 0]], [[o.beakH * 0.31, o.beakH * 0.52], [o.beakH * 0.27, o.beakH * 0.48]], 6); }
  if (lod === 0) eyes(g, H[0] + hr * 0.55, H[1] + hr * 0.25, hr * 0.7, hr * 0.13, hb);
  if (o.crest) { g.style(flat(o.crest, hb)); for (let i = 0; i < 4; i++) g.tube([[H[0] - i * 0.012, H[1] + hr * 0.8, 0], [H[0] - 0.05 - i * 0.025, H[1] + hr + 0.07 - i * 0.012, 0]], [0.013, 0.002], 3); }
  // tail fan
  g.style(flat(o.rump || o.body, 0));
  const t0 = P(-L * 0.3, 0), t1 = P(-L * 0.34 - o.tail, -r * 0.2);
  g.card([t0[0], t0[1], -r * 0.3], [t1[0], t1[1], -r * 0.55], [t1[0], t1[1], r * 0.55], [t0[0], t0[1], r * 0.3]);
  // legs
  g.style(flat(o.legs, 5));
  for (const s of [-1, 1]) {
    g.tube([P(0, -r * 0.7, s * r * 0.35), [0.0, 0.008, s * r * 0.35]], Math.max(0.006, r * 0.08), 3);
    g.card([-0.012, 0.004, s * r * 0.35 - 0.016], [0.05 + r * 0.2, 0.004, s * r * 0.35 - 0.026], [0.05 + r * 0.2, 0.004, s * r * 0.35 + 0.026], [-0.012, 0.004, s * r * 0.35 + 0.016]);
  }
  // wings: flat tapered panels from shoulder to tip
  const z0 = r * 0.75, zj = o.span * 0.24 + z0 * 0.4, zt = o.span * 0.5;
  const wy = y0 + r * 0.25;
  for (const [s, inner, outer] of [[-1, 1, 2], [1, 3, 4]]) {
    const c = o.chord;
    const quad = (za, zb, xa0, xa1, xb0, xb1, b, color) => {
      g.style(flat(color, b, M.FOLIAGE));
      g.card([xa1, wy, s * za], [xa0, wy, s * za], [xb0, wy, s * zb], [xb1, wy, s * zb]);
    };
    quad(z0 * 0.4, zj, c * 0.55, -c * 0.55, c * 0.62, -c * 0.42, inner, o.wing);
    if (o.midWing) quad(z0, zj, c * 0.45, c * 0.05, c * 0.5, c * 0.08, inner, o.midWing);
    if (o.bar) quad(z0, zj, c * 0.2, -c * 0.25, c * 0.25, -c * 0.2, inner, o.bar);
    quad(zj, zt * 0.84, c * 0.62, -c * 0.42, c * 0.3, -c * 0.34, outer, o.tip || o.wing);
    if (o.fingers && lod === 0) {
      for (let f = 0; f < 5; f++) {
        const xa = c * (0.3 - f * 0.16), xb = xa - c * 0.12;
        g.style(flat(o.tip || o.wing, outer, M.FOLIAGE));
        g.card([xb, wy, s * zt * 0.83], [xa, wy, s * zt * 0.83], [xa - c * (0.1 + f * 0.09) - 0.01, wy, s * (zt - f * zt * 0.025)], [xa - c * (0.1 + f * 0.09) - 0.035, wy, s * (zt - f * zt * 0.025)]);
      }
    } else quad(zt * 0.84, zt, c * 0.3, -c * 0.34, -c * 0.12, -c * 0.28, outer, o.tip || o.wing);
  }
  return g.build({ bones: true });
}
// joints used in flight: the hip the legs swing back from and the root of the neck
export const birdPose = (name) => {
  const o = BIRDS[name];
  const y0 = o.legLen + o.r * 0.9, tilt = o.upright * 0.75, ct = Math.cos(tilt), st = Math.sin(tilt);
  const P = (x, y) => [x * ct - y * st, y0 + x * st + y * ct];
  return [...P(0, -o.r * 0.7), ...P(o.len * 0.24, o.r * 0.2)];
};
export const birdRig = (name) => {
  const o = BIRDS[name];
  return [o.flap[0], o.flap[1], o.r * 0.55, o.span * 0.24 + o.r * 0.3];
};

// ---- water life ------------------------------------------------------------
// models are about 1 unit long; scale instances to true size
export function fishGeometry(kind, lod) {
  const g = new Geo();
  const n = lod === 0 ? 10 : 5;
  if (kind === 'turtle') {
    g.style(flat([0.10, 0.085, 0.025], 0, M.HIDE, 1.0));
    g.sphere(0, 0.02, 0, 0.45, 0.17, 0.38, n + 6, 8, 0, Math.PI / 2);
    g.style(flat([0.55, 0.45, 0.2], 0));
    g.sphere(0, 0.02, 0, 0.42, 0.09, 0.35, n + 4, 5, -Math.PI / 2, 0);
    g.style(flat([0.14, 0.17, 0.07], 0, M.HIDE, 1.0));
    g.tube([[0.36, 0.02, 0], [0.5, 0.05, 0], [0.64, 0.07, 0]], [0.09, 0.095, 0.06], n);
    eyes(g, 0.6, 0.11, 0.065, 0.018, 0);
    for (const s of [-1, 1]) {
      g.style(flat([0.12, 0.14, 0.055], 1, M.HIDE, 1.0));
      g.card([0.3, 0, s * 0.3], [0.12, 0, s * 0.3], [-0.06, 0, s * 0.62], [0.16, 0, s * 0.66]);
      g.style(flat([0.12, 0.14, 0.055], 2, M.HIDE, 1.0));
      g.card([0.16, 0, s * 0.66], [-0.06, 0, s * 0.62], [-0.26, 0, s * 0.8], [-0.14, 0, s * 0.84]);
      g.card([-0.28, 0, s * 0.25], [-0.42, 0, s * 0.18], [-0.62, 0, s * 0.36], [-0.48, 0, s * 0.44]);
    }
    return g.build({ bones: true });
  }
  if (kind === 'jelly') {
    g.style(flat([0.55, 0.62, 0.8], 0, M.LANTERN, 0));
    g.style({ c: [0.62, 0.66, 0.85], m: M.PLAIN, e: 0, b: 0, p: 0.25 });
    g.sphere(0, 0, 0, 0.5, 0.34, 0.5, n + 4, 7, -0.05, Math.PI / 2);
    g.style({ c: [0.8, 0.35, 0.6], m: M.PLAIN, b: 0, p: 0.4 });
    for (let i = 0; i < (lod === 0 ? 14 : 7); i++) {
      const a = (i / (lod === 0 ? 14 : 7)) * TAU, r = 0.38 - (i % 2) * 0.2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      g.tube([[x, -0.02, z], [x * 1.05, -0.34, z * 1.05], [x * 0.92, -0.68, z * 0.92], [x * 1.1, -1.05 - (i % 3) * 0.1, z * 1.1]], [0.022, 0.016, 0.011, 0.004], 3);
    }
    return g.build({ bones: true });
  }
  const koi = kind === 'koi';
  const body = koi ? [0.85, 0.82, 0.74] : [0.75, 0.75, 0.75];
  g.style(flat(body, 0, M.PAINT, 0.28));
  const spec = [[-0.34, 0, 0.035, 0.02], [-0.18, 0, 0.1, 0.055], [0.04, 0, 0.17, 0.09], [0.24, 0, 0.14, 0.082], [0.4, -0.01, 0.085, 0.055], [0.5, -0.02, 0.02, 0.018]];
  g.tube(spec.map((s) => [s[0], s[1], 0]), spec.map((s) => [s[3], kind === 'long' ? s[2] * 0.6 : s[2]]), n);
  g.style(flat([0.45, 0.45, 0.48], 0, M.PAINT, 0.3));
  g.card([-0.32, 0.02, 0], [-0.5, 0.17, 0], [-0.46, 0.0, 0], [-0.32, -0.02, 0]);
  g.card([-0.32, 0.02, 0], [-0.46, 0.0, 0], [-0.5, -0.17, 0], [-0.32, -0.02, 0]);
  g.card([0.14, 0.15, 0], [-0.14, 0.12, 0], [-0.12, 0.23, 0], [0.02, 0.22, 0]);
  if (lod === 0) {
    for (const s of [-1, 1]) g.card([0.2, -0.06, s * 0.08], [0.08, -0.07, s * 0.085], [0.02, -0.14, s * 0.17], [0.13, -0.12, s * 0.16]);
    eyes(g, 0.38, 0.02, 0.058, 0.019, 0);
    if (koi) {
      g.style(flat([0.85, 0.16, 0.01], 0, M.PAINT, 0.28));
      g.sphere(0.24, 0.07, 0, 0.1, 0.085, 0.078, 8, 5);
      g.sphere(-0.06, 0.08, 0.02, 0.13, 0.095, 0.085, 8, 5);
      g.style(flat([0.03, 0.028, 0.028], 0, M.PAINT, 0.3));
      g.sphere(0.08, 0.11, -0.04, 0.055, 0.06, 0.05, 6, 4);
    }
  }
  return g.build({ bones: true });
}
