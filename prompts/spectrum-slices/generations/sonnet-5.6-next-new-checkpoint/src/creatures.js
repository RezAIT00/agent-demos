// ───────────────────────── creatures, people and vehicles ─────────────────────────
const D_SKIN = [M_SKIN, 0.62, 0.4, 0];
function person(G, pos, ry, shirt, pants, hat, sit = false, s = 1) {
  const S = new Geo();
  const skin = lin(0xc88a62);
  const hipY = sit ? 0.45 : 0.85;
  for (const sx of [-0.1, 0.1]) {
    if (sit) { S.rod([sx, hipY, 0], [sx, hipY - 0.02, 0.42], 0.085, 0.07, 6, pants, [M_PLAIN, 0.9, 0, 0]); S.rod([sx, hipY, 0.42], [sx, 0.05, 0.5], 0.07, 0.055, 6, pants, [M_PLAIN, 0.9, 0, 0]); }
    else S.rod([sx * 1.3, 0, 0], [sx, hipY, 0], 0.065, 0.095, 6, pants, [M_PLAIN, 0.9, 0, 0]);
  }
  S.rod([0, hipY - 0.03, 0], [0, hipY + 0.58, 0.02], 0.16, 0.2, 9, shirt, [M_FABRIC, 0.8, 0, 0]);
  S.ball(0.2, [0, hipY + 0.56, 0.02], shirt, [M_FABRIC, 0.8, 0, 0], [1.05, 0.55, 0.85], 9);
  for (const sx of [-1, 1]) S.rod([sx * 0.22, hipY + 0.52, 0], [sx * 0.29, hipY + 0.06, sit ? 0.3 : 0.06], 0.06, 0.04, 6, shirt, [M_FABRIC, 0.8, 0, 0]);
  S.ball(0.125, [0, hipY + 0.8, 0.03], skin, [M_PLAIN, 0.7, 0, 0], [1, 1.1, 1], 10);
  if (hat) { S.cyl(0.1, 0.13, 0.12, 10, [0, hipY + 0.93, 0.03], hat, [M_STRAW, 0.8, 0, 0]); S.cyl(0.24, 0.25, 0.025, 14, [0, hipY + 0.88, 0.03], hat, [M_STRAW, 0.8, 0, 0]); }
  G.merge(S, mat4(pos, [0, ry, 0], [s, s, s]));
  return G;
}

// ── hot-air balloon: 24 bulging gores, wicker basket, burner ──
const BALLOON_SCHEMES = [
  [0xe81e8c, 0x20cc50, 0x14b8e8, 0], [0x14a84a, 0xfff1c8, 0x8a2ee0, 1], [0x9b2dd8, 0xffd400, 0x00b86b, 2],
  [0xff7a00, 0x1450c8, 0xfff4d0, 3], [0x00a8a0, 0xff3a2a, 0xffe060, 1], [0xffd000, 0xd81a60, 0x3030b0, 2],
];
function balloon(scheme) {
  const G = new Geo();
  const [a, b, c, style] = BALLOON_SCHEMES[scheme];
  const cols = [lin(a), lin(b), lin(c)];
  const profile = [[2.0, 0], [3.2, 1.2], [5.0, 3.4], [7.2, 6.4], [8.7, 9.6], [9.15, 12.4], [8.7, 15.2], [7.3, 17.6], [5.2, 19.4], [2.6, 20.6], [0.35, 21.0]];
  const ys = cubicSpline(profile.map((_, i) => i), profile.map((p) => p[1]));
  const rs = cubicSpline(profile.map((_, i) => i), profile.map((p) => p[0]));
  const NG = 24, NV = 36, NS = 4;
  for (let g = 0; g < NG; g++) {
    for (let j = 0; j < NV; j++) {
      const f0 = j / NV * (profile.length - 1), f1 = (j + 1) / NV * (profile.length - 1);
      let ci;
      const fm = (j + 0.5) / NV;
      if (style === 0) ci = (g % 3);
      else if (style === 1) { const z = fm * 7 + Math.abs(((g % 4) - 1.5) / 1.5) * 0.9; ci = Math.floor(z) % 3; }
      else if (style === 2) ci = Math.floor((g + j * 0.5) / 3) % 3;
      else ci = fm > 0.68 ? 2 : fm > 0.42 ? (g % 2 ? 0 : 1) : (g % 2 ? 1 : 2);
      const col = cols[ci];
      const vert = (s, f) => {
        const ang = (g + s) / NG * TAU;
        const bulge = 1 + 0.035 * Math.sin(Math.PI * s);
        const R = Math.max(0.05, rs(f)) * bulge, y = ys(f) + 6;
        const dr = (rs(f + 0.05) - rs(f - 0.05)), dy = (ys(f + 0.05) - ys(f - 0.05));
        const nl = Math.hypot(dr, dy) || 1;
        const tilt = Math.cos(Math.PI * s) * 0.22;
        const an = ang - tilt * 0.5;
        const n = [Math.cos(an) * dy / nl, -dr / nl, Math.sin(an) * dy / nl];
        return G.vert(Math.cos(ang) * R, y, Math.sin(ang) * R, ...n, s, f, col, [M_FABRIC, 0.5, 0.55, 0]);
      };
      for (let k = 0; k < NS; k++) {
        const s0 = k / NS, s1 = (k + 1) / NS;
        const p0 = vert(s0, f0), p1 = vert(s1, f0), p2 = vert(s1, f1), p3 = vert(s0, f1);
        G.tri(p0, p2, p1); G.tri(p0, p3, p2);
      }
    }
    // load tape along the seam
    const seam = [];
    for (let j = 0; j <= 14; j++) { const f = j / 14 * (profile.length - 1), ang = g / NG * TAU; seam.push([Math.cos(ang) * Math.max(0.05, rs(f)) * 1.003, ys(f) + 6, Math.sin(ang) * Math.max(0.05, rs(f)) * 1.003]); }
    G.tube(seam, 0.045, 3, scale3(cols[0], 0.35), [M_PLAIN, 0.7, 0, 0]);
  }
  const wicker = lin(0x9a6a34);
  G.bbox([2.1, 1.35, 1.6], [0, 0.7, 0], wicker, [M_STRAW, 0.8, 0, 0], [0, 0, 0], 0.25);
  G.bbox([2.25, 0.18, 1.75], [0, 1.45, 0], lin(0x5a3418), [M_PLAIN, 0.6, 0, 0], [0, 0, 0], 0.08);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    G.rod([sx * 0.95, 1.4, sz * 0.7], [sx * 0.55, 3.8, sz * 0.4], 0.045, 0.045, 5, lin(0x3a2a20), [M_PLAIN, 0.7, 0, 0]);
    G.rod([sx * 0.55, 3.8, sz * 0.4], [sx * 1.45, 6.1, sz * 1.35], 0.025, 0.025, 4, lin(0x2a2420), [M_PLAIN, 0.7, 0, 0]);
  }
  G.cyl(0.32, 0.32, 0.4, 12, [0, 3.9, 0], lin(0xb8b8c0), [M_METAL, 0.3, 1, 0]);
  G.cyl(0.02, 0.3, 1.9, 10, [0, 5.0, 0], lin(0xff9a20), [M_EMIT, 0.5, 7, 0]);
  G.cyl(0.02, 0.15, 1.2, 8, [0, 4.7, 0], lin(0xfff0b0), [M_EMIT, 0.5, 9, 0]);
  person(G, [-0.45, 0.6, 0.1], 0.5, lin(0xe84a2a), lin(0x2a3a5a), lin(0xe8c070));
  person(G, [0.5, 0.6, -0.1], -1.2, lin(0x1a8ad8), lin(0x3a2a20), null);
  return G;
}

// ── dromedary: body from a distance field, legs separate so it can walk ──
function camelBody(seed) {
  const G = new Geo();
  const tan = lin(0xc89258), dark = lin(0x8a5c34), pale = lin(0xe0b480);
  const sdf = (x, y, z) => {
    let d = sdEllipsoid(x, y - 1.75, z, 1.0, 0.55, 0.48);
    d = smin(d, sdEllipsoid(x + 0.05, y - 2.28, z, 0.48, 0.42, 0.3), 0.28);
    d = smin(d, sdEllipsoid(x - 0.7, y - 1.72, z, 0.45, 0.5, 0.42), 0.25);
    d = smin(d, sdEllipsoid(x + 0.72, y - 1.72, z, 0.4, 0.48, 0.4), 0.25);
    d = smin(d, sdCapsule(x, y, z, [0.92, 1.72, 0], [1.42, 1.62, 0], 0.27, 0.17), 0.2);
    d = smin(d, sdCapsule(x, y, z, [1.42, 1.62, 0], [1.72, 2.55, 0], 0.17, 0.12), 0.12);
    d = smin(d, sdEllipsoid(x - 1.86, y - 2.66, z, 0.25, 0.16, 0.14), 0.1);
    d = smin(d, sdCapsule(x, y, z, [1.95, 2.64, 0], [2.18, 2.55, 0], 0.11, 0.085), 0.08);
    d = smin(d, sdCapsule(x, y, z, [1.74, 2.78, 0.1], [1.7, 2.93, 0.16], 0.045, 0.02), 0.04);
    d = smin(d, sdCapsule(x, y, z, [1.74, 2.78, -0.1], [1.7, 2.93, -0.16], 0.045, 0.02), 0.04);
    d = smin(d, sdCapsule(x, y, z, [-1.05, 1.9, 0], [-1.28, 1.2, 0], 0.07, 0.04), 0.1);
    return d;
  };
  addSDF(G, sdf, [-1.6, 1.0, -0.7], [2.4, 3.05, 0.7], 0.065, (x, y) => (y > 2.45 && x < 0.6 ? dark : y < 1.45 ? pale : tan), D_SKIN);
  // saddle blanket, packs and rider
  const r = rng(seed);
  const cloth = lin(r.pick([0xd81a3a, 0x1a5ad8, 0x12a088, 0x8a2ac8])), trim = lin(0xffc81a);
  G.bbox([0.9, 0.12, 1.06], [-0.02, 2.6, 0], cloth, [M_FABRIC, 0.7, 0, 0], [0, 0, 0], 0.05);
  for (const s of [-1, 1]) {
    G.bbox([0.88, 0.75, 0.07], [-0.02, 2.2, s * 0.52], cloth, [M_FABRIC, 0.7, 0, 0], [s * 0.12, 0, 0]);
    G.bbox([0.9, 0.1, 0.09], [-0.02, 1.86, s * 0.565], trim, [M_FABRIC, 0.7, 0, 0]);
    G.bbox([0.55, 0.42, 0.28], [-0.5, 2.05, s * 0.66], lin(r.pick([0x8a5a2a, 0xb8742a, 0x6a4420])), [M_STRAW, 0.8, 0, 0], [0, 0, 0], 0.14);
  }
  if (r() < 0.55) person(G, [0, 2.2, 0], Math.PI / 2, lin(r.pick([0xf4f0e0, 0x2a6ab8, 0xe86a1a])), lin(0x3a2a40), lin(0xf0e4c4), true);
  return G;
}
function camelLeg(front) {
  const G = new Geo();
  const tan = lin(0xbc864e);
  const k = front ? 0.06 : -0.1;
  const sdf = (x, y, z) => {
    let d = sdCapsule(x, y, z, [0, 0, 0], [k, -0.68, 0], 0.17, 0.085);
    d = smin(d, sdCapsule(x, y, z, [k, -0.68, 0], [0, -1.42, 0], 0.085, 0.055), 0.05);
    d = smin(d, sdEllipsoid(x - 0.03, y + 1.46, z, 0.13, 0.07, 0.1), 0.05);
    return d;
  };
  addSDF(G, sdf, [-0.35, -1.58, -0.25], [0.35, 0.22, 0.25], 0.055, () => tan, D_SKIN);
  return G;
}
function fox() {
  const G = new Geo();
  const orange = lin(0xe06418), white = lin(0xf4ead8), dark = lin(0x2a1810);
  const sdf = (x, y, z) => {
    let d = sdEllipsoid(x, y - 0.46, z, 0.38, 0.18, 0.15);
    d = smin(d, sdEllipsoid(x - 0.28, y - 0.5, z, 0.2, 0.2, 0.16), 0.1);
    d = smin(d, sdCapsule(x, y, z, [0.36, 0.55, 0], [0.5, 0.72, 0], 0.11, 0.09), 0.06);
    d = smin(d, sdEllipsoid(x - 0.55, y - 0.76, z, 0.13, 0.11, 0.11), 0.04);
    d = smin(d, sdCapsule(x, y, z, [0.6, 0.74, 0], [0.78, 0.7, 0], 0.065, 0.02), 0.04);
    for (const s of [-1, 1]) {
      d = smin(d, sdCapsule(x, y, z, [0.52, 0.83, s * 0.07], [0.5, 0.99, s * 0.11], 0.05, 0.008), 0.025);
      d = smin(d, sdCapsule(x, y, z, [0.28, 0.4, s * 0.09], [0.32, 0.02, s * 0.1], 0.065, 0.03), 0.05);
      d = smin(d, sdCapsule(x, y, z, [-0.24, 0.42, s * 0.09], [-0.3, 0.02, s * 0.1], 0.085, 0.032), 0.05);
    }
    d = smin(d, sdCapsule(x, y, z, [-0.34, 0.48, 0], [-0.62, 0.44, 0], 0.08, 0.15), 0.07);
    d = smin(d, sdCapsule(x, y, z, [-0.62, 0.44, 0], [-0.96, 0.52, 0], 0.15, 0.03), 0.05);
    return d;
  };
  addSDF(G, sdf, [-1.15, -0.05, -0.28], [0.85, 1.05, 0.28], 0.032,
    (x, y) => (x < -0.84 || (x > 0.24 && x < 0.62 && y < 0.55) || (x > 0.62 && y < 0.7) ? white : y < 0.22 || (y > 0.92) || x > 0.76 ? dark : orange), D_SKIN);
  return G;
}

// ── macaws: body, long tail, and a feathered wing that flaps from the shoulder ──
const MACAWS = [
  { body: 0xe8210f, cov: 0xffc40a, flight: 0x0a4ad8, tail: 0xd8180c, face: 0xf4ece0, under: 0xe8210f },
  { body: 0x0a78e0, cov: 0x1a9ae8, flight: 0x0a3ab8, tail: 0x0a68d0, face: 0xf4ece0, under: 0xffb80a },
  { body: 0x18b838, cov: 0x30c848, flight: 0x1060c8, tail: 0xd83018, face: 0xe8d8c0, under: 0xa8d818 },
];
function macawBody(k) {
  const C = MACAWS[k], G = new Geo();
  const body = lin(C.body), under = lin(C.under), face = lin(C.face), black = lin(0x14100c);
  const sdf = (x, y, z) => {
    let d = sdEllipsoid(x, y, z, 0.24, 0.12, 0.11);
    d = smin(d, sdCapsule(x, y, z, [0.17, 0.02, 0], [0.3, 0.08, 0], 0.085, 0.07), 0.05);
    d = smin(d, sdEllipsoid(x - 0.33, y - 0.09, z, 0.09, 0.083, 0.075), 0.03);
    d = smin(d, sdCapsule(x, y, z, [-0.18, -0.01, 0], [-0.36, -0.03, 0], 0.07, 0.035), 0.05);
    return d;
  };
  addSDF(G, sdf, [-0.45, -0.17, -0.15], [0.46, 0.22, 0.15], 0.022,
    (x, y, z) => (x > 0.34 && y > 0.04 && y < 0.13 && Math.abs(z) > 0.03 ? face : y < -0.04 ? under : body), [M_SKIN, 0.5, 0.2, 0]);
  G.tube([[0.4, 0.1, 0], [0.47, 0.09, 0], [0.48, 0.03, 0], [0.45, 0.0, 0]], (t) => 0.045 * (1 - 0.85 * t), 8, k === 0 ? lin(0xe8dcc0) : black, [M_METAL, 0.4, 0, 0]);
  for (const s of [-1, 1]) G.ball(0.017, [0.37, 0.115, s * 0.064], black, [M_GLASSDARK, 0.05, 0, 0], [1, 1, 1], 6);
  for (let i = -2; i <= 2; i++) {
    const len = 0.62 - Math.abs(i) * 0.1;
    const col = i === 0 ? lin(C.tail) : lin(C.flight);
    G.quad([-0.3, -0.02, i * 0.022 - 0.025], [-0.3, -0.02, i * 0.022 + 0.025], [-0.3 - len, -0.09 - Math.abs(i) * 0.008, i * 0.05 + 0.006], [-0.3 - len, -0.09 - Math.abs(i) * 0.008, i * 0.05 - 0.006], [0, 0, 1, 1], col, [M_FABRIC, 0.5, 0.45, 0], [0, 1, 0]);
  }
  return G;
}
function macawWing(k) {
  const C = MACAWS[k], G = new Geo();
  const cov = lin(C.cov), flight = lin(C.flight), body = lin(C.body), under = lin(C.under);
  const span = 0.62;
  const lead = (t) => 0.1 + 0.05 * Math.sin(Math.PI * t) - 0.16 * t * t;
  const chord = (t) => 0.22 * (1 - 0.55 * t * t) + 0.01;
  const n = 16;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const bands = [[0, 0.3, body], [0.3, 0.58, cov], [0.58, 1.0, flight]];
    for (const [c0, c1, col] of bands) {
      const p = (t, c) => [lead(t) - chord(t) * c * 1.35, 0.03 * Math.sin(Math.PI * Math.min(1, c * 1.2)) - 0.02 * t, t * span];
      G.quad(p(t0, c0), p(t1, c0), p(t1, c1), p(t0, c1), [0, 0, 1, 1], col, [M_FABRIC, 0.5, 0.5, 0], [0, 1, 0]);
      G.quad(p(t0, c1), p(t1, c1), p(t1, c0), p(t0, c0).map((v, q) => (q === 1 ? v - 0.006 : v)), [0, 0, 1, 1], scale3(under, 0.9), [M_FABRIC, 0.6, 0.5, 0], [0, -1, 0]);
    }
    // feather tips
    const tm = (t0 + t1) / 2;
    G.quad([lead(t0) - chord(t0) * 1.35, -0.02 * t0, t0 * span], [lead(t1) - chord(t1) * 1.35, -0.02 * t1, t1 * span],
      [lead(tm) - chord(tm) * 1.75, -0.025, tm * span + 0.012], [lead(tm) - chord(tm) * 1.75, -0.025, tm * span], [0, 0, 1, 1], flight, [M_FABRIC, 0.5, 0.5, 0], [0, 1, 0]);
  }
  // primaries splayed like fingers
  for (let i = 0; i < 6; i++) {
    const a = 0.25 + i * 0.17;
    const x = lead(1) - i * 0.03, len = 0.2 - Math.abs(i - 2) * 0.02;
    const dir = [-Math.sin(a), 0, Math.cos(a)];
    G.quad([x, -0.02, span - 0.02], [x - 0.035, -0.02, span - 0.02], [x - 0.02 + dir[0] * len, -0.025, span - 0.02 + dir[2] * len], [x + 0.005 + dir[0] * len, -0.025, span - 0.02 + dir[2] * len], [0, 0, 1, 1], flight, [M_FABRIC, 0.5, 0.5, 0], [0, 1, 0]);
  }
  return G;
}
function gullBody() {
  const G = new Geo();
  G.ball(0.1, [0, 0, 0], lin(0xf4f4f0), [M_PLAIN, 0.6, 0, 0], [2.2, 0.9, 0.9], 10);
  G.ball(0.07, [0.22, 0.04, 0], lin(0xf8f8f4), [M_PLAIN, 0.6, 0, 0], [1, 0.9, 0.9], 8);
  G.cyl(0.004, 0.022, 0.1, 5, [0.32, 0.035, 0], lin(0xf8a81a), [M_PLAIN, 0.5, 0, 0], [0, 0, -Math.PI / 2]);
  G.quad([-0.18, 0, -0.04], [-0.18, 0, 0.04], [-0.34, 0.01, 0.09], [-0.34, 0.01, -0.09], [0, 0, 1, 1], lin(0xe8e8e4), [M_FABRIC, 0.6, 0.3, 0], [0, 1, 0]);
  return G;
}
function gullWing() {
  const G = new Geo();
  const white = lin(0xf2f2ee), grey = lin(0xa8b0bc), tip = lin(0x24262c);
  const seg = (z0, z1, x0, c0, x1, c1, col, y1 = 0) => G.quad([x0, 0, z0], [x1, y1, z1], [x1 - c1, y1, z1], [x0 - c0, 0, z0], [0, 0, 1, 1], col, [M_FABRIC, 0.6, 0.45, 0], [0, 1, 0]);
  seg(0.04, 0.3, 0.09, 0.17, 0.1, 0.15, white, 0.03);
  seg(0.3, 0.55, 0.1, 0.15, 0.02, 0.09, grey, 0.02);
  seg(0.55, 0.7, 0.02, 0.09, -0.08, 0.02, tip, 0.0);
  return G;
}

// ── humpback whale, 13 m: pleated throat, knobbed head, long white flippers ──
function humpback() {
  const G = new Geo();
  const back = lin(0x1c2a3a), belly = lin(0xdfe8ea), mid = lin(0x46586a);
  const body = (x, y, z) => {
    let d = sdEllipsoid(x - 0.8, y, z, 4.2, 1.45, 1.35);
    d = smin(d, sdEllipsoid(x - 4.2, y - 0.02, z, 2.5, 0.85, 0.98), 0.9);
    d = smin(d, sdCapsule(x, y, z, [-1.6, 0, 0], [-6.2, 0.15, 0], 1.12, 0.3), 0.8);
    // fluke: two swept blades
    for (const s of [-1, 1]) {
      const fx = x + 6.6, fz = z * s;
      const sweep = fx + fz * 0.52;
      const blade = Math.max(Math.abs(sweep) - lerp(0.72, 0.12, sat(fz / 2.3)), Math.abs(y - 0.18 - fz * 0.07) - lerp(0.17, 0.045, sat(fz / 2.3)), Math.max(-fz, fz - 2.35));
      d = smin(d, blade - 0.04, 0.3);
    }
    d = smin(d, sdCapsule(x, y, z, [-2.4, 0.95, 0], [-3.0, 1.45, 0], 0.22, 0.05), 0.35);
    // throat pleats
    if (y < -0.2 && x > 0.5) { const a = Math.atan2(z, -y); d += 0.035 * (1 - Math.abs(Math.sin(a * 17))) * sat((x - 0.5) / 1.5) * sat((-y - 0.2) * 2); }
    // knobs on the head
    if (x > 3.4 && y > 0.1) d -= 0.075 * Math.pow(sat(noise3(x * 3.1, y * 3.1, z * 3.1) - 0.15) * 2.2, 1.0);
    // mouth line
    if (x > 2.4) d += 0.07 * Math.exp(-Math.pow((y + 0.12 - (x - 2.4) * 0.03) / 0.07, 2));
    return d;
  };
  const col = (x, y, z) => {
    const n = fbm3(x * 0.9, y * 1.4, z * 0.9, 3);
    const t = y + n * 0.75;
    let c = t < -0.55 && x > -1.5 ? belly : t < -0.1 ? mid : back;
    if (x < -6.2 && y < 0.14 && n > -0.1) c = belly;
    if (n > 0.52) c = mid;
    return c;
  };
  addSDF(G, body, [-8.1, -1.8, -2.8], [6.9, 2.0, 2.8], 0.12, col, [M_SKIN, 0.2, 1.0, 0]);
  const white = lin(0xe4ecee);
  for (const s of [-1, 1]) {
    const flip = (x, y, z) => {
      const t = sat(z / 4.4);
      const cx = -t * 1.7 - 0.25 * Math.sin(t * 3.14);
      const chord = lerp(0.62, 0.12, Math.pow(t, 1.5)) + 0.06 * Math.sin(t * 26) * (x - cx > 0 ? 1 : 0.2);
      const th = lerp(0.2, 0.05, t);
      return Math.max(Math.hypot((x - cx) / chord, (y + t * 0.55) / th) * th - th, -z, z - 4.4);
    };
    const side = new Geo();
    addSDF(side, flip, [-2.6, -0.9, -0.1], [1.0, 0.45, 4.55], 0.085, (x, y, z) => (y + z * 0.12 < -0.02 || z > 1.2 ? white : back), [M_SKIN, 0.22, 1.0, 0]);
    G.merge(side, mat4([2.1, -0.7, s * 0.95], [s * 0.35, 0, 0], [1, 1, s]));
  }
  for (const s of [-1, 1]) G.ball(0.09, [3.75, -0.12, s * 0.9], lin(0x0a0c10), [M_GLASSDARK, 0.04, 0, 0], [1, 1, 1], 8);
  return G;
}

// ── sailing boat with two billowing sails ──
function hullLoft(G, len, beam, depth, col, deckCol, rimCol) {
  const N = 20, M = 9;
  const half = (f) => beam / 2 * Math.pow(Math.sin(Math.PI * clamp(f * 0.93 + 0.07, 0, 1)), 0.7);
  const ring = (i) => {
    const f = i / N, x = (f - 0.5) * len, w = half(f), keel = -depth * Math.pow(Math.sin(Math.PI * clamp(f * 0.9 + 0.06, 0, 1)), 0.55);
    const sheer = 0.22 * Math.pow(Math.abs(f - 0.45) * 2, 2);
    const pts = [];
    for (let j = 0; j <= M; j++) { const a = j / M * Math.PI; pts.push([x, keel * Math.pow(Math.sin(a), 0.75) + sheer, Math.cos(a) * w * Math.pow(1, 1)]); }
    return pts;
  };
  const base = G.n;
  for (let i = 0; i <= N; i++) {
    const p = ring(i);
    for (let j = 0; j <= M; j++) {
      const a = j / M * Math.PI;
      const c = p[j][1] < -depth * 0.55 ? rimCol : col;
      G.vert(...p[j], 0, -Math.sin(a), Math.cos(a), j / M, i / N, c, [M_METAL, 0.3, 0.2, 0]);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = base + i * (M + 1) + j, b = a + M + 1; G.tri(a, a + 1, b); G.tri(a + 1, b + 1, b); }
  for (let i = 0; i < N; i++) {
    const p = ring(i), q = ring(i + 1);
    const dy = -0.12;
    G.quad([p[0][0], p[0][1] + dy, p[0][2]], [q[0][0], q[0][1] + dy, q[0][2]], [q[M][0], q[M][1] + dy, q[M][2]], [p[M][0], p[M][1] + dy, p[M][2]], [0, 0, 1, 1], deckCol, [M_WOOD, 0.7, 0, 0], [0, 1, 0]);
    for (const j of [0, M]) G.rod(p[j], q[j], 0.06, 0.06, 5, rimCol, [M_WOOD, 0.6, 0, 0]);
  }
}
function sailSurface(G, head, tack, clew, belly, colFn) {
  const N = 14;
  const pt = (a, b) => {
    // a along the foot (0..1), b up the sail (0..1)
    const foot = [lerp(tack[0], clew[0], a), lerp(tack[1], clew[1], a), lerp(tack[2], clew[2], a)];
    const p = [lerp(foot[0], head[0], b), lerp(foot[1], head[1], b), lerp(foot[2], head[2], b)];
    p[2] += belly * Math.sin(Math.PI * a) * Math.sin(Math.PI * (0.15 + 0.8 * b)) * (1 - b * 0.5);
    return p;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a0 = i / N, a1 = (i + 1) / N, b0 = j / N, b1 = (j + 1) / N;
    const col = colFn((b0 + b1) / 2, (a0 + a1) / 2);
    const p0 = pt(a0, b0), p1 = pt(a1, b0), p2 = pt(a1, b1), p3 = pt(a0, b1);
    G.quad(p0, p1, p2, p3, [a0, b0, a1, b1], col, [M_SAIL, 0.6, 0.65, 0]);
  }
}
const SAILS = [[0xfaf6ea, 0xfaf6ea], [0xf4f0e4, 0xe8281a], [0xffc40a, 0xffc40a], [0xff6a1a, 0xfff0d8], [0xfaf8f0, 0x0aa8b8], [0xe81a4a, 0xffd0d8]];
function sailboat(k) {
  const G = new Geo();
  const [c0, c1] = SAILS[k % SAILS.length].map(lin);
  hullLoft(G, 9.5, 3.0, 1.0, lin([0xf6f2e8, 0x1a5ab8, 0xd8301a, 0xf6f2e8, 0x14806a, 0xf8f4ea][k % 6]), lin(0xc89058), lin(0x8a4a22));
  G.cyl(0.07, 0.12, 12.5, 8, [0.4, 6.0, 0], lin(0xb8844a), [M_WOOD, 0.5, 0, 0]);
  G.rod([0.35, 1.5, 0], [-4.0, 1.5, 0.6], 0.08, 0.06, 6, lin(0xb8844a), [M_WOOD, 0.5, 0, 0]);
  sailSurface(G, [0.34, 12.0, 0], [0.28, 1.6, 0], [-3.9, 1.6, 0.58], 0.75, (b) => (b > 0.3 && b < 0.48 || b > 0.62 && b < 0.72 ? c1 : c0));
  sailSurface(G, [0.5, 10.6, 0], [4.5, 0.8, 0], [0.9, 1.4, 0.7], 0.6, (b) => (b > 0.4 && b < 0.58 ? c1 : c0));
  for (const e of [[4.6, 0.6, 0], [-4.6, 0.7, 0], [0.4, 0.4, 1.45], [0.4, 0.4, -1.45]]) G.rod([0.4, 11.8, 0], e, 0.015, 0.015, 3, lin(0x3a3430), [M_PLAIN, 0.6, 0, 0]);
  G.bbox([2.2, 0.6, 1.6], [-1.6, 0.35, 0], lin(0xc88a52), [M_WOOD, 0.6, 0, 0], [0, 0, 0], 0.15);
  person(G, [-3.4, 0.15, 0.2], Math.PI / 2, lin(0xe8501a), lin(0x2a3a6a), lin(0xf0e0b0), true);
  person(G, [1.8, 0.1, -0.5], -0.4, lin(0x1ab8a0), lin(0x3a2a20), null);
  G.quad([-4.7, 1.35, 0], [-4.7, 1.9, 0], [-5.8, 1.75, 0.1], [-5.8, 1.45, 0.1], [0, 0, 1, 1], lin(0xff2a1a), [M_FABRIC, 0.7, 0.5, 0]);
  G.rod([-4.65, 0.5, 0], [-4.7, 1.9, 0], 0.03, 0.03, 4, lin(0xb8844a), [M_WOOD, 0.5, 0, 0]);
  return G;
}
function canoe(k) {
  const G = new Geo();
  hullLoft(G, 6.2, 1.15, 0.42, lin([0xb85a22, 0xd8281a, 0xe8a41a][k % 3]), lin(0x7a4a24), lin(0x4a2812));
  const r = rng(910 + k);
  for (const x of [-1.5, 0.2, 1.7]) {
    if (x === 0.2 && k % 2) { for (let i = 0; i < 9; i++) G.ball(0.16, [x + r.range(-0.5, 0.5), 0.05, r.range(-0.25, 0.25)], lin(r.pick([0xf8c81a, 0x6ab82a, 0xe8501a])), [M_PLAIN, 0.6, 0, 0]); continue; }
    person(G, [x, -0.3, 0], Math.PI / 2, lin(r.pick([0xf4f0e0, 0xe8481a, 0x1a8ad8, 0xffc81a])), lin(0x3a2a20), lin(0xe8c878), true);
  }
  return G;
}
function paddle() {
  const G = new Geo();
  G.rod([0, 0.7, 0], [0, -0.55, 0], 0.025, 0.025, 6, lin(0x9a6a34), [M_WOOD, 0.6, 0, 0]);
  G.bbox([0.04, 0.55, 0.19], [0, -0.78, 0], lin(0xb07a3a), [M_WOOD, 0.6, 0, 0], [0, 0, 0], 0.015);
  return G;
}

// ── combine harvester (no badges, no lettering) ──
function wheel(G, pos, R, w) {
  const S = new Geo();
  const tyre = lin(0x1a1816);
  S.cyl(R, R, w, 28, [0, 0, 0], tyre, [M_PLAIN, 0.9, 0, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * TAU;
    S.box([R * 0.1, R * 0.13, w * 0.96], [Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02, 0], tyre, [M_PLAIN, 0.9, 0, 0], [0, 0, a]);
  }
  for (const s of [-1, 1]) {
    S.cyl(R * 0.55, R * 0.55, 0.06, 20, [0, 0, s * (w / 2 + 0.02)], lin(0xf8c81a), [M_METAL, 0.35, 0.3, 0], [Math.PI / 2, 0, 0]);
    S.cyl(R * 0.18, R * 0.18, 0.18, 10, [0, 0, s * (w / 2 + 0.06)], lin(0x3a3a3a), [M_METAL, 0.4, 0, 0], [Math.PI / 2, 0, 0]);
  }
  G.merge(S, mat4(pos));
}
function combineBody() {
  const G = new Geo();
  const paint = lin(0xd81c10), dark = lin(0x2a2a2c), metal = lin(0xb8b8b4);
  const D = [M_METAL, 0.3, 0.5, 0];
  G.bbox([5.4, 2.1, 2.7], [-0.6, 2.5, 0], paint, D, [0, 0, 0], 0.4);
  G.bbox([3.0, 0.9, 2.9], [-1.4, 3.95, 0], paint, D, [0, 0, 0], 0.3);
  G.bbox([2.6, 0.2, 2.5], [-1.4, 4.46, 0], lin(0xe8b02a), [M_STRAW, 0.8, 0, 0], [0, 0, 0], 0.08);
  G.bbox([1.9, 1.9, 2.2], [2.35, 3.7, 0], lin(0x8ac8e8), [M_GLASSDARK, 0.04, 0, 0], [0, 0, 0], 0.35);
  G.bbox([2.15, 0.28, 2.45], [2.3, 4.76, 0], lin(0xf4f0e8), D, [0, 0, 0], 0.12);
  for (const sx of [1.45, 3.25]) for (const sz of [-1.1, 1.1]) G.box([0.09, 1.9, 0.09], [sx, 3.7, sz], dark, D);
  person(G, [2.2, 2.85, 0], Math.PI / 2, lin(0x2a7ad8), lin(0x3a2a20), lin(0xe8c878), true);
  G.bbox([1.9, 0.7, 2.4], [2.0, 2.2, 0], paint, D, [0, 0, 0], 0.2);
  G.bbox([2.3, 0.65, 1.7], [3.9, 1.3, 0], dark, D, [0, 0, -0.25], 0.1);
  wheel(G, [1.7, 1.25, 1.75], 1.25, 0.75); wheel(G, [1.7, 1.25, -1.75], 1.25, 0.75);
  wheel(G, [-2.6, 0.72, 1.45], 0.72, 0.5); wheel(G, [-2.6, 0.72, -1.45], 0.72, 0.5);
  G.rod([-0.6, 4.35, 1.4], [-4.2, 4.7, 3.0], 0.24, 0.22, 10, metal, D);
  G.rod([-2.9, 3.6, -1.0], [-2.9, 5.1, -1.0], 0.12, 0.12, 8, dark, D);
  G.bbox([1.1, 1.6, 2.2], [-3.6, 2.1, 0], paint, D, [0, 0, 0.25], 0.3);
  for (let i = 0; i < 6; i++) G.box([0.07, 0.05, 0.6], [0.9 - i * 0.02, 1.0 + i * 0.3, 1.75], metal, D);
  for (const sz of [-0.8, 0.8]) { G.ball(0.14, [3.35, 4.85, sz], lin(0xfff4d0), [M_EMIT, 0.5, 3, 0]); G.rod([3.2, 3.6, sz * 1.4], [3.55, 3.7, sz * 2.0], 0.03, 0.03, 4, dark, D); G.box([0.08, 0.45, 0.25], [3.55, 3.7, sz * 2.0], dark, D); }
  // header: trough and dividers
  const W = COMBINE.width;
  G.bbox([1.3, 0.18, W], [5.2, 0.55, 0], paint, D, [0, 0, 0.08], 0.07);
  G.bbox([0.2, 0.9, W], [4.55, 0.95, 0], paint, D, [0, 0, 0], 0.07);
  G.box([0.12, 0.06, W], [5.9, 0.48, 0], metal, D);
  for (let i = 0; i < W / 0.28; i++) G.cyl(0.005, 0.035, 0.22, 4, [6.02, 0.48, -W / 2 + i * 0.28], metal, D, [0, 0, -Math.PI / 2]);
  for (const s of [-1, 1]) { G.cyl(0.02, 0.35, 1.7, 8, [5.75, 0.85, s * (W / 2 + 0.05)], lin(0xf8c81a), D, [0, 0, -Math.PI / 2]); G.bbox([1.5, 0.75, 0.1], [5.2, 0.85, s * W / 2], paint, D); }
  return G;
}
function combineReel() {
  const G = new Geo();
  const W = COMBINE.width - 0.3, yellow = lin(0xf8c81a), metal = lin(0x8a8a88);
  G.cyl(0.09, 0.09, W, 8, [0, 0, 0], metal, [M_METAL, 0.4, 0, 0], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * TAU, x = Math.cos(a) * 0.72, y = Math.sin(a) * 0.72;
    G.box([0.07, 0.07, W], [x, y, 0], yellow, [M_METAL, 0.35, 0.3, 0]);
    for (let i = 0; i <= W / 0.35; i++) G.box([0.025, 0.22, 0.025], [x, y - 0.12, -W / 2 + i * 0.35], metal, [M_METAL, 0.4, 0, 0]);
    for (const z of [-W / 2, 0, W / 2]) G.rod([0, 0, z], [x, y, z], 0.035, 0.035, 4, yellow, [M_METAL, 0.4, 0, 0]);
  }
  return G;
}
