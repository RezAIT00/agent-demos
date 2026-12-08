// Banyans, street trees, palms and bamboo (two levels of detail each), and the animals.
import { Builder } from './builder.js';
import { M, LG } from './matids.js';
import { rng, TAU } from './math.js';

// a lumpy leaf mass: displaced sphere whose normals stay soft
function blob(b, cx, cy, cz, rx, ry, rz, r, segW, segH, rough = 0.28) {
  const ph = [r() * 9, r() * 9, r() * 9];
  const rows = [];
  b.cur.kind = 0;
  for (let j = 0; j <= segH; j++) {
    const phi = -Math.PI / 2 + (Math.PI * j) / segH;
    const row = [];
    for (let i = 0; i <= segW; i++) {
      const th = (i / segW) * TAU;
      const x = Math.cos(phi) * Math.cos(th), y = Math.sin(phi), z = Math.cos(phi) * Math.sin(th);
      const d = 1 + rough * (Math.sin(x * 4.1 + ph[0]) * Math.sin(y * 3.7 + ph[1]) + 0.6 * Math.sin(z * 6.3 + ph[2]) * Math.sin(x * 5.2 + ph[1]));
      row.push(b.vert(cx + x * rx * d, cy + y * ry * d, cz + z * rz * d, x, y * 0.8 + 0.2, z, i / segW, j / segH));
    }
    rows.push(row);
  }
  for (let j = 0; j < segH; j++) for (let i = 0; i < segW; i++) b.idx.push(rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i], rows[j + 1][i + 1], rows[j][i + 1]);
}

// cards of leaves scattered over a mass
function cards(b, cx, cy, cz, rx, ry, rz, r, n, size) {
  for (let i = 0; i < n; i++) {
    const th = r() * TAU, u = r.range(-0.75, 1);
    const s = Math.sqrt(1 - u * u);
    const x = Math.cos(th) * s, y = u, z = Math.sin(th) * s;
    const px = cx + x * rx * r.range(0.9, 1.18), py = cy + y * ry * r.range(0.9, 1.15), pz = cz + z * rz * r.range(0.9, 1.18);
    // two axes roughly tangent to the mass
    let ax = -z, ay = r.range(-0.5, 0.5), az = x;
    let l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
    let bx = y * az - z * ay, by = z * ax - x * az, bz = x * ay - y * ax;
    l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
    const sz = size * r.range(0.7, 1.3);
    b.cur.kind = 1 + (i % 9);
    const k = (su, sv, uu, vv) => b.vert(px + (ax * su + bx * sv) * sz, py + (ay * su + by * sv) * sz, pz + (az * su + bz * sv) * sz, x, y * 0.7 + 0.3, z, uu, vv);
    const a = k(-0.5, -0.5, 0, 0), c = k(0.5, -0.5, 1, 0), d = k(0.5, 0.5, 1, 1), e = k(-0.5, 0.5, 0, 1);
    b.idx.push(a, c, d, a, d, e);
  }
  b.cur.kind = 0;
}

const GREENS = [[0.14, 0.27, 0.07], [0.2, 0.35, 0.08], [0.11, 0.23, 0.09], [0.26, 0.36, 0.06]];

function crown(world, name, clumps, seed, hiCards, cardSize) {
  for (const lod of [0, 1]) {
    const b = new Builder('foliage');
    const r = rng(seed);
    for (const [x, y, z, rx, ry, rz, g] of clumps) {
      b.color(GREENS[g % GREENS.length], r.range(0.85, 1.15));
      if (lod === 0) {
        blob(b, x, y, z, rx * 0.74, ry * 0.7, rz * 0.74, r, 12, 8);
        b.color(GREENS[(g + 1) % GREENS.length], r.range(1.0, 1.35));
        cards(b, x, y, z, rx, ry, rz, r, Math.round(hiCards * rx * rz / 5), cardSize);
      } else {
        // far crowns: a ragged core wrapped in a few big leaf cards so hills read as forest, not beads
        blob(b, x, y, z, rx * 0.8, ry * 0.78, rz * 0.8, r, 7, 5, 0.46);
        b.color(GREENS[(g + 1) % GREENS.length], r.range(0.85, 1.2));
        cards(b, x, y, z, rx, ry, rz, r, name === 'shrub' ? 9 : 13, Math.max(rx, 0.9) * 0.62);
      }
    }
    world.proto(`${name}_${lod ? 'lo' : 'hi'}`, lod
      ? { geometry: b.build(), kind: 'foliage', near: [120, 165], fade: [2600, 3100], instanceColor: true, cast: true }
      : { geometry: b.build(), kind: 'foliage', fade: [120, 165], instanceColor: true });
  }
}

function trunk(world, name, fn, fade) {
  const b = new Builder('solid');
  fn(b, rng(name.length * 61 + 5));
  world.proto(name, { geometry: b.build(), fade });
}

export function defineFlora(world) {
  // banyan: massive fluted trunk, spreading limbs, curtains of aerial roots
  const banyanClumps = [[0, 9.2, 0, 4.6, 2.4, 4.4, 0], [3.8, 8.0, 1.2, 3.0, 1.8, 2.8, 2], [-3.6, 8.2, 0.6, 3.2, 1.9, 3.0, 1], [0.6, 7.6, 3.4, 2.8, 1.7, 2.6, 3], [-1.0, 8.4, -3.2, 3.0, 1.8, 2.7, 0], [1.4, 11.0, -0.6, 2.8, 1.8, 2.8, 1]];
  crown(world, 'banyan', banyanClumps, 11, 56, 0.85);
  trunk(world, 'banyan_wood', (b, r) => {
    b.paint([0.22, 0.17, 0.12], M.WOOD, 0.85);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      b.tube([[Math.cos(a) * 1.0, -0.2, Math.sin(a) * 1.0], [Math.cos(a) * 0.38, 1.1, Math.sin(a) * 0.38], [Math.cos(a + 0.5) * 0.3, 3.4, Math.sin(a + 0.5) * 0.3], [Math.cos(a + 0.9) * 0.5, 5.4, Math.sin(a + 0.9) * 0.5]], [0.34, 0.28, 0.2, 0.14], 7, false);
    }
    for (const [x, y, z] of [[3.8, 7.6, 1.2], [-3.6, 7.8, 0.6], [0.6, 7.2, 3.4], [-1.0, 8.0, -3.2], [1.4, 10.4, -0.6], [0, 9, 0]]) {
      b.tube([[0, 3.6, 0], [x * 0.35, y * 0.7, z * 0.35], [x, y, z]], [0.34, 0.22, 0.09], 7, false);
    }
    for (let i = 0; i < 38; i++) {
      const a = r() * TAU, rr = r.range(0.8, 4.2);
      const top = r.range(6.4, 8.2), bottom = r.chance(0.25) ? 0 : r.range(2.5, 5.5);
      b.tube([[Math.cos(a) * rr, top, Math.sin(a) * rr], [Math.cos(a) * rr + r.range(-0.2, 0.2), (top + bottom) / 2, Math.sin(a) * rr], [Math.cos(a) * rr, bottom, Math.sin(a) * rr]], bottom === 0 ? 0.07 : 0.02, 4, false);
    }
  }, [600, 800]);
  crown(world, 'tree', [[0, 5.4, 0, 2.2, 1.8, 2.2, 1], [1.2, 4.6, 0.5, 1.5, 1.2, 1.5, 0], [-1.1, 4.9, -0.4, 1.5, 1.2, 1.4, 3]], 23, 62, 0.62);
  trunk(world, 'tree_wood', (b) => {
    b.paint([0.2, 0.15, 0.1], M.WOOD, 0.85);
    b.tube([[0, 0, 0], [0.05, 2.0, 0.03], [0, 3.8, 0]], [0.2, 0.15, 0.11], 8, false);
    for (const [x, y, z] of [[1.1, 4.8, 0.4], [-1.0, 5.0, -0.3], [0.1, 5.6, 0.2]]) b.tube([[0, 2.9, 0], [x * 0.5, (y + 3) / 2, z * 0.5], [x, y, z]], [0.1, 0.07, 0.03], 6, false);
    b.paint([0.3, 0.3, 0.28], M.STONE, 0.9);
    b.cyl(0, 0, 0, 0.65, 0.08, 12);
  }, [300, 420]);
  // hill clumps for the forested slopes
  crown(world, 'hill', [[0, 2.5, 0, 2.6, 2.5, 2.6, 2], [2.3, 1.7, 1.2, 1.8, 1.7, 1.8, 0], [-2.0, 1.9, -1.5, 2.0, 1.9, 1.9, 2], [0.4, 1.2, -2.4, 1.6, 1.4, 1.6, 0]], 37, 22, 0.85);
  crown(world, 'shrub', [[0, 0.55, 0, 0.9, 0.7, 0.9, 1], [0.55, 0.4, 0.3, 0.6, 0.5, 0.6, 3]], 41, 100, 0.35);

  trunk(world, 'palm', (b, r) => {
    b.paint([0.32, 0.27, 0.19], M.WOOD, 0.85);
    b.tube([[0, 0, 0], [0.2, 3, 0], [0.5, 6, 0.1], [0.75, 8.4, 0.15]], [0.22, 0.17, 0.14, 0.12], 10, false);
    b.paint([0.1, 0.25, 0.06], M.LEAF, 0.6);
    for (let f = 0; f < 13; f++) {
      const a = (f / 13) * TAU + r() * 0.3, lift = r.range(0.2, 1.4);
      const spine = Array.from({ length: 8 }, (_, i) => {
        const u = i / 7;
        return [0.75 + Math.cos(a) * u * 3.2, 8.4 + lift * u * 2.2 - u * u * (2.2 + lift), 0.15 + Math.sin(a) * u * 3.2];
      });
      b.tube(spine, [0.05, 0.045, 0.04, 0.035, 0.03, 0.02, 0.014, 0.008], 4, false);
      for (let i = 1; i < 7; i++) for (const s of [-1, 1]) {
        const p = spine[i], q = spine[i + 1];
        const len = 0.85 * (1 - Math.abs(i / 7 - 0.45));
        const sx = -Math.sin(a) * s * len, sz = Math.cos(a) * s * len;
        b.triFlat(p, [p[0] + sx + (q[0] - p[0]), p[1] - 0.32, p[2] + sz + (q[2] - p[2])], q);
        b.triFlat(p, q, [p[0] + sx + (q[0] - p[0]), p[1] - 0.32, p[2] + sz + (q[2] - p[2])]);
      }
    }
  }, [900, 1200]);
  trunk(world, 'bamboo', (b, r) => {
    for (let s = 0; s < 9; s++) {
      const x = r.range(-0.7, 0.7), z = r.range(-0.7, 0.7), h = r.range(4, 7), lx = x * 0.6, lz = z * 0.6;
      b.paint([0.3, 0.38, 0.1], M.BAMBOO, 0.45);
      b.tube([[x, 0, z], [x + lx * 0.3, h * 0.5, z + lz * 0.3], [x + lx, h, z + lz]], [0.06, 0.05, 0.025], 6, false);
      b.paint([0.14, 0.3, 0.05], M.LEAF, 0.65);
      for (let i = 0; i < 40; i++) {
        const u = r.range(0.45, 1.02), a = r() * TAU, l = r.range(0.2, 0.55);
        const p = [x + lx * u * u + Math.cos(a) * l * 0.4, h * u, z + lz * u * u + Math.sin(a) * l * 0.4];
        const q = [p[0] + Math.cos(a) * l, p[1] - l * 0.35, p[2] + Math.sin(a) * l];
        const m = [(p[0] + q[0]) / 2 - Math.sin(a) * 0.045, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + Math.cos(a) * 0.045];
        b.triFlat(p, m, q);
        b.triFlat(p, q, m);
      }
    }
  }, [350, 500]);
}

// place a whole tree: wood plus both levels of crown
export function plantTree(world, k, type, x, y, z, s, ry, tint = [1, 1, 1]) {
  if (type === 'banyan') world.inst(k, 'banyan_wood', x, y, z, ry, s);
  else if (type === 'tree') world.inst(k, 'tree_wood', x, y, z, ry, s);
  world.inst(k, type + '_hi', x, y, z, ry, s, tint);
  world.inst(k, type + '_lo', x, y, z, ry, s, tint);
}

// ---- animals ----
function creature(fn) {
  const b = new Builder('creature');
  fn(b);
  return b.build();
}
const wing = (b, v) => { b.cur.wing = v; return b; };

function kite() {
  return creature((b) => {
    b.color([0.11, 0.075, 0.05]);
    wing(b, 0).ellipsoid(0, 0, 0, 0.09, 0.09, 0.29, 10, 7);
    wing(b, 3).ellipsoid(0, 0.03, 0.31, 0.055, 0.055, 0.075, 8, 6);
    b.color([0.65, 0.52, 0.15]);
    b.tube([[0, 0.02, 0.37], [0, -0.005, 0.44]], [0.022, 0.004], 5);
    for (const s of [-1, 1]) {
      wing(b, s);
      b.color([0.1, 0.07, 0.045]);
      const a = [s * 0.06, 0.02, 0.15], c = [s * 0.06, 0.01, -0.13];
      const m0 = [s * 0.46, 0.03, 0.17], m1 = [s * 0.44, 0.02, -0.17];
      b.quad(a, m0, m1, c);
      b.color([0.075, 0.05, 0.035]);
      const t0 = [s * 0.74, 0.04, 0.1], t1 = [s * 0.66, 0.03, -0.14];
      b.quad(m0, t0, t1, m1);
      for (let f = 0; f < 5; f++) { // fingered primaries
        const z = 0.1 - f * 0.056;
        b.triFlat([s * 0.7, 0.04, z + 0.02], [s * (0.93 - f * 0.02), 0.07 - f * 0.004, z - 0.02], [s * 0.68, 0.035, z - 0.03]);
      }
    }
    wing(b, 2).color([0.14, 0.09, 0.055]);
    b.triFlat([0, 0, -0.24], [-0.17, 0, -0.55], [0, 0, -0.45]);
    b.triFlat([0, 0, -0.24], [0, 0, -0.45], [0.17, 0, -0.55]);
  });
}
// a roosting black kite: upright, wings folded along the back, forked tail hanging below the perch.
// The origin is the feet.
function perchKite() {
  return creature((b) => {
    const dark = [0.085, 0.056, 0.036], mid = [0.17, 0.105, 0.06], pale = [0.26, 0.19, 0.13], yellow = [0.72, 0.52, 0.08];
    wing(b, 0).color(mid);
    b.pushE(0, 0.175, -0.012, -0.92, 0, 0);
    b.ellipsoid(0, 0, 0, 0.084, 0.082, 0.18, 14, 10);
    b.color([0.21, 0.12, 0.065]);
    b.ellipsoid(0, -0.024, 0.026, 0.066, 0.068, 0.128, 12, 8);
    b.pop();
    // neck, head, hooked bill, eyes
    b.color(pale);
    b.tube([[0, 0.255, 0.058], [0, 0.34, 0.108]], [0.058, 0.044], 10, false);
    b.ellipsoid(0, 0.354, 0.118, 0.054, 0.051, 0.062, 14, 10);
    b.color(yellow);
    b.tube([[0, 0.356, 0.166], [0, 0.35, 0.198]], [0.022, 0.015], 8);
    b.color([0.05, 0.04, 0.035]);
    b.tube([[0, 0.35, 0.196], [0, 0.34, 0.215], [0, 0.318, 0.213]], [0.015, 0.009, 0.001], 7);
    for (const s of [-1, 1]) {
      b.color([0.6, 0.38, 0.08]);
      b.ellipsoid(s * 0.044, 0.366, 0.146, 0.01, 0.01, 0.01, 7, 5);
      b.color([0.01, 0.008, 0.006]);
      b.ellipsoid(s * 0.052, 0.367, 0.149, 0.0045, 0.0045, 0.0045, 6, 4);
      // folded wing: a long blade from the shoulder, crossing towards the tail
      b.color(dark);
      b.tube([[s * 0.062, 0.272, 0.05], [s * 0.096, 0.205, -0.028], [s * 0.076, 0.103, -0.13], [s * 0.016, -0.015, -0.252]], [0.026, 0.047, 0.03, 0.003], 9);
      b.color(mid);
      b.tube([[s * 0.092, 0.245, 0.028], [s * 0.121, 0.168, -0.058], [s * 0.088, 0.09, -0.126]], [0.007, 0.014, 0.003], 5);
      // legs and gripping toes
      b.color(yellow);
      b.tube([[s * 0.033, 0.095, -0.012], [s * 0.04, 0.012, 0.002]], 0.014, 6);
      for (const dx of [-0.018, 0.016]) b.tube([[s * 0.04, 0.012, 0.002], [s * 0.04 + dx, 0.008, 0.045], [s * 0.04 + dx, -0.018, 0.062]], [0.009, 0.007, 0.002], 4, false);
      b.tube([[s * 0.04, 0.012, 0.002], [s * 0.04, -0.016, -0.047]], [0.009, 0.003], 4, false);
      b.color(dark);
      b.triFlat([s * 0.004, 0.088, -0.12], [s * 0.088, -0.178, -0.265], [0, -0.112, -0.232]);
      b.triFlat([s * 0.004, 0.088, -0.12], [s * 0.05, 0.07, -0.13], [s * 0.088, -0.178, -0.265]);
    }
  });
}
function sparrow() {
  return creature((b) => {
    b.color([0.3, 0.19, 0.1]);
    wing(b, 0).ellipsoid(0, 0.06, 0, 0.035, 0.038, 0.055, 9, 7);
    b.color([0.55, 0.48, 0.38]);
    b.ellipsoid(0, 0.05, 0.012, 0.028, 0.03, 0.042, 8, 6);
    wing(b, 3).color([0.35, 0.18, 0.08]);
    b.ellipsoid(0, 0.1, 0.045, 0.026, 0.025, 0.027, 8, 6);
    b.color([0.12, 0.09, 0.06]);
    b.tube([[0, 0.1, 0.068], [0, 0.094, 0.088]], [0.008, 0.001], 4);
    wing(b, 2).color([0.2, 0.12, 0.07]);
    b.tube([[0, 0.07, -0.045], [0, 0.085, -0.11]], [0.016, 0.006], 5);
    b.color([0.45, 0.28, 0.15]);
    for (const s of [-1, 1]) b.tube([[s * 0.015, 0.035, 0], [s * 0.018, 0, 0.005]], 0.004, 3, false);
  });
}
function egret() {
  return creature((b) => {
    b.color([0.93, 0.93, 0.9]);
    wing(b, 0).ellipsoid(0, 0.46, 0, 0.09, 0.11, 0.2, 12, 8);
    b.tube([[0, 0.5, -0.17], [0, 0.4, -0.34]], [0.05, 0.008], 6);
    wing(b, 3);
    b.tube([[0, 0.52, 0.13], [0, 0.66, 0.2], [0, 0.72, 0.1], [0, 0.86, 0.14]], [0.04, 0.026, 0.022, 0.024], 8);
    b.ellipsoid(0, 0.875, 0.17, 0.032, 0.03, 0.05, 8, 6);
    b.color([0.95, 0.7, 0.1]);
    b.tube([[0, 0.87, 0.21], [0, 0.85, 0.33]], [0.012, 0.002], 5);
    wing(b, 0).color([0.07, 0.07, 0.06]);
    for (const s of [-1, 1]) {
      b.tube([[s * 0.035, 0.4, 0], [s * 0.04, 0.21, -0.025], [s * 0.04, 0.005, 0.02]], 0.009, 4, false);
      for (const dx of [-0.03, 0, 0.03]) b.tube([[s * 0.04, 0.005, 0.02], [s * 0.04 + dx, 0.004, 0.085]], 0.005, 3, false);
    }
  });
}
function gull() { // pale gliding birds over the harbour
  return creature((b) => {
    b.color([0.88, 0.89, 0.9]);
    wing(b, 0).ellipsoid(0, 0, 0, 0.07, 0.07, 0.21, 9, 6);
    wing(b, 3).ellipsoid(0, 0.02, 0.22, 0.045, 0.045, 0.055, 7, 5);
    for (const s of [-1, 1]) {
      wing(b, s).color([0.78, 0.8, 0.84]);
      b.quad([s * 0.05, 0.01, 0.1], [s * 0.34, 0.04, 0.1], [s * 0.32, 0.03, -0.07], [s * 0.05, 0.01, -0.08]);
      b.color([0.2, 0.22, 0.25]);
      b.triFlat([s * 0.34, 0.04, 0.1], [s * 0.66, 0.02, -0.05], [s * 0.32, 0.03, -0.07]);
    }
    wing(b, 2).color([0.85, 0.86, 0.88]);
    b.triFlat([0, 0, -0.17], [-0.08, 0, -0.34], [0.08, 0, -0.34]);
  });
}
function catSleeping() {
  return creature((b) => {
    const orange = [0.74, 0.4, 0.12], white = [0.9, 0.86, 0.78], dark = [0.4, 0.17, 0.04], pink = [0.75, 0.36, 0.32];
    const tri = (p, q, r) => { b.triFlat(p, q, r); b.triFlat(r, q, p); };
    // a curled loaf: high haunch, lower shoulders
    b.color(orange);
    wing(b, 0).ellipsoid(0, 0.085, -0.005, 0.165, 0.092, 0.14, 20, 12);
    b.ellipsoid(-0.085, 0.1, -0.035, 0.105, 0.098, 0.105, 16, 10);
    b.ellipsoid(0.07, 0.08, 0.035, 0.09, 0.072, 0.09, 14, 9);
    b.color(dark);
    for (let i = 0; i < 6; i++) b.tube(Array.from({ length: 9 }, (_, j) => {
      const x = -0.13 + i * 0.045 + Math.sin(j * 1.1) * 0.006, a = 0.3 + (j / 8) * 2.0;
      const k = Math.sqrt(Math.max(0.1, 1 - (x * x) / (0.178 * 0.178)));
      return [x, 0.087 + Math.sin(a) * (x < -0.04 ? 0.108 : 0.09) * k, -0.005 - Math.cos(a) * 0.142 * k];
    }), 0.0085, 4, false);
    // head resting on the paws, ears up
    wing(b, 3).color(orange);
    b.ellipsoid(0.135, 0.108, 0.115, 0.082, 0.07, 0.074, 18, 12);
    for (const s of [-1, 1]) {
      const bx = 0.135 + s * 0.05;
      b.color(orange);
      tri([bx - 0.032, 0.158, 0.105], [bx + s * 0.018, 0.238, 0.098], [bx + 0.03, 0.158, 0.112]);
      b.color(pink);
      tri([bx - 0.015, 0.162, 0.115], [bx + s * 0.011, 0.213, 0.108], [bx + 0.016, 0.162, 0.119]);
      b.color(dark);
      b.tube([[0.135 + s * 0.052, 0.12, 0.178], [0.135 + s * 0.034, 0.112, 0.19], [0.135 + s * 0.016, 0.118, 0.19]], 0.0045, 4, false);
      for (const dy of [0.004, -0.008]) { b.color(white); b.tube([[0.135 + s * 0.022, 0.088 + dy, 0.192], [0.135 + s * 0.105, 0.092 + dy * 2.4, 0.168]], 0.0016, 3, false); }
    }
    b.color(dark);
    for (const dx of [-0.018, 0, 0.018]) b.tube([[0.135 + dx, 0.172, 0.12], [0.135 + dx * 0.6, 0.156, 0.165]], 0.0055, 4, false);
    b.color(white);
    b.ellipsoid(0.118, 0.081, 0.178, 0.026, 0.021, 0.02, 10, 7);
    b.ellipsoid(0.153, 0.081, 0.178, 0.026, 0.021, 0.02, 10, 7);
    b.ellipsoid(0.095, 0.03, 0.178, 0.036, 0.024, 0.045, 10, 7);
    b.ellipsoid(0.175, 0.03, 0.172, 0.036, 0.024, 0.045, 10, 7);
    b.color(pink);
    b.ellipsoid(0.1355, 0.093, 0.196, 0.011, 0.008, 0.006, 8, 5);
    // the tail drawn round to the nose
    wing(b, 2).color(orange);
    const tail = [[-0.16, 0.05, -0.03], [-0.19, 0.036, 0.09], [-0.1, 0.032, 0.175], [0.01, 0.03, 0.205], [0.09, 0.034, 0.215]];
    b.tube(tail, [0.036, 0.034, 0.03, 0.026, 0.018], 10);
    b.color(dark);
    for (const [i, f] of [[1, 0.3], [1, 0.75], [2, 0.3], [2, 0.75]]) {
      const p = tail[i], q = tail[i + 1];
      const at = (u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
      b.tube([at(f), at(f + 0.14)], 0.0365 - i * 0.004, 10, false);
    }
  });
}
function catSitting(c1, c2) {
  return creature((b) => {
    b.color(c1);
    wing(b, 0).ellipsoid(0, 0.12, -0.03, 0.095, 0.12, 0.12, 12, 8);
    b.ellipsoid(0, 0.2, 0.04, 0.07, 0.1, 0.07, 10, 8);
    b.color(c2);
    b.ellipsoid(0, 0.18, 0.085, 0.045, 0.075, 0.035, 8, 6);
    for (const s of [-1, 1]) b.tube([[s * 0.04, 0.18, 0.08], [s * 0.042, 0.01, 0.105]], 0.022, 6);
    b.color(c1);
    wing(b, 3).ellipsoid(0, 0.33, 0.065, 0.065, 0.06, 0.058, 12, 9);
    for (const s of [-1, 1]) b.triFlat([s * 0.062, 0.36, 0.06], [s * 0.052, 0.42, 0.06], [s * 0.015, 0.385, 0.075]);
    b.color([0.3, 0.45, 0.1]);
    for (const s of [-1, 1]) b.ellipsoid(s * 0.025, 0.34, 0.118, 0.009, 0.009, 0.005, 6, 4);
    b.color(c1);
    wing(b, 2).tube([[0, 0.05, -0.13], [0.09, 0.025, -0.14], [0.13, 0.025, -0.02]], [0.03, 0.025, 0.018], 7);
  });
}
function fish(body, belly) {
  return creature((b) => {
    b.color(body);
    wing(b, 0).ellipsoid(0, 0, 0.03, 0.055, 0.12, 0.28, 10, 8);
    b.color(belly);
    b.ellipsoid(0, -0.035, 0.05, 0.048, 0.08, 0.23, 8, 6);
    b.color(body);
    wing(b, 2).triFlat([0, 0, -0.22], [0, 0.13, -0.4], [0, -0.13, -0.4]);
    b.triFlat([0, 0.09, 0.08], [0, 0.18, -0.08], [0, 0.08, -0.12]);
    b.color([0.02, 0.02, 0.02]);
    wing(b, 0);
    for (const s of [-1, 1]) b.ellipsoid(s * 0.045, 0.03, 0.22, 0.012, 0.018, 0.018, 6, 4);
  });
}

export function buildCreatureProtos() {
  return {
    kite: { geometry: kite(), fade: [1800, 2200], cast: false },
    perchkite: { geometry: perchKite(), fade: [500, 700], cast: false },
    sparrow: { geometry: sparrow(), fade: [60, 90], cast: false },
    egret: { geometry: egret(), fade: [500, 700], cast: true },
    gull: { geometry: gull(), fade: [900, 1100], cast: false },
    cat: { geometry: catSleeping(), fade: [60, 90], cast: true },
    catblack: { geometry: catSitting([0.06, 0.055, 0.05], [0.8, 0.78, 0.72]), fade: [60, 90] },
    cattabby: { geometry: catSitting([0.4, 0.3, 0.18], [0.82, 0.76, 0.66]), fade: [60, 90] },
    fishsilver: { geometry: fish([0.35, 0.48, 0.55], [0.8, 0.84, 0.86]), fade: [500, 700], cast: false },
    fishgold: { geometry: fish([0.85, 0.5, 0.06], [0.95, 0.8, 0.35]), fade: [500, 700], cast: false },
    fishred: { geometry: fish([0.65, 0.15, 0.1], [0.85, 0.55, 0.45]), fade: [500, 700], cast: false },
  };
}
