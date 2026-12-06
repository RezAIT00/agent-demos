// The Taj Mahal complex: the tomb on its marble plinth with four leaning minarets,
// the red sandstone mosque and its answering guest house, the great gate with its row
// of eleven little domes, the forecourt, and the quartered garden around a long
// reflecting pool. Wedge-local frame: +x towards the rim, so the garden front of
// everything faces -x.
import { M } from '../geo.js';
import { S, C, picture, bench } from '../kit.js';
import { TAJ, MOSQUE_Z, GARDEN, POOL, GATE, FORECOURT } from '../../layout/india.js';
import { Path, ACT, AACT, BACT, SARIS } from '../life.js';
import { mill, stroll, stall } from './common.js';
import { rng, TAU, lerp, smooth, clamp } from '../../lib/math.js';

const MARBLE = [0.86, 0.815, 0.735];
const MARBLE_SHADE = [0.70, 0.665, 0.61];
const RED = [0.37, 0.098, 0.045];
const RED_DARK = [0.2, 0.052, 0.026];
const BUFF = [0.58, 0.40, 0.23];
const GOLD = [1.0, 0.68, 0.24];

const mw = () => S(MARBLE, M.MARBLE);
const mp = () => S(MARBLE, M.PAINT, 0.38);      // smooth polished marble for mouldings
const ms = () => S(MARBLE_SHADE, M.MARBLE);
const inlay = () => S(MARBLE, M.INLAY);
const rs = () => S(RED, M.SANDSTONE);
const rsm = () => S(RED, M.PLAIN, 0.82);
const gold = () => S(GOLD, M.GOLD, 0.3, 0.12);
const shadow = () => S([0.045, 0.036, 0.028], M.PLAIN, 0.9);

export const heading = (dx, dz) => Math.atan2(-dz, dx);
export const facing = (dx, dz) => Math.atan2(dx, dz);
export const VISITOR = ['sari', 'sari', 'man', 'woman', 'kurta', 'man', 'photog'];

// ---- pointed arches -----------------------------------------------------------
// outline of a four-centred arch from the left springing point to the right one
export function archPts(cx, W, spring, apex, n = 10) {
  const hw = W / 2, rise = apex - spring;
  const half = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * u * hw + 3 * u * u * t * hw + 3 * u * t * t * hw * 0.46;
    const y = u * u * u * spring + 3 * u * u * t * (spring + rise * 0.6) + 3 * u * t * t * (spring + rise * 0.8) + t * t * t * apex;
    half.push([x, y]);
  }
  return half.map(([x, y]) => [cx - x, y]).concat(half.slice(0, -1).reverse().map(([x, y]) => [cx + x, y]));
}

// one rectangle of wall facing +z with a pointed-arch recess in it
export function bay(g, { x0, x1, y0, y1, z = 0, cx = null, W, base = null, spring, apex, depth = 1.5, wall, reveal = null, back = null, spandrel = null, frameTop = null, trim = null, trimR = 0.1, n = 10 }) {
  const c = cx ?? (x0 + x1) / 2;
  const b = base ?? y0;
  const xl = c - W / 2, xr = c + W / 2;
  const pts = archPts(c, W, spring, apex, n);
  const q = (ax, ay, bx, by, cx2, cy2, dx, dy, zz) => g.quad([ax, ay, zz], [bx, by, zz], [cx2, cy2, zz], [dx, dy, zz], [[ax, ay], [bx, by], [cx2, cy2], [dx, dy]]);
  g.style(wall);
  if (xl > x0 + 0.001) q(x0, y0, xl, y0, xl, y1, x0, y1, z);
  if (x1 > xr + 0.001) q(xr, y0, x1, y0, x1, y1, xr, y1, z);
  if (b > y0 + 0.001) q(xl, y0, xr, y0, xr, b, xl, b, z);
  const ft = frameTop ?? y1;
  g.style(spandrel || wall);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    q(ax, ay, bx, by, bx, ft, ax, ft, z);
  }
  if (ft < y1 - 0.001) { g.style(wall); q(xl, ft, xr, ft, xr, y1, xl, y1, z); }
  // reveal
  const zi = z - depth;
  g.style(reveal || wall);
  g.quad([xl, b, z], [xl, b, zi], [xl, spring, zi], [xl, spring, z]);
  g.quad([xr, b, zi], [xr, b, z], [xr, spring, z], [xr, spring, zi]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    g.quad([ax, ay, z], [ax, ay, zi], [bx, by, zi], [bx, by, z]);
  }
  g.quad([xl, b + 0.005, z], [xr, b + 0.005, z], [xr, b + 0.005, zi], [xl, b + 0.005, zi]);
  if (back) {
    g.style(back);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      q(ax, b, bx, b, bx, by, ax, ay, zi);
    }
  }
  if (trim) {
    g.style(trim);
    const line = [[xl, b, z + 0.03], ...pts.map(([px, py]) => [px, py, z + 0.03]), [xr, b, z + 0.03]];
    g.tube(line, trimR, 6, { caps: false });
  }
}

// carved lattice screen: dark opening crossed by marble bars
export function jali(g, x, y, z, w, h, style, { step = 0.42, bar = 0.07 } = {}) {
  g.style(shadow());
  g.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]);
  g.style(style);
  const nx = Math.round(w / step), ny = Math.round(h / step);
  for (let i = 0; i <= nx; i++) g.box(x - w / 2 + (i * w) / nx, y, z + 0.03, bar, h, 0.05, 'zyY');
  for (let j = 0; j <= ny; j++) g.box(x, y + (j * h) / ny - bar / 2, z + 0.035, w, bar, 0.04, 'zxX');
}

// ---- domes and kiosks ----------------------------------------------------------
// bulbous dome with lotus crown and gilded finial; r = drum radius, h = dome height
export function onionDome(g, y, r, h, style, { seg = 40, finial = h * 0.32, bulge = 1.17, lotus = true } = {}) {
  const prof = [[1.0, 0], [1.105, 0.09], [bulge, 0.235], [bulge * 0.985, 0.37], [1.05, 0.51], [0.9, 0.635], [0.69, 0.75], [0.47, 0.842], [0.27, 0.915], [0.13, 0.965], [0.065, 1.0]];
  g.style(style);
  g.lathe(0, y, 0, prof.map(([a, b]) => [a * r, b * h]), seg, { uScale: r });
  if (lotus) {
    g.style(S(style.c, M.PAINT, 0.4));
    g.lathe(0, y + h - 0.02, 0, [[0.065 * r, 0], [0.21 * r, h * 0.025], [0.12 * r, h * 0.055], [0.05 * r, h * 0.075], [0.028 * r, h * 0.095]], Math.max(10, seg >> 1));
    // inverted petals hugging the crown
    const petals = Math.max(8, Math.round(r * 2.2));
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU, c = Math.cos(a), s = -Math.sin(a);
      const at = (rr, yy, side) => [c * rr * r - s * side, y + yy * h, s * rr * r + c * side];
      const wPet = (r * 1.5) / petals;
      g.triangle(at(0.2, 0.935, -wPet * 0.55), at(0.31, 0.868, 0), at(0.2, 0.935, wPet * 0.55));
    }
  }
  const yf = y + h * (lotus ? 1.08 : 1.0);
  g.style(gold());
  g.cylinder(0, yf - 0.1, 0, 0.022 * r, 0.012 * r, finial, 6, false);
  g.sphere(0, yf + finial * 0.12, 0, 0.1 * r, finial * 0.085, 0.1 * r, 10, 7);
  g.sphere(0, yf + finial * 0.34, 0, 0.065 * r, finial * 0.062, 0.065 * r, 10, 7);
  g.sphere(0, yf + finial * 0.5, 0, 0.042 * r, finial * 0.045, 0.042 * r, 8, 6);
  // crescent
  const cr = 0.085 * r, cy = yf + finial * 0.78;
  const arc = [];
  for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.72 + (i / 10) * Math.PI * 1.56; arc.push([Math.cos(a) * cr, cy + Math.sin(a) * cr, 0]); }
  g.tube(arc, arc.map((_, i) => 0.005 + 0.011 * r * Math.sin((i / 10) * Math.PI) * 0.35), 5);
}

// open eight-column kiosk with arches, eave and little dome
export function chhatri(g, x, y, z, r, colH, { style = mp(), domeStyle = mw(), columns = 8, domeH = null, eave = true, seg = 24, finial = null, plinth = true } = {}) {
  g.at(x, y, z, 0, () => {
    g.style(style);
    if (plinth) g.cylinder(0, -0.1, 0, r * 1.18, r * 1.14, 0.1 + r * 0.14, columns, true);
    const base = plinth ? r * 0.14 : 0;
    const cr = r * 0.9;
    const corner = (i) => { const a = ((i + 0.5) / columns) * TAU; return [Math.cos(a) * cr, -Math.sin(a) * cr]; };
    for (let i = 0; i < columns; i++) {
      const [px, pz] = corner(i);
      g.style(style);
      g.cylinder(px, base, pz, r * 0.075, r * 0.062, colH * 0.74, 8, false);
      g.box(px, base, pz, r * 0.19, colH * 0.07, r * 0.19, 'y');
      g.box(px, base + colH * 0.71, pz, r * 0.2, colH * 0.05, r * 0.2);
      const [qx, qz] = corner(i + 1);
      const arch = archPts(0, 1, 0.72, 0.96, 6);
      const line = arch.map(([u, v]) => [lerp(px, qx, u + 0.5), base + colH * v, lerp(pz, qz, u + 0.5)]);
      g.tube(line, r * 0.045, 5, { caps: false });
      // spandrel infill above the arch
      for (let k = 0; k < line.length - 1; k++) {
        const a = line[k], b = line[k + 1];
        const top = base + colH;
        g.quad(a, b, [b[0], top, b[2]], [a[0], top, a[2]]);
        g.quad(b, a, [a[0], top, a[2]], [b[0], top, b[2]]);
      }
    }
    const top = base + colH;
    g.style(style);
    if (eave) {
      // the deep sloping chajja
      g.lathe(0, top, 0, [[r * 1.34, -0.07 * r], [r * 1.36, 0.0], [r * 0.98, 0.2 * r]], columns, { smooth: false });
      g.lathe(0, top, 0, [[r * 0.82, -0.02 * r], [r * 1.34, -0.07 * r]], columns, { smooth: false });
    }
    g.cylinder(0, top + 0.1 * r, 0, r * 0.92, r * 0.88, r * 0.3, columns * 2, true);
    onionDome(g, top + 0.4 * r, r * 0.86, domeH ?? r * 1.3, domeStyle, { seg, finial: finial ?? r * 0.55 });
  });
}

// small pointed merlons along an edge from a to b at height y
function crenels(g, a, b, y, style, { step = 0.85, h = 0.75, w = 0.55, t = 0.22 } = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(len / step));
  const yaw = Math.atan2(-dz, dx);
  g.style(style);
  g.at(a[0], y, a[1], yaw, () => {
    g.box(len / 2, 0, 0, len, 0.14, t * 1.4);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * len;
      const p = [[-w / 2, 0.14], [w / 2, 0.14], [w / 2, h * 0.55], [0, h], [-w / 2, h * 0.55]];
      g.polygon(p.map(([u, v]) => [x + u, v, t / 2]));
      g.polygon(p.map(([u, v]) => [x + u, v, -t / 2]), true);
      for (let k = 1; k < 5; k++) {
        const [u0, v0] = p[k], [u1, v1] = p[(k + 1) % 5];
        g.quad([x + u0, v0, t / 2], [x + u0, v0, -t / 2], [x + u1, v1, -t / 2], [x + u1, v1, t / 2]);
      }
    }
  });
}

// slender shaft at a facade corner, ending in a bud
function guldasta(g, x, z, y0, y1, r, style) {
  g.style(style);
  g.cylinder(x, y0, z, r, r * 0.92, y1 - y0, 8, false);
  for (let y = y0 + 3.2; y < y1; y += 3.2) g.cylinder(x, y, z, r * 1.22, r * 1.22, 0.12, 8, true);
  g.lathe(x, y1, z, [[r, 0], [r * 1.9, 0.35], [r * 0.9, 0.6], [r * 1.6, 1.0], [r * 1.35, 1.45], [r * 0.5, 1.95], [0.03, 2.4]], 10);
  g.style(gold());
  g.cylinder(x, y1 + 2.35, z, 0.035, 0.008, 0.75, 5, false);
}

// ---- the tomb -------------------------------------------------------------------
const HALF = 28.5, CH = 8, WALL_H = 30, PISH_H = 33.4;

// facade pieces are authored on a wall facing +z with y = 0 at the plinth top
function sideBays(g, d, x0, x1, atlas) {
  const w = x1 - x0, c = (x0 + x1) / 2;
  for (const [y0, y1, base, spring, apex] of [[0, 15, 0.35, 8.2, 12.2], [15, WALL_H, 16.0, 22.6, 26.6]]) {
    const W = Math.min(6.4, w - 3.2);
    bay(g, { x0, x1, y0, y1, W, base, spring, apex, depth: 2.1, wall: mw(), reveal: ms(), back: ms(), spandrel: inlay(), frameTop: apex + 1.25, trim: mp(), trimR: 0.13 });
    // door and screen inside the recess
    bay(d, { x0: c - W / 2 + 0.05, x1: c + W / 2 - 0.05, y0: base, y1: spring - 0.6, z: -1.98, W: W * 0.55, spring: base + 3.1, apex: base + 4.4, depth: 0.12, wall: mw(), back: shadow(), trim: mp(), trimR: 0.07 });
    jali(d, c, base, -2.06, W * 0.5, 3.1, mp(), { step: 0.34, bar: 0.05 });
    jali(d, c, base + 4.9, -1.96, W * 0.42, Math.max(0.8, spring - base - 5.4), mp(), { step: 0.3, bar: 0.05 });
    // rectangular frame
    d.style(mp());
    for (const sx of [c - W / 2 - 0.75, c + W / 2 + 0.75]) d.box(sx, base, 0.06, 0.16, apex + 1.35 - base, 0.12, 'zy');
    d.box(c, apex + 1.25, 0.06, W + 1.66, 0.18, 0.12, 'z');
    if (y0 > 0) {
      // balcony rail across the upper recess
      d.box(c, base + 1.0, -0.2, W, 0.1, 0.12);
      for (let u = c - W / 2 + 0.2; u < c + W / 2; u += 0.36) d.box(u, base, -0.2, 0.07, 1.0, 0.07, 'yY');
    }
  }
  // cornice between the two storeys
  g.style(mp());
  g.box(c, 14.75, 0.1, w, 0.35, 0.2, 'z');
}

function dado(d, x0, x1, z = 0.035, y0 = 0.35, y1 = 2.15) {
  if (x1 - x0 < 0.3) return;
  d.style(inlay());
  d.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  d.style(mp());
  d.box((x0 + x1) / 2, y1, z + 0.02, x1 - x0, 0.12, 0.1, 'z');
  d.box((x0 + x1) / 2, y0 - 0.12, z + 0.02, x1 - x0, 0.12, 0.1, 'z');
}

function mainFace(g, d, m, atlas) {
  // pishtaq: the tall central frame, proud of the wall
  const zp = 0.75;
  bay(g, { x0: -10.5, x1: 10.5, y0: 0, y1: PISH_H, z: zp, W: 13.6, base: 0.2, spring: 17.2, apex: 25.2, depth: 5.6, wall: mw(), reveal: ms(), back: null, spandrel: inlay(), frameTop: 27.0, trim: mp(), trimR: 0.2, n: 16 });
  g.style(mp());
  for (const s of [-1, 1]) {
    const x = s * 10.5;
    if (s > 0) g.quad([x, 0, zp], [x, 0, 0], [x, PISH_H, 0], [x, PISH_H, zp]);
    else g.quad([x, 0, 0], [x, 0, zp], [x, PISH_H, zp], [x, PISH_H, 0]);
    // the part above the roofline has its own sides and back
    if (s > 0) g.quad([x, WALL_H, 0], [x, WALL_H, -0.9], [x, PISH_H, -0.9], [x, PISH_H, 0]);
    else g.quad([x, WALL_H, -0.9], [x, WALL_H, 0], [x, PISH_H, 0], [x, PISH_H, -0.9]);
  }
  g.style(mw());
  g.quad([10.5, WALL_H, -0.9], [-10.5, WALL_H, -0.9], [-10.5, PISH_H, -0.9], [10.5, PISH_H, -0.9]);
  g.style(mp());
  g.box(0, PISH_H, zp - 0.82, 21.4, 0.3, 1.85);
  crenels(d, [-10.5, zp - 0.1], [10.5, zp - 0.1], PISH_H + 0.3, mp(), { step: 0.72, h: 0.8, w: 0.46 });
  // calligraphy framing the great arch
  const t = 1.15;
  const rect = atlas.calligraphy;
  const zc = zp + 0.04;
  for (const x of [-8.55, 8.55]) {
    picture(d, rect, [x + t / 2, 0.4, zc], [x + t / 2, 14.2, zc], [x - t / 2, 14.2, zc], [x - t / 2, 0.4, zc]);
    picture(d, rect, [x + t / 2, 14.2, zc], [x + t / 2, 28.0, zc], [x - t / 2, 28.0, zc], [x - t / 2, 14.2, zc]);
  }
  for (let i = 0; i < 2; i++) {
    const a = -9.12 + i * 9.12, b = a + 9.12;
    picture(d, rect, [a, 28.0, zc], [b, 28.0, zc], [b, 29.15, zc], [a, 29.15, zc]);
  }
  d.style(mp());
  for (const x of [-9.25, -7.85, 7.85, 9.25]) d.box(x, 0.2, zp + 0.05, 0.14, x * x > 70 ? 29.2 : 27.8, 0.1, 'zy');
  d.box(0, 29.2, zp + 0.05, 18.6, 0.16, 0.1, 'z');
  d.box(0, 27.8, zp + 0.05, 15.7, 0.16, 0.1, 'z');
  // inside the iwan: back wall with doorway, great screen and a field of niches
  const zi = zp - 5.55;
  bay(g, { x0: -6.8, x1: 6.8, y0: 0.2, y1: 9.4, z: zi, W: 5.4, spring: 5.0, apex: 7.6, depth: 1.1, wall: mw(), reveal: ms(), back: null, spandrel: inlay(), frameTop: 8.5, trim: mp() });
  jali(d, 0, 0.2, zi - 1.0, 5.4, 7.2, mp(), { step: 0.45 });
  bay(g, { x0: -6.8, x1: 6.8, y0: 9.4, y1: 25.4, z: zi, W: 6.4, base: 10.2, spring: 14.4, apex: 17.8, depth: 0.8, wall: mw(), reveal: ms(), back: null, spandrel: inlay(), frameTop: 18.8, trim: mp() });
  jali(d, 0, 10.2, zi - 0.72, 6.4, 7.0, mp(), { step: 0.52 });
  // honeycomb of small niches in the vault
  for (let row = 0; row < 3; row++) {
    const y = 19.4 + row * 1.55, n = 6 - row * 2 + 1;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.25;
      bay(m, { x0: x - 0.6, x1: x + 0.6, y0: y, y1: y + 1.5, z: zi + 0.28 + row * 0.22, W: 1.0, spring: y + 0.65, apex: y + 1.3, depth: 0.25, wall: mp(), back: ms() });
    }
  }
  dado(d, -10.4, -9.35, zp + 0.035);
  dado(d, 9.35, 10.4, zp + 0.035);
  dado(d, -6.75, -2.75, zi + 0.035);
  dado(d, 2.75, 6.75, zi + 0.035);
  // side bays
  sideBays(g, d, -20.5, -10.5, atlas);
  sideBays(g, d, 10.5, 20.5, atlas);
  dado(d, -20.45, -19.05);
  dado(d, -11.95, -10.55);
  dado(d, 10.55, 11.95);
  dado(d, 19.05, 20.45);
  for (const x of [-10.5, 10.5]) guldasta(g, x, zp + 0.05, 0, PISH_H + 0.6, 0.32, mp());
  crenels(d, [-20.5, -0.15], [-10.6, -0.15], WALL_H, mp(), { step: 0.72, h: 0.8, w: 0.46 });
  crenels(d, [10.6, -0.15], [20.5, -0.15], WALL_H, mp(), { step: 0.72, h: 0.8, w: 0.46 });
}

function minaret(g, d, m, R) {
  const H = 38.6;
  const rAt = (y) => lerp(2.75, 1.95, y / H);
  g.style(mp());
  g.cylinder(0, -0.2, 0, 3.7, 3.6, 1.5, 8, true);
  // shaft in drums, each with a fine dark joint ring
  const balconies = [13.2, 26.0, H];
  let prev = 1.3;
  for (const by of balconies) {
    g.style(mw());
    g.lathe(0, 0, 0, [[rAt(prev), prev], [rAt(by), by]], 36, { smooth: false });
    prev = by;
  }
  d.style(S([0.3, 0.27, 0.22], M.PLAIN, 0.6));
  for (let y = 3.4; y < H; y += 2.15) d.cylinder(0, y, 0, rAt(y) + 0.012, rAt(y + 0.05) + 0.012, 0.05, 36, false);
  // doorway and slit windows
  d.style(shadow());
  d.box(0, 1.35, rAt(2) - 0.04, 0.9, 2.1, 0.12);
  for (let y = 7; y < H - 3; y += 6.1) for (const a of [0, 1.57, 3.14, 4.71]) d.at(0, 0, 0, a + y * 0.3, () => d.box(0, y, rAt(y) - 0.03, 0.26, 0.9, 0.09));
  for (const by of balconies) {
    const r = rAt(by);
    g.style(mp());
    // corbelled brackets stepping out
    g.lathe(0, by - 1.15, 0, [[r, 0], [r + 0.28, 0.4], [r + 0.34, 0.5], [r + 0.8, 0.85], [r + 1.25, 1.15]], 32);
    g.cylinder(0, by, 0, r + 1.35, r + 1.35, 0.22, 32, true);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      d.at(0, 0, 0, a, () => {
        d.style(mp());
        d.tube([[0, by - 1.1, r - 0.05], [0, by - 0.55, r + 0.55], [0, by - 0.05, r + 1.18]], [0.09, 0.12, 0.1], 5);
      });
    }
    // parapet: posts, rail and pierced panels
    const pr = r + 1.24;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU, b = ((i + 1) / 32) * TAU;
      d.style(mp());
      d.cylinder(Math.cos(a) * pr, by + 0.22, -Math.sin(a) * pr, 0.055, 0.055, 0.95, 5, false);
      d.tube([[Math.cos(a) * pr, by + 1.18, -Math.sin(a) * pr], [Math.cos(b) * pr, by + 1.18, -Math.sin(b) * pr]], 0.07, 5, { caps: false });
      d.tube([[Math.cos(a) * pr, by + 0.28, -Math.sin(a) * pr], [Math.cos(b) * pr, by + 0.92, -Math.sin(b) * pr]], 0.022, 3, { caps: false });
      d.tube([[Math.cos(a) * pr, by + 0.92, -Math.sin(a) * pr], [Math.cos(b) * pr, by + 0.28, -Math.sin(b) * pr]], 0.022, 3, { caps: false });
    }
  }
  chhatri(g, 0, H + 0.22, 0, 2.05, 3.7, { columns: 8, domeH: 2.9, plinth: false, finial: 1.7, seg: 24 });
}

function tomb(ctx, atlas) {
  const px = TAJ.x, pz = TAJ.z;
  const y0 = TAJ.terrace, y1 = y0 + 7;
  const g = ctx.geo(px, pz), d = ctx.detail(px, pz);
  // detail and micro buckets are chosen once for the whole monument
  const m = ctx.micro(px - HALF - 1, pz);
  const P = TAJ.plinth / 2;
  // ---- plinth with its blind arcade ----
  const stairHalf = 3.4;
  for (let side = 0; side < 4; side++) {
    g.at(px, y0, pz, (side * Math.PI) / 2, () => {
      d.at(px, y0, pz, (side * Math.PI) / 2, () => {
        const n = 16, w = (P * 2) / n;
        for (let i = 0; i < n; i++) {
          const a = -P + i * w;
          g.style(mw());
          bay(g, { x0: a, x1: a + w, y0: 0, y1: 6.5, z: P, W: 3.7, base: 0.5, spring: 3.6, apex: 5.35, depth: 0.32, wall: mw(), reveal: mp(), back: ms(), spandrel: inlay(), frameTop: 5.95, trim: mp(), trimR: 0.07, n: 7 });
          d.style(mp());
          d.box(a, 0, P + 0.05, 0.36, 6.5, 0.1, 'zy');
        }
        g.style(mp());
        g.box(0, 6.5, P - 0.05, P * 2 + 0.6, 0.5, 0.65);
        g.box(0, 0, P + 0.06, P * 2 + 0.3, 0.45, 0.2, 'y');
        // balustrade round the top; broken at the stair on the garden side (yaw -90)
        const gap = side === 3 ? stairHalf : 0;
        for (let u = -P + 0.4; u <= P - 0.4; u += 0.62) {
          if (Math.abs(u) < gap) continue;
          d.box(u, 7.0, P - 0.25, 0.13, 0.82, 0.13, 'y');
        }
        for (const [a, b] of gap ? [[-P, -gap], [gap, P]] : [[-P, P]]) d.box((a + b) / 2, 7.82, P - 0.25, b - a, 0.14, 0.26);
      });
    });
  }
  // marble pavement on top
  g.style(mw());
  g.quad([px - P, y1, pz + P], [px + P, y1, pz + P], [px + P, y1, pz - P], [px - P, y1, pz - P]);
  // ---- stair up from the garden, two runs either side of a landing ----
  const steps = 35, rise = 7 / steps, tread = 0.31;
  g.style(mw());
  for (let i = 0; i < steps; i++) {
    const x = px - P - (steps - i) * tread;
    g.box(x + tread / 2, y0 + i * rise - 0.05, pz, tread + 0.01, rise + 0.05, stairHalf * 2);
  }
  for (const s of [-1, 1]) {
    g.style(mw());
    const L = steps * tread;
    // solid cheek walls following the flight
    const z = pz + s * (stairHalf + 0.25);
    g.at(0, 0, z, 0, () => {
      const p = [[px - P - L - 0.6, y0 - 0.2], [px - P, y0 - 0.2], [px - P, y1 + 0.9], [px - P - L - 0.6, y0 + 0.9]];
      g.polygon(p.map(([x, y]) => [x, y, 0.25]));
      g.polygon(p.map(([x, y]) => [x, y, -0.25]), true);
      g.quad([p[3][0], p[3][1], 0.25], [p[2][0], p[2][1], 0.25], [p[2][0], p[2][1], -0.25], [p[3][0], p[3][1], -0.25]);
      g.quad([p[0][0], p[0][1], -0.25], [p[0][0], p[0][1], 0.25], [p[3][0], p[3][1], 0.25], [p[3][0], p[3][1], -0.25]);
    });
  }
  ctx.block(px, pz, P, P, 0, y1);
  ctx.clear(px, pz, P + 1, P + 1, 0);
  // ---- walls ----
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    g.at(px, y1, pz, yaw, () => d.at(px, y1, pz, yaw, () => m.at(px, y1, pz, yaw, () => {
      g.at(0, 0, HALF, 0, () => d.at(0, 0, HALF, 0, () => m.at(0, 0, HALF, 0, () => mainFace(g, d, m, atlas))));
    })));
    // chamfered corner
    const cy = yaw + Math.PI / 4, dist = (HALF + (HALF - CH)) / Math.SQRT2, w = CH * Math.SQRT2;
    g.at(px, y1, pz, cy, () => d.at(px, y1, pz, cy, () => {
      g.at(0, 0, dist, 0, () => d.at(0, 0, dist, 0, () => {
        sideBays(g, d, -w / 2, w / 2, atlas);
        dado(d, -w / 2 + 0.05, -w / 2 + 1.7);
        dado(d, w / 2 - 1.7, w / 2 - 0.05);
        crenels(d, [-w / 2, -0.15], [w / 2, -0.15], WALL_H, mp(), { step: 0.72, h: 0.8, w: 0.46 });
        for (const x of [-w / 2, w / 2]) guldasta(g, x, 0.05, 0, WALL_H + 3.4, 0.28, mp());
      }));
    }));
  }
  g.at(px, y1, pz, 0, () => {
    // roof slab
    const o = HALF - CH;
    g.style(ms());
    g.polygon([[-o, WALL_H, HALF], [o, WALL_H, HALF], [HALF, WALL_H, o], [HALF, WALL_H, -o], [o, WALL_H, -HALF], [-o, WALL_H, -HALF], [-HALF, WALL_H, -o], [-HALF, WALL_H, o]]);
    // drum with mouldings and a frieze
    g.style(mw());
    g.lathe(0, WALL_H, 0, [[11.9, 0], [11.9, 0.7], [11.15, 1.1], [11.15, 5.5]], 72, { smooth: false });
    g.style(mp());
    g.lathe(0, WALL_H + 5.5, 0, [[11.15, 0], [11.75, 0.2], [11.75, 0.55], [11.0, 0.75], [10.9, 1.0]], 72, { smooth: false });
    g.style(inlay());
    g.lathe(0, WALL_H + 3.4, 0, [[11.19, 0], [11.19, 1.7]], 72, { smooth: false });
    onionDome(g, WALL_H + 6.4, 10.9, 20.2, mw(), { seg: 96, finial: 6.6, bulge: 1.175 });
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) chhatri(g, sx * 17.6, WALL_H, sz * 17.6, 4.8, 6.0, { seg: 36, domeH: 5.6 });
  });
  // merlon ring on the drum
  d.at(px, y1, pz, 0, () => {
    d.style(mp());
    for (let i = 0; i < 64; i++) {
      d.at(0, 0, 0, (i / 64) * TAU, () => {
        d.box(0, WALL_H + 6.45, 11.25, 0.42, 0.5, 0.16);
        d.triangle([-0.21, WALL_H + 6.95, 11.33], [0.21, WALL_H + 6.95, 11.33], [0, WALL_H + 7.35, 11.33]);
      });
    }
  });
  ctx.block(px, pz, HALF, HALF - CH, 0, y1 + WALL_H + 3);
  ctx.block(px, pz, HALF - CH, HALF, 0, y1 + WALL_H + 3);
  ctx.cyl(px, pz, 14.5, y1 + 60);
  ctx.cyl(px, pz, 3, y1 + 66);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    ctx.cyl(px + sx * 17.6, pz + sz * 17.6, 7, y1 + WALL_H + 15);
    // minarets, each leaning a touch outwards as a defence against collapse
    const mx = px + sx * 46, mz = pz + sz * 46;
    g.at(mx, y1, mz, facing(sx, sz), () => d.at(mx, y1, mz, facing(sx, sz), () => minaret(g, d, m, rng(5 + sx + sz * 3)), 1, 0.011, 0), 1, 0.011, 0);
    ctx.cyl(mx, mz, 4.3, y1 + 52);
  }
  // evening lamps washing the doorways
  for (const [dx, dz] of [[-24.5, 0], [24.5, 0], [0, -24.5], [0, 24.5]]) ctx.lamp(px + dx, y1 + 2.2, pz + dz, [1.3, 0.75, 0.32], 9, 0.8);
}

// ---- visitors on the plinth --------------------------------------------------
function plinthCrowd(ctx, life) {
  const px = TAJ.x, pz = TAJ.z, y = TAJ.terrace + 7.0;
  const R = ctx.rng;
  for (const [r, n, sp] of [[37, 70, 0.7], [33, 40, 0.6], [43, 34, 0.9]]) {
    const pts = [[px - r, pz - r], [px, pz - r - 1], [px + r, pz - r], [px + r + 1, pz], [px + r, pz + r], [px, pz + r + 1], [px - r, pz + r], [px - r - 1, pz]];
    const path = new Path(ctx, pts, { closed: true, y, smooth: true });
    stroll(life, ctx, VISITOR, path, n, { speed: [sp * 0.8, sp * 1.3], lane: 2.0, tints: SARIS });
  }
  // a queue shuffling up the garden stair and into the great doorway
  const steps = 35, tread = 0.31, P = TAJ.plinth / 2;
  const x0 = px - P - steps * tread;
  const yAt = (x) => (x < x0 ? TAJ.terrace : x < px - P ? TAJ.terrace + ((x - x0) / (steps * tread)) * 7 + 0.1 : y);
  for (const lane of [-2.0, 2.0]) {
    const pts = [];
    for (let x = x0 - 6; x <= px - 26; x += 1.2) pts.push([x, yAt(x), pz + lane]);
    const path = new Path(ctx, pts, { closed: false, smooth: false });
    stroll(life, ctx, VISITOR, path, 34, { speed: [0.42, 0.5], lane: 0.5, tints: SARIS });
  }
  mill(life, ctx, VISITOR, px - 34, pz, 6, 16, 34, { y, face: [px, pz], act: [ACT.idle, ACT.photo, ACT.idle], tints: SARIS });
  mill(life, ctx, VISITOR, px - 43, pz + 24, 4, 14, 14, { y, face: [px, pz], act: [ACT.photo, ACT.sit, ACT.idle], tints: SARIS });
  mill(life, ctx, VISITOR, px - 43, pz - 24, 4, 14, 14, { y, face: [px - 100, pz], act: [ACT.sit, ACT.idle], tints: SARIS });
  mill(life, ctx, VISITOR, px + 40, pz, 6, 30, 24, { y, face: [px + 200, pz], act: [ACT.idle, ACT.wave, ACT.photo], tints: SARIS });
  // family groups resting by the minarets
  for (const [sx, sz] of [[-1, 1], [-1, -1], [1, 1]]) mill(life, ctx, VISITOR, px + sx * 41, pz + sz * 41, 2.5, 2.5, 7, { y, act: [ACT.crosslegged, ACT.sit], tints: SARIS });
}

// ---- mosque and jawab ---------------------------------------------------------
// faces +z locally, origin at the centre of the footprint on the terrace
function triplet(ctx, cx, cz, yaw, life, { mosque }) {
  const y = TAJ.terrace;
  const g = ctx.geo(cx, cz), d = ctx.detail(cx, cz);
  const W = 58, D = 22, hD = D / 2, H = 17, HP = 22;
  g.at(cx, y, cz, yaw, () => d.at(cx, y, cz, yaw, () => {
    g.style(rs());
    g.box(0, -0.3, 0, W + 4, 1.2, D + 4, 'y');
    g.style(S(BUFF, M.SANDSTONE));
    g.quad([-W / 2 - 2, 0.91, hD + 2], [W / 2 + 2, 0.91, hD + 2], [W / 2 + 2, 0.91, -hD - 2], [-W / 2 - 2, 0.91, -hD - 2]);
    const base = 0.9;
    const white = () => S(MARBLE, M.MARBLE);
    // central pishtaq
    bay(g, { x0: -11, x1: 11, y0: base, y1: HP, z: hD + 0.5, W: 12.6, spring: 11.2, apex: 17.2, depth: 4.4, wall: rs(), reveal: rs(), back: rs(), spandrel: white(), frameTop: 18.6, trim: S(MARBLE, M.PAINT, 0.4), trimR: 0.17, n: 12 });
    bay(d, { x0: -6.2, x1: 6.2, y0: base, y1: 9.6, z: hD + 0.5 - 4.35, W: 4.6, spring: 5.6, apex: 8.2, depth: 0.5, wall: rs(), back: shadow(), spandrel: white(), trim: S(MARBLE, M.PAINT, 0.4) });
    jali(d, 0, 10.4, hD + 0.5 - 4.32, 4.2, 3.4, S(MARBLE, M.PAINT, 0.4), { step: 0.4 });
    // side arcades
    for (const s of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const a = s > 0 ? 11 + k * 8.2 : -11 - (k + 1) * 8.2;
        bay(g, { x0: a, x1: a + 8.2, y0: base, y1: H, z: hD, W: 6.0, spring: 8.4, apex: 12.4, depth: 3.2, wall: rs(), reveal: rs(), back: rs(), spandrel: white(), frameTop: 13.6, trim: S(MARBLE, M.PAINT, 0.4), trimR: 0.11, n: 8 });
        bay(d, { x0: a + 1.4, x1: a + 6.8, y0: base, y1: 7.4, z: hD - 3.15, W: 2.8, spring: 4.2, apex: 5.9, depth: 0.35, wall: rs(), back: shadow(), trim: S(MARBLE, M.PAINT, 0.4), trimR: 0.07 });
        d.style(S(MARBLE, M.PAINT, 0.45));
        d.box(a + 4.1, 14.6, hD + 0.03, 5.6, 0.12, 0.08, 'z');
        d.box(a + 4.1, 15.7, hD + 0.03, 5.6, 0.12, 0.08, 'z');
      }
      // pishtaq returns
      g.style(rs());
      const x = s * 11;
      if (s > 0) g.quad([x, base, hD + 0.5], [x, base, hD - 0.8], [x, HP, hD - 0.8], [x, HP, hD + 0.5]);
      else g.quad([x, base, hD - 0.8], [x, base, hD + 0.5], [x, HP, hD + 0.5], [x, HP, hD - 0.8]);
    }
    g.style(rs());
    g.quad([11, H, hD - 0.8], [-11, H, hD - 0.8], [-11, HP, hD - 0.8], [11, HP, hD - 0.8]);
    // back wall with blind arches, end walls
    g.at(0, 0, -hD, Math.PI, () => {
      for (let i = 0; i < 7; i++) bay(g, { x0: -27.4 + i * 7.829, x1: -27.4 + (i + 1) * 7.829, y0: base, y1: H, W: 4.6, base: 2.2, spring: 8.2, apex: 11.4, depth: 0.4, wall: rs(), back: rs(), trim: S(MARBLE, M.PAINT, 0.45), trimR: 0.07, n: 6 });
    });
    for (const s of [-1, 1]) {
      g.at(s * 27.4, 0, 0, (s * Math.PI) / 2, () => {
        bay(g, { x0: -hD, x1: hD, y0: base, y1: H, W: 7, spring: 8.6, apex: 12.6, depth: 1.6, wall: rs(), back: rs(), spandrel: white(), frameTop: 13.8, trim: S(MARBLE, M.PAINT, 0.4), n: 8 });
      });
    }
    // roof, parapets
    g.style(S(BUFF, M.SANDSTONE));
    g.quad([-27.4, H, hD], [27.4, H, hD], [27.4, H, -hD], [-27.4, H, -hD]);
    g.quad([-11, HP, hD + 0.5], [11, HP, hD + 0.5], [11, HP, hD - 0.8], [-11, HP, hD - 0.8]);
    const trim = S(MARBLE, M.PAINT, 0.45);
    crenels(d, [-27.4, hD - 0.15], [-11, hD - 0.15], H, trim);
    crenels(d, [11, hD - 0.15], [27.4, hD - 0.15], H, trim);
    crenels(d, [-27.4, -hD + 0.15], [27.4, -hD + 0.15], H, trim);
    crenels(d, [-11, hD + 0.35], [11, hD + 0.35], HP, trim);
    for (const s of [-1, 1]) crenels(d, [s * 27.2, hD], [s * 27.2, -hD], H, trim);
    for (const x of [-11, 11]) guldasta(g, x, hD + 0.55, base, HP + 0.7, 0.28, S(RED, M.PLAIN, 0.7));
    // corner turrets with their kiosks
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.style(rs());
      g.cylinder(sx * 28.2, base, sz * (hD - 0.2), 2.1, 1.9, H - base + 0.5, 8, true);
      g.style(trim);
      for (const yy of [6, 11.5, H]) g.cylinder(sx * 28.2, yy, sz * (hD - 0.2), 2.28, 2.28, 0.25, 8, true);
      chhatri(g, sx * 28.2, H + 0.5, sz * (hD - 0.2), 1.9, 2.9, { style: rsm(), seg: 20, domeH: 2.5 });
    }
    // three bulbous domes in white marble
    for (const [x, r, hh] of [[0, 7.2, 10.5], [-18, 5.2, 7.4], [18, 5.2, 7.4]]) {
      const yy = x === 0 ? H + 2.2 : H;
      g.style(rs());
      g.cylinder(x, yy, -1.2, r * 1.08, r * 1.04, 2.6, 24, true);
      g.at(x, 0, -1.2, 0, () => onionDome(g, yy + 2.6, r, hh, white(), { seg: 48, finial: hh * 0.3 }));
    }
    // worshippers' carpets, or empty echoing floor in the guest house
    if (mosque) {
      for (let i = -3; i <= 3; i++) {
        d.style(S([0.4, 0.04, 0.03], M.CARPET, 0));
        d.quad([i * 7.6 - 3, 0.925, hD + 1.9], [i * 7.6 + 3, 0.925, hD + 1.9], [i * 7.6 + 3, 0.925, hD - 2.8], [i * 7.6 - 3, 0.925, hD - 2.8], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
  }));
  ctx.block(cx, cz, 30, hD + 1, yaw, y + H + 3);
  ctx.cyl(cx, cz, 9, y + HP + 14);
  ctx.clear(cx, cz, 32, hD + 3, yaw);
  // people: worshippers in rows or strollers
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (u, w) => [cx + c * u + s * w, cz - s * u + c * w];
  const R = ctx.rng;
  if (mosque) {
    for (let i = -3; i <= 3; i++) {
      for (let k = 0; k < 4; k++) {
        const [x, z] = at(i * 7.6 - 2 + k * 1.3, hD + 0.2 - (k % 2) * 1.1);
        life.person(ctx, 'kurta', x, y + 0.93, z, heading(-s, -c), { act: ACT.crosslegged });
      }
    }
  }
  for (let i = 0; i < 26; i++) {
    const [x, z] = at(R.range(-30, 30), R.range(hD + 3, hD + 16));
    life.person(ctx, R.pick(VISITOR), x, y, z, R() * TAU, { act: R.pick([ACT.idle, ACT.photo, ACT.idle, ACT.wave]), tint: R.pick(SARIS) });
  }
}

// ---- the great gate ------------------------------------------------------------
function gateway(ctx, atlas, life) {
  const cx = GATE.x, cz = GATE.z, y = 5.0;
  const g = ctx.geo(cx, cz), d = ctx.detail(cx, cz);
  const W = 41, hW = W / 2, D = 18, hD = D / 2, H = 24.5, HP = 29.5;
  const white = () => S(MARBLE, M.MARBLE);
  const trim = S(MARBLE, M.PAINT, 0.42);
  for (const side of [1, -1]) {
    const yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2; // town front then garden front
    g.at(cx, y, cz, yaw, () => d.at(cx, y, cz, yaw, () => {
      const z = hD;
      // central iwan with the passage through
      bay(g, { x0: -10.5, x1: 10.5, y0: 0, y1: HP, z: z + 0.6, W: 13.4, spring: 14.2, apex: 21.0, depth: 3.8, wall: rs(), reveal: rs(), spandrel: white(), frameTop: 22.6, trim, trimR: 0.18, n: 14 });
      bay(g, { x0: -6.7, x1: 6.7, y0: 0, y1: 21.2, z: z - 3.2, W: 6.8, spring: 6.2, apex: 9.4, depth: hD - 3.2, wall: rs(), reveal: S(BUFF, M.SANDSTONE), spandrel: white(), frameTop: 10.6, trim, trimR: 0.12 });
      jali(d, 0, 11.6, z - 3.15, 5.0, 4.4, trim, { step: 0.5 });
      // calligraphy band
      const t = 1.1, zc = z + 0.64, rect = atlas.calligraphy;
      for (const x of [-8.5, 8.5]) picture(d, rect, [x + t / 2, 0.5, zc], [x + t / 2, 24.4, zc], [x - t / 2, 24.4, zc], [x - t / 2, 0.5, zc]);
      picture(d, rect, [-9.05, 24.4, zc], [9.05, 24.4, zc], [9.05, 25.5, zc], [-9.05, 25.5, zc]);
      for (const s of [-1, 1]) {
        const a = s > 0 ? 10.5 : -hW + 2;
        const b = s > 0 ? hW - 2 : -10.5;
        for (const [y0, y1, base, spring, apex] of [[0, 12, 0.3, 6.4, 9.4], [12, H, 12.8, 17.8, 20.8]]) {
          bay(g, { x0: a, x1: b, y0, y1, z, W: 5.6, base, spring, apex, depth: 1.9, wall: rs(), reveal: rs(), back: rs(), spandrel: white(), frameTop: apex + 1.1, trim, trimR: 0.1, n: 7 });
          jali(d, (a + b) / 2, base + 0.2, z - 1.85, 2.4, spring - base - 0.8, trim, { step: 0.4 });
        }
        g.style(rs());
        const x = s * 10.5;
        if (s > 0) g.quad([x, 0, z + 0.6], [x, 0, z], [x, HP, z], [x, HP, z + 0.6]);
        else g.quad([x, 0, z], [x, 0, z + 0.6], [x, HP, z + 0.6], [x, HP, z]);
        if (s > 0) g.quad([x, H, z], [x, H, z - 1.4], [x, HP, z - 1.4], [x, HP, z]);
        else g.quad([x, H, z - 1.4], [x, H, z], [x, HP, z], [x, HP, z - 1.4]);
        guldasta(g, x, z + 0.65, 0, HP + 0.6, 0.3, trim);
      }
      g.style(rs());
      g.quad([10.5, H, z - 1.4], [-10.5, H, z - 1.4], [-10.5, HP, z - 1.4], [10.5, HP, z - 1.4]);
      g.style(S(BUFF, M.SANDSTONE));
      g.quad([-10.5, HP, z + 0.6], [10.5, HP, z + 0.6], [10.5, HP, z - 1.4], [-10.5, HP, z - 1.4]);
      // the eleven little domes
      g.style(trim);
      g.box(0, HP, z - 0.4, 20.4, 0.35, 1.7);
      for (let i = 0; i < 11; i++) {
        const x = -9 + i * 1.8;
        for (const dx of [-0.55, 0.55]) for (const dz of [-0.55, 0.55]) d.cylinder(x + dx, HP + 0.35, z - 0.4 + dz, 0.075, 0.07, 1.15, 6, false);
        d.style(trim);
        d.box(x, HP + 1.5, z - 0.4, 1.5, 0.16, 1.5);
        g.at(x, 0, z - 0.4, 0, () => onionDome(g, HP + 1.66, 0.72, 1.15, white(), { seg: 14, finial: 0.5, lotus: false }));
      }
      crenels(d, [-hW + 2, z - 0.15], [-10.5, z - 0.15], H, trim);
      crenels(d, [10.5, z - 0.15], [hW - 2, z - 0.15], H, trim);
    }));
  }
  // flanks, roof, corner towers with kiosks
  for (const s of [-1, 1]) {
    const yaw = s > 0 ? 0 : Math.PI;
    g.at(cx, y, cz, yaw, () => {
      bay(g, { x0: -hD + 2, x1: hD - 2, y0: 0, y1: H, z: hW - 2, W: 7.4, spring: 11, apex: 15.2, depth: 1.4, wall: rs(), back: rs(), spandrel: white(), frameTop: 16.6, trim });
    });
  }
  g.at(cx, y, cz, 0, () => {
    g.style(S(BUFF, M.SANDSTONE));
    g.quad([-hD, H, hW - 2], [hD, H, hW - 2], [hD, H, -hW + 2], [-hD, H, -hW + 2]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.style(rs());
      g.cylinder(sx * (hD - 0.6), 0, sz * (hW - 2.2), 2.9, 2.5, H + 1, 8, true);
      g.style(trim);
      for (const yy of [8, 16, H + 1]) g.cylinder(sx * (hD - 0.6), yy, sz * (hW - 2.2), 3.1, 3.1, 0.3, 8, true);
      chhatri(g, sx * (hD - 0.6), H + 1.3, sz * (hW - 2.2), 2.6, 3.8, { style: rsm(), seg: 28, domeH: 3.6 });
    }
  });
  // vaulted passage lamp
  ctx.lamp(cx, y + 6, cz, [1.5, 0.85, 0.35], 12, 1.1);
  d.style(S([0.8, 0.55, 0.2], M.GOLD, 0.35, 0.2));
  d.cylinder(cx, y + 6.6, cz, 0.02, 0.02, 2.4, 5, false);
  d.style(S([1.0, 0.6, 0.22], M.LANTERN, 2, 0.8));
  d.lathe(cx, y + 5.7, cz, [[0.05, 0], [0.35, 0.18], [0.4, 0.55], [0.16, 0.8], [0.04, 0.9]], 10);
  // solid towers either side; the passage stays open
  for (const s of [-1, 1]) {
    ctx.block(cx, cz + s * 12, hD + 0.6, 8.4, 0, y + HP + 3);
    ctx.clear(cx, cz + s * 12, hD + 1, 9, 0);
  }
  ctx.clear(cx, cz, hD + 1, 4, 0);
  // people streaming through
  const R = ctx.rng;
  for (const lane of [-1.7, 1.7]) {
    const path = new Path(ctx, [[FORECOURT.x0 + 8, lane * 2.4], [cx - 12, lane], [cx + 12, lane], [GARDEN.x0 + 18, lane * 3.2]], { closed: false, smooth: false });
    stroll(life, ctx, VISITOR, path, 26, { speed: [0.7, 1.15], lane: 1.1, tints: SARIS });
  }
  mill(life, ctx, VISITOR, cx + 17, cz, 5, 8, 22, { face: [TAJ.x, 0], act: [ACT.photo, ACT.idle, ACT.photo], tints: SARIS });
}

// ---- garden walls, forecourt and terrace embankment ---------------------------
function arcadeWall(ctx, ax, az, bx, bz, { h = 6.2, y = 4.9, t = 1.4, gap = 5.2, faceInside = 1, style = rs(), trim = S(MARBLE, M.PAINT, 0.5), openings = true } = {}) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(len / gap));
  const w = len / n;
  const yaw = Math.atan2(-dz, dx);
  for (let i = 0; i < n; i++) {
    const x = ax + (dx * (i + 0.5)) / n, z = az + (dz * (i + 0.5)) / n;
    const g = ctx.geo(x, z), d = ctx.detail(x, z);
    const front = faceInside > 0 ? 0 : Math.PI;
    g.at(x, y, z, yaw + front, () => d.at(x, y, z, yaw + front, () => {
      if (openings) {
        bay(g, { x0: -w / 2, x1: w / 2, y0: 0, y1: h, z: t / 2, W: w - 1.7, spring: h * 0.46, apex: h * 0.75, depth: t * 0.62, wall: style, reveal: style, back: S([style.c[0] * 0.75, style.c[1] * 0.75, style.c[2] * 0.75], M.SANDSTONE), trim, trimR: 0.07, n: 6 });
      } else {
        g.style(style);
        g.quad([-w / 2, 0, t / 2], [w / 2, 0, t / 2], [w / 2, h, t / 2], [-w / 2, h, t / 2]);
      }
      if (openings) {
        g.at(0, 0, 0, Math.PI, () => bay(g, { x0: -w / 2, x1: w / 2, y0: 0, y1: h, z: t / 2, W: w - 2.0, base: h * 0.14, spring: h * 0.48, apex: h * 0.74, depth: 0.22, wall: style, reveal: style, back: style, trim, trimR: 0.06, n: 6 }));
        d.at(0, 0, 0, Math.PI, () => { d.style(style); d.box(-w / 2, 0, t / 2 + 0.05, 0.42, h, 0.18); d.box(0, h * 0.86, t / 2 + 0.03, w, 0.14, 0.1); d.box(0, 0, t / 2 + 0.08, w, h * 0.1, 0.2); });
      } else {
        g.style(style);
        g.quad([w / 2, 0, -t / 2], [-w / 2, 0, -t / 2], [-w / 2, h, -t / 2], [w / 2, h, -t / 2]);
      }
      g.style(style);
      g.quad([-w / 2, h, t / 2], [w / 2, h, t / 2], [w / 2, h, -t / 2], [-w / 2, h, -t / 2]);
      d.style(style);
      d.box(-w / 2, 0, t / 2 + 0.04, 0.5, h, 0.16);
      for (const e of [t / 2 - 0.14, -t / 2 + 0.14]) crenels(d, [-w / 2, e], [w / 2, e], h, trim, { step: 0.8, h: 0.62, w: 0.5 });
    }));
    ctx.block(x, z, w / 2, t / 2 + 0.1, yaw, y + h + 0.8);
    ctx.clear(x, z, w / 2 + 0.3, t / 2 + 0.6, yaw);
  }
}

function enclosure(ctx, life) {
  // garden walls on both flanks with a pavilion at the end of each cross-walk
  for (const s of [-1, 1]) {
    const z = s * 150;
    arcadeWall(ctx, GATE.x + 8, z, POOL.pondX - 9, z, { faceInside: s > 0 ? -1 : 1 });
    arcadeWall(ctx, POOL.pondX + 9, z, GARDEN.x1 + 2, z, { faceInside: s > 0 ? -1 : 1 });
    arcadeWall(ctx, GATE.x + 8, s * 21, GATE.x + 8, z, { faceInside: s > 0 ? -1 : 1, h: 7.0 });
    // pavilion
    const g = ctx.geo(POOL.pondX, z), d = ctx.detail(POOL.pondX, z);
    g.at(POOL.pondX, 4.9, z, s > 0 ? Math.PI : 0, () => d.at(POOL.pondX, 4.9, z, s > 0 ? Math.PI : 0, () => {
      g.style(rs());
      g.box(0, 0, 0, 19, 1.0, 9, 'y');
      for (let i = 0; i < 3; i++) {
        const a = -9 + i * 6;
        bay(g, { x0: a, x1: a + 6, y0: 1, y1: 9, z: 4, W: 4.4, spring: 4.8, apex: 7.3, depth: 2.6, wall: rs(), back: rs(), spandrel: S(MARBLE, M.MARBLE), frameTop: 8.2, trim: S(MARBLE, M.PAINT, 0.45) });
      }
      g.style(rs());
      g.quad([9, 1, -4], [-9, 1, -4], [-9, 9, -4], [9, 9, -4]);
      for (const x of [-9, 9]) g.box(x, 1, 0, 0.1, 8, 8);
      g.style(S(BUFF, M.SANDSTONE));
      g.box(0, 9, 0, 19.4, 0.5, 9.4);
      for (const x of [-7, 7]) chhatri(g, x, 9.5, 0, 2.1, 3.0, { style: rsm(), seg: 20, domeH: 2.8 });
      crenels(d, [-9.4, 4.5], [9.4, 4.5], 9.5, S(MARBLE, M.PAINT, 0.45));
    }));
    ctx.block(POOL.pondX, z, 10, 5, 0, 17);
    mill(life, ctx, VISITOR, POOL.pondX, z - s * 9, 8, 3, 14, { tints: SARIS, act: [ACT.idle, ACT.sit, ACT.photo] });
  }
  // forecourt arcades and the town-side entrance
  for (const s of [-1, 1]) {
    arcadeWall(ctx, FORECOURT.x0, s * 112, GATE.x + 8, s * 112, { faceInside: s > 0 ? -1 : 1, h: 6.6 });
    arcadeWall(ctx, FORECOURT.x0, s * 112, FORECOURT.x0, s * 12, { faceInside: s > 0 ? 1 : -1, h: 7.2, gap: 5 });
  }
  const x = FORECOURT.x0, g = ctx.geo(x, 0), d = ctx.detail(x, 0);
  g.at(x, 5, 0, -Math.PI / 2, () => d.at(x, 5, 0, -Math.PI / 2, () => {
    for (const [z, yawZ] of [[1.8, 0], [1.8, Math.PI]]) {
      g.at(0, 0, 0, yawZ, () => {
        bay(g, { x0: -12, x1: 12, y0: 0, y1: 13.5, z, W: 9, spring: 6.4, apex: 10.2, depth: z, wall: rs(), reveal: S(BUFF, M.SANDSTONE), spandrel: S(MARBLE, M.MARBLE), frameTop: 11.4, trim: S(MARBLE, M.PAINT, 0.45), trimR: 0.14 });
      });
    }
    g.style(S(BUFF, M.SANDSTONE));
    g.box(0, 13.5, 0, 24.4, 0.5, 4.2);
    for (const u of [-10, 10]) chhatri(g, u, 14, 0, 1.8, 2.6, { style: rsm(), seg: 18, domeH: 2.4 });
    crenels(d, [-8, 1.9], [8, 1.9], 14, S(MARBLE, M.PAINT, 0.45));
  }));
  for (const s of [-1, 1]) ctx.block(x, s * 8.4, 2, 3.7, 0, 19);

  // river embankment beneath the terrace, with its own blind arcade
  for (let z = -164; z < 164; z += 6.56) {
    const zc = z + 3.28;
    const gg = ctx.geo(1970, zc), dd = ctx.detail(1970, zc);
    gg.at(1971.4, 0.2, zc, Math.PI / 2, () => dd.at(1971.4, 0.2, zc, Math.PI / 2, () => {
      bay(gg, { x0: -3.28, x1: 3.28, y0: 0, y1: 7.2, W: 4.2, base: 2.6, spring: 4.6, apex: 6.1, depth: 0.5, wall: rs(), back: S(RED_DARK, M.SANDSTONE), trim: S(MARBLE, M.PAINT, 0.5), trimR: 0.06, n: 6 });
      gg.style(S(BUFF, M.SANDSTONE));
      gg.box(0, 7.2, -0.5, 6.58, 0.3, 1.4);
      dd.style(rs());
      for (let u = -3; u <= 3.1; u += 0.55) dd.box(u, 7.5, -0.1, 0.14, 0.8, 0.14, 'y');
      dd.box(0, 8.3, -0.1, 6.58, 0.13, 0.28);
    }));
    ctx.block(1971.4, zc, 0.8, 3.3, 0, 8.6);
  }
  // corner towers of the river terrace
  for (const s of [-1, 1]) {
    const gg = ctx.geo(1968, s * 164);
    gg.style(rs());
    gg.cylinder(1968, 0.2, s * 164, 6, 5.4, 12, 8, true);
    gg.style(S(MARBLE, M.PAINT, 0.45));
    gg.cylinder(1968, 12.2, s * 164, 5.9, 5.9, 0.4, 8, true);
    chhatri(gg, 1968, 12.6, s * 164, 4.2, 5, { style: rsm(), seg: 32, domeH: 5 });
    ctx.cyl(1968, s * 164, 6.5, 25);
  }
  // garden-side retaining wall of the terrace, with the steps up
  for (const s of [-1, 1]) {
    for (let z = 15; z < 128; z += 5) {
      const zc = s * (z + 2.5);
      const gg = ctx.geo(1838, zc), dd = ctx.detail(1838, zc);
      gg.at(1836.8, 5.0, zc, -Math.PI / 2, () => dd.at(1836.8, 5.0, zc, -Math.PI / 2, () => {
        bay(gg, { x0: -2.5, x1: 2.5, y0: 0, y1: 2.05, W: 3.0, base: 0.2, spring: 1.0, apex: 1.65, depth: 0.25, wall: rs(), back: S(RED_DARK, M.SANDSTONE), n: 5 });
        gg.style(S(BUFF, M.SANDSTONE));
        gg.box(0, 2.05, -0.7, 5.02, 0.2, 1.7);
        dd.style(S(MARBLE, M.PAINT, 0.5));
        for (let u = -2.2; u <= 2.3; u += 0.5) dd.box(u, 2.25, -0.2, 0.12, 0.62, 0.12, 'y');
        dd.box(0, 2.87, -0.2, 5.02, 0.11, 0.24);
      }));
      ctx.block(1837, zc, 0.8, 2.5, 0, 7.9);
    }
  }
  const gs = ctx.geo(1834, 0);
  gs.style(S(BUFF, M.SANDSTONE));
  for (let i = 0; i < 10; i++) gs.box(1835.0 + i * 0.34, 5.0 - 0.05, 0, 0.36, 0.2 * (i + 1) + 0.05, 29);
}

// ---- the garden -------------------------------------------------------------
function gardens(ctx, world, life) {
  const { water } = world;
  const R = ctx.rng;
  const px = POOL.pondX, ph = POOL.pondHalf, hf = POOL.half, L = POOL.level;
  // water: two arms of the channel and the lotus tank
  water.area(ctx.i, 'mirror', {
    x0: POOL.x0, x1: POOL.x1, z0: -ph, z1: ph, level: L, step: 1.2, section: false,
    inside: (x, z) => (Math.abs(z) <= hf + 0.1 || (Math.abs(x - px) <= ph + 0.1 && Math.abs(z) <= ph + 0.1)),
  });
  // marble kerbs, nozzle pipes
  const kerb = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 4));
    const yaw = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) {
      const x = ax + ((bx - ax) * (i + 0.5)) / n, z = az + ((bz - az) * (i + 0.5)) / n;
      const d = ctx.detail(x, z);
      d.style(mp());
      d.at(x, L - 0.7, z, yaw, () => d.rbox(0, 0, 0, len / n - 0.015, 0.92, 0.42, 0.06));
    }
  };
  for (const s of [-1, 1]) {
    kerb(POOL.x0 - 0.2, s * (hf + 0.2), px - ph - 0.2, s * (hf + 0.2));
    kerb(px + ph + 0.2, s * (hf + 0.2), POOL.x1 + 0.2, s * (hf + 0.2));
    kerb(px - ph - 0.2, s * (ph + 0.2), px + ph + 0.2, s * (ph + 0.2));
    kerb(px + s * (ph + 0.2), -ph, px + s * (ph + 0.2), -hf);
    kerb(px + s * (ph + 0.2), hf, px + s * (ph + 0.2), ph);
  }
  kerb(POOL.x0 - 0.2, -hf, POOL.x0 - 0.2, hf);
  kerb(POOL.x1 + 0.2, -hf, POOL.x1 + 0.2, hf);
  // crisp sandstone paving with a marble margin along both arms of the channel
  for (const [x0, x1] of [[POOL.x0 - 1.2, px - ph - 0.5], [px + ph + 0.5, POOL.x1 + 1.2]]) {
    const n = Math.max(1, Math.round((x1 - x0) / 6)), step = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * step;
      const d = ctx.detail(x, 0);
      for (const s of [-1, 1]) {
        d.style(S([0.34, 0.125, 0.07], M.SANDSTONE));
        d.box(x, 4.9, s * 5.45, step, 0.58, 1.9, 'y');
        d.style(mp());
        d.box(x, 4.9, s * (hf + 0.65), step, 0.6, 0.5, 'y');
        d.box(x, 4.9, s * 6.52, step, 0.62, 0.24, 'y');
      }
    }
  }
  for (let x = POOL.x0 + 3; x < POOL.x1 - 2; x += 4.4) {
    if (Math.abs(x - px) < ph + 1) continue;
    const m = ctx.micro(x, 0);
    m.style(S([0.36, 0.2, 0.07], M.METAL));
    m.cylinder(x, L - 0.75, 0, 0.05, 0.04, 0.82, 6, true);
    m.lathe(x, L + 0.05, 0, [[0.04, 0], [0.1, 0.06], [0.03, 0.11], [0.01, 0.2]], 8);
  }
  // lotus pads and flowers in the central tank
  for (let i = 0; i < 90; i++) {
    const x = px + R.range(-ph + 1, ph - 1), z = R.range(-ph + 1, ph - 1);
    if (Math.abs(z) < 2.2) continue;
    const m = ctx.micro(x, z);
    const r = R.range(0.18, 0.42);
    m.style(S([0.04, 0.17, 0.045], M.PLAIN, 0.4));
    const a0 = R() * TAU;
    const pts = [[x, L + 0.012, z]];
    for (let k = 0; k <= 9; k++) { const a = a0 + (k / 9) * TAU * 0.92; pts.push([x + Math.cos(a) * r, L + 0.012, z - Math.sin(a) * r]); }
    m.polygon(pts);
    if (R() < 0.22) {
      m.style(S([0.85, 0.28, 0.42], M.PLAIN, 0.55, 0.05));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        const c = Math.cos(a), s = Math.sin(a);
        m.triangle([x + s * 0.045, L + 0.02, z + c * 0.045], [x + c * 0.17, L + 0.15, z - s * 0.17], [x - s * 0.045, L + 0.02, z - c * 0.045]);
        m.triangle([x - s * 0.045, L + 0.02, z - c * 0.045], [x + c * 0.17, L + 0.15, z - s * 0.17], [x + s * 0.045, L + 0.02, z + c * 0.045]);
      }
    }
  }
  // central marble platform with its famous benches, on the dry paving either side of the water
  {
    const d = ctx.detail(px - 13, 0);
    for (const [x, z, yaw] of [[px - 14.5, 7.4, Math.PI / 2], [px - 14.5, -7.4, Math.PI / 2], [px + 14.5, 7.4, -Math.PI / 2], [px + 14.5, -7.4, -Math.PI / 2], [px, 14.5, Math.PI], [px, -14.5, 0]]) {
      d.at(x, 5.0, z, yaw, () => bench(d, 2.2, mp()));
      ctx.block(x, z, 1.2, 0.5, yaw, 6);
    }
    life.person(ctx, 'sari', px - 14.5, 5.02, 7.8, heading(1, 0), { act: ACT.sit, tint: SARIS[0] });
    life.person(ctx, 'man', px - 14.5, 5.02, 7.0, heading(1, 0), { act: ACT.sit });
    life.person(ctx, 'photog', px - 19.2, null, 8.6, heading(1, -0.25), { act: ACT.photo });
  }
  // hedges, flower beds and the avenue of cypresses
  for (const s of [-1, 1]) {
    for (const [a, b] of [[POOL.x0 - 2, px - 19], [px + 19, POOL.x1 + 4]]) {
      for (let x = a; x < b - 0.1; x += 3) {
        const d = ctx.detail(x, s * 6.6);
        d.style(S([0.032, 0.095, 0.022], M.FOLIAGE, 0));
        d.rbox(x + 1.5, 4.95, s * 6.55, 3.02, 0.48, 0.42, 0.13);
        d.rbox(x + 1.5, 4.95, s * 9.9, 3.02, 0.42, 0.36, 0.12);
      }
      for (let x = a + 1.5; x < b; x += 7.2) {
        ctx.add('cypress', x, 4.9, s * 8.25, R() * TAU, R.range(0.68, 0.82), [0.85, 0.9, 0.85]);
        ctx.cyl(x, s * 8.25, 1.2, 12.5);
        const d = ctx.detail(x, s * 8.25);
        d.style(mp());
        d.cylinder(x, 4.92, s * 8.25, 0.85, 0.9, 0.18, 10, true);
        d.style(S([0.1, 0.055, 0.028], M.PLAIN, 0.95));
        d.cylinder(x, 5.08, s * 8.25, 0.72, 0.72, 0.05, 10, true);
      }
      for (let x = a; x < b; x += 0.62) ctx.add('flowers', x + R.range(-0.2, 0.2), 5.0, s * R.range(7.1, 7.5), R() * TAU, R.range(0.55, 0.8), R.pick([[1.3, 0.5, 0.4], [1.35, 1.0, 0.35], [1, 1, 1], [1.2, 0.6, 1.1]]));
      for (let x = a; x < b; x += 0.62) ctx.add('flowers', x + R.range(-0.2, 0.2), 5.0, s * R.range(9.0, 9.45), R() * TAU, R.range(0.55, 0.8), R.pick([[1.3, 0.5, 0.4], [1.35, 1.0, 0.35], [1, 1, 1]]));
    }
  }
  // four quarters, each cut again into four parterres
  const quarterX = [[GARDEN.x0 + 12, px - 12], [px + 12, GARDEN.x1 - 4]];
  const quarterZ = [[15, 142], [-142, -15]];
  for (const [xa, xb] of quarterX) {
    for (const [za, zb] of quarterZ) {
      const cx = (xa + xb) / 2, cz = (za + zb) / 2;
      // shade trees in a loose grid
      for (let x = xa + 6; x < xb - 3; x += 11.5) {
        for (let z = za + 6; z < zb - 3; z += 11.5) {
          if (Math.abs(Math.abs(x - px) - 72) < 5 || Math.abs(Math.abs(z) - 74) < 5) continue;
          if (R() < 0.34) continue;
          const kind = R() < 0.55 ? 'mango' : R() < 0.5 ? 'cypress' : 'broad';
          const s = kind === 'cypress' ? R.range(0.7, 0.95) : R.range(0.55, 0.85);
          ctx.add(kind, x + R.range(-2, 2), null, z + R.range(-2, 2), R() * TAU, s);
          ctx.cyl(x, z, kind === 'cypress' ? 1.4 : 3, 5 + 9.5 * s);
        }
      }
      // flower beds edged along the paths
      for (let i = 0; i < 520; i++) {
        const x = R.range(xa, xb), z = R.range(za, zb);
        const near = Math.min(Math.abs(Math.abs(x - px) - 72), Math.abs(Math.abs(z) - 74));
        if (near < 3.4 || near > 6.4) continue;
        ctx.add('flowers', x, 5.0, z, R() * TAU, R.range(0.6, 1.0), R.pick([[1.3, 0.5, 0.4], [1.35, 1.0, 0.35], [1.2, 0.6, 1.1], [1, 1, 1]]));
      }
      for (let i = 0; i < 90; i++) ctx.add(R.pick(['bush', 'tropicbush']), R.range(xa, xb), null, R.range(za, zb), R() * TAU, R.range(0.35, 0.65));
      // visitors on the lawns
      mill(life, ctx, VISITOR, cx + R.range(-20, 20), cz > 0 ? 80 + R.range(-4, 4) : -80, 14, 2.5, 8, { tints: SARIS, act: [ACT.idle, ACT.photo, ACT.sit] });
      for (let i = 0; i < 4; i++) {
        const x = R.range(xa + 4, xb - 4), z = R.range(za + 3, zb - 3);
        for (let k = 0; k < R.int(2, 5); k++) life.person(ctx, R.pick(VISITOR), x + R.range(-1.3, 1.3), null, z + R.range(-1.3, 1.3), R() * TAU, { act: ACT.crosslegged, tint: R.pick(SARIS) });
      }
    }
  }
  // gardeners: weeding, watering and a bullock drawing the lawn mower
  for (let i = 0; i < 46; i++) {
    const x = R() < 0.6 ? R.range(POOL.x0, px - 24) : R.range(px + 20, POOL.x1);
    const z = (R() < 0.5 ? -1 : 1) * R.pick([R.range(10.6, 13), R.range(70, 71), R.range(18, 40)]);
    life.person(ctx, R.pick(['farmer', 'sari', 'farmer']), x, null, z, R() * TAU, { act: R.pick([ACT.work, ACT.work, ACT.idle]), tint: R.pick(SARIS) });
    const m = ctx.micro(x, z);
    if (i % 3 === 0) {
      m.style(S([0.3, 0.2, 0.08], M.FABRIC));
      m.lathe(x + 0.7, 5.0, z + 0.3, [[0.2, 0], [0.34, 0.3], [0.3, 0.34]], 10);
      m.style(S([0.08, 0.2, 0.03], M.PLAIN, 0.8));
      m.sphere(x + 0.7, 5.3, z + 0.3, 0.26, 0.12, 0.26, 8, 5);
    } else if (i % 3 === 1) {
      m.style(S([0.6, 0.36, 0.1], M.GOLD, 0.4));
      m.lathe(x + 0.6, 5.0, z - 0.4, [[0.12, 0], [0.19, 0.12], [0.1, 0.26], [0.12, 0.31]], 10);
    }
  }
  for (const s of [-1, 1]) {
    const loop = new Path(ctx, [[px - 66, s * 22], [px - 18, s * 22], [px - 18, s * 66], [px - 66, s * 66]], { closed: true, smooth: false });
    const speed = 0.7, off = s > 0 ? 12 : 90;
    life.walk(ctx, 'zebu', loop, { category: 'a', speed, offset: off + 3.0, tint: [1.15, 1.12, 1.05] });
    life.walk(ctx, 'farmer', loop, { speed, offset: off });
    // the roller mower itself
    const out = {};
    life.custom(ctx, 'v', 'cart', (t, o) => {
      loop.at(off + 1.35 + speed * t, out);
      o.x = out.x; o.y = 5.0; o.z = out.z; o.yaw = heading(out.hx, out.hz); o.phase = off + speed * t;
    }, { scale: 0.6 });
  }
  // paths: strollers along the long walks and round the tank
  for (const s of [-1, 1]) {
    const walk = new Path(ctx, [[GARDEN.x0 + 4, s * 11.8], [px - 16, s * 11.8], [px - 16, s * 18], [px + 16, s * 18], [px + 16, s * 11.8], [GARDEN.x1 - 2, s * 11.8], [GARDEN.x1 - 2, s * 13], [GARDEN.x0 + 4, s * 13]], { closed: true, smooth: false, y: 5.0 });
    stroll(life, ctx, VISITOR, walk, 95, { speed: [0.5, 1.15], lane: 0.7, tints: SARIS });
    const side = new Path(ctx, [[GARDEN.x0 + 8, s * 74], [GARDEN.x1 - 6, s * 74], [GARDEN.x1 - 6, s * 75.5], [GARDEN.x0 + 8, s * 75.5]], { closed: true, smooth: false, y: 5.0 });
    stroll(life, ctx, VISITOR, side, 24, { speed: [0.6, 1.2], lane: 0.5, tints: SARIS });
  }
  // the cross walks, one each side of the water (nobody walks through the tank)
  for (const s of [-1, 1]) {
    const cross = new Path(ctx, [[px - 8, s * 11.5], [px - 6.5, s * 140], [px + 6.5, s * 140], [px + 8, s * 11.5]], { closed: true, smooth: false, y: 5.0 });
    stroll(life, ctx, VISITOR, cross, 20, { speed: [0.6, 1.2], lane: 1.4, tints: SARIS });
  }
  // terrace between garden and tomb
  mill(life, ctx, VISITOR, 1846, 0, 6, 70, 55, { y: TAJ.terrace, face: [TAJ.x, 0], act: [ACT.idle, ACT.photo, ACT.idle, ACT.wave], tints: SARIS });
  const terrace = new Path(ctx, [[1842, -80], [1850, -4], [1848, 80], [1853, 4]], { closed: true, y: TAJ.terrace });
  stroll(life, ctx, VISITOR, terrace, 40, { speed: [0.6, 1.1], lane: 2.5, tints: SARIS });
  // monkeys on the garden walls
  for (let i = 0; i < 44; i++) {
    const s = i % 2 ? 1 : -1;
    const x = R.range(GATE.x + 20, GARDEN.x1 - 6);
    if (Math.abs(x - px) < 12) continue;
    life.animal(ctx, 'monkey', x, 4.9 + 6.34, s * 150 + R.range(-0.4, 0.4), R() * TAU, { act: R.pick([AACT.idle, AACT.idle, AACT.graze]), scale: R.range(0.75, 1.05) });
    if (i % 7 === 0) life.animal(ctx, 'monkey', x + 0.9, 4.9 + 6.34, s * 150, R() * TAU, { act: AACT.idle, scale: 0.5 });
  }
}

// ---- forecourt market ----------------------------------------------------------
function forecourt(ctx, life, atlas) {
  const R = ctx.rng;
  const cx = (FORECOURT.x0 + FORECOURT.x1) / 2;
  for (const s of [-1, 1]) {
    for (let x = FORECOURT.x0 + 7; x < FORECOURT.x1 - 2; x += 6.4) stall(ctx, x, s * 101, s > 0 ? Math.PI : 0, { goods: R.pick(['brass', 'cloth', 'pots', 'fruit', 'spice']), w: 3.6 });
    for (let z = 30; z < 96; z += 8.5) stall(ctx, FORECOURT.x0 + 4.2, s * z, Math.PI / 2, { goods: R.pick(['brass', 'cloth', 'pots', 'fruit']), w: 3.2 });
    mill(life, ctx, VISITOR, cx, s * 94, 24, 4, 32, { tints: SARIS });
    mill(life, ctx, VISITOR, FORECOURT.x0 + 8, s * 62, 3, 32, 22, { tints: SARIS });
    // parked auto-rickshaws waiting for fares
    for (let i = 0; i < 6; i++) {
      life.vehicle(ctx, 'rickshaw', FORECOURT.x1 - 6, null, s * (36 + i * 3.1), heading(-1, 0), { tint: [1, 1, 1] });
      ctx.block(FORECOURT.x1 - 6, s * (36 + i * 3.1), 1.6, 0.8, 0, 7);
      if (i % 2 === 0) life.person(ctx, 'man', FORECOURT.x1 - 8.4, null, s * (36.6 + i * 3.1), heading(-1, 0.2), { act: ACT.idle });
    }
    // lawn squares with neem trees and raised kerbs
    for (const x of [cx - 11, cx + 11]) {
      const z = s * 48;
      const d = ctx.detail(x, z);
      d.style(rs());
      d.cylinder(x, 4.9, z, 4.2, 4.0, 0.62, 8, true);
      d.style(S([0.12, 0.07, 0.03], M.PLAIN, 0.95));
      d.cylinder(x, 5.5, z, 3.6, 3.6, 0.04, 8, true);
      ctx.add('mango', x, 5.4, z, R() * TAU, R.range(0.85, 1.0));
      ctx.cyl(x, z, 4.4, 14);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + 0.13;
        life.person(ctx, R.pick(VISITOR), x + Math.cos(a) * 3.9, 5.1, z + Math.sin(a) * 3.9, heading(Math.cos(a), Math.sin(a)), { act: i % 3 ? ACT.sit : ACT.crosslegged, tint: R.pick(SARIS) });
      }
    }
  }
  const loop = new Path(ctx, [[cx - 20, -70], [cx + 8, -30], [FORECOURT.x1 - 6, -6], [FORECOURT.x1 - 6, 8], [cx + 4, 40], [cx - 20, 74], [cx - 24, 0]], { closed: true });
  stroll(life, ctx, VISITOR, loop, 85, { speed: [0.55, 1.2], lane: 5, tints: SARIS });
  // camels give rides, a tonga waits by the arch
  for (const z of [-22, 24]) {
    life.animal(ctx, 'camel', cx - 8, null, z, heading(1, z > 0 ? -0.2 : 0.2), { act: z > 0 ? AACT.idle : AACT.lie });
    life.person(ctx, 'kurta', cx - 8, null, z + 1.5, heading(0, -1), { act: ACT.idle });
  }
  life.animal(ctx, 'horse', cx + 14, null, 19, heading(-1, 0.1), { act: AACT.idle, tint: [1.2, 1.15, 1.05] });
  life.vehicle(ctx, 'cart', cx + 16.4, null, 18.76, heading(-1, 0.1), { tint: [1.0, 0.5, 0.4] });
  for (let i = 0; i < 50; i++) {
    const x = cx + 6 + R.range(-5, 5), z = -18 + R.range(-6, 6);
    life.bird(ctx, 'pigeon', x, 5.01, z, R() * TAU, { act: R.pick([BACT.waddle, BACT.perch]) });
  }
  life.person(ctx, 'sari', cx + 6, null, -13, heading(0, -1), { act: ACT.work, tint: SARIS[2] });
}

// ---- pigeons wheeling over the domes -------------------------------------------
function flocks(ctx, life) {
  const R = rng(991);
  for (const [cx, cy, cz, rad, n] of [[TAJ.x - 8, 62, 30, 52, 46], [TAJ.x + 6, 40, MOSQUE_Z, 34, 30], [GATE.x + 6, 43, -12, 28, 28]]) {
    for (let i = 0; i < n; i++) {
      const a0 = R() * 0.9, rr = rad * R.range(0.82, 1.18), yy = cy + R.range(-5, 5), w = 0.31 * R.range(0.93, 1.07);
      const ph = R() * TAU;
      life.custom(ctx, 'b', 'pigeon', (t, o) => {
        const a = a0 + t * w;
        o.x = cx + Math.cos(a) * rr + Math.sin(t * 0.9 + ph) * 2;
        o.z = cz + Math.sin(a) * rr + Math.cos(t * 0.7 + ph) * 2;
        o.y = yy + Math.sin(t * 0.55 + a0 * 3) * 6 + Math.sin(t * 2.1 + ph) * 0.4;
        o.yaw = heading(-Math.sin(a), Math.cos(a));
        o.act = Math.sin(t * 0.8 + ph) > 0.55 ? BACT.soar : BACT.flap;
      }, { scale: 1.25 });
    }
  }
}

export function tajComplex(ctx, world) {
  const { life, atlas } = world;
  tomb(ctx, atlas);
  plinthCrowd(ctx, life);
  triplet(ctx, 1904, MOSQUE_Z, 0, life, { mosque: true });
  triplet(ctx, 1904, -MOSQUE_Z, Math.PI, life, { mosque: false });
  gateway(ctx, atlas, life);
  enclosure(ctx, life);
  gardens(ctx, world, life);
  forecourt(ctx, life, atlas);
  flocks(ctx, life);
}
