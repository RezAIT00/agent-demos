// ───────────────────────────────────────────────────────────────────────────
// The towers on the hill: thirteen distinct high-rises (200–450 m), their
// lobbies, roofs and fitted-out floors, the plaza between them and the
// mid-rise terraces on the slopes.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M, MB } from '../mesh.js';
import { P } from '../particles.js';
import { TAU, PI, clamp, lerp, smoothstep, fbm2, rng } from '../util.js';
import { mover } from './common.js';
import { hillCity } from './hill.js';

const FH = 3.9;

// ── footprints (counter-clockwise in x,z) ─────────────────────────────────
const turn = (pts, a, cx = 0, cz = 0) => pts.map(([x, z]) => [cx + x * Math.cos(a) - z * Math.sin(a), cz + x * Math.sin(a) + z * Math.cos(a)]);
const rect = (w, d, a = 0) => turn([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], a);
const ngon = (r, n, a = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a + (i / n) * TAU) * r, Math.sin(a + (i / n) * TAU) * r]);
function rounded(w, d, rad, a = 0, seg = 4) {
  const pts = [];
  for (const [cx, cz, from] of [[w / 2 - rad, -d / 2 + rad, -PI / 2], [w / 2 - rad, d / 2 - rad, 0], [-w / 2 + rad, d / 2 - rad, PI / 2], [-w / 2 + rad, -d / 2 + rad, PI]])
    for (let i = 0; i <= seg; i++) pts.push([cx + Math.cos(from + (i / seg) * (PI / 2)) * rad, cz + Math.sin(from + (i / seg) * (PI / 2)) * rad]);
  return turn(pts, a);
}
const chamfer = (w, c) => {
  const h = w / 2;
  return [[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]];
};
const grow = (pts, k) => pts.map(([x, z]) => { const l = Math.hypot(x, z) || 1; return [x + (x / l) * k, z + (z / l) * k]; });

// walls with some edges left out (filled elsewhere by see-through glazing)
function wallsEx(mb, pts, y0, y1, skip = null, top = null, u0 = 0) {
  const n = pts.length;
  const T = top || pts;
  let u = u0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!skip || !skip(i, a, b)) mb.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [T[i][0], y1, T[i][1]], [T[(i + 1) % n][0], y1, T[(i + 1) % n][1]], [[u, y0], [u + len, y0], [u + len, y1], [u, y1]]);
    u += len;
  }
}
const normalOf = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; };

// slab edges ringing a footprint
function ledges(mb, pts, from, to, every, color = 0x9aa2aa, k = 0.22, h = 0.16) {
  const out = grow(pts, k);
  mb.set(M.STEEL, color);
  for (let y = from; y <= to + 0.01; y += every) {
    mb.walls(out, y - h / 2, y + h / 2);
    mb.poly(out, y + h / 2, true);
  }
}

// ── fitted-out floors behind see-through glass ────────────────────────────
// edge a→b is the outer wall; the room runs `depth` metres inward.
function fitOut(S, C, ox, oz, base, a, b, k, { depth = 8, homes = false, floorH = FH, profile = false } = {}) {
  const mb = S.mb;
  const r = S.rand;
  const P_ = C.P;
  const n = normalOf(a, b);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const y = k * floorH + 0.12;
  const yaw = Math.atan2(-uz, ux);
  // u along the edge, v inward from the glass
  const W = (u, v) => [ox + a[0] + ux * u - n[0] * v, oz + a[1] + uz * u - n[1] * v];
  const put = (u, v, dy, w, h, d, turnBy = 0, faces = undefined) => {
    const [x, z] = W(u, v);
    mb.push(x, base + y + dy, z, yaw + turnBy);
    mb.box(0, 0, 0, w, h, d, faces);
    mb.pop();
  };
  const face = (du, dv) => Math.atan2(-(uz * du - n[1] * dv), ux * du - n[0] * dv);
  mb.detail(1);
  mb.set(M.CONCRETE, homes ? 0xa8805c : 0x606874);
  put(L / 2, depth / 2 + 0.15, -0.16, L - 0.2, 0.16, depth - 0.2);
  mb.set(M.PLASTER, 0xe8e6e0);
  // the ceiling is seen from the street, so it needs its underside
  put(L / 2, depth / 2 + 0.15, floorH - 0.34, L - 0.2, 0.1, depth - 0.2, 0, 63);
  mb.set(M.PLASTER, homes ? r.pick([0xd8c0a0, 0x9ab0b8, 0xe8dcc8]) : profile ? 0xece6da : r.pick([0xd8d8d4, 0x8aa8b0, 0xc89078]));
  put(L / 2, depth, 0, L - 0.2, floorH - 0.34, 0.15);
  for (const u of [0.18, L - 0.18]) put(u, depth / 2 + 0.2, 0, 0.12, floorH - 0.34, depth - 0.4);
  mb.set(M.EMIT, homes ? 0xffc880 : 0xeef4ff, 0, 0, homes ? 0.5 : 0.85);
  for (let u = 1.4; u < L - 1; u += homes ? 4.4 : 2.4) for (const v of [2.0, 5.2]) if (v < depth - 0.6) put(u, v, floorH - 0.37, homes ? 0.5 : 1.3, 0.03, homes ? 0.5 : 0.28, 0, 63);
  mb.detail(2);
  if (homes) {
    for (let u = 2.2; u < L - 2; u += 5.2) {
      // sofa, table, lamp, kitchen
      mb.set(M.FABRIC, r.pick([0x8a3428, 0x2c4a6a, 0x6a6a5c, 0xc8a060]));
      put(u, 3.4, 0, 2.2, 0.45, 0.95);
      put(u, 3.85, 0.45, 2.2, 0.55, 0.22);
      mb.set(M.TIMBER, 0x6a4a30);
      put(u, 2.0, 0.36, 1.0, 0.07, 0.6);
      mb.set(M.PAINT, 0xe8e4dc);
      put(u, depth - 0.5, 0, 2.6, 0.92, 0.65);
      mb.set(M.EMIT, 0xffb860, 0, 0, 1.4);
      put(u + 1.5, 3.7, 1.3, 0.34, 0.3, 0.34);
      mb.set(M.DARKGLASS, 0x6090ff, 0, 0, 0.5);
      put(u - 0.2, 0.75, 1.0, 1.2, 0.7, 0.05);
      mb.set(M.LEAFY, 0x3c6a28);
      put(u - 1.6, 1.2, 0, 0.4, 1.1, 0.4);
      const [px, pz] = W(u - 0.5, 3.35);
      if (r() < 0.8) P_.sit.place(px, pz, face(0, -1), 1, base + y);
      if (r() < 0.6) { const [qx, qz] = W(u + 0.9, depth - 1.3); P_.stand.place(qx, qz, face(0, 1), 1, base + y); }
    }
    return;
  }
  let col = 0;
  for (let u = 1.4; u < L - 1.2; u += 2.2, col++) {
    for (const v of [2.1, 4.9]) {
      if (v > depth - 1.6) continue;
      // desk, legs, screen, keyboard, chair. The workstation is laid out as
      // (f forward of the sitter, s to the side); in profile rooms it runs
      // along the glass, so the person at it is seen side-on from outside
      const turnBy = profile ? PI / 2 : 0;
      const at = (f, s) => (profile ? [u + f, v + s] : [u + s, v + f]);
      const bit = (f, s, dy, w, h, d) => { const [a2, b2] = at(f, s); put(a2, b2, dy, w, h, d, turnBy); };
      mb.set(M.PAINT, 0xe8e8e4);
      bit(0, 0, 0.72, profile ? 1.45 : 1.7, 0.05, 0.85);
      mb.set(M.STEEL, 0x50565c);
      for (const side of [-1, 1]) bit(0, side * (profile ? 0.64 : 0.76), 0, 0.06, 0.72, 0.7);
      mb.set(M.PLAIN, 0x101216);
      bit(0.24, 0, 0.95, 0.72, 0.44, 0.05);
      bit(0.26, 0, 0.77, 0.08, 0.2, 0.06);
      mb.set(M.EMIT, r.pick([0x60a0ff, 0xa8d0ff, 0x80ffd0, 0xd8e8ff]), 0, 0, 0.38);
      bit(0.2, 0, 0.98, 0.66, 0.38, 0.012);
      mb.set(M.PLAIN, 0x24282c);
      bit(-0.18, 0, 0.77, 0.46, 0.025, 0.16);
      mb.set(M.PLAIN, r.pick([0x181a1e, 0x2c3c58, 0x5a2824]));
      bit(-0.72, 0, 0.44, 0.52, 0.07, 0.5);
      bit(-0.98, 0, 0.5, 0.5, 0.58, 0.07);
      bit(-0.72, 0, 0, 0.08, 0.44, 0.08);
      mb.detail(3);
      mb.set(M.PAINT, 0xf0ece4);
      bit(-0.15, 0.62, 0.77, 0.09, 0.11, 0.09);
      if (r() < 0.5) { mb.set(M.PAINT, r.pick([0xe8c040, 0x40a0c0, 0xe0e0e0])); bit(0, -0.58, 0.77, 0.3, 0.06, 0.42); }
      mb.detail(2);
      if (r() < (profile ? 0.9 : 0.78)) {
        const [a2, b2] = at(-0.66, 0);
        const [px, pz] = W(a2, b2);
        (r() < (profile ? 0.85 : 0.5) ? P_.sit : P_.sitB).place(px, pz, profile ? face(1, 0) : face(0, 1), profile ? 1.1 : 1, base + y);
      }
    }
    if (col % 4 === 2) {
      mb.set(M.LEAFY, 0x3c6a28);
      put(u + 1.1, depth - 0.7, 0.45, 0.55, 0.9, 0.55);
      mb.set(M.POTTERY, 0xc8c4bc);
      put(u + 1.1, depth - 0.7, 0, 0.46, 0.45, 0.46);
    }
    if (r() < 0.22) { const [px, pz] = W(u, depth - 1.0); (r() < 0.5 ? P_.talk : P_.stand).place(px, pz, face(r.range(-1, 1), -1), 1, base + y); }
  }
  // shelving and a wall screen at the back
  mb.set(M.TIMBER, 0x8a6a48);
  for (let u = 2.5; u < L - 2; u += 6) {
    for (const dy of [0.9, 1.5, 2.1]) put(u, depth - 0.25, dy, 1.8, 0.05, 0.3);
    mb.detail(3);
    for (let m = 0; m < 18; m++) { mb.set(M.PAINT, r.pick([0xa83428, 0x2c5a90, 0xd8b040, 0x3a7a4a, 0xd8d4cc])); put(u - 0.82 + (m % 6) * 0.3, depth - 0.27, 0.95 + Math.floor(m / 6) * 0.6, 0.1, 0.34, 0.22); }
    mb.detail(2);
    mb.set(M.DARKGLASS, 0x3070d0, 0, 0, 0.6);
    put(u + 3, depth - 0.12, 1.1, 1.9, 1.1, 0.05);
    mb.set(M.TIMBER, 0x8a6a48);
  }
  mb.detail(0);
}

// glass shaft between two heights, with the hero floors left open and fitted out
function shaft(S, C, ox, oz, base, pts, y0, y1, { tint, style, seed, hero = null, topPts = null, floorH = FH } = {}) {
  const mb = S.mb;
  mb.push(ox, base, oz);
  mb.set(M.CURTAIN, tint, style, seed);
  if (!hero || hero.to <= y0 / floorH || hero.from >= y1 / floorH) {
    wallsEx(mb, pts, y0, y1, null, topPts);
    mb.pop();
    return;
  }
  const h0 = Math.max(y0, hero.from * floorH), h1 = Math.min(y1, hero.to * floorH);
  const open = (i, a, b) => { const n = normalOf(a, b); return n[0] * hero.dir[0] + n[1] * hero.dir[1] > (hero.cos ?? 0.6) && Math.hypot(b[0] - a[0], b[1] - a[1]) > 6; };
  if (h0 > y0) wallsEx(mb, pts, y0, h0);
  if (y1 > h1) wallsEx(mb, pts, h1, y1);
  wallsEx(mb, pts, h0, h1, open);
  mb.pop();
  C.glass.push(ox, base, oz);
  C.glass.set(M.CURTAIN, tint, style, seed);
  wallsEx(C.glass, pts, h0, h1, (i, a, b) => !open(i, a, b));
  C.glass.pop();
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    if (!open(i, a, b)) return;
    for (let k = Math.round(h0 / floorH); k < Math.round(h1 / floorH); k++) {
      fitOut(S, C, ox, oz, base, a, b, k, { homes: hero.homes, depth: hero.depth ?? 8, floorH, profile: hero.profile });
      // light the people, not just the ceiling panels
      if (hero.lit) {
        const n = normalOf(a, b);
        S.point(ox + (a[0] + b[0]) / 2 - n[0] * 0.6, base + k * floorH + 2.9, oz + (a[1] + b[1]) / 2 - n[1] * 0.6, 8, 0xfff0dc, 2.6, 0);
      }
    }
  });
}

// ── lobbies, roofs, odds and ends ─────────────────────────────────────────
function lobby(S, C, ox, oz, base, pts, H = 11.7, { door = [0, 1] } = {}) {
  const mb = S.mb;
  const r = S.rand;
  const P_ = C.P;
  const out = grow(pts, 0.4);
  const R = Math.max(...pts.map(([x, z]) => Math.hypot(x, z)));
  mb.push(ox, base, oz);
  mb.set(M.MARBLE, 0xd8d4cc);
  mb.prism(grow(pts, 3.5), -0.6, 0.18, true, false);
  // perimeter columns and a canopy
  mb.set(M.CHROME, 0xc8ccd2);
  out.forEach(([x, z], i) => {
    const [nx, nz] = out[(i + 1) % out.length];
    const L = Math.hypot(nx - x, nz - z);
    for (let u = 0; u < L - 1; u += 6) mb.cyl(lerp(x, nx, u / L), 0, lerp(z, nz, u / L), 0.22, 0.22, H, 10, false, true);
  });
  mb.set(M.STEEL, 0x4a5058);
  mb.prism(grow(pts, 0.8), H - 0.4, H + 0.5, true, true);
  // core, reception, ceiling light
  mb.set(M.MARBLE, 0x8a7464);
  mb.box(0, 0.18, 0, R * 0.55, H - 0.6, R * 0.55);
  mb.detail(1);
  mb.set(M.EMIT, 0xfff0d8, 0, 0, 0.75);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; mb.box(Math.cos(a) * R * 0.6, H - 0.48, Math.sin(a) * R * 0.6, 1.4, 0.06, 1.4); }
  mb.set(M.TIMBER, 0x9a6a3c);
  mb.box(door[0] * R * 0.42, 0.18, door[1] * R * 0.42, door[1] ? 6 : 1, 1.1, door[1] ? 1 : 6);
  mb.set(M.EMIT, 0xffc060, 0, 0, 1.2);
  mb.box(door[0] * R * 0.31, 2.4, door[1] * R * 0.31, door[1] ? 5 : 0.1, 0.7, door[1] ? 0.1 : 5);
  mb.detail(2);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.4;
    mb.set(M.LEAFY, 0x3c6a28);
    mb.ellipsoid(Math.cos(a) * R * 0.66, 1.5, Math.sin(a) * R * 0.66, 0.6, 1.0, 0.6, 8, 6);
    mb.set(M.CONCRETE, 0x3c3c40);
    mb.cyl(Math.cos(a) * R * 0.66, 0.18, Math.sin(a) * R * 0.66, 0.5, 0.55, 0.6, 10, true, false);
  }
  mb.detail(0);
  mb.pop();
  C.glass.push(ox, base, oz);
  C.glass.set(M.CURTAIN, 0xd8eef8, 4, 7);
  // tall panes: no spandrels in a lobby, so hang the sheet below floor level in uv
  wallsEx(C.glass, pts, 0.18, H - 0.4, null, null, 0);
  C.glass.pop();
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU, d = R * r.range(0.45, 0.72);
    [P_.walkD, P_.stand, P_.talk, P_.phone][i % 4].place(ox + Math.cos(a) * d, oz + Math.sin(a) * d, r() * TAU, 1, base + 0.18);
  }
  for (let i = 0; i < 18; i++) {
    const a = r() * TAU, d = R + r.range(2, 7);
    [P_.walkB, P_.talk, P_.phone, P_.stand][i % 4].place(ox + Math.cos(a) * d, oz + Math.sin(a) * d, r() * TAU, 1, base + 0.2);
  }
  S.point(ox + door[0] * (R + 1), base + 5, oz + door[1] * (R + 1), 20, 0xffe0b0, 0.8, 0);
  S.light(ox, oz, R + 14, 0xffd8a0, 0.5, 0);
}

// revolving door with turning leaves inside a glass drum
function revolver(S, x, y, z, seed = 0) {
  const mb = S.mb;
  mb.set(M.CHROME, 0xc8ccd2);
  mb.cyl(x, y + 2.7, z, 1.7, 1.7, 0.3, 24, true, true);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + PI / 4; mb.cyl(x + Math.cos(a) * 1.65, y, z + Math.sin(a) * 1.65, 0.07, 0.07, 2.7, 8, true, true); }
  mover(S, (m) => {
    m.set(M.CHROME, 0xd8dce0);
    m.cyl(0, 0, 0, 0.09, 0.09, 2.65, 10, true, true);
    for (let k = 0; k < 4; k++) {
      m.push(0, 0, 0, (k / 4) * TAU);
      m.set(M.CHROME, 0xd8dce0);
      for (const yy of [0.08, 1.05, 2.55]) m.box(0.78, yy, 0, 1.5, 0.07, 0.05);
      m.box(1.52, 0.08, 0, 0.06, 2.54, 0.05);
      m.set(M.DARKGLASS, 0x9ad0e8, 0, 0, 0.1);
      m.box(0.78, 1.1, 0, 1.4, 0.05, 0.02);
      m.pop();
    }
  }, (group, t) => { group.position.set(x, y, z); group.rotation.y = t * 0.8 + seed; }, { at: [x, y + 1.4, z], radius: 2.4, far: 260, cast: false });
}

function warning(S, x, y, z, phase) {
  const mb = S.mb;
  mb.set(M.EMIT, 0xff2010, 2, phase, 3.5);
  mb.box(x, y, z, 0.5, 0.5, 0.5);
  S.glints.emit({ pos: [x, y + 0.5, z], vel: [0, 0, 0], count: 1, life: 1.8, size: [1.4, 1.4], type: P.GLINT, spread: 0, alpha: 0.8 });
}

function roofKit(S, C, ox, oz, y, w, d, { mast = 0, cooling = true, helipad = false } = {}) {
  const mb = S.mb;
  const r = S.rand;
  mb.set(M.CONCRETE, 0x6a6864);
  mb.box(ox, y - 0.3, oz, w - 0.4, 0.35, d - 0.4);
  mb.set(M.STEEL, 0xa8b0b8);
  for (const [dx, dz, bw, bd] of [[0, -d / 2, w, 0.35], [0, d / 2, w, 0.35], [-w / 2, 0, 0.35, d], [w / 2, 0, 0.35, d]]) mb.box(ox + dx, y, oz + dz, bw, 1.3, bd);
  mb.detail(1);
  if (cooling) {
    for (const [dx, dz] of [[-w * 0.24, -d * 0.22], [w * 0.05, -d * 0.24]]) {
      mb.set(M.CONCRETE, 0xb0aca4);
      mb.lathe(ox + dx, oz + dz, [[2.1, y], [1.7, y + 1.8], [1.95, y + 3.1], [1.8, y + 3.1], [1.55, y + 1.8]], 20);
      mb.set(M.PLAIN, 0x14161a);
      mb.cyl(ox + dx, y + 2.5, oz + dz, 1.6, 1.6, 0.08, 20, true, false);
      mb.set(M.STEEL, 0x6a7076);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; mb.beam([ox + dx, y + 2.62, oz + dz], [ox + dx + Math.cos(a) * 1.5, y + 2.62, oz + dz + Math.sin(a) * 1.5], 0.22, 0.4); }
      S.particles.emit({ pos: [ox + dx, y + 3.2, oz + dz], vel: [0.4, 1.8, 0.2], count: 14, life: 6, size: [1.6, 6], type: P.STEAM, spread: 0.6, alpha: 0.3 });
    }
  }
  for (let k = 0; k < 8; k++) {
    const x = ox + r.range(-w / 2 + 2, w / 2 - 2), z = oz + r.range(0, d / 2 - 2);
    mb.set(M.CORRUGATED, 0xc0c4c8);
    mb.box(x, y, z, r.range(1.6, 3.2), r.range(0.8, 2.0), r.range(1.2, 2.2));
    mb.set(M.STEEL, 0x8a9096);
    mb.tube([[x + 1.4, y + 0.6, z], [x + 2.4, y + 0.6, z], [x + 2.4, y + 0.1, z + 1.4]], 0.28, 7, false);
  }
  mb.detail(0);
  if (mast) {
    mb.set(M.STEEL, 0xc8ccd0);
    mb.cyl(ox + w * 0.25, y, oz - d * 0.2, 0.45, 0.1, mast, 10, true, true);
    for (let k = 1; k < 4; k++) warning(S, ox + w * 0.25, y + (mast * k) / 3, oz - d * 0.2, k * 60);
  }
  for (const [dx, dz] of [[-w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2]]) warning(S, ox + dx, y + 1.4, oz + dz, (dx > 0) !== (dz > 0) ? 128 : 0);
  if (helipad) helipadOn(S, ox, y + 3.6, oz, Math.min(w, d) * 0.55);
}

function helipadOn(S, x, y, z, R) {
  const mb = S.mb;
  mb.set(M.STEEL, 0x7a8086);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; mb.beam([x + Math.cos(a) * R * 0.6, y - 3.4, z + Math.sin(a) * R * 0.6], [x + Math.cos(a) * R * 0.85, y, z + Math.sin(a) * R * 0.85], 0.4); }
  mb.set(M.CONCRETE, 0x484c52);
  mb.cyl(x, y, z, R, R, 0.5, 32, true, true);
  mb.set(M.PLAIN, 0xe8e8e4);
  for (const dx of [-R * 0.24, R * 0.24]) mb.box(x + dx, y + 0.52, z, R * 0.11, 0.02, R * 0.66);
  mb.box(x, y + 0.52, z, R * 0.48, 0.02, R * 0.11);
  mb.set(M.PLAIN, 0xe8b010);
  for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU; mb.push(x + Math.cos(a) * R * 0.74, y + 0.52, z + Math.sin(a) * R * 0.74, -a); mb.box(0, 0, 0, 0.4, 0.02, R * 0.12); mb.pop(); }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    mb.set(M.EMIT, k % 2 ? 0x30ff80 : 0xffd040, 0, 0, 2.2);
    mb.box(x + Math.cos(a) * (R - 0.3), y + 0.5, z + Math.sin(a) * (R - 0.3), 0.25, 0.16, 0.25);
  }
}

// window-cleaning cradle with two workers riding up and down a face
function gondola(S, x, z, nx, nz, yTop, drop, seed) {
  const mb = S.mb;
  const yaw = Math.atan2(-nz, nx);
  mb.push(x, yTop, z, yaw);
  mb.set(M.STEEL, 0xd0a020);
  mb.box(-0.8, 0, 0, 3.4, 0.5, 0.6);
  mb.box(-2.2, 0, 0, 1.0, 1.4, 1.6);
  mb.pop();
  const group = mover(S, (m) => {
    m.set(M.STEEL, 0xb0b8c0);
    m.box(0, 0, 0, 1.1, 0.12, 3.4);
    for (const dz of [-1.65, 1.65]) for (const dx of [-0.5, 0.5]) m.box(dx, 0.1, dz, 0.07, 1.1, 0.07);
    for (const dx of [-0.5, 0.5]) m.box(dx, 1.15, 0, 0.06, 0.06, 3.4);
    for (const dz of [-1.65, 1.65]) m.box(0, 1.15, dz, 1.0, 0.06, 0.06);
    for (const dz of [-0.8, 0.8]) {
      m.set(M.PLAIN, 0x20242c);
      for (const s of [-0.1, 0.1]) m.box(0.05, 0.12, dz + s, 0.16, 0.78, 0.14);
      m.set(M.FABRIC, 0xff7a10);
      m.box(0.05, 0.9, dz, 0.26, 0.62, 0.42);
      m.set(M.PLAIN, 0xc89070);
      m.ellipsoid(0.05, 1.66, dz, 0.12, 0.14, 0.12, 8, 6);
      m.set(M.PAINT, 0xe8e020);
      m.dome(0.05, 1.72, dz, 0.14, 0.1, 8, 3);
      m.set(M.STEEL, 0xb0b8c0);
      m.beam([-0.1, 1.35, dz], [-0.7, 1.5, dz + 0.3], 0.03);
    }
    m.set(M.PLAIN, 0x15171a);
    for (const dz of [-1.5, 1.5]) m.box(0, 1.2, dz, 0.025, drop + 4, 0.025);
  }, (g, t) => {
    const u = 0.5 - 0.5 * Math.cos(t * 0.07 + seed);
    g.position.set(x + nx * 0.9, yTop - 5 - u * drop, z + nz * 0.9);
    g.rotation.y = yaw;
  }, { at: [x + nx, yTop - 5 - drop / 2, z + nz], radius: drop / 2 + drop + 8, far: 700 });
  return group;
}

// ── the towers ────────────────────────────────────────────────────────────
function supertall(S, C, x, z, base) {
  const mb = S.mb;
  const tiers = [[52, 62], [47, 122], [41, 182], [34, 244], [27, 304], [20, 360]];
  let y = 11.7;
  lobby(S, C, x, z, base, chamfer(52, 9), 11.7);
  revolver(S, x - 7, base + 0.2, z + 27.5, 1);
  revolver(S, x + 7, base + 0.2, z + 27.5, 2);
  tiers.forEach(([w, top], i) => {
    const pts = chamfer(w, w * 0.17);
    shaft(S, C, x, z, base, pts, y, top, { tint: 0x9cc8e8, style: 0, seed: 11 + i });
    mb.push(x, base, z);
    mb.detail(2);
    ledges(mb, pts, Math.ceil(y / 11.7) * 11.7, top - 1, 11.7, 0xc0ccd8);
    mb.detail(0);
    // corner piers run the whole tier
    mb.set(M.CHROME, 0xc8d4de);
    for (const [px, pz] of chamfer(w + 0.5, w * 0.17)) mb.box(px, y, pz, 0.5, top - y, 0.5);
    // sky terrace on each setback
    const next = tiers[i + 1]?.[0] ?? 14;
    mb.set(M.STEEL, 0x8a96a2);
    mb.poly(pts, top, true);
    mb.set(M.EMIT, 0xbfe8ff, 0, 0, 0.8);
    mb.walls(grow(pts, 0.3), top - 0.5, top - 0.1);
    mb.detail(2);
    mb.set(M.DARKGLASS, 0x9ad0e8, 0, 0, 0.12);
    mb.walls(grow(pts, -0.2), top + 0.05, top + 1.15);
    mb.detail(0);
    mb.pop();
    const ring = (w + next) / 4;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      S.flora.add('column', x + Math.cos(a) * ring, z + Math.sin(a) * ring, 0.34, 0, base + top);
    }
    for (let k = 0; k < 6; k++) { const a = S.rand() * TAU; C.P.stand.place(x + Math.cos(a) * ring, z + Math.sin(a) * ring, S.rand() * TAU, 1, base + top + 0.1); }
    y = top;
  });
  // lantern crown and spire
  mb.push(x, base, z);
  mb.set(M.CURTAIN, 0xc8e8f8, 1, 99);
  mb.walls(rect(14, 14, PI / 4), 360, 392, false, rect(4, 4, PI / 4));
  mb.set(M.CHROME, 0xd8e0e8);
  for (let k = 0; k < 4; k++) {
    const a = rect(14.6, 14.6, PI / 4)[k], b = rect(4.4, 4.4, PI / 4)[k];
    mb.beam([a[0], 360, a[1]], [b[0], 394, b[1]], 0.8, 0.45);
  }
  mb.set(M.EMIT, 0xd8f0ff, 3, 0, 1.0);
  mb.walls(rect(4.6, 4.6, PI / 4), 392, 394);
  mb.set(M.CHROME, 0xe0e8f0);
  mb.cyl(0, 394, 0, 1.5, 0.12, 56, 14, true, true);
  for (const yy of [408, 424, 440]) mb.cyl(0, yy, 0, 1.6 - (yy - 394) * 0.022, 1.6 - (yy - 394) * 0.022, 0.5, 14, true, true);
  mb.pop();
  warning(S, x, base + 450.2, z, 0);
  warning(S, x, base + 424.6, z + 1.0, 128);
  gondola(S, x + 20.5, z, 1, 0, base + 183, 60, 0.4);
}

function twisting(S, C, x, z, base) {
  const mb = S.mb;
  const floors = 73;
  const fp = (f) => rounded(36 - f * 0.1, 36 - f * 0.1, 10, (f / floors) * 2.0 + 0.3, 4);
  lobby(S, C, x, z, base, fp(0), 11.7, { door: [-1, 0] });
  revolver(S, x - 20.5, base + 0.2, z, 3);
  const heroFrom = 25, heroTo = 29;
  for (let f = 3; f < floors; f++) {
    const a = fp(f), b = fp(f + 1);
    if (f >= heroFrom && f < heroTo) {
      shaft(S, C, x, z, base, a, f * FH, (f + 1) * FH, { tint: 0x8ac8c0, style: 1, seed: 21, hero: { from: f, to: f + 1, dir: [-0.92, 0.39], cos: 0.12, depth: 6.4, profile: true, lit: true } });
    } else {
      mb.push(x, base, z);
      mb.set(M.CURTAIN, 0x8ac8c0, 1, 21);
      wallsEx(mb, a, f * FH, (f + 1) * FH, null, b);
      mb.pop();
    }
    mb.push(x, base, z);
    mb.detail(1);
    mb.set(M.STEEL, 0xc8d8dc);
    mb.walls(grow(a, 0.28), f * FH - 0.09, f * FH + 0.09);
    mb.detail(0);
    // four spiralling fins
    mb.set(M.CHROME, 0xd8e4e8);
    for (let k = 0; k < 4; k++) {
      const i = k * 5 + 2;
      const p = grow(a, 0.55)[i], q = grow(b, 0.55)[i];
      mb.beam([p[0], f * FH, p[1]], [q[0], (f + 1) * FH, q[1]], 0.55);
    }
    mb.pop();
  }
  const H = floors * FH;
  mb.push(x, base, z);
  mb.set(M.STEEL, 0x8a96a2);
  mb.poly(fp(floors), H, true);
  mb.pop();
  roofKit(S, C, x, z, base + H + 0.1, 20, 20, { mast: 22 });
  gondola(S, x + 15.6, z + 4, 0.97, 0.25, base + 150, 26, 2.1);
}

function diagrid(S, C, x, z, base) {
  const mb = S.mb;
  const R = 20;
  const pts = ngon(R, 24);
  const H = 260;
  lobby(S, C, x, z, base, ngon(R, 12), 11.7);
  shaft(S, C, x, z, base, pts, 11.7, H, { tint: 0xa8b8d8, style: 2, seed: 33 });
  mb.push(x, base, z);
  const step = FH * 4;
  const n = 12;
  mb.set(M.PAINT, 0xe8ecf0);
  for (let lv = 0; lv * step < H - 11.7; lv++) {
    const y0 = 11.7 + lv * step, y1 = Math.min(H, y0 + step);
    const k = (y1 - y0) / step;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (lv % 2 ? PI / n : 0);
      for (const s of [-1, 1]) {
        const b = a + (s * PI * k) / n;
        mb.beam([Math.cos(a) * (R + 0.6), y0, Math.sin(a) * (R + 0.6)], [Math.cos(b) * (R + 0.6), y1, Math.sin(b) * (R + 0.6)], 0.85);
      }
      mb.detail(2);
      mb.box(Math.cos(a) * (R + 0.7), y0 - 0.5, Math.sin(a) * (R + 0.7), 1.3, 1.0, 1.3);
      mb.detail(0);
    }
    mb.walls(ngon(R + 0.7, 24), y0 - 0.2, y0 + 0.2);
  }
  mb.set(M.CHROME, 0xd8dce4);
  mb.lathe(0, 0, [[R + 0.7, H], [R * 0.86, H + 8], [R * 0.55, H + 15], [R * 0.15, H + 19], [0.4, H + 20]], 24);
  mb.set(M.EMIT, 0xa0d8ff, 3, 0, 0.8);
  mb.walls(ngon(R + 0.9, 24), H - 1.4, H - 0.6);
  mb.cyl(0, H + 19.5, 0, 0.3, 0.06, 14, 8, true, true);
  mb.pop();
  warning(S, x, base + H + 33.6, z, 40);
}

function gardens(S, C, x, z, base) {
  const mb = S.mb;
  const r = S.rand;
  const tiers = [[38, 34, 0, 0, 66], [33, 29, -2, 1.5, 117], [28, 25, 1, -1.5, 160], [22, 20, -1.5, 0.5, 199], [16, 15, 0, 0, 230]];
  lobby(S, C, x, z, base, rect(38, 34), 11.7);
  revolver(S, x, base + 0.2, z + 21, 4);
  let y = 11.7;
  tiers.forEach(([w, d, dx, dz, top], i) => {
    const pts = turn(rect(w, d), 0, dx, dz);
    shaft(S, C, x, z, base, pts, y, top, { tint: 0xb0c8b8, style: 3, seed: 41 + i });
    mb.push(x, base, z);
    mb.detail(2);
    ledges(mb, rect(w, d).map(([a, b]) => [a + dx, b + dz]), Math.ceil(y / FH) * FH, top - 1, FH * 2, 0xd8ccb0, 0.35);
    mb.detail(0);
    // the garden on this roof
    mb.set(M.CONCRETE, 0xb8b0a0);
    mb.box(dx, top - 0.4, dz, w + 0.8, 0.5, d + 0.8);
    mb.set(M.LEAFY, 0x4a7a2c);
    mb.detail(1);
    for (const s of [-1, 1]) {
      mb.box(dx, top + 0.1, dz + s * (d / 2 - 0.7), w - 1, 0.7, 1.3);
      mb.box(dx + s * (w / 2 - 0.7), top + 0.1, dz, 1.3, 0.7, d - 2);
      // trailing greenery over the edge
      for (let k = 0; k < 12; k++) mb.ellipsoid(dx - w / 2 + 1 + k * ((w - 2) / 11), top - 0.5 - (k % 3) * 0.5, dz + s * (d / 2 + 0.5), 0.7, 1.1 + (k % 3) * 0.5, 0.45, 6, 5);
    }
    mb.set(M.DARKGLASS, 0x9ad0e8, 0, 0, 0.1);
    mb.walls(turn(rect(w + 0.6, d + 0.6), 0, dx, dz), top + 0.8, top + 1.4);
    mb.detail(0);
    mb.pop();
    const nw = tiers[i + 1]?.[0] ?? 8, nd = tiers[i + 1]?.[1] ?? 8;
    for (let k = 0; k < 16; k++) {
      const side = k % 4;
      const u = r.range(-0.42, 0.42);
      const px = side < 2 ? x + dx + u * w : x + dx + (side === 2 ? -1 : 1) * (w / 2 - (w - nw) / 4);
      const pz = side >= 2 ? z + dz + u * d : z + dz + (side === 0 ? -1 : 1) * (d / 2 - Math.max(1.4, (d - nd) / 4));
      if (k % 2) S.flora.add(k % 3 ? 'lime' : 'column', px, pz, r.range(0.35, 0.55), r() * TAU, base + top + 0.1);
      else C.P[k % 4 ? 'talk' : 'stand'].place(px, pz, r() * TAU, 1, base + top + 0.1);
    }
    y = top;
  });
  roofKit(S, C, x, z, base + 230.2, 15, 14, { mast: 12, cooling: false });
}

function pencil(S, C, x, z, base) {
  const mb = S.mb;
  const r = S.rand;
  const W = 22, floorH = 3.25, H = 320;
  const pts = rect(W, W);
  lobby(S, C, x, z, base, pts, 9.75);
  revolver(S, x - 13.5, base + 0.2, z, 5);
  shaft(S, C, x, z, base, pts, 9.75, H, { tint: 0xd8d0c4, style: 5, seed: 55, floorH, hero: { from: 31, to: 36, dir: [-1, 0], homes: true, depth: 7 } });
  mb.push(x, base, z);
  for (let f = 3; f * floorH < H - 3; f++) {
    const y = f * floorH;
    // balconies stagger around two faces
    for (const [side, u] of [['w', (f % 2 ? -5 : 5)], ['s', (f % 3) * 6 - 6], ['e', (f % 2 ? 4 : -4)]]) {
      const yaw = side === 'w' ? -PI / 2 : side === 's' ? 0 : PI / 2;
      mb.push(0, y, 0, yaw);
      mb.detail(1);
      mb.set(M.CONCRETE, 0xe8e4dc);
      mb.box(u, -0.14, W / 2 + 0.8, 7, 0.16, 1.7);
      mb.detail(2);
      mb.set(M.DARKGLASS, 0xa8d8e8, 0, 0, 0.08);
      mb.box(u, 0.02, W / 2 + 1.62, 7, 0.05, 0.04);
      mb.set(M.STEEL, 0xc8ccd0);
      mb.box(u, 1.05, W / 2 + 1.62, 7.05, 0.05, 0.06);
      for (let k = -3.5; k <= 3.5; k += 0.7) mb.box(u + k, 0.02, W / 2 + 1.62, 0.03, 1.04, 0.03);
      for (const s of [-3.5, 3.5]) mb.box(u + s, 0.02, W / 2 + 0.8, 0.04, 1.08, 1.66);
      if (r() < 0.35) { mb.set(M.LEAFY, 0x3c6a28); mb.ellipsoid(u + r.range(-2.5, 2.5), 0.5, W / 2 + 1.1, 0.34, 0.5, 0.34, 6, 5); mb.set(M.TIMBER, 0x8a6440); mb.box(u + r.range(-2, 2), 0.02, W / 2 + 0.8, 0.7, 0.42, 0.7); }
      mb.detail(0);
      mb.pop();
      if (y > 90 && y < 130 && r() < 0.22) {
        const c = Math.cos(yaw), sn = Math.sin(yaw);
        const lx = u + r.range(-2.5, 2.5), lz = W / 2 + 0.95;
        C.P.stand.place(x + c * lx + sn * lz, z - sn * lx + c * lz, Math.atan2(-c, sn), 1, base + y + 0.02);
      }
    }
  }
  mb.set(M.CONCRETE, 0xd8d4cc);
  for (const [px, pz] of rect(W + 0.4, W + 0.4)) mb.box(px, 9.7, pz, 0.8, H - 9.7 + 6, 0.8);
  mb.set(M.CHROME, 0xd0d8e0);
  mb.walls(rect(W - 2, W - 2), H, H + 8);
  mb.pop();
  roofKit(S, C, x, z, base + H + 8, W - 2, W - 2, { mast: 16, cooling: false });
}

function helipadTower(S, C, x, z, base) {
  const mb = S.mb;
  const R = 17, H = 232;
  const pts = ngon(R, 28);
  lobby(S, C, x, z, base, ngon(R, 14), 11.7, { door: [1, 0] });
  revolver(S, x + 19.5, base + 0.2, z, 6);
  shaft(S, C, x, z, base, ngon(R, 18), 11.7, H, { tint: 0x7ab0d8, style: 1, seed: 66, hero: { from: 24, to: 29, dir: [0.9, -0.15], cos: 0.72, depth: 7 } });
  mb.push(x, base, z);
  mb.detail(1);
  ledges(mb, ngon(R, 18), FH * 4, H - 2, FH, 0xb8c4d0, 0.4, 0.14);
  mb.detail(0);
  mb.set(M.CHROME, 0xd8e0e8);
  for (let y = FH * 9; y < H - 10; y += FH * 9) mb.walls(pts, y - 0.9, y + 0.9);
  mb.set(M.EMIT, 0x80d8ff, 3, 0, 0.7);
  mb.walls(ngon(R + 0.55, 28), H - 1.0, H - 0.4);
  mb.set(M.CONCRETE, 0x9a9690);
  mb.cyl(0, H, 0, R + 0.4, R + 0.4, 0.8, 28, true, true);
  mb.pop();
  helipadOn(S, x, base + H + 4.4, z, 15);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; warning(S, x + Math.cos(a) * 16.4, base + H + 1, z + Math.sin(a) * 16.4, k * 64); }
  // helicopter: lifts, circles a little, settles again
  const heli = new THREE.Group();
  S.group.add(heli);
  const rotor = new THREE.Group(), tail = new THREE.Group();
  heli.add(rotor);
  heli.add(tail);
  const add = (parent, m, radius) => { for (const mesh of m.build(S.mats, parent)) S.add(mesh, { box: new THREE.Box3(new THREE.Vector3(x - 60, base + H - 5, z - 60), new THREE.Vector3(x + 60, base + H + 80, z + 60)), cast: false, refl: false, bake: false, max: 1800 }); };
  const body = new MB(1000);
  body.set(M.PAINT, 0xc81c18);
  body.ellipsoid(0.3, 1.9, 0, 2.5, 1.25, 1.15, 18, 10);
  body.set(M.DARKGLASS, 0x203850, 0, 0, 0.12);
  body.ellipsoid(1.55, 2.05, 0, 1.5, 0.95, 1.05, 16, 9);
  body.set(M.PAINT, 0xe8e8ec);
  body.tube([[-1.7, 2.1, 0], [-6.4, 2.4, 0]], (u) => 0.52 - u * 0.36, 10, true);
  body.box(-6.4, 2.2, 0, 0.7, 1.5, 0.1);
  body.cyl(0.2, 2.9, 0, 0.3, 0.22, 0.8, 10, true, true);
  body.set(M.STEEL, 0x30343a);
  for (const s of [-1.15, 1.15]) { body.tube([[-1.7, 0.12, s], [2.2, 0.12, s], [2.6, 0.35, s]], 0.08, 7, true); for (const u of [-0.8, 1.2]) body.beam([u, 0.12, s], [u, 1.2, s * 0.55], 0.1); }
  body.set(M.EMIT, 0xff2010, 2, 0, 3);
  body.box(-6.6, 3.7, 0, 0.18, 0.18, 0.18);
  add(heli, body);
  const blades = new MB(300);
  blades.set(M.PLAIN, 0x24282c);
  for (let k = 0; k < 4; k++) { blades.push(0, 0, 0, (k / 4) * TAU); blades.box(3.0, 0, 0, 5.8, 0.05, 0.32); blades.pop(); }
  add(rotor, blades);
  rotor.position.set(0.2, 3.7, 0);
  const tr = new MB(100);
  tr.set(M.PLAIN, 0x24282c);
  for (let k = 0; k < 2; k++) { tr.push(0, 0, 0, 0, 0, (k / 2) * PI); tr.box(0, -0.9, 0, 0.14, 1.8, 0.04); tr.pop(); }
  add(tail, tr);
  tail.position.set(-6.4, 2.5, 0.18);
  S.animate((t) => {
    const cyc = (t % 44) / 44;
    const up = smoothstep(0.12, 0.34, cyc) * (1 - smoothstep(0.7, 0.95, cyc));
    const a = smoothstep(0.2, 0.9, cyc) * TAU;
    heli.position.set(x + Math.sin(a) * 26 * up, base + H + 4.9 + up * 28 + Math.sin(t * 1.7) * 0.15 * up, z + (1 - Math.cos(a)) * 20 * up);
    heli.rotation.set(0, a + 0.6, -0.08 * up);
    rotor.rotation.y = t * 23;
    tail.rotation.z = t * 31;
  });
  S.particles.emit({ pos: [x, base + H + 4.6, z], vel: [0, 0.2, 0], count: 4, life: 1, size: [0.2, 0.2], type: P.DUST, spread: 8, alpha: 0.1 });
}

function twins(S, C, x, z, base) {
  const mb = S.mb;
  const H = 210;
  const half = 25;
  for (const [i, s] of [[0, -1], [1, 1]]) {
    const pts = chamfer(24, 4);
    lobby(S, C, x + s * half, z, base, pts, 11.7);
    shaft(S, C, x + s * half, z, base, pts, 11.7, H - i * 14, { tint: 0xc8a878, style: 3, seed: 71 + i });
    mb.push(x + s * half, base, z);
    mb.detail(2);
    ledges(mb, pts, FH * 4, H - i * 14 - 2, FH * 3, 0xe0c890, 0.3);
    mb.detail(0);
    mb.set(M.GOLD, 0xc8a050);
    for (const [px, pz] of chamfer(24.5, 4)) mb.box(px, 11.7, pz, 0.42, H - i * 14 - 11.7 + 3, 0.42);
    mb.walls(chamfer(18, 3), H - i * 14, H - i * 14 + 9);
    mb.poly(chamfer(18, 3), H - i * 14 + 9, true);
    mb.pop();
    roofKit(S, C, x + s * half, z, base + H - i * 14 + 9.1, 13, 13, { mast: 20, cooling: false });
  }
  // glazed skybridge with people crossing it
  const y = base + 30 * FH;
  const len = 2 * half - 24 + 0.6;
  mb.set(M.STEEL, 0x8a9098);
  mb.box(x, y - 0.7, z, len, 0.75, 5.4);
  mb.box(x, y + 3.5, z, len, 0.5, 5.4);
  for (let u = -len / 2; u <= len / 2; u += 3.25) for (const s of [-2.6, 2.6]) mb.box(x + u, y, z + s, 0.16, 3.5, 0.16);
  for (const s of [-1, 1]) mb.beam([x - len / 2, y - 6, z + s * 2.2], [x, y - 0.7, z + s * 2.2], 0.45);
  for (const s of [-1, 1]) mb.beam([x + len / 2, y - 6, z + s * 2.2], [x, y - 0.7, z + s * 2.2], 0.45);
  mb.set(M.EMIT, 0xe8f4ff, 0, 0, 0.8);
  for (const s of [-1.2, 1.2]) mb.box(x, y + 3.45, z + s, len - 1, 0.05, 0.25);
  C.glass.set(M.DARKGLASS, 0x203040, 0, 0, 0.0);
  C.glass.set(M.CURTAIN, 0xd8ecf8, 4, 3);
  for (const s of [-2.7, 2.7]) {
    const q = s > 0 ? [[x - len / 2, y, z + s], [x + len / 2, y, z + s]] : [[x + len / 2, y, z + s], [x - len / 2, y, z + s]];
    C.glass.quad(q[0], q[1], [q[1][0], y + 3.5, q[1][2]], [q[0][0], y + 3.5, q[0][2]], [[0, 1.2], [len, 1.2], [len, 3.6], [0, 3.6]]);
  }
  const path = S.paths.add([[x - len / 2 + 0.5, y + 0.06, z - 1.1], [x + len / 2 - 0.5, y + 0.06, z - 1.1], [x + len / 2 - 0.5, y + 0.06, z + 1.1], [x - len / 2 + 0.5, y + 0.06, z + 1.1]]);
  C.P.walkD.walk(path, 7, { speed: 1.1, spread: 0.4 });
  C.P.walkB.walk(path, 5, { speed: 0.9, spread: 0.4 });
}

function sail(S, C, x, z, base) {
  const mb = S.mb;
  const H = 264;
  const plan = (u) => {
    const w = 38 * (1 - 0.28 * u * u * u), bulge = 22 * (1 - u * u * 0.82) + 2;
    const pts = [[-w / 2, -8], [w / 2, -8]];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * PI;
      pts.push([(Math.cos(a) * w) / 2, -6 + Math.sin(a) * bulge]);
    }
    return pts;
  };
  lobby(S, C, x, z, base, plan(0), 11.7);
  const floors = Math.round(H / FH);
  for (let f = 3; f < floors; f += 2) {
    const a = plan(f / floors), b = plan(Math.min(floors, f + 2) / floors);
    mb.push(x, base, z);
    mb.set(M.CURTAIN, 0x8ab8e0, 0, 81);
    wallsEx(mb, a, f * FH, Math.min(floors, f + 2) * FH, null, b);
    mb.detail(1);
    mb.set(M.CHROME, 0xd8e4ee);
    mb.walls(grow(a, 0.35), f * FH - 0.1, f * FH + 0.1);
    mb.detail(0);
    // the two white masts of the sail
    mb.set(M.PAINT, 0xf0f2f4);
    for (const s of [0, 1]) mb.beam([a[s][0], f * FH, a[s][1] - 0.4], [b[s][0], (f + 2) * FH, b[s][1] - 0.4], 1.1);
    mb.pop();
  }
  const top = plan(1);
  mb.push(x, base, z);
  mb.set(M.PAINT, 0xf0f2f4);
  mb.poly(top, floors * FH, true);
  for (const s of [0, 1]) mb.beam([top[s][0], floors * FH, top[s][1] - 0.4], [0, floors * FH + 34, -8.4], 0.9, 0.4);
  mb.cyl(0, floors * FH, -8.4, 0.5, 0.12, 44, 10, true, true);
  mb.pop();
  warning(S, x, base + floors * FH + 44, z - 8.4, 90);
}

function fins(S, C, x, z, base) {
  const mb = S.mb;
  const w = 34, d = 26, H = 228;
  const pts = rect(w, d);
  lobby(S, C, x, z, base, pts, 11.7);
  shaft(S, C, x, z, base, pts, 11.7, H, { tint: 0x4a6878, style: 4, seed: 91 });
  mb.push(x, base, z);
  mb.set(M.STEEL, 0x1c2024);
  for (let u = -w / 2; u <= w / 2 + 0.01; u += 2.4 * 1.0) for (const s of [-1, 1]) mb.box(u, 11.7, s * (d / 2 + 0.45), 0.2, H - 11.7 + 7 - Math.abs(u) * 0.35, 0.9);
  for (let u = -d / 2 + 2.4; u < d / 2 - 1; u += 2.4) for (const s of [-1, 1]) mb.box(s * (w / 2 + 0.45), 11.7, u, 0.9, H - 11.7 + 2, 0.2);
  mb.set(M.EMIT, 0xffb860, 3, 0, 0.9);
  mb.walls(rect(w + 0.4, d + 0.4), H - 0.7, H);
  for (let y = FH * 14; y < H - 20; y += FH * 14) mb.walls(rect(w + 0.3, d + 0.3), y - 0.15, y + 0.15);
  mb.pop();
  roofKit(S, C, x, z, base + H, w, d, { mast: 18 });
  gondola(S, x - w / 2 - 0.9, z + 5, -1, 0, base + H, 70, 4.0);
}

function crystal(S, C, x, z, base) {
  const mb = S.mb;
  const r = rng(909);
  const levels = [0, 62, 130, 196, 252, 292];
  const rings = levels.map((y, k) => {
    const R = 24 - k * 2.2;
    return Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU + k * 0.17 + r.range(-0.14, 0.14);
      const rr = R * (k ? r.range(0.8, 1.18) : 1);
      return [Math.cos(a) * rr, Math.sin(a) * rr];
    });
  });
  lobby(S, C, x, z, base, rings[0], 11.7);
  mb.push(x, base, z);
  for (let k = 0; k < levels.length - 1; k++) {
    const y0 = Math.max(11.7, levels[k]), y1 = levels[k + 1];
    mb.set(M.CURTAIN, [0xa8e0f0, 0x98d0e8][k % 2], 4, 95 + k);
    // facets: split every quad on the diagonal so each catches light on its own
    wallsEx(mb, rings[k], y0, y1, null, rings[k + 1]);
    mb.set(M.CHROME, 0xe0ecf4);
    for (let i = 0; i < 6; i++) {
      const a = rings[k][i], b = rings[k + 1][i], c = rings[k + 1][(i + 1) % 6];
      mb.beam([a[0], y0, a[1]], [b[0], y1, b[1]], 0.5);
      mb.beam([a[0], y0, a[1]], [c[0], y1, c[1]], 0.28);
      mb.detail(1);
      mb.beam([b[0], y1, b[1]], [c[0], y1, c[1]], 0.3);
      mb.detail(0);
    }
  }
  // sheared crown
  const top = rings[rings.length - 1];
  const apex = top.map(([a, b], i) => [a, 292 + 8 + ((i + 1) % 6) * 6, b]);
  mb.set(M.CURTAIN, 0xc0ecf8, 4, 99);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    mb.quad([top[j][0], 292, top[j][1]], [top[i][0], 292, top[i][1]], apex[i], apex[j], [[8, 292], [0, 292], [0, apex[i][1]], [8, apex[j][1]]]);
  }
  mb.set(M.EMIT, 0x80e8ff, 3, 0, 1.0);
  for (let i = 0; i < 6; i++) mb.beam(apex[i], apex[(i + 1) % 6], 0.4);
  mb.set(M.CHROME, 0xd8e4ec);
  mb.cyl(0, 292, 0, 0.7, 0.1, 54, 8, true, true);
  mb.pop();
  warning(S, x, base + 346, z, 20);
}

function stacked(S, C, x, z, base) {
  const mb = S.mb;
  const r = S.rand;
  const offs = [[0, 0], [5, -3], [-4, 2], [3, 5], [-5, -3], [2, 0]];
  lobby(S, C, x, z, base, rect(26, 26), 11.7);
  let y = 11.7;
  offs.forEach(([dx, dz], i) => {
    const top = 11.7 + (i + 1) * 31;
    const pts = turn(rect(28, 28), 0, dx, dz);
    shaft(S, C, x, z, base, pts, y + (i ? 2.6 : 0), top, { tint: i % 2 ? 0xd8dce0 : 0x98b8c8, style: i % 2 ? 2 : 0, seed: 101 + i });
    mb.push(x, base, z);
    mb.set(M.PAINT, 0xe8ecf0);
    mb.box(dx, top - 0.7, dz, 29.2, 0.9, 29.2);
    if (i) {
      mb.box(dx, y + 2.0, dz, 29.2, 0.7, 29.2);
      mb.set(M.CONCRETE, 0x5a5c62);
      mb.box(0, y, 0, 12, 2.2, 12);
      mb.set(M.EMIT, 0xffc880, 0, 0, 0.9);
      mb.box(0, y + 1.9, 0, 18, 0.1, 18);
      mb.set(M.PAINT, 0xe8ecf0);
      mb.beam([-9 + dx / 2, y - 0.6, 9 + dz / 2], [dx + 11, y + 2.2, dz + 11], 0.6);
      mb.beam([9 + dx / 2, y - 0.6, -9 + dz / 2], [dx - 11, y + 2.2, dz - 11], 0.6);
    }
    mb.pop();
    for (let k = 0; k < 6; k++) S.flora.add('column', x + dx + r.range(-12, 12), z + dz + (k % 2 ? 13 : -13), 0.28, 0, base + top + 0.2);
    y = top;
  });
  roofKit(S, C, x + 2, z, base + y + 0.2, 26, 26, { helipad: false });
}

// the one still being built
function construction(S, C, x, z, base) {
  const mb = S.mb;
  const r = S.rand;
  const P_ = C.P;
  const w = 32;
  const clad = 23; // floors already glazed
  const framed = 50; // floors of bare frame above the ground
  const CORE = 224;
  lobby(S, C, x, z, base, rect(w, w), 11.7);
  shaft(S, C, x, z, base, rect(w, w), 11.7, clad * FH, { tint: 0x98c0d8, style: 0, seed: 121 });
  // climbing core with its orange formwork on top
  mb.set(M.CONCRETE, 0xb8b4ac);
  mb.box(x, base + clad * FH, z, 11, CORE - clad * FH, 11);
  mb.set(M.PLAIN, 0x101012);
  mb.detail(1);
  for (let f = clad; f * FH < CORE - 6; f++) for (const s of [-1, 1]) { mb.box(x + s * 5.52, base + f * FH + 0.2, z + 2, 0.05, 2.4, 1.3); mb.box(x - 2, base + f * FH + 0.2, z + s * 5.52, 1.3, 2.4, 0.05); }
  mb.detail(0);
  mb.set(M.PAINT, 0xe06818);
  mb.box(x, base + CORE - 3.5, z, 13.4, 0.35, 13.4);
  mb.box(x, base + CORE + 0.4, z, 13.4, 0.35, 13.4);
  for (let u = -6.4; u <= 6.41; u += 1.6) for (const s of [-6.5, 6.5]) { mb.box(x + u, base + CORE - 3.5, z + s, 0.14, 5.4, 0.14); mb.box(x + s, base + CORE - 3.5, z + u, 0.14, 5.4, 0.14); }
  for (let i = 0; i < 9; i++) P_.worker.place(x + r.range(-6, 6), z + r.range(-6, 6), r() * TAU, 1, base + CORE + 0.75);
  const cols = [];
  for (let u = -w / 2 + 0.4; u <= w / 2; u += (w - 0.8) / 4) cols.push(u);
  // steel columns, deep red primer
  mb.set(M.IRON, 0xa83c24);
  for (const u of cols) for (const v of cols) {
    if (Math.abs(u) < 6 && Math.abs(v) < 6) continue;
    const topF = framed - (Math.abs(u) > 10 && v > 0 ? 3 : 0) - (u > 0 && Math.abs(v) > 10 ? 2 : 0);
    mb.box(x + u, base + clad * FH, z + v, 0.42, (topF - clad) * FH + 2.2, 0.42);
  }
  for (let f = clad; f <= framed; f++) {
    const y = base + f * FH;
    const partial = f > framed - 4;
    mb.set(M.IRON, 0xa83c24);
    mb.detail(1);
    for (const v of cols) {
      const x1 = partial && v > 0 ? 0 : w / 2;
      mb.box(x + (x1 - w / 2) / 2, y - 0.42, z + v, x1 + w / 2, 0.42, 0.24);
      mb.box(x + v, y - 0.42, z, 0.24, 0.42, w - 0.8);
    }
    mb.detail(0);
    if (!partial) {
      // poured slab with a hole at the core
      mb.set(M.CONCRETE, 0xa8a49c);
      for (const [dx, dz, bw, bd] of [[0, -(w / 4 + 2.75), w, w / 2 - 5.5], [0, w / 4 + 2.75, w, w / 2 - 5.5], [-(w / 4 + 2.75), 0, w / 2 - 5.5, 11], [w / 4 + 2.75, 0, w / 2 - 5.5, 11]]) mb.box(x + dx, y, z + dz, bw, 0.24, bd);
      // temporary guard rail
      mb.detail(2);
      mb.set(M.PAINT, 0xe8c818);
      for (const s of [-w / 2 + 0.15, w / 2 - 0.15]) {
        mb.box(x, y + 1.25, z + s, w - 0.3, 0.05, 0.05);
        mb.box(x + s, y + 1.25, z, 0.05, 0.05, w - 0.3);
        for (let u = -w / 2 + 0.2; u <= w / 2; u += 2.4) { mb.box(x + u, y + 0.24, z + s, 0.05, 1.05, 0.05); mb.box(x + s, y + 0.24, z + u, 0.05, 1.05, 0.05); }
      }
      // props, pallets, drums, work lights, people
      const busy = f > 24 && f < 34;
      for (let i = 0; i < (busy ? 9 : 4); i++) {
        const side = r.int(0, 3);
        const u = r.range(-w / 2 + 2, w / 2 - 2), v = r.range(w / 2 - 6, w / 2 - 1.4);
        const px = x + (side === 0 ? u : side === 1 ? u : side === 2 ? -v : v);
        const pz = z + (side === 0 ? -v : side === 1 ? v : u);
        const q = r.int(0, 5);
        if (q === 0) { mb.set(M.TIMBER, 0xb89058); for (let k = 0; k < 4; k++) mb.box(px, y + 0.24 + k * 0.17, pz, 2.2, 0.14, 1.1); }
        else if (q === 1) { mb.set(M.IRON, 0x6a4430); for (let k = 0; k < 8; k++) mb.tube([[px - 1.6, y + 0.34 + (k % 3) * 0.07, pz - 0.3 + k * 0.08], [px + 1.6, y + 0.34 + (k % 3) * 0.07, pz - 0.3 + k * 0.08]], 0.03, 4, false); }
        else if (q === 2) { mb.set(M.PAINT, 0x1c6ab0); mb.cyl(px, y + 0.24, pz, 0.34, 0.34, 0.92, 10, true, true); }
        else if (q === 3) { mb.set(M.CORRUGATED, 0x3a8a6a); mb.box(px, y + 0.24, pz, 1.2, 2.2, 1.2); }
        else if (q === 4) { mb.set(M.PAINT, 0xe8c818); mb.box(px, y + 0.24, pz, 0.08, 1.7, 0.08); mb.set(M.EMIT, 0xfff4d0, 0, 0, 2.5); mb.box(px, y + 1.9, pz, 0.5, 0.3, 0.14); }
        else { mb.set(M.IRON, 0x8a9096); for (let k = 0; k < 5; k++) mb.box(px + k * 0.3, y + 0.24, pz, 0.07, FH - 0.5, 0.07); }
        if (r() < (busy ? 0.85 : 0.4)) P_.worker.place(px + r.range(-1.4, 1.4), pz + r.range(-1.4, 1.4), r() * TAU, 1, y + 0.24);
      }
      if (busy && f % 2 === 0) {
        const e = w / 2 - 1.3;
        const path = S.paths.add([[x - e, y + 0.26, z - e], [x + e, y + 0.26, z - e], [x + e, y + 0.26, z + e], [x - e, y + 0.26, z + e]]);
        P_.foreman.walk(path, 4, { speed: 0.8, spread: 0.5 });
      }
      if (f % 3 === 0) {
        const sx = x + (r() < 0.5 ? -w / 2 + 0.6 : w / 2 - 0.6), sz = z + r.range(-w / 2 + 1, w / 2 - 1);
        S.particles.emit({ pos: [sx, y + 1.0, sz], vel: [0, 1.4, 0], count: 46, life: 1.1, size: [0.11, 0.04], type: P.SPARK, spread: 0.12, gravity: 7, alpha: 1 });
        S.particles.emit({ pos: [sx, y + 1.0, sz], vel: [0, 0.02, 0], count: 2, life: 0.12, size: [0.7, 0.9], type: P.GLINT, spread: 0.05, alpha: 0.9 });
      }
      mb.detail(0);
    }
  }
  // half-hung curtain panels and safety screens above the glazing
  mb.set(M.CURTAIN, 0x98c0d8, 0, 121);
  for (const [i, a, b] of rect(w, w).map((a, i, arr) => [i, a, arr[(i + 1) % 4]])) {
    for (let k = 0; k < 8; k++) {
      if ((k * 7 + i * 3) % 5 > 1) continue;
      const u0 = k / 8, u1 = (k + 1) / 8;
      const f = clad + ((k + i) % 3 === 0 ? 1 : 0);
      const p = (u) => [x + lerp(a[0], b[0], u), z + lerp(a[1], b[1], u)];
      const [p0, p1] = [p(u0), p(u1)];
      mb.quad([p1[0], base + clad * FH, p1[1]], [p0[0], base + clad * FH, p0[1]], [p0[0], base + (f + 1) * FH, p0[1]], [p1[0], base + (f + 1) * FH, p1[1]], [[4, clad * FH], [0, clad * FH], [0, (f + 1) * FH], [4, (f + 1) * FH]]);
    }
  }
  mb.set(M.NET, 0x2a8a5a);
  const net = rect(w + 1.6, w + 1.6).map(([a, b]) => [x + a, z + b]);
  mb.walls(net, base + (framed - 9) * FH, base + (framed - 5) * FH);
  mb.set(M.NET, 0xd86818);
  mb.walls(net, base + (framed - 5) * FH, base + (framed - 4.6) * FH);
  // hoist on the outside face
  mb.set(M.IRON, 0xe0a010);
  for (const u of [-1, 1]) mb.box(x - w / 2 - 1.6, base, z + u, 0.18, framed * FH, 0.18);
  mb.detail(1);
  for (let y = 0; y < framed * FH - 3; y += 3) { mb.beam([x - w / 2 - 1.6, base + y, z - 1], [x - w / 2 - 1.6, base + y + 3, z + 1], 0.08); mb.box(x - w / 2 - 0.8, base + y, z, 1.6, 0.08, 0.08); }
  mb.detail(0);
  mover(S, (m) => {
    m.set(M.PAINT, 0xe0a010);
    m.box(0, 0, 0, 1.6, 2.4, 2.0);
    m.set(M.PLAIN, 0x15181c);
    m.box(-0.82, 0.7, 0, 0.03, 1.2, 1.5);
  }, (g, t) => { g.position.set(x - w / 2 - 2.6, base + (0.5 - 0.5 * Math.cos(t * 0.09)) * (framed - 3) * FH, z); }, { at: [x - w / 2 - 2.6, base + framed * 2, z], radius: framed * 2.5, far: 900 });
  towerCrane(S, x + w / 2 + 4.5, z + 9, base, 242, 44, 0.0);
  towerCrane(S, x - w / 2 - 6, z - 12, base, 258, 38, 2.4);
}

// lattice tower crane: static mast, slewing top, travelling trolley, rising load
function towerCrane(S, x, z, base, H, reach, seed) {
  const mb = S.mb;
  const s = 1.15;
  const yellow = 0xe8a810;
  mb.set(M.PAINT, yellow);
  for (const [dx, dz] of [[-s, -s], [s, -s], [s, s], [-s, s]]) mb.box(x + dx, base, z + dz, 0.24, H, 0.24);
  mb.detail(1);
  for (let y = 0; y < H - 2.6; y += 2.6) {
    const flip = Math.round(y / 2.6) % 2 ? 1 : -1;
    for (const q of [-s, s]) {
      mb.beam([x - s * flip, base + y, z + q], [x + s * flip, base + y + 2.6, z + q], 0.1);
      mb.beam([x + q, base + y, z - s * flip], [x + q, base + y + 2.6, z + s * flip], 0.1);
      mb.box(x, base + y, z + q, s * 2, 0.1, 0.1);
      mb.box(x + q, base + y, z, 0.1, 0.1, s * 2);
    }
  }
  mb.set(M.IRON, 0x8a9096);
  for (let y = 40; y < H - 20; y += 40) mb.beam([x, base + y, z], [x + (x > -55 ? -4.5 : 6), base + y, z + (x > -55 ? -3 : 4)], 0.25);
  mb.detail(0);
  mb.set(M.CONCRETE, 0x8a8680);
  mb.box(x, base - 0.3, z, 7, 1.2, 7);
  const top = new THREE.Group(), trolley = new THREE.Group(), cable = new THREE.Group(), load = new THREE.Group();
  S.group.add(top);
  top.add(trolley);
  trolley.add(cable);
  trolley.add(load);
  const box = new THREE.Box3(new THREE.Vector3(x - reach - 8, base + H - 90, z - reach - 8), new THREE.Vector3(x + reach + 8, base + H + 14, z + reach + 8));
  const add = (parent, m) => { for (const mesh of m.build(S.mats, parent)) S.add(mesh, { box, cast: true, refl: false, bake: false, max: 2600 }); };
  const j = new MB(6000);
  j.set(M.PAINT, yellow);
  j.cyl(0, -0.8, 0, 1.9, 1.9, 0.8, 18, true, true);
  // jib: two lower chords and one upper, zig-zag webbed
  const chord = (x0, x1) => {
    for (const q of [-0.8, 0.8]) j.box((x0 + x1) / 2, 0.4, q, Math.abs(x1 - x0), 0.18, 0.18);
    j.box((x0 + x1) / 2, 2.1, 0, Math.abs(x1 - x0), 0.2, 0.2);
    for (let u = Math.min(x0, x1); u < Math.max(x0, x1) - 1.9; u += 2) {
      for (const q of [-0.8, 0.8]) { j.beam([u, 0.45, q], [u + 1, 2.1, 0], 0.09); j.beam([u + 1, 2.1, 0], [u + 2, 0.45, q], 0.09); }
      j.beam([u, 0.4, -0.8], [u, 0.4, 0.8], 0.09);
    }
  };
  chord(1.5, reach);
  chord(-14, -1.5);
  j.beam([0, 0, 0], [0, 7.5, 0], 0.7, 0.35);
  j.set(M.IRON, 0x30343a);
  j.beam([0, 7.5, 0], [reach * 0.72, 2.2, 0], 0.09);
  j.beam([0, 7.5, 0], [-13, 2.2, 0], 0.09);
  j.set(M.CONCRETE, 0x9a968e);
  for (let k = 0; k < 4; k++) j.box(-13.2 + k * 1.05, -1.1, 0, 0.95, 1.7, 2.2);
  j.set(M.PAINT, 0xe8e8ec);
  j.box(2.0, -1.9, 1.6, 2.2, 2.0, 1.5);
  j.set(M.DARKGLASS, 0x203848, 0, 0, 0.15);
  j.box(3.12, -1.7, 1.6, 0.05, 1.5, 1.35);
  j.box(2.0, -1.6, 2.37, 2.0, 1.2, 0.04);
  j.set(M.PLAIN, 0x6a4430);
  j.ellipsoid(2.4, -0.7, 1.6, 0.16, 0.18, 0.16, 8, 5);
  j.set(M.FABRIC, 0xff7a10);
  j.box(2.35, -1.4, 1.6, 0.35, 0.55, 0.45);
  j.set(M.EMIT, 0xff2010, 2, 0, 3.5);
  j.box(reach - 0.3, 2.3, 0, 0.4, 0.4, 0.4);
  j.box(0, 7.6, 0, 0.4, 0.4, 0.4);
  add(top, j);
  const tr = new MB(200);
  tr.set(M.IRON, 0x30343a);
  tr.box(0, -0.15, 0, 1.4, 0.45, 2.0);
  add(trolley, tr);
  const cb = new MB(100);
  cb.set(M.PLAIN, 0x15171a);
  for (const q of [-0.2, 0.2]) cb.box(q, -1, 0, 0.05, 1, 0.05);
  add(cable, cb);
  const ld = new MB(500);
  ld.set(M.PAINT, yellow);
  ld.box(0, -0.6, 0, 0.6, 0.6, 0.5);
  ld.set(M.PLAIN, 0x15171a);
  for (const dx of [-2.6, 2.6]) ld.beam([0, -0.6, 0], [dx, -3.2, 0], 0.045);
  ld.set(M.IRON, 0xa83c24);
  for (const [dy, dz] of [[-3.3, -0.35], [-3.3, 0.35], [-3.75, 0]]) { ld.box(0, dy, dz, 7.2, 0.1, 0.34); ld.box(0, dy - 0.3, dz, 7.2, 0.3, 0.1); ld.box(0, dy - 0.4, dz, 7.2, 0.1, 0.34); }
  add(load, ld);
  S.animate((t) => {
    top.position.set(x, base + H + 0.8, z);
    top.rotation.y = seed + Math.sin(t * 0.055 + seed) * 1.5;
    const u = 0.5 + 0.5 * Math.sin(t * 0.11 + seed * 2);
    trolley.position.set(lerp(8, reach - 3, u), 0, 0);
    const drop = 18 + 50 * (0.5 + 0.5 * Math.sin(t * 0.083 + seed * 3));
    cable.scale.y = drop;
    load.position.set(0, -drop, 0);
    load.rotation.y = Math.sin(t * 0.21 + seed) * 0.5 + 0.4;
  });
}

// ── plaza between the towers ──────────────────────────────────────────────
function plaza(S, C) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const y = S.HP + 0.02;
  const P_ = C.P;
  const TOWERS = S.towerSpots;
  const clear = (x, z, m) => TOWERS.every(([tx, tz, rad]) => Math.hypot(x - tx, z - tz) > rad + m);
  for (let i = 0; i < 900; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 168;
    const x = Math.cos(a) * d, z = -420 + Math.sin(a) * d;
    if (!clear(x, z, 4)) continue;
    const q = i % 10;
    if (q < 2) S.flora.add('lime', x, z, r.range(0.6, 0.9), r() * TAU);
    else if (q === 2) C.K.bench.add(x, z, 1, r() * TAU);
    else if (q === 3) C.K.planter.add(x, z, r.range(0.9, 1.4), r() * PI);
    else if (q === 4 && i % 20 === 4) { C.K.cafe.add(x, z, 1, 0); P_.sit.place(x - 0.72, z, 0, 1); P_.sitB.place(x + 0.72, z, PI, 1); r.pick(C.K.umbrellas).add(x, z, 1, r() * TAU); }
    else if (q === 5 && i % 3 === 0) subLamp(S, x, z);
    else [P_.talk, P_.phone, P_.stand, P_.walkD][i % 4].place(x, z, r() * TAU, 1);
  }
  for (const [rad, n] of [[60, 60], [118, 90], [150, 80]]) {
    const pts = Array.from({ length: 36 }, (_, i) => [Math.cos((i / 36) * TAU) * rad, y + 0.05, -420 + Math.sin((i / 36) * TAU) * rad]);
    const path = S.paths.add(pts.map(([x, yy, z]) => {
      // slide round the tower feet
      let px = x, pz = z;
      for (const [tx, tz, tr] of TOWERS) {
        const dx = px - tx, dz = pz - tz, d = Math.hypot(dx, dz);
        if (d < tr + 3 && d > 0.1) { px = tx + (dx / d) * (tr + 3); pz = tz + (dz / d) * (tr + 3); }
      }
      return [px, yy, pz];
    }));
    for (let i = 0; i < n; i++) [P_.walkA, P_.walkB, P_.walkC, P_.walkD, P_.walkE][i % 5].walk(path, 1, { speed: r.range(0.9, 1.4), spread: 1.2 });
    if (rad === 150) P_.scoot.walk(path, 8, { speed: 3.4, spread: 0.6 });
  }
}
function subLamp(S, x, z) {
  const mb = S.mb;
  const y = S.ground.height(x, z);
  mb.detail(1);
  mb.set(M.STEEL, 0x3a4048);
  mb.cyl(x, y, z, 0.08, 0.06, 4.2, 8, true, true);
  mb.set(M.EMIT, 0xffe8c0, 0, 0, 2.2);
  mb.cyl(x, y + 4.2, z, 0.26, 0.18, 0.3, 10, true, false);
  mb.detail(0);
  S.light(x, z, 8, 0xffd090, 0.2, 0);
}

// mid-rise blocks terraced on the hill flanks
export function hillTowers(S, C) {
  const base = S.HP + 0.02;
  const list = [
    [supertall, 0, -420, 30],
    [twisting, -85, -385, 22],
    [diagrid, 80, -395, 23],
    [pencil, 35, -335, 15],
    [construction, -55, -300, 24],
    [gardens, 150, -330, 24],
    [helipadTower, -160, -350, 20],
    [sail, 95, -490, 23],
    [fins, -110, -480, 23],
    [crystal, -180, -452, 25],
    [stacked, 178, -444, 20],
  ];
  S.towerSpots = list.map(([, x, z, r]) => [x, z, r]).concat([[-30, -515, 15], [20, -515, 15]]);
  for (const [fn, x, z, r] of list) {
    fn(S, C, x, z, base);
    S.ground.markCircle(x, z, r, OCC.BUILD);
  }
  twins(S, C, -5, -515, base);
  plaza(S, C);
  hillCity(S, C);
}
