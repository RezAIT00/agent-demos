// Parametric building and street-furniture kit. Everything is authored around the origin,
// ground at y = 0, front facing +z; callers place it with geo.at(x, y, z, yaw, ...).
import { M } from './geo.js';
import { TAU, lerp } from '../lib/math.js';

export const S = (c, m = M.PLAIN, p = 0, e = 0, w = 0) => ({ c, m, p, e, w });

export const C = {
  white: [0.74, 0.72, 0.67], cream: [0.68, 0.58, 0.39], plaster: [0.62, 0.55, 0.43], darkWood: [0.075, 0.042, 0.022], wood: [0.22, 0.13, 0.062],
  paleWood: [0.45, 0.30, 0.15], stone: [0.27, 0.25, 0.22], darkStone: [0.11, 0.105, 0.10], tileJP: [0.075, 0.085, 0.105], terracotta: [0.42, 0.13, 0.055],
  red: [0.42, 0.028, 0.018], vermilion: [0.62, 0.065, 0.014], blue: [0.028, 0.11, 0.34], green: [0.03, 0.17, 0.075], yellow: [0.72, 0.43, 0.03],
  ochre: [0.52, 0.27, 0.06], pink: [0.65, 0.2, 0.24], teal: [0.02, 0.24, 0.24], orange: [0.72, 0.19, 0.015], black: [0.012, 0.012, 0.014],
  steel: [0.30, 0.31, 0.33], darkSteel: [0.065, 0.07, 0.078], mud: [0.36, 0.20, 0.095], sandstone: [0.52, 0.34, 0.18], redSandstone: [0.36, 0.095, 0.045],
  marble: [0.84, 0.80, 0.72], thatch: [0.33, 0.22, 0.085], rope: [0.35, 0.25, 0.13], gold: [1.0, 0.65, 0.2], purple: [0.17, 0.03, 0.22],
};

// ---- openings ------------------------------------------------------------------
// window centred at (x, y) on the wall plane z, facing +z
export function windowAt(g, x, y, z, w, h, { frame = C.darkWood, lit = 0, style = 'plain', sill = true, shutter = null } = {}) {
  if (style === 'shoji') {
    g.style(S([0.66, 0.56, 0.38], M.SHOJI, 0, lit));
    g.quad([x - w / 2, y - h / 2, z + 0.02], [x + w / 2, y - h / 2, z + 0.02], [x + w / 2, y + h / 2, z + 0.02], [x - w / 2, y + h / 2, z + 0.02]);
  } else {
    g.style(S(frame, M.WINDOW, 0, lit));
    g.quad([x - w / 2, y - h / 2, z + 0.02], [x + w / 2, y - h / 2, z + 0.02], [x + w / 2, y + h / 2, z + 0.02], [x - w / 2, y + h / 2, z + 0.02], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  g.style(S(frame, M.WOOD));
  g.box(x, y + h / 2, z + 0.03, w + 0.14, 0.07, 0.09, 'z');
  if (sill) g.box(x, y - h / 2 - 0.08, z + 0.06, w + 0.2, 0.08, 0.15, 'z');
  g.box(x - w / 2 - 0.035, y - h / 2, z + 0.025, 0.07, h, 0.06, 'zyY');
  g.box(x + w / 2 + 0.035, y - h / 2, z + 0.025, 0.07, h, 0.06, 'zyY');
  if (shutter) {
    g.style(S(shutter, M.BOARDS));
    for (const s of [-1, 1]) g.box(x + s * (w / 2 + w * 0.27 + 0.05), y - h / 2, z + 0.05, w * 0.48, h, 0.05, 'z');
  }
}

export function doorAt(g, x, z, w = 1.0, h = 2.1, { color = C.wood, frame = C.darkWood, step = true } = {}) {
  g.style(S(color, M.WOOD));
  g.box(x, 0, z + 0.015, w, h, 0.05, 'zy');
  g.style(S(frame, M.WOOD));
  g.box(x, h, z + 0.04, w + 0.2, 0.1, 0.1, 'z');
  for (const s of [-1, 1]) g.box(x + s * (w / 2 + 0.05), 0, z + 0.04, 0.1, h, 0.1, 'zy');
  g.style(S(C.steel, M.METAL));
  g.sphere(x + w * 0.32, h * 0.48, z + 0.07, 0.035, 0.035, 0.035, 6, 4);
  if (step) {
    g.style(S(C.stone, M.ASHLAR));
    g.box(x, 0, z + 0.28, w + 0.4, 0.14, 0.42, 'y');
  }
}

// four walls with a plinth; returns nothing. skip faces like geo.box
export function walls(g, w, h, d, style, { y = 0, plinth = C.stone, skip = 'yY' } = {}) {
  g.style(style);
  g.box(0, y, 0, w, h, d, skip);
  if (plinth && y === 0) {
    g.style(S(plinth, M.ASHLAR));
    g.box(0, -0.6, 0, w + 0.12, 0.92, d + 0.12, 'y');
  }
}

// distribute windows around all four walls
export function windowGrid(g, w, d, y0, floors, floorH, opts, { r, sides = 'FBLR', spacing = 2.1, size = [0.95, 1.15], litChance = 0.3, door = false, balcony = null } = {}) {
  const faces = { F: [0, w, d / 2], B: [Math.PI, w, d / 2], R: [Math.PI / 2, d, w / 2], L: [-Math.PI / 2, d, w / 2] };
  for (const key of sides) {
    const [yaw, span, off] = faces[key];
    const n = Math.max(1, Math.floor((span - 0.6) / spacing));
    g.at(0, 0, 0, yaw, () => {
      for (let f = 0; f < floors; f++) {
        for (let k = 0; k < n; k++) {
          const x = (k - (n - 1) / 2) * (span / n);
          if (door && f === 0 && key === 'F' && k === Math.floor(n / 2)) { doorAt(g, x, off, 1.05, 2.1, door === true ? {} : door); continue; }
          if (r && r.chance(0.12)) continue;
          windowAt(g, x, y0 + f * floorH + floorH * 0.52, off, size[0], size[1], { ...opts, lit: r && r.chance(litChance) ? r.range(0.35, 0.8) : 0 });
        }
        if (balcony && f > 0 && key === 'F') balconyAt(g, 0, y0 + f * floorH + 0.04, off, span * 0.92, balcony);
      }
    });
  }
}

export function balconyAt(g, x, y, z, w, { depth = 0.75, color = C.darkSteel, slab = C.stone, solid = null } = {}) {
  g.style(S(slab, M.CONCRETE));
  g.box(x, y - 0.1, z + depth / 2, w, 0.12, depth);
  if (solid) {
    g.style(solid);
    g.box(x, y, z + depth - 0.04, w, 0.95, 0.07, 'y');
    return;
  }
  g.style(S(color, M.METAL));
  g.box(x, y + 0.98, z + depth - 0.04, w, 0.055, 0.06);
  const n = Math.floor(w / 0.22);
  for (let i = 0; i <= n; i++) g.box(x - w / 2 + (i * w) / n, y, z + depth - 0.04, 0.025, 0.98, 0.025, 'yY');
  for (const s of [-1, 1]) g.box(x + (s * w) / 2, y + 0.98, z + depth / 2, 0.05, 0.05, depth);
}

// ---- roofs ---------------------------------------------------------------------
// gabled roof: ridge along x
export function gableRoof(g, w, d, y, rise, over, style, { gable = null, ridge = null, thick = 0.1 } = {}) {
  const hw = w / 2 + over, hd = d / 2 + over;
  const slope = Math.hypot(hd, rise * (hd / (d / 2)));
  const drop = rise * (over / (d / 2));
  const eave = y - drop, top = y + rise;
  g.style(style);
  for (const s of [1, -1]) {
    const a = [-hw * s, eave, hd * s], b = [hw * s, eave, hd * s], c = [hw * s, top, 0], e = [-hw * s, top, 0];
    g.quad(a, b, c, e, [[0, 0], [hw * 2, 0], [hw * 2, slope], [0, slope]]);
    g.style(S(C.darkWood, M.WOOD));
    g.quad([b[0], b[1] - thick, b[2]], [a[0], a[1] - thick, a[2]], [e[0], e[1] - thick, e[2]], [c[0], c[1] - thick, c[2]]);
    g.quad([a[0], a[1] - thick, a[2]], [b[0], b[1] - thick, b[2]], b, a);
    g.quad(b, [b[0], b[1] - thick, b[2]], [c[0], c[1] - thick, c[2]], c);
    g.quad([a[0], a[1] - thick, a[2]], a, e, [e[0], e[1] - thick, e[2]]);
    g.style(style);
  }
  g.style(gable || S(C.plaster, M.PLASTER));
  g.triangle([w / 2, y, d / 2], [w / 2, y, -d / 2], [w / 2, y + rise, 0]);
  g.triangle([-w / 2, y, -d / 2], [-w / 2, y, d / 2], [-w / 2, y + rise, 0]);
  g.style(ridge || S(style.c, style.m));
  g.tube([[-hw, top + 0.03, 0], [hw, top + 0.03, 0]], 0.11, 6);
}

// hipped roof with optional concave profile and upturned corners (temples, tiled houses)
export function hipRoof(g, w, d, y, rise, over, style, { flare = 0.0, curve = 1.0, seg = 6, ridgeFrac = null, soffit = C.darkWood, ridgeStyle = null, steps = 4, thick = 0.12 } = {}) {
  const W = w / 2 + over, D = d / 2 + over;
  const topW = ridgeFrac === null ? Math.max(0.05, W - D) : W * ridgeFrac;
  const topD = ridgeFrac === null ? 0.05 : D * ridgeFrac;
  // ring k of the roof surface, k = 0 at the eave
  const ring = (t) => {
    const hw = lerp(W, topW, t), hd = lerp(D, topD, t);
    const yy = y + rise * Math.pow(t, curve);
    const lift = flare * Math.pow(1 - t, 2.2);
    const pts = [];
    const side = (ax, az, bx, bz) => {
      for (let i = 0; i < seg; i++) {
        const u = i / seg, corner = Math.pow(Math.abs(u - 0.5) * 2, 2.4);
        pts.push([lerp(ax, bx, u), yy + lift * corner, lerp(az, bz, u)]);
      }
    };
    side(-hw, hd, hw, hd); side(hw, hd, hw, -hd); side(hw, -hd, -hw, -hd); side(-hw, -hd, -hw, hd);
    return pts;
  };
  const rings = [];
  for (let k = 0; k <= steps; k++) rings.push(ring(k / steps));
  g.style(style);
  const n = seg * 4;
  const vAcc = [0];
  for (let k = 1; k <= steps; k++) vAcc.push(vAcc[k - 1] + Math.hypot((W - topW) / steps, rise / steps));
  for (let k = 0; k < steps; k++) {
    let u = 0;
    for (let i = 0; i < n; i++) {
      const a = rings[k][i], b = rings[k][(i + 1) % n], c = rings[k + 1][(i + 1) % n], e = rings[k + 1][i];
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      g.quad(a, b, c, e, [[u, vAcc[k]], [u + len, vAcc[k]], [u + len, vAcc[k + 1]], [u, vAcc[k + 1]]]);
      u += len;
    }
  }
  // eave edge and underside
  g.style(S(soffit, M.WOOD));
  const low = rings[0];
  for (let i = 0; i < n; i++) {
    const a = low[i], b = low[(i + 1) % n];
    g.quad([a[0], a[1] - thick, a[2]], [b[0], b[1] - thick, b[2]], b, a);
    const ia = [a[0] * (w / 2) / W, y - thick + 0.02, a[2] * (d / 2) / D], ib = [b[0] * (w / 2) / W, y - thick + 0.02, b[2] * (d / 2) / D];
    g.quad([b[0], b[1] - thick, b[2]], [a[0], a[1] - thick, a[2]], ia, ib);
  }
  g.polygon(rings[steps].filter((_, i) => i % seg === 0), false);
  // ridges down each corner
  const rs = ridgeStyle || S(style.c, style.m);
  g.style(rs);
  for (let c = 0; c < 4; c++) {
    const pts = rings.map((rr) => { const p = rr[c * seg]; return [p[0], p[1] + 0.05, p[2]]; });
    g.tube(pts, pts.map((_, i) => 0.09 + 0.04 * (1 - i / steps)), 5);
  }
  if (ridgeFrac === null) g.tube([[-topW, y + rise + 0.07, 0], [topW, y + rise + 0.07, 0]], 0.13, 6);
}

export function flatRoof(g, w, d, y, style, { parapet = 0.45, trim = null } = {}) {
  g.style(S([0.24, 0.21, 0.17], M.CONCRETE));
  g.quad([-w / 2, y + 0.02, d / 2], [w / 2, y + 0.02, d / 2], [w / 2, y + 0.02, -d / 2], [-w / 2, y + 0.02, -d / 2]);
  g.style(style);
  g.box(0, y, d / 2 - 0.09, w, parapet, 0.18, 'y');
  g.box(0, y, -d / 2 + 0.09, w, parapet, 0.18, 'y');
  g.box(w / 2 - 0.09, y, 0, 0.18, parapet, d - 0.36, 'y');
  g.box(-w / 2 + 0.09, y, 0, 0.18, parapet, d - 0.36, 'y');
  if (trim) {
    g.style(trim);
    g.box(0, y + parapet, d / 2 - 0.09, w + 0.1, 0.07, 0.26);
    g.box(0, y + parapet, -d / 2 + 0.09, w + 0.1, 0.07, 0.26);
  }
}

// ---- street furniture --------------------------------------------------------
export function awning(g, x, y, z, w, depth, drop, style, { poles = true, scallop = true } = {}) {
  g.style(style);
  g.card([x - w / 2, y - drop, z + depth], [x + w / 2, y - drop, z + depth], [x + w / 2, y, z], [x - w / 2, y, z], [[0, 0], [w, 0], [w, Math.hypot(depth, drop)], [0, Math.hypot(depth, drop)]]);
  if (scallop) {
    const n = Math.max(3, Math.round(w / 0.35));
    for (let i = 0; i < n; i++) {
      const a = x - w / 2 + (i * w) / n, b = a + w / n;
      g.with({ w: 0.12 }, () => g.card([a, y - drop - 0.18, z + depth + 0.01], [b, y - drop - 0.18, z + depth + 0.01], [b, y - drop, z + depth], [a, y - drop, z + depth], [[a, 0], [b, 0], [b, 0.18], [a, 0.18]]));
    }
  }
  if (poles) {
    g.style(S(C.darkWood, M.WOOD));
    for (const s of [-1, 1]) g.cylinder(x + s * (w / 2 - 0.05), 0, z + depth - 0.05, 0.035, 0.035, y - drop, 6, false);
  }
}

export function post(g, x, z, h, r = 0.06, style = S(C.darkSteel, M.METAL), y = 0) {
  g.style(style);
  g.cylinder(x, y, z, r, r * 0.8, h, 7, true);
}

export function fence(g, pts, { h = 1.0, gap = 1.6, style = S(C.wood, M.WOOD), rails = 2, picket = 0 } = {}) {
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, ay, az] = pts[s], [bx, by, bz] = pts[s + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / gap));
    g.style(style);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      g.box(lerp(ax, bx, t), lerp(ay, by, t) - 0.15, lerp(az, bz, t), 0.09, h + 0.2, 0.09, 'y');
    }
    for (let k = 0; k < rails; k++) {
      const yy = h - 0.08 - (k * (h * 0.6)) / Math.max(1, rails - 1 || 1);
      g.tube([[ax, ay + yy, az], [bx, by + yy, bz]], 0.035, 4, { caps: false });
    }
    if (picket) {
      const m = Math.round(len / picket);
      for (let i = 0; i < m; i++) {
        const t = (i + 0.5) / m;
        g.box(lerp(ax, bx, t), lerp(ay, by, t), lerp(az, bz, t), 0.035, h - 0.05, 0.035, 'y');
      }
    }
  }
}

export function bench(g, w = 1.8, style = S(C.wood, M.WOOD)) {
  g.style(style);
  for (let i = 0; i < 3; i++) g.box(0, 0.44, -0.14 + i * 0.14, w, 0.04, 0.12);
  for (let i = 0; i < 2; i++) g.box(0, 0.62 + i * 0.16, -0.24, w, 0.11, 0.035);
  g.style(S(C.darkSteel, M.METAL));
  for (const s of [-1, 1]) {
    g.box(s * (w / 2 - 0.12), 0, 0.1, 0.06, 0.44, 0.06);
    g.box(s * (w / 2 - 0.12), 0, -0.22, 0.06, 0.95, 0.06);
  }
}

export function table(g, r = 0.45, h = 0.74, style = S(C.white, M.PAINT, 0.4)) {
  g.style(style);
  g.cylinder(0, h - 0.04, 0, r, r, 0.04, 14);
  g.style(S(C.darkSteel, M.METAL));
  g.cylinder(0, 0, 0, 0.04, 0.04, h - 0.04, 6, false);
  g.cylinder(0, 0, 0, 0.24, 0.2, 0.03, 8);
}

export function chair(g, style = S(C.wood, M.WOOD)) {
  g.style(style);
  g.box(0, 0.43, 0, 0.44, 0.05, 0.44);
  g.box(0, 0.48, -0.2, 0.44, 0.46, 0.04);
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) g.box(x, 0, z, 0.045, 0.43, 0.045, 'yY');
}

export function umbrella(g, color, { r = 1.15, h = 2.2, stripes = true, tilt = 0 } = {}) {
  g.style(S(C.white, M.PAINT, 0.4));
  g.cylinder(0, 0, 0, 0.025, 0.025, h, 6, false);
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
    g.style(S(stripes && i % 2 ? C.white : color, M.FABRIC, 0, 0, 0.03));
    const p = (ang, rr, y) => [Math.cos(ang) * rr, y + Math.cos(ang) * tilt * rr, Math.sin(ang) * rr];
    g.card(p(a, r, h - 0.32), p(b, r, h - 0.32), p(b, r * 0.55, h - 0.07), p(a, r * 0.55, h - 0.07));
    g.card(p(a, r * 0.55, h - 0.07), p(b, r * 0.55, h - 0.07), [0, h + 0.04, 0], [0, h + 0.04, 0]);
  }
}

export function crate(g, w = 0.6, h = 0.4, d = 0.45, style = S(C.paleWood, M.WOOD)) {
  g.style(style);
  g.box(0, 0, 0, w, h, d, 'y');
}

export function barrel(g, r = 0.32, h = 0.85, style = S(C.wood, M.WOOD, 1)) {
  g.style(style);
  g.lathe(0, 0, 0, [[r * 0.82, 0], [r, h * 0.3], [r, h * 0.7], [r * 0.82, h]], 12);
  g.cylinder(0, h - 0.02, 0, r * 0.8, r * 0.8, 0.02, 12);
}

export function pot(g, s = 1, style = S(C.terracotta, M.PLAIN, 0.8)) {
  g.style(style);
  g.lathe(0, 0, 0, [[0.14 * s, 0], [0.27 * s, 0.17 * s], [0.25 * s, 0.38 * s], [0.12 * s, 0.5 * s], [0.15 * s, 0.57 * s]], 11);
}

export function sack(g, s = 1, color = [0.42, 0.3, 0.16], fill = null) {
  g.style(S(color, M.FABRIC));
  g.lathe(0, 0, 0, [[0.2 * s, 0], [0.3 * s, 0.14 * s], [0.28 * s, 0.38 * s], [0.24 * s, 0.46 * s], [0.27 * s, 0.5 * s]], 11);
  if (fill) {
    g.style(S(fill, M.GRAIN));
    g.lathe(0, 0.44 * s, 0, [[0.24 * s, 0], [0.14 * s, 0.12 * s], [0.0, 0.2 * s]], 11);
  }
}

// a heaped cone of ground spice or grain in a shallow bowl
export function spiceCone(g, color, r = 0.24, h = 0.42) {
  g.style(S(C.wood, M.WOOD));
  g.lathe(0, 0, 0, [[r * 0.9, 0], [r * 1.2, 0.1], [r * 1.15, 0.12]], 14);
  g.style(S(color, M.GRAIN));
  g.lathe(0, 0.09, 0, [[r * 1.1, 0], [r * 0.62, h * 0.45], [r * 0.18, h * 0.88], [0.0, h]], 14);
}

export function lanternPaper(g, x, y, z, { color = [0.8, 0.12, 0.03], r = 0.17, h = 0.42, glow = 0.55, glyph = 1 } = {}) {
  g.style(S(color, M.LANTERN, glyph, glow));
  g.lathe(x, y, z, [[r * 0.55, 0], [r * 0.92, h * 0.18], [r, h * 0.5], [r * 0.92, h * 0.82], [r * 0.55, h]], 12);
  g.style(S(C.black, M.PLAIN, 0.5));
  g.cylinder(x, y - 0.045, z, r * 0.55, r * 0.55, 0.05, 10);
  g.cylinder(x, y + h, z, r * 0.55, r * 0.55, 0.05, 10);
}

export function lampPost(g, { h = 4.2, arm = 0.7, glow = 0.7, color = C.darkSteel, head = [1.0, 0.72, 0.38] } = {}) {
  g.style(S(color, M.METAL));
  g.cylinder(0, 0, 0, 0.09, 0.055, h, 8);
  g.tube([[0, h - 0.1, 0], [0, h + 0.28, arm * 0.4], [0, h + 0.22, arm]], 0.035, 5);
  g.cylinder(0, h + 0.12, arm, 0.2, 0.08, 0.14, 8);
  g.style(S(head, M.LAMP, 0, glow));
  g.sphere(0, h + 0.06, arm, 0.11, 0.09, 0.11, 8, 5);
}

export function signBoard(g, rect, x, y, z, w, h, { emissive = 0, back = C.darkWood, depth = 0.06 } = {}) {
  g.style(S(back, M.WOOD));
  g.box(x, y - h / 2 - 0.03, z - depth / 2, w + 0.07, h + 0.06, depth);
  g.style(S([1, 1, 1], M.SIGN, 0, emissive));
  g.quad([x - w / 2, y - h / 2, z + 0.006], [x + w / 2, y - h / 2, z + 0.006], [x + w / 2, y + h / 2, z + 0.006], [x - w / 2, y + h / 2, z + 0.006],
    [[rect.u0, rect.v1], [rect.u1, rect.v1], [rect.u1, rect.v0], [rect.u0, rect.v0]]);
}

// textured picture on a plane given by four corners (bl, br, tr, tl)
export function picture(g, rect, p0, p1, p2, p3, { m = M.DECAL, emissive = 0 } = {}) {
  g.style(S([1, 1, 1], m, 0, emissive));
  g.quad(p0, p1, p2, p3, [[rect.u0, rect.v1], [rect.u1, rect.v1], [rect.u1, rect.v0], [rect.u0, rect.v0]]);
}

// sagging cable or rope between two points
export function cable(g, a, b, sag = 0.3, r = 0.014, style = S(C.black, M.PLAIN, 0.6), segs = 7) {
  g.style(style);
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]);
  }
  g.tube(pts, r, 3, { caps: false });
  return pts;
}

// washing (or banners) hung from a line, fluttering
export function laundry(g, a, b, r, { colors, sag = 0.2, size = [0.55, 0.75] } = {}) {
  const pts = cable(g, a, b, sag, 0.008, S(C.rope, M.ROPE), 8);
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const dx = (b[0] - a[0]) / len, dz = (b[2] - a[2]) / len;
  let s = 0.3;
  while (s < len - 0.5) {
    const w = size[0] * r.range(0.6, 1.3), h = size[1] * r.range(0.6, 1.3);
    const t = (s + w / 2) / len;
    const y = lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) - 0.01;
    const x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t);
    g.style(S(r.pick(colors), M.FABRIC, r.chance(0.25) ? r.range(0.2, 0.8) : 0));
    const hw = w / 2;
    // top edge stays on the line, the hem moves with the wind
    const i0 = g.count;
    g.card([x - dx * hw, y - h, z - dz * hw], [x + dx * hw, y - h, z + dz * hw], [x + dx * hw, y, z + dz * hw], [x - dx * hw, y, z - dz * hw]);
    for (let i = i0; i < g.count; i++) g.mat[i * 4 + 3] = g.pos[i * 3 + 1] < -1e9 ? 0 : 0;
    const lowY = [0, 1, 5, 4];
    for (const k of lowY) g.mat[(i0 + k) * 4 + 3] = 0.45;
    s += w + r.range(0.05, 0.3);
  }
  return pts;
}

export function bicycle(g, color = C.red) {
  const wheel = (x) => {
    g.style(S(C.black, M.RUBBER));
    const pts = [];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU; pts.push([x + Math.cos(a) * 0.33, 0.35 + Math.sin(a) * 0.33, 0]); }
    g.tube(pts, 0.022, 4, { caps: false, up: [0, 0, 1] });
    g.style(S(C.steel, M.METAL));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; g.tube([[x + Math.cos(a) * 0.31, 0.35 + Math.sin(a) * 0.31, 0], [x - Math.cos(a) * 0.31, 0.35 - Math.sin(a) * 0.31, 0]], 0.004, 3, { caps: false, up: [0, 0, 1] }); }
  };
  wheel(-0.54);
  wheel(0.54);
  g.style(S(color, M.PAINT));
  const bb = [-0.08, 0.3, 0], seat = [-0.24, 0.8, 0], head = [0.36, 0.78, 0];
  for (const [a, b] of [[bb, seat], [bb, head], [seat, head], [bb, [-0.54, 0.35, 0]], [seat, [-0.54, 0.35, 0]], [head, [0.54, 0.35, 0]]]) g.tube([a, b], 0.017, 4, { caps: false, up: [0, 0, 1] });
  g.tube([head, [0.32, 0.98, 0]], 0.015, 4, { up: [0, 0, 1] });
  g.tube([[0.32, 0.98, -0.25], [0.32, 0.98, 0.25]], 0.012, 4);
  g.style(S(C.black, M.RUBBER));
  g.box(-0.26, 0.82, 0, 0.24, 0.05, 0.1);
  g.style(S(C.steel, M.METAL, 1));
  g.box(0.5, 0.74, 0, 0.26, 0.2, 0.28, 'Y');
}

// low stone wall following ground points [[x, y, z], ...]
export function stoneWall(g, pts, { h = 0.8, t = 0.4, style = S(C.stone, M.ROCK) } = {}) {
  g.style(style);
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, ay, az] = pts[s], [bx, by, bz] = pts[s + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(-(bz - az), bx - ax);
    g.at((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, yaw, () => {
      g.rbox(0, -0.25, 0, len + t * 0.5, h + 0.25, t, 0.08);
    }, 1, 0, Math.atan2(by - ay, len));
  }
}
