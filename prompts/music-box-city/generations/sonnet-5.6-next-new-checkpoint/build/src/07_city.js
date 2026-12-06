// ---------------------------------------------------------------------------
// The city on the cylinder.  Unrolled coordinates: x along the axis, phi around
// (arc = phi * 200 m).  Gravity points at the axis.
// ---------------------------------------------------------------------------
const NSEC = 16, NSLAB = 5;
class Chunk {
  constructor() { this.base = new GB(); this.detail = new GB(); this.trim = new GB(); this.leaf = new GB(); this.cloth = new GB(); this.tower = new GB(); }
}
const CHUNKS = Array.from({ length: NSEC * NSLAB }, () => new Chunk());
function chunkAt(x, phi) {
  const s = Math.floor(mod(phi, TAU) / TAU * NSEC) % NSEC;
  const k = Math.floor(clamp((x + 500) / 1000, 0, 0.9999) * NSLAB);
  return CHUNKS[s * NSLAB + k];
}

const TRAM_RINGS = [3, 9, 15, 24, 31, 37, 44];
const ringHalf = i => TRAM_RINGS.includes(i) ? 3.3 : 2.65;
const LAMP_SP = CIRC / 72;
const lampOff = i => fract(i * 0.618034);

const AVENUES = (() => {
  const r = mulberry32(515);
  return Array.from({ length: 12 }, (_, k) => ((k + 0.5) / 12 * TAU + (r() - 0.5) * 0.07));
})();
const AVE_HALF = 3.6;

const deg = d => d * PI / 180;
const ZONES = [
  { type: 'market', x0: -67.4, x1: -32.8, a0: deg(300), a1: deg(322) },
  { type: 'park', x0: 27.2, x1: 92.8, a0: deg(296), a1: deg(338) },
  { type: 'plaza', x0: -192, x1: -148, a0: deg(334), a1: deg(348) },
  { type: 'park', x0: -272, x1: -212, a0: deg(298), a1: deg(330) },
  { type: 'market', x0: 102.6, x1: 137, a0: deg(18), a1: deg(40) },
  { type: 'park', x0: 207, x1: 266, a0: deg(62), a1: deg(96) },
  { type: 'plaza', x0: 292, x1: 328, a0: deg(336), a1: deg(347) },
  { type: 'market', x0: -328, x1: -292, a0: deg(196), a1: deg(216) },
  { type: 'park', x0: -432, x1: -368, a0: deg(140), a1: deg(180) },
  { type: 'plaza', x0: 372, x1: 428, a0: deg(150), a1: deg(168) },
  { type: 'plaza', x0: -12, x1: 48, a0: deg(110), a1: deg(124) },
  { type: 'park', x0: 330, x1: 392, a0: deg(225), a1: deg(262) },
];
const zoneAt = (x0, x1, a0, a1) => ZONES.find(z => x1 > z.x0 && x0 < z.x1 && a1 / R_CYL > z.a0 && a0 / R_CYL < z.a1);

// the diagonal band the camera will see beneath the comb during the crescendo
function festivalWeight(x, phi) {
  let w = 0;
  for (let t = 25; t <= 37; t += 0.5) {
    const cx = clamp(-400 + (t - 27.1) * 76, -440, 330);
    const dphi = Math.abs(wrapPi(phi + Phi(t) - deg(9)));
    w = Math.max(w, clamp(1.4 - dphi / deg(20)) * clamp(1.5 - Math.abs(x - cx) / 120));
  }
  return clamp(w);
}
const nearHook = (x, phi) => Math.abs(x - HOOK.x) < 130 && Math.abs(wrapPi(phi - HOOK.phi)) < deg(35);

const CROWD = [];      // standing / waving citizens: {x, phi, h, yaw, kind}
const ROOFS = [];      // {x0,x1,a0,a1,h}
const TREES_ON = [];

const PLASTER_COLORS = ['#e9c98f', '#d9906a', '#c7cfa6', '#f0e2c4', '#a9bfd0', '#e3b1a0', '#d8b25f', '#efd9b0', '#b9d0c2', '#cf7f5a'].map(h => col(h));
const SHUTTER_COLORS = ['#2f5a4a', '#7a2f28', '#2c4a72', '#6b4a24', '#40594a'].map(h => col(h));
const AWNING_COLORS = ['#a8322a', '#2f6a68', '#c28a22', '#34507e', '#7a3a63', '#527a2f', '#b8541f'].map(h => col(h));
const FLAG_COLORS = ['#c8372d', '#e8b23a', '#2f7d77', '#3c5fa0', '#e9e0c8', '#8c4273'].map(h => col(h));

// ----------------------------------------------------------------- helpers
function leafCluster(gb, F, cx, cy, cz, rx, ry, rz, count, size, r, tint, sway = 0.12) {
  for (let i = 0; i < count; i++) {
    // points in an ellipsoid, biased to the shell
    let u, v, w, l;
    do { u = r() * 2 - 1; v = r() * 2 - 1; w = r() * 2 - 1; l = u * u + v * v + w * w; } while (l > 1 || l < 0.08);
    const p = [cx + u * rx, cy + v * ry, cz + w * rz];
    const nl = norm3([u / rx, v / ry + 0.25 / ry, w / rz]);
    let t = norm3(cross3(nl, [r() - 0.5, r() - 0.5, r() - 0.5]));
    const b = norm3(cross3(nl, t));
    const h = size * (0.75 + r() * 0.5) / 2;
    const corner = (s, q) => F.p(p[0] + (t[0] * s + b[0] * q) * h, p[1] + (t[1] * s + b[1] * q) * h, p[2] + (t[2] * s + b[2] * q) * h);
    const wn = F.n(nl[0], nl[1], nl[2]);
    const k = 0.75 + 0.45 * clamp((v + 1) / 2) ;
    gb.set(M.LEAF, [tint[0] * k, tint[1] * k, tint[2] * k]).setFace(sway, r());
    gb.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), [[0, 0], [1, 0], [1, 1], [0, 1]], wn);
  }
}
function tree(ch, F, x, y, z, h, r, kind = 0) {
  const tr = h * 0.045 + 0.08;
  ch.base.set(M.BARK, kind === 2 ? [0.9, 0.9, 0.85] : [0.8, 0.7, 0.6]);
  ch.base.prism(F, x, z, y, y + h * 0.5, tr, tr * 0.6, 6, { smooth: true });
  ch.detail.set(M.BARK, [0.7, 0.62, 0.52]);
  for (let i = 0; i < 4; i++) {
    const a = r() * TAU;
    ch.detail.beam(F, [x, y + h * 0.38 + i * h * 0.05, z], [x + Math.cos(a) * h * 0.22, y + h * 0.62 + r() * h * 0.12, z + Math.sin(a) * h * 0.22], tr * 0.6);
  }
  const tints = [[1, 1, 1], [1.25, 1.05, 0.55], [0.75, 0.95, 0.8], [1.5, 0.75, 0.45]];
  const tint = tints[(r() < 0.75) ? 0 : 1 + Math.floor(r() * 3)];
  if (kind === 1) {
    for (let k = 0; k < 4; k++) leafCluster(ch.leaf, F, x, y + h * (0.38 + k * 0.17), z, h * (0.2 - k * 0.04), h * 0.1, h * (0.2 - k * 0.04), 14, h * 0.15, r, [0.62, 0.8, 0.7]);
  } else {
    leafCluster(ch.leaf, F, x, y + h * 0.72, z, h * 0.3, h * 0.28, h * 0.3, 46, h * 0.19, r, tint);
    leafCluster(ch.leaf, F, x + (r() - 0.5) * h * 0.3, y + h * 0.62, z + (r() - 0.5) * h * 0.3, h * 0.2, h * 0.17, h * 0.2, 16, h * 0.17, r, tint);
  }
}
function planter(ch, F, x, y, z, w, d, r) {
  ch.detail.set(M.TIMBER, [0.8, 0.6, 0.45], 0, r());
  ch.detail.box(F, x, y + 0.28, z, w, 0.56, d, { skip: 'bt' });
  leafCluster(ch.leaf, F, x, y + 0.78, z, w * 0.55, 0.42, d * 0.55, Math.min(18, 6 + Math.floor(w * d * 5)), 0.62, r, [1, 1, 1], 0.05);
  if (r.chance(0.5)) for (let i = 0; i < 3; i++) {
    ch.detail.set(M.PAINT, r.pick(FLAG_COLORS));
    ch.detail.box(F, x + (r() - 0.5) * w, y + 0.95 + r() * 0.25, z + (r() - 0.5) * d, 0.13, 0.13, 0.13, { skip: 'bkl' });
  }
}
function railing(gb, F, a, b, y, h = 1.05, spacing = 0.28) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(L / spacing));
  gb.beam(F, [a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.09);
  const tx = dx / (L || 1), tz = dz / (L || 1);
  // flat bar seen from outside and inside: two quads read the same as a square rod
  const bar = (x0, z0, x1, z1, y0, y1) => {
    const A = F.p(x0, y0, z0), B = F.p(x1, y0, z1), C = F.p(x1, y1, z1), D = F.p(x0, y1, z0);
    gb.quad(A, B, C, D); gb.quad(B, A, D, C);
  };
  bar(a[0], a[1], b[0], b[1], y + 0.1, y + 0.15);
  for (let i = 0; i <= n; i++) {
    const x = a[0] + dx * i / n, z = a[1] + dz * i / n, w = (i % 5 === 0 ? 0.075 : 0.038) / 2;
    bar(x - tx * w, z - tz * w, x + tx * w, z + tz * w, y, y + h);
  }
}
// catenary strings in cylinder-local space
function catPoint(p0, p1, sag, u) {
  const p = [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u), lerp(p0[2], p1[2], u)];
  const up = norm3([0, p[1], p[2]]);
  const s = 4 * u * (1 - u) * sag;
  return [p[0], p[1] - up[1] * s, p[2] - up[2] * s];
}
function bunting(ch, p0, p1, sag, r) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  const n = Math.max(3, Math.round(L / 0.62));
  ch.detail.set(M.PAINT, [0.08, 0.05, 0.03]);
  for (let i = 0; i < 8; i++) ch.detail.beam(WORLD, catPoint(p0, p1, sag, i / 8), catPoint(p0, p1, sag, (i + 1) / 8), 0.035);
  for (let i = 0; i < n; i++) {
    const a = catPoint(p0, p1, sag, (i + 0.12) / n), b = catPoint(p0, p1, sag, (i + 0.88) / n);
    const m = catPoint(p0, p1, sag, (i + 0.5) / n);
    const up = norm3([0, m[1], m[2]]);
    const tip = [m[0], m[1] - up[1] * 0.55, m[2] - up[2] * 0.55];
    ch.cloth.set(M.CLOTH, FLAG_COLORS[i % FLAG_COLORS.length]);
    const nr = norm3(cross3([b[0] - a[0], b[1] - a[1], b[2] - a[2]], up));
    const ph = r();
    const i0 = (() => { ch.cloth.setFace(0, ph); return ch.cloth.v(a[0], a[1], a[2], nr[0], nr[1], nr[2], 0, 1); })();
    const i1 = ch.cloth.v(b[0], b[1], b[2], nr[0], nr[1], nr[2], 0.5, 1);
    ch.cloth.setFace(0.22, ph);
    const i2 = ch.cloth.v(tip[0], tip[1], tip[2], nr[0], nr[1], nr[2], 0.25, 0.4);
    ch.cloth.tri(i0, i2, i1);
  }
}
function bulbString(ch, p0, p1, sag, color, s = 0.12) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  const n = Math.max(3, Math.round(L / 0.95));
  ch.detail.set(M.PAINT, [0.05, 0.035, 0.02]);
  for (let i = 0; i < 6; i++) ch.detail.beam(WORLD, catPoint(p0, p1, sag, i / 6), catPoint(p0, p1, sag, (i + 1) / 6), 0.03);
  for (let i = 1; i < n; i++) {
    const p = catPoint(p0, p1, sag, i / n);
    ch.base.set(M.EMIT, color || [1.0, 0.60, 0.24], 0, 0, 4);
    const F = new Frame(p);
    ch.base.prism(F, 0, 0, -0.04 - 1.5 * s, -0.04, 0.02, s, 4);
    ch.base.prism(F, 0, 0, -0.04, -0.04 + 0.75 * s, s, 0.03, 4);
  }
}
const cylPt = (x, phi, h) => { const r = R_CYL + h; return [x, r * Math.cos(phi), -r * Math.sin(phi)]; };

// ---------------------------------------------------------------- buildings
function wallQuad(gb, F, a, b, H, floorH, bayW) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  gb.setFace(L, H - 0.35, floorH, bayW);
  gb.quad(F.p(a[0], 0, a[1]), F.p(b[0], 0, b[1]), F.p(b[0], H, b[1]), F.p(a[0], H, a[1]),
    [[0, -0.35], [L, -0.35], [L, H - 0.35], [0, H - 0.35]]);
}
const faceList = (w, d) => [
  { a: [-w / 2, d / 2], b: [w / 2, d / 2], n: [0, 1], t: [1, 0] },
  { a: [w / 2, -d / 2], b: [-w / 2, -d / 2], n: [0, -1], t: [-1, 0] },
  { a: [w / 2, d / 2], b: [w / 2, -d / 2], n: [1, 0], t: [0, -1], street: true },
  { a: [-w / 2, -d / 2], b: [-w / 2, d / 2], n: [-1, 0], t: [0, 1], street: true },
];

function windowTrim(ch, F, f, w, d, H, floorH, bayW, style, r, opts) {
  const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const nb = Math.max(1, Math.floor((L - 0.5) / bayW)), margin = (L - nb * bayW) / 2;
  const ww = Math.min(1.2, bayW * 0.56), wh = floorH * 0.56, sill = floorH * 0.24;
  const ff = new Frame(F.p(f.a[0], 0.35, f.a[1]), F.n(f.t[0], 0, f.t[1]), F.y, F.n(f.n[0], 0, f.n[1]));
  const stone = style === 3 ? col('#cdbb98') : col('#e2d3ae');
  const T = ch.trim;
  // front, top and underside of a ledge (its ends and back are never seen)
  const ledge = (cx, cy, cz, sx, sy, sz) => T.box(ff, cx, cy, cz, sx, sy, sz, { skip: 'klr' });
  for (let fi = 1; fi * floorH + sill + wh < H - 0.35 - 0.2; fi++) {
    for (let bi = 0; bi < nb; bi++) {
      const cx = margin + (bi + 0.5) * bayW, y = fi * floorH + sill;
      T.set(M.PAINT, stone, 0, 0, 0.8);
      ledge(cx, y - 0.07, 0.07, ww + 0.28, 0.13, 0.2);
      ledge(cx, y + wh + 0.1, 0.045, ww + 0.22, 0.18, 0.11);
      if (opts.shutters) {
        T.set(M.TIMBER, opts.shutterColor, 0, r());
        for (const s of [-1, 1]) T.box(ff, cx + s * (ww / 2 + 0.29), y + wh / 2, 0.05, 0.46, wh, 0.07, { skip: 'klrtb' });
      }
      if (opts.boxes && r.chance(0.2)) {
        T.set(M.TIMBER, [0.6, 0.35, 0.22]);
        T.box(ff, cx, y + 0.1, 0.27, ww, 0.22, 0.24, { skip: 'k' });
        leafCluster(ch.leaf, ff, cx, y + 0.34, 0.3, ww * 0.55, 0.2, 0.17, 5, 0.4, r, r.chance(0.3) ? [2.4, 0.7, 0.5] : [1, 1.1, 0.8], 0.03);
      }
    }
  }
  return { nb, margin, ww, wh, sill };
}

function balcony(ch, F, f, cx, y, width, r) {
  const ff = new Frame(F.p(f.a[0], 0.35, f.a[1]), F.n(f.t[0], 0, f.t[1]), F.y, F.n(f.n[0], 0, f.n[1]));
  const D = 1.05;
  ch.base.set(M.ASHLAR, [0.9, 0.84, 0.72], 0, r());
  ch.base.box(ff, cx, y - 0.1, D / 2, width, 0.2, D, { skip: 'k' });
  ch.base.set(M.BRASS, [0.62, 0.5, 0.32]);
  for (const s of [-1, 1]) ch.base.beam(ff, [cx + s * (width / 2 - 0.2), y - 0.15, 0.7], [cx + s * (width / 2 - 0.2), y - 0.75, 0.0], 0.11);
  ch.detail.set(M.AGED, [0.55, 0.45, 0.3]);
  railing(ch.detail, ff, [cx - width / 2 + 0.05, D - 0.07], [cx + width / 2 - 0.05, D - 0.07], y, 1.05);
  railing(ch.detail, ff, [cx - width / 2 + 0.05, 0.05], [cx - width / 2 + 0.05, D - 0.07], y, 1.05, 0.3);
  railing(ch.detail, ff, [cx + width / 2 - 0.05, D - 0.07], [cx + width / 2 - 0.05, 0.05], y, 1.05, 0.3);
  if (r.chance(0.35)) planter(ch, ff, cx + (r() - 0.5) * (width - 1), y, D - 0.3, 0.8, 0.3, r);
  if (r.chance(0.16)) CROWD.push(crowdFrom(ff, cx + (r() - 0.5) * (width - 0.8), y, D - 0.42, 0, r.chance(0.4) ? 3 : 2));
}

function awning(ch, F, f, cx, width, color, y = 2.75) {
  const ff = new Frame(F.p(f.a[0], 0.35, f.a[1]), F.n(f.t[0], 0, f.t[1]), F.y, F.n(f.n[0], 0, f.n[1]));
  ch.cloth.set(M.CLOTH, color, 0, 0, 0.7).setFace(0, 0);
  const D = 1.35;
  const A = ff.p(cx - width / 2, y + 0.55, 0.03), B = ff.p(cx + width / 2, y + 0.55, 0.03);
  const C = ff.p(cx + width / 2, y, D), E = ff.p(cx - width / 2, y, D);
  ch.cloth.quad(E, C, B, A, [[0, 0], [width, 0], [width, 1.5], [0, 1.5]]);
  const C2 = ff.p(cx + width / 2, y - 0.28, D), E2 = ff.p(cx - width / 2, y - 0.28, D);
  ch.cloth.quad(E2, C2, C, E, [[0, 0], [width, 0], [width, 0.3], [0, 0.3]]);
  ch.detail.set(M.BRASS, [0.6, 0.48, 0.3]);
  for (const s of [-1, 1]) ch.detail.beam(ff, [cx + s * width / 2, y - 0.02, D], [cx + s * width / 2, y - 0.45, 0.02], 0.045);
}

function chimney(ch, F, x, y0, y1, z, r) {
  ch.base.set(M.BRICK, [0.9, 0.82, 0.78], 0, r());
  ch.base.box(F, x, (y0 + y1) / 2, z, 0.85, y1 - y0, 1.15, { skip: 'b' });
  ch.base.set(M.ASHLAR, [0.8, 0.72, 0.6]);
  ch.base.box(F, x, y1 + 0.08, z, 1.05, 0.16, 1.35);
  ch.detail.set(M.TILE, [0.9, 0.8, 0.7]);
  ch.detail.prism(F, x, z - 0.28, y1 + 0.16, y1 + 0.62, 0.17, 0.13, 8, { top: true });
  ch.detail.prism(F, x, z + 0.28, y1 + 0.16, y1 + 0.5, 0.17, 0.13, 8, { top: true });
}

function flatRoofStuff(ch, F, w, d, y, r, fest, modern) {
  const room = Math.max(0, ROOF_MAX + 0.35 - y);
  if (room < 1.2) return;
  const items = Math.floor(2 + r() * 4 + (modern ? 2 : 0));
  for (let k = 0; k < items; k++) {
    const x = (r() - 0.5) * (w - 2.6), z = (r() - 0.5) * (d - 2.6);
    const kind = r.int(0, modern ? 6 : 7);
    if (kind <= 1) planter(ch, F, x, y, z, r.range(1, 2.4), r.range(0.7, 1.2), r);
    else if (kind === 2 && room > 4.5) tree(ch, F, x, y, z, r.range(2.8, Math.min(4.6, room - 0.3)), r, r.chance(0.25) ? 1 : 0);
    else if (kind === 3) {
      // table, chairs and an umbrella
      ch.detail.set(M.TIMBER, [0.75, 0.55, 0.4], 0, r());
      ch.detail.prism(F, x, z, y, y + 0.75, 0.08, 0.08, 6);
      ch.detail.prism(F, x, z, y + 0.73, y + 0.8, 0.62, 0.62, 12, { top: true, bottom: true });
      for (const s of [-1, 1]) { ch.detail.box(F, x + s * 0.95, y + 0.24, z, 0.45, 0.48, 0.45); ch.detail.box(F, x + s * 1.16, y + 0.75, z, 0.07, 0.6, 0.45); }
      if (room > 2.7) {
        ch.detail.set(M.BRASS, [0.7, 0.56, 0.32]); ch.detail.prism(F, x, z, y + 0.8, y + 2.4, 0.035, 0.035, 5);
        ch.cloth.set(M.CLOTH, r.pick(AWNING_COLORS), 0, 0, 0.45).setFace(0, 0);
        ch.cloth.prism(F, x, z, y + 2.0, y + 2.55, 1.35, 0.05, 10);
      }
      if (r.chance(fest)) { CROWD.push(crowdFrom(F, x + 0.9, y, z + 0.4, -PI / 2, 2)); CROWD.push(crowdFrom(F, x - 0.9, y, z - 0.4, PI / 2, 2)); }
    } else if (kind === 4 && room > 2.6) {
      // laundry line
      const L = Math.min(w, d) * 0.62, ax = r.chance(0.5);
      const p0 = ax ? [x - L / 2, z] : [x, z - L / 2], p1 = ax ? [x + L / 2, z] : [x, z + L / 2];
      const cx0 = clamp(p0[0], -w / 2 + 0.5, w / 2 - 0.5), cz0 = clamp(p0[1], -d / 2 + 0.5, d / 2 - 0.5);
      const cx1 = clamp(p1[0], -w / 2 + 0.5, w / 2 - 0.5), cz1 = clamp(p1[1], -d / 2 + 0.5, d / 2 - 0.5);
      ch.detail.set(M.TIMBER, [0.5, 0.35, 0.2]);
      ch.detail.beam(F, [cx0, y, cz0], [cx0, y + 2.2, cz0], 0.09); ch.detail.beam(F, [cx1, y, cz1], [cx1, y + 2.2, cz1], 0.09);
      ch.detail.beam(F, [cx0, y + 2.15, cz0], [cx1, y + 2.15, cz1], 0.025);
      const n = Math.floor(L / 0.85);
      for (let i = 0; i < n; i++) {
        const u0 = (i + 0.1) / n, u1 = (i + 0.8) / n, drop = r.range(0.6, 1.25);
        const q = (u, h) => F.p(lerp(cx0, cx1, u), y + 2.13 - h, lerp(cz0, cz1, u));
        ch.cloth.set(M.CLOTH, r.pick([col('#f1ead8'), col('#b8c9d8'), col('#c9534a'), col('#e5c05a'), col('#f1ead8')]));
        const ph = r();
        const nr = norm3(F.n(-(cz1 - cz0), 0, cx1 - cx0));
        ch.cloth.setFace(0, ph); const a = q(u0, 0), b = q(u1, 0);
        const ia = ch.cloth.v(...a, ...nr, 0, 1), ib = ch.cloth.v(...b, ...nr, 0.7, 1);
        ch.cloth.setFace(0.2, ph); const c = q(u1, drop), e = q(u0, drop);
        const ic = ch.cloth.v(...c, ...nr, 0.7, 0), ie = ch.cloth.v(...e, ...nr, 0, 0);
        ch.cloth.quadI(ie, ic, ib, ia);
      }
    } else if (kind === 5 && room > 2.2) {
      // telescope on its tripod, with a stargazer
      ch.detail.set(M.BRASS, [1, 0.86, 0.55]);
      for (let k2 = 0; k2 < 3; k2++) ch.detail.beam(F, [x + Math.cos(k2 * 2.09) * 0.45, y, z + Math.sin(k2 * 2.09) * 0.45], [x, y + 1.25, z], 0.06);
      ch.detail.beam(F, [x - 0.55, y + 1.15, z], [x + 0.75, y + 1.95, z], 0.19);
      CROWD.push(crowdFrom(F, x - 0.95, y, z, PI / 2, 2));
    } else if (kind === 6 && room > 3.4) {
      // pergola
      ch.detail.set(M.TIMBER, [0.7, 0.48, 0.3], 0, r());
      for (const sx of [-1.4, 1.4]) for (const sz of [-1.1, 1.1]) ch.detail.box(F, x + sx, y + 1.35, z + sz, 0.14, 2.7, 0.14);
      for (let i = -4; i <= 4; i++) ch.detail.box(F, x + i * 0.36, y + 2.76, z, 0.09, 0.14, 2.7);
      leafCluster(ch.leaf, F, x, y + 2.9, z, 1.6, 0.25, 1.3, 20, 0.7, r, [0.95, 1, 0.75], 0.05);
    } else if (kind === 7 && room > 4) {
      ch.base.set(M.TIMBER, [0.7, 0.5, 0.35], 0, r());
      ch.base.prism(F, x, z, y + 0.9, y + 2.7, 0.95, 0.95, 12);
      ch.base.set(M.VERDIGRIS); ch.base.prism(F, x, z, y + 2.7, y + 3.5, 1.1, 0.05, 12);
      ch.detail.set(M.STEEL, [0.4, 0.4, 0.45]);
      for (const sx of [-0.7, 0.7]) for (const sz of [-0.7, 0.7]) ch.detail.box(F, x + sx, y + 0.45, z + sz, 0.1, 0.9, 0.1);
    }
  }
  // watching the comb: people on the roofs, more of them under the festival lights
  const crowdN = Math.floor((fest > 0.2 ? 5 + fest * 19 : (r() < 0.28 ? r() * 3 : 0)));
  for (let k = 0; k < crowdN; k++) {
    CROWD.push(crowdFrom(F, (r() - 0.5) * (w - 1.2), y, (r() - 0.5) * (d - 1.2), r() * TAU, fest > 0.2 && r() < 0.65 ? 3 : 2));
  }
  if (fest > 0.25) {
    // a party on the roof: poles, strings of lamps crossing overhead, pennants
    const top = y + Math.min(3.0, Math.max(1.8, room - 0.2));
    const cs = [[-w / 2 + 0.4, -d / 2 + 0.4], [w / 2 - 0.4, -d / 2 + 0.4], [w / 2 - 0.4, d / 2 - 0.4], [-w / 2 + 0.4, d / 2 - 0.4]];
    ch.detail.set(M.TIMBER, [0.5, 0.34, 0.2]);
    for (const [x, z] of cs) ch.detail.beam(F, [x, y, z], [x, top, z], 0.1);
    const col4 = r.chance(0.7) ? null : r.pick([[1, 0.3, 0.2], [0.45, 0.75, 1], [0.6, 1, 0.55]]);
    bulbString(ch, F.p(cs[0][0], top, cs[0][1]), F.p(cs[2][0], top, cs[2][1]), 0.6, null, 0.2);
    bulbString(ch, F.p(cs[1][0], top, cs[1][1]), F.p(cs[3][0], top, cs[3][1]), 0.6, col4, 0.2);
    for (let i = 0; i < 4; i++) bulbString(ch, F.p(cs[i][0], top, cs[i][1]), F.p(cs[(i + 1) % 4][0], top, cs[(i + 1) % 4][1]), 0.35, null, 0.17);
    if (fest > 0.55) for (let i = 0; i < 4; i += 2) bunting(ch, F.p(cs[i][0], top, cs[i][1]), F.p(cs[i + 1][0], top, cs[i + 1][1]), 0.5, r);
  }
}
// yaw is relative to the frame F; stored relative to the cylinder frame at the person's feet
function crowdFrom(F, x, y, z, yaw, kind) {
  const p = F.p(x, y, z);
  const phi = Math.atan2(-p[2], p[1]);
  const d = F.n(Math.sin(yaw), 0, Math.cos(yaw));
  const yc = Math.atan2(d[0], d[1] * Math.sin(phi) + d[2] * Math.cos(phi));
  return { x: p[0], phi, h: Math.hypot(p[1], p[2]) - R_CYL, yaw: yc, kind };
}

function flatRoof(ch, F, w, d, H, r, mat, tint, parapetMat, parapetTint) {
  ch.base.set(mat, tint, 0, r());
  ch.base.quad(F.p(-w / 2, H, d / 2), F.p(w / 2, H, d / 2), F.p(w / 2, H, -d / 2), F.p(-w / 2, H, -d / 2), [[0, 0], [w, 0], [w, d], [0, d]]);
  ch.base.set(parapetMat, parapetTint, 0, r());
  const ph = Math.min(0.95, ROOF_MAX + 0.35 - H);
  if (ph > 0.2) {
    ch.base.box(F, 0, H + ph / 2, d / 2 - 0.14, w, ph, 0.28, { skip: 'b' });
    ch.base.box(F, 0, H + ph / 2, -d / 2 + 0.14, w, ph, 0.28, { skip: 'b' });
    ch.base.box(F, w / 2 - 0.14, H + ph / 2, 0, 0.28, ph, d - 0.56, { skip: 'bfk' });
    ch.base.box(F, -w / 2 + 0.14, H + ph / 2, 0, 0.28, ph, d - 0.56, { skip: 'bfk' });
  }
}

function pitchedRoof(ch, F, w, d, H, rh, r, mat, tint, wallMat, wallTint) {
  const alongZ = d >= w;
  const G = alongZ ? F : F.sub(0, 0, 0, PI / 2);
  const W = alongZ ? w : d, D = alongZ ? d : w;
  const o = 0.5, oz = 0.12;
  const sl = Math.hypot(W / 2 + o, rh);
  ch.base.set(mat, tint, 0, r());
  const eY = H - o * rh / (W / 2 + o) * 0.2;
  ch.base.quad(G.p(W / 2 + o, eY, D / 2 + oz), G.p(W / 2 + o, eY, -D / 2 - oz), G.p(0, H + rh, -D / 2 - oz), G.p(0, H + rh, D / 2 + oz), [[0, 0], [D, 0], [D, sl], [0, sl]]);
  ch.base.quad(G.p(-W / 2 - o, eY, -D / 2 - oz), G.p(-W / 2 - o, eY, D / 2 + oz), G.p(0, H + rh, D / 2 + oz), G.p(0, H + rh, -D / 2 - oz), [[0, 0], [D, 0], [D, sl], [0, sl]]);
  ch.base.set(wallMat, wallTint, 0, r());
  ch.base.triP(G.p(-W / 2, H, D / 2), G.p(W / 2, H, D / 2), G.p(0, H + rh * (W / (W + 2 * o)), D / 2), [[0, H], [W, H], [W / 2, H + rh]]);
  ch.base.triP(G.p(W / 2, H, -D / 2), G.p(-W / 2, H, -D / 2), G.p(0, H + rh * (W / (W + 2 * o)), -D / 2), [[0, H], [W, H], [W / 2, H + rh]]);
  // fascia boards and ridge
  ch.base.set(M.TIMBER, [0.45, 0.3, 0.2]);
  for (const s of [-1, 1]) ch.base.box(G, s * (W / 2 + o - 0.04), eY - 0.1, 0, 0.1, 0.2, D + oz * 2);
  ch.base.set(M.VERDIGRIS, r.chance(0.5) ? [1, 1, 1] : [1.3, 0.9, 0.7]);
  ch.base.box(G, 0, H + rh + 0.03, 0, 0.26, 0.16, D + oz * 2 + 0.1);
  if (r.chance(0.35) && H + rh + 1.1 < ROOF_MAX) {
    ch.detail.set(M.BRASS);
    for (const s of [-1, 1]) { ch.detail.prism(G, 0, s * D / 2, H + rh, H + rh + 0.8, 0.07, 0.02, 6); ch.detail.sphere(G, 0, H + rh + 0.42, s * D / 2, 0.13, 8, 5); }
  }
  const chim = r.int(1, 3);
  for (let i = 0; i < chim; i++) {
    const cx = (r.chance(0.5) ? -1 : 1) * W * r.range(0.18, 0.34), cz = (r() - 0.5) * (D - 2);
    const top = Math.min(H + rh + r.range(0.3, 1.2), ROOF_MAX - 0.4);
    chimney(ch, G, cx, H + 0.2, Math.max(H + rh * 0.55, top), cz, r);
  }
  const dormers = r.int(0, Math.min(4, Math.floor(D / 3.2)));
  for (let i = 0; i < dormers; i++) {
    const s = r.chance(0.5) ? -1 : 1;
    const cz = -D / 2 + (i + 0.5) * D / dormers + (r() - 0.5) * 0.5;
    const xx = s * (W / 2) * 0.58;
    const yb = H + rh * (1 - 0.58 * W / (W + 2 * o)) - 0.35;
    const dh = Math.min(1.5, ROOF_MAX - yb - 0.6);
    if (dh < 0.9) continue;
    ch.base.set(wallMat, wallTint, 0, r());
    ch.base.box(G, xx, yb + dh / 2, cz, 1.2, dh, 1.35, { skip: 'b' });
    ch.base.set(mat, tint, 0, r());
    const px = xx + s * 0.66;
    ch.base.triP(G.p(px, yb + dh, cz + (s > 0 ? 0.75 : -0.75)), G.p(px, yb + dh, cz - (s > 0 ? 0.75 : -0.75)), G.p(px, yb + dh + 0.6, cz), [[0, 0], [1, 0], [0.5, 0.6]]);
    ch.base.quad(G.p(xx - s * 0.7, yb + dh + 0.62, cz), G.p(xx - s * 0.7, yb + dh, cz + 0.78 * s), G.p(xx + s * 0.72, yb + dh, cz + 0.78 * s), G.p(xx + s * 0.72, yb + dh + 0.62, cz), [[0, 0], [1, 0], [1, 1.4], [0, 1.4]]);
    ch.base.quad(G.p(xx - s * 0.7, yb + dh, cz - 0.78 * s), G.p(xx - s * 0.7, yb + dh + 0.62, cz), G.p(xx + s * 0.72, yb + dh + 0.62, cz), G.p(xx + s * 0.72, yb + dh, cz - 0.78 * s), [[0, 0], [1, 0], [1, 1.4], [0, 1.4]]);
    if (r.chance(0.6)) ch.base.set(M.EMIT, [0.9, 0.55, 0.22], 0, 0, 0); else ch.base.set(M.GLASS);
    const wx = xx + s * 0.606;
    const q = [G.p(wx, yb + 0.35, cz + 0.4 * s), G.p(wx, yb + 0.35, cz - 0.4 * s), G.p(wx, yb + dh - 0.15, cz - 0.4 * s), G.p(wx, yb + dh - 0.15, cz + 0.4 * s)];
    ch.base.quad(q[0], q[1], q[2], q[3], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
}

function oldBuilding(ch, F, w, d, r, fest) {
  const tall = r.chance(0.1);
  // dimensions on a 1/64 m grid so the half-float vertex data matches this code exactly
  const q64 = v => Math.round(v * 64) / 64;
  let H = q64(tall ? r.range(25, 33) : r.range(9, 21));
  const floorH = q64(r.range(3.15, 3.6)), bayW = q64(r.range(2.15, 2.8));
  const sp = r();
  const style = sp < 0.38 ? 0 : sp < 0.78 ? 1 : 3;
  const tint = style === 1 ? r.pick(PLASTER_COLORS) : style === 0 ? r.pick([[1, 0.97, 0.9], [0.92, 0.84, 0.72], [1, 0.9, 0.74], [0.8, 0.78, 0.76]]) : r.pick([[1, 0.95, 0.9], [0.85, 0.75, 0.7], [1, 0.82, 0.68]]);
  const matId = style === 0 ? M.F_STONE : style === 1 ? M.F_PLASTER : M.F_BRICK;
  const seed = r();
  const faces = faceList(w, d);
  ch.base.set(matId, tint, 0, seed);
  for (const f of faces) wallQuad(ch.base, F, f.a, f.b, H, floorH, bayW);
  // string courses and cornice
  const trimTint = style === 3 ? col('#bda982') : col('#d9c9a4');
  const band = (y, h, out) => {
    ch.base.set(M.PAINT, trimTint, 0, 0, 0.82);
    ch.base.box(F, 0, y, d / 2 + out / 2, w + out * 2, h, out, { skip: 'k' });
    ch.base.box(F, 0, y, -d / 2 - out / 2, w + out * 2, h, out, { skip: 'f' });
    ch.base.box(F, w / 2 + out / 2, y, 0, out, h, d, { skip: 'lfk' });
    ch.base.box(F, -w / 2 - out / 2, y, 0, out, h, d, { skip: 'rfk' });
  };
  band(floorH + 0.35, 0.2, 0.13);
  band(H - 0.16, 0.32, 0.34);
  // plinth
  ch.base.set(M.ASHLAR, [0.66, 0.6, 0.52], 0, seed);
  ch.base.box(F, 0, 0.55, d / 2 + 0.03, w + 0.1, 0.55, 0.08, { skip: 'k' });
  ch.base.box(F, 0, 0.55, -d / 2 - 0.03, w + 0.1, 0.55, 0.08, { skip: 'f' });
  // trim, shutters, balconies, awnings on the street fronts
  const shutters = style === 1 && r.chance(0.7);
  const shutterColor = r.pick(SHUTTER_COLORS);
  const awnColor = r.pick(AWNING_COLORS);
  for (const f of faces) {
    if (!f.street) continue;                       // party walls face a neighbour
    const info = windowTrim(ch, F, f, w, d, H, floorH, bayW, style, r, { shutters, shutterColor, boxes: true });
    {
      const nfl = Math.floor((H - 1) / floorH);
      if (r.chance(0.4)) {
        const bi = r.int(0, info.nb - 1);
        const span = r.chance(0.4) ? Math.min(info.nb - bi, 2) : 1;
        for (let fi = 1; fi < nfl; fi++) if (r.chance(0.55)) balcony(ch, F, f, info.margin + (bi + span / 2) * bayW, fi * floorH + 0.12, bayW * span * 0.92, r);
      }
      if (r.chance(0.5)) {
        const n = Math.max(1, Math.floor((info.nb) * r.range(0.4, 1)));
        for (let i = 0; i < n; i++) awning(ch, F, f, info.margin + (i + 0.5) * bayW, bayW * 0.86, awnColor, 2.55);
      }
    }
  }
  const roomLeft = ROOF_MAX + 0.35 - H;
  const rh = Math.min(Math.max(1.8, Math.min(w, d) * r.range(0.3, 0.55)), roomLeft - 0.5);
  if (rh > 1.4 && r.chance(0.66)) {
    const slate = r.chance(0.5);
    pitchedRoof(ch, F, w, d, H, rh, r, slate ? M.SLATE : M.TILE, slate ? r.pick([[1, 1, 1], [0.8, 0.85, 1], [1.1, 0.95, 0.9]]) : r.pick([[1, 1, 1], [0.85, 0.7, 0.65], [1.1, 0.95, 0.75]]), style === 3 ? M.BRICK : style === 0 ? M.ASHLAR : M.PLASTER, tint);
  } else {
    flatRoof(ch, F, w, d, H, r, r.chance(0.5) ? M.FLAG : M.TIMBER, [0.85, 0.74, 0.64], M.ASHLAR, [0.9, 0.82, 0.68]);
    flatRoofStuff(ch, F, w, d, H, r, fest, false);
    // an occasional copper dome or lantern turret
    if (r.chance(0.07) && roomLeft > 5) {
      const rad = Math.min(w, d) * 0.26;
      ch.base.set(M.ASHLAR, [0.95, 0.88, 0.74], 0, r()); ch.base.prism(F, 0, 0, H, H + 2, rad, rad, 8);
      ch.base.set(M.VERDIGRIS);
      const prof = []; const dh = Math.min(rad * 1.1, roomLeft - 3.6);
      for (let i = 0; i <= 7; i++) { const a = i / 7 * PI / 2; prof.push([Math.cos(a) * rad * 1.04 + 0.02, H + 2 + Math.sin(a) * dh]); }
      ch.base.lathe(F, 0, 0, prof, 20);
      ch.base.set(M.BRASS); ch.base.prism(F, 0, 0, H + 2 + dh, H + 2 + dh + 1.2, 0.18, 0.02, 8);
    }
  }
  return H + Math.max(0, rh);
}

function newBuilding(ch, F, w, d, r, fest) {
  const tiers = r.int(2, 4);
  const floorH = Math.round(r.range(3.3, 3.6) * 64) / 64, bayW = Math.round(r.range(2.8, 3.6) * 64) / 64;
  let H = 0, cw = w, cd = d, ox = 0, oz = 0;
  const seed = r();
  const tint = r.pick([[1, 0.97, 0.92], [1.12, 0.92, 0.72], [0.62, 0.66, 0.66], [1.75, 1.7, 1.55], [0.82, 1.02, 0.9], [1.55, 1.38, 1.12]]);
  // slab edges and roof finish vary from house to house
  const slab = r.pick([[M.PAINT, col('#d6ccb6')], [M.PAINT, col('#d6ccb6')], [M.TIMBER, [0.72, 0.56, 0.42]], [M.PAINT, col('#5c564c')], [M.VERDIGRIS, [0.9, 0.9, 0.9]]]);
  const roofKind = r.pick([[M.GRASS, [1, 1, 1]], [M.GRASS, [0.85, 1, 0.8]], [M.FLAG, [0.9, 0.84, 0.76]], [M.TIMBER, [0.85, 0.72, 0.58]], [M.SLATE, [0.9, 0.95, 1.05]]]);
  const finChance = r.chance(0.35) ? 0.5 : 0.08;
  const maxH = Math.min(ROOF_MAX - 0.6, r.range(14, 38));
  for (let k = 0; k < tiers; k++) {
    let th = Math.max(1, Math.round((maxH / tiers) / floorH)) * floorH + (k === 0 ? 0.35 : 0);
    if (H + th > maxH + 0.35) th = Math.floor((maxH + 0.35 - H) / floorH) * floorH;
    if (th < floorH - 0.1) break;
    const G = F.sub(ox, H, oz);
    ch.base.set(M.F_GLASS, tint, 0, seed + k * 0.1);
    for (const f of faceList(cw, cd)) wallQuad(ch.base, G, f.a, f.b, th, floorH, bayW);
    // floor slabs reading as terraces
    ch.base.set(slab[0], slab[1], 0, seed);
    for (let y = floorH + (k === 0 ? 0.35 : 0); y < th - 0.2; y += floorH) {
      ch.base.box(G, 0, y, cd / 2 + 0.18, cw + 0.72, 0.16, 0.36, { skip: 'k' });
      ch.base.box(G, 0, y, -cd / 2 - 0.18, cw + 0.72, 0.16, 0.36, { skip: 'f' });
      ch.base.box(G, cw / 2 + 0.18, y, 0, 0.36, 0.16, cd, { skip: 'lfk' });
      ch.base.box(G, -cw / 2 - 0.18, y, 0, 0.36, 0.16, cd, { skip: 'rfk' });
    }
    // vertical timber fins
    ch.detail.set(M.TIMBER, [0.78, 0.6, 0.44], 0, seed);
    for (const f of faceList(cw, cd)) {
      if (!f.street || !r.chance(finChance)) continue;
      const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
      for (let u = 0.4; u < L - 0.3; u += 2.1) {
        const x = f.a[0] + f.t[0] * u + f.n[0] * 0.14, z = f.a[1] + f.t[1] * u + f.n[1] * 0.14;
        ch.detail.box(G, x, th / 2 + 0.15, z, 0.065, th - 0.5, 0.065, { skip: f.n[0] > 0 ? 'tbl' : 'tbr' });
      }
    }
    H += th;
    const T = F.sub(ox, 0, oz);
    flatRoof(ch, T, cw, cd, H, r, roofKind[0], roofKind[1], slab[0], slab[1]);
    // glass balustrade rail
    ch.detail.set(M.BRASS, [0.9, 0.75, 0.5]);
    const hh = Math.min(1.15, ROOF_MAX + 0.35 - H);
    if (hh > 0.6) {
      const c = [[-cw / 2 + 0.14, cd / 2 - 0.14], [cw / 2 - 0.14, cd / 2 - 0.14], [cw / 2 - 0.14, -cd / 2 + 0.14], [-cw / 2 + 0.14, -cd / 2 + 0.14]];
      for (let i = 0; i < 4; i++) railing(ch.detail, T, c[i], c[(i + 1) % 4], H, hh, 1.3);
    }
    const last = k === tiers - 1 || H + floorH > maxH + 0.35;
    if (!last) {
      const sx = r.range(1.6, 3), sz = r.range(1.6, 3), dx = r.chance(0.5) ? -1 : 1, dz = r.chance(0.5) ? -1 : 1;
      const nw = Math.max(4.5, cw - sx), nd = Math.max(4.5, cd - sz);
      // gardens on the exposed setback
      for (let i = 0; i < 3; i++) planter(ch, T, -dx * (cw / 2 - 0.75), H, (r() - 0.5) * (cd - 2), 0.8, r.range(0.9, 2), r);
      planter(ch, T, (r() - 0.5) * (cw - 2), H, -dz * (cd / 2 - 0.75), r.range(1.2, 2.4), 0.8, r);
      for (let i = 0; i < (fest > 0.2 ? 5 : 1); i++) if (r.chance(0.7)) CROWD.push(crowdFrom(T, -dx * (cw / 2 - 0.5), H, (r() - 0.5) * (cd - 1), -dx * PI / 2, r.chance(0.5) ? 3 : 2));
      ox += dx * (cw - nw) / 2; oz += dz * (cd - nd) / 2; cw = nw; cd = nd;
    } else {
      flatRoofStuff(ch, T, cw, cd, H, r, fest, true);
      break;
    }
  }
  return H;
}

// ------------------------------------------------------------------- city
function buildCity() {
  const r = rngTools(20261204);

  // occupancy of pluck towers: keep buildings clear of their legs
  const byRing = Array.from({ length: N_TEETH }, () => []);
  for (const n of NOTES) byRing[n.tooth].push(mod(n.phi, TAU) * R_CYL);
  const towerNear = (ring, a0, a1) => ring >= 0 && ring < N_TEETH && byRing[ring].some(a => {
    for (const k of [-CIRC, 0, CIRC]) if (a + k > a0 - 5 && a + k < a1 + 5) return true;
    return false;
  });

  // ---- streets
  for (let s = 0; s < NSEC; s++) {
    const p0 = s / NSEC * TAU, p1 = (s + 1) / NSEC * TAU;
    for (let i = 0; i < N_TEETH; i++) {
      const x = toothX(i), hw = ringHalf(i), ch = chunkAt(x, p0 + 0.01);
      ch.base.set(M.COBBLE, i % 7 === 2 ? [1.1, 0.92, 0.8] : [1, 0.97, 0.94], i, hash1(i));
      cylStrip(ch.base, x - hw + 0.45, x + hw - 0.45, p0, p1, 0.07, { step: 0.026 });
      ch.base.set(M.FLAG, [0.96, 0.9, 0.8], i, 0.2);
      cylStrip(ch.base, x - hw, x - hw + 0.45, p0, p1, 0.17, { step: 0.026 });
      cylStrip(ch.base, x + hw - 0.45, x + hw, p0, p1, 0.17, { step: 0.026 });
      ch.base.set(M.ASHLAR, [0.7, 0.62, 0.5], i, 0.4);
      cylWallX(ch.base, x - hw + 0.45, p0, p1, 0.06, 0.17, 1);
      cylWallX(ch.base, x + hw - 0.45, p0, p1, 0.06, 0.17, -1);
      if (TRAM_RINGS.includes(i)) {
        ch.base.set(M.STEEL, [0.85, 0.84, 0.82]);
        for (const dx of [-0.75, 0.75]) { cylStrip(ch.base, x + dx - 0.06, x + dx + 0.06, p0, p1, 0.095, { step: 0.026 }); }
      }
    }
  }
  // avenues run the length of the cylinder
  AVENUES.forEach((phi, k) => {
    const half = AVE_HALF / R_CYL;
    for (let slab = 0; slab < NSLAB; slab++) {
      const x0 = -500 + slab * 200, x1 = x0 + 200;
      const ch = chunkAt((x0 + x1) / 2, phi);
      ch.base.set(M.FLAG, k % 3 === 0 ? [1, 0.9, 0.76] : [0.9, 0.86, 0.8], 0, k * 0.13);
      for (let x = x0; x < x1; x += 20) {
        // skip the canal: bridges carry the avenue over it
        const spans = (x < CANAL.x1 && x + 20 > CANAL.x0) ? [[x, CANAL.x0], [CANAL.x1, x + 20]] : [[x, x + 20]];
        for (const [a, b] of spans) if (b > a + 0.1) cylStrip(ch.base, a, b, phi - half, phi + half, 0.11, { step: 0.006 });
      }
    }
  });

  // ---- buildings, lot by lot
  const aveArcs = AVENUES.map(p => p * R_CYL).sort((a, b) => a - b);
  let nBuildings = 0;
  for (let s = 0; s <= N_TEETH; s++) {
    const xl = s === 0 ? -500 : toothX(s - 1) + ringHalf(s - 1);
    const xr = s === N_TEETH ? 500 : toothX(s) - ringHalf(s);
    if (s === 21) continue;                              // the canal strip
    for (let k = 0; k < aveArcs.length; k++) {
      let a = aveArcs[k] + AVE_HALF + 0.3;
      const end = (k + 1 < aveArcs.length ? aveArcs[k + 1] : aveArcs[0] + CIRC) - AVE_HALF - 0.3;
      while (a < end - 5) {
        let len = r.range(7.5, 15.5);
        if (a + len > end - 5.5) len = end - a;
        const gap = r.chance(0.14) ? r.range(1.2, 2.2) : r.range(0.08, 0.35);
        const a0 = a, a1 = a + len - gap;
        a += len;
        if (a1 - a0 < 4) continue;
        const am0 = mod(a0, CIRC), am1 = am0 + (a1 - a0);
        const z = zoneAt(xl, xr, am0, am1);
        if (z) continue;
        let x0 = xl + 0.12, x1 = xr - 0.12;
        if (towerNear(s - 1, am0, am1)) x0 += 1.55;
        if (towerNear(s, am0, am1)) x1 -= 1.55;
        const w = x1 - x0, d = a1 - a0;
        if (w < 4) continue;
        const xc = (x0 + x1) / 2, phi = mod((am0 + am1) / 2 / R_CYL, TAU);
        const ch = chunkAt(xc, phi);
        const F = cylFrame(xc, phi, -0.35);
        const fest = festivalWeight(xc, phi);
        const district = Math.sin(xc * 0.019 + 1.3) * 0.5 + Math.sin(phi * 3 + xc * 0.007) * 0.4 + (xc < -105 ? 0.42 : -0.12);
        const modern = district + (r() - 0.5) * 0.55 > 0.34 && !nearHook(xc, phi);
        let h;
        if (w > 9 && d > 12 && r.chance(0.28)) {
          // split deep lots into two narrower houses
          const d1 = d * r.range(0.42, 0.58);
          const Fa = cylFrame(xc, mod((am0 + d1 / 2) / R_CYL, TAU), -0.35);
          const Fb = cylFrame(xc, mod((am0 + d1 + (d - d1) / 2) / R_CYL, TAU), -0.35);
          h = modern ? newBuilding(ch, Fa, w, d1 - 0.1, r, fest) : oldBuilding(ch, Fa, w, d1 - 0.1, r, fest);
          h = Math.max(h, modern ? newBuilding(ch, Fb, w, d - d1 - 0.1, r, fest) : oldBuilding(ch, Fb, w, d - d1 - 0.1, r, fest));
          nBuildings += 2;
        } else {
          h = modern ? newBuilding(ch, F, w, d, r, fest) : oldBuilding(ch, F, w, d, r, fest);
          nBuildings++;
        }
        ROOFS.push({ x0, x1, a0: am0, a1: am1, h });
        // brass-paved yard in front of tower set-backs, and festive strings across the street
        if (s > 0 && r.chance(0.12 + fest * 0.5)) {
          const hh = Math.min(h - 1, r.range(5, 9));
          bunting(ch, cylPt(xl + 0.1, phi, hh), cylPt(xl - 2 * ringHalf(s - 1) - 0.1, phi, hh), 0.7, r);
        }
        if (s < N_TEETH && r.chance(fest * 0.8 + 0.025)) {
          const hh = Math.min(h + 0.6, r.range(7, 22));
          bulbString(ch, cylPt(xr - 0.1, phi + r.range(-0.015, 0.015), hh), cylPt(xr + 2 * ringHalf(s) + 0.1, phi + r.range(-0.015, 0.015), hh + r.range(-1.5, 1.5)), r.range(0.6, 1.4),
            r.chance(0.8) ? null : r.pick([[1, 0.25, 0.18], [0.4, 0.75, 1], [0.55, 1, 0.5]]), fest > 0.2 ? 0.2 : 0.12);
        }
        if (fest > 0.35 && r.chance(0.5)) {
          const hh = Math.min(ROOF_MAX - 0.5, h + r.range(0.6, 1.8));
          ch.detail.set(M.TIMBER, [0.5, 0.34, 0.2]);
          for (const sx of [x0 + 0.4, x1 - 0.4]) ch.detail.beam(WORLD, cylPt(sx, phi, h - 3), cylPt(sx, phi, hh), 0.12);
          bulbString(ch, cylPt(x0 + 0.4, phi, hh), cylPt(x1 - 0.4, phi, hh), 0.8, null, 0.2);
        }
      }
    }
  }

  buildZones(r);
  buildCanal(r);
  buildLampsAndSigns(r);
  return nBuildings;
}

function stall(ch, F, r) {
  const color = r.pick(AWNING_COLORS);
  ch.base.set(M.TIMBER, [0.75, 0.52, 0.34], 0, r());
  for (const sx of [-1.35, 1.35]) for (const sz of [-0.85, 0.85]) ch.base.box(F, sx, sz > 0 ? 1.12 : 1.3, sz, 0.1, sz > 0 ? 2.24 : 2.6, 0.1);
  ch.base.box(F, 0, 0.78, 0.45, 2.7, 0.1, 0.95);
  ch.base.box(F, 0, 0.4, 0.9, 2.7, 0.7, 0.07);
  ch.cloth.set(M.CLOTH, color, 0, 0, 0.55).setFace(0, 0);
  ch.cloth.quad(F.p(-1.6, 2.2, 1.35), F.p(1.6, 2.2, 1.35), F.p(1.6, 2.75, -1.0), F.p(-1.6, 2.75, -1.0), [[0, 0], [3.2, 0], [3.2, 2.4], [0, 2.4]]);
  for (let i = 0; i < 8; i++) {
    const x = -1.6 + i * 0.4;
    ch.cloth.triP(F.p(x, 2.2, 1.35), F.p(x + 0.2, 1.9, 1.36), F.p(x + 0.4, 2.2, 1.35), [[x, 0], [x + 0.2, 0.3], [x + 0.4, 0]]);
  }
  const goods = [col('#d0452b'), col('#e8a21f'), col('#6f9a2e'), col('#8a3f6e'), col('#d9c08a')];
  const g = r.pick(goods);
  for (let i = 0; i < 22; i++) {
    ch.detail.set(M.PAINT, r.chance(0.8) ? g : r.pick(goods), 0, 0, 0.45);
    ch.detail.sphere(F, -1.15 + r() * 2.3, 0.92 + r() * 0.08, 0.1 + r() * 0.65, 0.11 + r() * 0.05, 6, 3);
  }
  ch.base.set(M.EMIT, [1, 0.62, 0.26], 0, 0, 0);
  ch.base.sphere(F, r.range(-1, 1), 1.95, 1.2, 0.17, 8, 5, 1.3);
  CROWD.push(crowdFrom(F, r.range(-0.8, 0.8), 0, -0.3, 0, 2));
  for (let i = 0; i < 3; i++) if (r.chance(0.8)) CROWD.push(crowdFrom(F, r.range(-1.4, 1.4), 0, r.range(1.5, 2.5), PI + r.range(-0.5, 0.5), 2));
}

function fountain(ch, F, R, r) {
  ch.base.set(M.ASHLAR, [1, 0.94, 0.8], 0, r());
  ch.base.lathe(F, 0, 0, [[R + 0.5, 0], [R + 0.5, 0.2], [R, 0.3], [R, 0.85], [R - 0.12, 0.98], [R - 0.45, 0.98], [R - 0.5, 0.55]], 40);
  ch.base.set(M.PAINT, [0.02, 0.07, 0.08], 0, 0, 0.06);
  ch.base.prism(F, 0, 0, 0.5, 0.72, R - 0.45, R - 0.45, 40, { top: true });
  ch.base.set(M.BRASS);
  ch.base.lathe(F, 0, 0, [[0.55, 0.5], [0.35, 1.6], [0.25, 2.2], [1.5, 2.6], [1.6, 2.75], [0.3, 2.8], [0.2, 3.7], [0.8, 3.95], [0.85, 4.05], [0.15, 4.1], [0.1, 4.7], [0.28, 4.9], [0.02, 5.3]], 28);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU;
    CROWD.push(crowdFrom(F, Math.sin(a) * (R + 1.2 + r()), 0, Math.cos(a) * (R + 1.2 + r()), a + PI + (r() - 0.5), 2));
  }
}

function buildZones(r) {
  for (const z of ZONES) {
    const parts = Math.ceil((z.a1 - z.a0) / 0.1);
    for (let p = 0; p < parts; p++) {
      const p0 = z.a0 + (z.a1 - z.a0) * p / parts, p1 = z.a0 + (z.a1 - z.a0) * (p + 1) / parts;
      const ch = chunkAt((z.x0 + z.x1) / 2, (p0 + p1) / 2);
      if (z.type === 'park') ch.base.set(M.GRASS, [1, 1, 1], 0, r());
      else ch.base.set(M.FLAG, z.type === 'market' ? [1, 0.88, 0.72] : [1, 0.95, 0.85], 0, r());
      cylStrip(ch.base, z.x0, z.x1, p0, p1, 0.04, { step: 0.02 });
    }
    const w = z.x1 - z.x0, L = (z.a1 - z.a0) * R_CYL;
    const onRing = x => { const i = Math.round((x + 490) / 20); return Math.abs(x - toothX(i)) < ringHalf(i) + 0.8; };
    if (z.type === 'park') {
      const count = Math.floor(w * L / 26);
      for (let k = 0; k < count; k++) {
        const x = z.x0 + 1.5 + r() * (w - 3), phi = z.a0 + (r() * (L - 3) + 1.5) / R_CYL;
        if (onRing(x)) continue;
        const ch = chunkAt(x, phi), F = cylFrame(x, phi, 0);
        tree(ch, F, 0, 0, 0, r.range(5, 13), r, r.chance(0.18) ? 1 : (r.chance(0.12) ? 2 : 0));
        if (r.chance(0.6)) leafCluster(ch.leaf, F, r.range(-2, 2), 0.35, r.range(-2, 2), 0.9, 0.35, 0.9, 10, 0.75, r, r.chance(0.2) ? [2, 0.8, 0.9] : [1.1, 1.15, 0.8], 0.04);
      }
      for (let k = 0; k < w * L / 90; k++) {
        const x = z.x0 + 1.5 + r() * (w - 3), phi = z.a0 + (r() * (L - 3) + 1.5) / R_CYL;
        if (onRing(x)) continue;
        const ch = chunkAt(x, phi), F = cylFrame(x, phi, 0, r() * TAU);
        if (r.chance(0.45)) {
          ch.detail.set(M.TIMBER, [0.65, 0.42, 0.26]);
          ch.detail.box(F, 0, 0.45, 0, 1.8, 0.08, 0.5); ch.detail.box(F, 0, 0.8, -0.24, 1.8, 0.4, 0.07);
          for (const sx of [-0.8, 0.8]) ch.detail.box(F, sx, 0.22, 0, 0.08, 0.45, 0.45);
          if (r.chance(0.6)) CROWD.push(crowdFrom(F, 0, 0, 0.7, 0, 2));
        } else CROWD.push(crowdFrom(F, 0, 0, 0, r() * TAU, 2));
      }
    } else if (z.type === 'market') {
      for (let a = 4; a < L - 3; a += 5.4) {
        for (let x = z.x0 + 3; x < z.x1 - 2; x += 5.2) {
          if (onRing(x) || r.chance(0.12)) continue;
          const phi = z.a0 + (a + r.range(-0.5, 0.5)) / R_CYL;
          stall(chunkAt(x, phi), cylFrame(x + r.range(-0.4, 0.4), phi, 0.04, r.range(-0.12, 0.12) + (r.chance(0.5) ? PI : 0)), r);
        }
      }
      for (let a = 3; a < L; a += 9) {
        const phi = z.a0 + a / R_CYL, ch = chunkAt((z.x0 + z.x1) / 2, phi);
        bunting(ch, cylPt(z.x0 + 0.5, phi, 6), cylPt(z.x1 - 0.5, phi + 0.012, 6.5), 1.3, r);
        bulbString(ch, cylPt(z.x0 + 0.5, phi + 0.022, 5.6), cylPt(z.x1 - 0.5, phi + 0.03, 5.2), 1.4);
        ch.base.set(M.TIMBER, [0.6, 0.4, 0.25]);
        for (const x of [z.x0 + 0.5, z.x1 - 0.5]) ch.base.beam(WORLD, cylPt(x, phi, 0), cylPt(x, phi, 6.6), 0.18);
      }
    } else {
      const phi = (z.a0 + z.a1) / 2;
      let x = (z.x0 + z.x1) / 2;
      const i = Math.round((x + 490) / 20); if (onRing(x)) x = toothX(i) + 10;
      fountain(chunkAt(x, phi), cylFrame(x, phi, 0.04), Math.min(6, w / 5), r);
      for (let k = 0; k < w * L / 55; k++) {
        const xx = z.x0 + 2 + r() * (w - 4), ph = z.a0 + (2 + r() * (L - 4)) / R_CYL;
        CROWD.push(crowdFrom(cylFrame(xx, ph, 0.04), 0, 0, 0, r() * TAU, 2));
      }
      for (let k = 0; k < 12; k++) {
        const xx = r.chance(0.5) ? z.x0 + 2 : z.x1 - 2, ph = z.a0 + (k / 12) * (z.a1 - z.a0);
        if (!onRing(xx)) tree(chunkAt(xx, ph), cylFrame(xx, ph, 0.04), 0, 0, 0, r.range(5, 8), r, 0);
      }
    }
  }
}

function buildCanal(r) {
  const { x0, x1 } = CANAL;
  const xm = (x0 + x1) / 2;
  const qL = toothX(20) + ringHalf(20), qR = toothX(21) - ringHalf(21);
  for (let s = 0; s < NSEC; s++) {
    const p0 = s / NSEC * TAU, p1 = (s + 1) / NSEC * TAU, ch = chunkAt(xm, p0 + 0.01);
    ch.base.set(M.FLAG, [0.98, 0.9, 0.76], 0, 0.7);
    cylStrip(ch.base, qL, x0 - 0.5, p0, p1, 0.1, { step: 0.026 });
    cylStrip(ch.base, x1 + 0.5, qR, p0, p1, 0.1, { step: 0.026 });
    ch.base.set(M.ASHLAR, [1, 0.92, 0.76], 0, 0.1);
    cylStrip(ch.base, x0 - 0.5, x0, p0, p1, 0.26, { step: 0.026 });
    cylStrip(ch.base, x1, x1 + 0.5, p0, p1, 0.26, { step: 0.026 });
    cylWallX(ch.base, x0, p0, p1, -0.15, 0.26, 1);
    cylWallX(ch.base, x1, p0, p1, -0.15, 0.26, -1);
    cylWallX(ch.base, x0 - 0.5, p0, p1, 0.1, 0.26, -1);
    cylWallX(ch.base, x1 + 0.5, p0, p1, 0.1, 0.26, 1);
  }
  // bollards, quay trees and strollers
  for (let a = 3; a < CIRC; a += 7.5) {
    const phi = a / R_CYL, ch = chunkAt(xm, phi);
    for (const [x, side] of [[x0 - 0.25, -1], [x1 + 0.25, 1]]) {
      const F = cylFrame(x, phi, 0.26);
      ch.detail.set(M.AGED, [0.7, 0.55, 0.3]);
      ch.detail.prism(F, 0, 0, 0, 0.55, 0.13, 0.1, 8, { top: true });
      ch.detail.sphere(F, 0, 0.62, 0, 0.14, 8, 5);
      if (r.chance(0.3)) tree(ch, cylFrame(x + side * 1.4, phi + 0.015, 0.1), 0, 0, 0, r.range(4, 7), r, 0);
      if (r.chance(0.25)) CROWD.push(crowdFrom(F, side * 0.9, -0.15, r.range(-2, 2), r() * TAU, 2));
    }
  }
  // arched bridges on the avenues
  for (const phi of AVENUES) {
    const ch = chunkAt(xm, phi), F = cylFrame(xm, phi, 0);
    const W = x1 - x0 + 3, n = 14, hw = AVE_HALF - 0.4;
    const yTop = u => 0.11 + Math.sin(u * PI) * 1.5, yBot = u => -0.9 + Math.sin(u * PI) * 1.95;
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n, a = -W / 2 + W * u0, b = -W / 2 + W * u1;
      ch.base.set(M.COBBLE, [1, 0.95, 0.88]);
      ch.base.quad(F.p(a, yTop(u0), hw), F.p(b, yTop(u1), hw), F.p(b, yTop(u1), -hw), F.p(a, yTop(u0), -hw), [[a, 0], [b, 0], [b, 2 * hw], [a, 2 * hw]]);
      ch.base.set(M.ASHLAR, [1, 0.9, 0.72]);
      const yb0 = Math.min(yBot(u0), yTop(u0) - 0.25), yb1 = Math.min(yBot(u1), yTop(u1) - 0.25);
      ch.base.quad(F.p(a, yb0, hw), F.p(b, yb1, hw), F.p(b, yTop(u1), hw), F.p(a, yTop(u0), hw), [[a, yb0], [b, yb1], [b, yTop(u1)], [a, yTop(u0)]]);
      ch.base.quad(F.p(b, yb1, -hw), F.p(a, yb0, -hw), F.p(a, yTop(u0), -hw), F.p(b, yTop(u1), -hw), [[b, yb1], [a, yb0], [a, yTop(u0)], [b, yTop(u1)]]);
      ch.base.quad(F.p(a, yb0, -hw), F.p(b, yb1, -hw), F.p(b, yb1, hw), F.p(a, yb0, hw), [[a, 0], [b, 0], [b, 2 * hw], [a, 2 * hw]]);
      ch.detail.set(M.BRASS, [0.9, 0.72, 0.42]);
      for (const s of [-1, 1]) {
        ch.detail.beam(F, [a, yTop(u0) + 1.0, s * (hw - 0.12)], [b, yTop(u1) + 1.0, s * (hw - 0.12)], 0.12);
        ch.detail.beam(F, [a, yTop(u0), s * (hw - 0.12)], [a, yTop(u0) + 1.0, s * (hw - 0.12)], 0.08);
        ch.detail.beam(F, [(a + b) / 2, (yTop(u0) + yTop(u1)) / 2, s * (hw - 0.12)], [(a + b) / 2, (yTop(u0) + yTop(u1)) / 2 + 1.0, s * (hw - 0.12)], 0.05);
      }
    }
    for (const sx of [-W / 2, W / 2]) for (const sz of [-hw, hw]) {
      ch.base.set(M.AGED, [0.8, 0.65, 0.4]); ch.base.prism(F, sx, sz, 0, 2.6, 0.14, 0.09, 8);
      ch.base.set(M.EMIT, [1, 0.6, 0.24], 0, 0, 0); ch.base.sphere(F, sx, 2.82, sz, 0.26, 8, 6);
    }
  }
  // locks: mitre gates between stone piers, with a footbridge and balance beams
  for (let k = 0; k < 7; k++) {
    const phi = deg(24) + k / 7 * TAU, ch = chunkAt(xm, phi), F = cylFrame(xm, phi, 0);
    const half = (x1 - x0) / 2;
    ch.base.set(M.ASHLAR, [1, 0.93, 0.78], 0, k * 0.1);
    for (const s of [-1, 1]) ch.base.box(F, s * (half + 0.5), -0.1, 0, 1.4, 2.4, 7, { skip: 'b' });
    for (const off of [-2.6, 2.6]) {
      for (const s of [-1, 1]) {
        const G = new Frame(F.p(s * half, 0, off), F.x, F.y, F.z).sub(0, 0, 0, s * 0.32);
        ch.base.set(M.TIMBER, [0.4, 0.27, 0.18], 0, k * 0.2);
        ch.base.box(G, -s * half / 2, -0.7, 0, half + 0.25, 2.2, 0.4);
        ch.detail.set(M.TIMBER, [0.92, 0.86, 0.72]);
        ch.detail.box(G, s * 1.4, 0.75, 0, 3.4, 0.28, 0.32);
        ch.detail.set(M.STEEL, [0.4, 0.4, 0.45]);
        ch.detail.box(G, -s * half / 2, -0.2, 0.22, half, 0.14, 0.06);
      }
    }
    ch.base.set(M.TIMBER, [0.7, 0.5, 0.32]);
    ch.base.box(F, 0, 0.65, -2.6, 2 * half + 1.6, 0.14, 1.1);
    ch.detail.set(M.BRASS, [0.8, 0.66, 0.4]);
    railing(ch.detail, F, [-half - 0.6, -3.1], [half + 0.6, -3.1], 0.7, 1.0, 0.6);
    for (const s of [-1, 1]) { ch.base.set(M.EMIT, [1, 0.62, 0.26], 0, 0, 0); ch.base.sphere(F, s * (half + 0.8), 2.0, 2.8, 0.24, 8, 5); ch.base.set(M.AGED, [0.7, 0.55, 0.3]); ch.base.prism(F, s * (half + 0.8), 2.8, 1.0, 1.85, 0.08, 0.08, 6); }
  }
}

function buildLampsAndSigns(r) {
  for (let i = 0; i < N_TEETH; i++) {
    const x = toothX(i), off = lampOff(i);
    for (let j = 0; j < 72; j++) {
      const arc = (j + off) * LAMP_SP, phi = arc / R_CYL;
      const side = ((j + i) % 2) < 1 ? 1 : -1;
      const ch = chunkAt(x, phi);
      const F = cylFrame(x + side * 2.35, phi, 0.1);
      ch.base.set(M.AGED, [0.55, 0.42, 0.24], i);
      ch.base.prism(F, 0, 0, 0, 0.35, 0.16, 0.12, 6);
      ch.base.prism(F, 0, 0, 0.35, 3.35, 0.065, 0.05, 6);
      ch.base.set(M.EMIT, [1.0, 0.56, 0.20], i, 0, 1);
      ch.base.prism(F, 0, 0, 3.35, 3.82, 0.14, 0.22, 6, { bottom: true });
      ch.base.set(M.BRASS, [0.8, 0.64, 0.36], i);
      ch.base.prism(F, 0, 0, 3.82, 4.05, 0.3, 0.04, 6, { bottom: true });
    }
  }
  // enamel street signs naming each ring for its note
  const sign = (ch, F, i, y, w, h) => {
    const u0 = (i % 4) * 0.25, v0 = Math.floor(i / 4) * 78 / 1024;
    const u1 = u0 + 0.25, v1 = v0 + 78 / 1024;
    ch.base.set(M.SIGN, [1, 1, 1], i);
    ch.base.quad(F.p(-w / 2, y - h / 2, 0.05), F.p(w / 2, y - h / 2, 0.05), F.p(w / 2, y + h / 2, 0.05), F.p(-w / 2, y + h / 2, 0.05), [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]);
    ch.base.quad(F.p(w / 2, y - h / 2, -0.05), F.p(-w / 2, y - h / 2, -0.05), F.p(-w / 2, y + h / 2, -0.05), F.p(w / 2, y + h / 2, -0.05), [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]);
    ch.base.set(M.BRASS, [0.9, 0.72, 0.4], i);
    ch.base.box(F, 0, y + h / 2 + 0.03, 0, w + 0.08, 0.05, 0.13);
    ch.base.box(F, 0, y - h / 2 - 0.03, 0, w + 0.08, 0.05, 0.13);
  };
  for (let i = 0; i < N_TEETH; i++) {
    const x = toothX(i);
    AVENUES.forEach((p, k) => {
      for (const s of [-1, 1]) {
        if (s > 0 && (k + i) % 2) continue;
        const phi = p + s * (AVE_HALF + 0.8) / R_CYL;
        const ch = chunkAt(x, phi), F = cylFrame(x - (ringHalf(i) - 0.7) * s, phi, 0.12);
        ch.base.set(M.AGED, [0.5, 0.38, 0.22], i);
        ch.base.prism(F, 0, 0, 0, 2.75, 0.055, 0.05, 6);
        sign(ch, F, i, 3.05, 1.9, 0.58);
      }
    });
  }
  // larger hanging signs where the camera flies by at street level
  for (const [i, phi] of STREET_SIGN_SPOTS) {
    const x = toothX(i), ch = chunkAt(x, phi), hw = ringHalf(i);
    const F = cylFrame(x + hw - 0.15, phi, 0.12);
    ch.base.set(M.AGED, [0.6, 0.46, 0.26]);
    ch.base.prism(F, 0, 0, 0, 5.0, 0.09, 0.07, 8);
    ch.base.beam(F, [0, 4.85, 0], [-2.5, 4.85, 0], 0.09);
    ch.base.beam(F, [0, 4.0, 0], [-0.9, 4.85, 0], 0.05);
    sign(ch, new Frame(F.p(-1.55, 0, 0), F.x, F.y, F.z), i, 4.35, 2.4, 0.73);
  }
}
// ring index and angle of the hero street signs (matched to the camera path)
const STREET_SIGN_SPOTS = [[24, deg(306.6)], [24, deg(311.6)], [23, deg(309)]];
