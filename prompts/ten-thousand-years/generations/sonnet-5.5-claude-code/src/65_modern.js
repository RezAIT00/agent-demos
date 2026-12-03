// ------------------------------------------------------------------ 32-40 s : glass and light
const TINT = { blue: 0x7298c0, teal: 0x66a3a0, bronze: 0xb88f5c, silver: 0xbcc4ce, gold: 0xd2a65c, green: 0x82a58c, dark: 0x4a5c76 };
const NEONS = [0xff2d8a, 0x22d8ff, 0xff7a12, 0xc13cff, 0x35ff8a, 0xff2d2d, 0xffd21a];

// Time at which a construction reveal (stepped by floor on glazed walls) has climbed `u` metres up a
// structure whose reveal height is H. Nothing bolted to a wall may appear before this.
const revealedAt = (t0, dur, u, H) => t0 + dur * Math.min(1, (Math.ceil(u / 3.6) * 3.6) / (H + 3.6)) + 0.04;

// A sign shares its building's reveal height, death time, seed and pivot, so it appears with the
// floors behind it and then sinks, crumbles or topples with them instead of hanging in the air.
function neonSign(b, wx, wy, wz, w, h, color, posts = false) {
  const top = b.y + b.h + 3;
  const ready = revealedAt(b.t0, b.dur, wy + h - b.y, b.h + 3);
  fxRng(); // keeps every later seeded draw where it was
  S.reset().frame(wx, wy, wz, b.ang);
  S.set({ mat: MAT.NEON, color: C(color), stage: [ready, ready + 0.04, b.y, top], death: b.dth, pivot: [b.x, b.y, b.z] });
  S.box(0, 0, 0, w, h, 0.22, { bottom: true });
  if (posts) {
    S.set({ mat: MAT.IRON, color: C(0x33323a) });
    for (const side of [-0.34, 0.34]) S.box(side * w, -0.9, 0, 0.18, 0.95, 0.18);
  }
  S.reset();
}

function tower(o) {
  const rng = makeRng(Math.round(o.x * 31 + o.z * 17 + 5000));
  const { x, z, w, d, h, shape, tint, t0, dur } = o;
  const ang = o.ang ?? 0.1;
  const y = footing(x, z, w, d, ang);
  const sd = rng();
  const death = [o.death[0], o.death[1], o.death[2], sd];
  const color = jitterC(C(TINT[tint]), rng, 0.08);
  const crown = shape === 'step' ? 4 : 6;
  const stage = [t0, t0 + dur, y, y + h + crown + 6];
  S.reset();
  S.set({ stage, death, pivot: [x, y, z] });
  // podium
  S.set({ mat: MAT.FACADE, color: C(0xcfc8bc) });
  S.loft([{ y: y - 1, pts: rectPts(x, z, w * 1.35, d * 1.35, ang, 1.5) }, { y: y + 7.5, pts: rectPts(x, z, w * 1.35, d * 1.35, ang, 1.5) }], { vBase: y, capMat: MAT.CONCRETE });
  S.set({ mat: MAT.GLASS, color });
  S.uOff = Math.floor(rng() * 30) * 2.1;
  const ring = (yy, k, rot = 0) => {
    if (shape === 'cyl') return { y: yy, pts: ngon(x, z, 22, w / 2 * k, d / 2 * k, rot) };
    if (shape === 'hex') return { y: yy, pts: ngon(x, z, 6, w * 0.56 * k, d * 0.56 * k, rot + ang) };
    return { y: yy, pts: rectPts(x, z, w * k, d * k, ang + rot, Math.min(w, d) * k * (shape === 'blade' ? 0.04 : 0.14)) };
  };
  const y0 = y + 7.5, top = y + h;
  let topW = 1, topRot = 0;
  if (shape === 'step') {
    const levels = [[y0, y + h * 0.52, 1.0], [y + h * 0.52, y + h * 0.8, 0.76], [y + h * 0.8, top, 0.52]];
    for (const [a, b, k] of levels) {
      S.loft([ring(a, k), ring(b, k)], { vBase: y, capMat: MAT.CONCRETE });
      S.set({ mat: MAT.STEEL, color: C(0xd8d2c4) });
      S.loft([ring(b - 0.5, k * 1.04), ring(b + 0.35, k * 1.04)], { vBase: y });
      S.set({ mat: MAT.GLASS, color });
    }
    topW = 0.52;
  } else if (shape === 'taper') {
    const rings = [];
    for (let i = 0; i <= 8; i++) { const k = i / 8; rings.push(ring(lerp(y0, top, k), 1 - 0.46 * k * k)); }
    S.loft(rings, { vBase: y, capMat: MAT.CONCRETE });
    topW = 0.54;
  } else if (shape === 'twist') {
    const rings = [];
    for (let i = 0; i <= 22; i++) { const k = i / 22; rings.push(ring(lerp(y0, top, k), 1 - 0.18 * k, k * 1.35)); }
    S.loft(rings, { vBase: y, smooth: false, capMat: MAT.CONCRETE });
    topW = 0.82; topRot = 1.35;
  } else if (shape === 'cyl') {
    const rings = [];
    for (let i = 0; i <= 6; i++) { const k = i / 6; rings.push(ring(lerp(y0, top, k), 1 + 0.08 * Math.sin(Math.PI * k) - 0.12 * k * k * k)); }
    S.loft(rings, { vBase: y, smooth: true, capMat: MAT.CONCRETE });
    topW = 0.88;
  } else {
    S.loft([ring(y0, 1), ring(top, 1)], { vBase: y, capMat: MAT.CONCRETE });
  }
  S.uOff = 0;
  // fins, crown and mast
  S.set({ mat: MAT.STEEL, color: C(0xded6c8), stage });
  if (shape === 'blade') {
    const r = ring(top, 1).pts;
    S.set({ mat: MAT.GLASS, color });
    S.quad([r[0][0], top, r[0][1]], [r[1][0], top, r[1][1]], [r[1][0], top + 11, r[1][1]], [r[0][0], top + 2, r[0][1]], [0, h], [w, h], [w, h + 11], [0, h + 2]);
    S.set({ mat: MAT.STEEL, color: C(0xded6c8) });
    S.beam([r[1][0], top, r[1][1]], [r[1][0], top + 13, r[1][1]], 0.6);
  } else if (shape === 'box' || shape === 'hex') {
    S.loft([ring(top, 0.9, topRot), ring(top + 2.4, 0.9, topRot)], { vBase: y, cap: false });
    S.set({ mat: MAT.CONCRETE, color: C(0x8c8880) });
    S.box(x - w * 0.15, top, z, w * 0.3, 2.8, d * 0.3);
    S.set({ mat: MAT.STEEL, color: C(0x9a9aa2) });
    S.beam([x, top + 2, z], [x, top + 10, z], 0.42);
  } else {
    S.loft([ring(top, topW * 0.98, topRot), ring(top + 1.4, topW * 0.98, topRot)], { vBase: y, capMat: MAT.STEEL });
    S.cylinder(x, top + 1.4, z, w * topW * 0.16, 0.18, crown, 8);
  }
  S.set({ mat: MAT.LAMP, color: [1.0, 0.1, 0.06] });
  const hTop = shape === 'blade' ? top + 13 : shape === 'box' || shape === 'hex' ? top + 10 : top + 1.4 + crown;
  S.box(x, hTop - 0.2, z, 0.55, 0.55, 0.55);
  // bright lobby
  S.set({ mat: MAT.LAMP, color: [1.0, 0.72, 0.36] });
  const c = Math.cos(ang), s = Math.sin(ang);
  S.reset().frame(x + s * d * 0.68, y, z + c * d * 0.68, ang);
  // street neon: revealed with the floors behind it, and it falls with the tower (same pivot and seed)
  const full = y + h + crown + 6;
  const sign = (color, u) => { rng(); const at = revealedAt(t0, dur, u, h + crown + 6); S.set({ mat: MAT.NEON, color, stage: [at, at + 0.04, y, full], death, pivot: [x, y, z] }); };
  sign(C(rng.pick(NEONS)), 4.75);
  S.box(0, 4.2, 0, w * 0.75, 0.55, 0.15);
  if (rng() < 0.65) {
    sign(C(rng.pick(NEONS)), 19.5);
    S.box(w * rng.range(-0.34, 0.34), 7.5, 0.1, 0.8, rng.range(6, 12), 0.16);
  }
  S.reset();
  // crane riding the top while the floors race upward
  towerCrane(x + c * w * 0.18, y + 6, z - s * w * 0.18, 8, w * 0.8 + 4, t0 + 0.05, t0 + dur + 0.55, { ride: h - 6, rideStart: t0, rideEnd: t0 + dur });
  occMark(x, z, w * 1.5, d * 1.5, ang, BIT.MODERN);
}

function lowrise(x, z, ang, w, d, h, t0, death, rng) {
  const y = footing(x, z, w, d, ang);
  const dur = 0.7 + rng() * 0.9;
  const sd = rng();
  const dth = [death[0], death[1], death[2], sd];
  const glassy = rng() < 0.22;
  const stage = [t0, t0 + dur, y, y + h + 3];
  S.reset().frame(x, y, z, ang);
  S.uOff = Math.floor(rng() * 20) * 2.4;
  const base = glassy ? C(TINT[rng.pick(['blue', 'teal', 'silver', 'bronze', 'dark'])]) : jitterC(C(rng.pick([0xd9d2c4, 0xc7b49a, 0xe6e1d8, 0xa89a8a, 0xb0745a, 0x8e939b, 0xd8c39c])), rng, 0.08);
  S.set({ mat: glassy ? MAT.GLASS : MAT.FACADE, color: base, stage, death: dth, pivot: [x, y, z] });
  S.box(0, -0.8, 0, w, h + 0.8, d, { topMat: MAT.CONCRETE, vBase: y });
  S.uOff = 0;
  S.set({ mat: MAT.CONCRETE, color: C(0xb5ada0) });
  S.box(0, h, d / 2 - 0.15, w, 0.7, 0.3, { vBase: y });
  S.box(0, h, -d / 2 + 0.15, w, 0.7, 0.3, { vBase: y });
  S.box(w / 2 - 0.15, h, 0, 0.3, 0.7, d, { vBase: y });
  S.box(-w / 2 + 0.15, h, 0, 0.3, 0.7, d, { vBase: y });
  for (let i = 0; i < 3; i++) {
    if (rng() < 0.45) continue;
    S.set({ mat: MAT.CONCRETE, color: C(0x8d8a86) });
    S.box((rng() - 0.5) * (w - 3), h, (rng() - 0.5) * (d - 3), 1 + rng() * 2.4, 0.8 + rng() * 1.4, 1 + rng() * 2);
  }
  if (rng() < 0.16) {
    S.set({ mat: MAT.TIMBER, color: C(0x8a5a38) });
    S.cylinder(w * 0.22, h + 1.2, -d * 0.18, 1.2, 1.2, 2.2, 9);
    S.cone(w * 0.22, h + 3.4, -d * 0.18, 1.35, 0.9, 9);
  }
  S.reset();
  if (rng() < 0.12) towerCrane(x, y + h - 1, z, 7, 9, t0 - 0.2, t0 + dur + 0.2, {});
  return { x, y, z, ang, w, d, h, dth, t0, dur };
}

function buildSuspensionBridge() {
  const rng = makeRng(3300);
  const B = BRIDGE;
  const L = B.L + 6, W = 6.6, deck = 6.2, th = 18.5;
  const u0 = -3, tA = L * 0.22 - 3, tB = L * 0.80 - 3;
  S.reset().frame(B.ax, 0, B.az, B.ang);
  const red = C(0x8e3b2c), wire = C(0x2e2c30);
  const fall = (k) => [52.9 + k, 1.6, DIE.SINK, rng()];
  // towers
  for (const [u, k] of [[tA, 0], [tB, 1]]) {
    const st = [32.7 + k * 0.3, 34.0 + k * 0.3, -3.5, th + 1];
    S.set({ mat: MAT.CONCRETE, color: C(0xb9b1a4), stage: st, death: fall(k * 0.2) });
    S.box(u, -3.5, 0, 3.4, 5.6, W + 2.8, { vBase: 0 });
    S.set({ mat: MAT.PLAIN, color: red });
    for (const z of [W / 2 + 0.7, -W / 2 - 0.7]) S.beam([u, 2, z * 1.1], [u, th, z * 0.94], 0.8, 0.95);
    for (const h of [deck - 1.2, deck + 6.6, th - 1.0]) S.beam([u, h, W / 2 + 0.7], [u, h, -W / 2 - 0.7], 0.55, 0.7);
    S.beam([u, deck + 6.9, W / 2 + 0.6], [u, th - 1.2, -W / 2 - 0.6], 0.22);
    S.beam([u, deck + 6.9, -W / 2 - 0.6], [u, th - 1.2, W / 2 + 0.6], 0.22);
    S.set({ mat: MAT.LAMP, color: [1.0, 0.1, 0.05] });
    for (const z of [W / 2 + 0.5, -W / 2 - 0.5]) S.box(u, th, z, 0.4, 0.4, 0.4);
  }
  // deck, in segments that hinge down when the span breaks
  const seg = 3.4;
  const mid = (tA + tB) / 2;
  const axis = [B.uz, -B.ux];
  const P = (u, y, z) => S.P([u, y, z]);
  for (let u = u0; u < u0 + L - 0.1; u += seg) {
    const um = u + seg / 2;
    const t0 = 33.7 + Math.min(Math.abs(um - tA), Math.abs(um - tB)) * 0.045;
    const broken = um > tA && um < tB;
    const left = um < mid;
    const death = broken ? [BEATS.bridgeBreak + Math.abs(um - mid) * 0.004, 2.8, DIE.HINGE, 0.5] : fall(0.4 + rng() * 0.3);
    S.set({ mat: MAT.ROAD, color: C(0x35343a), stage: [t0, t0 + 0.25, broken ? deck - 2 : -3.5, deck + 1], death, pivot: P(left ? tA : tB, deck - 0.4, 0), anim: broken ? [0, axis[0], axis[1], left ? 0.62 : -0.62] : [0, 0, 0, 0] });
    S.box(um, deck - 0.45, 0, seg + 0.03, 0.45, W, { bottom: true });
    S.set({ mat: MAT.PLAIN, color: red });
    for (const z of [W / 2, -W / 2]) {
      S.beam([u, deck - 1.5, z], [u + seg, deck - 1.5, z], 0.28);
      S.beam([u, deck - 1.5, z], [u + seg, deck - 0.35, z], 0.18);
      S.box(um, deck - 0.55, z, seg + 0.03, 0.6, 0.28);
      S.box(um, deck + 0.75, z, seg + 0.03, 0.14, 0.14);
      S.box(u + 0.1, deck, z, 0.14, 0.8, 0.14);
    }
    if (Math.round((u - u0) / seg) % 3 === 0) {
      S.set({ mat: MAT.LAMP, color: [1.0, 0.7, 0.32] });
      S.box(um, deck + 0.9, W / 2, 0.35, 0.35, 0.35);
      S.box(um, deck + 0.9, -W / 2, 0.35, 0.35, 0.35);
    }
  }
  // approach piers
  for (const u of [u0 + 4, u0 + L - 4, (tA + u0) / 2 + 1]) {
    S.set({ mat: MAT.CONCRETE, color: C(0xb9b1a4), stage: [32.9, 33.9, -3.5, deck], death: fall(0.5) });
    S.box(u, -3.5, 0, 1.8, deck + 3, W * 0.7, { vBase: 0 });
  }
  // cables
  for (const z of [W / 2 + 0.66, -W / 2 - 0.66]) {
    const curve = (u) => {
      if (u < tA) { const k = (u - u0) / (tA - u0); return lerp(deck - 0.5, th, k) - 1.8 * Math.sin(Math.PI * k); }
      if (u > tB) { const k = (u0 + L - u) / (u0 + L - tB); return lerp(deck - 0.5, th, k) - 1.8 * Math.sin(Math.PI * k); }
      const k = (u - mid) / ((tB - tA) / 2);
      return deck + 1.2 + (th - deck - 1.2) * k * k;
    };
    const runs = [[u0, tA], [tA, mid], [mid, tB], [tB, u0 + L]];
    runs.forEach(([a, b], ri) => {
      const pts = [];
      for (let i = 0; i <= 18; i++) { const u = lerp(a, b, i / 18); pts.push(P(u, curve(u), z)); }
      const snap = ri === 1 || ri === 2;
      cable(pts, 0.22, wire, [34.0, 34.8], snap ? [BEATS.bridgeBreak, 0.9] : [52.6, 1.0]);
    });
    for (let u = u0 + 2; u < u0 + L - 1; u += 2.9) {
      if (Math.abs(u - tA) < 1.5 || Math.abs(u - tB) < 1.5) continue;
      cable([P(u, curve(u), z), P(u, deck, z)], 0.07, wire, [34.6 + Math.abs(u - mid) * 0.012, 35.1 + Math.abs(u - mid) * 0.012], u > tA && u < tB ? [BEATS.bridgeBreak, 0.35] : [52.4, 0.8]);
    }
  }
  S.reset();
  const yDeck = () => deck;
  LANES.push({ pts: [[B.ax - B.ux * 2, deck + 0.7, B.az - B.uz * 2], [B.bx + B.ux * 2, deck + 0.7, B.bz + B.uz * 2]], offset: 1.7, from: 34.9, to: 48.3, color: [3.2, 2.9, 2.2], speed: 34, spacing: 13, width: 0.55, dir: 1 });
  LANES.push({ pts: [[B.ax - B.ux * 2, deck + 0.7, B.az - B.uz * 2], [B.bx + B.ux * 2, deck + 0.7, B.bz + B.uz * 2]], offset: -1.7, from: 34.9, to: 48.3, color: [3.4, 0.22, 0.10], speed: 29, spacing: 11, width: 0.55, dir: -1 });
}

// tower sites (shared with the future layout so replacements line up)
const TOWERS = [
  { id: 'A', x: -76, z: -266, w: 15, d: 15, h: 58, shape: 'box', tint: 'blue', fate: 'collapse0' },
  { id: 'B', x: -101, z: -233, w: 14, d: 14, h: 44, shape: 'cyl', tint: 'teal', fate: 'ruin' },
  { id: 'C', x: -62, z: -312, w: 18, d: 18, h: 68, shape: 'step', tint: 'bronze', fate: 'future' },
  { id: 'D', x: -24, z: -302, w: 17, d: 15, h: 74, shape: 'taper', tint: 'silver', fate: 'collapse2' },
  { id: 'E', x: 18, z: -284, w: 14, d: 14, h: 64, shape: 'twist', tint: 'blue', fate: 'future' },
  { id: 'F', x: 22, z: -240, w: 13, d: 12, h: 46, shape: 'box', tint: 'gold', fate: 'ruin' },
  { id: 'G', x: 47, z: -266, w: 15, d: 17, h: 60, shape: 'hex', tint: 'green', fate: 'collapse1' },
  { id: 'H', x: -121, z: -276, w: 16, d: 16, h: 52, shape: 'step', tint: 'silver', fate: 'future' },
  { id: 'I', x: -146, z: -236, w: 13, d: 13, h: 38, shape: 'blade', tint: 'blue', fate: 'ruin' },
  { id: 'J', x: 8, z: -334, w: 17, d: 17, h: 64, shape: 'cyl', tint: 'gold', fate: 'ruin' },
  { id: 'K', x: -94, z: -334, w: 15, d: 15, h: 66, shape: 'blade', tint: 'dark', fate: 'future' },
  { id: 'L', x: 55, z: -310, w: 13, d: 14, h: 50, shape: 'box', tint: 'teal', fate: 'ruin' },
  { id: 'M', x: -160, z: -302, w: 16, d: 14, h: 46, shape: 'taper', tint: 'blue', fate: 'ruin' },
  { id: 'N', x: 36, z: -213, w: 11, d: 11, h: 32, shape: 'twist', tint: 'silver', fate: 'ruin' },
  { id: 'O', x: -104, z: -197, w: 13, d: 11, h: 26, shape: 'box', tint: 'dark', fate: 'ruin' },
  { id: 'P', x: -48, z: -356, w: 16, d: 16, h: 70, shape: 'taper', tint: 'blue', fate: 'ruin' },
  { id: 'Q', x: 112, z: -140, w: 14, d: 14, h: 32, shape: 'hex', tint: 'blue', fate: 'ruin' },
  { id: 'R', x: 152, z: -174, w: 14, d: 14, h: 46, shape: 'step', tint: 'silver', fate: 'ruin' },
  { id: 'T', x: -188, z: -258, w: 14, d: 14, h: 40, shape: 'box', tint: 'bronze', fate: 'ruin' },
  { id: 'U', x: 76, z: -352, w: 14, d: 14, h: 48, shape: 'cyl', tint: 'blue', fate: 'ruin' },
];
const ELEV = { x: 4, z: -258 };

// small gabled townhouse for the near bank, where the camera can see every window
function townhouse(x, z, ang, ww, dd, h, t0, dth, rng) {
  const y = footing(x, z, ww, dd, ang);
  const stage = [t0, t0 + 0.8, y, y + h + 4];
  const wall = jitterC(C(rng.pick([0xcdbfa6, 0xb99a74, 0x9d5f48, 0x8d7a68, 0xc9b48a])), rng, 0.06);
  S.reset().frame(x, y, z, ang);
  S.set({ mat: rng() < 0.4 ? MAT.BRICKPLAIN : MAT.PLASTER, color: wall, stage, death: dth, pivot: [x, y, z] });
  S.box(0, -0.8, 0, ww, h + 0.8, dd, { vBase: y });
  const trim = C(0x4a3626);
  const floors = Math.max(1, Math.floor(h / 1.9));
  const nx = Math.max(2, Math.floor(ww / 1.35));
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < nx; i++) {
      const u = -ww / 2 + (i + 0.5) * ww / nx;
      if (f === 0 && i === Math.floor(nx / 2)) {
        S.set({ mat: MAT.TIMBER, color: trim });
        S.box(u, 0, dd / 2 + 0.02, 0.62, 1.25, 0.08);
        continue;
      }
      S.set({ mat: MAT.TIMBER, color: trim });
      S.box(u, 0.55 + f * 1.9, dd / 2 + 0.01, 0.66, 0.9, 0.06);
      S.set(rng() < 0.38 ? { mat: MAT.LAMP, color: [0.55, 0.30, 0.11] } : { mat: MAT.DARK, color: C(0x1c222b) });
      S.box(u, 0.62 + f * 1.9, dd / 2 + 0.05, 0.50, 0.76, 0.06);
    }
    for (const side of [-1, 1]) {
      S.set({ mat: MAT.DARK, color: C(0x1c222b) });
      S.box(side * (ww / 2 + 0.02), 0.65 + f * 1.9, 0, 0.06, 0.76, 0.56);
    }
  }
  S.set({ mat: rng() < 0.65 ? MAT.TILES : MAT.SLATE, color: C(rng.pick([0x8a4232, 0x6d3426, 0x424b56, 0x92503a])) });
  S.gable(0, h, 0, ww, dd, 2.1, { overhang: 0.38, gableMat: MAT.PLASTER, gableColor: wall, vBase: y });
  S.set({ mat: MAT.BRICKPLAIN, color: C(0x7a3f30) });
  S.box(ww * 0.28, h + 0.6, -dd * 0.12, 0.55, 2.1, 0.55);
  S.reset();
  return { x, y, z, ang, w: ww, d: dd, h, dth };
}

function buildModern() {
  const rng = makeRng(3232);
  buildSuspensionBridge();
  buildQuay(-205, 60, -1, { concrete: true });
  buildQuay(-13, 66, 1, { concrete: true });

  const avenues = [
    [[-196, -194], [-120, -178], [-60, -171], [-12, -174], [14, -180], [30, -192]],
    [[-190, -219], [-130, -222], [-72, -216], [-4, -215], [34, -212], [60, -216]],
    [[-190, -278], [-130, -279], [-72, -279], [2, -275], [44, -276], [78, -272]],
    [[-176, -320], [-120, -318], [-62, -331], [2, -322], [40, -324], [82, -332]],
    [[-72, -172], [-72, -216], [-72, -279], [-76, -326], [-80, -374]],
    [[1, -178], [-3, -215], [2, -275], [2, -322], [0, -380]],
    [[-128, -180], [-130, -222], [-130, -279], [-122, -318], [-126, -360]],
    [[36, -196], [34, -212], [44, -276], [40, -324]],
    [[BRIDGE.bx, BRIDGE.bz], [14, -180], [2, -196], [-3, -215]],
  ];
  const nearRoad = [[BRIDGE.ax, BRIDGE.az], [-5, -105], [10, -100], [40, -99], [70, -108], [112, -123], [172, -131], [240, -126]];
  for (const p of avenues) { maskLine(mask1, 2, p, 5.4, 1, 0.6); occLine(p, 6.4, BIT.MODERN | BIT.FUTURE); }
  maskLine(mask1, 2, nearRoad, 5.4, 1, 0.6);

  // long exposure traffic
  const lane = (p, off, color, speed, spacing, dir, from = 32.9) => {
    const pts = polyResample(p, 6).map((q) => [q.x, terrainHeight(q.x, q.z) + 0.85, q.z]);
    LANES.push({ pts, offset: off, from, to: 48.1 + rng() * 1.6, color, speed, spacing, width: 0.6, dir });
  };
  avenues.forEach((p, i) => {
    lane(p, 1.35, [3.3, 3.0, 2.3], 38 + i * 2, 17, 1, 32.9 + i * 0.15);
    lane(p, -1.35, [3.6, 0.20, 0.08], 31 + i * 2, 14, -1, 33.0 + i * 0.15);
  });
  lane(nearRoad, 1.35, [3.3, 3.0, 2.3], 44, 19, 1, 34.0);
  lane(nearRoad, -1.35, [3.6, 0.20, 0.08], 36, 15, -1, 34.0);

  occMark(CATH.x, CATH.z, 66, 44, CATH.ang, BIT.MODERN | BIT.FUTURE);

  // towers
  TOWERS.forEach((T, i) => {
    const order = [2, 5, 1, 0, 3, 7, 4, 6, 9, 10, 8, 11, 13, 12, 15, 14, 16, 17, 18, 19].indexOf(i);
    const t0 = 32.25 + order * 0.19 + rng() * 0.15;
    const dur = 1.5 + T.h / 60;
    let death;
    if (T.fate === 'future') death = [39.8 + rng() * 0.9, 1.1, DIE.CRUMBLE];
    else if (T.fate.startsWith('collapse')) death = [BEATS.collapses[+T.fate.slice(-1)], 1.9, DIE.TOPPLE];
    else death = [52.6 + rng() * 1.6, 1.5, DIE.DISSOLVE];
    tower({ ...T, t0, dur, death, ang: 0.1 + (rng() - 0.5) * 0.3 });
  });
  occMark(ELEV.x, ELEV.z, 34, 34, 0, BIT.FUTURE);

  // mid-rise blocks and a few pocket parks
  const near = (x, z) => Math.hypot((x + 40) / 150, (z + 264) / 100) < 1;
  let placed = 0, parks = 0;
  const blocks = [];
  for (let gz = -176; gz > -372; gz -= 14.5) {
    for (let gx = -196; gx < 90; gx += 14.5) {
      const x = gx + rng.range(-2, 2), z = gz + rng.range(-2, 2) + (gx + 40) * -0.02;
      if (!near(x, z) || !onLand(x, z, 11, -1)) continue;
      const w = rng.range(8.5, 12.5), d = rng.range(8, 11.5), ang = 0.08 + rng.range(-0.06, 0.06);
      if (occHit(x, z, w, d, ang, BIT.MODERN)) continue;
      if ((parks < 26 && rng() < 0.11) || (Math.hypot(x - CATH.x, z - CATH.z) < 44 && rng() < 0.6)) {
        parks++;
        occMark(x, z, w, d, ang, BIT.MODERN);
        maskRect(mask3, 2, x, z, w + 2, d + 2, ang, 1);
        for (let k = 0; k < 6; k++) PARK_TREES.push({ x: x + rng.range(-w / 2, w / 2), z: z + rng.range(-d / 2, d / 2), s: rng.range(0.3, 0.52), born: 33.2 + rng() * 2.4, die: 52.6 + rng(), kind: rng() < 0.7 ? 1 : 2 });
        continue;
      }
      occMark(x, z, w + 1.4, d + 1.4, ang, BIT.MODERN);
      const closeCath = Math.hypot(x - CATH.x, z - CATH.z) < 58;
      const front = clamp((-z - 172) / 130);
      let h = rng.range(7, 12) + rng() * rng() * 20 * front;
      if (closeCath) h = rng.range(6.5, 10);
      if (z < -296) h += rng.range(2, 10);
      let death;
      if (Math.hypot(x - ELEV.x, z - ELEV.z) < 36) death = [39.7 + rng() * 0.8, 0.9, DIE.CRUMBLE];
      else if (rng() < 0.3) death = [39.9 + rng() * 1.8, 0.9, DIE.CRUMBLE];
      else death = [52.2 + rng() * 2.3, 1.2, rng() < 0.5 ? DIE.DISSOLVE : DIE.SINK];
      const t0 = 32.15 + clamp((-z - 172) / 190) * 1.6 + rng() * 1.2;
      blocks.push(lowrise(x, z, ang, w, d, h, t0, death, rng));
      placed++;
    }
  }
  // right bank
  for (let i = 0; i < 400; i++) {
    const x = 40 + rng() * 200, z = -96 - rng() * 120;
    const w = rng.range(8, 13), d = rng.range(7, 10), ang = rng.range(-0.3, 0.6);
    if (!onLand(x, z, 10, 1) || occHit(x, z, w + 1, d + 1, ang, BIT.MODERN)) continue;
    if (segDist(x, z, 40, -99, 70, -108) < 8 || segDist(x, z, 70, -108, 172, -131) < 8) continue;
    occMark(x, z, w + 2, d + 2, ang, BIT.MODERN);
    const death = [51.8 + rng() * 2.4, 1.2, DIE.DISSOLVE];
    if (z > -150) {
      const ww = w * 0.58, dd = d * 0.62, h = rng.range(2.4, 4.4);
      townhouse(x, z, ang, ww, dd, h, 32.6 + rng() * 2, [death[0], death[1], death[2], rng()], rng);
      for (let k = 0; k < 4; k++) PARK_TREES.push({ x: x + rng.range(-9, 9), z: z + rng.range(-8, 8), s: rng.range(0.28, 0.46), born: 33.4 + rng() * 2, die: 52.4 + rng(), kind: rng() < 0.7 ? 1 : 2 });
    } else blocks.push(lowrise(x, z, ang, w, d, rng.range(5, 12) + (x > 90 ? rng() * 11 : 0), 32.6 + rng() * 2, death, rng));
  }
  // a terrace of riverside townhouses on the near bank
  for (const [x, z, ang, ww, dd, h] of [[33, -112, 0.18, 4.8, 4.0, 3.2], [43, -116.5, 0.24, 4.0, 3.8, 4.2], [55, -119, 0.3, 5.2, 4.2, 3.0], [66, -122, 0.34, 4.2, 4.0, 3.8]]) {
    if (!onLand(x, z, ww, 1)) continue;
    townhouse(x, z, ang, ww, dd, h, 32.8 + rng() * 1.6, [52.0 + rng() * 2.2, 1.2, DIE.DISSOLVE, rng()], rng);
    for (let k = 0; k < 4; k++) PARK_TREES.push({ x: x + rng.range(3.5, 6.5) * (rng() < 0.5 ? -1 : 1), z: z + rng.range(-4, 4), s: rng.range(0.28, 0.46), born: 33.4 + rng() * 2, die: 52.4 + rng(), kind: rng() < 0.7 ? 1 : 2 });
  }

  // neon along the street fronts that face the camera
  let signs = 0;
  for (const b of blocks) {
    if (signs > 230) break;
    const c = Math.cos(b.ang), s = Math.sin(b.ang);
    const frontRow = b.z > -238;
    for (let pass = 0; pass < (frontRow ? 2 : 1); pass++) {
      if (!frontRow && rng() > 0.6) continue;
      const u = rng.range(-b.w * 0.4, b.w * 0.4), off = b.d / 2 + 0.2;
      const vert = pass === 1 || rng() < 0.4;
      const h = vert ? Math.min(b.h - 3, rng.range(3.5, 7.5)) : 1.1;
      if (h < 1) continue;
      const wy = b.y + (vert ? rng.range(2, Math.max(2.2, b.h - h - 1)) : rng.range(2.6, 4));
      const sw = vert ? 1.15 : Math.min(rng.range(3, 7), b.w * 0.92);
      const color = rng.pick(NEONS);
      const uu = clamp(u, -(b.w - sw) / 2, (b.w - sw) / 2); // never overhang the end of the wall
      neonSign(b, b.x + uu * c + off * s, wy, b.z - uu * s + off * c, sw, h, color);
      signs++;
    }
    if (rng() < 0.08) {
      neonSign(b, b.x + b.d * 0.3 * s, b.y + b.h + 0.8, b.z + b.d * 0.3 * c, b.w * 0.72, 2.2, rng.pick(NEONS), true);
      signs++;
    }
  }
  // radio mast on the hill
  {
    const x = -150, z = -420, y = terrainHeight(x, z);
    const death = [50.9, 1.8, DIE.TOPPLE, 0.63];
    S.reset();
    S.set({ mat: MAT.PLAIN, color: C(0xc8402a), stage: [33.5, 35.5, y, y + 40], death, pivot: [x, y, z] });
    for (const [sx, sz] of [[-2.2, 1.3], [2.2, 1.3], [0, -2.4]]) S.beam([x + sx, y, z + sz], [x, y + 36, z], 0.55);
    for (let h = 4; h < 34; h += 4.5) {
      const k = 1 - h / 36;
      S.beam([x - 2.2 * k, y + h, z + 1.3 * k], [x + 2.2 * k, y + h, z + 1.3 * k], 0.3);
      S.beam([x + 2.2 * k, y + h, z + 1.3 * k], [x, y + h, z - 2.4 * k], 0.3);
    }
    S.set({ mat: MAT.LAMP, color: [1.0, 0.1, 0.05] });
    S.box(x, y + 36, z, 0.9, 0.9, 0.9);
    S.reset();
  }
  for (let i = 0; i < 6; i++) {
    BOATS.push({ type: 'launch', from: 32.6 + i * 0.3, to: 47.5 + (i % 3) * 0.4, x0: -200 + i * 66 + rng() * 20, speed: (i % 2 ? 1 : -1) * rng.range(22, 36), lane: (i % 2 ? -0.4 : 0.4) });
  }
  for (const p of [avenues[0], avenues[1], avenues[5]]) WALKERS.push({ path: p, from: 33.0, to: 48.0, n: Math.round(polyLength(p) / 6), speed: [7, 13], kind: 0, width: 7 });
}
