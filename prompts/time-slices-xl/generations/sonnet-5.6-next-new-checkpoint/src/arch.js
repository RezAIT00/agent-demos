// ───────────────────────────────────────────────────────────────────────────
// Masonry shared by the ages: openings on any face of a block, columns,
// arches, stairs, parapets, crenellations and pitched roofs.
// ───────────────────────────────────────────────────────────────────────────
import { M } from './mesh.js';
import { PI, TAU, lerp } from './util.js';

// run fn in the 2-D frame of one face of a w×d block standing at the current
// origin: u runs along the face, y up, +z points out of the wall.
// side 0 = +z, 1 = +x, 2 = −z, 3 = −x
export function onFace(mb, side, w, d, fn) {
  const width = side % 2 ? d : w;
  const out = (side % 2 ? w : d) / 2;
  mb.push(0, 0, 0, (side * PI) / 2);
  mb.push(0, 0, out);
  fn(width);
  mb.pop();
  mb.pop();
}

// flat panel on a face, facing out
export function panel(mb, u, v, w, h, z = 0.02, uvs = null) {
  mb.quad([u - w / 2, v, z], [u + w / 2, v, z], [u + w / 2, v + h, z], [u - w / 2, v + h, z], uvs);
}

// a window or doorway: dark opening, surround, sill and optional shutters
export function opening(mb, u, v, w, h, { glass = M.DARKGLASS, glassColor = 0x16141a, frame = M.TIMBER, frameColor = 0x5a4030, t = 0.09, depth = 0.1, sill = true, lintel = true, shutters = null, mullion = false, glow = 0, arched = false, detail = 2, frameDetail = 2 } = {}) {
  const d0 = mb.layer;
  mb.detail(detail === 2 ? 1 : 0);
  mb.set(glow ? M.EMIT : glass, glow ? 0xffa648 : glassColor, glow ? 1 : 0, 0, glow);
  panel(mb, u, v, w, h, 0.025);
  if (arched) {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI, b = ((i + 1) / n) * PI;
      mb.tri([u, v + h, 0.025], [u + Math.cos(a) * w * 0.5, v + h + Math.sin(a) * w * 0.5, 0.025], [u + Math.cos(b) * w * 0.5, v + h + Math.sin(b) * w * 0.5, 0.025]);
    }
  }
  mb.detail(frameDetail);
  mb.set(frame, frameColor);
  mb.box(u - w / 2 - t / 2, v, depth / 2, t, h, depth);
  mb.box(u + w / 2 + t / 2, v, depth / 2, t, h, depth);
  if (arched) {
    const n = 9;
    const R = w / 2 + t / 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI, b = ((i + 1) / n) * PI;
      mb.beam([u + Math.cos(a) * R, v + h + Math.sin(a) * R, depth / 2], [u + Math.cos(b) * R, v + h + Math.sin(b) * R, depth / 2], t, depth);
    }
  } else if (lintel) mb.box(u, v + h, depth / 2 + 0.01, w + t * 2.6, t * 1.3, depth + 0.02);
  if (sill) mb.box(u, v - t, depth / 2 + 0.03, w + t * 2.8, t, depth + 0.07);
  if (mullion) {
    mb.detail(3);
    mb.box(u, v, 0.045, t * 0.5, h, 0.04);
    mb.box(u, v + h * 0.52, 0.045, w, t * 0.5, 0.04);
  }
  if (shutters !== null) {
    mb.detail(2);
    mb.set(M.TIMBER, shutters);
    for (const s of [-1, 1]) mb.box(u + s * (w * 0.77 + t), v, 0.045, w * 0.48, h, 0.05);
  }
  mb.detail(d0);
}

// a row of openings centred on the face
export function windowRow(mb, width, v, w, h, spacing, opts = {}, margin = 0.6) {
  const n = Math.max(0, Math.floor((width - margin * 2 + (spacing - w)) / spacing));
  if (!n) return;
  for (let i = 0; i < n; i++) opening(mb, (i - (n - 1) / 2) * spacing, v, w, h, opts);
}

// classical column with base, entasis and capital; order 0 doric 1 ionic 2 corinthian
export function column(mb, x, y, z, r, h, { color = 0xe8e0d0, mat = M.MARBLE, order = 2, flutes = true, seg = 14, p1 = 0 } = {}) {
  const lay = mb.layer;
  mb.set(mat, color, p1);
  const capH = order === 2 ? r * 2.1 : order === 1 ? r * 1.2 : r * 0.9;
  mb.box(x, y, z, r * 2.7, r * 0.45, r * 2.7);
  mb.cyl(x, y + r * 0.45, z, r * 1.22, r * 1.08, r * 0.4, seg, false, true);
  const y0 = y + r * 0.85, y1 = y + h - capH;
  mb.lathe(x, z, [[r, y0], [r * 1.015, lerp(y0, y1, 0.3)], [r * 0.96, lerp(y0, y1, 0.65)], [r * 0.84, y1]], seg);
  if (flutes) {
    mb.detail(3);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      mb.beam([x + Math.cos(a) * r * 1.0, y0, z + Math.sin(a) * r * 1.0], [x + Math.cos(a) * r * 0.85, y1, z + Math.sin(a) * r * 0.85], r * 0.14);
    }
    mb.detail(lay);
  }
  if (order === 2) {
    mb.cyl(x, y1, z, r * 0.86, r * 1.35, capH * 0.78, seg, false, true);
    mb.detail(3);
    for (let ring = 0; ring < 2; ring++)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + ring * 0.39;
        const rr = r * (0.95 + ring * 0.22), yy = y1 + capH * (0.08 + ring * 0.3);
        mb.tri([x + Math.cos(a + 0.3) * rr, yy, z + Math.sin(a + 0.3) * rr], [x + Math.cos(a - 0.3) * rr, yy, z + Math.sin(a - 0.3) * rr], [x + Math.cos(a) * rr * 1.35, yy + capH * 0.34, z + Math.sin(a) * rr * 1.35]);
      }
    mb.detail(lay);
  } else if (order === 1) {
    mb.cyl(x, y1, z, r * 0.86, r * 0.95, capH * 0.4, seg, false, true);
    for (const s of [-1, 1]) mb.tube([[x + s * r * 1.05, y1 + capH * 0.45, z - r], [x + s * r * 1.05, y1 + capH * 0.45, z + r]], r * 0.34, 10, true);
  } else {
    mb.cyl(x, y1, z, r * 0.86, r * 1.28, capH * 0.6, seg, false, true);
  }
  mb.box(x, y + h - capH * 0.24, z, r * 2.7, capH * 0.24, r * 2.7);
}

// masonry arch ring in the x-y plane: springing at y, centred on (x, z)
export function archRing(mb, x, y, z, span, rise, thick, depth, seg = 14) {
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * PI, b = ((i + 1) / seg) * PI;
    const p = (ang, k) => [x - Math.cos(ang) * (span / 2 + k), y + Math.sin(ang) * (rise + k), 0];
    const A = p(a, 0), B = p(b, 0), C = p(b, thick), D = p(a, thick);
    const f = z + depth / 2, bk = z - depth / 2;
    mb.quad([A[0], A[1], f], [B[0], B[1], f], [C[0], C[1], f], [D[0], D[1], f]);
    mb.quad([B[0], B[1], bk], [A[0], A[1], bk], [D[0], D[1], bk], [C[0], C[1], bk]);
    mb.quad([D[0], D[1], f], [C[0], C[1], f], [C[0], C[1], bk], [D[0], D[1], bk]);
    mb.quad([B[0], B[1], f], [A[0], A[1], f], [A[0], A[1], bk], [B[0], B[1], bk]);
  }
}

// solid wall from springing up to yTop with an arched void (one bay)
export function archBay(mb, x, y, z, span, rise, yTop, depth, seg = 12) {
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * PI, b = ((i + 1) / seg) * PI;
    const ax = x - Math.cos(a) * (span / 2), ay = y + Math.sin(a) * rise;
    const bx = x - Math.cos(b) * (span / 2), by = y + Math.sin(b) * rise;
    const f = z + depth / 2, bk = z - depth / 2;
    mb.quad([ax, ay, f], [bx, by, f], [bx, yTop, f], [ax, yTop, f]);
    mb.quad([bx, by, bk], [ax, ay, bk], [ax, yTop, bk], [bx, yTop, bk]);
    mb.quad([bx, by, f], [ax, ay, f], [ax, ay, bk], [bx, by, bk]);
  }
  mb.quad([x - span / 2, yTop, z + depth / 2], [x + span / 2, yTop, z + depth / 2], [x + span / 2, yTop, z - depth / 2], [x - span / 2, yTop, z - depth / 2]);
}

// straight flight of steps climbing toward −z from (x, y0, z0)
export function stairs(mb, x, y0, z0, width, rise, run, { step = 0.3, solid = true } = {}) {
  const n = Math.max(1, Math.round(rise / step));
  const dy = rise / n, dz = run / n;
  for (let i = 0; i < n; i++) mb.box(x, solid ? y0 : y0 + i * dy, z0 - (i + 0.5) * dz, width, solid ? (i + 1) * dy : dy, dz);
}

// low wall round the top of a w×d block at height y
export function parapet(mb, w, d, y, h = 0.5, t = 0.25) {
  mb.box(0, y, d / 2 - t / 2, w, h, t);
  mb.box(0, y, -d / 2 + t / 2, w, h, t);
  mb.box(w / 2 - t / 2, y, 0, t, h, d - t * 2);
  mb.box(-w / 2 + t / 2, y, 0, t, h, d - t * 2);
}

// merlons along a segment at height y
export function crenels(mb, x0, z0, x1, z1, y, { h = 1.1, w = 1.1, gap = 0.8, t = 0.5 } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.floor((len + gap) / (w + gap)));
  const yaw = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    mb.push(lerp(x0, x1, u), 0, lerp(z0, z1, u), yaw);
    mb.box(0, y, 0, w, h, t);
    mb.pop();
  }
}
