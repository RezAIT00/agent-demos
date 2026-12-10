// ───────────────────────── plants, trees and rocks ─────────────────────────
const _up = [0, 1, 0];
const vnorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

// one foliage card inside a crown: lit by the crown's volume normal, darker deep inside
function leafCard(G, r, p, crownC, crownR, size, tile, col, trans, wind, mat = M_FOLIAGE) {
  const out = vnorm([p[0] - crownC[0], (p[1] - crownC[1]) * 1.3 + crownR * 0.35, p[2] - crownC[2]]);
  const face = vnorm([out[0] + r.range(-0.7, 0.7), out[1] * 0.6 + r.range(0.1, 0.9), out[2] + r.range(-0.7, 0.7)]);
  let ax = vnorm(vcross(face, Math.abs(face[1]) > 0.95 ? [1, 0, 0] : _up));
  let ay = vnorm(vcross(ax, face));
  const roll = r() * TAU, c = Math.cos(roll), s = Math.sin(roll);
  const bx = vadd(vmul(ax, c), vmul(ay, s)), by = vsub(vmul(ay, c), vmul(ax, s));
  const depth = sat(Math.hypot(p[0] - crownC[0], p[1] - crownC[1], p[2] - crownC[2]) / crownR);
  const ao = sat(0.15 + 0.6 * depth + 0.45 * sat((p[1] - crownC[1]) / crownR + 0.3));
  G.card(p, vmul(bx, size), vmul(by, size), tile, col, [mat, ao, trans, wind], out);
}
function crownCards(G, r, centre, rx, ry, n, size, tile, palette, trans, wind, jitter = 0.18) {
  const base = r.pick(palette);
  for (let i = 0; i < n; i++) {
    // points biased to the outer shell, more on top than underneath
    let x, y, z, l;
    do { x = r.range(-1, 1); y = r.range(-0.75, 1); z = r.range(-1, 1); l = Math.hypot(x, y, z); } while (l > 1 || l < 0.2);
    const k = Math.pow(l, 0.35) / l;
    const p = [centre[0] + x * k * rx, centre[1] + y * k * ry, centre[2] + z * k * rx];
    const col = r() < 0.7 ? base : r.pick(palette);
    const v = 1 + r.range(-jitter, jitter);
    leafCard(G, r, p, centre, Math.max(rx, ry), size * r.range(0.8, 1.2), tile, scale3(col, v), trans, wind);
  }
}
function trunkAndLimbs(G, r, h, rad, crownY, spread, col, limbs) {
  const lean = [r.range(-0.5, 0.5), r.range(-0.5, 0.5)];
  const top = [lean[0], h, lean[1]];
  G.tube([[0, -0.4, 0], [lean[0] * 0.2, h * 0.35, lean[1] * 0.2], [lean[0] * 0.6, h * 0.7, lean[1] * 0.6], top],
    (t) => rad * (1.15 - 0.75 * t) + (t < 0.05 ? rad * 0.5 : 0), 7, col, [M_BARK, 0.9, 0, 0]);
  for (let i = 0; i < limbs; i++) {
    const a = i / limbs * TAU + r() * 1.2, y0 = h * r.range(0.4, 0.75);
    const end = [Math.cos(a) * spread * r.range(0.6, 1), crownY + r.range(-0.8, 1.2), Math.sin(a) * spread * r.range(0.6, 1)];
    const mid = [end[0] * 0.45 + lean[0] * 0.4, (y0 + end[1]) / 2 + 0.3, end[2] * 0.45 + lean[1] * 0.4];
    G.tube([[lean[0] * 0.5 * (y0 / h), y0, lean[1] * 0.5 * (y0 / h)], mid, end], (t) => rad * 0.42 * (1 - 0.7 * t), 5, col, [M_BARK, 0.9, 0, 0]);
  }
}

const MAPLE_COLS = [0xe2481b, 0xf07a0c, 0xf7a80f, 0xc22013, 0xe85d14, 0xd33410, 0xf4c21c, 0xa51812].map(lin);
const MAPLE_GREEN = [0x8ea51e, 0xc9b41c].map(lin);
function mapleTree(seed, lod, main) {
  const r = rng(seed), G = new Geo();
  const h = r.range(6.4, 8.8), rx = r.range(3.0, 4.2), ry = rx * r.range(0.8, 1.05), cy = h - ry * 0.35;
  const pal = [MAPLE_COLS[main], MAPLE_COLS[main], MAPLE_COLS[(main + 1) % MAPLE_COLS.length], r() < 0.3 ? MAPLE_GREEN[1] : MAPLE_COLS[(main + 4) % MAPLE_COLS.length]];
  if (lod === 0) {
    trunkAndLimbs(G, r, h * 0.8, 0.3, cy, rx * 0.7, lin(0x4a3427), 6);
    crownCards(G, r, [0, cy, 0], rx, ry, 190, 0.62, T_MAPLE, pal, 0.7, 0.9);
    crownCards(G, r, [rx * 0.55, cy - ry * 0.45, rx * 0.2], rx * 0.5, ry * 0.45, 30, 0.55, T_MAPLE, pal, 0.7, 0.9);
    crownCards(G, r, [-rx * 0.5, cy - ry * 0.35, -rx * 0.35], rx * 0.48, ry * 0.42, 28, 0.55, T_MAPLE, pal, 0.7, 0.9);
  } else if (lod === 1) {
    G.cyl(0.14, 0.3, h * 0.6, 5, [0, h * 0.3, 0], lin(0x4a3427), [M_BARK, 0.9, 0, 0]);
    crownCards(G, r, [0, cy, 0], rx, ry, 42, 1.35, T_MAPLE, pal, 0.6, 0.7);
  } else {
    crownCards(G, r, [0, cy - 0.3, 0], rx * 0.8, ry * 0.8, 9, rx * 0.72, T_CROWNFAR, pal, 0.35, 0);
  }
  return G;
}

const JUNGLE_COLS = [0x215e14, 0x3f801c, 0x10401c, 0x86a428, 0x14664a, 0x6a6e12, 0x0c5230].map(lin);
const BLOOM_COLS = [0xff3f77, 0xffc20a, 0xff3416, 0xd04ae0, 0xff7a00].map(lin);
function jungleTree(seed, lod, bloom) {
  const r = rng(seed), G = new Geo();
  const h = r.range(9, 14), rx = r.range(3.6, 5.6), ry = rx * r.range(0.55, 0.75), cy = h - ry * 0.5;
  const main = r.int(0, JUNGLE_COLS.length - 1);
  const pal = [JUNGLE_COLS[main], JUNGLE_COLS[main], JUNGLE_COLS[(main + 2) % JUNGLE_COLS.length]];
  const clumps = [[0, cy, 0, 1]];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + r() * 1.3;
    clumps.push([Math.cos(a) * rx * 0.75, cy - ry * r.range(0.2, 0.7), Math.sin(a) * rx * 0.75, r.range(0.45, 0.65)]);
  }
  if (lod === 0) {
    trunkAndLimbs(G, r, h * 0.86, 0.34, cy - ry * 0.3, rx * 0.8, lin(0x6a5c46), 5);
    for (const [x, y, z, s] of clumps) {
      crownCards(G, r, [x, y, z], rx * s, ry * s, Math.round(150 * s * s) + 14, 0.7, T_BROAD, pal, 0.6, 0.8);
      if (bloom >= 0) crownCards(G, r, [x, y + ry * s * 0.35, z], rx * s * 0.9, ry * s * 0.65, Math.round(34 * s), 0.52, T_BLOSSOM, [BLOOM_COLS[bloom]], 0.5, 0.8, 0.1);
    }
    // hanging lianas
    for (let i = 0; i < 5; i++) {
      const a = r() * TAU, x = Math.cos(a) * rx * 0.8, z = Math.sin(a) * rx * 0.8;
      G.card([x, cy - ry - 0.9, z], [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55], [0, 1.7, 0], T_VINE, JUNGLE_COLS[2], [M_FOLIAGE, 0.4, 0.5, 1.0], vnorm([x, 1, z]));
    }
  } else if (lod === 1) {
    G.cyl(0.2, 0.36, h * 0.7, 5, [0, h * 0.35, 0], lin(0x6a5c46), [M_BARK, 0.9, 0, 0]);
    for (const [x, y, z, s] of clumps) crownCards(G, r, [x, y, z], rx * s, ry * s, Math.round(26 * s) + 4, 1.3, T_BROAD, pal, 0.5, 0.6);
    if (bloom >= 0) crownCards(G, r, [0, cy + ry * 0.35, 0], rx * 0.85, ry * 0.7, 12, 1.1, T_BLOSSOM, [BLOOM_COLS[bloom]], 0.4, 0.6, 0.1);
  } else {
    crownCards(G, r, [0, cy - 0.5, 0], rx, ry, 8, rx * 0.74, T_CROWNFAR, bloom >= 0 ? [BLOOM_COLS[bloom], pal[0]] : pal, 0.3, 0);
  }
  return G;
}

// a frond as a bent strip carrying the palm-leaf texture
function frond(G, base, dir, len, wid, droop, col, wind, tile = T_PALM, segs = 7) {
  const [u0, vb, u1, vt] = atlasRect(tile);
  const side = vnorm(vcross(dir, _up));
  let prevL = null, prevR = null, prevV = 0;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const p = [base[0] + dir[0] * len * f, base[1] + dir[1] * len * f - droop * len * f * f, base[2] + dir[2] * len * f];
    const w = wid;
    const L = vadd(p, vmul(side, -w)), R = vadd(p, vmul(side, w));
    const sag = [0, -wid * 0.35 * Math.sin(Math.PI * f), 0];
    const L2 = vadd(L, sag), R2 = vadd(R, sag);
    const v = lerp(vb, vt, f);
    if (prevL) {
      const n = vnorm([dir[0] * 0.3, 1, dir[2] * 0.3]);
      const d = [M_FOLIAGE, 0.75, 0.75, wind * f];
      const a = G.vert(...prevL, ...n, u0, prevV, col, d), b = G.vert(...prevR, ...n, u1, prevV, col, d);
      const c = G.vert(...R2, ...n, u1, v, col, d), e = G.vert(...L2, ...n, u0, v, col, d);
      G.tri(a, b, c); G.tri(a, c, e);
    }
    prevL = L2; prevR = R2; prevV = v;
  }
}
function palmTree(seed, lod) {
  const r = rng(seed), G = new Geo();
  const h = r.range(6.5, 11), bend = r.range(1.2, 3.2), a = r() * TAU;
  const pts = [];
  for (let i = 0; i <= 6; i++) { const f = i / 6; pts.push([Math.cos(a) * bend * f * f, h * f - 0.2, Math.sin(a) * bend * f * f]); }
  G.tube(pts, (t) => 0.27 - 0.1 * t + (lod === 0 ? 0.018 * Math.sin(t * 90) : 0), lod === 0 ? 8 : 5, lin(0x8a7152), [M_BARK, 0.9, 0, 0]);
  const top = pts[6];
  const n = lod === 0 ? 13 : lod === 1 ? 8 : 5;
  const cols = [0x4d9c22, 0x67b52a, 0x3b861f, 0x8cbc2e].map(lin);
  for (let i = 0; i < n; i++) {
    const an = i / n * TAU + r() * 0.5, el = r.range(-0.05, 0.75);
    frond(G, top, vnorm([Math.cos(an), el, Math.sin(an)]), r.range(3.2, 4.6), lod === 2 ? 1.4 : 0.95, r.range(0.35, 0.75), r.pick(cols), 1.2, T_PALM, lod === 0 ? 8 : 3);
  }
  if (lod === 0) for (let i = 0; i < 5; i++) G.ball(0.2, [top[0] + r.range(-0.3, 0.3), top[1] - 0.3, top[2] + r.range(-0.3, 0.3)], lin(0x7a5a20), [M_PLAIN, 0.6, 0, 0], [1, 1.2, 1], 7);
  return G;
}
function fernClump(seed, lod) {
  const r = rng(seed), G = new Geo();
  const n = lod === 0 ? 9 : 5;
  const cols = [0x3f9a1c, 0x5cb524, 0x2a7a22, 0x7cba1e].map(lin);
  for (let i = 0; i < n; i++) {
    const an = i / n * TAU + r() * 0.7;
    frond(G, [0, 0.1, 0], vnorm([Math.cos(an), r.range(0.5, 1.2), Math.sin(an)]), r.range(1.3, 2.3), 0.42, r.range(0.5, 0.9), r.pick(cols), 0.5, T_FERN, lod === 0 ? 5 : 3);
  }
  return G;
}
function bananaPlant(seed) {
  const r = rng(seed), G = new Geo();
  G.cyl(0.1, 0.18, 2.4, 6, [0, 1.1, 0], lin(0x6c8a34), [M_BARK, 0.8, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const an = i / 8 * TAU + r() * 0.8;
    frond(G, [0, 2.2, 0], vnorm([Math.cos(an), r.range(0.4, 1.4), Math.sin(an)]), r.range(2.1, 3.0), 0.55, r.range(0.4, 0.85), r.pick([0x5fae22, 0x7fc42c, 0x4c9a26].map(lin)), 0.8, T_BANANA, 5);
  }
  return G;
}

function jacarandaTree(seed, lod) {
  const r = rng(seed), G = new Geo();
  const h = r.range(6.5, 9.5), rx = r.range(3.8, 5.2), ry = rx * 0.58, cy = h - ry * 0.4;
  const pal = (seed % 3 === 0 ? [0xf268c0, 0xff8cd4, 0xd24aa8, 0xffb0e2, 0xe85ab4] : [0xa85ce6, 0xbc73f2, 0x9046cc, 0xd090f7, 0xb852d8]).map(lin);
  if (lod === 0) {
    trunkAndLimbs(G, r, h * 0.8, 0.3, cy - 0.5, rx * 0.8, lin(0x584436), 6);
    for (let i = 0; i < 6; i++) {
      const a = i / 5 * TAU, d = i === 5 ? 0 : rx * 0.62;
      crownCards(G, r, [Math.cos(a) * d, cy + (i === 5 ? ry * 0.3 : r.range(-0.4, 0.5)), Math.sin(a) * d], rx * 0.52, ry * 0.65, 46, 0.62, T_JACARANDA, pal, 0.75, 0.8);
    }
  } else if (lod === 1) {
    G.cyl(0.14, 0.28, h * 0.7, 5, [0, h * 0.35, 0], lin(0x584436), [M_BARK, 0.9, 0, 0]);
    crownCards(G, r, [0, cy, 0], rx, ry, 34, 1.35, T_JACARANDA, pal, 0.6, 0.6);
  } else crownCards(G, r, [0, cy - 0.3, 0], rx * 0.85, ry, 8, rx * 0.7, T_CROWNFAR, pal, 0.35, 0);
  return G;
}
function juniper(seed, lod) {
  const r = rng(seed), G = new Geo();
  const h = r.range(2.2, 4.2);
  const pal = [0x4d6b2c, 0x62803a, 0x3d5a2a, 0x768a40].map(lin);
  if (lod === 0) trunkAndLimbs(G, r, h * 0.7, 0.2, h * 0.65, h * 0.35, lin(0x7a5f48), 4);
  crownCards(G, r, [0, h * 0.72, 0], h * 0.42, h * 0.36, lod === 0 ? 55 : 10, lod === 0 ? 0.42 : 1.0, T_JUNIPER, pal, 0.3, 0.3);
  return G;
}
function oliveTree(seed, lod) {
  const r = rng(seed), G = new Geo();
  const h = r.range(3.2, 5);
  const pal = [0x8fa382, 0x74906a, 0xa4b394, 0x677f55].map(lin);
  if (lod === 0) trunkAndLimbs(G, r, h * 0.65, 0.3, h * 0.65, h * 0.4, lin(0x6b5c4a), 4);
  crownCards(G, r, [0, h * 0.72, 0], h * 0.52, h * 0.34, lod === 0 ? 90 : 12, lod === 0 ? 0.45 : 1.15, T_OLIVE, pal, 0.45, 0.5);
  return G;
}
function cypress(seed, lod) {
  const r = rng(seed), G = new Geo();
  const h = r.range(7, 11), w = h * 0.1;
  const pal = [0x1f4a2a, 0x2c5c30, 0x183c26].map(lin);
  const n = lod === 0 ? 90 : 16;
  for (let i = 0; i < n; i++) {
    const f = (i + r()) / n, a = r() * TAU, rr = w * Math.sin(Math.PI * Math.min(0.92, f * 0.85 + 0.08)) * 0.9;
    leafCard(G, r, [Math.cos(a) * rr, 0.6 + f * h, Math.sin(a) * rr], [0, 0.6 + f * h, 0], w * 1.2, lod === 0 ? 0.55 : 1.2, T_JUNIPER, r.pick(pal), 0.2, 0.15);
  }
  return G;
}
function shrub(seed, pal, tile, size, flower) {
  const r = rng(seed), G = new Geo();
  const cols = pal.map(lin);
  crownCards(G, r, [0, size * 0.55, 0], size, size * 0.7, 26, size * 0.45, tile, cols, 0.45, 0.2);
  if (flower) crownCards(G, r, [0, size * 0.8, 0], size * 0.9, size * 0.55, 9, size * 0.3, T_BLOSSOM, [lin(flower)], 0.4, 0.2, 0.1);
  return G;
}
// three crossed cards: grass, wheat, flowers
function crossCards(G, r, n, w, h, tile, col, trans, wind, y0 = 0) {
  const rot = r() * TAU;
  for (let i = 0; i < n; i++) {
    const a = rot + i * Math.PI / n;
    const ax = [Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2];
    const lean = [r.range(-0.1, 0.1) * h, 0, r.range(-0.1, 0.1) * h];
    const [u0, vb, u1, vt] = atlasRect(tile);
    const d0 = [M_FOLIAGE, 0.35, trans, 0], d1 = [M_FOLIAGE, 0.9, trans, wind];
    const n2 = vnorm([-Math.sin(a) * 0.25, 1, Math.cos(a) * 0.25]);
    const v0 = G.vert(-ax[0], y0, -ax[2], ...n2, u0, vb, col, d0), v1 = G.vert(ax[0], y0, ax[2], ...n2, u1, vb, col, d0);
    const v2 = G.vert(ax[0] + lean[0], y0 + h, ax[2] + lean[2], ...n2, u1, vt, col, d1), v3 = G.vert(-ax[0] + lean[0], y0 + h, -ax[2] + lean[2], ...n2, u0, vt, col, d1);
    G.tri(v0, v1, v2); G.tri(v0, v2, v3);
  }
}
function grassTuft(seed, colHex, w, h, tile = T_GRASS) {
  const r = rng(seed), G = new Geo();
  crossCards(G, r, 3, w, h, tile, lin(colHex), 0.6, 0.35);
  return G;
}
function wheatClump(seed) {
  const r = rng(seed), G = new Geo();
  for (let k = 0; k < 3; k++) {
    const s = new Geo();
    crossCards(s, r, 2, r.range(0.75, 0.95), r.range(0.95, 1.15), T_WHEAT, mix3(lin(0xf0b52c), lin(0xffd45e), r()), 0.7, 0.85);
    G.merge(s, mat4([r.range(-0.45, 0.45), 0, r.range(-0.45, 0.45)], [0, r() * TAU, 0]));
  }
  return G;
}
// sunflower: stem, heart-shaped leaves and a heavy head facing the light (-Z in local space)
function sunflower(seed, lod) {
  const r = rng(seed), G = new Geo();
  const h = r.range(1.55, 2.15), R = r.range(0.27, 0.36);
  const stemCol = lin(0x5d8a22), leafCol = lin(0xffffff);
  const headC = [r.range(-0.08, 0.08), h, r.range(0.02, 0.1)];
  const tilt = r.range(0.08, 0.35), yaw = r.range(-0.45, 0.45);
  const face = [Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)];
  const ax = vnorm(vcross(_up, face)), ay = vnorm(vcross(face, ax));
  G.card(headC, vmul(ax, R), vmul(ay, R), T_SUNHEAD, [1, 1, 1], [M_FLOWER, 0.9, 0.55, 0.55], vnorm(vadd(face, [0, 0.35, 0])));
  if (lod === 0) {
    G.rod([0, -0.1, 0], [headC[0] * 0.4, h * 0.6, 0], 0.035, 0.028, 5, stemCol, [M_PLAIN, 0.7, 0, 0.15]);
    G.rod([headC[0] * 0.4, h * 0.6, 0], vsub(headC, vmul(face, 0.07)), 0.028, 0.022, 5, stemCol, [M_PLAIN, 0.7, 0, 0.5]);
    G.ball(R * 0.42, vsub(headC, vmul(face, 0.06)), lin(0x6c8a24), [M_PLAIN, 0.8, 0, 0.5], [1, 1, 0.6], 7);
    const n = r.int(5, 7);
    for (let i = 0; i < n; i++) {
      const y = h * (0.18 + 0.68 * i / n), a = i * 2.4 + r(), L = r.range(0.2, 0.34);
      const dir = vnorm([Math.cos(a), r.range(-0.15, 0.45), Math.sin(a)]);
      const s = vnorm(vcross(dir, _up));
      G.card(vadd([0, y, 0], vmul(dir, L * 1.05)), vmul(s, L * 0.85), vmul(dir, L), T_SUNLEAF, leafCol, [M_FLOWER, 0.6, 0.65, 0.25 * i / n], vnorm([dir[0] * 0.3, 1, dir[2] * 0.3]));
    }
  } else {
    G.card([0, h * 0.48, 0], [0.28, 0, 0], [0, h * 0.5, 0], T_SUNLEAF, lin(0xd8e8c0), [M_FLOWER, 0.5, 0.6, 0.2], [0, 0.8, 0.6]);
    G.card([0, h * 0.45, 0], [0, 0, 0.28], [0, h * 0.45, 0], T_SUNLEAF, lin(0xc0d8b0), [M_FLOWER, 0.4, 0.6, 0.2], [0.4, 0.8, 0]);
  }
  return G;
}
function sunflowerFar(seed) {
  const r = rng(seed), G = new Geo();
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI / 2 + r.range(-0.3, 0.3);
    G.card([0, 1.05, 0], [Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25], [0, 1.1, 0], T_SUNFAR, [1, 1, 1], [M_FLOWER, 0.8, 0.5, 0.1], [0, 0.75, 0.65]);
  }
  G.card([0, 1.72, 0], [0.95, 0, 0], [0, 0.16, 0.9], T_SUNFAR, [1, 1, 1], [M_FLOWER, 0.9, 0.4, 0.1], [0, 1, 0.2]);
  return G;
}
function poppyClump(seed) {
  const r = rng(seed), G = new Geo();
  crossCards(G, r, 2, 0.8, 0.62, T_POPPY, [1, 1, 1], 0.6, 0.25);
  return G;
}
// lavender: a rounded cushion of spikes
function lavenderBush(seed, lod) {
  const r = rng(seed), G = new Geo();
  const tint = mix3([1, 1, 1], lin(seed % 2 ? 0xffa0f0 : 0xd8a8ff), 0.25 + r() * 0.55);
  if (lod === 0) {
    for (let i = 0; i < 9; i++) {
      const a = i / 8 * TAU + r() * 0.5, d = i === 8 ? 0 : r.range(0.18, 0.42);
      const base = [Math.cos(a) * d * 0.55, 0, Math.sin(a) * d * 0.55];
      const lean = [Math.cos(a) * d * 0.9, r.range(0.55, 0.78), Math.sin(a) * d * 0.9];
      const side = vnorm(vcross(vnorm(lean), [Math.cos(a), 0.01, Math.sin(a)]));
      const sd = Math.hypot(...side) > 0.5 ? side : [-Math.sin(a), 0, Math.cos(a)];
      G.card(vadd(base, vmul(lean, 0.52)), vmul([-Math.sin(a), 0, Math.cos(a)], 0.34), vmul(lean, 0.52), T_LAVENDER, tint, [M_FLOWER, 0.7, 0.55, 0.22], vnorm([Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6]));
    }
  } else {
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI / 2 + r();
      G.card([0, 0.37, 0], [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [0, 0.4, 0], T_LAVFAR, tint, [M_FLOWER, 0.75, 0.45, 0.1], [0, 1, 0]);
    }
  }
  return G;
}
function pumpkin(seed, lod) {
  const r = rng(seed), G = new Geo();
  const R = r.range(0.34, 0.55), squash = r.range(0.62, 0.85), ribs = r.int(9, 12);
  const col = r.pick([0xf06a05, 0xf78a0a, 0xdd4f04, 0xf9a41d, 0xe8d6a0, 0x7a8a2a].map(lin));
  const seg = lod === 0 ? 40 : 14, rows = lod === 0 ? 12 : 6;
  const g = new THREE.SphereGeometry(1, seg, rows);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const a = Math.atan2(z, x);
    const rib = 1 - 0.11 * Math.pow(Math.abs(Math.sin(a * ribs / 2)), 0.35) * 0 - 0.12 * (1 - Math.pow(Math.abs(Math.sin(a * ribs / 2)), 0.4));
    const dip = 1 - 0.22 * Math.pow(Math.abs(y), 8);
    P.setXYZ(i, x * rib * R, y * squash * R * dip, z * rib * R);
  }
  g.computeVertexNormals();
  G.add(g, mat4([0, R * squash * 0.8, 0]), col, [M_METAL, 0.45, 0, 0]);
  g.dispose();
  G.tube([[0, R * squash * 1.55, 0], [R * 0.1, R * squash * 1.9, 0.02], [R * 0.28, R * squash * 2.05, 0.05]], (t) => R * 0.1 * (1 - 0.5 * t), 5, lin(0x6a5a20), [M_BARK, 0.9, 0, 0]);
  return G;
}
// rocks, hoodoos and arches from displaced distance fields
function boulder(seed, colHex, size, mat = M_ROCK) {
  const r = rng(seed), G = new Geo();
  const sx = r.range(0.7, 1.3), sy = r.range(0.5, 0.9), sz = r.range(0.7, 1.3), off = r() * 100;
  const col = lin(colHex);
  addSDF(G, (x, y, z) => sdEllipsoid(x, y, z, sx, sy, sz) + 0.34 * fbm3(x * 1.7 + off, y * 1.7, z * 1.7, 3), [-1.6, -1.1, -1.6], [1.6, 1.1, 1.6], 0.2,
    () => col, [mat, 0.92, 0, 0], mat4([0, size * sy * 0.45, 0], [0, 0, 0], [size, size, size]));
  return G;
}
function hoodoo(seed, lod) {
  const r = rng(seed), G = new Geo();
  const H = r.range(9, 17), off = r() * 50;
  const lumps = [];
  let y = 0;
  while (y < H - 1.5) { const t = r.range(1.2, 2.8); lumps.push([y + t / 2, t / 2, r.range(0.75, 1.55) * (1 - 0.42 * y / H)]); y += t * 0.86; }
  lumps.push([H - 0.7, 1.0, r.range(1.3, 2.1)]);
  const sdf = (x, yy, z) => {
    let d = 1e9;
    for (const [cy, hh, rad] of lumps) {
      const q = Math.hypot(x, z) - rad, qy = Math.abs(yy - cy) - hh;
      d = smin(d, Math.min(Math.max(q, qy), 0) + Math.hypot(Math.max(q, 0), Math.max(qy, 0)) - 0.18, 0.5);
    }
    d = smin(d, sdCapsule(x, yy, z, [0, 0, 0], [0, H - 1, 0], 0.9, 0.55), 0.6);
    return d + 0.28 * fbm3(x * 1.1 + off, yy * 2.4, z * 1.1, 3);
  };
  addSDF(G, sdf, [-3.2, -1, -3.2], [3.2, H + 1.2, 3.2], lod === 0 ? 0.3 : 0.75, () => lin(0xb4502a), [M_ROCK, 0.92, 0, 0]);
  return G;
}
// a natural arch: span along X, opening under the middle
function rockArch(seed, span, rise, thick, cell) {
  const r = rng(seed), G = new Geo();
  const off = r() * 70, half = span / 2;
  const sdf = (x, y, z) => {
    // distance to a half-ellipse centre line in the XY plane
    const a = Math.atan2(y / rise, x / half);
    const an = clamp(a, -0.35, Math.PI + 0.35);
    const cx = Math.cos(an) * half, cy = Math.sin(an) * rise;
    const foot = 1 + 1.1 * Math.pow(Math.abs(Math.cos(an)), 6);
    const dx = x - cx, dy = y - cy;
    const dxy = Math.hypot(dx, dy) - thick * foot;
    const dz = Math.abs(z) - thick * 0.85 * foot;
    let d = Math.min(Math.max(dxy, dz), 0) + Math.hypot(Math.max(dxy, 0), Math.max(dz, 0)) - thick * 0.15;
    return d + thick * 0.38 * fbm3(x * 0.45 + off, y * 0.9, z * 0.45, 4);
  };
  const m = thick * 3.2;
  addSDF(G, sdf, [-half - m, -thick * 3, -m], [half + m, rise + m, m], cell, () => lin(0xbd5a2c), [M_ROCK, 0.92, 0, 0]);
  return G;
}
function coralHead(seed) {
  const r = rng(seed), G = new Geo();
  const cols = [0xff4a6a, 0xff8a1a, 0x9a4ad8, 0xffd21a, 0x1ac8a0, 0xff5ab0, 0x3a7ae8].map(lin);
  const kind = r.int(0, 2), col = r.pick(cols);
  if (kind === 0) {
    const off = r() * 40;
    addSDF(G, (x, y, z) => sdEllipsoid(x, y, z, 1, 0.75, 1) + 0.09 * Math.sin(8 * fbm3(x * 2 + off, y * 2, z * 2, 2) * 6), [-1.2, -0.9, -1.2], [1.2, 0.9, 1.2], 0.12, () => col, [M_SKIN, 0.8, 1, 0], mat4([0, 0.45, 0]));
  } else if (kind === 1) {
    for (let i = 0; i < 16; i++) {
      const a = r() * TAU, el = r.range(0.35, 1.0);
      const p1 = [Math.cos(a) * 0.5 * (1 - el), 0.4 + el * 0.5, Math.sin(a) * 0.5 * (1 - el)];
      const p2 = [Math.cos(a) * (1.2 - el * 0.5), 0.5 + el * 1.1, Math.sin(a) * (1.2 - el * 0.5)];
      G.tube([[0, 0, 0], p1, p2], (t) => 0.16 * (1 - 0.7 * t), 5, col, [M_PLAIN, 0.8, 0, 0.1]);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI + r();
      G.card([0, 0.8, 0], [Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [0, 0.85, 0], T_CORAL, col, [M_FLOWER, 0.8, 0.3, 0.2], [0, 1, 0]);
    }
  }
  return G;
}
