// The city that every slice shares: terraces, streets, thousands of buildings with their clutter,
// the hills, the harbour edge, traffic and crowds, each at the density of its hour.
import { M, LG } from './matids.js';
import { D2R, clamp, lerp, smooth, rng, TAU, fbm2, ridged2, zipRows } from './math.js';
import { X, Z, P, polar, phiMax, groundHeight, ringRoads, ABERDEEN, LION, R_IN, R_OUT, SEA_FLOOR, peakHeight, TEMPLE_HALF } from './layout.js';
import { GAP_HALF } from './hours.js';
import { ACC, POSE, outfit } from './people.js';
import { plantTree } from './flora.js';
import { PICTO_NAMES } from './props.js';
import { lensPath, lensDistance } from './flight.js';

const SIN_H = Math.sin(7.5 * D2R), COS_H = Math.cos(7.5 * D2R);
const SIDEWALK = 3.5;
export const KERB = 0.14;

// signed distance of a point from the nearer cut face (positive = inside the slice)
export const faceDist = (x, z) => -Math.max(x * COS_H + z * SIN_H, -x * COS_H + z * SIN_H) - GAP_HALF;

// heading (for people and vehicles) of the clockwise tangent and the outward radial at phi
export const headTan = (phi) => Math.atan2(Math.cos(phi), Math.sin(phi));
export const headOut = (phi) => Math.atan2(Math.sin(phi), -Math.cos(phi));

// terrace levels on the island's slope
const STEPS = [622, 690, 734];

export const LANES = (k) => {
  const l = [];
  const add = (deg, w, r0, r1) => l.push({ phi: deg * D2R, w, r0, r1 });
  // island
  if (k !== 8) { add(-3.4, 7, 763, 1023); add(3.1, 7, 763, 1023); }
  else { add(-4.2, 7, 763, 1023); add(3.9, 7, 763, 1023); }
  if (k === 2) add(0.9, 8, 763, 812);
  if (k === 4) add(-2.2, 6.5, 590, 756);
  // kowloon
  const kTop = k === LION ? 1685 : 2050;
  if (k === 16) { add(0, 11, 1525, 1752); add(-3.6, 8, 1485, kTop); add(3.6, 8, 1485, kTop); }
  else if (k === 17) { add(0, 12.5, 1535, 1822); add(-3.7, 8, 1485, kTop); add(3.7, 8, 1485, kTop); }
  else { add(-3.3, 8, 1485, kTop); add(0.5, 7, 1485, kTop); add(3.9, 8, 1485, kTop); }
  return l;
};

// ---------------------------------------------------------------- strips and ground
function arcSteps(r, step = 7) { return Math.max(2, Math.ceil((2 * phiMax(r) * r) / step)); }

// flat annular strip between radii at height y, following both cut faces
export function arcStrip(b, r0, r1, y, margin = 0, phiLo = null, phiHi = null) {
  const n = arcSteps((r0 + r1) / 2);
  const at = (r, u) => {
    const pm = phiMax(r, margin);
    const lo = phiLo === null ? -pm : Math.max(-pm, phiLo), hi = phiHi === null ? pm : Math.min(pm, phiHi);
    const p = lerp(lo, hi, u);
    return [r * Math.sin(p), y, -r * Math.cos(p)];
  };
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n;
    b.quad(at(r0, u0), at(r0, u1), at(r1, u1), at(r1, u0));
  }
}
// vertical band along an arc; out = true faces away from the hub
export function arcWall(b, r, y0, y1, out = true, margin = 0, phiLo = null, phiHi = null) {
  const n = arcSteps(r);
  const pm = phiMax(r, margin);
  const lo = phiLo === null ? -pm : Math.max(-pm, phiLo), hi = phiHi === null ? pm : Math.min(pm, phiHi);
  for (let i = 0; i < n; i++) {
    const a = lerp(lo, hi, i / n), c = lerp(lo, hi, (i + 1) / n);
    const ax = X(r, a), az = Z(r, a), cx = X(r, c), cz = Z(r, c);
    if (out) b.quad([cx, y0, cz], [ax, y0, az], [ax, y1, az], [cx, y1, cz]);
    else b.quad([ax, y0, az], [cx, y0, cz], [cx, y1, cz], [ax, y1, az]);
  }
}
// strip along a radial lane
function radStrip(b, phi, w, r0, r1, y, off = 0) {
  const tx = Math.cos(phi), tz = Math.sin(phi);
  const p = (r, s) => [X(r, phi) + tx * s, y, Z(r, phi) + tz * s];
  b.quad(p(r0, off - w / 2), p(r0, off + w / 2), p(r1, off + w / 2), p(r1, off - w / 2));
}

function levelRanges(k) {
  // [r0, r1, height] of the flat ground
  const out = [[560, 622, 46], [622, 690, 28], [690, 734, 14], [734, 1038, 4], [1038, 1055, 3.2], [1445, 1478, 3.2]];
  if (k === LION) out.push([1478, 1700, 4]);
  else out.push([1478, 2092, 4]);
  if (ABERDEEN.has(k)) out.push([2092, 2155, 3.6]);
  if (k === 8) { // the temple court is cut down into the 14 m terrace
    out.splice(2, 1, [690, 734, 14, null, -TEMPLE_HALF], [690, 734, 14, TEMPLE_HALF, null], [690, 734, 4, -TEMPLE_HALF, TEMPLE_HALF]);
  }
  return out;
}

function ground(world, k) {
  const h = world.hours[k];
  const roads = ringRoads(k);
  const lanes = LANES(k);
  for (const [r0, r1, y, lo = null, hi = null] of levelRanges(k)) {
    // pavement base in slabs so that each chunk culls well
    for (let a = r0; a < r1; a += 95) {
      const b = Math.min(r1, a + 95);
      const g = world.solid(k, (a + b) / 2);
      const prom = a >= 1038 && b <= 1478 && (r0 === 1038 || r0 === 1445);
      g.paint(prom ? [0.42, 0.34, 0.3] : [0.3, 0.29, 0.27], M.PAVER, 0.8, prom ? 40 : 60);
      arcStrip(g, a, b, y, 0, lo, hi);
    }
  }
  if (k === 8) {
    const g = world.solid(k, 712);
    g.paint([0.36, 0.33, 0.28], M.GRANITE, 0.9, 90);
    arcWall(g, 690.05, 4, 14, true, 0, -TEMPLE_HALF, TEMPLE_HALF);
    for (const s of [-1, 1]) {
      const p = s * TEMPLE_HALF;
      const a = [X(690, p), 4, Z(690, p)], b = [X(734, p), 4, Z(734, p)];
      const a1 = [a[0], 14, a[2]], b1 = [b[0], 14, b[2]];
      if (s > 0) g.quad(a, b, b1, a1); else g.quad(b, a, a1, b1);
    }
  }
  // retaining walls between the terraces, with a rail on top
  for (const [r, hi, lo] of [[560, 46, 46], [622, 46, 28], [690, 28, 14], [734, 14, 4]]) {
    if (hi === lo) continue;
    const g = world.solid(k, r);
    const cut = k === 8 && r === 734;
    for (const [pa, pb] of cut ? [[null, -TEMPLE_HALF], [TEMPLE_HALF, null]] : [[null, null]]) {
      g.paint([0.36, 0.33, 0.28], M.GRANITE, 0.9, 90);
      arcWall(g, r + 0.05, lo, hi, true, 0, pa, pb);
      g.paint([0.45, 0.43, 0.4], M.CONCRETE, 0.8);
      arcStrip(g, r - 0.5, r + 0.25, hi + 0.35, 0, pa, pb);
      arcWall(g, r + 0.25, hi, hi + 0.35, true, 0, pa, pb);
    }
    const pm = phiMax(r, 1.5);
    for (let s = -pm * r; s < pm * r - 3; s += 3) {
      const phi = (s + 1.5) / r;
      if (cut && Math.abs(phi) < TEMPLE_HALF) continue;
      world.inst(k, 'rail', X(r - 0.2, phi), hi + 0.35, Z(r - 0.2, phi), -phi + Math.PI);
    }
  }
  // seawalls and the harbour edge
  for (const [r, out] of [[1055, true], [1445, false]]) {
    const g = world.solid(k, r);
    g.paint([0.3, 0.28, 0.25], M.GRANITE, 0.85, 120);
    arcWall(g, r, -9, 3.2, out);
    g.paint([0.5, 0.48, 0.44], M.GRANITE, 0.7);
    arcStrip(g, out ? r - 0.9 : r, out ? r : r + 0.9, 3.38);
    arcWall(g, out ? r - 0.9 : r + 0.9, 3.2, 3.38, !out);
    const pm = phiMax(r, 1.8);
    for (let s = -pm * r; s < pm * r - 3; s += 3) {
      const phi = (s + 1.5) / r;
      const rr = out ? r - 0.45 : r + 0.45;
      world.inst(k, 'rail', X(rr, phi), 3.38, Z(rr, phi), -phi + (out ? Math.PI : 0));
    }
    // fenders and the water-stain line
    g.paint([0.05, 0.05, 0.05], M.RUBBER, 0.8);
    for (let s = -pm * r + 4; s < pm * r - 4; s += 11) {
      const phi = s / r;
      const rr = r + (out ? 0.25 : -0.25);
      world.detail(k, r).paint([0.04, 0.04, 0.04], M.RUBBER, 0.8).tube([[X(rr, phi), 2.4, Z(rr, phi)], [X(rr, phi), -0.6, Z(rr, phi)]], 0.3, 8);
    }
  }
  if (ABERDEEN.has(k)) {
    const g = world.solid(k, 2155);
    g.paint([0.3, 0.28, 0.25], M.GRANITE, 0.85, 120);
    arcWall(g, 2155, -9, 3.6, true);
    g.paint([0.46, 0.44, 0.4], M.GRANITE, 0.75);
    arcStrip(g, 2154.1, 2155, 3.75);
  }

  // ring roads, kerbs, sidewalks and markings
  const all = [...roads.island, ...roads.kowloon.filter(([r]) => r < 2100 || ABERDEEN.has(k))];
  for (const [r, w] of all) {
    const y = groundHeight(k, r, 0);
    const g = world.solid(k, r);
    const d = world.detail(k, r);
    g.paint([0.086, 0.088, 0.093], M.ASPHALT, 0.82);
    arcStrip(g, r - w / 2, r + w / 2, y + 0.02);
    for (const s of [-1, 1]) {
      const a = r + s * (w / 2), b = r + s * (w / 2 + SIDEWALK);
      g.paint([0.34, 0.31, 0.29], M.PAVER, 0.75, 30);
      arcStrip(g, Math.min(a, b), Math.max(a, b), y + KERB);
      g.paint([0.46, 0.45, 0.43], M.CONCRETE, 0.8);
      arcWall(g, a, y, y + KERB, s < 0);
      // double yellow lines
      d.paint([0.78, 0.56, 0.05], M.MARKING, 0.6);
      arcStrip(d, a - s * 0.42, a - s * 0.3, y + 0.035);
      arcStrip(d, a - s * 0.22, a - s * 0.1, y + 0.035);
    }
    const pm = phiMax(r, 1);
    d.paint([0.75, 0.75, 0.72], M.MARKING, 0.55);
    for (let s = -pm * r; s < pm * r - 4; s += 7.5) {
      const p0 = s / r, p1 = (s + 3.6) / r;
      d.quad([X(r - 0.08, p0), y + 0.035, Z(r - 0.08, p0)], [X(r - 0.08, p1), y + 0.035, Z(r - 0.08, p1)], [X(r + 0.08, p1), y + 0.035, Z(r + 0.08, p1)], [X(r + 0.08, p0), y + 0.035, Z(r + 0.08, p0)]);
    }
    // zebra crossings beside each radial lane
    for (const lane of lanes) {
      if (r < lane.r0 - 12 || r > lane.r1 + 12) continue;
      const base = lane.phi + (lane.w / 2 + 2.4) / r;
      if (Math.abs(base) > phiMax(r, 5)) continue;
      d.paint([0.8, 0.8, 0.76], M.MARKING, 0.55);
      for (let s = -w / 2 + 0.5; s < w / 2 - 0.4; s += 1.15) radStrip(d, base, 3.2, r + s, r + s + 0.6, y + 0.04);
    }
  }
  // radial lanes
  for (const lane of lanes) {
    const levels = [[lane.r0, lane.r1]];
    for (const st of STEPS) {
      for (let i = levels.length - 1; i >= 0; i--) {
        const [a, b] = levels[i];
        if (st > a && st < b) levels.splice(i, 1, [a, st], [st, b]);
      }
    }
    const car = !(lane.w > 10) && lane.r0 > 760;
    for (const [a, b] of levels) {
      for (let s = a; s < b; s += 90) {
        const e = Math.min(b, s + 90);
        const y = groundHeight(k, (s + e) / 2, lane.phi);
        const g = world.solid(k, (s + e) / 2);
        // at 4 p.m. the lane through the square is closed to cars and paved like the rest of it
        if (k === 11 && s < 1038) g.paint([0.27, 0.25, 0.23], M.PAVER, 0.72, 30);
        else if (car) g.paint([0.09, 0.092, 0.097], M.ASPHALT, 0.82);
        else g.paint([0.2, 0.19, 0.18], M.PAVER, 0.7, 25);
        radStrip(g, lane.phi, lane.w - 2.4, s, e, y + 0.028);
        g.paint([0.34, 0.31, 0.29], M.PAVER, 0.75, 30);
        for (const side of [-1, 1]) radStrip(g, lane.phi, 1.2, s, e, y + 0.09, side * (lane.w / 2 - 0.6));
      }
    }
    // steps where a lane climbs a terrace
    for (const [st, hi, lo] of [[622, 46, 28], [690, 28, 14], [734, 14, 4]]) {
      if (st <= lane.r0 || st >= lane.r1) continue;
      const g = world.solid(k, st);
      g.paint([0.46, 0.43, 0.38], M.GRANITE, 0.85, 80);
      const n = Math.round((hi - lo) / 0.4);
      for (let i = 0; i < n; i++) {
        const y1 = hi - (i / n) * (hi - lo);
        const a = st + i * 0.55, b = a + 0.55;
        radStrip(g, lane.phi, lane.w - 1, a, b, y1 - (hi - lo) / n);
      }
    }
  }
  // tram line with overhead wires on the island's main street
  const y = 4.02;
  const t = world.detail(k, 820);
  for (const c of [817.4, 822.6]) for (const o of [-0.54, 0.54]) {
    t.paint([0.55, 0.56, 0.58], M.CHROME, 0.25);
    arcStrip(t, c + o - 0.045, c + o + 0.045, y + 0.025, 0.6);
    t.paint([0.1, 0.1, 0.1], M.METAL, 0.6);
    arcStrip(t, c + o - 0.12, c + o - 0.05, y + 0.012, 0.6);
  }
  const wire = world.detail(k, 820);
  const pm = phiMax(820, 2);
  // where the film flies along the line (7 and 8 a.m.) wires and poles stay out of the lens
  const lens = k === 2 || k === 3 ? lensPath(k, 12.5, 22) : null;
  const clear = (a, b, gap) => !lens || [0, 0.25, 0.5, 0.75, 1].every((u) => lensDistance(lens, lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)) > gap);
  for (const c of [817.4, 822.6]) {
    const n = lens ? 96 : 24;
    const at = (i) => { const p = lerp(-pm, pm, i / n); return [X(c, p), 10.0, Z(c, p)]; };
    let run = [at(0)];
    wire.paint([0.08, 0.08, 0.08], M.METAL, 0.6);
    for (let i = 1; i <= n; i++) {
      if (clear(at(i - 1), at(i), 6.5)) run.push(at(i));
      else { if (run.length > 1) wire.tube(run, 0.012, 3, false); run = [at(i)]; }
    }
    if (run.length > 1) wire.tube(run, 0.012, 3, false);
  }
  for (let s = -pm * 820 + 8; s < pm * 820 - 6; s += 26) {
    const p = s / 820;
    for (const rr of [810.2, 829.8]) {
      const foot = [X(rr, p), y, Z(rr, p)], top = [X(rr, p), 10.4, Z(rr, p)], mid = [X(820, p), 10.15, Z(820, p)];
      if (!clear(foot, top, 6.5) || !clear(top, mid, 5)) continue;
      wire.paint([0.16, 0.2, 0.18], M.METAL, 0.5).cyl(X(rr, p), y, Z(rr, p), 0.11, 6.6, 8, 0.07);
      wire.tube([[X(rr, p), 10.4, Z(rr, p)], [X(820, p), 10.15, Z(820, p)]], 0.012, 3, false);
    }
  }
}

// ---------------------------------------------------------------- terrain
function terrainPatch(world, k, r0, r1, dr, ds, colorFn, heightFn) {
  const band = 120;
  let prev = null;                          // last row of the band before: [x, y, z, nx, ny, nz, colour]
  for (let a = r0; a < r1 - 0.5; a += band) {
    const b = Math.min(r1, a + band);
    const t = world.terrain(k, (a + b) / 2);
    const nr = Math.max(1, Math.ceil((b - a) / dr));
    const nc = Math.max(2, Math.ceil((2 * phiMax(b) * b) / ds));
    const ids = [];
    let last = [];
    for (let i = 0; i <= nr; i++) {
      const r = lerp(a, b, i / nr);
      const pm = phiMax(r);
      const row = [];
      last = [];
      for (let j = 0; j <= nc; j++) {
        const phi = lerp(-pm, pm, j / nc);
        const x = X(r, phi), z = Z(r, phi);
        const h = heightFn(r, phi);
        const e = 2.0;
        const hx = heightFn(...polar(x + e, z)), hz = heightFn(...polar(x, z + e));
        const nx = -(hx - h) / e, nz = -(hz - h) / e;
        const l = Math.hypot(nx, 1, nz);
        t.cur.color = colorFn(r, phi, h, 1 - 1 / l);
        row.push(t.vert(x, h, z, nx / l, 1 / l, nz / l));
        last.push([x, h, z, nx / l, 1 / l, nz / l, t.cur.color]);
      }
      ids.push(row);
    }
    for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) {
      t.idx.push(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i][j], ids[i + 1][j + 1], ids[i + 1][j]);
    }
    if (prev) {                             // bands have different column counts: close the slivers between them
      const old = prev.map(([x, h, z, nx, ny, nz, color]) => { t.cur.color = color; return t.vert(x, h, z, nx, ny, nz); });
      zipRows(old.length - 1, nc, (i, j, two) => {
        const p = old[i], q = two === 'a' ? old[i + 1] : ids[0][j + 1], s = ids[0][j];
        t.idx.push(p, q, s, p, s, q);       // both windings: a sliver can face either way
      });
    }
    prev = last;
  }
}

function terrain(world, k) {
  const r = rng(1000 + k * 17);
  // the Peak
  const peakColor = (rr, phi, h, slope) => {
    const path = 1 - smooth(3.2, 6, Math.abs(rr - 345));
    const plaza = k === 13 ? Math.max((1 - smooth(20, 32, Math.abs(rr - 270))) * (1 - smooth(0.09, 0.13, Math.abs(phi))), 1 - smooth(20, 32, Math.hypot(X(rr, phi) - X(228, 0.045), Z(rr, phi) - Z(228, 0.045)))) : 0;
    return [clamp(1 - path - plaza), clamp(smooth(0.42, 0.62, slope) * 0.7 + plaza * 0.5), path * 0.4];
  };
  terrainPatch(world, k, R_IN, 560, 4.5, 4.5, peakColor, (rr, phi) => peakHeight(k, rr, phi));
  // the apex face where the slice ends toward the hub
  const g = world.solid(k, 90);
  g.paint([0.4, 0.3, 0.2], M.ROCK, 0.95);
  {
    const pm = phiMax(R_IN);
    g.quad([X(R_IN, -pm), -330, Z(R_IN, -pm)], [X(R_IN, pm), -330, Z(R_IN, pm)], [X(R_IN, pm), peakHeight(k, R_IN, pm), Z(R_IN, pm)], [X(R_IN, -pm), peakHeight(k, R_IN, -pm), Z(R_IN, -pm)]);
  }
  // forest on the Peak
  for (let rr = 100; rr < 556; rr += 7.2) {
    const pm = phiMax(rr, 3);
    for (let s = -pm * rr; s <= pm * rr; s += 7.2) {
      const px = s / rr + r.range(-2.5, 2.5) / rr, pr = rr + r.range(-2.8, 2.8);
      if (Math.abs(px) > phiMax(pr, 2.5)) continue;
      const w = peakColor(pr, px, 0, 0)[0];
      if (w < 0.9 || Math.abs(pr - 345) < 8.5) continue;
      const x = X(pr, px), z = Z(pr, px);
      const y = peakHeight(k, pr, px);
      if (world.isReserved(k, x, z, 3)) continue;
      const size = r.range(0.75, 1.35);
      if (world.ceiling(k, x, z, 4 * size) < y + 6 * size) continue;
      const tint = r.chance(0.06) ? [1.5, 1.3, 0.7] : [r.range(0.75, 1.25), r.range(0.8, 1.2), r.range(0.7, 1.2)];
      plantTree(world, k, 'hill', x, y - 0.8, z, size, r.range(0, TAU), tint);
    }
  }
  // Lugard Road rail and lamps
  {
    const rr = 349.6, pm = phiMax(rr, 1.5);
    for (let s = -pm * rr; s < pm * rr - 3; s += 3) {
      const phi = (s + 1.5) / rr;
      world.inst(k, 'rail', X(rr, phi), peakHeight(k, rr, phi), Z(rr, phi), -phi + Math.PI);
    }
    for (let s = -pm * rr + 6; s < pm * rr; s += 22) {
      const phi = s / rr;
      const y = peakHeight(k, 342, phi);
      world.inst(k, 'globelamp', X(341.8, phi), y, Z(341.8, phi), -phi + Math.PI);
      world.light(k, X(341.8, phi), y + 3.8, Z(341.8, phi), 14, [1, 0.72, 0.4], 3.5, LG.LAMP);
    }
  }
  // joggers on the Peak, thickest at dawn
  {
    const n = k === 1 ? 26 : Math.round(world.hours[k].crowd * 5);
    for (let i = 0; i < n; i++) {
      const rr = 345 + r.range(-2.2, 2.2);
      const phi = r.range(-phiMax(rr, 4), phiMax(rr, 4));
      const len = r.range(10, 30);
      const dir = phi > 0 ? -1 : 1;
      const o = outfit(r, 'casual');
      o.shirt = r.pick([[0.9, 0.2, 0.1], [0.1, 0.5, 0.85], [0.95, 0.85, 0.1], [0.92, 0.92, 0.92], [0.15, 0.75, 0.5]]);
      world.person(k, { x: X(rr, phi), y: peakHeight(k, rr, phi), z: Z(rr, phi), heading: headTan(phi) + (dir > 0 ? 0 : Math.PI), pose: k === 1 ? POSE.JOG : r.chance(0.5) ? POSE.JOG : POSE.WALK, ...o, acc: 0, path: [1, len, Math.max(1, Math.round(260 / (2 * len))), r()] });
    }
  }

  // the rim: New Territories hills (and Lion Rock)
  const rimStart = k === LION ? 1698 : ABERDEEN.has(k) ? 2155 : 2092;
  const hf = (rr, phi) => {
    if (rr > R_OUT) rr = R_OUT;
    return groundHeight(k, Math.max(rr, rimStart + 0.01), phi);
  };
  const rimColor = (rr, phi, h, slope) => {
    if (k === LION && rr > 1700) {
      const q = (phi - 4.6 * D2R) * rr;
      const head = smooth(1875, 1915, rr) * (1 - smooth(2035, 2075, rr));
      const bare = clamp(smooth(0.3, 0.55, slope) + head * smooth(60, 100, h) * (1 - smooth(60, 80, Math.abs(q))));
      const lawn = (1 - smooth(1840, 1900, rr)) * (1 - smooth(0.12, 0.25, slope)) * (h < 14 ? 1 : 0);
      return [clamp(1 - bare - lawn), bare, 0];
    }
    if (h < 1.5) return [0, 0.2, 0.8];
    return [rr > 2105 ? 1 : 0.2, smooth(0.45, 0.65, slope) * 0.8, 0];
  };
  terrainPatch(world, k, rimStart, R_OUT, 6, k === LION ? 5 : 8, rimColor, hf);
  // hill forest
  const spacing = 10.5;
  for (let rr = Math.max(rimStart + 6, ABERDEEN.has(k) ? 2400 : rimStart + 20); rr < R_OUT - 4; rr += spacing) {
    const pm = phiMax(rr, 4);
    for (let s = -pm * rr; s <= pm * rr; s += spacing) {
      const phi = s / rr + r.range(-4, 4) / rr, pr = rr + r.range(-4, 4);
      if (Math.abs(phi) > phiMax(pr, 3)) continue;
      const h = hf(pr, phi);
      if (h < 3) continue;
      const slope = Math.abs(hf(pr + 3, phi) - h) / 3;
      const col = rimColor(pr, phi, h, clamp(slope * 0.45));
      if (col[0] < 0.7 || slope > 1.3) continue;
      const x = X(pr, phi), z = Z(pr, phi);
      if (world.isReserved(k, x, z, 4)) continue;
      const size = r.range(0.8, 1.5);
      if (world.ceiling(k, x, z, 4 * size) < h + 6 * size) continue;
      plantTree(world, k, 'hill', x, h - 1, z, size, r.range(0, TAU), [r.range(0.7, 1.2), r.range(0.8, 1.15), r.range(0.7, 1.2)]);
    }
  }
}

// ---------------------------------------------------------------- buildings
// weathered mosaic tile and paint, not fresh crayon
const PASTEL = [[0.7, 0.65, 0.55], [0.66, 0.53, 0.48], [0.52, 0.62, 0.55], [0.53, 0.6, 0.66], [0.68, 0.54, 0.3], [0.76, 0.75, 0.71], [0.56, 0.35, 0.26], [0.52, 0.53, 0.52], [0.67, 0.62, 0.48], [0.44, 0.54, 0.57], [0.73, 0.68, 0.61], [0.6, 0.46, 0.42]];
const STONEC = [[0.55, 0.52, 0.47], [0.72, 0.68, 0.6], [0.35, 0.34, 0.33], [0.62, 0.44, 0.36], [0.8, 0.79, 0.76]];

const add2 = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s];
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len2 = (a) => Math.hypot(a[0], a[1]);
const nrm2 = (a) => { const l = len2(a) || 1; return [a[0] / l, a[1] / l]; };

// corners are [frontLeft, frontRight, backRight, backLeft]
export function wallsOf(c) {
  return [[c[0], c[1]], [c[1], c[2]], [c[2], c[3]], [c[3], c[0]]].map(([a, b]) => {
    const t = nrm2(sub2(b, a));
    return { a, b, len: len2(sub2(b, a)), t, n: [-t[1], t[0]] };
  });
}
export function insetQuad(c, [f, r, bk, l]) {
  const dirF = nrm2(sub2(c[1], c[0])), dirB = nrm2(sub2(c[2], c[3]));
  const dirL = nrm2(sub2(c[3], c[0])), dirR = nrm2(sub2(c[2], c[1]));
  return [
    add2(add2(c[0], dirF, l), dirL, f),
    add2(add2(c[1], dirF, -r), dirR, f),
    add2(add2(c[2], dirB, -r), dirR, -bk),
    add2(add2(c[3], dirB, l), dirL, -bk),
  ];
}
export const bil = (c, u, v) => { // u across (left→right), v front→back
  const a = add2(c[0], sub2(c[1], c[0]), u), b = add2(c[3], sub2(c[2], c[3]), u);
  return add2(a, sub2(b, a), v);
};
export function quadAt(r0, r1, phi, w) { // a rectangle w wide between radii r0 and r1, centred on phi
  const c = [Math.cos(phi), Math.sin(phi)], o = [Math.sin(phi), -Math.cos(phi)];
  const p = (r, s) => [o[0] * r + c[0] * s, o[1] * r + c[1] * s];
  return [p(r0, -w / 2), p(r0, w / 2), p(r1, w / 2), p(r1, -w / 2)];
}

// facade walls for one storey stack
export function shell(world, k, corners, y0, y1, o) {
  const rc = polar(...bil(corners, 0.5, 0.5))[0];
  const f = world.facade(k, rc);
  const walls = wallsOf(corners);
  walls.forEach((w, i) => {
    if (o.skip && o.skip.includes(i)) return;
    const cut = o.cut && o.cut.includes(i);
    const bays = Math.max(1, Math.round(w.len / o.bayW));
    f.color(o.color);
    f.cur.f0 = [cut ? 5 : o.style, o.floorH, w.len / bays, o.seed];
    f.cur.f1 = [o.winW ?? 0.6, o.winH ?? 0.55, o.tint ?? 0, o.usage ?? 0];
    f.cur.f2 = [w.len, y1 - y0, o.groundH ?? 0, o.extra ?? 0];
    f.wall(w.a[0], w.a[1], w.b[0], w.b[1], y0, y1);
  });
  return walls;
}

export function roof(world, k, corners, y, color = [0.3, 0.29, 0.27], parapet = 1.0, wallColor = null) {
  const rc = polar(...bil(corners, 0.5, 0.5))[0];
  const g = world.solid(k, rc);
  g.paint(color, M.ROOFDECK, 0.85);
  g.poly(corners, y, true);
  if (parapet <= 0) return;
  g.paint(wallColor || [0.6, 0.58, 0.54], M.CONCRETE, 0.85);
  for (const w of wallsOf(corners)) {
    const i0 = add2(w.a, w.n, -0.22), i1 = add2(w.b, w.n, -0.22);
    g.quad([w.a[0], y, w.a[1]], [w.b[0], y, w.b[1]], [w.b[0], y + parapet, w.b[1]], [w.a[0], y + parapet, w.a[1]]);
    g.quad([i1[0], y, i1[1]], [i0[0], y, i0[1]], [i0[0], y + parapet, i0[1]], [i1[0], y + parapet, i1[1]]);
    g.quad([w.a[0], y + parapet, w.a[1]], [w.b[0], y + parapet, w.b[1]], [i1[0], y + parapet, i1[1]], [i0[0], y + parapet, i0[1]]);
  }
}

// lift motor rooms, stair heads and tanks big enough to break the skyline from far away
function roofCore(world, k, corners, y, color, r) {
  const w = len2(sub2(corners[1], corners[0])), d = len2(sub2(corners[3], corners[0]));
  if (w < 7 || d < 7) return;
  const g = world.solid(k, polar(...bil(corners, 0.5, 0.5))[0]);
  const ry = Math.atan2(...nrm2(sub2(corners[0], corners[3])));
  const n = r.int(1, 3);
  for (let i = 0; i < n; i++) {
    const p = bil(corners, r.range(0.24, 0.76), r.range(0.24, 0.76));
    const sx = Math.min(w * 0.42, r.range(2.4, 6.5)), sz = Math.min(d * 0.42, r.range(2.4, 6.5)), h = i === 0 ? r.range(3, 5.5) : r.range(1.4, 3);
    g.push(p[0], y, p[1], ry);
    g.paint(i === 2 ? [0.5, 0.5, 0.5] : color, M.CONCRETE, 0.85);
    g.box(0, h / 2, 0, sx, h, sz, 'b');
    g.paint([0.42, 0.4, 0.37], M.CONCRETE, 0.9);
    g.box(0, h + 0.12, 0, sx + 0.35, 0.24, sz + 0.35);
    if (r.chance(0.5)) { g.paint([0.22, 0.2, 0.18], M.METAL, 0.6); g.box(r.range(-1, 1), h + 0.9, r.range(-1, 1), 0.12, 1.4, 0.12); g.box(0, h + 1.5, 0, sx * 0.7, 0.08, 0.08); }
    g.pop();
  }
}

// Hong Kong roofs are never bare: condenser banks, drying lines, pots, crates, small tanks, pipe runs.
// Its own random stream, so adding to a roof never moves a building.
function roofLife(world, k, corners, y, kind) {
  const w = len2(sub2(corners[1], corners[0])), d = len2(sub2(corners[3], corners[0]));
  const c = bil(corners, 0.5, 0.5);
  const q = rng((Math.floor(Math.abs(c[0] * 73.1 + c[1] * 37.7 + y * 11.3)) % 1000003) + k * 1009 + 5);
  const ry = Math.atan2(...nrm2(sub2(corners[0], corners[3])));
  const put = (name, u, v, s, lift = 0, turn = 0) => {
    const p = bil(corners, u, v);
    world.inst(k, name, p[0], y + lift, p[1], ry + turn, s);
  };
  const nu = Math.max(1, Math.min(6, Math.round(w / 5.2))), nv = Math.max(1, Math.min(6, Math.round(d / 5.2)));
  const bits = nu * nv;
  const low = kind === 'low';
  // one jittered cell at a time, so no corner of a big roof is left bare
  for (let i = 0; i < bits && kind !== 'pipes' && Math.min(w, d) > 3.5; i++) {
    if (q() > 0.72) continue;
    const u = Math.min(0.9, Math.max(0.1, ((i % nu) + q.range(0.2, 0.8)) / nu));
    const v = Math.min(0.9, Math.max(0.1, (Math.floor(i / nu) + q.range(0.2, 0.8)) / nv));
    const turn = (q.int(0, 3) * Math.PI) / 2;
    // under the flight path only things you could step over
    const roll = low ? q.pick([0.1, 0.1, 0.4, 0.75]) : q();
    if (roll < 0.34) {
      const n = q.int(2, 4), s = low ? q.range(0.9, 1.15) : q.range(1.1, 1.5);
      for (let j = 0; j < n; j++) put('ac', Math.min(0.92, u + (j * 0.95 * s) / w), v, s, 0.5 * s);
    } else if (roll < 0.54) put('plants', u, v, q.range(0.9, 1.5), 0, turn);
    else if (roll < 0.7) put(kind === 'office' ? 'ac' : 'laundry' + q.int(0, 2), u, v, kind === 'office' ? 1.4 : 1, kind === 'office' ? 0.7 : 1.7, turn);
    else if (roll < 0.82) put('crates', u, v, q.range(0.6, 1.0), 0, turn);
    else if (roll < 0.92) put('watertank', u, v, q.range(0.34, 0.55), 0, turn);
    else put(kind === 'office' ? 'chiller' : 'table', u, v, kind === 'office' ? 0.6 : 1, 0, turn);
  }
  if (bits < 2) return;
  const det = world.detail(k, polar(...c)[0]);
  det.paint(q.pick([[0.42, 0.44, 0.45], [0.5, 0.34, 0.2], [0.22, 0.36, 0.34]]), M.METAL, 0.5);
  for (let i = q.int(1, 3); i > 0; i--) {
    const v = q.range(0.12, 0.88), a = bil(corners, q.range(0.06, 0.3), v), b = bil(corners, q.range(0.6, 0.94), v);
    det.tube([[a[0], y + 0.18, a[1]], [b[0], y + 0.18, b[1]]], q.range(0.07, 0.13), 6);
  }
  if (!low && kind !== 'pipes' && q.chance(0.4)) { // a lamp left burning over a stair door
    const p = bil(corners, q.range(0.2, 0.8), q.range(0.2, 0.8));
    det.paint([0.3, 0.3, 0.3], M.METAL, 0.5).cyl(p[0], y, p[1], 0.05, 2.2, 5);
    det.emit(q.chance(0.7) ? [1, 0.74, 0.42] : [0.75, 0.9, 1.0], 5, LG.NIGHT).ellipsoid(p[0], y + 2.3, p[1], 0.13, 0.13, 0.13, 7, 5);
  }
}

function roofClutter(world, k, corners, y, r, kind, life = true) {
  const w = len2(sub2(corners[1], corners[0])), d = len2(sub2(corners[3], corners[0]));
  const ry = Math.atan2(...nrm2(sub2(corners[0], corners[3])));
  const place = (name, u, v, s = 1, color = null, lift = 0) => {
    const p = bil(corners, u, v);
    world.inst(k, name, p[0], y + lift, p[1], ry + (r.int(0, 3) * Math.PI) / 2, s, color);
  };
  if (w < 6 || d < 6) return;
  if (life) roofLife(world, k, corners, y, kind);
  if (kind === 'office') {
    const n = Math.max(1, Math.floor((w * d) / 220));
    for (let i = 0; i < Math.min(n, 6); i++) place('chiller', r.range(0.18, 0.82), r.range(0.18, 0.82), r.range(0.7, 1.15));
    place('roofshed', 0.5, 0.6, Math.min(2.2, w / 9), [0.7, 0.7, 0.68]);
    if (r.chance(0.5)) place('antenna', r.range(0.3, 0.7), r.range(0.3, 0.7), r.range(1.2, 2.6));
    const p = bil(corners, r.range(0.1, 0.9), r.range(0.1, 0.9));
    const det = world.detail(k, polar(...p)[0]);
    det.emit([1, 0.1, 0.06], 5, LG.NIGHT).ellipsoid(p[0], y + 3.4, p[1], 0.22, 0.22, 0.22, 8, 6);
    det.paint([0.3, 0.3, 0.3], M.METAL, 0.5).cyl(p[0], y, p[1], 0.07, 3.3, 5);
  } else {
    if (r.chance(0.75)) place('watertank', r.range(0.2, 0.8), r.range(0.2, 0.8), r.range(0.6, 1));
    if (r.chance(0.65)) place('roofshed', r.range(0.25, 0.75), r.range(0.25, 0.75), r.range(0.7, 1.1), r.pick(PASTEL));
    for (let i = r.int(1, 3); i > 0; i--) place('antenna', r.range(0.1, 0.9), r.range(0.1, 0.9), r.range(0.6, 1.1));
    if (r.chance(0.5)) place('sunbed_cloth', r.range(0.3, 0.7), r.range(0.3, 0.7), 1, null, 1.7);
    if (r.chance(0.5)) place('plants', r.range(0.2, 0.8), r.range(0.1, 0.2), r.range(0.8, 1.4));
    if (r.chance(0.3)) place('chiller', r.range(0.25, 0.75), r.range(0.25, 0.75), 0.55);
  }
}

// everything that hangs off a street-facing wall
export function dressWall(world, k, wall, y0, height, floorH, groundH, r, o = {}) {
  const { a, t, n, len } = wall;
  const ry = Math.atan2(n[0], n[1]);
  const at = (u, off) => [a[0] + t[0] * u + n[0] * off, a[1] + t[1] * u + n[1] * off];
  const bays = Math.max(1, Math.round(len / o.bayW));
  const bw = len / bays;
  const floors = Math.max(0, Math.floor((height - groundH) / floorH));
  const clutter = o.clutter ?? 1;
  // air conditioners, laundry, cages, plants on the upper floors
  const top = Math.min(floors, 9);
  for (let j = 0; j < top; j++) {
    const vy = y0 + groundH + j * floorH;
    for (let i = 0; i < bays; i++) {
      const u = (i + 0.5) * bw;
      const roll = r();
      if (roll < 0.2 * clutter) { const p = at(u + r.range(-0.4, 0.4), 0); world.inst(k, 'ac', p[0], vy + 0.45, p[1], ry); }
      else if (roll < 0.27 * clutter) { const p = at(u, 0); world.inst(k, 'windowac', p[0], vy + floorH * 0.42, p[1], ry); }
      else if (roll < 0.355 * clutter) { const p = at(u, 0.02); world.inst(k, 'laundry' + r.int(0, 2), p[0], vy + floorH * 0.78, p[1], ry); }
      else if (roll < 0.43 * clutter) { const p = at(u, 0); world.inst(k, 'cage', p[0], vy + floorH * 0.24, p[1], ry); }
    }
  }
  // balconies as slabs with railings
  if (o.balconies) {
    const det = world.detail(k, polar(...at(len / 2, 0))[0]);
    for (let j = 0; j < Math.min(floors, 8); j++) {
      const vy = y0 + groundH + j * floorH;
      const p0 = at(0.3, 0), p1 = at(len - 0.3, 0), q0 = at(0.3, 0.85), q1 = at(len - 0.3, 0.85);
      det.paint(o.trim || [0.7, 0.68, 0.62], M.CONCRETE, 0.85);
      det.quad([q0[0], vy, q0[1]], [q1[0], vy, q1[1]], [p1[0], vy, p1[1]], [p0[0], vy, p0[1]]);
      det.quad([p0[0], vy + 0.1, p0[1]], [p1[0], vy + 0.1, p1[1]], [q1[0], vy + 0.1, q1[1]], [q0[0], vy + 0.1, q0[1]]);
      det.quad([q0[0], vy - 0.08, q0[1]], [q1[0], vy - 0.08, q1[1]], [q1[0], vy + 0.1, q1[1]], [q0[0], vy + 0.1, q0[1]]);
      det.paint([0.3, 0.33, 0.34], M.METAL, 0.45);
      det.tube([[p0[0], vy + 1.0, p0[1]], [q0[0], vy + 1.0, q0[1]], [q1[0], vy + 1.0, q1[1]], [p1[0], vy + 1.0, p1[1]]], 0.028, 4, false);
      for (let u = 0.3; u <= len - 0.3; u += 0.42) { const q = at(u, 0.85); det.box(q[0], vy + 0.55, q[1], 0.03, 0.9, 0.03, 'tb'); }
      if (r.chance(0.5)) { const p = at(r.range(1.2, Math.max(1.3, len - 1.2)), 0.45); world.inst(k, 'plants', p[0], vy + 0.1, p[1], ry, 0.8); }
    }
  }
  // drain pipes
  {
    const det = world.detail(k, polar(...at(len / 2, 0))[0]);
    det.paint([0.35, 0.33, 0.3], M.PLASTIC, 0.6);
    for (let u = 0.25; u < len; u += r.range(5, 11)) {
      const p = at(u, 0.1);
      det.cyl(p[0], y0 + groundH - 0.4, p[1], 0.055, height - groundH, 6);
    }
  }
  if (groundH < 1) return;
  // ground floor: awnings, shop signs, lanterns, goods spilling onto the pavement
  const shops = Math.max(1, Math.floor(len / 4.2));
  const sw = len / shops;
  for (let i = 0; i < shops; i++) {
    const u = (i + 0.5) * sw;
    if (r.chance(o.awnings ?? 0.55)) {
      const p = at(u, 0.04);
      world.inst(k, 'awning', p[0], y0 + groundH - 0.72, p[1], ry, [Math.min(1.1, sw / 3.8), 1, r.range(0.7, 1.05)], r.pick([[0.65, 0.07, 0.04], [0.04, 0.3, 0.2], [0.05, 0.15, 0.45], [0.82, 0.5, 0.05], [0.4, 0.38, 0.36]]));
    }
    const signs = o.signs ?? 0.35;
    if (r.chance(signs)) {
      const p = at(u + r.range(-1.2, 1.2), 0);
      const name = r.chance(0.3) ? 'neonbar' + r.int(0, 2) : 'neon_' + r.pick(PICTO_NAMES);
      const s = r.range(0.85, 1.25);
      const sy = y0 + groundH + r.range(0.3, Math.max(0.4, Math.min(height - groundH - 3, 5.5)));
      world.inst(k, name, p[0], sy, p[1], ry, s);
      if (world.hours[k].neon > 0.05 && r.chance(0.6)) {
        const q = at(u, 1.4 * s);
        const c = r.pick([[1, 0.16, 0.2], [1, 0.2, 0.6], [0.1, 0.8, 1], [0.2, 1, 0.5], [1, 0.6, 0.1], [0.6, 0.3, 1]]);
        world.light(k, q[0], sy, q[1], 13, c, 3.2, LG.NEON, null, -2, false);
      }
    }
    if (r.chance(0.2)) { const p = at(u, 0.12); world.inst(k, 'neonflat_' + r.pick(PICTO_NAMES), p[0], y0 + groundH - 0.1, p[1], ry, 0.65); }
    if (r.chance(o.lanterns ?? 0.07)) for (const du of [-1.2, 1.2]) { const p = at(u + du, 0.5); world.inst(k, 'lantern', p[0], y0 + groundH - 0.55, p[1], ry, 0.8); }
    const goods = r();
    if (goods < (o.goods ?? 0.3)) {
      const p = at(u, 0.75);
      const g = r.pick(['crates', 'driedgoods', 'plants', 'ricesacks', 'crates', 'geese', 'driedgoods']);
      world.inst(k, g, p[0], y0 + KERB, p[1], ry, 0.85);
    }
    if (world.hours[k].shop > 0.5 && r.chance(0.5)) {
      const p = at(u, 0.9);
      world.light(k, p[0], y0 + 2.6, p[1], 9, r.chance(0.65) ? [1, 0.72, 0.42] : [0.85, 0.93, 1], 2.2, LG.SHOP, null, -2, false);
    }
  }
  if (r.chance(0.1)) { const p = at(r.range(0.5, len - 0.5), 0.3); world.inst(k, 'shrine', p[0], y0 + KERB, p[1], ry); }
}

// one building from a footprint
function building(world, k, corners, y0, height, type, r, cut, street) {
  const seed = r();
  const centre = bil(corners, 0.5, 0.5);
  const rc = polar(...centre)[0];
  world.solidBox(k, centre[0], centre[1], len2(sub2(corners[1], corners[0])) / 2, len2(sub2(corners[3], corners[0])) / 2, Math.atan2(...nrm2(sub2(corners[0], corners[3]))), y0 + height);
  if (type === 'office') {
    const podH = Math.min(height, r.range(10, 17));
    const stone = r.pick(STONEC);
    shell(world, k, corners, y0, y0 + podH, { style: 6, floorH: 4.4, bayW: 4.5, color: stone, seed, usage: 0, groundH: 5, cut });
    roof(world, k, corners, y0 + podH, [0.35, 0.34, 0.32], 1.1, stone);
    for (const i of street) dressWall(world, k, wallsOf(corners)[i], y0, podH, 4.4, 5, r, { bayW: 4.5, clutter: 0, signs: 0.1, awnings: 0.2, goods: 0.06, lanterns: 0.02 });
    roofLife(world, k, corners, y0 + podH, 'office');
    if (height - podH < 8) return;
    const m = r.range(1.2, 4.5);
    const tower = insetQuad(corners, [cut.includes(0) ? 0 : m, cut.includes(1) ? 0 : m, cut.includes(2) ? 0 : m, cut.includes(3) ? 0 : m]);
    const style = r.chance(0.68) ? 0 : r.chance(0.6) ? 1 : 2;
    const color = style === 2 ? r.pick(PASTEL) : r.pick(STONEC);
    const o = { style, floorH: r.range(3.7, 4.2), bayW: style === 0 ? r.pick([1.5, 1.8, 2.6]) : r.range(2.2, 3.2), color, seed: r(), usage: 0, tint: r.pick([0, 0, 1, 1, 2, 3]), winW: 0.72, winH: 0.56, cut, extra: r.chance(0.22) ? r.pick([2, 2, 3, 4]) : 0 };
    const split = height > 80 && r.chance(0.55) ? podH + (height - podH) * r.range(0.66, 0.86) : height;
    shell(world, k, tower, y0 + podH, y0 + split, { ...o, extra: split < height ? 0 : o.extra });
    roof(world, k, tower, y0 + split, [0.3, 0.3, 0.3], 1.4, color);
    if (split < height) {
      const m2 = r.range(1.5, 3.5);
      const crownQ = insetQuad(tower, [m2, cut.includes(1) ? 0 : m2, m2, cut.includes(3) ? 0 : m2]);
      shell(world, k, crownQ, y0 + split, y0 + height, { ...o, seed: r() });
      roof(world, k, crownQ, y0 + height, [0.3, 0.3, 0.3], 1.4, color);
      roofClutter(world, k, crownQ, y0 + height, r, 'office');
    } else { roofCore(world, k, tower, y0 + height, color, r); roofClutter(world, k, tower, y0 + height, r, 'office'); }
    // vertical fins on some stone towers
    if (style !== 0 && r.chance(0.5)) {
      const det = world.solid(k, rc);
      det.paint(color, M.CONCRETE, 0.7);
      for (const w of wallsOf(tower)) {
        for (let u = 0; u <= w.len; u += 4.8) {
          const p = add2(add2(w.a, w.t, u), w.n, 0.18);
          det.box(p[0], y0 + podH + (split - podH) / 2, p[1], 0.36, split - podH, 0.36, 'tb');
        }
      }
    }
    return;
  }
  if (type === 'resi') {
    const color = r.pick(PASTEL);
    const trim = r.pick(PASTEL);
    const o = { style: 3, floorH: 3.0, bayW: r.range(3.0, 3.6), color, seed, usage: 1, groundH: 4.2, winW: 0.82, winH: 0.52, cut };
    shell(world, k, corners, y0, y0 + height, o);
    roof(world, k, corners, y0 + height, r.pick([[0.4, 0.38, 0.35], [0.46, 0.43, 0.38], [0.36, 0.24, 0.18]]), 1.2, trim);
    roofCore(world, k, corners, y0 + height, trim, r);
    // projecting bay fins give the pencil towers their ribbed shape
    const g = world.solid(k, rc);
    g.paint(trim, M.TILE, 0.7);
    for (const w of wallsOf(corners)) {
      for (let u = 0; u <= w.len + 0.1; u += w.len / 2) {
        const p = add2(add2(w.a, w.t, Math.min(w.len, u)), w.n, 0.12);
        g.box(p[0], y0 + 4.2 + (height - 4.2) / 2, p[1], 0.5, height - 4.2, 0.5, 'b');
      }
    }
    roofClutter(world, k, corners, y0 + height, r, 'resi');
    roofClutter(world, k, corners, y0 + height, r, 'resi', false);
    for (const i of street) dressWall(world, k, wallsOf(corners)[i], y0, height, 3.0, 4.2, r, { bayW: o.bayW, clutter: 0.8 });
    return;
  }
  if (type === 'colonial') {
    const color = r.pick([[0.88, 0.8, 0.6], [0.9, 0.87, 0.78], [0.82, 0.62, 0.45]]);
    shell(world, k, corners, y0, y0 + height, { style: 8, floorH: 4.0, bayW: 2.8, color, seed, usage: 2, winW: 0.52, winH: 0.68, cut });
    roof(world, k, corners, y0 + height, [0.5, 0.22, 0.13], 1.1, [0.92, 0.9, 0.84]);
    roofLife(world, k, corners, y0 + height, 'low');
    const g = world.solid(k, rc);
    g.paint([0.92, 0.9, 0.84], M.STONE, 0.7);
    for (const w of wallsOf(corners)) {
      for (let f = 1; f * 4 < height + 1; f++) {
        const y = y0 + f * 4;
        const a = add2(w.a, w.n, 0.3), b = add2(w.b, w.n, 0.3);
        g.quad([a[0], y - 0.3, a[1]], [b[0], y - 0.3, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]);
        g.quad([a[0], y, a[1]], [b[0], y, b[1]], [w.b[0], y, w.b[1]], [w.a[0], y, w.a[1]]);
      }
    }
    return;
  }
  // tenement (tong lau): the heart of the street
  const color = r.pick(PASTEL);
  const floorH = r.range(3.0, 3.3);
  const floors = Math.max(2, Math.floor((height - 4.2) / floorH));
  const h = 4.2 + floors * floorH;
  const style = r.chance(0.72) ? 2 : 3;
  const bayW = r.range(2.0, 2.9);
  shell(world, k, corners, y0, y0 + h, { style, floorH, bayW, color, seed, usage: 1, groundH: 4.2, winW: r.range(0.58, 0.78), winH: r.range(0.46, 0.6), cut, extra: r.chance(0.35) ? 1 : 0 });
  roof(world, k, corners, y0 + h, r.pick([[0.4, 0.38, 0.35], [0.34, 0.33, 0.31], [0.46, 0.43, 0.38], [0.38, 0.22, 0.16], [0.24, 0.31, 0.28]]), 1.15, color);
  roofCore(world, k, corners, y0 + h, color, r);
  roofClutter(world, k, corners, y0 + h, r, 'resi');
  const balconies = r.chance(0.22);
  for (const i of street) {
    dressWall(world, k, wallsOf(corners)[i], y0, h, floorH, 4.2, r, { bayW, clutter: balconies ? 0.5 : 1, balconies: balconies && i !== 1 && i !== 3, trim: color, signs: o2.signs(k, polar(...centre)), goods: 0.34 });
  }
  if (cut.length === 0 && r.chance(0.5)) {
    const g = world.solid(k, rc);
    g.paint(color, M.TILE, 0.75);
    for (const w of wallsOf(corners)) {
      // a chamfered pier at every corner
      g.box(w.a[0], y0 + h / 2 + 2.1, w.a[1], 0.34, h - 4.2, 0.34, 'b');
    }
  }
}
const o2 = {
  signs: (k, [r, phi]) => {
    if (k === 17 && r > 1530 && r < 1830 && Math.abs(phi) < 2.5 * D2R) return 1.0;
    if (k === 16 && r > 1520 && r < 1760 && Math.abs(phi) < 2.5 * D2R) return 0.75;
    return r > 1480 ? 0.34 : 0.14;
  },
};

// what stands at a given place
function pickType(k, rr, r) {
  if (rr < 760) return r.chance(0.82) ? 'resi' : r.chance(0.4) ? 'colonial' : 'tenement';
  if (rr < 1040) {
    const central = k >= 2 && k <= 8 ? 0.8 : k >= 9 && k <= 16 ? 0.62 : 0.38;
    if (r() < central) return 'office';
    return r.chance(0.7) ? 'tenement' : r.chance(0.5) ? 'resi' : 'colonial';
  }
  if (rr < 1530) return r.chance(0.55) ? 'office' : r.chance(0.5) ? 'colonial' : 'tenement';
  const v = r();
  return v < 0.74 ? 'tenement' : v < 0.9 ? 'resi' : v < 0.97 ? 'office' : 'colonial';
}
function pickHeight(k, rr, type, r) {
  if (type === 'colonial') return r.range(9, 15);
  if (rr < 760) return type === 'resi' ? r.range(32, 96) * (rr < 640 ? 0.9 : 1) : r.range(14, 24);
  if (rr < 1040) {
    if (type === 'office') return r.chance(0.18) ? r.range(150, 225) : r.range(58, 150);
    return type === 'resi' ? r.range(45, 90) : r.range(18, 38);
  }
  if (rr < 1530) return type === 'office' ? r.range(24, 62) : r.range(12, 24);
  if (type === 'office') return r.range(38, 105);
  if (type === 'resi') return r.range(32, 68);
  return rr > 1990 ? r.range(12, 22) : r.range(16, 34);
}

function blockBands(k) {
  const bands = [];
  const roads = ringRoads(k);
  const list = [...roads.island, ...roads.kowloon.filter(([r]) => r < 2100 || ABERDEEN.has(k))];
  for (let i = 0; i < list.length; i++) {
    const [r, w] = list[i];
    const next = list[i + 1];
    if (!next || (r < 1100 && next[0] > 1400)) continue;
    let a = r + w / 2 + SIDEWALK, b = next[0] - next[1] / 2 - SIDEWALK;
    if (k === LION && a > 1690) continue;
    const cuts = STEPS.filter((s) => s > a - 2 && s < b + 2);
    let lo = a;
    for (const s of cuts) {
      if (s - 2.5 - lo > 8) bands.push([lo, s - 2.5]);
      lo = s + 2.5;
    }
    if (b - lo > 8) bands.push([lo, b]);
  }
  bands.push([564, 577]);
  if (!ABERDEEN.has(k) && k !== LION) bands.push([2068.5, 2090]);
  return bands;
}

function lotCeiling(world, k, corners) {
  let c = Infinity;
  const nu = Math.max(1, Math.ceil(len2(sub2(corners[1], corners[0])) / 6));
  const nv = Math.max(1, Math.ceil(len2(sub2(corners[3], corners[0])) / 6));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const p = bil(corners, i / nu, j / nv);
    c = Math.min(c, world.ceiling(k, p[0], p[1], 3.5));
  }
  return c;
}
function lotReserved(world, k, corners) {
  for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) {
    const p = bil(corners, i / 3, j / 3);
    if (world.isReserved(k, p[0], p[1], 2)) return true;
  }
  return false;
}

// a single or double storey of shops, where a taller block would stand in the camera's way
function lowBlock(world, k, corners, y0, r, cut, street) {
  let room = Infinity;
  const nu = Math.max(1, Math.ceil(len2(sub2(corners[1], corners[0])) / 2.5));
  const nv = Math.max(1, Math.ceil(len2(sub2(corners[3], corners[0])) / 2.5));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const p = bil(corners, i / nu, j / nv);
    room = Math.min(room, world.headroom(k, p[0], p[1]) - y0);
  }
  const h = room >= 8.0 ? 7.4 : room >= 4.9 ? 4.4 : 0;
  if (!h) return false;
  const color = r.pick(PASTEL);
  shell(world, k, corners, y0, y0 + h, { style: 2, floorH: 3.1, bayW: r.range(2.0, 2.8), color, seed: r(), usage: 1, groundH: 4.2, winW: 0.66, winH: 0.52, cut });
  roof(world, k, corners, y0 + h, r.pick([[0.4, 0.38, 0.35], [0.34, 0.33, 0.31], [0.38, 0.22, 0.16], [0.24, 0.31, 0.28]]), Math.min(0.9, room - h - 0.1), color);
  if (room - h > 3.2) roofClutter(world, k, corners, y0 + h, r, 'resi');
  else roofLife(world, k, corners, y0 + h, room - h > 1.7 ? 'low' : 'pipes');
  for (const i of street) dressWall(world, k, wallsOf(corners)[i], y0, h, 3.1, 4.2, r, { bayW: 2.4, clutter: 0.7, signs: Math.min(0.5, o2.signs(k, polar(...bil(corners, 0.5, 0.5)))), goods: 0.45, awnings: 0.6 });
  const c = bil(corners, 0.5, 0.5);
  world.solidBox(k, c[0], c[1], len2(sub2(corners[1], corners[0])) / 2, len2(sub2(corners[3], corners[0])) / 2, Math.atan2(...nrm2(sub2(corners[0], corners[3]))), y0 + h);
  return true;
}

// a small square: market rows, tables under lamps and aisles to walk, never a bare slab
function pocketSquare(world, k, corners, y, r) {
  const U = sub2(corners[1], corners[0]), V = sub2(corners[3], corners[0]);
  const w = len2(U), d = len2(V);
  if (w < 3 || d < 3) return;
  const H = world.hours[k];
  const night = H.lamps > 0.5;
  const open = H.shop > 0.18 || H.dayness > 0.5; // after the small hours the stalls are sheeted over
  const crowd = H.crowd;
  const ry = Math.atan2(-U[1], U[0]);
  const along = Math.atan2(U[0] / w, U[1] / w);
  const room = (p) => (world.isReserved(k, p[0], p[1], 1.4) ? 0 : world.headroom(k, p[0], p[1]) - y);
  const g = world.detail(k, Math.hypot(corners[0][0], corners[0][1]));
  const up = U[1] * V[0] - U[0] * V[1] > 0;
  const decal = (u0, u1, v0, v1, col, mat, lift) => {
    const q = [bil(corners, u0, v0), bil(corners, u1, v0), bil(corners, u1, v1), bil(corners, u0, v1)].map((p) => [p[0], y + lift, p[1]]);
    g.paint(col, mat, 0.7);
    if (up) g.quad(q[0], q[1], q[2], q[3]); else g.quad(q[0], q[3], q[2], q[1]);
  };
  const STALLS = ['stall_veg', 'stall_fish', 'driedgoods', 'stall_veg', 'foodcart', 'stall_butcher', 'crabs', 'waffle'];
  const SHADE = [[0.6, 0.08, 0.05], [0.05, 0.25, 0.5], [0.08, 0.35, 0.2], [0.85, 0.55, 0.08], [0.55, 0.08, 0.3], [0.75, 0.72, 0.65]];
  const rows = Math.max(1, Math.floor(d / 3.3));
  const cols = Math.max(1, Math.floor(w / 2.9));
  const first = r.int(0, 3);
  for (let j = 0; j < rows; j++) {
    const v = (j + 0.5) / rows;
    const kind = (j + first) % 4; // 0 stalls, 1 aisle, 2 tables, 3 aisle
    // walks are edged with two thin brick courses (a solid slab reads as a sheet of card, worse when wet)
    if (kind === 1 || kind === 3) for (const e of [-0.34, 0.31]) decal(0.02, 0.98, v + e / rows, v + (e + 0.045) / rows, kind === 1 ? [0.32, 0.17, 0.12] : [0.4, 0.37, 0.33], M.PAVER, 0.012);
    for (let i = 0; i < cols; i++) {
      const u = (i + 0.5 + r.range(-0.14, 0.14)) / cols;
      const p = bil(corners, u, v + r.range(-0.08, 0.08) / rows);
      const h = room(p);
      if (h < 0.7) continue;
      const roll = r();
      if (kind === 0) {
        if (h < 2.5 || roll < 0.08) { world.inst(k, roll < 0.5 ? 'plants' : 'crates', p[0], y, p[1], r.range(0, TAU)); continue; }
        if (!open && (i * 5 + j * 3) % 11 === 0 && h > 3.2) { // one lit kitchen for drivers and the early shift
          world.inst(k, 'foodcart', p[0], y, p[1], ry);
          g.emit([1, 0.78, 0.46], 9, LG.ALWAYS);
          for (const s of [-0.55, 0, 0.55]) g.ellipsoid(p[0] + (U[0] / w) * s, y + 2.18, p[1] + (U[1] / w) * s, 0.065, 0.09, 0.065, 6, 4);
          world.light(k, p[0], y + 2.0, p[1], 8.5, [1, 0.7, 0.4], 4.2, LG.ALWAYS, null, -2, true);
          for (let s = 0; s < 3; s++) {
            const q = [p[0] + (V[0] / d) * 1.15 + (U[0] / w) * (s - 1) * 0.9, p[1] + (V[1] / d) * 1.15 + (U[1] / w) * (s - 1) * 0.9];
            if (r.chance(0.7)) world.person(k, { x: q[0], y, z: q[1], heading: Math.atan2(-V[0], -V[1]) + r.range(-0.4, 0.4), pose: POSE.STAND, ...outfit(r) });
          }
          continue;
        }
        if (!open) { // under tarpaulin for the night
          g.paint(r.pick([[0.03, 0.09, 0.2], [0.05, 0.14, 0.09], [0.12, 0.12, 0.12], [0.22, 0.09, 0.05]]), M.FABRIC, 0.65);
          g.push(p[0], y, p[1], ry);
          g.rbox(0, 0.6, 0, 2.15, 1.16, 1.05, 0.07, 1); g.rbox(r.range(-0.45, 0.45), 1.27, 0, 0.9, 0.24, 0.85, 0.07, 1); g.box(0, 0.06, 0, 2.28, 0.1, 1.18);
          g.paint([0.02, 0.02, 0.02], M.RUBBER, 0.8);
          for (const x of [-0.7, 0.05, 0.72]) g.box(x, 0.62, 0, 0.035, 1.2, 1.075);
          g.pop();
          if (roll > 0.75) world.inst(k, 'crates', p[0] + U[0] / w * 1.4, y, p[1] + U[1] / w * 1.4, r.range(0, TAU));
          if (roll > 0.93) world.creature(k, 'cat', { x: p[0], y: y + 1.48, z: p[1], heading: r.range(0, TAU), kind: 4 });
          continue;
        }
        const face = j % 2 ? ry + Math.PI : ry;
        world.inst(k, r.pick(STALLS), p[0], y, p[1], face);
        if (h > 3 && (i + j) % 2 === 0) world.inst(k, 'parasol', p[0] - V[0] / d * 0.7, y, p[1] - V[1] / d * 0.7, r.range(0, TAU), 1.05, r.pick(SHADE));
        if (night && h > 2.7) {
          g.emit([1, 0.72, 0.38], 9, LG.LAMP);
          g.ellipsoid(p[0], y + 2.12, p[1], 0.06, 0.085, 0.06, 6, 4);
          if (i % 2 === 0) world.light(k, p[0], y + 2.0, p[1], 6.5, [1, 0.68, 0.36], 2.6, LG.LAMP, null, -2, false);
        }
        if (r() < crowd * 0.8) world.person(k, { x: p[0] + V[0] / d * 0.95, y, z: p[1] + V[1] / d * 0.95, heading: Math.atan2(-V[0], -V[1]), pose: POSE.STAND, ...outfit(r) });
      } else if (kind === 2) {
        if (h < 2.0 || roll < 0.18) { world.inst(k, roll < 0.1 ? 'plants' : 'bench', p[0], y, p[1], ry); continue; }
        const a0 = r.range(0, TAU);
        world.inst(k, 'table', p[0], y, p[1], a0);
        for (let s = 0; s < 4; s++) {
          if (r() > crowd * 0.85 + 0.04) continue;
          const a = s * 1.571 + 0.4;
          const lx = Math.cos(a) * 0.82, lz = Math.sin(a) * 0.82;
          const dx = lx * Math.cos(a0) + lz * Math.sin(a0), dz = -lx * Math.sin(a0) + lz * Math.cos(a0);
          world.person(k, { x: p[0] + dx, y: y - 0.02, z: p[1] + dz, heading: Math.atan2(-dx, -dz), pose: POSE.EAT, ...outfit(r), acc: ACC.CHOPSTICKS });
        }
        if (h > 3 && !night && roll > 0.6) world.inst(k, 'parasol', p[0], y, p[1], r.range(0, TAU), 1.1, r.pick(SHADE));
      } else {
        if (roll < crowd * 0.75 && h > 2.0) world.person(k, { x: p[0], y, z: p[1], heading: along + (r.chance(0.5) ? Math.PI : 0), pose: POSE.WALK, ...outfit(r), path: [1, r.range(2, 7), r.int(4, 12), r()] });
        else if (roll > 0.95 && h > 9 && [[4, 0], [-4, 0], [0, 4], [0, -4]].every(([a, b]) => room([p[0] + a, p[1] + b]) > 9)) plantTree(world, k, 'tree', p[0], y, p[1], r.range(0.7, 1.0), r.range(0, TAU));
        else if (roll > 0.9) world.inst(k, 'bin', p[0], y, p[1], r.range(0, TAU));
      }
    }
    // festoons over the aisles, and lamp standards at their ends
    if (kind === 1 || kind === 3) {
      const a = bil(corners, 0.04, v), b = bil(corners, 0.96, v);
      for (const p of w > 16 ? [a, bil(corners, 0.5, v), b] : [a, b]) {
        if (room(p) < 4.6) continue;
        world.inst(k, 'globelamp', p[0], y, p[1], 0);
        if (night) world.light(k, p[0], y + 3.75, p[1], open ? 11 : 14, [1, 0.74, 0.44], open ? 3.4 : 5.0, LG.LAMP, null, -2, true);
      }
      if (night && open && kind === 1) {
        const n = Math.max(3, Math.floor(w / 1.1));
        const pts = [];
        for (let i = 0; i <= n; i++) {
          const p = bil(corners, 0.04 + (0.92 * i) / n, v);
          pts.push(room(p) > 3.5 ? [p[0], y + 3.25 - Math.abs(Math.sin((Math.PI * i * 3) / n)) * 0.32, p[1]] : null);
        }
        for (let i = 1; i <= n; i++) if (pts[i - 1] && pts[i]) { g.paint([0.04, 0.04, 0.04], M.RUBBER, 0.8); g.tube([pts[i - 1], pts[i]], 0.011, 3, false); }
        const col = r.pick([[1, 0.72, 0.38], [1, 0.72, 0.38], [1, 0.4, 0.22]]);
        g.emit(col, 8, LG.LAMP);
        for (let i = 1; i < n; i++) if (pts[i]) g.ellipsoid(pts[i][0], pts[i][1] - 0.08, pts[i][2], 0.052, 0.072, 0.052, 5, 4);
        for (let i = 2; i < n; i += 5) if (pts[i]) world.light(k, pts[i][0], pts[i][1] - 0.2, pts[i][2], 6, col, 1.8, LG.LAMP, null, -2, false);
      }
    }
  }
}

function buildings(world, k) {
  const r = rng(7000 + k * 131);
  const lanes = LANES(k);
  for (const [ra, rb] of blockBands(k)) {
    const rows = rb - ra > 36 ? [[ra, (ra + rb) / 2 - 1.4], [(ra + rb) / 2 + 1.4, rb]] : [[ra, rb]];
    rows.forEach(([r0, r1], row) => {
      const rm = (r0 + r1) / 2;
      const y = groundHeight(k, rm, 0);
      const pm = phiMax(rm, 0);
      // angular intervals left free by the radial lanes, in metres of arc
      let spans = [[-pm * rm, pm * rm]];
      for (const l of lanes) {
        if (rm < l.r0 - 4 || rm > l.r1 + 4) continue;
        const c = l.phi * rm, hw = l.w / 2 + 0.4;
        spans = spans.flatMap(([a, b]) => {
          if (c + hw <= a || c - hw >= b) return [[a, b]];
          const out = [];
          if (c - hw - a > 6) out.push([a, c - hw]);
          if (b - c - hw > 6) out.push([c + hw, b]);
          return out;
        });
      }
      for (const [s0, s1] of spans) {
        const office = rm > 760 && rm < 1040;
        let s = s0;
        while (s < s1 - 6) {
          let w = office ? r.range(20, 38) : rm < 760 ? r.range(15, 24) : r.range(10, 21);
          if (s1 - s - w < 9) w = s1 - s;
          const atLeftFace = Math.abs(s + pm * rm) < 0.5, atRightFace = Math.abs(s + w - pm * rm) < 0.5;
          const gapL = atLeftFace ? 0 : 0.35, gapR = atRightFace ? 0 : 0.35;
          const phiC = (s + (gapL + w - gapR) / 2) / rm;
          let corners = quadAt(r0, r1, phiC, w - gapL - gapR);
          const cut = [];
          // trim to the cut faces exactly, so sliced buildings show their floors
          const trim = (side) => {
            const clipEdge = (i, j) => {
              const a = corners[i], b = corners[j]; // b is the corner to move (face side)
              const nx = side * COS_H, nz = SIN_H;
              const fb = b[0] * nx + b[1] * nz + GAP_HALF + 0.05, fa = a[0] * nx + a[1] * nz + GAP_HALF + 0.05;
              const tt = fa / (fa - fb);
              corners[j] = [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt];
            };
            if (side > 0) { clipEdge(0, 1); clipEdge(3, 2); cut.push(1); } else { clipEdge(1, 0); clipEdge(2, 3); cut.push(3); }
          };
          if (atRightFace) trim(1);
          if (atLeftFace) trim(-1);
          s += w;
          if (len2(sub2(corners[1], corners[0])) < 4 || len2(sub2(corners[2], corners[3])) < 4) continue;
          if (lotReserved(world, k, corners)) { pocketSquare(world, k, corners, y, r); continue; } // fill around the set piece
          let type = pickType(k, rm, r);
          let height = pickHeight(k, rm, type, r);
          const ceil = lotCeiling(world, k, corners) - y - 4.5;
          let low = false;
          if (ceil < height) {
            height = ceil;
            if (type === 'office' && height < 20) type = 'tenement';
            if (type === 'resi' && height < 16) type = 'tenement';
            if (type === 'colonial' && height < 8) low = true;
          }
          if (height < 9.5) low = true;
          // which walls face a street: 0 = toward the hub, 2 = outward, 1/3 = sides on a lane
          const street = [];
          if (row === 0) street.push(0);
          if (row === rows.length - 1) street.push(2);
          for (const l of lanes) {
            if (rm < l.r0 || rm > l.r1) continue;
            if (Math.abs((s - w) - (l.phi * rm + l.w / 2 + 0.4)) < 1) street.push(3);
            if (Math.abs(s - (l.phi * rm - l.w / 2 - 0.4)) < 1) street.push(1);
          }
          const faces = street.filter((i) => !cut.includes(i));
          if (low) { if (!lowBlock(world, k, corners, y, r, cut, faces)) pocketSquare(world, k, corners, y, r); continue; }
          building(world, k, corners, y, height, type, r, cut, faces);
        }
      }
    });
  }
  // houses on the lower rim slopes
  if (!ABERDEEN.has(k) && k !== LION) {
    for (let i = 0; i < 90; i++) {
      const rr = r.range(2096, 2200), phi = r.range(-phiMax(rr, 8), phiMax(rr, 8));
      const y = groundHeight(k, rr, phi);
      if (y > 55) continue;
      const w = r.range(6, 11), d = r.range(5, 8);
      const q = quadAt(rr, rr + d, phi, w);
      if (lotReserved(world, k, q) || lotCeiling(world, k, q) < y + 14) continue;
      const floors = r.int(2, 3);
      villageHouse(world, k, q, y - 1.5, floors * 3 + 1.5, r);
      if (i % 3 === 0) { // a porch lamp, lit when the street lamps are
        const p = bil(q, 0.5, -0.12), ly = y + 2.7;
        world.detail(k, rr).emit([1, 0.72, 0.4], 6, LG.LAMP).ellipsoid(p[0], ly, p[1], 0.2, 0.2, 0.2, 7, 5);
        world.light(k, p[0], ly, p[1], 13, [1, 0.68, 0.36], 5, LG.LAMP, null, -2, true);
      }
    }
  }
}

export function villageHouse(world, k, q, y, h, r) {
  const color = r.pick([[0.9, 0.86, 0.76], [0.84, 0.66, 0.55], [0.74, 0.82, 0.76], [0.92, 0.9, 0.85]]);
  shell(world, k, q, y, y + h, { style: 2, floorH: 3, bayW: 2.6, color, seed: r(), usage: 1, groundH: 0, winW: 0.5, winH: 0.46 });
  const rc = polar(...bil(q, 0.5, 0.5))[0];
  const g = world.solid(k, rc);
  if (r.chance(0.55)) { // pitched tile roof
    const o = insetQuad(q, [-0.5, -0.5, -0.5, -0.5]);
    const m0 = bil(o, 0, 0.5), m1 = bil(o, 1, 0.5);
    const rh = y + h + 1.7;
    g.paint(r.pick([[0.45, 0.17, 0.09], [0.16, 0.2, 0.2], [0.08, 0.28, 0.2]]), M.ROOFTILE, 0.55);
    g.quad([o[0][0], y + h, o[0][1]], [o[1][0], y + h, o[1][1]], [m1[0], rh, m1[1]], [m0[0], rh, m0[1]]);
    g.quad([o[2][0], y + h, o[2][1]], [o[3][0], y + h, o[3][1]], [m0[0], rh, m0[1]], [m1[0], rh, m1[1]]);
    g.paint(color, M.PAINT, 0.8);
    g.triFlat([o[1][0], y + h, o[1][1]], [o[2][0], y + h, o[2][1]], [m1[0], rh, m1[1]]);
    g.triFlat([o[3][0], y + h, o[3][1]], [o[0][0], y + h, o[0][1]], [m0[0], rh, m0[1]]);
  } else {
    roof(world, k, q, y + h, [0.4, 0.2, 0.13], 0.9, color);
    roofClutter(world, k, q, y + h, r, 'resi');
  }
}

// ---------------------------------------------------------------- traffic
// a closed loop along a ring road: out in one lane, round a tight turn, back in the other
export function ringLoop(r, off, y, phiLo, phiHi) {
  const arcOut = (phiHi - phiLo) * (r + off), arcIn = (phiHi - phiLo) * (r - off), turn = Math.PI * off;
  const total = arcOut + arcIn + 2 * turn;
  return {
    total,
    at(s, st) {
      s = ((s % total) + total) % total;
      let rr, phi, fx, fz;
      if (s < arcOut) { // clockwise in the outer lane (keep left)
        phi = phiLo + s / (r + off); rr = r + off;
        fx = Math.cos(phi); fz = Math.sin(phi);
      } else if (s < arcOut + turn) {
        const a = (s - arcOut) / turn * Math.PI;
        const c = Math.cos(a), sn = Math.sin(a);
        phi = phiHi + (sn * off) / r; rr = r + c * off;
        const tx = Math.cos(phiHi), tz = Math.sin(phiHi), ox = Math.sin(phiHi), oz = -Math.cos(phiHi);
        fx = tx * c - ox * sn; fz = tz * c - oz * sn;
      } else if (s < arcOut + turn + arcIn) {
        phi = phiHi - (s - arcOut - turn) / (r - off); rr = r - off;
        fx = -Math.cos(phi); fz = -Math.sin(phi);
      } else {
        const a = (s - arcOut - turn - arcIn) / turn * Math.PI;
        const c = Math.cos(a), sn = Math.sin(a);
        phi = phiLo - (sn * off) / r; rr = r - c * off;
        const tx = Math.cos(phiLo), tz = Math.sin(phiLo), ox = Math.sin(phiLo), oz = -Math.cos(phiLo);
        fx = -tx * c + ox * sn; fz = -tz * c + oz * sn;
      }
      st.x = rr * Math.sin(phi); st.y = y; st.z = -rr * Math.cos(phi);
      st.heading = Math.atan2(fx, fz);
      return st;
    },
  };
}

export const headLights = (halfW, front, back, y = 0.75) => [
  [-halfW, y, front, 16, 5.5, 4.8, 3.8, LG.VEHICLE, 0, -0.16, 1, 0.82, 1],
  [halfW, y, front, 16, 5.5, 4.8, 3.8, LG.VEHICLE, 0, -0.16, 1, 0.82, 1],
  [0, y, back, 6, 2.2, 0.1, 0.05, LG.VEHICLE, 0, -0.2, -1, 0.3, 1],
];

function traffic(world, k) {
  const h = world.hours[k];
  const r = rng(9100 + k * 47);
  const roads = ringRoads(k);
  const all = [...roads.island, ...roads.kowloon.filter(([rr]) => rr < 2100 || ABERDEEN.has(k))];
  for (const [rr, w] of all) {
    const y = groundHeight(k, rr, 0) + 0.02;
    const tramRoad = rr === 820;
    const off = tramRoad ? 6.4 : Math.min(2.7, w * 0.28);
    const margin = 5 + off;
    const pm = phiMax(rr, margin + 4);
    const loop = ringLoop(rr, off, y, -pm, pm);
    const quiet = k === 8 && rr === 760;
    const narrow = w < 9;
    const n = quiet ? 1 : Math.round(h.traffic * (loop.total / (narrow ? 90 : 42)) * r.range(0.6, 1.1));
    if (n <= 0) continue;
    const cycles = Math.max(1, Math.round((r.range(5, 8) * 100) / loop.total));
    for (let i = 0; i < n; i++) {
      const phase = (i + r.range(-0.15, 0.15)) / n;
      const v = r();
      let proto = 'car', color = r.pick([[0.75, 0.76, 0.78], [0.05, 0.05, 0.06], [0.75, 0.76, 0.78], [0.1, 0.16, 0.35], [0.55, 0.56, 0.58], [0.45, 0.04, 0.04]]), lights = headLights(0.65, 2.3, -2.3);
      if (v < (rr > 1480 ? 0.38 : 0.32)) { proto = 'taxi'; color = null; }
      else if (v < 0.48) { proto = 'minibus'; color = null; lights = headLights(0.75, 3.3, -3.3, 0.85); }
      else if (v < 0.6 && !narrow) { proto = 'bus'; color = r.pick([[0.85, 0.65, 0.05], [0.04, 0.3, 0.55], [0.8, 0.8, 0.82], [0.65, 0.07, 0.05]]); lights = headLights(0.9, 6, -6); }
      else if (v < 0.7) { proto = 'truck'; color = r.pick([[0.8, 0.8, 0.8], [0.05, 0.25, 0.55], [0.1, 0.4, 0.2]]); lights = headLights(0.75, 2.8, -2.8, 0.95); }
      const night = h.dayness < 0.75 || h.rain > 0;
      world.mover(k, { proto, color, lights: night ? lights : null, update: (t, st) => loop.at((phase + (cycles * t) / 100) * loop.total, st) });
    }
  }
  // trams: slow, tall and always there (asleep after 2 a.m.)
  if (k !== 21 && k !== 22) {
    const pm = phiMax(820, 14);
    const loop = ringLoop(820, 2.6, 4.04, -pm, pm);
    const n = k === 2 ? 4 : Math.max(1, Math.round(h.traffic * 4));
    for (let i = 0; i < n; i++) {
      const phase = (i + 0.37) / n;
      const night = h.dayness < 0.75 || h.rain > 0;
      world.mover(k, { proto: 'tram' + (i % 4), lights: night ? headLights(0.4, 6.5, -6.5, 1) : null, update: (t, st) => loop.at((phase + t / 100) * loop.total, st) });
    }
  }
}

// ---------------------------------------------------------------- people on the pavements
function crowds(world, k) {
  const h = world.hours[k];
  const r = rng(5200 + k * 91);
  const roads = ringRoads(k);
  const all = [...roads.island, ...roads.kowloon.filter(([rr]) => rr < 2100 || ABERDEEN.has(k))];
  const type = () => {
    if (k === 3) return r.chance(0.3) ? 'school' : r.chance(0.5) ? 'office' : 'casual';
    if (k === 4 || k === 7 || k === 12 || k === 13) return r.chance(0.55) ? 'office' : 'casual';
    if (k === 0 || k === 23) return r.chance(0.5) ? 'worker' : 'fisher';
    if (k === 1) return r.chance(0.55) ? 'elder' : 'casual';
    return 'casual';
  };
  const person = (x, y, z, heading, path) => {
    const o = outfit(r, type());
    let pose = POSE.WALK;
    if (h.rain) { pose = POSE.UMBRELLA; o.acc |= ACC.UMBRELLA; }
    else if (r.chance(0.04)) { pose = POSE.CARRY; o.acc |= ACC.POLE; }
    else if (r.chance(0.07)) o.acc |= ACC.PHONE;
    world.person(k, { x, y, z, heading, pose, ...o, path });
  };
  const spacing = (rr) => clamp(5.5 / Math.max(h.crowd, 0.04), 5, 130) * (rr > 1880 || rr < 700 ? 1.6 : 1);
  for (const [rr, w] of all) {
    const y = groundHeight(k, rr, 0) + KERB;
    for (const s of [-1, 1]) {
      const rs = rr + s * (w / 2 + SIDEWALK * 0.55);
      const pm = phiMax(rs, 2);
      for (let a = -pm * rs; a < pm * rs; a += spacing(rr) * r.range(0.5, 1.5)) {
        const len = r.range(6, 22);
        const phi = a / rs;
        const dir = r.sign();
        const end = phi + (dir * len) / rs;
        if (Math.abs(end) > pm) continue;
        const rj = rs + r.range(-1.1, 1.1);
        if (world.isReserved(k, X(rj, phi), Z(rj, phi), 1)) continue;
        person(X(rj, phi), y, Z(rj, phi), headTan(phi) + (dir > 0 ? 0 : Math.PI), [1, len, Math.max(1, Math.round((r.range(0.8, 1.4) * 100) / (2 * len))), r()]);
      }
    }
  }
  for (const lane of LANES(k)) {
    const dense = lane.w > 10 ? 0.32 : 1;
    for (let s = lane.r0 + 3; s < lane.r1 - 3; s += spacing(lane.r0) * dense * r.range(0.4, 1.2)) {
      const len = r.range(4, 16);
      if (s + len > lane.r1 || STEPS.some((st) => st > s - 1 && st < s + len + 1)) continue;
      const off = r.range(-lane.w * 0.4, lane.w * 0.4);
      const x = X(s, lane.phi) + Math.cos(lane.phi) * off, z = Z(s, lane.phi) + Math.sin(lane.phi) * off;
      if (world.isReserved(k, x, z, 1)) continue;
      person(x, groundHeight(k, s, lane.phi) + 0.09, z, headOut(lane.phi), [1, len, Math.max(1, Math.round((r.range(0.7, 1.2) * 100) / (2 * len))), r()]);
    }
  }
  // sparrows and the odd cat
  for (let i = 0; i < 70; i++) {
    const rr = r.pick([812, 877, 1042, 1462, 1535, 1612, 1692, 1832]);
    const phi = r.range(-phiMax(rr, 4), phiMax(rr, 4));
    const rj = rr + r.range(-2, 2) + (rr < 1000 ? -8 : 0);
    if (h.night > 0.6 || h.rain) break;
    for (let j = 0; j < 3; j++) world.creature(k, 'sparrow', { x: X(rj, phi) + r.range(-1, 1), y: groundHeight(k, rj, phi) + KERB, z: Z(rj, phi) + r.range(-1, 1), rx: r.range(0.3, 1.2), rz: r.range(0.3, 1), cycles: r.int(1, 3), phase: r(), kind: 3, scale: 1 });
  }
  for (let i = 0; i < 14; i++) {
    const rr = r.range(1500, 2000), phi = r.range(-phiMax(rr, 4), phiMax(rr, 4));
    world.creature(k, r.chance(0.5) ? 'catblack' : 'cattabby', { x: X(rr, phi), y: 4 + KERB, z: Z(rr, phi), heading: r.range(0, TAU), kind: 2, scale: 1 });
  }
}

// ---------------------------------------------------------------- street furniture
function furniture(world, k) {
  const r = rng(3300 + k * 53);
  const roads = ringRoads(k);
  const all = [...roads.island, ...roads.kowloon.filter(([rr]) => rr < 2100 || ABERDEEN.has(k))];
  const lampLight = [1, 0.66, 0.32];
  for (const [rr, w] of all) {
    const y = groundHeight(k, rr, 0) + KERB;
    let side = 1;
    const pm = phiMax(rr, 3);
    for (let a = -pm * rr + 9; a < pm * rr; a += 21) {
      side = -side;
      const rs = rr + side * (w / 2 + 0.55);
      const phi = a / rs;
      if (Math.abs(phi) > phiMax(rs, 2)) continue;
      const x = X(rs, phi), z = Z(rs, phi);
      if (world.ceiling(k, x, z, 1.5) < y + 9.5) continue;
      world.inst(k, 'lamp', x, y, z, -phi + (side > 0 ? 0 : Math.PI));
      const lr = rs - side * 1.75;
      world.light(k, X(lr, phi), y + 8.2, Z(lr, phi), 25, lampLight, 11, LG.LAMP, [0, -1, 0], 0.05);
    }
    for (let a = -pm * rr + 4; a < pm * rr; a += 13) {
      const rs = rr + r.sign() * (w / 2 + SIDEWALK - 0.7);
      const phi = a / rs;
      if (Math.abs(phi) > phiMax(rs, 2)) continue;
      const x = X(rs, phi), z = Z(rs, phi);
      if (world.isReserved(k, x, z, 1)) continue;
      const v = r();
      if (v < 0.12) world.inst(k, 'bollard', x, y, z, 0);
      else if (v < 0.17) world.inst(k, 'bin', x, y, z, -phi);
      else if (v < 0.2) { if (world.headroom(k, x, z) > y + 7 && world.ceiling(k, x, z, 2) > y + 5) world.inst(k, 'trafficlight', x, y, z, headTan(phi) + (r.chance(0.5) ? Math.PI : 0)); }
      else if (v < 0.34 && (rr === 1030 || rr === 885 || rr === 1481 || rr === 655 || rr === 1830) && world.ceiling(k, x, z, 3) > y + 9) plantTree(world, k, 'tree', x, y, z, r.range(0.6, 0.85), r.range(0, TAU));
    }
  }
  // the two promenades
  for (const [rEdge, rTree, face] of [[1055, 1042, 0], [1445, 1462, Math.PI]]) {
    const pm = phiMax(rTree, 3);
    for (let a = -pm * rTree + 5; a < pm * rTree; a += 12) {
      const phi = a / rTree;
      const rl = rEdge === 1055 ? 1052.5 : 1447.5;
      const xl = X(rl, phi), zl = Z(rl, phi);
      if (!world.isReserved(k, xl, zl, 1) && world.ceiling(k, xl, zl, 1) > 8) {
        world.inst(k, 'globelamp', xl, 3.2, zl, 0);
        world.light(k, xl, 7.0, zl, 14, [1, 0.75, 0.45], 6, LG.LAMP);
      }
      const xt = X(rTree, phi + 5 / rTree), zt = Z(rTree, phi + 5 / rTree);
      if (!world.isReserved(k, xt, zt, 3)) {
        if (world.ceiling(k, xt, zt, 3) > 13 && r.chance(0.6)) {
          if (rEdge === 1445 && r.chance(0.3)) world.inst(k, 'palm', xt, 3.2, zt, r.range(0, TAU), r.range(0.8, 1.1));
          else plantTree(world, k, 'tree', xt, 3.2, zt, r.range(0.7, 0.95), r.range(0, TAU));
        } else if (r.chance(0.5)) world.inst(k, 'plants', xt, 3.2, zt, r.range(0, TAU), 1.4);
        const rb = rEdge === 1055 ? 1049 : 1451;
        if (r.chance(0.5)) world.inst(k, 'bench', X(rb, phi + 2 / rb), 3.2, Z(rb, phi + 2 / rb), -phi + face);
      }
    }
    // strollers along the water
    const n = Math.round(world.hours[k].crowd * 46) + 2;
    for (let i = 0; i < n; i++) {
      const rr = rEdge === 1055 ? r.range(1043, 1053.5) : r.range(1446.5, 1458);
      const len = r.range(5, 18);
      const phi = r.range(-phiMax(rr, 3), phiMax(rr, 3));
      const dir = phi > 0 ? -1 : 1;
      if (world.isReserved(k, X(rr, phi), Z(rr, phi), 1)) continue;
      const o = outfit(r);
      const lean = r.chance(0.16);
      if (world.hours[k].rain) { o.acc |= ACC.UMBRELLA; }
      if (lean) {
        const re = rEdge === 1055 ? 1054.1 : 1445.9;
        world.person(k, { x: X(re, phi), y: 3.2, z: Z(re, phi), heading: headOut(phi) + (rEdge === 1055 ? 0 : Math.PI), pose: world.hours[k].rain ? POSE.UMBRELLA : POSE.LEAN, ...o });
      } else world.person(k, { x: X(rr, phi), y: 3.2, z: Z(rr, phi), heading: headTan(phi) + (dir > 0 ? 0 : Math.PI), pose: world.hours[k].rain ? POSE.UMBRELLA : POSE.WALK, ...o, path: [1, len, Math.max(1, Math.round(100 / (2 * len))), r()] });
    }
  }
  // banyans clinging to the retaining walls
  for (const [rw, hi, lo] of [[622, 46, 28], [690, 28, 14], [734, 14, 4]]) {
    const pm = phiMax(rw, 6);
    for (let a = -pm * rw + r.range(4, 20); a < pm * rw; a += r.range(18, 42)) {
      const phi = a / rw;
      const x = X(rw - 0.4, phi), z = Z(rw - 0.4, phi);
      if (world.isReserved(k, x, z, 5) || world.ceiling(k, x, z, 6) < hi + 9) continue;
      plantTree(world, k, 'banyan', x, hi - 0.6, z, r.range(0.55, 0.85), r.range(0, TAU));
      const det = world.detail(k, rw);
      det.paint([0.24, 0.19, 0.13], M.WOOD, 0.9);
      for (let i = 0; i < 16; i++) {
        const off = r.range(-3.5, 3.5);
        const bottom = r.range(lo, (lo + hi) / 2);
        const pp = (s, y, out) => [X(rw + out, phi + s / rw), y, Z(rw + out, phi + s / rw)];
        det.tube([pp(off * 0.2, hi + 0.2, 0.25), pp(off * 0.6, (hi + bottom) / 2 + r.range(-1, 1), 0.28), pp(off, bottom, 0.2)], [0.11, 0.07, 0.02], 4, false);
      }
    }
  }
}

// ---------------------------------------------------------------- the harbour surface and its everyday boats
function harbour(world, k) {
  const r = rng(8800 + k * 29);
  const h = world.hours[k];
  // water
  const plates = [[1055, 1250], [1250, 1445]];
  if (ABERDEEN.has(k)) plates.push([2155, 2400]);
  for (const [a, b] of plates) {
    const w = world._builder(k, (a + b) / 2, 'water', 'terrain');
    w.cur.color = [0, 0, 0];
    arcStrip(w, a, b, 0, 0);
    // bottom of the sea
    const s = world.solid(k, (a + b) / 2);
    s.paint([0.16, 0.14, 0.1], M.SOIL, 0.95);
    arcStrip(s, a, b, a > 2000 ? -16.8 : SEA_FLOOR);
  }
  // ferry piers
  for (const [rp, dir] of [[1055, 1], [1445, -1]]) {
    const phi = ((k % 2 ? -4.4 : 4.4) * D2R);
    const q = quadAt(rp + dir * 0.5, rp + dir * 22, phi, 14);
    const quad = dir > 0 ? q : [q[3], q[2], q[1], q[0]];
    if (lotReserved(world, k, quad) || lotCeiling(world, k, quad) < 14) continue;
    const g = world.solid(k, rp);
    g.paint([0.4, 0.38, 0.34], M.WOOD, 0.8);
    g.prism(quad, 1.9, 2.5, { top: true, bottom: true });
    g.paint([0.1, 0.1, 0.09], M.WOOD, 0.9);
    for (let u = 0.08; u < 1; u += 0.28) for (let v = 0.05; v < 1; v += 0.18) { const p = bil(quad, u, v); g.cyl(p[0], -6, p[1], 0.26, 8, 8); }
    g.paint([0.9, 0.89, 0.84], M.PAINT, 0.6);
    for (let u = 0.1; u <= 0.91; u += 0.8) for (let v = 0.08; v <= 0.93; v += 0.17) { const p = bil(quad, u, v); g.cyl(p[0], 2.5, p[1], 0.09, 3.2, 8); }
    g.paint([0.04, 0.24, 0.14], M.ROOFTILE, 0.5);
    const top = insetQuad(quad, [-0.4, -0.4, -0.4, -0.4]);
    g.prism(top, 5.7, 6.05, { top: true, bottom: true });
    for (let v = 0.12; v < 0.95; v += 0.2) {
      for (const u of [0.28, 0.72]) {
        const p = bil(quad, u, v);
        world.inst(k, 'bench', p[0], 2.5, p[1], -phi + (u < 0.5 ? -Math.PI / 2 : Math.PI / 2));
        if (r() < h.crowd * 0.8) world.person(k, { x: p[0], y: 2.5, z: p[1] + r.range(-0.4, 0.4), heading: r.range(0, TAU), pose: POSE.STAND, ...outfit(r) });
      }
      const c = bil(quad, 0.5, v);
      world.light(k, c[0], 5.4, c[1], 10, [1, 0.8, 0.55], 4, LG.LAMP);
    }
  }
  // boats going about their business: closed elongated loops
  const boatLoop = (proto, rc, phiHalf, rHalf, cycles, phase, extra = {}) => {
    const night = h.dayness < 0.8 || h.rain > 0;
    const m = {
      proto, ...extra,
      lights: night ? [[0, 5, 0, 22, 1.8, 1.3, 0.8, LG.ALWAYS, 0, -1, 0, -2, 0]] : null,
      wake: extra.wake,
      update: (t, st) => {
        const a = TAU * (phase + (cycles * t) / 100);
        const phi = Math.sin(a) * phiHalf;
        const rr = rc + Math.cos(a) * rHalf;
        st.x = X(rr, phi); st.z = Z(rr, phi); st.y = Math.sin(TAU * ((17 * t) / 100 + phase * 3)) * 0.08 + (extra.lift || 0);
        const dphi = Math.cos(a) * phiHalf * Math.sign(cycles), drr = -Math.sin(a) * rHalf * Math.sign(cycles);
        const fx = Math.cos(phi) * dphi * rr + Math.sin(phi) * drr, fz = Math.sin(phi) * dphi * rr - Math.cos(phi) * drr;
        st.heading = Math.atan2(fx, fz);
        st.roll = Math.sin(TAU * ((13 * t) / 100 + phase)) * 0.012;
        st.speed = Math.hypot(fx, fz) * TAU * Math.abs(cycles) / 100;
      },
    };
    world.mover(k, m);
  };
  const busy = h.traffic;
  if (k !== 4 && k !== 10 && k !== 18) {
    if (busy > 0.2) boatLoop('ferry', 1250 + r.range(-60, 60), 2.4 * D2R, 150, r.sign(), r(), { wake: [40, 10, 90] });
  }
  if (busy > 0.4 && k !== 5 && k !== 9) boatLoop('tug', 1160 + r.range(-20, 220), 4.6 * D2R, 22, r.sign(), r(), { wake: [24, 8.5, 60] });
  for (let i = 0; i < Math.round(busy * 3) + 1; i++) {
    const rc = r.range(1085, 1420);
    if (r.chance(0.5)) boatLoop('sampan', rc, r.range(2, 5.2) * D2R, r.range(6, 16), r.sign(), r(), { wake: [7, 2.2, 14] });
    else boatLoop('speedboat', rc, r.range(2.5, 5.4) * D2R, r.range(10, 30), r.sign() * 2, r(), { wake: [9, 3, 55], color: r.pick([[0.9, 0.9, 0.9], [0.1, 0.25, 0.6], [0.8, 0.15, 0.1]]) });
  }
  // craft riding at anchor, so no stretch of water is ever bare
  const ride = (proto, rc, phi, heading, lamp, color, room = 14) => {
    const x = X(rc, phi), z = Z(rc, phi);
    if (world.headroom(k, x, z) < room || (room > 8 && world.isReserved(k, x, z, 8))) return false;
    const ph = r();
    world.mover(k, { proto, color, update: (t, st) => { st.x = x; st.z = z; st.y = Math.sin(TAU * ((19 * t) / 100 + ph)) * 0.06; st.heading = heading + Math.sin(TAU * ((2 * t) / 100 + ph)) * 0.07; st.roll = Math.sin(TAU * ((13 * t) / 100 + ph)) * 0.018; st.speed = 0; }, lights: lamp ? [[0, 3.2, 0, 13, 2.6, 1.7, 0.8, LG.ALWAYS, 0, -1, 0, -2, 1]] : null });
    return true;
  };
  for (let i = 0; i < (k === 1 || k === 2 ? 22 : 7); i++) {
    const proto = r.pick(['sampan', 'fishboat', 'sampan', 'fishboat', 'tug']);
    ride(proto, r.range(1082, 1420), r.range(-5.4, 5.4) * D2R, r.range(-0.5, 0.5) + 1.57, h.dayness < 0.8 && r.chance(0.7), proto === 'fishboat' ? r.pick([[0.06, 0.24, 0.5], [0.5, 0.12, 0.06], [0.06, 0.34, 0.24]]) : null);
  }
  if (k === 22) { // squid boats working through the small hours behind curtains of white lamps
    for (const [rc, deg] of [[1128, 0.9], [1168, 2.6], [1222, -0.2], [1236, -3.6], [1118, -3.1], [1290, 1.4], [1182, 4.6]]) {
      const phi = deg * D2R, x = X(rc, phi), z = Z(rc, phi);
      const hd = 1.57 + r.range(-0.4, 0.4);
      if (!ride('fishboat', rc, phi, hd, false, [0.06, 0.2, 0.34], 6)) continue;
      const g = world.solid(k, rc);
      const dx = Math.sin(hd), dz = Math.cos(hd);
      g.paint([0.3, 0.3, 0.32], M.STEEL, 0.5);
      for (const s of [-4.5, 4.5]) g.cyl(x + dx * s, 1.2, z + dz * s, 0.06, 3.6, 6);
      g.tube([[x - dx * 4.5, 4.7, z - dz * 4.5], [x + dx * 4.5, 4.7, z + dz * 4.5]], 0.025, 4, false);
      g.emit([0.82, 0.95, 1.0], 14, LG.ALWAYS);
      for (let s = -4.4; s <= 4.4; s += 0.55) g.ellipsoid(x + dx * s, 4.42, z + dz * s, 0.2, 0.27, 0.2, 8, 5);
      world.light(k, x, 3.6, z, 30, [0.62, 0.85, 1.0], 9, LG.ALWAYS, null, -2, true);
      for (let i = 0; i < 3; i++) world.person(k, { x: x + dx * r.range(-3, 3), y: 1.25, z: z + dz * r.range(-3, 3), heading: r.range(0, TAU), pose: r.pick([POSE.WORK, POSE.LEAN, POSE.STAND]), ...outfit(r) });
    }
  }
  // gulls over the water
  if (h.dayness > 0.1) for (let i = 0; i < 7; i++) {
    const rr = r.range(1100, 1400), phi = r.range(-4, 4) * D2R;
    world.creature(k, 'gull', { x: X(rr, phi), y: r.range(14, 46), z: Z(rr, phi), heading: r.range(0, TAU), rx: r.range(14, 40), rz: r.range(10, 30), cycles: r.sign() * r.int(3, 6), phase: r(), flap: 160, kind: 0, scale: 1.1 });
  }
  // egrets standing along both harbour walls
  for (let i = 0; i < 10; i++) {
    const south = i % 2 === 0, rr = south ? 1054.5 : 1445.5, phi = r.range(-5, 5) * D2R;
    const x = X(rr, phi), z = Z(rr, phi);
    if (world.isReserved(k, x, z, 0.6)) continue;
    const out = Math.atan2(Math.sin(phi), -Math.cos(phi)) + (south ? 0 : Math.PI);
    world.creature(k, 'egret', { x, y: 3.22, z, heading: out + r.range(-1.1, 1.1), kind: 2, cycles: r.int(4, 9), phase: r(), flap: 0 });
  }
  // black kites riding the thermals above the Peak and the towers
  if (h.dayness > 0.4 && !h.rain) for (let i = 0; i < 6; i++) {
    const rr = r.range(250, 900), phi = r.range(-3, 3) * D2R;
    world.creature(k, 'kite', { x: X(rr, phi), y: groundHeight(k, rr, phi) + r.range(70, 190), z: Z(rr, phi), heading: r.range(0, TAU), rx: r.range(20, 45), rz: r.range(20, 45), cycles: r.sign() * r.int(2, 4), phase: r(), flap: 190, kind: 0, scale: 1.2 });
  }
}

export function buildCity(world) {
  for (let k = 0; k < 24; k++) {
    ground(world, k);
    terrain(world, k);
    buildings(world, k);
    furniture(world, k);
    harbour(world, k);
    traffic(world, k);
    crowds(world, k);
  }
}
