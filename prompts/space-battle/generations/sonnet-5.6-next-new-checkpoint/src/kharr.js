// ---------------------------------------------------------------------------
// kharr.js — the forged fleet: Dreadnought (2.4 km), escort frigates (300 m)
// and Talon attack craft (22 m). Hulls are lofted frames covered in real
// raised armour plates, then dressed with thousands of instanced greebles.
// Local frame: +X bow, +Y up, +Z starboard. Units: metres.
// ---------------------------------------------------------------------------

// ---------------- greeble library (unit footprint ~6 m, base at y = 0) -------
let GREEBLES = null;
function buildGreebles() {
  if (GREEBLES) return GREEBLES;
  const lib = [];
  const rng = makeRng(0x9ee1);
  const M = (x, y, z, rx, ry, rz) => matAt(x, y, z, rx, ry, rz);
  { // 0: equipment box cluster
    const g = new Geo();
    g.box(4.4, 1.4, 3.6, M(0, 0.7, 0), MAT.GUN, 0.18);
    g.box(1.8, 1.1, 1.5, M(-1.1, 1.9, 0.7), MAT.DARK, 0.12);
    g.box(1.3, 0.7, 2.2, M(1.2, 1.7, -0.4), MAT.BRONZE, 0.1);
    g.box(0.7, 1.9, 0.7, M(0.2, 2.2, -1.1), MAT.BARE, 0.06);
    g.box(5.2, 0.25, 0.5, M(0, 0.12, 2.1), MAT.DARK);
    g.cyl(V3(-2.1, 0.8, -2.1), V3(2.3, 0.8, -2.1), 0.22, 0.22, 6, MAT.BARE);
    lib.push(g);
  }
  { // 1: pipe run
    const g = new Geo();
    for (let k = -1; k <= 1; k++) g.cyl(V3(-5, 0.75, k * 0.85), V3(5, 0.75, k * 0.85), 0.3 + (k === 0 ? 0.12 : 0), 0.3 + (k === 0 ? 0.12 : 0), 7, k === 0 ? MAT.BRONZE : MAT.BARE);
    for (const x of [-4.2, -1.4, 1.6, 4.1]) g.box(0.5, 1.2, 3.0, M(x, 0.55, 0), MAT.DARK, 0.08);
    g.box(1.2, 1.0, 1.2, M(0.2, 1.2, 0.85), MAT.GUN, 0.12);
    lib.push(g);
  }
  { // 2: vent stack
    const g = new Geo();
    g.box(5, 0.8, 4, M(0, 0.4, 0), MAT.GUN, 0.2);
    for (let k = 0; k < 6; k++) g.box(0.3, 0.9, 3.2, M(-1.9 + k * 0.76, 1.15, 0, 0, 0, -0.45), MAT.DARK);
    g.box(5.2, 0.35, 0.35, M(0, 1.2, 1.9), MAT.BARE);
    g.box(5.2, 0.35, 0.35, M(0, 1.2, -1.9), MAT.BARE);
    lib.push(g);
  }
  { // 3: sensor dish
    const g = new Geo();
    g.cyl(V3(0, 0, 0), V3(0, 2.2, 0), 0.8, 0.45, 8, MAT.GUN);
    const dish = new Geo();
    dish.revolveX([[0, 0.05], [0.12, 0.9], [0.45, 1.8], [0.85, 2.4]], 16, MAT.BARE);
    dish.revolveX([[0.95, 2.36], [0.55, 1.75], [0.22, 0.85], [0.1, 0.02]], 16, MAT.DARK);
    g.append(dish, M(0.2, 2.9, 0, 0, 0, 0.9));
    g.cyl(V3(0.2, 2.9, 0), V3(1.4, 4.4, 0), 0.07, 0.07, 4, MAT.BARE, false);
    g.box(2.4, 0.4, 2.4, M(0, 0.2, 0), MAT.DARK, 0.1);
    lib.push(g);
  }
  { // 4: antenna mast
    const g = new Geo();
    g.box(1.6, 0.8, 1.6, M(0, 0.4, 0), MAT.GUN, 0.15);
    g.cyl(V3(0, 0.6, 0), V3(0, 9, 0), 0.22, 0.09, 5, MAT.BARE);
    g.cyl(V3(0, 9, 0), V3(0, 14, 0), 0.06, 0.03, 4, MAT.DARK);
    for (const [y, w] of [[3.5, 2.6], [5.8, 1.8], [8.2, 1.1]]) g.cyl(V3(0, y, -w / 2), V3(0, y, w / 2), 0.07, 0.07, 4, MAT.BARE);
    g.cyl(V3(-1.3, 4.8, 0), V3(1.3, 4.8, 0), 0.07, 0.07, 4, MAT.BARE);
    lib.push(g);
  }
  { // 5: hatch
    const g = new Geo();
    g.cyl(V3(0, 0, 0), V3(0, 0.55, 0), 2.1, 1.95, 14, MAT.GUN);
    g.cyl(V3(0, 0.55, 0), V3(0, 0.8, 0), 1.45, 1.35, 14, MAT.DARK);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      g.box(0.35, 0.3, 0.35, M(Math.cos(a) * 1.75, 0.65, Math.sin(a) * 1.75), MAT.BARE, 0.05);
    }
    g.box(1.8, 0.18, 0.22, M(0, 0.92, 0), MAT.BARE);
    lib.push(g);
  }
  { // 6: tank on cradles
    const g = new Geo();
    g.cyl(V3(-2.6, 1.7, 0), V3(2.6, 1.7, 0), 1.3, 1.3, 12, MAT.BRONZE, false);
    g.cyl(V3(-3.4, 1.7, 0), V3(-2.6, 1.7, 0), 0.4, 1.3, 12, MAT.BRONZE);
    g.cyl(V3(2.6, 1.7, 0), V3(3.4, 1.7, 0), 1.3, 0.4, 12, MAT.BRONZE);
    for (const x of [-1.7, 1.7]) g.box(0.55, 1.9, 3.0, M(x, 0.9, 0), MAT.DARK, 0.1);
    g.cyl(V3(-1.7, 3.0, 0), V3(1.7, 3.0, 0), 0.13, 0.13, 5, MAT.BARE);
    lib.push(g);
  }
  { // 7: conduit elbow
    const g = new Geo();
    const pts = [V3(-4, 0.5, -1.5), V3(-1.5, 0.9, -1.5), V3(0, 0.9, 0), V3(0, 0.9, 2.5), V3(2.5, 0.9, 2.5), V3(4, 0.4, 2.5)];
    for (let i = 0; i < pts.length - 1; i++) {
      g.cyl(pts[i], pts[i + 1], 0.48, 0.48, 8, MAT.DARK, false);
      g.box(1.15, 1.15, 1.15, M(pts[i + 1].x, pts[i + 1].y, pts[i + 1].z), MAT.GUN, 0.3);
    }
    g.cyl(V3(-4, 0.3, 0.6), V3(2, 0.3, -2.4), 0.18, 0.18, 5, MAT.BARE);
    lib.push(g);
  }
  { // 8: point-defence nub
    const g = new Geo();
    g.cyl(V3(0, 0, 0), V3(0, 1.0, 0), 2.0, 1.75, 12, MAT.DARK);
    g.ellipsoid(V3(0, 1.5, 0), 1.55, 1.2, 1.55, 12, 8, MAT.GUN);
    for (const z of [-0.55, 0.55]) {
      g.cyl(V3(0.6, 1.8, z), V3(4.2, 2.2, z), 0.17, 0.14, 6, MAT.BARE);
      g.cyl(V3(3.8, 2.16, z), V3(4.3, 2.21, z), 0.27, 0.27, 6, MAT.BLACK);
    }
    g.box(0.9, 0.7, 1.9, M(0.4, 1.7, 0), MAT.BRONZE, 0.1);
    lib.push(g);
  }
  { // 9: heat-exchanger comb
    const g = new Geo();
    g.box(4.5, 0.5, 3.4, M(0, 0.25, 0), MAT.DARK, 0.1);
    for (let k = 0; k < 11; k++) g.box(0.12, 1.5, 3.0, M(-2 + k * 0.4, 1.2, 0), MAT.BARE);
    g.cyl(V3(-2.4, 1.9, 1.7), V3(2.4, 1.9, 1.7), 0.2, 0.2, 6, MAT.BRONZE);
    lib.push(g);
  }
  { // 10: guard rail / catwalk
    const g = new Geo();
    g.box(10, 0.18, 1.2, M(0, 0.6, 0), MAT.DARK);
    for (let k = 0; k < 9; k++) {
      g.box(0.1, 1.1, 0.1, M(-4.8 + k * 1.2, 1.2, 0.55), MAT.BARE);
      if (k % 3 === 0) g.box(0.35, 0.6, 1.0, M(-4.8 + k * 1.2, 0.3, 0), MAT.GUN);
    }
    g.cyl(V3(-4.8, 1.75, 0.55), V3(4.8, 1.75, 0.55), 0.07, 0.07, 4, MAT.BARE);
    lib.push(g);
  }
  { // 11: docking clamp
    const g = new Geo();
    g.box(3.4, 1.0, 3.4, M(0, 0.5, 0), MAT.HAZARD, 0.2);
    for (const s of [-1, 1]) {
      g.box(0.8, 2.6, 2.0, M(s * 1.5, 2.0, 0, 0, 0, s * 0.35), MAT.GUN, 0.18);
      g.box(1.2, 0.7, 1.8, M(s * 1.45, 3.4, 0), MAT.DARK, 0.15);
      g.cyl(V3(0, 1.1, 0.9), V3(s * 1.3, 2.4, 0.9), 0.17, 0.17, 6, MAT.BARE);
    }
    lib.push(g);
  }
  void rng;
  GREEBLES = lib.map((g) => g.build());
  return GREEBLES;
}
const GREEBLE_WEIGHTS = [0.22, 0.15, 0.1, 0.045, 0.035, 0.08, 0.06, 0.08, 0.035, 0.07, 0.07, 0.025];

function pickWeighted(rng, w) {
  let r = rng.f() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) {
    r -= w[i];
    if (r <= 0) return i;
  }
  return w.length - 1;
}

// ---------------- plating ---------------------------------------------------
const bilerp = (c, u, v) => {
  const a = vlerp(c[0], c[1], u), b = vlerp(c[3], c[2], u);
  return vlerp(a, b, v);
};

// Cover a quad (corners CCW from outside) with armour plates.
// ctx: {geo, rng, maxTile, minTile, hMin, hMax, gap, ports, tiles, scale}
function plateQuad(ctx, c, opt = {}) {
  const { geo, rng } = ctx;
  const n = V3().subVectors(c[2], c[0]).cross(V3().subVectors(c[3], c[1]));
  if (n.lengthSq() < 1e-6) return;
  n.normalize();
  geo.quad(c[0], c[1], c[2], c[3], MAT.DARK, { p2: rng.f() });
  const lu = (c[0].distanceTo(c[1]) + c[3].distanceTo(c[2])) / 2;
  const lv = (c[0].distanceTo(c[3]) + c[1].distanceTo(c[2])) / 2;
  const maxT = opt.maxTile ?? ctx.maxTile, minT = opt.minTile ?? ctx.minTile;
  const leaves = [];
  const split = (u0, v0, u1, v1, depth) => {
    const w = (u1 - u0) * lu, h = (v1 - v0) * lv;
    const big = Math.max(w, h);
    if (big > maxT || (big > minT * 2 && depth < 9 && rng.f() < 0.55)) {
      const r = rng.range(0.32, 0.68);
      if (w >= h) {
        const um = lerp(u0, u1, r);
        split(u0, v0, um, v1, depth + 1);
        split(um, v0, u1, v1, depth + 1);
      } else {
        const vm = lerp(v0, v1, r);
        split(u0, v0, u1, vm, depth + 1);
        split(u0, vm, u1, v1, depth + 1);
      }
    } else leaves.push([u0, v0, u1, v1]);
  };
  split(0, 0, 1, 1, 0);
  for (const [u0, v0, u1, v1] of leaves) {
    const q = [bilerp(c, u0, v0), bilerp(c, u1, v0), bilerp(c, u1, v1), bilerp(c, u0, v1)];
    const cen = V3().add(q[0]).add(q[1]).add(q[2]).add(q[3]).multiplyScalar(0.25);
    const w = q[0].distanceTo(q[1]), h = q[0].distanceTo(q[3]);
    if (Math.min(w, h) < ctx.gap * 5) continue;
    let scorch = 0;
    for (const port of ctx.ports) {
      const d = cen.distanceTo(port.pos);
      if (d < port.r) scorch = Math.max(scorch, (1 - d / port.r) * port.s);
    }
    // armour is painted in large coherent zones, not tile by tile
    const roll = rng.f();
    const zs = 190 * ctx.scale;
    const zone = fbm1(cen.x / zs + 3.1, 7) * 0.8 + fbm1((cen.y * 1.7 + cen.z) / zs + 11.3, 19) * 0.7;
    let mat = MAT.GUN;
    if (opt.mat != null) mat = opt.mat;
    else if (zone > 0.30) mat = roll < 0.8 ? MAT.BRONZE : MAT.DARK;
    else if (zone < -0.34) mat = roll < 0.75 ? MAT.DARK : MAT.GUN;
    else if (roll < 0.05) mat = MAT.DARK;
    if (opt.mat == null) {
      const r2 = rng.f();
      if (r2 < 0.018 && w > 9 * ctx.scale && h > 9 * ctx.scale) mat = MAT.GLYPH;
      else if (r2 < 0.055) mat = MAT.GRILLE;
      else if (r2 < 0.062 && Math.min(w, h) < 11 * ctx.scale) mat = MAT.HAZARD;
    }
    const seed = rng.f();
    const recessed = rng.f() < 0.055 && opt.mat == null;
    const hgt = recessed ? 0.05 * ctx.scale : rng.range(ctx.hMin, ctx.hMax) * (rng.f() < 0.12 ? 2.1 : 1);
    if (!recessed) {
      geo.plate(q, n, hgt, ctx.gap, ctx.gap * 1.3, mat, { p1: scorch, p2: seed });
      if (rng.f() < 0.27 && Math.min(w, h) > 8 * ctx.scale) {
        const a = rng.range(0.1, 0.35), b = rng.range(0.55, 0.9), c2 = rng.range(0.1, 0.35), d = rng.range(0.55, 0.9);
        const sub = [bilerp(q, a, c2), bilerp(q, b, c2), bilerp(q, b, d), bilerp(q, a, d)].map((p) => p.clone().addScaledVector(n, hgt));
        geo.plate(sub, n, rng.range(0.3, 1.3) * ctx.scale, 0.02 * ctx.scale, ctx.gap, rng.f() < 0.5 ? MAT.DARK : mat, { p1: scorch, p2: rng.f() });
      }
    }
    const tu = V3().subVectors(q[1], q[0]).normalize();
    ctx.tiles.push({ pos: cen.clone().addScaledVector(n, hgt), n: n.clone(), u: tu, w, h, recessed, scorch });
  }
}

// ---------------- greeble scattering -----------------------------------------
function scatterGreebles(ctx, tiles, density, out, opt = {}) {
  const { rng } = ctx;
  const sc = ctx.scale;
  for (const t of tiles) {
    const area = t.w * t.h;
    const expected = (area / (230 * sc * sc)) * density * (t.recessed ? 3.5 : 1);
    let count = Math.floor(expected) + (rng.f() < expected % 1 ? 1 : 0);
    count = Math.min(count, 9);
    const v = V3().crossVectors(t.n, t.u).normalize();
    for (let i = 0; i < count; i++) {
      const type = t.recessed ? pickWeighted(rng, [0.1, 0.4, 0.1, 0, 0, 0.05, 0.1, 0.25, 0, 0.1, 0, 0]) : pickWeighted(rng, opt.weights || GREEBLE_WEIGHTS);
      const s = sc * rng.range(0.42, 1.15) * (rng.f() < 0.04 ? 1.9 : 1);
      const reach = [3, 5.5, 3, 3, 2, 2.5, 4, 4.5, 3, 3, 5.5, 2.5][type] * s;
      const mu = Math.max(0, t.w / 2 - reach * 0.8), mv = Math.max(0, t.h / 2 - reach * 0.6);
      if (reach > Math.max(t.w, t.h) * 0.75) continue;
      const pos = t.pos.clone().addScaledVector(t.u, rng.range(-mu, mu)).addScaledVector(v, rng.range(-mv, mv));
      const rot = rng.int(0, 3);
      const fwd = rot === 0 ? t.u.clone() : rot === 1 ? v.clone() : rot === 2 ? t.u.clone().negate() : v.clone().negate();
      if (t.w > t.h * 1.6 && (type === 1 || type === 10)) fwd.copy(t.u);
      out[type].m.push(frameMatrix(pos, t.n, fwd, s));
      out[type].inst.push([rng.f(), t.scorch, 0, 0]);
    }
  }
}
const newGreebleSet = () => GREEBLE_WEIGHTS.map(() => ({ m: [], inst: [] }));
function greebleMeshes(set, material) {
  const lib = buildGreebles();
  const meshes = [];
  set.forEach((s, i) => {
    if (!s.m.length) return;
    const mesh = instanced(lib[i], material, s.m, s.inst);
    mesh.userData.greeble = true;
    meshes.push(mesh);
  });
  return meshes;
}

// ---------------- lamps (windows, nav lights, strobes) ------------------------
let LAMP_BOX = null;
function lampSet() {
  return { m: [], inst: [] };
}
function addLamp(set, pos, n, u, sx, sy, color, intensity, blink = 0, depth = 0.25) {
  const v = V3().crossVectors(n, u).normalize();
  const m = new THREE.Matrix4().makeBasis(u.clone().normalize().multiplyScalar(sx), v.multiplyScalar(sy), n.clone().normalize().multiplyScalar(depth));
  m.setPosition(pos);
  set.m.push(m);
  set.inst.push([color[0] * intensity, color[1] * intensity, color[2] * intensity, blink]);
}
function lampMesh(set, material) {
  if (!LAMP_BOX) {
    const g = new Geo();
    g.boxAt(1, 1, 1, 0, 0, 0, MAT.GUN);
    LAMP_BOX = g.build();
  }
  return instanced(LAMP_BOX, material, set.m, set.inst);
}
const WARM = [1.0, 0.72, 0.42], COOLW = [0.78, 0.86, 1.0], AMBER = [1.0, 0.45, 0.1], RED = [1.0, 0.06, 0.03], GREEN = [0.05, 1.0, 0.35];

// rows of small lit windows across a face (corners CCW from outside)
function windowRows(lamps, rng, c, rows, spacing, size, p = 0.55) {
  const n = V3().subVectors(c[2], c[0]).cross(V3().subVectors(c[3], c[1])).normalize();
  for (let r = 0; r < rows.length; r++) {
    const v = rows[r];
    const a = bilerp(c, 0.04, v), b = bilerp(c, 0.96, v);
    const len = a.distanceTo(b);
    const u = V3().subVectors(b, a).normalize();
    const count = Math.floor(len / spacing);
    let run = false;
    for (let i = 0; i < count; i++) {
      if (rng.f() < 0.18) run = !run;
      if (!run || rng.f() > p + 0.35) continue;
      const col = rng.f() < 0.08 ? COOLW : rng.f() < 0.12 ? AMBER : WARM;
      const pos = a.clone().addScaledVector(u, (i + 0.5) * spacing).addScaledVector(n, 2.1 * Math.min(1, size[1]));
      addLamp(lamps, pos, n, u, size[0], size[1], col, rng.range(1.2, 4.2));
    }
  }
}

// ---------------- hull loft ---------------------------------------------------
// profile rows: [x, halfWidth, top, bottom]
const ringPts = (W, T, B) => [
  [-0.55 * W, T], [0.55 * W, T], [W, 0.36 * T], [W, 0], [W, -0.32 * B],
  [0.6 * W, -B], [-0.6 * W, -B], [-W, -0.32 * B], [-W, 0], [-W, 0.36 * T],
];
const UPPER_EDGES = new Set([0, 1, 2, 8, 9]);

function profileAt(profile, x) {
  if (x <= profile[0][0]) return profile[0].slice(1);
  for (let i = 1; i < profile.length; i++) {
    if (x <= profile[i][0]) {
      const a = profile[i - 1], b = profile[i];
      const t = (x - a[0]) / (b[0] - a[0]);
      return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
    }
  }
  return profile[profile.length - 1].slice(1);
}

// ctxFor(edgeIndex) returns the plating context to use for that face strip
function loftHull(profile, ctxFor, optFor) {
  for (let i = 0; i < profile.length - 1; i++) {
    const [x0, W0, T0, B0] = profile[i], [x1, W1, T1, B1] = profile[i + 1];
    const r0 = ringPts(W0, T0, B0), r1 = ringPts(W1, T1, B1);
    for (let e = 0; e < 10; e++) {
      const f = (e + 1) % 10;
      const A = V3(x0, r0[e][1], r0[e][0]), B = V3(x1, r1[e][1], r1[e][0]), C = V3(x1, r1[f][1], r1[f][0]), D = V3(x0, r0[f][1], r0[f][0]);
      const ctx = ctxFor(e);
      plateQuad(ctx, [A, D, C, B], optFor ? optFor(e, i) : undefined);
    }
  }
  // end caps (bow and stern), split along the cut line y = 0
  for (const [idx, dirX] of [[0, -1], [profile.length - 1, 1]]) {
    const [x, W, T, B] = profile[idx];
    const P = (z, y) => V3(x, y, z);
    const upper = [
      [[W, 0], [-W, 0], [-W, 0.36 * T], [W, 0.36 * T]],
      [[W, 0.36 * T], [-W, 0.36 * T], [-0.55 * W, T], [0.55 * W, T]],
    ];
    const lower = [
      [[W, -0.32 * B], [-W, -0.32 * B], [-W, 0], [W, 0]],
      [[0.6 * W, -B], [-0.6 * W, -B], [-W, -0.32 * B], [W, -0.32 * B]],
    ];
    for (const [quads, e] of [[upper, 0], [lower, 5]]) {
      for (const q of quads) {
        let pts = q.map(([z, y]) => P(z, y));
        if (dirX < 0) pts = [pts[1], pts[0], pts[3], pts[2]];
        plateQuad(ctxFor(e), pts);
      }
    }
  }
}

// a tapered deckhouse block with plated faces. Returns the four side quads.
function deckBlock(ctx, x0, x1, y0, y1, w0, w1, inset = 8, opt, zc = 0) {
  const P = (x, y, z) => V3(x, y, z + zc);
  const a = P(x0, y0, -w0), b = P(x1, y0, -w0), c = P(x1, y0, w0), d = P(x0, y0, w0);
  const e = P(x0 + inset, y1, -w1), f = P(x1 - inset, y1, -w1), g = P(x1 - inset, y1, w1), h = P(x0 + inset, y1, w1);
  const faces = {
    top: [e, h, g, f],
    port: [b, a, e, f],
    stbd: [d, c, g, h],
    fore: [c, b, f, g],
    aft: [a, d, h, e],
  };
  for (const k of Object.keys(faces)) plateQuad(ctx, faces[k], opt);
  return faces;
}

// ---------------- turrets ------------------------------------------------------
let TURRET_GEO = null;
function turretGeometry() {
  if (TURRET_GEO) return TURRET_GEO;
  const base = new Geo();
  base.cyl(V3(0, 0, 0), V3(0, 2.2, 0), 11.5, 10.8, 20, MAT.DARK);
  base.cyl(V3(0, 2.2, 0), V3(0, 3.4, 0), 9.6, 9.2, 20, MAT.BARE);
  // armoured gunhouse: faceted wedge
  const P = (x, y, z) => V3(x, y, z);
  const lo = [P(-9, 3.4, -8), P(7, 3.4, -8), P(10.5, 3.4, -4), P(10.5, 3.4, 4), P(7, 3.4, 8), P(-9, 3.4, 8)];
  const hi = [P(-8, 9.2, -6.2), P(4, 9.2, -6.2), P(7.2, 7.6, -3), P(7.2, 7.6, 3), P(4, 9.2, 6.2), P(-8, 9.2, 6.2)];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    base.quad(lo[j], lo[i], hi[i], hi[j], i === 2 ? MAT.DARK : MAT.GUN, { p1: i === 2 ? 0.8 : 0.1, p2: i * 0.13 });
  }
  base.quad(hi[0], hi[5], hi[4], hi[1], MAT.GUN, { p2: 0.77 });
  base.quad(hi[1], hi[4], hi[3], hi[2], MAT.GUN, { p2: 0.31 });
  base.box(4, 1.4, 3.2, matAt(-3, 9.9, -2.6), MAT.BRONZE, 0.3);
  base.box(2.2, 2.0, 2.2, matAt(-6, 10.1, 3.2), MAT.DARK, 0.3);
  base.cyl(V3(-6, 11, 3.2), V3(-6, 14.5, 3.2), 0.18, 0.1, 5, MAT.BARE);
  for (const z of [-8.4, 8.4]) base.box(10, 3, 1.2, matAt(-2, 5.4, z), MAT.DARK, 0.3, { p1: 0.3 });

  const barrels = new Geo(); // pivot at origin, pointing +X
  barrels.box(5, 3.6, 9, matAt(1.5, 0, 0), MAT.DARK, 0.5, { p1: 0.5 });
  for (const z of [-3.1, 3.1]) {
    barrels.cyl(V3(3, 0, z), V3(12, 0, z), 1.35, 1.2, 12, MAT.GUN, true, { p1: 0.25 });
    barrels.cyl(V3(12, 0, z), V3(24, 0, z), 0.85, 0.8, 12, MAT.BARE);
    for (let k = 0; k < 5; k++) barrels.cyl(V3(13 + k * 1.9, 0, z), V3(13.7 + k * 1.9, 0, z), 1.12, 1.12, 10, MAT.BRONZE);
    barrels.cyl(V3(23.4, 0, z), V3(26, 0, z), 1.2, 1.2, 12, MAT.BLACK, true, { p1: 1 });
  }
  TURRET_GEO = { base: base.build(), barrels: barrels.build() };
  return TURRET_GEO;
}

// ---------------- radiators, nozzles ------------------------------------------
function radiatorFin(geo, rootA, rootB, outDir, span, sweep) {
  // rootA (aft) -> rootB (fore) along the hull; outDir is the span direction
  const o = outDir.clone().normalize();
  const tipA = rootA.clone().addScaledVector(o, span).add(V3(-sweep * 0.3, 0, 0));
  const tipB = rootB.clone().addScaledVector(o, span * 0.82).add(V3(-sweep, 0, 0));
  const n = V3().subVectors(rootB, rootA).cross(o).normalize();
  const th = 1.3;
  const off = n.clone().multiplyScalar(th);
  const len = rootA.distanceTo(rootB);
  // two faces with tile coords: u along the root, v outward
  const face = (a, b, c, d, nn, under) => {
    const i0 = geo.v(a, nn, MAT.RADIATOR, 0, 0.3, 0, 0, 0, len, span);
    const i1 = geo.v(b, nn, MAT.RADIATOR, 0, 0.3, 0, len, 0, len, span);
    const i2 = geo.v(c, nn, MAT.RADIATOR, 0, 0.3, 0, len, span, len, span);
    const i3 = geo.v(d, nn, MAT.RADIATOR, 0, 0.3, 0, 0, span, len, span);
    if (under) geo.i.push(i0, i2, i1, i0, i3, i2);
    else geo.i.push(i0, i1, i2, i0, i2, i3);
  };
  // rootB-rootA cross outDir is the normal of the first face, so that order is counter-clockwise from +n
  face(rootA.clone().add(off), rootB.clone().add(off), tipB.clone().add(off), tipA.clone().add(off), n, false);
  face(rootA.clone().sub(off), rootB.clone().sub(off), tipB.clone().sub(off), tipA.clone().sub(off), n.clone().negate(), true);
  // frame spars
  const spar = (a, b, r) => geo.cyl(a, b, r, r * 0.6, 6, MAT.DARK);
  for (let k = 0; k <= 4; k++) {
    const u = k / 4;
    spar(vlerp(rootA, rootB, u), vlerp(tipA, tipB, u), k === 0 || k === 4 ? 3.2 : 1.7);
  }
  spar(tipA, tipB, 2.6);
  spar(rootA, rootB, 4.5);
}

function nozzle(geo, x, y, z, R) {
  const outer = [[x - R * 1.7, R * 1.02], [x - R * 1.45, R * 0.98], [x - R * 1.4, R * 1.07], [x - R * 1.2, R * 0.95], [x - R * 0.6, R * 0.74], [x - R * 0.55, R * 0.84], [x - R * 0.35, R * 0.8], [x, R * 0.66]];
  geo.revolveX(outer, 28, MAT.BRONZE, V3(0, y, z));
  const innerProfile = [[x - R * 0.1, R * 0.2], [x - R * 0.35, R * 0.45], [x - R * 0.9, R * 0.74], [x - R * 1.7, R * 0.93]];
  // inner wall (reverse order => normals point at the axis); v carries heat radius
  const rev = innerProfile.slice().reverse();
  geo.revolveX(rev, 28, MAT.NOZZLE, V3(0, y, z), { p3: 0.25 });
  // lip
  geo.revolveX([[x - R * 1.7, R * 0.93], [x - R * 1.7, R * 1.02]].reverse(), 28, MAT.DARK, V3(0, y, z));
  // throat disc
  const c = V3(x - R * 0.12, y, z);
  const nn = V3(-1, 0, 0);
  const ci = geo.v(c, nn, MAT.NOZZLE, 0, 0, 1);
  const first = geo.count;
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * TAU;
    geo.v(V3(c.x, y + Math.cos(a) * R * 0.3, z + Math.sin(a) * R * 0.3), nn, MAT.NOZZLE, 0, 0, 0.55);
  }
  for (let k = 0; k < 24; k++) geo.tri(ci, first + k + 1, first + k);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    geo.cyl(V3(x - R * 0.05, y + Math.cos(a) * R * 0.8, z + Math.sin(a) * R * 0.8), V3(x - R * 1.15, y + Math.cos(a) * R * 1.0, z + Math.sin(a) * R * 1.0), R * 0.055, R * 0.035, 6, MAT.BARE);
  }
}

// ============================ DREADNOUGHT ====================================
const DREAD_PROFILE = [
  [-1200, 240, 92, 88], [-1080, 292, 112, 100], [-720, 278, 122, 96], [-260, 205, 100, 82],
  [160, 150, 78, 68], [430, 118, 68, 60], [650, 124, 70, 62], [705, 270, 104, 86],
  [900, 305, 122, 94], [1050, 292, 112, 90], [1125, 215, 92, 78], [1200, 135, 64, 56],
];
const DRIVER = { y: -138, x0: -760, x1: 1300 };
const DREAD_ENGINES = [
  { x: -1200, y: 36, z: -105, r: 52 }, { x: -1200, y: 36, z: 105, r: 52 },
  { x: -1200, y: -46, z: -100, r: 40 }, { x: -1200, y: -46, z: 100, r: 40 },
  { x: -1200, y: 0, z: -196, r: 30 }, { x: -1200, y: 0, z: 196, r: 30 },
];
const DREAD_BAYS = [
  { x: 96, z: 138, side: 1 }, { x: -190, z: 178, side: 1 },
  { x: 96, z: -138, side: -1 }, { x: -190, z: -178, side: -1 },
];
const BAY_SIZE = { l: 132, w: 56, h: 40, top: -52 };

function buildDreadnought(seed = 11) {
  const rng = makeRng(seed);
  const uniforms = makeShipUniforms({ uDetail: { value: 1 }, uSeed: { value: 0.37 } });
  const material = makeShipMaterial('kharr', uniforms);
  const greebleMat = makeShipMaterial('kharr', uniforms, { INSTDATA: 1 });
  const lampMat = makeLampMaterial(uniforms);
  const upper = new Geo(), lower = new Geo();
  const profile = DREAD_PROFILE;

  // ---- turret layout (needed first so that plating knows where to scorch) ----
  const turrets = [];
  const addTurret = (pos, n, fwd, scale, half) => turrets.push({ pos, n: n.clone().normalize(), fwd: fwd.clone().normalize(), scale, half, id: turrets.length });
  for (let x = -985; x <= 1020; x += 88) {
    if (x > 560 && x < 740) continue;
    const [W, T, B] = profileAt(profile, x);
    const dW = (profileAt(profile, x + 12)[0] - profileAt(profile, x - 12)[0]) / 24;
    for (const s of [1, -1]) {
      const n = V3(-dW, 0, s);
      addTurret(V3(x, 0.19 * T, s * (W + 2.5)), n, V3(1, 0, 0), 0.86, 0);
      addTurret(V3(x + 41, -0.165 * B, s * (profileAt(profile, x + 41)[0] + 2.5)), n, V3(1, 0, 0), 0.8, 1);
    }
  }
  for (const [x, z] of [[820, -170], [820, 170], [985, -150], [985, 150], [320, -40], [320, 40], [-140, -122], [-140, 122], [60, -92], [60, 92]]) {
    const T = profileAt(profile, x)[1];
    addTurret(V3(x, T + 2.4, z), V3(0, 1, 0), V3(1, 0, 0), 1.55, 0);
  }

  const ports = turrets.map((t) => ({ pos: t.pos, r: 30 * t.scale, s: 0.85 }));
  for (const e of DREAD_ENGINES) ports.push({ pos: V3(e.x, e.y, e.z), r: e.r * 2.2, s: 0.7 });

  const mkCtx = (geo, tiles, o = {}) => Object.assign({
    geo, rng, tiles, ports, scale: 1, maxTile: 36, minTile: 8, hMin: 0.35, hMax: 2.2, gap: 0.28,
  }, o);
  const upTiles = [], loTiles = [];
  const ctxUp = mkCtx(upper, upTiles), ctxLo = mkCtx(lower, loTiles);
  loftHull(profile, (e) => (UPPER_EDGES.has(e) ? ctxUp : ctxLo));

  // ---- stepped cathedral superstructure --------------------------------------
  const superTiles = [];
  const sc = mkCtx(upper, superTiles, { maxTile: 22, minTile: 5, hMin: 0.2, hMax: 1.1, gap: 0.18 });
  const lamps = [lampSet(), lampSet()]; // upper, lower
  const tiers = [
    [-960, -300, 108, 158, 134, 118, 16],
    [-915, -385, 154, 196, 98, 86, 14],
    [-870, -465, 192, 236, 70, 60, 12],
    [-825, -545, 232, 290, 46, 38, 11],
    [-775, -620, 286, 372, 27, 19, 10],
  ];
  tiers.forEach((t, i) => {
    const [x0, x1, y0, y1, w0, w1, inset] = t;
    const f = deckBlock(sc, x0, x1, y0, y1, w0, w1, inset);
    const rows = i < 2 ? [0.3, 0.55, 0.8] : [0.35, 0.68];
    windowRows(lamps[0], rng, f.port, rows, 4.2, [1.9, 0.95]);
    windowRows(lamps[0], rng, f.stbd, rows, 4.2, [1.9, 0.95]);
    windowRows(lamps[0], rng, f.fore, rows, 4.4, [1.9, 0.95], 0.4);
    // flying buttresses
    if (i < 4) {
      const prevW = i === 0 ? 190 : tiers[i - 1][5];
      for (let x = x0 + 40; x < x1 - 30; x += 62 - i * 6) {
        for (const s of [1, -1]) {
          const top = V3(x, y1 - 5, s * (w1 + 1));
          const foot = V3(x, y0 + 1, s * Math.min(prevW - 8, w0 + 30 - i * 4));
          const inner = V3(x, y0 + 1, s * (w0 - 2));
          for (const dx of [-3.2, 3.2]) {
            const a = top.clone().add(V3(dx, 0, 0)), b = foot.clone().add(V3(dx, 0, 0)), c = inner.clone().add(V3(dx, 0, 0));
            if (dx * s > 0) upper.face3(a, b, c, MAT.GUN, { p2: rng.f() });
            else upper.face3(a, c, b, MAT.GUN, { p2: rng.f() });
          }
          const o = V3(3.2, 0, 0);
          const q = [top.clone().sub(o), foot.clone().sub(o), foot.clone().add(o), top.clone().add(o)];
          if (s > 0) upper.quad(q[0], q[1], q[2], q[3], MAT.BRONZE, { p2: rng.f() });
          else upper.quad(q[3], q[2], q[1], q[0], MAT.BRONZE, { p2: rng.f() });
        }
      }
    }
    // pinnacles at the corners
    for (const [x, z] of [[x0 + inset + 3, w1 - 3], [x1 - inset - 3, w1 - 3], [x0 + inset + 3, -w1 + 3], [x1 - inset - 3, -w1 + 3]]) {
      const h = 18 + rng.f() * 34;
      upper.crystal(V3(x, y1 - 1, z), V3(x, y1 + h, z), 3.4, 6, MAT.GUN);
      upper.cyl(V3(x, y1 + h * 0.7, z), V3(x, y1 + h * 1.55, z), 0.5, 0.15, 5, MAT.BARE);
      addLamp(lamps[0], V3(x, y1 + h * 1.55, z), V3(0, 1, 0), V3(1, 0, 0), 1.2, 1.2, rng.f() < 0.5 ? RED : COOLW, 18, rng.range(1.4, 2.8), 1.2);
    }
  });
  // spire
  upper.crystal(V3(-700, 370, 0), V3(-700, 470, 0), 9, 8, MAT.BRONZE);
  upper.cyl(V3(-700, 430, 0), V3(-700, 540, 0), 1.6, 0.35, 8, MAT.BARE);
  for (let k = 0; k < 5; k++) upper.cyl(V3(-700, 460 + k * 15, -16 + k * 2.4), V3(-700, 460 + k * 15, 16 - k * 2.4), 0.45, 0.45, 5, MAT.BARE);
  addLamp(lamps[0], V3(-700, 541, 0), V3(0, 1, 0), V3(1, 0, 0), 2.2, 2.2, COOLW, 60, 1.35, 2.2);
  // bridge: red-lit window band on the fourth tier, hulking shapes behind it
  {
    const x = -556;
    const q = [V3(x + 3.4, 262, 36), V3(x + 3.4, 262, -36), V3(x - 0.2, 273, -34), V3(x - 0.2, 273, 34)];
    upper.quad(q[0], q[1], q[2], q[3], MAT.REDLIT, { p2: 0.2, w: 72, h: 11.5 });
    upper.box(5, 3, 80, matAt(x + 3, 276, 0), MAT.DARK, 0.8);
    upper.box(7, 2.6, 80, matAt(x + 4, 260, 0), MAT.DARK, 0.7);
    for (let z = -36; z <= 36; z += 9) upper.box(1.2, 13.5, 0.9, matAt(x + 2.4, 267.5, z, 0, 0, 0.3), MAT.DARK);
  }

  // forward dorsal spine along the neck
  {
    let prev = null;
    for (let x = -300; x <= 560; x += 86) {
      const T = profileAt(profile, x)[1];
      if (prev !== null) {
        const f = deckBlock(sc, x - 80, x - 4, T - 3, T + 17 + rng.range(-5, 9), 30, 20, 7);
        windowRows(lamps[0], rng, f.port, [0.55], 4.5, [1.7, 0.85], 0.4);
        windowRows(lamps[0], rng, f.stbd, [0.55], 4.5, [1.7, 0.85], 0.4);
      }
      prev = x;
    }
    for (const x of [-210, 120, 470]) {
      const T = profileAt(profile, x)[1];
      upper.ellipsoid(V3(x, T + 22, 0), 17, 12, 17, 20, 10, MAT.GUN, { p2: 0.4 });
    }
  }
  // hammer-head armour crests and sensor farm
  for (const s of [1, -1]) {
    const f = deckBlock(sc, 760, 1030, 108, 134, 42, 30, 18);
    void f;
    const g2 = deckBlock(mkCtx(upper, superTiles, { maxTile: 18, minTile: 5, hMin: 0.2, hMax: 0.9, gap: 0.16 }), 790, 940, 100, 140, 1, 1, 4);
    void g2;
    for (let k = 0; k < 9; k++) {
      const x = 750 + k * 36 + rng.range(-6, 6), z = s * rng.range(210, 262);
      const T = profileAt(profile, x)[1];
      const h = rng.range(14, 46);
      upper.cyl(V3(x, T - 5, z), V3(x, T + h, z + s * h * 0.15), 1.2, 0.25, 6, MAT.BARE);
      upper.box(5, 4, 5, matAt(x, T, z), MAT.GUN, 0.8);
    }
  }
  // long side sponsons with window galleries
  for (const s of [1, -1]) {
    for (const [xa, xb] of [[-1040, -760], [-720, -420], [-380, -120], [760, 1040]]) {
      const Wa = profileAt(profile, xa)[0], Wb = profileAt(profile, xb)[0];
      const q = s > 0
        ? [V3(xa, -2 + 3, Wa + 4), V3(xb, 1, Wb + 4), V3(xb, 9, Wb + 4), V3(xa, 9, Wa + 4)]
        : [V3(xb, 1, -Wb - 4), V3(xa, 1, -Wa - 4), V3(xa, 9, -Wa - 4), V3(xb, 9, -Wb - 4)];
      windowRows(lamps[0], rng, q, [0.5], 3.8, [1.8, 0.9], 0.5);
    }
    for (const [xa, xb, yy] of [[-900, -300, -30], [-100, 420, -26], [740, 1040, -34]]) {
      const Wa = profileAt(profile, xa)[0], Wb = profileAt(profile, xb)[0];
      const q = s > 0
        ? [V3(xa, yy, Wa + 1), V3(xb, yy, Wb + 1), V3(xb, yy + 4, Wb + 1), V3(xa, yy + 4, Wa + 1)]
        : [V3(xb, yy, -Wb - 1), V3(xa, yy, -Wa - 1), V3(xa, yy + 4, -Wa - 1), V3(xb, yy + 4, -Wb - 1)];
      windowRows(lamps[1], rng, q, [0.5], 4.6, [1.8, 0.9], 0.4);
    }
  }

  // ---- mid-scale deck works: conduit runs, blockhouses, trench walls, masts ----
  {
    const dr = makeRng(seed + 505);
    const deckY = (x, z) => {
      const [W, T] = profileAt(profile, x);
      const az = Math.abs(z);
      return az <= 0.55 * W ? T : T - ((az - 0.55 * W) / (0.45 * W)) * 0.64 * T;
    };
    const bm = mkCtx(upper, [], { maxTile: 9, minTile: 3, hMin: 0.15, hMax: 0.6, gap: 0.1 });
    // conduit bundles with clamps running fore and aft
    for (const s of [1, -1]) {
      for (const [xa, xb, zf] of [[-250, 650, 0.50], [-250, 150, 0.30], [190, 640, 0.70], [-1050, -330, 0.68], [760, 1040, 0.36]]) {
        for (let x = xa; x < xb; x += 24) {
          const za = s * profileAt(profile, x)[0] * zf, zb = s * profileAt(profile, x + 24)[0] * zf;
          for (let k = 0; k < 3; k++) {
            const off = (k - 1) * 2.3, r = k === 1 ? 0.95 : 0.55;
            upper.cyl(V3(x, deckY(x, za + off) + 2.4 + (k === 1 ? 0.7 : 0), za + off), V3(x + 24, deckY(x + 24, zb + off) + 2.4 + (k === 1 ? 0.7 : 0), zb + off), r, r, 7, k === 1 ? MAT.BRONZE : MAT.BARE, false, { p2: dr.f() });
          }
          upper.box(2.2, 4.4, 8.4, matAt(x + 3, deckY(x + 3, za) + 1.4, za), MAT.DARK, 0.5, { p2: dr.f() });
        }
      }
    }
    // blockhouses and hatch towers with their own small windows
    for (let i = 0; i < 90; i++) {
      const x = i < 50 ? dr.range(-260, 660) : dr.range(-1060, 1040);
      const [W] = profileAt(profile, x);
      const z = dr.sign() * W * dr.range(0.2, 0.86);
      if (x > -980 && x < -280 && Math.abs(z) < 150) continue;
      const l = dr.range(9, 30), hw = dr.range(3, 9), h = dr.range(3.5, 13);
      const y = deckY(x, z) - 3;
      const f = deckBlock(bm, x - l / 2, x + l / 2, y, y + h + 3, hw, hw * 0.78, 1.6, undefined, z);
      windowRows(lamps[0], dr, f.port, [0.62], 3.4, [1.3, 0.7], 0.35);
      windowRows(lamps[0], dr, f.stbd, [0.62], 3.4, [1.3, 0.7], 0.35);
    }
    // trench walls with lit galleries along the neck
    for (const s of [1, -1]) {
      for (let x = -230; x < 600; x += 46) {
        const [W] = profileAt(profile, x);
        const z = s * W * 0.40;
        for (const side of [-1, 1]) {
          upper.box(40, dr.range(4.5, 8), 1.6, matAt(x + 20, deckY(x, z) + 2.2, z + side * 6), dr.f() < 0.3 ? MAT.BRONZE : MAT.GUN, 0.4, { p2: dr.f() });
        }
        for (let k = 0; k < 7; k++) {
          if (dr.f() < 0.42) continue;
          addLamp(lamps[0], V3(x + 4 + k * 5.4, deckY(x, z) + 2.6, z + s * 6.9), V3(0, 0, s), V3(1, 0, 0), 2.2, 0.8, dr.f() < 0.15 ? COOLW : WARM, dr.range(1.5, 4));
        }
      }
    }
    // masts, whip aerials and strobes
    for (let i = 0; i < 130; i++) {
      const x = i < 70 ? dr.range(-260, 660) : dr.range(-1060, 1040);
      const [W] = profileAt(profile, x);
      const z = dr.sign() * W * dr.range(0.3, 0.95);
      if (x > -980 && x < -280 && Math.abs(z) < 150) continue;
      const y = deckY(x, z), h = dr.range(6, 24) * (dr.f() < 0.08 ? 2.2 : 1);
      upper.cyl(V3(x, y - 1, z), V3(x + dr.range(-1, 1), y + h, z + dr.range(-1, 1)), 0.38, 0.07, 5, MAT.BARE, false, { p2: dr.f() });
      upper.box(1.8, 1.6, 1.8, matAt(x, y + 0.8, z), MAT.DARK, 0.3, { p2: dr.f() });
      if (dr.f() < 0.4) upper.cyl(V3(x - 2.4, y + h * 0.66, z), V3(x + 2.4, y + h * 0.66, z), 0.14, 0.14, 4, MAT.BARE, false);
      if (dr.f() < 0.12) addLamp(lamps[0], V3(x, y + h + 0.3, z), V3(0, 1, 0), V3(1, 0, 0), 0.7, 0.7, dr.f() < 0.5 ? RED : COOLW, 22, dr.range(1.1, 2.6), 0.7);
    }
    addLamp(lamps[0], V3(322, deckY(322, 106) + 7.5, 106), V3(0, 1, 0), V3(1, 0, 0), 0.6, 0.6, RED, 3, 0, 0.6);
    upper.cyl(V3(322, deckY(322, 106) - 1, 106), V3(322, deckY(322, 106) + 7, 106), 0.55, 0.35, 6, MAT.BARE, false);
  }

  // ---- radiator fins ----------------------------------------------------------
  for (const s of [1, -1]) {
    radiatorFin(upper, V3(-1150, 34, s * 286), V3(-840, 34, s * 276), V3(0, 0.55, s * 0.83), 230, 90);
    radiatorFin(lower, V3(-1120, -30, s * 284), V3(-860, -30, s * 274), V3(0, -0.36, s * 0.93), 170, 70);
  }

  // ---- drives ----------------------------------------------------------------
  for (const e of DREAD_ENGINES) nozzle(e.y >= 0 ? upper : lower, e.x, e.y, e.z, e.r);

  // ---- launch bays ------------------------------------------------------------
  for (const bay of DREAD_BAYS) {
    const { l, w, h, top } = BAY_SIZE;
    const x0 = bay.x - l / 2, x1 = bay.x + l / 2;
    const zc = bay.z, z0 = zc - w / 2, z1 = zc + w / 2;
    const yT = top, yB = top - h;
    const bc = mkCtx(lower, loTiles, { maxTile: 14, minTile: 4, hMin: 0.2, hMax: 0.8, gap: 0.14 });
    // outer skin
    plateQuad(bc, [V3(x0, yB, z1), V3(x1, yB, z1), V3(x1, yT + 6, z1), V3(x0, yT + 6, z1)]);
    plateQuad(bc, [V3(x1, yB, z0), V3(x0, yB, z0), V3(x0, yT + 6, z0), V3(x1, yT + 6, z0)]);
    plateQuad(bc, [V3(x1, yB, z1), V3(x1, yB, z0), V3(x1, yT + 6, z0), V3(x1, yT + 6, z1)]);
    plateQuad(bc, [V3(x0, yB, z0), V3(x0, yB, z1), V3(x0, yT + 6, z1), V3(x0, yT + 6, z0)]);
    // roof of the pod, where the hull falls away above it
    plateQuad(bc, [V3(x0, yT + 6, z1), V3(x1, yT + 6, z1), V3(x1, yT + 6, z0), V3(x0, yT + 6, z0)]);
    // interior (normals inward), warm work lights
    const wi = 2.6;
    const ix0 = x0 + wi, ix1 = x1 - wi, iz0 = z0 + wi, iz1 = z1 - wi;
    lower.quad(V3(ix1, yB, iz1), V3(ix0, yB, iz1), V3(ix0, yT - 2, iz1), V3(ix1, yT - 2, iz1), MAT.WARMLIT, { p2: 0.1 });
    lower.quad(V3(ix0, yB, iz0), V3(ix1, yB, iz0), V3(ix1, yT - 2, iz0), V3(ix0, yT - 2, iz0), MAT.WARMLIT, { p2: 0.3 });
    lower.quad(V3(ix1, yB, iz0), V3(ix1, yB, iz1), V3(ix1, yT - 2, iz1), V3(ix1, yT - 2, iz0), MAT.WARMLIT, { p2: 0.5 });
    lower.quad(V3(ix0, yB, iz1), V3(ix0, yB, iz0), V3(ix0, yT - 2, iz0), V3(ix0, yT - 2, iz1), MAT.WARMLIT, { p2: 0.7 });
    lower.quad(V3(ix0, yT - 2, iz0), V3(ix1, yT - 2, iz0), V3(ix1, yT - 2, iz1), V3(ix0, yT - 2, iz1), MAT.DARK, { p2: 0.9 });
    // lip: hazard-banded rim around the open mouth
    lower.box(l, 2.2, wi + 1.4, matAt(bay.x, yB - 0.4, z1 - wi / 2), MAT.HAZARD, 0.4);
    lower.box(l, 2.2, wi + 1.4, matAt(bay.x, yB - 0.4, z0 + wi / 2), MAT.HAZARD, 0.4);
    lower.box(wi + 1.4, 2.2, w - 5, matAt(x0 + wi / 2, yB - 0.4, zc), MAT.HAZARD, 0.4);
    lower.box(wi + 1.4, 2.2, w - 5, matAt(x1 - wi / 2, yB - 0.4, zc), MAT.HAZARD, 0.4);
    // gantries, rails, clamps inside
    for (let x = ix0 + 8; x < ix1 - 4; x += 16) {
      for (const [zz, s] of [[iz0 + 1.4, 1], [iz1 - 1.4, -1]]) {
        lower.box(1.6, h - 6, 2.6, matAt(x, yT - h / 2, zz), MAT.GUN, 0.3);
        lower.box(5, 1.2, 4.5, matAt(x + 3, yT - 16, zz + s * 1.4), MAT.DARK, 0.2);
        addLamp(lamps[1], V3(x, yB + 6, zz + s * 1.6), V3(0, 0, s), V3(1, 0, 0), 1.1, 2.4, AMBER, 7);
      }
      lower.box(1.2, 1.6, w - wi * 2, matAt(x, yT - 4.2, zc), MAT.BARE, 0.2);
      lower.box(4.5, 4, 7, matAt(x, yT - 7, zc), MAT.BRONZE, 0.8);
      addLamp(lamps[1], V3(x + 6, yT - 2.4, zc), V3(0, -1, 0), V3(1, 0, 0), 5, 1.0, WARM, 12);
    }
    for (let x = x0 + 4; x < x1 - 2; x += 7) {
      for (const zz of [z0 + 1.5, z1 - 1.5]) addLamp(lamps[1], V3(x, yB - 1.7, zz), V3(0, -1, 0), V3(1, 0, 0), 1.0, 0.5, AMBER, 6);
    }
  }

  // ---- spinal mass driver (ventral keel) --------------------------------------
  const coilX = [];
  {
    const y = DRIVER.y;
    for (let x = -735; x <= 1235; x += 50) coilX.push(x);
    for (let x = DRIVER.x0; x < 1210; x += 90) {
      const xe = Math.min(x + 86, 1210);
      for (const s of [1, -1]) {
        lower.box(xe - x, 16, 11, matAt((x + xe) / 2, y, s * 44), MAT.GUN, 2.2, { p2: rng.f() });
        lower.box((xe - x) * 0.7, 6, 5, matAt((x + xe) / 2, y - 12, s * 44), MAT.DARK, 1);
        lower.cyl(V3(x, y + 13, s * 40), V3(xe, y + 13, s * 40), 2.0, 2.0, 8, MAT.BARE);
        lower.cyl(V3(x, y + 8, s * 51), V3(xe, y + 8, s * 51), 1.1, 1.1, 6, MAT.BRONZE);
        addLamp(lamps[1], V3(x + 20, y, s * 49.8), V3(0, 0, s), V3(1, 0, 0), 2.4, 1.0, AMBER, 4);
      }
      // pylons up into the belly
      const [, , B] = profileAt(profile, x + 40);
      for (const s of [1, -1]) {
        const a = V3(x + 40, y + 4, s * 43), b = V3(x + 40, -B + 6, s * 34);
        lower.cyl(a, b, 6, 7.5, 8, MAT.DARK);
        lower.cyl(V3(x + 10, y + 4, s * 43), V3(x + 40, -B + 6, s * 30), 2.2, 2.2, 6, MAT.BARE);
      }
    }
    // four bore rails: strong perspective lines down the barrel
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      const yy = y + Math.sin(a) * 15.5, zz = Math.cos(a) * 15.5;
      lower.cyl(V3(DRIVER.x0, yy, zz), V3(DRIVER.x1 - 12, yy, zz), 1.9, 1.9, 8, MAT.BARE);
    }
    // breech block
    lower.box(120, 66, 108, matAt(DRIVER.x0 - 40, y + 4, 0), MAT.GUN, 9, { p2: 0.4 });
    lower.box(60, 46, 128, matAt(DRIVER.x0 - 30, y + 4, 0), MAT.BRONZE, 6, { p2: 0.8 });
    for (let k = 0; k < 7; k++) lower.torusX(V3(DRIVER.x0 + 18 + k * 3.4, y, 0), 24, 1.2, 4, 40, 8, MAT.BARE);
    // muzzle assembly
    lower.torusX(V3(1262, y, 0), 29, 6, 8, 56, 12, MAT.GUN);
    lower.torusX(V3(1288, y, 0), 26, 4.5, 6, 56, 12, MAT.DARK);
    lower.torusX(V3(1300, y, 0), 21, 2.5, 3, 56, 10, MAT.BARE);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      const yy = y + Math.sin(a) * 35, zz = Math.cos(a) * 35;
      lower.box(92, 7, 7, matAt(1262, yy, zz, a, 0, 0), MAT.GUN, 1.6);
      lower.box(16, 10, 10, matAt(1306, yy, zz, a, 0, 0), MAT.DARK, 2);
      // gunhouse faces: hatch, bolted frame and a small hooded warning lamp
      lower.box(2.2, 7.6, 7.6, matAt(1314.6, yy, zz, a, 0, 0), MAT.BARE, 0.5);
      lower.box(1.4, 5.4, 5.4, matAt(1315.8, yy, zz, a, 0, 0), MAT.GUN, 0.3);
      for (let j = 0; j < 4; j++) lower.box(5, 0.5, 8.6, matAt(1303 + j * 2.6, yy + Math.cos(a) * 5.4, zz - Math.sin(a) * 5.4, a, 0, 0), MAT.DARK, 0.1);
      addLamp(lamps[1], V3(1317, yy + 2.1, zz + 2.1), V3(1, 0, 0), V3(0, 0, 1), 0.55, 0.55, RED, 18, 1.9);
    }
    // muzzle face: bolt circles, radial clamps, coolant loops and brake vanes
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * TAU;
      lower.box(2.4, 1.5, 1.5, matAt(1270.5, y + Math.sin(a) * 31.5, Math.cos(a) * 31.5, -a, 0, 0), MAT.BARE, 0.35);
      if (k % 2 === 0) lower.box(2.0, 1.1, 1.1, matAt(1303.6, y + Math.sin(a) * 21, Math.cos(a) * 21, -a, 0, 0), MAT.BARE, 0.25);
    }
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * TAU;
      const c = Math.cos(a), s = Math.sin(a);
      lower.box(13, 3.4, 7.2, matAt(1266, y + s * 37, c * 37, Math.PI / 2 - a, 0, 0), k % 4 === 1 ? MAT.BRONZE : MAT.GUN, 0.8, { p2: (k * 0.31) % 1 });
      lower.box(7, 6.5, 1.6, matAt(1292, y + s * 28.5, c * 28.5, Math.PI / 2 - a, 0, 0), MAT.DARK, 0.4);
      lower.cyl(V3(1205, y + s * 39.5, c * 39.5), V3(1259, y + s * 39.5, c * 39.5), 0.85, 0.85, 6, k % 2 ? MAT.BRONZE : MAT.BARE);
      lower.cyl(V3(1271, y + s * 34.6, c * 34.6), V3(1286, y + s * 30.6, c * 30.6), 0.6, 0.6, 5, MAT.BARE);
    }
    lower.torusX(V3(1279, y, 0), 31.6, 0.8, 1.2, 56, 6, MAT.BRONZE);
    lower.torusX(V3(1295, y, 0), 29.2, 0.7, 1.0, 56, 6, MAT.BARE);
    lower.torusX(V3(1305, y, 0), 18.4, 1.0, 1.6, 56, 8, MAT.DARK);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      lower.box(9, 1.1, 5.2, matAt(1301, y + Math.sin(a) * 25.4, Math.cos(a) * 25.4, -a, 0, 0), MAT.DARK, 0.2);
    }
  }

  // ---- interior revealed by the lance cut --------------------------------------
  for (const [geo, s] of [[upper, 1], [lower, -1]]) {
    const deckY = s * 13;
    for (let x = -1190; x < 1190; x += 22) {
      const xe = x + 22;
      const [Wa] = profileAt(profile, x), [Wb] = profileAt(profile, xe);
      const W = Math.min(Wa, Wb) - 3;
      // deck floor (lower half) / ceiling (upper half)
      const A = V3(x, deckY, -W), B = V3(xe, deckY, -W), C = V3(xe, deckY, W), D = V3(x, deckY, W);
      if (s < 0) geo.quad(A, D, C, B, MAT.DECK, { p1: 0, p2: rng.f() });
      else geo.quad(A, B, C, D, MAT.DECK, { p1: 0, p2: rng.f() });
      // torn armour lip joining the outer skin to the deck
      for (const side of [1, -1]) {
        const zo = side * (profileAt(profile, x)[0] - 0.4), zo2 = side * (profileAt(profile, xe)[0] - 0.4);
        const zi = side * (profileAt(profile, x)[0] - 7 - rng.f() * 9), zi2 = side * (profileAt(profile, xe)[0] - 7 - rng.f() * 9);
        const y0 = s * 0.35, y1 = deckY;
        const q = [V3(x, y0, zo), V3(xe, y0, zo2), V3(xe, y1, zi2), V3(x, y1, zi)];
        if (side * s > 0) geo.quad(q[0], q[3], q[2], q[1], MAT.DECK, { p1: 0.9, p2: rng.f() });
        else geo.quad(q[0], q[1], q[2], q[3], MAT.DECK, { p1: 0.9, p2: rng.f() });
        // ragged teeth
        for (let k = 0; k < 3; k++) {
          const tx = x + rng.f() * 20;
          const zz = side * (profileAt(profile, tx)[0] - 2.2 - rng.f() * 4);
          const a = V3(tx - rng.range(2, 6), deckY * 0.5, zz), b = V3(tx + rng.range(2, 6), deckY * 0.5, zz), c = V3(tx + rng.range(-4, 4), -s * rng.range(2, 13), zz);
          geo.face3(a, b, c, MAT.DECK, { p1: 1, p2: rng.f() });
          geo.face3(a, c, b, MAT.DECK, { p1: 1, p2: rng.f() });
        }
      }
      // compartments, bulkheads, machinery
      for (let z = -W + 16; z < W - 14; z += 20 + rng.f() * 14) {
        const r = rng.f();
        const px = x + rng.range(3, 19), pz = z;
        const edge = sstep(40, 8, W - Math.abs(pz));
        if (r < 0.3) geo.box(rng.range(1.2, 2), 12, rng.range(10, 24), matAt(px, s * 7, pz), MAT.DECK, 0, { p1: edge * 0.6, p2: rng.f() });
        else if (r < 0.52) geo.box(rng.range(10, 22), 12, rng.range(1.2, 2), matAt(px, s * 7, pz), MAT.DECK, 0, { p1: edge * 0.6, p2: rng.f() });
        else if (r < 0.7) geo.box(rng.range(5, 13), rng.range(4, 11), rng.range(5, 13), matAt(px, s * 10, pz), rng.f() < 0.5 ? MAT.GUN : MAT.BRONZE, 1, { p1: 0.2, p2: rng.f() });
        else if (r < 0.8) geo.cyl(V3(px - 9, s * 9, pz), V3(px + 9, s * 9, pz), 3.2, 3.2, 8, MAT.BARE);
        if (rng.f() < 0.35) geo.cyl(V3(px, s * 12.5, pz - 11), V3(px + rng.range(-6, 6), s * rng.range(1.5, 8), pz + 11), 0.7, 0.7, 5, MAT.DARK);
        if (rng.f() < 0.12) addLamp(lamps[s > 0 ? 0 : 1], V3(px, s * 11.4, pz + 5), V3(0, -s, 0), V3(1, 0, 0), 2.5, 1.1, rng.f() < 0.5 ? AMBER : WARM, 7, rng.f() < 0.3 ? rng.range(0.15, 0.5) : 0);
      }
    }
  }

  // ---- navigation & anti-collision lights ---------------------------------------
  const nav = [
    [900, 8, -309, RED], [900, 8, 309, GREEN], [-1080, 8, -296, RED], [-1080, 8, 296, GREEN],
    [1201, 40, 0, COOLW], [-1196, 90, 0, COOLW],
  ];
  for (const [x, y, z, c] of nav) addLamp(lamps[y >= 0 ? 0 : 1], V3(x, y, z), V3(0, 0, Math.sign(z) || 0).lengthSq() ? V3(0, 0, Math.sign(z)) : V3(1, 0, 0), V3(1, 0, 0), 2.6, 2.6, c, 40, 2.1, 2);
  for (let k = 0; k < 46; k++) {
    const x = rng.range(-1100, 1150);
    const [W, T] = profileAt(profile, x);
    const s = rng.sign();
    addLamp(lamps[0], V3(x, T + 3, s * W * 0.5), V3(0, 1, 0), V3(1, 0, 0), 1.2, 1.2, rng.f() < 0.5 ? AMBER : rng.f() < 0.5 ? RED : COOLW, rng.range(6, 22), rng.f() < 0.55 ? rng.range(1.1, 2.6) : 0, 1.2);
  }

  // ---- greebles ------------------------------------------------------------------
  const setUp = newGreebleSet(), setLo = newGreebleSet();
  const gctx = { rng, scale: 1.15 };
  scatterGreebles(gctx, upTiles, 0.95, setUp);
  scatterGreebles(gctx, loTiles, 0.85, setLo);
  scatterGreebles({ rng, scale: 0.8 }, superTiles, 0.8, setUp);

  // ---- assemble -----------------------------------------------------------------
  const tg = turretGeometry();
  const halves = [upper, lower].map((geo, h) => {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(geo.build(), material);
    mesh.frustumCulled = false;
    group.add(mesh);
    for (const m of greebleMeshes(h === 0 ? setUp : setLo, greebleMat)) group.add(m);
    group.add(lampMesh(lamps[h], lampMat));
    const mine = turrets.filter((t) => t.half === h);
    const tb = instanced(tg.base, greebleMat, mine.map((t) => frameMatrix(t.pos, t.n, t.fwd, t.scale)), mine.map((t) => [hashI(t.id, 3), 0, 0, 0]));
    const tbr = instanced(tg.barrels, greebleMat, mine.map((t) => frameMatrix(t.pos.clone().addScaledVector(t.n, 6.2 * t.scale), t.n, t.fwd, t.scale)), mine.map((t) => [hashI(t.id, 5), 0, 0, 0]));
    group.add(tb, tbr);
    group.userData.turretBase = tb;
    group.userData.turretBarrels = tbr;
    group.userData.turrets = mine;
    return group;
  });
  // coil rings (lower half), glow driven per instance
  {
    const g = new Geo();
    g.torusX(V3(0, 0, 0), 28, 9, 6.5, 48, 14, MAT.COIL);
    g.torusX(V3(-10.5, 0, 0), 29, 1.6, 8, 48, 8, MAT.GUN);
    g.torusX(V3(10.5, 0, 0), 29, 1.6, 8, 48, 8, MAT.GUN);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      g.box(24, 3.2, 7, matAt(0, Math.cos(a) * 36, Math.sin(a) * 36, a, 0, 0), MAT.DARK, 0.9);
    }
    g.torusX(V3(0, 0, 0), 20, 4, 1.4, 48, 8, MAT.BARE);
    const coils = instanced(g.build(), greebleMat, coilX.map((x) => matAt(x, DRIVER.y, 0)), coilX.map(() => [0.5, 0, 0, 0]));
    halves[1].add(coils);
    halves[1].userData.coils = coils;
  }
  const group = new THREE.Group();
  group.add(halves[0], halves[1]);

  return {
    kind: 'dreadnought', group, upper: halves[0], lower: halves[1], uniforms, material, lampMat,
    turrets, coilX, engines: DREAD_ENGINES, bays: DREAD_BAYS, radius: 1300,
    muzzle: V3(1306, DRIVER.y, 0),
  };
}

// ============================ ESCORT FRIGATE =================================
function buildEscort(seed) {
  const rng = makeRng(seed);
  const uniforms = makeShipUniforms({ uDetail: { value: 0.42 }, uSeed: { value: hashI(seed, 1) * 9 } });
  const material = makeShipMaterial('kharr', uniforms);
  const greebleMat = makeShipMaterial('kharr', uniforms, { INSTDATA: 1 });
  const lampMat = makeLampMaterial(uniforms);
  const geo = new Geo();
  const k = rng.range(0.9, 1.12), kh = rng.range(0.88, 1.14);
  const profile = [
    [-150, 36 * k, 22 * kh, 20], [-112, 50 * k, 29 * kh, 25], [-40, 46 * k, 27 * kh, 24], [-6 + rng.range(-14, 14), 28 * k, 18 * kh, 17],
    [52, 27 * k, 18 * kh, 16], [66, 40 * k, 25 * kh, 21], [118, 37 * k, 23 * kh, 19], [150, 18 * k, 12 * kh, 10],
  ];
  const turrets = [];
  const addTurret = (pos, n, scale) => turrets.push({ pos, n: n.clone().normalize(), fwd: V3(1, 0, 0), scale, half: 0, id: turrets.length });
  for (const x of [-125, -80, -30, 30, 80, 115]) {
    const [W] = profileAt(profile, x);
    for (const s of [1, -1]) addTurret(V3(x + rng.range(-5, 5), rng.range(-2, 5), s * (W + 0.8)), V3(0, 0, s), 0.28);
  }
  for (const x of [-95, 12, 96]) {
    const [, T, B] = profileAt(profile, x);
    addTurret(V3(x, T + 0.8, 0), V3(0, 1, 0), 0.44);
    addTurret(V3(x + 12, -B - 0.8, 0), V3(0, -1, 0), 0.38);
  }
  const ports = turrets.map((t) => ({ pos: t.pos, r: 28 * t.scale, s: 0.8 }));
  const tiles = [];
  const ctx = { geo, rng, tiles, ports, scale: 0.34, maxTile: 13, minTile: 2.8, hMin: 0.12, hMax: 0.75, gap: 0.1 };
  loftHull(profile, () => ctx);
  const lamps = lampSet();
  const sTiles = [];
  const sc = { ...ctx, tiles: sTiles, maxTile: 8, minTile: 2, hMax: 0.4 };
  const bx = -90 + rng.range(-18, 10);
  const blocks = [[bx - 40, bx + 34, 24 * kh, 38 * kh, 22, 18], [bx - 28, bx + 14, 37 * kh, 50 * kh, 14, 11], [bx - 18, bx - 2, 49 * kh, 62 * kh, 8, 6]];
  blocks.forEach((b, i) => {
    const f = deckBlock(sc, b[0], b[1], b[2], b[3], b[4], b[5], 3.5);
    windowRows(lamps, rng, f.port, i ? [0.5] : [0.35, 0.68], 2.2, [0.9, 0.5]);
    windowRows(lamps, rng, f.stbd, i ? [0.5] : [0.35, 0.68], 2.2, [0.9, 0.5]);
    if (i === 1) geo.quad(V3(b[1] - 2.6, b[2] + 5, 9), V3(b[1] - 2.6, b[2] + 5, -9), V3(b[1] - 3.8, b[2] + 8.5, -8.6), V3(b[1] - 3.8, b[2] + 8.5, 8.6), MAT.REDLIT, { p2: 0.4, w: 18, h: 3.6 });
  });
  for (let i = 0; i < 7; i++) {
    const x = bx + rng.range(-34, 24), z = rng.range(-13, 13), y = 38 * kh;
    geo.cyl(V3(x, y, z), V3(x, y + rng.range(12, 34), z), 0.35, 0.08, 5, MAT.BARE);
  }
  // forward prongs / ram
  for (const s of [1, -1]) geo.box(46, 5, 5, matAt(158, -3, s * 11, 0, s * 0.07, 0), MAT.GUN, 1.2);
  for (const s of [1, -1]) {
    radiatorFin(geo, V3(-132, 6, s * 47), V3(-74, 6, s * 46), V3(0, 0.4 * rng.range(0.6, 1.3), s * 0.9), 36 + rng.range(-6, 10), 14);
    const Wa = profileAt(profile, -20)[0], Wb = profileAt(profile, 40)[0];
    const q = s > 0 ? [V3(-20, -1, Wa + 1), V3(40, -1, Wb + 1), V3(40, 3, Wb + 1), V3(-20, 3, Wa + 1)] : [V3(40, -1, -Wb - 1), V3(-20, -1, -Wa - 1), V3(-20, 3, -Wa - 1), V3(40, 3, -Wb - 1)];
    windowRows(lamps, rng, q, [0.5], 2.1, [0.9, 0.5]);
    addLamp(lamps, V3(66, 4, s * 41 * k), V3(0, 0, s), V3(1, 0, 0), 0.9, 0.9, s > 0 ? GREEN : RED, 30, 1.9, 0.9);
  }
  const engines = [{ x: -150, y: 0, z: -19, r: 11 }, { x: -150, y: 0, z: 19, r: 11 }, { x: -150, y: 8, z: 0, r: 8 }];
  for (const e of engines) nozzle(geo, e.x, e.y, e.z, e.r);
  addLamp(lamps, V3(bx - 10, 63 * kh, 0), V3(0, 1, 0), V3(1, 0, 0), 1.1, 1.1, COOLW, 45, 1.6, 1.1);
  const set = newGreebleSet();
  scatterGreebles({ rng, scale: 0.46 }, tiles, 0.95, set);
  scatterGreebles({ rng, scale: 0.3 }, sTiles, 0.8, set);

  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo.build(), material);
  mesh.frustumCulled = false;
  group.add(mesh, ...greebleMeshes(set, greebleMat), lampMesh(lamps, lampMat));
  const tg = turretGeometry();
  const tb = instanced(tg.base, greebleMat, turrets.map((t) => frameMatrix(t.pos, t.n, t.fwd, t.scale)), turrets.map((t) => [hashI(t.id, 3), 0, 0, 0]));
  const tbr = instanced(tg.barrels, greebleMat, turrets.map((t) => frameMatrix(t.pos.clone().addScaledVector(t.n, 6.2 * t.scale), t.n, t.fwd, t.scale)), turrets.map((t) => [hashI(t.id, 5), 0, 0, 0]));
  group.add(tb, tbr);
  group.userData.turretBase = tb;
  group.userData.turretBarrels = tbr;
  group.userData.turrets = turrets;
  return { kind: 'escort', group, uniforms, material, lampMat, turrets, engines, radius: 170 };
}

// =============================== TALON =======================================
const TALON_ENGINES = [{ x: -10.6, y: -0.15, z: -3.35, r: 0.92 }, { x: -10.6, y: -0.15, z: 3.35, r: 0.92 }];
let TALON_GEOS = null;
function buildTalonGeometry(variant) {
  const rng = makeRng(500 + variant);
  const geo = new Geo();
  const tiles = [];
  const ctx = { geo, rng, tiles, ports: [{ pos: V3(8, -0.5, 6.4), r: 2.5, s: 0.9 }, { pos: V3(8, -0.5, -6.4), r: 2.5, s: 0.9 }, { pos: V3(-10, 0, 3.3), r: 3, s: 0.7 }, { pos: V3(-10, 0, -3.3), r: 3, s: 0.7 }], scale: 0.07, maxTile: 1.9, minTile: 0.45, hMin: 0.015, hMax: 0.07, gap: 0.015 };
  const profile = [[-8.6, 1.9, 1.05, 0.85], [-5.0, 2.35, 1.55, 1.1], [0.5, 1.95, 1.45, 1.05], [5.4, 1.4, 1.0, 0.75], [9.2, 0.8, 0.55, 0.45], [11.4, 0.22, 0.2, 0.18]];
  loftHull(profile, () => ctx);
  // armoured canopy: dark faceted glass with a heavy frame
  const C = (x, y, z) => V3(x, y, z);
  const base = [C(2.0, 1.28, -1.05), C(6.4, 0.9, -0.62), C(6.4, 0.9, 0.62), C(2.0, 1.28, 1.05)];
  const roof = [C(2.5, 2.05, -0.6), C(4.7, 1.76, -0.42), C(4.7, 1.76, 0.42), C(2.5, 2.05, 0.6)];
  geo.quad(roof[0], roof[3], roof[2], roof[1], MAT.KGLASS, { p2: 0.1 });
  geo.quad(roof[1], roof[2], base[2], base[1], MAT.KGLASS, { p2: 0.2 });
  geo.quad(base[0], roof[0], roof[1], base[1], MAT.KGLASS, { p2: 0.3 });
  geo.quad(base[2], roof[2], roof[3], base[3], MAT.KGLASS, { p2: 0.4 });
  geo.quad(base[3], roof[3], roof[0], base[0], MAT.GUN, { p2: 0.5 });
  const frame = (a, b) => geo.cyl(a, b, 0.075, 0.075, 6, MAT.DARK);
  for (let i = 0; i < 4; i++) {
    frame(roof[i], roof[(i + 1) % 4]);
    frame(base[i], roof[i]);
    frame(base[i], base[(i + 1) % 4]);
  }
  frame(vlerp(base[0], base[1], 0.5), vlerp(roof[0], roof[1], 0.5));
  frame(vlerp(base[3], base[2], 0.5), vlerp(roof[3], roof[2], 0.5));
  geo.box(1.0, 0.07, 0.1, matAt(3.4, 1.6, 0), MAT.WARMLIT);
  // dorsal armour hump behind the canopy
  deckBlock({ ...ctx, tiles: [] , maxTile: 1.2, minTile: 0.4 }, -5.5, 2.2, 1.2, 2.15, 1.2, 0.6, 0.55);
  for (const s of [1, -1]) {
    // engine nacelles
    const z = s * 3.35;
    const nac = [[-9.8, 1.08], [-8.8, 1.28], [-5.6, 1.34], [-5.4, 1.42], [-3.6, 1.42], [-3.4, 1.28], [-1.6, 1.15], [-0.9, 0.92]];
    geo.revolveX(nac, 8, MAT.GUN, V3(0, -0.15, z), { p2: 0.3 + 0.1 * s });
    geo.revolveX([[-0.9, 0.92], [-0.85, 0.7]], 8, MAT.BARE, V3(0, -0.15, z));
    geo.revolveX([[-0.85, 0.7], [-2.0, 0.55]], 8, MAT.BLACK, V3(0, -0.15, z));
    geo.cyl(V3(-2.2, -0.15, z), V3(-0.5, -0.15, z), 0.24, 0.04, 8, MAT.DARK);
    nozzle(geo, -9.5, -0.15, z, 0.92);
    for (let k = 0; k < 5; k++) geo.torusX(V3(-8.2 + k * 0.55, -0.15, z), 1.3, 0.07, 0.09, 24, 6, MAT.BRONZE);
    // stub wing + outer blade
    const wing = [C(-6.8, -0.2, s * 1.6), C(2.2, -0.2, s * 1.4), C(-0.8, -0.35, s * 5.9), C(-5.8, -0.35, s * 6.3)];
    const slab = (pts, th, mat) => {
      const up = pts.map((p) => p.clone().add(V3(0, th, 0))), dn = pts.map((p) => p.clone().add(V3(0, -th, 0)));
      const top = s > 0 ? [up[0], up[3], up[2], up[1]] : [up[0], up[1], up[2], up[3]];
      const bot = s > 0 ? [dn[0], dn[1], dn[2], dn[3]] : [dn[0], dn[3], dn[2], dn[1]];
      plateQuad({ ...ctx, tiles: [], maxTile: 1.5, minTile: 0.5 }, top);
      plateQuad({ ...ctx, tiles: [], maxTile: 1.5, minTile: 0.5 }, bot);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        if (s > 0) geo.quad(up[i], up[j], dn[j], dn[i], mat);
        else geo.quad(up[j], up[i], dn[i], dn[j], mat);
      }
    };
    slab(wing, 0.16, MAT.DARK);
    slab([C(-5.6, -0.34, s * 6.2), C(-1.2, -0.34, s * 5.9), C(1.6, -0.9, s * 7.2), C(-3.6, -0.9, s * 7.6)], 0.1, MAT.BRONZE);
    geo.box(2.8, 0.06, 0.5, matAt(-2.6, 0.02, s * 4.9, 0, s * 0.35, 0), MAT.HAZARD);
    // weapon pod and rail cannon
    geo.cyl(V3(-3.8, -0.55, s * 6.35), V3(3.0, -0.55, s * 6.35), 0.42, 0.42, 8, MAT.GUN, true, { p1: 0.3 });
    geo.cyl(V3(3.0, -0.55, s * 6.35), V3(8.2, -0.55, s * 6.35), 0.14, 0.12, 8, MAT.BARE);
    for (let k = 0; k < 4; k++) geo.box(0.22, 0.45, 0.45, matAt(3.6 + k * 1.1, -0.55, s * 6.35), MAT.DARK, 0.05, { p1: 0.6 });
    geo.cyl(V3(7.9, -0.55, s * 6.35), V3(8.5, -0.55, s * 6.35), 0.22, 0.22, 8, MAT.BLACK, true, { p1: 1 });
    if (variant !== 1) {
      for (let k = 0; k < 3; k++) {
        const mz = s * (2.0 + k * 0.62);
        geo.cyl(V3(-3.4, -1.05, mz), V3(0.2, -1.05, mz), 0.2, 0.2, 8, MAT.BARE);
        geo.cyl(V3(0.2, -1.05, mz), V3(0.9, -1.05, mz), 0.2, 0.01, 8, MAT.BRONZE);
      }
    }
    // canted tail fins
    const fin = [C(-9.4, 0.95, s * 3.35), C(-5.2, 0.95, s * 3.35), C(-7.6, 3.5 + (variant === 2 ? 0.7 : 0), s * 4.75), C(-10.0, 3.5 + (variant === 2 ? 0.7 : 0), s * 4.75)];
    {
      const nf = V3().subVectors(fin[2], fin[0]).cross(V3().subVectors(fin[3], fin[1])).normalize().multiplyScalar(0.045);
      const f1 = fin.map((p) => p.clone().add(nf)), f2 = fin.map((p) => p.clone().sub(nf));
      geo.quad(f1[0], f1[1], f1[2], f1[3], MAT.GUN, { p2: 0.6 });
      geo.quad(f2[1], f2[0], f2[3], f2[2], MAT.GUN, { p2: 0.7 });
    }
    for (let i = 0; i < 4; i++) geo.cyl(fin[i], fin[(i + 1) % 4], 0.08, 0.08, 5, MAT.DARK);
    // RCS quads
    for (const [x, y, zz] of [[8.4, 0.35, s * 0.95], [-8.2, 1.2, s * 2.0], [-8.2, -1.05, s * 2.0]]) {
      geo.box(0.55, 0.32, 0.32, matAt(x, y, zz), MAT.BARE, 0.07);
      for (const [dx, dy, dz] of [[0, 1, 0], [0, -1, 0], [0, 0, s], [1, 0, 0]]) geo.cyl(V3(x, y, zz), V3(x + dx * 0.36, y + dy * 0.3, zz + dz * 0.3), 0.055, 0.085, 6, MAT.BLACK, false);
    }
  }
  geo.cyl(V3(9.0, 0.35, 0), V3(13.2, 0.22, 0), 0.05, 0.015, 5, MAT.BARE);
  if (variant === 2) geo.box(2.6, 0.5, 0.9, matAt(-1.2, -1.35, 0), MAT.BRONZE, 0.12);
  const set = newGreebleSet();
  scatterGreebles({ rng, scale: 0.065 }, tiles, 1.1, set, { weights: [0.2, 0.2, 0.15, 0, 0, 0.2, 0.06, 0.1, 0, 0.09, 0, 0] });
  return { geo: geo.build(), set };
}

function buildTalon(index) {
  if (!TALON_GEOS) TALON_GEOS = [0, 1, 2].map(buildTalonGeometry);
  const v = TALON_GEOS[index % 3];
  const uniforms = makeShipUniforms({ uDetail: { value: 0.11 }, uSeed: { value: hashI(index, 77) * 23 } });
  const material = makeShipMaterial('kharr', uniforms);
  const greebleMat = makeShipMaterial('kharr', uniforms, { INSTDATA: 1 });
  const lampMat = makeLampMaterial(uniforms);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(v.geo, material);
  mesh.frustumCulled = false;
  const lamps = lampSet();
  addLamp(lamps, V3(-3.4, -0.9, -7.62), V3(0, 0, -1), V3(1, 0, 0), 0.22, 0.14, RED, 40, 0, 0.12);
  addLamp(lamps, V3(-3.4, -0.9, 7.62), V3(0, 0, 1), V3(1, 0, 0), 0.22, 0.14, GREEN, 30, 0, 0.12);
  addLamp(lamps, V3(-8.8, 3.55 + (index % 3 === 2 ? 0.7 : 0), 4.75), V3(0, 1, 0), V3(1, 0, 0), 0.18, 0.18, COOLW, 60, 1.2, 0.18);
  addLamp(lamps, V3(-5, 2.18, 0), V3(0, 1, 0), V3(1, 0, 0), 0.5, 0.09, AMBER, 8, 0, 0.1);
  for (const s of [1, -1]) addLamp(lamps, V3(1.0, 0.45, s * 1.9), V3(0, 0, s), V3(1, 0, 0), 0.5, 0.05, WARM, 5, 0, 0.1);
  group.add(mesh, ...greebleMeshes(v.set, greebleMat), lampMesh(lamps, lampMat));
  return { kind: 'talon', group, uniforms, material, lampMat, engines: TALON_ENGINES, radius: 13 };
}
