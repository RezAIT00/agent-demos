// ---- engrave.js : hand-engraved acanthus scrollwork cut as real relief ----
import { PI, TAU2, DEG, clamp, smooth, mulberry32 } from './math.js';
import { MeshBuilder } from './geometry.js';
import { segDist } from './poly.js';

// A stroke is a tapered polyline: [{x,y,w}]  (w = half width)
function spiral(cx, cy, r0, r1, a0, sweep, w0, w1, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const r = r0 * Math.pow(r1 / r0, u);
    const a = a0 + sweep * u;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), w: w0 + (w1 - w0) * u });
  }
  return pts;
}
function curve(p0, p1, p2, w0, w1, n = 24, bulge = 0) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    pts.push({ x: a * p0[0] + b * p1[0] + c * p2[0], y: a * p0[1] + b * p1[1] + c * p2[1], w: w0 + (w1 - w0) * u + bulge * Math.sin(PI * u) });
  }
  return pts;
}

// build the scroll design along a spine from O out to `end` (local frame u,v)
export function scrollDesign(len, sign = 1) {
  const s = [];
  const m = (u, v) => [u, v * sign];
  const P = (arr) => arr.map((p) => ({ x: p.x, y: p.y * sign, w: p.w }));
  // main vine undulating along the arm
  s.push(curve(m(1.15, -0.05), m(2.1, 0.62), m(3.15, 0.02), 0.095, 0.07, 36));
  s.push(curve(m(3.15, 0.02), m(4.15, -0.60), m(5.05, 0.05), 0.07, 0.045, 36));
  // volutes
  s.push(P(spiral(2.05, -0.02, 0.44, 0.07, 100 * DEG, -480 * DEG, 0.085, 0.022, 70)));
  s.push(P(spiral(3.80, 0.10, 0.38, 0.06, -95 * DEG, 470 * DEG, 0.075, 0.020, 70)));
  s.push(P(spiral(4.95, -0.17, 0.25, 0.05, 80 * DEG, -420 * DEG, 0.055, 0.018, 50)));
  // acanthus leaves springing from the vine
  const leaf = (a, b, c, w) => s.push(curve(m(...a), m(...b), m(...c), 0.02, 0.012, 20, w));
  leaf([1.35, 0.15], [1.55, 0.62], [2.05, 0.62], 0.10);
  leaf([2.45, 0.40], [2.75, 0.72], [3.20, 0.55], 0.09);
  leaf([2.62, 0.28], [3.00, 0.24], [3.18, 0.38], 0.06);
  leaf([2.75, -0.42], [3.00, -0.72], [3.55, -0.58], 0.10);
  leaf([3.30, -0.12], [3.20, -0.40], [2.80, -0.40], 0.07);
  leaf([4.25, -0.45], [4.50, -0.68], [4.80, -0.58], 0.075);
  leaf([4.40, 0.28], [4.65, 0.58], [5.10, 0.40], 0.085);
  leaf([1.20, -0.30], [1.45, -0.68], [1.90, -0.66], 0.09);
  return s;
}

export function makeEngravingField(arms, opts = {}) {
  // arms: [{angle, len}] design instances rotated about the balance axis
  const strokes = [];
  for (const arm of arms) {
    const c = Math.cos(arm.angle), s = Math.sin(arm.angle);
    for (const st of scrollDesign(arm.len, arm.sign)) {
      strokes.push(st.map((p) => ({ x: c * p.x - s * p.y, y: s * p.x + c * p.y, w: p.w })));
    }
  }
  // spatial hash
  const cell = 0.35, hash = new Map();
  strokes.forEach((st, si) => {
    for (let i = 0; i + 1 < st.length; i++) {
      const a = st[i], b = st[i + 1], w = Math.max(a.w, b.w) + 0.12;
      for (let gx = Math.floor((Math.min(a.x, b.x) - w) / cell); gx <= Math.floor((Math.max(a.x, b.x) + w) / cell); gx++) {
        for (let gy = Math.floor((Math.min(a.y, b.y) - w) / cell); gy <= Math.floor((Math.max(a.y, b.y) + w) / cell); gy++) {
          const k = gx * 4096 + gy;
          let l = hash.get(k); if (!l) hash.set(k, l = []);
          l.push([a, b, si]);
        }
      }
    }
  });
  // returns {raise (signed distance inside leaf: >0 inside), vein distance, t}
  return (x, y) => {
    const l = hash.get(Math.floor(x / cell) * 4096 + Math.floor(y / cell));
    if (!l) return { inside: -1, vein: 1, w: 0.05 };
    let best = -1, vein = 1, bw = 0.05;
    for (const [a, b] of l) {
      const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1e-9;
      const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / L2, 0, 1);
      const d = Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
      const w = a.w + (b.w - a.w) * t;
      const v = w - d;
      if (v > best) { best = v; bw = w; vein = d; }
    }
    return { inside: best, vein, w: bw };
  };
}

// Heightfield top face clipped to the region sdf(x,y) < 0.
export function engravedFace(sdf, box, z, field, opt = {}) {
  const res = opt.res ?? 0.016, depth = opt.depth ?? 0.085, border = opt.border ?? 0.16;
  const centre = opt.collar ?? 1.08;
  const flats = opt.flats ?? [];
  const rnd = mulberry32(9917);
  const [x0, y0, x1, y1] = box;
  const nx = Math.ceil((x1 - x0) / res), ny = Math.ceil((y1 - y0) / res);
  const S = new Float32Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) S[j * (nx + 1) + i] = sdf(x0 + i * res, y0 + j * res);
  const height = (x, y, d) => {
    // d = distance inside the region boundary
    let edge = d - border;
    const rc = Math.hypot(x, y) - centre;
    edge = Math.min(edge, rc);
    for (const f of flats) edge = Math.min(edge, Math.hypot(x - f[0], y - f[1]) - f[2]);
    if (edge <= 0) return { h: 0, s: edge > -0.035 ? 1 : 0 };
    const k = clamp(edge / 0.035, 0, 1); // bevel at the start of the sunk ground
    const f = field(x, y);
    // stippled ground
    const stip = (Math.sin(x * 149.0) * Math.sin(y * 163.0) + Math.sin((x + y) * 97.0) * 0.6) * 0.006;
    if (f.inside > 0) {
      // raised leaf: rounded shoulders with a burin-cut mid vein
      const shoulder = clamp(f.inside / 0.04, 0, 1);
      const rise = -depth * (1 - Math.sin(shoulder * PI / 2));
      const vw = Math.min(0.028, f.w * 0.42);
      const vein = f.w > 0.035 && f.vein < vw ? -(1 - f.vein / vw) * 0.055 : 0;
      return { h: (rise + vein) * k, s: 4 };
    }
    return { h: (-depth + stip) * k, s: k < 1 ? 1 : 3 };
  };
  const mb = new MeshBuilder();
  const vid = new Map();
  const vert = (x, y, key) => {
    if (key !== undefined && vid.has(key)) return vid.get(key);
    const d = -sdf(x, y);
    const e = 0.006;
    const H = (px, py) => height(px, py, -sdf(px, py)).h;
    const c = height(x, y, d);
    const hx = (H(x + e, y) - H(x - e, y)) / (2 * e), hy = (H(x, y + e) - H(x, y - e)) / (2 * e);
    const l = Math.hypot(hx, hy, 1);
    const id = mb.v(x, y, z + c.h, -hx / l, -hy / l, 1 / l, c.s);
    if (key !== undefined) vid.set(key, id);
    return id;
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i;
      const vals = [S[k], S[k + 1], S[k + nx + 2], S[k + nx + 1]];
      const inside = vals.filter((v) => v < 0).length;
      if (!inside) continue;
      const cx = [x0 + i * res, x0 + (i + 1) * res, x0 + (i + 1) * res, x0 + i * res];
      const cy = [y0 + j * res, y0 + j * res, y0 + (j + 1) * res, y0 + (j + 1) * res];
      const keys = [k, k + 1, k + nx + 2, k + nx + 1];
      if (inside === 4) {
        const a = vert(cx[0], cy[0], keys[0]), b = vert(cx[1], cy[1], keys[1]), c = vert(cx[2], cy[2], keys[2]), d = vert(cx[3], cy[3], keys[3]);
        mb.quad(a, b, c, d);
      } else {
        const poly = [];
        for (let e = 0; e < 4; e++) {
          const f = (e + 1) % 4;
          if (vals[e] < 0) poly.push(vert(cx[e], cy[e], keys[e]));
          if ((vals[e] < 0) !== (vals[f] < 0)) {
            const t = vals[e] / (vals[e] - vals[f]);
            poly.push(vert(cx[e] + (cx[f] - cx[e]) * t, cy[e] + (cy[f] - cy[e]) * t));
          }
        }
        for (let q = 1; q + 1 < poly.length; q++) mb.tri(poly[0], poly[q], poly[q + 1]);
      }
    }
  }
  return mb.build();
}
