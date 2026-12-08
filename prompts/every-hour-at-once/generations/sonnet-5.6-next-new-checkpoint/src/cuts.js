// Everything the knife reveals: the two radial faces of every slice (aquarium, metro, road tunnel,
// buried secrets), the outer cliff and the broken granite underside with its roots and drips.
import * as THREE from 'three';
import { M, LG } from './matids.js';
import { D2R, clamp, lerp, rng, TAU, fbm2, zipRows } from './math.js';
import { X, Z, phiMax, groundHeight, bottomY, ABERDEEN, R_IN, R_OUT, SEA_FLOOR, polar } from './layout.js';
import { GAP_HALF } from './hours.js';
import { POSE, outfit, ACC } from './people.js';

const SH = Math.sin(7.5 * D2R), CH = Math.cos(7.5 * D2R);

// face frame for side s (+1 clockwise face, -1 counter-clockwise face):
// u = distance along the face from the hub, y = height, d = depth into the slice
export function faceFrame(s) {
  const a = [s * SH, 0, -CH];                 // along the face, outward
  const n = [s * CH, 0, SH];                  // out of the slice
  const o = [-GAP_HALF * n[0], 0, -GAP_HALF * n[2]];
  const P = (u, y, d = 0) => [o[0] + a[0] * u - n[0] * d, y, o[2] + a[2] * u - n[2] * d];
  // right-handed frame for builder primitives: local x = -s*u, z = d
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-s * a[0], 0, -s * a[2]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-n[0], 0, -n[2])).setPosition(o[0], 0, o[2]);
  return { s, a, n, P, m, lx: (u) => -s * u, heading: Math.atan2(a[0], a[2]) };
}

export const MTR_Y = -62, ROAD_Y = -50;

// buried secrets: wedge -> { side, u0, u1, y0, y1, depth }
export const SECRETS = {
  3: { side: -1, u0: 690, u1: 712, y0: -8.5, y1: -0.5, d: 9, kind: 'tomb' },
  6: { side: -1, u0: 628, u1: 668, y0: 2.4, y1: 8.6, d: 6, kind: 'airraid' },
  12: { side: 1, u0: 408, u1: 432, y0: 86, y1: 100, d: 9, kind: 'bell' },
  15: { side: -1, u0: 972, u1: 1006, y0: -13, y1: -1.2, d: 7, kind: 'seawall' },
  18: { side: 1, u0: 1500, u1: 1522, y0: -10.5, y1: -3, d: 8, kind: 'cannon' },
  21: { side: 1, u0: 636, u1: 660, y0: 6, y1: 17, d: 7, kind: 'carving' },
};

// a faceted boulder
function crag(g, r, x, y, z, rx, ry, rz, col) {
  const NU = 9, NV = 6, pts = [];
  for (let j = 0; j <= NV; j++) {
    const th = (j / NV) * Math.PI, row = [];
    for (let i = 0; i < NU; i++) {
      const ph = ((i + (j % 2) * 0.5) / NU) * TAU, k = j === 0 || j === NV ? 0.85 : r.range(0.68, 1.22);
      row.push([x + Math.cos(ph) * Math.sin(th) * rx * k, y + Math.cos(th) * ry * (j === 0 || j === NV ? 0.9 : k), z + Math.sin(ph) * Math.sin(th) * rz * k]);
    }
    pts.push(row);
  }
  const v = r.range(0.75, 1.2);
  g.paint([col[0] * v, col[1] * v, col[2] * v], M.ROCK, 0.92);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = pts[j][i], b = pts[j][(i + 1) % NU], c = pts[j + 1][(i + 1) % NU], d = pts[j + 1][i];
    if (j > 0) g.triFlat(a, b, c);
    if (j < NV - 1) g.triFlat(a, c, d);
  }
}

// ---- a rectangular chamber recessed into a face ----
function chamber(g, F, u0, u1, y0, y1, depth, colors, opts = {}) {
  const x0 = Math.min(F.lx(u0), F.lx(u1)), x1 = Math.max(F.lx(u0), F.lx(u1));
  g.pushM(F.m);
  const [back, floor, ceil, ends] = colors;
  const D = depth;
  if (back) { g.paint(...back); g.quad([x1, y0, D], [x0, y0, D], [x0, y1, D], [x1, y1, D]); }
  if (floor) { g.paint(...floor); g.quad([x0, y0, 0], [x0, y0, D], [x1, y0, D], [x1, y0, 0]); }
  if (ceil) { g.paint(...ceil); g.quad([x0, y1, 0], [x1, y1, 0], [x1, y1, D], [x0, y1, D]); }
  if (ends && !opts.noEnds) {
    g.paint(...ends);
    g.quad([x0, y0, D], [x0, y0, 0], [x0, y1, 0], [x0, y1, D]);
    g.quad([x1, y0, 0], [x1, y0, D], [x1, y1, D], [x1, y1, 0]);
  }
  g.pop();
}

// the concrete section of a bore: floor and roof slabs standing proud of the rock, columns at the
// cut and a line of light under the roof, so it reads as a tunnel from any angle
function lining(g, F, u0, u1, y0, y1, lamp, strength, every) {
  const xa = F.lx(u0), xb = F.lx(u1), mid = (xa + xb) / 2, len = Math.abs(xb - xa);
  g.pushM(F.m);
  g.paint([0.52, 0.5, 0.46], M.CONCRETE, 0.8);
  g.box(mid, y1 + 0.55, -0.35, len, 1.1, 1.1);
  g.box(mid, y0 - 0.45, -0.45, len, 0.9, 1.3);
  g.paint([0.34, 0.33, 0.31], M.CONCRETE, 0.8);
  for (let x = Math.min(xa, xb) + every / 2; x < Math.max(xa, xb); x += every) g.box(x, (y0 + y1) / 2, 0.15, 0.45, y1 - y0, 0.45);
  g.emit(lamp, strength, LG.ALWAYS);
  g.box(mid, y1 - 0.09, -0.3, len, 0.13, 0.22);
  g.box(mid, y0 - 0.02, -1.08, len, 0.05, 0.06); // the cut edge of the floor slab catches it
  g.pop();
}

// the sliced face itself, as a ribbon from ground to the broken underside
function faceRibbon(world, k, side, holes) {
  const F = faceFrame(side);
  const mat = world.mats.get('section', k, { tag: 'f' + side });
  holes.slice(0, 6).forEach((h, i) => mat.uniforms.uHole.value[i].set(h[0], h[1], h[2], h[3]));
  mat.uniforms.uFlags.value.set(ABERDEEN.has(k) ? 1 : 0, 0, 0, (k * 7.31 + (side > 0 ? 3.7 : 0)) % 17);
  const breaks = [R_IN, 560, 560.01, 622, 622.01, 690, 690.01, 734, 734.01, 1038, 1038.01, 1055, 1055.01, 1445, 1445.01, 1478, 1478.01, 2092, 2092.01, 2155, 2155.01, R_OUT];
  const us = [];
  for (let i = 0; i < breaks.length - 1; i++) {
    const a = breaks[i], b = breaks[i + 1];
    const step = a < 560 || a > 2090 ? 5 : 24;
    const n = Math.max(1, Math.ceil((b - a) / step));
    for (let j = 0; j < n; j++) us.push(lerp(a, b, j / n));
  }
  us.push(R_OUT);
  const topAt = (u) => {
    const r = Math.hypot(u, GAP_HALF);
    const phi = side * phiMax(r);
    const h = groundHeight(k, r, phi);
    if (u > 1055 && u < 1445) return 0;
    if (ABERDEEN.has(k) && u > 2155 && u < 2392) return 0;
    return h;
  };
  const pos = [], uvs = [], nrm = [], idx = [];
  us.forEach((u) => {
    const r = Math.hypot(u, GAP_HALF);
    const top = topAt(u);
    const bot = bottomY(k, r, side * phiMax(r));
    const rows = 5;
    for (let j = 0; j <= rows; j++) {
      const y = lerp(bot, top, j / rows);
      const p = F.P(u, y, 0);
      pos.push(...p);
      uvs.push(u, top);
      nrm.push(F.n[0], 0, F.n[2]);
    }
  });
  const rows = 6;
  for (let i = 0; i < us.length - 1; i++) {
    if (us[i + 1] - us[i] < 0.02) continue;
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j, b = (i + 1) * rows + j, c = (i + 1) * rows + j + 1, d = i * rows + j + 1;
      idx.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  world.extra(k, geo, mat);
}

function rimCliff(world, k) {
  const mat = world.mats.get('section', k, { tag: 'rim' });
  mat.uniforms.uFlags.value.set(0, 0, 0, (k * 3.9) % 13);
  const n = 90;
  const pm = phiMax(R_OUT);
  const pos = [], uvs = [], nrm = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const phi = lerp(-pm, pm, i / n);
    const top = groundHeight(k, R_OUT - 0.01, phi);
    const bot = bottomY(k, R_OUT, phi);
    for (let j = 0; j <= 5; j++) {
      const y = lerp(bot, top, j / 5);
      pos.push(X(R_OUT, phi), y, Z(R_OUT, phi));
      uvs.push(2400 + (phi + 0.13) * 20, top);
      nrm.push(Math.sin(phi), 0, -Math.cos(phi));
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) {
    const a = i * 6 + j, b = (i + 1) * 6 + j;
    idx.push(a, b, b + 1, a, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  world.extra(k, geo, mat);
}

// broad patches of grey and rust-weathered granite, by position, so the facets read as one rock
function rockPaint(g, a, b, jitter) {
  const x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2;
  const v = (0.92 + 0.45 * fbm2(x / 90, z / 90, 4, 63)) * jitter;
  const w = clamp(fbm2(x / 160, z / 160, 3, 64) * 2.4);
  g.paint([lerp(0.27, 0.34, w) * v, lerp(0.25, 0.23, w) * v, lerp(0.22, 0.15, w) * v], M.ROCK, 0.92);
}

// broken granite underside with boulders, hanging roots and springs
function underside(world, k) {
  const r = rng(4100 + k * 23);
  const jag = (rr, phi) => bottomY(k, rr, phi) - Math.max(0, fbm2(X(rr, phi) / 17 + k * 3, Z(rr, phi) / 17, 3, 61)) * 16;
  const arcRow = (rr, n) => Array.from({ length: n + 1 }, (_, j) => {
    const phi = lerp(-phiMax(rr), phiMax(rr), j / n);
    return [X(rr, phi), j === 0 || j === n ? bottomY(k, rr, phi) : jag(rr, phi), Z(rr, phi)];
  });
  let prev = null;
  for (let a = R_IN; a < R_OUT; a += 260) {
    const b = Math.min(R_OUT, a + 260);
    const g = world.solid(k, (a + b) / 2);
    const nr = Math.ceil((b - a) / 13), nc = Math.max(2, Math.ceil((2 * phiMax(b) * b) / 13));
    for (let i = 0; i < nr; i++) {
      const r0 = lerp(a, b, i / nr), r1 = lerp(a, b, (i + 1) / nr);
      for (let j = 0; j < nc; j++) {
        const at = (rr, u, edge) => {
          const phi = lerp(-phiMax(rr), phiMax(rr), u);
          const e = u < 0.001 || u > 0.999;
          return [X(rr, phi), e ? bottomY(k, rr, phi) : jag(rr, phi), Z(rr, phi)];
        };
        const u0 = j / nc, u1 = (j + 1) / nc;
        const p00 = at(r0, u0), p01 = at(r0, u1), p11 = at(r1, u1), p10 = at(r1, u0);
        const jitter = r.range(0.95, 1.05); r.chance(0.2);   // (the second draw keeps the sequence for what follows)
        rockPaint(g, p00, p11, jitter);
        g.triFlat(p00, p10, p11);
        g.triFlat(p00, p11, p01);
      }
    }
    if (prev) {   // bands have different column counts: close the slivers between them
      const first = arcRow(a, nc);
      zipRows(prev.length - 1, nc, (i, j, two) => {
        const p = prev[i], q = two === 'a' ? prev[i + 1] : first[j + 1], s = first[j];
        rockPaint(g, p, q, 1);
        g.triFlat(p, q, s);
        g.triFlat(p, s, q);
      });
    }
    prev = arcRow(b, nc);
  }
  // loose crags clinging under the keel
  for (let i = 0; i < 70; i++) {
    const rr = r.range(150, R_OUT - 30), phi = r.range(-phiMax(rr, 8), phiMax(rr, 8));
    const y = jag(rr, phi) + r.range(0, 6);
    const g = world.solid(k, rr);
    const v = r.range(0.7, 1.1);
    g.paint([0.25 * v, 0.22 * v, 0.19 * v], M.ROCK, 0.92);
    const len = r.range(8, 38), w = r.range(3, 10);
    const x = X(rr, phi), z = Z(rr, phi);
    g.tube([[x, y + 4, z], [x + r.range(-3, 3), y - len * 0.5, z + r.range(-3, 3)], [x + r.range(-5, 5), y - len, z + r.range(-5, 5)]], [w, w * 0.55, 0.3], 6, false);
  }
  // roots hanging in curtains, thickest near the cut edges
  for (let i = 0; i < 230; i++) {
    const rr = r.range(130, R_OUT - 10);
    const edge = r.chance(0.7);
    const side = r.sign();
    const phi = edge ? side * phiMax(rr, r.range(0.2, 3)) : r.range(-phiMax(rr, 3), phiMax(rr, 3));
    const y = bottomY(k, rr, phi) + (edge ? r.range(0, 8) : 0);
    const x = X(rr, phi), z = Z(rr, phi);
    const len = r.range(7, 55);
    const det = world.solid(k, rr);
    det.paint([0.2, 0.14, 0.08], M.WOOD, 0.9);
    const pts = [[x, y + 2, z]];
    let px = x, pz = z;
    for (let s = 1; s <= 4; s++) {
      px += r.range(-1.6, 1.6); pz += r.range(-1.6, 1.6);
      pts.push([px, y - (len * s) / 4, pz]);
    }
    det.tube(pts, [r.range(0.14, 0.45), 0.2, 0.11, 0.07, 0.02], 4, false);
    if (r.chance(0.3)) world.drips[k].push([px, y - len, pz]);
    if (r.chance(0.12)) world.drips[k].push([x, y - 1, z]);
  }
}

// ---- contents of the cavities ----
function aquarium(world, k, side, u0, u1, depthFloor) {
  const F = faceFrame(side);
  const D = 17;
  const r = rng(6100 + k * 13 + (side > 0 ? 1 : 0) + u0);
  const seg = 65;
  for (let a = u0; a < u1; a += seg) {
    const b = Math.min(u1, a + seg);
    const g = world._builder(k, (a + b) / 2, 'cavity', 'solid');
    // back wall of dim water, sandy bed, and the underside of the surface
    chamber(g, F, a, b, depthFloor, -0.04, D, [[[0.02, 0.09, 0.1], M.PAINT, 0.9], [[0.22, 0.19, 0.12], M.SOIL, 0.9], [[0.05, 0.16, 0.17], M.GLASS, 0.1], null], { noEnds: true });
  }
  const g = world._builder(k, (u0 + u1) / 2, 'cavity', 'solid');
  chamber(g, F, u0, u0 + 0.01, depthFloor, 0, D, [null, null, null, [[0.2, 0.18, 0.14], M.ROCK, 0.9]]);
  chamber(g, F, u1 - 0.01, u1, depthFloor, 0, D, [null, null, null, [[0.2, 0.18, 0.14], M.ROCK, 0.9]]);
  // rocks, weed, debris on the bed
  for (let u = u0 + 3; u < u1 - 3; u += r.range(2.2, 5.5)) {
    const d = r.range(1.2, D - 2);
    const det = world._builder(k, u, 'cavity', 'solid');
    const p = F.P(u, depthFloor, d);
    const s = r.range(0.5, 3.4);
    crag(det, r, p[0], p[1] + s * 0.18, p[2], s, s * r.range(0.45, 0.85), s * r.range(0.7, 1.2), [0.18, 0.17, 0.13]);
    for (let i = r.int(0, 3); i > 0; i--) { const q = F.P(u + r.range(-3, 3), depthFloor, d + r.range(-2, 2)); const t = r.range(0.2, 0.8); crag(det, r, q[0], q[1] + t * 0.2, q[2], t, t * 0.6, t, [0.24, 0.2, 0.14]); }
    if (r.chance(0.62)) {
      const green = r.range(0.18, 0.34);
      det.paint([r.range(0.05, 0.2), green, 0.07], M.LEAF, 0.7);
      for (let w = r.int(4, 12); w > 0; w--) {
        const q = F.P(u + r.range(-1.8, 1.8), depthFloor, clamp(d + r.range(-1.4, 1.4), 0.5, D - 1));
        const h = r.range(1.5, 9.5), bend = r.range(0.4, 1.4), a = r.range(0, TAU), wd = r.range(0.07, 0.2);
        let prev = [q[0], q[1], q[2]];
        for (let s2 = 1; s2 <= 6; s2++) { // ribbon blades
          const f = s2 / 6, sway = Math.sin(f * 4 + a) * 0.35 * f;
          const next = [q[0] + Math.cos(a) * (sway + bend * f * f), q[1] + h * f, q[2] + Math.sin(a) * (sway + bend * f * f)];
          const w0 = wd * (1 - (s2 - 1) / 6.5), w1 = wd * (1 - f / 1.08);
          const sx = -Math.sin(a), sz = Math.cos(a);
          det.quad([prev[0] - sx * w0, prev[1], prev[2] - sz * w0], [prev[0] + sx * w0, prev[1], prev[2] + sz * w0], [next[0] + sx * w1, next[1], next[2] + sz * w1], [next[0] - sx * w1, next[1], next[2] - sz * w1]);
          prev = next;
        }
      }
    }
    if (r.chance(0.42)) { // sea fans in coral reds
      det.paint(r.pick([[0.62, 0.12, 0.1], [0.72, 0.3, 0.06], [0.45, 0.12, 0.35]]), M.PLASTIC, 0.7);
      const q = F.P(u + r.range(-2, 2), depthFloor, clamp(d + r.range(-2, 2), 0.8, D - 2));
      const hh = r.range(0.7, 2.2);
      for (let b = 0; b < 11; b++) { const a = (b / 10 - 0.5) * 2.2, t = F.a; det.tube([[q[0], q[1], q[2]], [q[0] + t[0] * Math.sin(a) * hh * 0.5, q[1] + Math.cos(a) * hh * 0.6, q[2] + t[2] * Math.sin(a) * hh * 0.5], [q[0] + t[0] * Math.sin(a * 1.15) * hh, q[1] + Math.cos(a * 0.8) * hh, q[2] + t[2] * Math.sin(a * 1.15) * hh]], [0.08, 0.045, 0.015], 4, false); }
    }
    if (r.chance(0.07)) { // an old anchor
      det.paint([0.18, 0.08, 0.04], M.METAL, 0.7);
      det.tube([[p[0], p[1] + 0.2, p[2]], [p[0] + 0.5, p[1] + 3.0, p[2]]], 0.16, 7);
      det.tube([[p[0] - 1.1, p[1] + 1.0, p[2]], [p[0], p[1] + 0.15, p[2]], [p[0] + 1.3, p[1] + 0.8, p[2]]], 0.13, 6);
    }
  }
  // pier piles near both shores
  if (u0 < 1100) {
    const det = world._builder(k, u0 + 20, 'cavity', 'solid');
    det.paint([0.3, 0.28, 0.24], M.CONCRETE, 0.9);
    for (const u of [u0 + 4, u0 + 9, u0 + 14, u1 - 14, u1 - 9, u1 - 4]) for (const d of [3, 7]) { const p = F.P(u, depthFloor, d); det.cyl(p[0], p[1], p[2], 0.55, -depthFloor - 0.1, 10); }
  }
  // schools of fish
  const schools = Math.round((u1 - u0) / 11);
  for (let s = 0; s < schools; s++) {
    const u = r.range(u0 + 12, u1 - 12), y = r.range(depthFloor + 3, -4), d = s % 3 ? r.range(1.8, 9) : r.range(1.2, 3);
    const type = r.pick(['fishsilver', 'fishsilver', 'fishsilver', 'fishgold', 'fishred']);
    const n = type === 'fishsilver' ? r.int(14, 40) : r.int(2, 7);
    const cycles = r.sign() * r.int(3, 9);
    for (let i = 0; i < n; i++) {
      const p = F.P(u + r.range(-4, 4), y + r.range(-1.6, 1.6), clamp(d + r.range(-1.5, 1.5), 1.2, D - 3));
      world.creature(k, type, { x: p[0], y: p[1], z: p[2], heading: F.heading + Math.PI / 2, rx: r.range(2.0, 3.5), rz: r.range(6, 14), cycles, phase: r.range(0, 0.18), flap: 230, kind: 1, scale: type === 'fishsilver' ? r.range(1.6, 2.6) : r.range(2.6, 4.6) });
    }
  }
  // moored hulls that dip into the water above
  for (let u = u0 + r.range(25, 60); u < u1 - 30; u += r.range(55, 110)) {
    const proto = r.pick(['sampan', 'fishboat', 'tug', 'sampan']);
    const p = F.P(u, 0, r.range(6, 9.5));
    const hd = F.heading + (r.chance(0.5) ? 0 : Math.PI) + r.range(-0.15, 0.15);
    const ph = r();
    world.mover(k, {
      proto, color: proto === 'fishboat' ? r.pick([[0.08, 0.3, 0.55], [0.55, 0.2, 0.08], [0.1, 0.4, 0.3]]) : null,
      update: (t, st) => { st.x = p[0]; st.z = p[2]; st.y = Math.sin(TAU * ((19 * t) / 100 + ph)) * 0.1 - 0.15; st.heading = hd; st.roll = Math.sin(TAU * ((14 * t) / 100 + ph)) * 0.02; st.speed = 0; },
      lights: world.hours[k].dayness < 0.8 ? [[0, 3, 0, 14, 2, 1.4, 0.8, LG.ALWAYS, 0, -1, 0, -2, 1]] : null,
    });
  }
  // soft light inside so the water never turns black at night
  if (world.hours[k].dayness < 0.8) for (let u = u0 + 25; u < u1; u += 48) {
    const p = F.P(u, -7, 6);
    world.light(k, p[0], p[1], p[2], 34, [0.1, 0.5, 0.65], 2.6, LG.ALWAYS, null, -2, false);
  }
}

function porcelainWreck(world, k, side) {
  // k0: a cargo of blue-and-white porcelain spilling from a rotted hull
  const F = faceFrame(side);
  const r = rng(77 + side);
  const g = world._builder(k, 2270, 'cavity', 'solid');
  const base = SEA_FLOOR * 0.4;
  g.paint([0.18, 0.1, 0.05], M.WOOD, 0.9);
  for (let i = 0; i < 11; i++) { // ribs
    const u = 2252 + i * 3.2;
    g.tube([F.P(u, base + 3.4, 1.6), F.P(u, base + 0.6, 3.2), F.P(u, base + 0.3, 5.5), F.P(u, base + 1.0, 7.6), F.P(u, base + 2.8, 9)], 0.17, 5, false);
  }
  g.tube([F.P(2249, base + 0.4, 5.4), F.P(2290, base + 0.4, 5.4)], 0.3, 7);
  for (let i = 0; i < 240; i++) {
    const p = F.P(r.range(2254, 2286), base + r.range(0.1, 0.5), r.range(1.2, 8));
    g.paint(r.chance(0.75) ? [0.82, 0.86, 0.9] : [0.08, 0.2, 0.55], M.CERAMIC, 0.12);
    if (r.chance(0.55)) g.lathe(p[0], p[1], p[2], [[0.001, 0], [0.14, 0.02], [0.34, 0.2], [0.31, 0.22], [0.001, 0.08]], 12);
    else { g.lathe(p[0], p[1], p[2], [[0.001, 0], [0.16, 0.02], [0.3, 0.32], [0.14, 0.58], [0.17, 0.68], [0.001, 0.66]], 12); g.paint([0.07, 0.17, 0.5], M.CERAMIC, 0.12); g.cyl(p[0], p[1] + 0.28, p[2], 0.305, 0.07, 12, 0.3, false); }
  }
  const l = F.P(2268, base + 6, 3);
  world.light(k, l[0], l[1], l[2], 22, [0.5, 0.85, 1.0], 6, LG.ALWAYS, null, -2, false);
}

function sunkenJunk(world, k, side) {
  const F = faceFrame(side);
  const p = F.P(1299, SEA_FLOOR + 1.4, 5.5);
  const r = rng(99);
  const g = world._builder(k, 1301, 'cavity', 'solid');
  g.pushM(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.07, F.heading + 0.12, 0.36, 'YXZ')), new THREE.Vector3(1.75, 1.75, 1.75)));
  g.paint([0.09, 0.07, 0.045], M.WOOD, 0.9);
  for (let i = 0; i < 15; i++) {
    const z = -9 + i * 1.3, w = 3.0 * (1 - Math.pow(Math.abs(z) / 11, 2.2));
    g.tube([[-w, 2.5, z], [-w * 0.8, 0.6, z], [0, -0.2, z], [w * 0.8, 0.6, z], [w, 2.5, z]], 0.13, 5, false);
    if (i < 14) for (const y of [0.35, 1.0, 1.65]) {
      if (r.chance(0.22)) continue;
      const w2 = 3.0 * (1 - Math.pow(Math.abs(z + 1.3) / 11, 2.2));
      for (const s of [-1, 1]) g.tube([[s * w * (0.8 + y * 0.09), y, z], [s * w2 * (0.8 + y * 0.09), y, z + 1.3]], 0.17, 4, false);
    }
  }
  g.tube([[0, 0.2, 1.5], [0.6, 9.5, 2.4]], [0.28, 0.14], 8);
  g.tube([[0, 0.2, -4.5], [-3.2, 3.6, -7.5]], [0.22, 0.1], 7);
  g.paint([0.2, 0.04, 0.02], M.FABRIC, 0.9);
  for (let i = 0; i < 4; i++) {
    const y = 4 + i * 1.3;
    g.quad([0.3, y, 2.0], [0.25, y - 0.2, -2.4 + i * 0.3], [0.35, y + 0.8, -2.1 + i * 0.4], [0.45, y + 0.9, 2.2]);
    g.quad([0.25, y - 0.2, -2.4 + i * 0.3], [0.3, y, 2.0], [0.45, y + 0.9, 2.2], [0.35, y + 0.8, -2.1 + i * 0.4]);
  }
  g.emit([1.0, 0.7, 0.22], 0.5, LG.ALWAYS);
  for (let i = 0; i < 160; i++) g.cyl(r.range(-1.2, 1.4), r.range(-0.1, 0.35), r.range(-3, 3), 0.1, 0.03, 8);
  g.paint([0.25, 0.4, 0.35], M.CERAMIC, 0.2);
  for (let i = 0; i < 12; i++) g.lathe(r.range(-1.4, 1.6), 0.1, r.range(-5, 5), [[0.001, 0], [0.2, 0.02], [0.34, 0.38], [0.16, 0.66], [0.001, 0.62]], 12);
  g.pop();
  const l = F.P(1297, SEA_FLOOR + 9, 2.5);
  world.light(k, l[0], l[1], l[2], 30, [0.75, 0.9, 0.75], 14, LG.ALWAYS, null, -2, false);
  const l2 = F.P(1304, SEA_FLOOR + 3, 2.0);
  world.light(k, l2[0], l2[1], l2[2], 18, [1.0, 0.72, 0.3], 9, LG.ALWAYS, null, -2, false);
}

function metro(world, k, side) {
  const F = faceFrame(side);
  const u0 = 700, u1 = 1900, y0 = MTR_Y - 2.9, y1 = MTR_Y + 3.0, D = 4.3;
  for (let a = u0; a < u1; a += 100) {
    const b = Math.min(u1, a + 100);
    const g = world._builder(k, (a + b) / 2, 'cavity', 'solid');
    const station = a < 885 && b > 775;
    const spans = station ? [[a, Math.max(a, 775)], [Math.min(b, 885), b]] : [[a, b]];
    for (const [p, q] of spans) {
      if (q - p < 0.5) continue;
      chamber(g, F, p, q, y0, y1, D, [[[0.42, 0.42, 0.4], M.CONCRETE, 0.85], [[0.13, 0.12, 0.11], M.SOIL, 0.95], [[0.17, 0.17, 0.17], M.CONCRETE, 0.85], null], { noEnds: true });
      lining(g, F, p, q, y0, y1, [0.7, 0.88, 1.0], 2.4, 14);
      g.pushM(F.m);
      const xa = F.lx(p), xb = F.lx(q);
      const mid = (xa + xb) / 2, len = Math.abs(xb - xa);
      g.paint([0.55, 0.56, 0.58], M.CHROME, 0.3);
      for (const d of [1.1, 2.55]) g.box(mid, y0 + 0.16, d, len, 0.14, 0.09);
      g.paint([0.12, 0.1, 0.08], M.WOOD, 0.8);
      for (let x = Math.min(xa, xb); x < Math.max(xa, xb); x += 2.4) g.box(x, y0 + 0.06, 1.82, 0.3, 0.08, 2.3);
      // lining ribs and cable trays
      g.paint([0.28, 0.28, 0.27], M.CONCRETE, 0.8);
      for (let x = Math.min(xa, xb); x < Math.max(xa, xb); x += 6) g.box(x, (y0 + y1) / 2, D - 0.08, 0.35, y1 - y0, 0.16);
      g.paint([0.05, 0.05, 0.05], M.RUBBER, 0.8);
      for (const y of [y1 - 1.0, y1 - 1.25]) g.box(mid, y, D - 0.2, len, 0.07, 0.1);
      g.emit([0.75, 0.9, 1.0], 3.2, LG.ALWAYS);
      for (let x = Math.min(xa, xb) + 3; x < Math.max(xa, xb); x += 12) g.box(x, y1 - 0.5, D - 0.12, 2.6, 0.09, 0.06);
      g.pop();
      for (let u = p + 12; u < q; u += 36) { const l = F.P(u, y1 - 0.7, 1.2); world.light(k, l[0], l[1], l[2], 16, [0.75, 0.88, 1.0], 3, LG.ALWAYS, null, -2, false); }
    }
  }
  // the station: platform, tiled columns, passengers
  const g = world._builder(k, 830, 'cavity', 'solid');
  const sy1 = MTR_Y + 6.2;
  const hue = [[0.62, 0.05, 0.05], [0.05, 0.3, 0.6], [0.05, 0.45, 0.25], [0.75, 0.45, 0.05], [0.4, 0.1, 0.45]][k % 5];
  chamber(g, F, 775, 885, y0, sy1, 11, [[hue, M.TILE, 0.25], [[0.12, 0.11, 0.1], M.SOIL, 0.9], [[0.55, 0.55, 0.53], M.PAINT, 0.6], [hue, M.TILE, 0.25]]);
  lining(g, F, 775, 885, y0, sy1, [0.95, 0.97, 1.0], 2.8, 22);
  g.pushM(F.m);
  const cx = F.lx(830);
  g.paint([0.62, 0.6, 0.56], M.TILE, 0.3);
  g.box(cx, y0 + 0.6, 7.5, 109, 1.1, 7);
  g.paint([0.95, 0.75, 0.05], M.MARKING, 0.5);
  g.box(cx, y0 + 1.16, 4.25, 109, 0.02, 0.3);
  g.paint([0.55, 0.56, 0.58], M.CHROME, 0.3);
  for (const d of [1.1, 2.55]) g.box(cx, y0 + 0.16, d, 110, 0.14, 0.09);
  for (let u = 786; u < 884; u += 11) {
    const x = F.lx(u);
    g.paint(hue, M.TILE, 0.2);
    g.cyl(x, y0 + 1.1, 7.8, 0.55, sy1 - y0 - 1.1, 16);
    g.emit([0.95, 0.97, 1.0], 3.5, LG.ALWAYS);
    g.box(x + 5, sy1 - 0.1, 5.5, 6, 0.08, 0.4);
    g.box(x + 5, sy1 - 0.1, 8.8, 6, 0.08, 0.4);
    g.emit([0.9, 0.9, 1.0], 1.4, LG.ALWAYS);
    g.box(x + 5, y0 + 3.6, 10.9, 4.2, 1.9, 0.06);
  }
  g.pop();
  const r = rng(300 + k);
  for (let u = 780; u < 882; u += 9) { const l = F.P(u, sy1 - 1.2, 6); world.light(k, l[0], l[1], l[2], 14, [0.92, 0.95, 1.0], 4.5, LG.ALWAYS, null, -2, false); }
  const crowd = Math.round(6 + world.hours[k].crowd * 46);
  for (let i = 0; i < crowd; i++) {
    const u = r.range(779, 880), d = r.range(4.8, 10);
    const p = F.P(u, y0 + 1.15, d);
    const walk = r.chance(0.3);
    world.person(k, { x: p[0], y: p[1], z: p[2], heading: walk ? F.heading + (r.chance(0.5) ? Math.PI : 0) : F.heading + Math.PI / 2 + r.range(-0.6, 0.6), pose: walk ? POSE.WALK : r.chance(0.3) ? POSE.LEAN : POSE.STAND, ...outfit(r, 'office'), path: walk ? [1, r.range(3, 9), r.int(4, 9), r()] : null });
  }
  // a train that runs the line
  const quiet = k === 21 || k === 22;
  const cars = 5, gap = 22.6;
  const lo = u0 + (cars * gap) / 2 + 2, hi = u1 - (cars * gap) / 2 - 2;
  // timed so that the camera meets a lit train when it dives past
  const phase = k === 6 ? { t: 29.4, u: 1090 } : k === 9 ? { t: 45.1, u: 1185 } : { t: (k * 7.3) % 100, u: 1100 };
  const cyc = side > 0 ? 1 : -1;
  const trains = quiet ? 0 : 1;
  for (let tr = 0; tr < trains; tr++) for (let c = 0; c < cars; c++) {
    const mid = (lo + hi) / 2, amp = (hi - lo) / 2;
    const a0 = Math.asin(clamp((phase.u - mid) / amp, -0.98, 0.98));
    const move = {
      proto: 'mtr',
      update: (t, st) => {
        const a = a0 + (cyc * TAU * 2 * (t - phase.t)) / 100;
        const u = mid + amp * Math.sin(a) + (c - (cars - 1) / 2) * gap;
        const p = F.P(u, y0 - 0.05, 1.82);
        st.x = p[0]; st.y = p[1]; st.z = p[2]; st.heading = F.heading;
      },
    };
    world.mover(k, move);
  }
}

function roadTunnel(world, k, side) {
  const F = faceFrame(side);
  const u0 = 962, u1 = 1538, y0 = ROAD_Y - 3.3, y1 = ROAD_Y + 3.3, D = 8.4;
  for (let a = u0; a < u1; a += 96) {
    const b = Math.min(u1, a + 96);
    const g = world._builder(k, (a + b) / 2, 'cavity', 'solid');
    chamber(g, F, a, b, y0, y1, D, [[[0.72, 0.66, 0.54], M.TILE, 0.3], [[0.12, 0.12, 0.125], M.ASPHALT, 0.8], [[0.2, 0.19, 0.17], M.CONCRETE, 0.85], null], { noEnds: true });
    lining(g, F, a, b, y0, y1, [1.0, 0.62, 0.2], 3.0, 16);
    g.pushM(F.m);
    const xa = F.lx(a), xb = F.lx(b), mid = (xa + xb) / 2, len = Math.abs(xb - xa);
    g.paint([0.8, 0.8, 0.75], M.MARKING, 0.6);
    for (let x = Math.min(xa, xb); x < Math.max(xa, xb); x += 6) g.box(x, y0 + 0.02, 4.2, 2.6, 0.02, 0.15);
    g.paint([0.8, 0.58, 0.05], M.MARKING, 0.6);
    g.box(mid, y0 + 0.02, 0.8, len, 0.02, 0.18);
    g.box(mid, y0 + 0.02, 7.7, len, 0.02, 0.18);
    g.emit([1.0, 0.62, 0.18], 3.6, LG.ALWAYS);
    for (let x = Math.min(xa, xb) + 2; x < Math.max(xa, xb); x += 7) g.box(x, y1 - 0.35, D - 0.25, 2.2, 0.14, 0.22);
    g.paint([0.4, 0.4, 0.42], M.METAL, 0.4);
    for (let x = Math.min(xa, xb) + 20; x < Math.max(xa, xb); x += 48) {
      g.pushE(x, y1 - 0.8, 4.5, 0, 0, Math.PI / 2);
      g.cyl(0, -1.0, 0, 0.55, 2.0, 14);
      g.pop();
    }
    g.pop();
    for (let u = a + 8; u < b; u += 16) { const l = F.P(u, y1 - 0.8, 3.2); world.light(k, l[0], l[1], l[2], 17, [1.0, 0.64, 0.26], 8, LG.ALWAYS, null, -2, false); }
  }
  const r = rng(450 + k * 3 + side);
  const n = Math.round(2 + world.hours[k].traffic * 12);
  const L = u1 - u0 - 30;
  for (let i = 0; i < n; i++) {
    const phase = (i + r.range(-0.2, 0.2)) / n;
    const proto = r.pick(['taxi', 'car', 'car', 'truck', 'bus', 'minibus']);
    const lane = r.chance(0.5);
    // each lane is a loop that passes out of sight beyond the tunnel mouths
    world.mover(k, {
      proto, color: proto === 'car' || proto === 'truck' || proto === 'bus' ? r.pick([[0.7, 0.7, 0.72], [0.08, 0.2, 0.45], [0.5, 0.05, 0.05], [0.85, 0.65, 0.05]]) : null,
      update: (t, st) => {
        const f = (((phase + ((lane ? 2 : -2) * t) / 100) % 1) + 1) % 1;
        const u = u0 + 15 + f * L;
        const p = F.P(u, y0 + 0.02, lane ? 2.4 : 6.0);
        st.x = p[0]; st.y = p[1]; st.z = p[2]; st.heading = F.heading + (lane ? 0 : Math.PI);
        st.hidden = f < 0.004 || f > 0.996;
      },
    });
  }
}

function secret(world, k, S) {
  const F = faceFrame(S.side);
  const r = rng(900 + k);
  const g = world._builder(k, (S.u0 + S.u1) / 2, 'cavity', 'solid');
  const um = (S.u0 + S.u1) / 2;
  const lamp = (u, y, d, rad, c, i) => { const p = F.P(u, y, d); world.light(k, p[0], p[1], p[2], rad, c, i, LG.ALWAYS, null, -2, false); };
  const local = (fn) => { g.pushM(F.m); fn((u) => F.lx(u)); g.pop(); };

  if (S.kind === 'tomb') { // a Han-dynasty brick tomb: barrel vault, bronze vessels, pottery
    chamber(g, F, S.u0, S.u1, S.y0, S.y0 + 3.2, S.d, [[[0.36, 0.2, 0.12], M.TILE, 0.85], [[0.3, 0.2, 0.13], M.PAVER, 0.9], null, [[0.36, 0.2, 0.12], M.TILE, 0.85]]);
    local((x) => {
      const hw = (S.y1 - S.y0 - 3.2);
      for (let u = S.u0; u < S.u1 - 0.3; u += 0.55) {
        for (let i = 0; i < 14; i++) {
          const a0 = (i / 14) * Math.PI, a1 = ((i + 1) / 14) * Math.PI;
          const pt = (a) => [S.y0 + 3.2 + Math.sin(a) * hw, S.d / 2 - Math.cos(a) * (S.d / 2)];
          const v = r.range(0.75, 1.2);
          g.paint([0.4 * v, 0.2 * v, 0.11 * v], M.CONCRETE, 0.85);
          const [y0, d0] = pt(a0), [y1, d1] = pt(a1);
          g.quad([x(u), y0, d0], [x(u), y1, d1], [x(u + 0.52), y1, d1], [x(u + 0.52), y0, d0]);
          g.quad([x(u + 0.52), y0, d0], [x(u + 0.52), y1, d1], [x(u), y1, d1], [x(u), y0, d0]);
        }
      }
      // bronze tripods and jars, a coffin platform
      g.paint([0.3, 0.2, 0.12], M.WOOD, 0.7);
      g.box(x(um), S.y0 + 0.3, 5.6, 5.4, 0.6, 2.0);
      g.paint([0.14, 0.34, 0.26], M.GOLD, 0.45);
      for (const du of [-7, -4.5, 4.5, 7]) {
        const cx = x(um + du);
        g.lathe(cx, S.y0 + 0.5, 3.2, [[0.001, 0], [0.34, 0.05], [0.55, 0.45], [0.46, 0.7], [0.56, 0.84], [0.001, 0.8]], 18);
        for (let l = 0; l < 3; l++) { const a = l * 2.09; g.tube([[cx + Math.cos(a) * 0.35, S.y0 + 0.6, 3.2 + Math.sin(a) * 0.35], [cx + Math.cos(a) * 0.45, S.y0, 3.2 + Math.sin(a) * 0.45]], 0.09, 6); }
      }
      g.paint([0.62, 0.42, 0.25], M.CERAMIC, 0.5);
      for (let i = 0; i < 26; i++) g.lathe(x(r.range(S.u0 + 1, S.u1 - 1)), S.y0, r.range(5.5, 8.3), [[0.001, 0], [0.18, 0.02], [0.32, 0.4], [0.13, 0.65], [0.17, 0.72], [0.001, 0.7]], 12);
      g.paint([0.82, 0.62, 0.2], M.GOLD, 0.25);
      for (let i = 0; i < 70; i++) g.cyl(x(um + r.range(-2.5, 2.5)), S.y0 + 0.62, 5.6 + r.range(-0.8, 0.8), 0.09, 0.025, 10);
    });
    lamp(um - 5, S.y0 + 3.4, 2.2, 13, [1, 0.62, 0.26], 6);
    lamp(um + 5, S.y0 + 3.4, 2.2, 13, [1, 0.62, 0.26], 6);
  } else if (S.kind === 'airraid') { // wartime shelter: arched tunnel, benches, hurricane lamps
    chamber(g, F, S.u0, S.u1, S.y0, S.y1 - 1.4, S.d, [[[0.33, 0.31, 0.27], M.CONCRETE, 0.9], [[0.2, 0.18, 0.15], M.SOIL, 0.95], null, [[0.33, 0.31, 0.27], M.CONCRETE, 0.9]]);
    local((x) => {
      for (let u = S.u0; u < S.u1; u += 3.3) {
        g.paint([0.4, 0.37, 0.32], M.CONCRETE, 0.85);
        g.tube(Array.from({ length: 12 }, (_, i) => { const a = (i / 11) * Math.PI / 2; return [x(u), S.y1 - 1.6 + Math.sin(a) * 1.6, S.d - Math.cos(a - Math.PI / 2) * S.d]; }), 0.2, 6, false);
        const nx = x(u + 3.3 > S.u1 ? S.u1 : u + 3.3);
        for (let i = 0; i < 8; i++) {
          const a0 = (i / 8) * Math.PI / 2, a1 = ((i + 1) / 8) * Math.PI / 2;
          const pt = (a) => [S.y1 - 1.4 + Math.sin(a) * 1.4, S.d - S.d * Math.sin(a) ];
          const [y0, d0] = pt(a0), [y1, d1] = pt(a1);
          g.paint([0.3, 0.28, 0.25], M.CONCRETE, 0.9);
          g.quad([x(u), y0, d0], [x(u), y1, d1], [nx, y1, d1], [nx, y0, d0]);
          g.quad([nx, y0, d0], [nx, y1, d1], [x(u), y1, d1], [x(u), y0, d0]);
        }
      }
      g.paint([0.27, 0.16, 0.07], M.WOOD, 0.7);
      for (let u = S.u0 + 2; u < S.u1 - 4; u += 4.6) {
        g.box(x(u + 1.7), S.y0 + 0.46, S.d - 0.6, 3.4, 0.1, 0.55);
        for (const du of [0.3, 3.1]) g.box(x(u + du), S.y0 + 0.22, S.d - 0.6, 0.12, 0.44, 0.5);
      }
      for (let i = 0; i < 11; i++) {
        const u = S.u0 + 3 + i * 3.4;
        g.paint([0.1, 0.11, 0.1], M.METAL, 0.5);
        g.tube([[x(u), S.y1 - 0.4, 2.6], [x(u), S.y1 - 1.2, 2.6]], 0.012, 3);
        g.emit([1, 0.6, 0.2], 5.5, LG.ALWAYS);
        g.ellipsoid(x(u), S.y1 - 1.4, 2.6, 0.13, 0.19, 0.13, 10, 7);
      }
      g.paint([0.15, 0.22, 0.14], M.METAL, 0.6);
      for (let i = 0; i < 10; i++) g.box(x(S.u0 + 1.5 + (i % 5) * 0.8), S.y0 + 0.28 + Math.floor(i / 5) * 0.56, S.d - 1.6, 0.7, 0.54, 0.7);
      g.paint([0.22, 0.24, 0.15], M.METAL, 0.5);
      for (let i = 0; i < 4; i++) g.ellipsoid(x(S.u1 - 3 - i * 0.7), S.y0 + 0.2, 4, 0.24, 0.2, 0.24, 10, 5, 0, Math.PI / 2);
    });
    for (let u = S.u0 + 4; u < S.u1; u += 7) lamp(u, S.y1 - 1.6, 2.4, 11, [1, 0.58, 0.2], 11);
    // families waiting out a raid on the benches
    for (let u = S.u0 + 2.6; u < S.u1 - 3; u += 1.25) {
      if (r.chance(0.35)) continue;
      const p = F.P(u, S.y0, S.d - 0.75);
      world.person(k, { x: p[0], y: S.y0, z: p[2], heading: F.heading + Math.PI / 2, pose: POSE.EAT, ...outfit(r) });
    }
  } else if (S.kind === 'bell') { // a great bronze bell on a stone cradle in a rock chamber
    chamber(g, F, S.u0, S.u1, S.y0, S.y1, S.d, [[[0.24, 0.2, 0.16], M.ROCK, 0.9], [[0.28, 0.25, 0.2], M.STONE, 0.85], [[0.2, 0.17, 0.14], M.ROCK, 0.9], [[0.24, 0.2, 0.16], M.ROCK, 0.9]]);
    local((x) => {
      const cx = x(um);
      g.paint([0.12, 0.27, 0.2], M.GOLD, 0.4);
      g.lathe(cx, S.y0 + 2.2, 5, [[3.1, 0], [2.85, 0.35], [2.5, 1.2], [2.3, 3.2], [2.1, 5.4], [1.7, 6.6], [0.9, 7.2], [0.001, 7.35]], 36);
      g.paint([0.55, 0.4, 0.14], M.GOLD, 0.3);
      for (const [y, rr] of [[0.2, 3.02], [0.9, 2.66], [4.6, 2.22], [5.0, 2.18]]) g.cyl(cx, S.y0 + 2.2 + y, 5, rr, 0.16, 36, rr - 0.03, false);
      for (let i = 0; i < 20; i++) for (let j = 0; j < 3; j++) { const a = (i / 20) * TAU; g.ellipsoid(cx + Math.cos(a) * (2.34 - j * 0.05), S.y0 + 4.6 + j * 0.5, 5 + Math.sin(a) * (2.34 - j * 0.05), 0.13, 0.13, 0.13, 8, 5); }
      g.paint([0.13, 0.25, 0.2], M.GOLD, 0.45);
      g.tube([[cx - 0.8, S.y0 + 9.3, 5], [cx - 0.5, S.y0 + 10.4, 5], [cx + 0.5, S.y0 + 10.4, 5], [cx + 0.8, S.y0 + 9.3, 5]], 0.3, 10);
      g.paint([0.3, 0.17, 0.08], M.WOOD, 0.7);
      g.box(cx, S.y0 + 10.9, 5, 11, 0.8, 0.8);
      for (const dx of [-5, 5]) g.box(cx + dx, S.y0 + 5.4, 5, 0.9, 10.8, 0.9);
      g.paint([0.38, 0.36, 0.32], M.STONE, 0.85);
      g.box(cx, S.y0 + 0.5, 5, 8.4, 1.0, 6);
      g.box(cx, S.y0 + 1.3, 5, 6.8, 0.6, 5);
    });
    lamp(um - 6, S.y0 + 3, 2, 15, [1, 0.66, 0.3], 8);
    lamp(um + 6, S.y0 + 8, 2, 15, [0.5, 0.8, 1.0], 5);
  } else if (S.kind === 'seawall') { // the 19th-century praya wall, buried by later reclamation
    chamber(g, F, S.u0, S.u1, S.y0, S.y1, S.d, [[[0.3, 0.2, 0.12], M.SOIL, 0.95], [[0.16, 0.14, 0.1], M.SOIL, 0.95], [[0.24, 0.17, 0.1], M.SOIL, 0.95], [[0.3, 0.2, 0.12], M.SOIL, 0.95]]);
    local((x) => {
      const rows = 9, h = (S.y1 - S.y0 - 1.5) / rows;
      for (let j = 0; j < rows; j++) {
        let u = S.u0 + 0.4 + (j % 2) * 0.9;
        while (u < S.u1 - 2) {
          const w = r.range(1.5, 2.6);
          const v = r.range(0.72, 1.15);
          g.paint([0.46 * v, 0.44 * v, 0.39 * v], M.GRANITE, 0.8);
          g.rbox(x(u + w / 2), S.y0 + h * (j + 0.5), 2.2 + j * 0.28 + r.range(-0.06, 0.06), w - 0.07, h - 0.06, 1.3, 0.09, 2);
          u += w;
        }
      }
      g.paint([0.55, 0.52, 0.46], M.GRANITE, 0.7);
      g.box(x(um), S.y1 - 1.25, 4.8, S.u1 - S.u0 - 1, 0.4, 1.8);
      g.paint([0.08, 0.07, 0.07], M.METAL, 0.55);
      for (const du of [-12, 0, 12]) {
        g.cyl(x(um + du), S.y1 - 1.05, 4.5, 0.32, 0.55, 12);
        g.ellipsoid(x(um + du), S.y1 - 0.45, 4.5, 0.46, 0.18, 0.46, 12, 6);
        g.tube(Array.from({ length: 13 }, (_, i) => [x(um + du) + Math.cos((i / 12) * TAU) * 0.35, S.y0 + h * 5 + Math.sin((i / 12) * TAU) * 0.35, 1.45 + 5 * 0.28 - 0.1]), 0.07, 5, false);
      }
      g.paint([0.22, 0.12, 0.06], M.WOOD, 0.9);
      for (let u = S.u0 + 2; u < S.u1; u += 3) g.cyl(x(u), S.y0, 1.0, 0.22, r.range(1.2, 2.8), 9);
    });
    lamp(um - 9, S.y1 - 1.6, 0.8, 15, [1, 0.72, 0.4], 6);
    lamp(um + 9, S.y1 - 1.6, 0.8, 15, [1, 0.72, 0.4], 6);
  } else if (S.kind === 'cannon') { // a lost muzzle-loader among shot and timber
    chamber(g, F, S.u0, S.u1, S.y0, S.y1, S.d, [[[0.34, 0.2, 0.11], M.SOIL, 0.95], [[0.25, 0.18, 0.1], M.SOIL, 0.95], [[0.3, 0.18, 0.1], M.SOIL, 0.95], [[0.34, 0.2, 0.11], M.SOIL, 0.95]]);
    local((x) => {
      const y = S.y0 + 1.35;
      g.paint([0.13, 0.13, 0.12], M.METAL, 0.42);
      g.tube([[x(um - 4), y, 3.2], [x(um - 2.5), y + 0.06, 3.2], [x(um + 1), y + 0.22, 3.2], [x(um + 4.2), y + 0.38, 3.2], [x(um + 4.6), y + 0.4, 3.2]], [0.72, 0.62, 0.48, 0.38, 0.5], 22);
      g.ellipsoid(x(um - 4.35), y - 0.02, 3.2, 0.26, 0.26, 0.26, 14, 10);
      g.paint([0.02, 0.02, 0.02], M.METAL, 0.9);
      g.ellipsoid(x(um + 4.62), y + 0.4, 3.2, 0.06, 0.24, 0.24, 14, 8);
      g.paint([0.2, 0.11, 0.07], M.METAL, 0.6);
      for (const [du, rr] of [[-3, 0.69], [-1.4, 0.62], [1.6, 0.48]]) { g.pushE(x(um + du), y + (du + 4) * 0.045, 3.2, 0, 0, Math.PI / 2); g.cyl(0, -0.16, 0, rr + 0.05, 0.32, 22); g.pop(); }
      g.paint([0.24, 0.13, 0.06], M.WOOD, 0.85);
      g.box(x(um - 1), S.y0 + 0.4, 3.2, 5, 0.5, 2.0);
      for (const du of [-2.8, 0.8]) for (const d of [2.0, 4.4]) { g.pushE(x(um + du), S.y0 + 0.65, d, Math.PI / 2, 0, 0); g.cyl(0, -0.15, 0, 0.65, 0.3, 18); g.pop(); }
      g.paint([0.1, 0.1, 0.1], M.METAL, 0.5);
      for (const [du, dy, d] of [[5.5, 0.3, 2.4], [6.2, 0.3, 2.5], [5.85, 0.3, 3.1], [5.85, 0.82, 2.65], [7.4, 0.3, 4.5], [-6.5, 0.3, 2]]) g.ellipsoid(x(um + du), S.y0 + dy, d, 0.32, 0.32, 0.32, 14, 10);
    });
    lamp(um - 4, S.y0 + 5, 0.9, 13, [1, 0.75, 0.45], 7);
    lamp(um + 6, S.y0 + 3, 1.2, 11, [0.65, 0.8, 1.0], 5);
  } else if (S.kind === 'carving') { // Bronze Age spirals pecked into a granite face
    chamber(g, F, S.u0, S.u1, S.y0, S.y1, S.d, [[[0.2, 0.18, 0.15], M.ROCK, 0.95], [[0.2, 0.17, 0.13], M.SOIL, 0.95], [[0.18, 0.15, 0.12], M.ROCK, 0.95], [[0.2, 0.18, 0.15], M.ROCK, 0.95]]);
    local((x) => {
      g.paint([0.42, 0.36, 0.29], M.GRANITE, 0.85);
      g.rbox(x(um), (S.y0 + S.y1) / 2, 5.4, 17, S.y1 - S.y0 - 1.4, 1.6, 0.5, 4);
      const face = 4.56;
      g.emit([1.0, 0.45, 0.14], 0.55, LG.ALWAYS);
      const spiral = (cu, cy, rr, turns, dir) => g.tube(Array.from({ length: 90 }, (_, i) => { const t = i / 89; const a = t * turns * TAU * dir; return [x(cu) + Math.cos(a) * rr * t, cy + Math.sin(a) * rr * t, face]; }), 0.085, 5, false);
      const cy = (S.y0 + S.y1) / 2;
      spiral(um - 5, cy + 1, 2.1, 3, 1);
      spiral(um - 1, cy - 1.2, 1.7, 2.6, -1);
      spiral(um + 3.4, cy + 1.2, 2.3, 3.2, 1);
      spiral(um + 6.4, cy - 1.8, 1.1, 2, -1);
      const meander = Array.from({ length: 36 }, (_, i) => [x(um - 7.4 + i * 0.43), S.y0 + 2.0 + (Math.floor(i / 2) % 2) * 0.55, face]);
      g.tube(meander, 0.07, 4, false);
      for (let i = 0; i < 40; i++) g.ellipsoid(x(um + r.range(-7.5, 7.5)), cy + r.range(-3, 3.4), face, 0.11, 0.11, 0.07, 7, 5);
    });
    lamp(um - 7, S.y0 + 1.5, 2.4, 13, [1, 0.55, 0.2], 7);
    lamp(um + 7, S.y1 - 2, 2.4, 13, [1, 0.55, 0.2], 5);
  }
}

// cavity meshes are two-sided so the mirrored faces never vanish
export function buildCuts(world) {
  for (let k = 0; k < 24; k++) {
    for (const side of [-1, 1]) {
      const holes = [[1055, 1445, SEA_FLOOR, 0]];
      if (ABERDEEN.has(k)) holes.push([2155, 2392, SEA_FLOOR * 0.4, 0]);
      holes.push([700, 1900, MTR_Y - 2.9, MTR_Y + 3.0], [962, 1538, ROAD_Y - 3.3, ROAD_Y + 3.3], [775, 885, MTR_Y - 2.9, MTR_Y + 6.2]);
      const S = SECRETS[k] && SECRETS[k].side === side ? SECRETS[k] : null;
      if (S) holes.splice(ABERDEEN.has(k) ? 2 : 1, 0, [S.u0, S.u1, S.y0, S.y1]);
      faceRibbon(world, k, side, holes);
      aquarium(world, k, side, 1055, 1445, SEA_FLOOR);
      if (ABERDEEN.has(k)) aquarium(world, k, side, 2155, 2392, SEA_FLOOR * 0.4);
      metro(world, k, side);
      roadTunnel(world, k, side);
      if (S) secret(world, k, S);
    }
    if (k === 0) { porcelainWreck(world, k, -1); porcelainWreck(world, k, 1); }
    if (k === 9) sunkenJunk(world, k, 1);
    rimCliff(world, k);
    underside(world, k);
  }
}
