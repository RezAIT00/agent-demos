// ------------------------------------------------------------------ 16-24 s : the walled medieval town
const CATH = { x: -31, z: -246, ang: 0.40 };
const MARKET = { x: -1, z: -208, w: 36, d: 23, ang: 0.10 };
const WALL = { cx: -34, cz: -231, rx: 108, rz: 67 };
const BRIDGE = (() => {
  const a = bankPoint(-9.5, 1, 2.2), b = bankPoint(19, -1, 2.5);
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
  return { ax: a.x, az: a.z, bx: b.x, bz: b.z, L, ang: Math.atan2(-dz, dx), mx: (a.x + b.x) / 2, mz: (a.z + b.z) / 2, ux: dx / L, uz: dz / L };
})();
const OLD_CORE = (x, z) => Math.hypot((x - CATH.x - 4) / 52, (z - CATH.z - 14) / 44) < 1;

const ROOFS = [0x9c4326, 0xb1562d, 0x883620, 0xc0683a, 0x7a3f2b, 0xa94c27, 0x6c4a38];
const PLASTER = [0xe8d6ac, 0xdcbb7e, 0xd2a46c, 0xf0e4c6, 0xca9078, 0xbcb89c, 0xe2c79a];

function medievalHouse(x, z, ang, w, d, floors, t0, death, rng, o = {}) {
  const y = footing(x, z, w, d, ang);
  const fh = 2.7, wallH = fh * floors, rise = d * (0.55 + rng() * 0.28);
  const dur = 0.65 + rng() * 0.55;
  const stage = [t0, t0 + dur, y, y + wallH + rise + 1.2];
  const plaster = jitterC(C(rng.pick(PLASTER)), rng, 0.08);
  const roof = jitterC(C(o.slate ? 0x4a5560 : rng.pick(ROOFS)), rng, 0.12);
  S.reset().frame(x, y, z, ang);
  S.uOff = Math.floor(rng() * 40) * 1.7;
  const sd = rng();
  S.set({ mat: MAT.HALFTIMBER, color: plaster, stage, death: [death[0], death[1], death[2], sd] });
  const jetty = floors > 1 && rng() < 0.55 ? 0.35 : 0;
  if (jetty) {
    S.box(0, -0.5, 0, w, fh + 0.5, d, { top: false, vBase: y });
    S.box(0, fh, 0, w + 0.2, wallH - fh, d + jetty * 2, { top: false, vBase: y, bottom: true });
  } else S.box(0, -0.5, 0, w, wallH + 0.5, d, { top: false, vBase: y });
  S.set({ mat: MAT.TILES, color: roof });
  S.gable(0, wallH, 0, w + 0.2, d + jetty * 2, rise, { overhang: 0.45, gableMat: MAT.HALFTIMBER, gableColor: plaster, vBase: y });
  if (rng() < 0.7) {
    const cx = (rng() < 0.5 ? -1 : 1) * w * 0.28;
    S.set({ mat: MAT.BRICKPLAIN, color: C(0x8a4a34) });
    S.box(cx, wallH + rise * 0.25, -d * 0.16, 0.75, rise * 0.95, 0.75);
    if (rng() < 0.18) {
      const p = S.P([cx, wallH + rise * 1.25, -d * 0.16]);
      plume(p[0], p[1], p[2], t0 + dur, Math.min(death[0], 24.2), 3.2, { life: 2.2, wind: 5, rise: 2.4, s0: 0.5, s1: 2.8, color: [0.50, 0.46, 0.46], alpha: 0.24 });
    }
  }
  if (rng() < 0.28 && rise > 3) {
    S.set({ mat: MAT.PLASTER, color: plaster });
    const dx = (rng() - 0.5) * w * 0.4;
    S.box(dx, wallH + rise * 0.18, d * 0.30, 1.3, 1.3, 1.1, { top: false });
    S.set({ mat: MAT.TILES, color: roof });
    S.gable(dx, wallH + rise * 0.18 + 1.3, d * 0.30, 1.3, 1.1, 0.6, { overhang: 0.15, gableMat: MAT.PLASTER });
    S.set({ mat: MAT.DARK, color: [0, 0, 0] });
    S.box(dx, wallH + rise * 0.18 + 0.2, d * 0.30 + 0.56, 0.6, 0.7, 0.06);
  }
  S.set({ mat: MAT.DARK, color: [0, 0, 0] });
  S.box((rng() - 0.5) * (w - 2), 0, d / 2 + 0.03, 1.0, 1.9, 0.08);
  S.reset();
  S.uOff = 0;
  if (rng() < 0.16) scaffold(x, z, w, d, ang, y, y + wallH + 0.5, t0, t0 + dur, { thick: 0.2 });
  return { y, wallH, rise, depth: d + jetty * 2, t0: t0 + dur };
}

// the farmsteads on the near bank sit closest to the camera, so they get a lived-in yard
function dressNearHouse(h, x, z, ang, w, d, death, rng, i) {
  const { y, wallH, rise, depth } = h;
  const t0 = h.t0 - 0.25;
  const die = () => [death[0] - 0.1 + rng() * 0.25, death[1], DIE.CRUMBLE, rng()];
  const part = (mat, color, top = 3) => S.set({ mat, color, stage: [t0 + rng() * 0.2, t0 + 0.45 + rng() * 0.2, y - 0.5, y + top], death: die() });
  S.reset().frame(x, y, z, ang);
  const timber = C(0x6a4a2e), dark = C(0x3a2a1c);
  // dormers and a ridge beam break up the big roof planes
  const roofTop = wallH + rise + 1.2;
  for (const u of [-w * 0.22, w * 0.22]) {
    const yb = wallH + rise * 0.24, zf = depth / 2 * 0.76 + 0.2;
    part(MAT.PLASTER, C(0xd9c7a0), roofTop);
    S.box(u, yb, zf - 0.65, 1.35, 1.15, 1.3, { top: false, vBase: y });
    part(MAT.THATCH, C(0xa98742), roofTop);
    S.shed(u, yb + 1.15, zf - 0.55, 1.7, 1.75, 0.75);
    part(MAT.LAMP, [0.62, 0.33, 0.11], roofTop);
    S.box(u, yb + 0.22, zf + 0.01, 0.62, 0.68, 0.06);
    part(MAT.TIMBER, dark, roofTop);
    S.box(u, yb + 0.22, zf + 0.04, 0.07, 0.68, 0.06);
  }
  part(MAT.TIMBER, dark, roofTop);
  S.beam([-w / 2 - 0.5, wallH + rise + 0.05, 0], [w / 2 + 0.5, wallH + rise + 0.05, 0], 0.3);
  // shuttered windows on the stone ground floor
  const shutter = C([0x3f6b52, 0x8a3b2c, 0x3c5a78, 0x8a6a2c][i % 4]);
  for (const u of [-w * 0.3, w * 0.3]) {
    part(MAT.TIMBER, timber);
    S.box(u, 0.75, d / 2 + 0.05, 1.05, 1.15, 0.08);
    part(MAT.LAMP, [0.55, 0.28, 0.09]);
    S.box(u, 0.87, d / 2 + 0.10, 0.78, 0.9, 0.05);
    part(MAT.CLOTH, shutter);
    for (const s of [-1, 1]) S.box(u + s * 0.78, 0.75, d / 2 + 0.09, 0.42, 1.15, 0.08);
  }
  // lean-to, woodpile and barrels
  const side = i % 2 ? 1 : -1;
  part(MAT.TIMBER, timber);
  S.box(side * (w / 2 + 1.1), -0.4, -0.4, 2.2, 2.4, d * 0.7, { vBase: y });
  part(MAT.THATCH, C(0xc09a4a), 4);
  S.shed(side * (w / 2 + 1.15), 2.0, -0.4, 2.7, d * 0.82, 1.1);
  for (let row = 0; row < 3; row++) {
    part(MAT.TIMBER, jitterC(C(0x9a7042), rng, 0.2));
    S.box(side * (w / 2 + 1.1), row * 0.34, d * 0.35 + 0.2, 2.0 - row * 0.35, 0.3, 0.8);
  }
  for (let k = 0; k < 3; k++) {
    part(MAT.TIMBER, jitterC(timber, rng, 0.15));
    S.cylinder(-side * (w / 2 - 0.5 - k * 0.8), 0, d / 2 + 0.75 + (k % 2) * 0.35, 0.34, 0.34, 0.85, 8, { cap: true });
  }
  // a fenced kitchen garden beside the house
  const gx0 = -side * (w / 2 + 0.7), gx1 = -side * (w / 2 + 4.6), z0 = -d / 2 - 0.4, z1 = d / 2 + 0.8;
  const post = (a, b) => { part(MAT.TIMBER, C(0x7c5c38)); S.beam([a, 0, b], [a, 1.05, b], 0.16); };
  for (let k = 0; k <= 5; k++) { post(lerp(gx0, gx1, k / 5), z0); post(lerp(gx0, gx1, k / 5), z1); }
  for (let k = 1; k < 4; k++) post(gx1, lerp(z0, z1, k / 4));
  part(MAT.TIMBER, C(0x8a6a42));
  for (const h2 of [0.5, 0.9]) {
    S.beam([gx0, h2, z0], [gx1, h2, z0], 0.1);
    S.beam([gx0, h2, z1], [gx1, h2, z1], 0.1);
    S.beam([gx1, h2, z0], [gx1, h2, z1], 0.1);
  }
  for (let k = 0; k < 5; k++) {
    part(MAT.PLAIN, k % 2 ? C(0x4d3622) : jitterC(C(k % 4 ? 0xb08a2c : 0x55702a), rng, 0.2));
    S.box((gx0 + gx1) / 2, -0.15, lerp(z0 + 0.6, z1 - 0.6, k / 4), Math.abs(gx1 - gx0) - 0.7, 0.38 + (k % 2 ? 0 : 0.18), 0.62);
  }
  S.reset();
  const c = Math.cos(ang), s = Math.sin(ang);
  const world = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const [cx, cz] = world(w * 0.28 * side, -d * 0.16);
  plume(cx, y + wallH + rise * 1.15, cz, h.t0, death[0], 5, { life: 2.2, wind: 5, rise: 2.4, s0: 0.45, s1: 2.6, color: [0.52, 0.48, 0.47], alpha: 0.27 });
  const [tx, tz] = world(side * (w / 2 + 2.6), -d / 2 - 1.6);
  PARK_TREES.push({ x: tx, z: tz, s: rng.range(0.3, 0.42), born: t0 - 0.2, die: death[0] + 0.1, kind: i % 2 ? 1 : 2 });
}


// a rippling heraldic banner hanging from a pole
function banner(x, y, z, len, h, color, t0, death, phase) {
  S.reset();
  S.set({ mat: MAT.TIMBER, color: C(0x4a3826), stage: [t0, t0 + 0.25, y - h - 1, y + 1.2], death });
  S.beam([x, y - h - 0.6, z], [x, y + 0.9, z], 0.22);
  S.set({ mat: MAT.CLOTH, color, anim: [2, 0.22, phase, 0], death: [death[0], death[1], death[2], fxRng()] });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = i / n * len, b = (i + 1) / n * len;
    const ta = 1 - 0.55 * (a / len), tb = 1 - 0.55 * (b / len);
    S.quad([x + a, y - h * ta - h * (1 - ta) * 0.5, z], [x + b, y - h * tb - h * (1 - tb) * 0.5, z], [x + b, y - h * (1 - tb) * 0.5, z], [x + a, y - h * (1 - ta) * 0.5, z],
      [a, 0], [b, 0], [b, h], [a, h]);
  }
  S.reset();
}

function buildTownWall(rng) {
  const pts = [];
  const n = 150;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i / n * TAU; // start at the river-facing front
    let x = WALL.cx + Math.cos(a) * WALL.rx, z = WALL.cz - Math.sin(a) * WALL.rz;
    // keep clear of the water
    for (let k = 0; k < 40; k++) {
      const r = riverInfo(x, z);
      if (r.side < 0 && r.e > 8.5) break;
      x += (WALL.cx - x) * 0.03; z += (WALL.cz - z) * 0.03;
    }
    pts.push([x, z]);
  }
  pts.push(pts[0]);
  const res = polyResample(pts, 6.4);
  const total = res.length;
  let towerEvery = 5;
  const color = C(0xd3bd90);
  // exactly one gatehouse where each road meets the wall
  const gateAt = [[BRIDGE.bx, BRIDGE.bz], [-140, -226]].map(([gx, gz]) => {
    let best = 0, bd = 1e9;
    for (let i = 0; i < total - 1; i++) {
      const d = Math.hypot((res[i].x + res[i + 1].x) / 2 - gx, (res[i].z + res[i + 1].z) / 2 - gz);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  });
  for (let i = 0; i < total - 1; i++) {
    const p = res[i], q = res[i + 1];
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    const L = Math.hypot(q.x - p.x, q.z - p.z);
    const ang = Math.atan2(-(q.z - p.z), q.x - p.x);
    const k = i / total;
    const sweep = Math.min(k, 1 - k) * 2;           // from the front, both ways round
    const t0 = 15.8 + sweep * 2.0;
    const y = footing(mx, mz, L, 2.4, ang);
    const death = [23.6 + sweep * 0.9 + rng() * 0.25, 0.8, DIE.SINK, rng()];
    const isGate = gateAt.includes(i);
    const nearGate = gateAt.some((g) => Math.abs(g - i) <= 1);
    occMark(mx, mz, L + 1, 7, ang, BIT.MEDIEVAL);
    if (!isGate) {
      S.reset().frame(mx, y, mz, ang);
      S.uOff = i * 6.4;
      S.set({ mat: MAT.STONE, color: jitterC(color, rng, 0.06), stage: [t0, t0 + 1.0, y, y + 7.0], death });
      S.box(0, -0.6, 0, L + 0.25, 6.2, 2.3, { vBase: y });
      for (let u = -L / 2 + 0.6; u < L / 2; u += 1.75) {
        S.box(u, 5.6, 1.0, 0.95, 1.05, 0.45, { vBase: y });
        S.box(u, 5.6, -1.0, 0.95, 1.05, 0.45, { vBase: y });
      }
      S.reset(); S.uOff = 0;
    }
    if ((i % towerEvery === 0 && !nearGate) || isGate) {
      const tx = isGate ? mx : p.x, tz = isGate ? mz : p.z;
      const mk = (x, z, r, h) => {
        const ty = footing(x, z, r * 2, r * 2, 0);
        const sd = rng();
        const stage = [t0 + 0.3, t0 + 1.6, ty, ty + h + r * 1.9 + 2];
        const dth = [death[0] + 0.1, 0.9, DIE.SINK, sd];
        S.reset().frame(x, ty, z, 0);
        S.set({ mat: MAT.STONE, color: jitterC(color, rng, 0.07), stage, death: dth });
        S.cylinder(0, -0.6, 0, r * 1.06, r, h + 0.6, 12, { vBase: ty });
        S.cylinder(0, h, 0, r * 1.18, r * 1.18, 1.4, 12, { vBase: ty, cap: true });
        S.set({ mat: MAT.TILES, color: jitterC(C(rng() < 0.5 ? 0x93402a : 0x4d5a68), rng, 0.1) });
        S.cone(0, h + 1.4, 0, r * 1.32, r * 1.75, 12, { vBase: ty + h });
        S.set({ mat: MAT.DARK, color: [0, 0, 0] });
        S.box(0, h * 0.62, r * 1.01, 0.4, 1.3, 0.2);
        S.box(0, h * 0.34, r * 1.01, 0.4, 1.1, 0.2);
        S.reset();
        scaffold(x, z, r * 1.8, r * 1.8, 0, ty, ty + h, t0 + 0.3, t0 + 1.6, { thick: 0.24 });
        banner(x, ty + h + r * 1.9 + 2.4, z, 3.0, 1.6, C(rng.pick([0xb01d1d, 0x1d3f99, 0xc79a16, 0x6a1c6e])), t0 + 1.7, dth, rng() * 6);
      };
      if (isGate) {
        const c = Math.cos(ang), s = Math.sin(ang);
        mk(tx - c * 4.6, tz + s * 4.6, 2.9, 9.6);
        mk(tx + c * 4.6, tz - s * 4.6, 2.9, 9.6);
        S.reset().frame(tx, footing(tx, tz, 8, 3, ang), tz, ang);
        const gy = S.xf.y;
        S.set({ mat: MAT.STONE, color, stage: [t0 + 0.6, t0 + 1.6, gy, gy + 11], death });
        S.box(0, 4.6, 0, 6.4, 3.0, 2.8, { bottom: true, vBase: gy });
        S.set({ mat: MAT.TILES, color: C(0x93402a) });
        S.gable(0, 7.6, 0, 6.4, 2.8, 1.8, { overhang: 0.3, gableMat: MAT.STONE, gableColor: color });
        S.reset();
      } else mk(tx, tz, i % (towerEvery * 3) === 0 ? 3.9 : 3.1, i % (towerEvery * 3) === 0 ? 11.2 : 8.8);
    }
  }
}

function buildStoneBridge(rng) {
  const B = BRIDGE;
  const spans = 5, L = B.L, spanL = L / spans;
  const deckY = (u) => 3.3 + 2.3 * Math.sin(Math.PI * clamp(u / L));
  const W = 5.4;
  const color = C(0xbfae8d);
  const death = (k) => [32.25 + k * 0.16, 0.8, DIE.SINK, rng()];
  S.reset().frame(B.ax, 0, B.az, B.ang);
  // piers with pointed cutwaters
  for (let i = 0; i <= spans; i++) {
    const u = i * spanL;
    const t0 = 16.35 + i * 0.1;
    const top = deckY(u) - 0.2;
    S.set({ mat: MAT.STONE, color: jitterC(color, rng, 0.05), stage: [t0, t0 + 0.8, -3.5, top + 0.2], death: death(i) });
    if (i > 0 && i < spans) {
      S.box(u, -3.5, 0, 2.2, 3.5 + top - 0.9, W + 0.6, { vBase: 0 });
      for (const sz of [1, -1]) {
        const z0 = sz * (W / 2 + 0.3), z1 = sz * (W / 2 + 2.2);
        const a = [u - 1.1, -3.5, z0], b = [u, -3.5, z1], c = [u + 1.1, -3.5, z0];
        const h = 3.5 + 1.8;
        const up = (p) => [p[0], p[1] + h, p[2]];
        if (sz > 0) { S.quad(a, b, up(b), up(a)); S.quad(b, c, up(c), up(b)); S.tri(up(a), up(b), up(c)); }
        else { S.quad(b, a, up(a), up(b)); S.quad(c, b, up(b), up(c)); S.tri(up(c), up(b), up(a)); }
      }
    } else S.box(u + (i === 0 ? -0.6 : 0.6), -2.5, 0, 3.4, 2.5 + top, W + 1.4, { vBase: 0 });
  }
  // arches, spandrels, deck and parapets
  for (let i = 0; i < spans; i++) {
    const u0 = i * spanL + 1.1, u1 = (i + 1) * spanL - 1.1;
    const um = (u0 + u1) / 2, half = (u1 - u0) / 2;
    const crown = deckY(um) - 0.95;
    const spring = 0.35;
    const t0 = 17.1 + i * 0.28;
    const n = 12;
    const arch = (u) => spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - ((u - um) / half) ** 2));
    S.set({ mat: MAT.STONE, color: jitterC(color, rng, 0.05), stage: [t0, t0 + 0.75, -0.5, deckY(um) + 0.1], death: death(i) });
    const us = [i * spanL, u0];
    for (let k = 1; k < n; k++) us.push(um - half * Math.cos(k / n * Math.PI));
    us.push(u1, (i + 1) * spanL);
    for (let k = 0; k < us.length - 1; k++) {
      const a = us[k], b = us[k + 1];
      const ya = a <= u0 || a >= u1 ? spring : arch(a), yb = b <= u0 || b >= u1 ? spring : arch(b);
      const da = deckY(a), db = deckY(b);
      S.quad([a, ya, W / 2], [b, yb, W / 2], [b, db, W / 2], [a, da, W / 2], [a, ya], [b, yb], [b, db], [a, da]);
      S.quad([b, yb, -W / 2], [a, ya, -W / 2], [a, da, -W / 2], [b, db, -W / 2], [b, yb], [a, ya], [a, da], [b, db]);
      S.quad([a, ya, -W / 2], [b, yb, -W / 2], [b, yb, W / 2], [a, ya, W / 2]);
      // arch ring stones, slightly proud
      if (a >= u0 - 0.01 && b <= u1 + 0.01) {
        for (const sz of [1, -1]) S.beam([a, ya + 0.2, sz * (W / 2 + 0.06)], [b, yb + 0.2, sz * (W / 2 + 0.06)], 0.22, 0.55);
      }
    }
    S.set({ mat: MAT.STONE, color: C(0xa89878), stage: [t0 + 0.7, t0 + 1.0, 0, deckY(um) + 1.4], death: death(i) });
    for (let k = 0; k < 4; k++) {
      const a = i * spanL + k / 4 * spanL, b = i * spanL + (k + 1) / 4 * spanL;
      S.quad([a, deckY(a), W / 2], [b, deckY(b), W / 2], [b, deckY(b), -W / 2], [a, deckY(a), -W / 2]);
      for (const sz of [1, -1]) S.beam([a, deckY(a) + 0.55, sz * (W / 2 - 0.1)], [b, deckY(b) + 0.55, sz * (W / 2 - 0.1)], 0.4, 1.1);
    }
    // timber centering under the arch while it is being built
    S.set({ mat: MAT.TIMBER, color: C(0x8c6c40), stage: [t0 - 0.5, t0, -2, crown], death: [t0 + 0.8, 0.35, DIE.CRUMBLE, rng()] });
    for (let k = 0; k <= 4; k++) {
      const u = u0 + k / 4 * (u1 - u0);
      for (const sz of [-1, 1]) S.beam([u, -2, sz * W * 0.42], [u, arch(u) - 0.1, sz * W * 0.42], 0.3);
    }
  }
  // a small chapel gate on the middle pier
  S.set({ mat: MAT.PLASTER, color: C(0xe0cfa6), stage: [19.0, 19.7, -2, deckY(L * 0.6) + 6], death: death(3) });
  S.box(L * 0.6, deckY(L * 0.6), -W / 2 - 0.2, 3.0, 3.2, 2.0);
  S.set({ mat: MAT.TILES, color: C(0x93402a) });
  S.gable(L * 0.6, deckY(L * 0.6) + 3.2, -W / 2 - 0.2, 3.0, 2.0, 1.7, { overhang: 0.25, gableMat: MAT.PLASTER });
  S.reset();
  WALKERS.push({ path: [[B.ax, B.az], [B.bx, B.bz]], from: 19.2, to: 32.2, n: 22, speed: [7, 15], kind: 0, y: deckY, width: 3.2 });
}

// quay walls along a stretch of bank. kind: 'stone' | 'concrete'
function buildQuay(x0, x1, side, o) {
  const rng = makeRng(Math.round(x0 * 7 + x1 * 13 + side * 3 + (o.concrete ? 1000 : 0)) & 0xffff);
  const pts = [];
  for (let i = 0; i < RIVER.length; i += 2) {
    const p = RIVER[i];
    const off = o.concrete ? 0.45 : 0.9;
    const x = p.x - p.tz * side * (p.hw + off), z = p.z + p.tx * side * (p.hw + off);
    if (x >= x0 && x <= x1) pts.push([x, z]);
  }
  if (pts.length < 2) return;
  const res = polyResample(pts, 5.0);
  for (let i = 0; i < res.length - 1; i++) {
    const p = res[i], q = res[i + 1];
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    if (Math.hypot(mx - BOULDER_POS.x, mz - BOULDER_POS.z) < 4.6) continue;   // the boulder is built into the wall
    const L = Math.hypot(q.x - p.x, q.z - p.z);
    const ang = Math.atan2(-(q.z - p.z), q.x - p.x);
    const k = i / res.length;
    S.reset().frame(mx, 0, mz, ang);
    S.uOff = i * 5;
    const sd = rng();
    if (!o.concrete) {
      const t0 = 16.0 + k * 1.7 + (side > 0 ? 0.5 : 0);
      S.set({ mat: MAT.STONE, color: jitterC(C(0xb3a183), rng, 0.08), stage: [t0, t0 + 0.7, -2.6, 2.7], death: [34.4 + rng() * 0.3, 0.4, DIE.SINK, sd] });
      S.box(0, -2.6, 0, L + 0.2, 5.0, 1.9, { vBase: 0 });
      S.box(0, 2.4, side * 0.0, L + 0.25, 0.3, 2.15, { vBase: 0 });
      if (i % 4 === 1) { S.set({ mat: MAT.TIMBER, color: C(0x4c3823) }); S.box(0, -2, (side < 0 ? 1 : -1) * 1.2, 0.45, 4.4, 0.45); }
    } else {
      const t0 = 32.2 + k * 1.3;
      const breakT = 50.0 + rng() * 2.4;
      S.set({ mat: MAT.CONCRETE, color: jitterC(C(0xbfb8ae), rng, 0.05), stage: [t0, t0 + 0.6, -2.6, 3.4], death: [breakT, 2.4, DIE.TOPPLE, sd], pivot: [mx, 0, mz], anim: [0, Math.cos(ang), -Math.sin(ang), 0] });
      S.box(0, -2.6, 0, L + 0.15, 5.6, 2.9, { vBase: 0 });
      S.box(0, 3.0, 0, L + 0.2, 0.22, 3.2, { vBase: 0 });
      // railing and lamps
      S.set({ mat: MAT.STEEL, color: C(0x4a5058) });
      S.box(0, 4.0, 0, L, 0.14, 0.14);
      for (let u = -L / 2; u < L / 2; u += 1.7) S.box(u, 3.2, 0, 0.14, 0.85, 0.14);
      if (i % 2 === 0) {
        S.box(0, 3.2, side * 0.9, 0.2, 3.2, 0.2);
        S.set({ mat: MAT.LAMP, color: [1.0, 0.66, 0.30] });
        S.box(0, 6.4, side * 0.9, 0.55, 0.4, 0.55);
      }
    }
    S.reset(); S.uOff = 0;
  }
}

function windmill(x, z, ang, t0, rng) {
  const y = footing(x, z, 8, 8, 0);
  const death = [31.7 + rng() * 0.8, 0.7, DIE.SINK, rng()];
  const H = 17;   // tall enough that the tower, not just the sails, clears the trees in front
  const stage = [t0, t0 + 1.2, y, y + H + 8];
  S.reset().frame(x, y, z, ang);
  S.set({ mat: MAT.PLASTER, color: C(0xf1e4c2), stage, death });
  S.cylinder(0, 0, 0, 4.6, 2.7, H, 9, { flat: true });
  S.set({ mat: MAT.TIMBER, color: C(0x6a4a30) });
  S.cone(0, H, 0, 3.3, 3.6, 9, { flat: true });
  S.set({ mat: MAT.DARK, color: [0, 0, 0] });
  S.box(0, 0, 4.4, 1.2, 2.4, 0.3);
  S.box(0, H * 0.55, 3.6, 0.8, 1.2, 0.3);
  // sails turn about the horizontal axle
  const hub = S.P([0, H - 0.3, 3.4]);
  const ax = S.D([0, 0, 1]);
  S.set({ mat: MAT.TIMBER, color: C(0x6c4f30), anim: [6, ax[0], ax[2], 2.6 + rng()], pivot: hub, stage: [t0 + 1.1, t0 + 1.5, y, y + H + 14] });
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + 0.5;
    const dx = Math.cos(a), dy = Math.sin(a);
    S.beam([0, H - 0.3, 3.5], [dx * 10, H - 0.3 + dy * 10, 3.5], 0.36);
    S.set({ mat: MAT.CLOTH, color: C(0xe4d6b4) });
    const px = -dy * 1.9, py = dx * 1.9;
    S.quad([dx * 2.4, H - 0.3 + dy * 2.4, 3.55], [dx * 9.8, H - 0.3 + dy * 9.8, 3.55], [dx * 9.8 + px, H - 0.3 + dy * 9.8 + py, 3.55], [dx * 2.4 + px, H - 0.3 + dy * 2.4 + py, 3.55], [0, 0], [0.1, 0], [0.1, 1], [0, 1]);
    S.set({ mat: MAT.TIMBER, color: C(0x6c4f30) });
  }
  S.reset();
}

function buildMedieval() {
  const rng = makeRng(1600);
  const M = MARKET;
  const bridgeHead = [BRIDGE.bx, BRIDGE.bz];
  const streets = [
    { p: [bridgeHead, [13, -178], [3, -190], [M.x, M.z]], w: 6.0 },
    { p: [[M.x, M.z], [-16, -213], [-20, -226], [-26, -232]], w: 6.5 },
    { p: [[M.x - 14, M.z], [-46, -196], [-70, -203], [-96, -214], [-142, -226]], w: 5.0 },
    { p: [[M.x + 14, M.z - 2], [24, -208], [42, -226], [52, -244]], w: 4.6 },
    { p: [[-20, -226], [4, -232], [12, -252], [2, -274], [-24, -286], [-54, -284], [-76, -268], [-84, -244], [-72, -222], [-46, -196]], w: 4.4 },
    { p: [[-54, -284], [-66, -296]], w: 4 },
    { p: [[-84, -244], [-112, -254], [-128, -262]], w: 4 },
    { p: [[12, -252], [36, -262], [46, -276]], w: 4 },
    { p: [[3, -190], [-20, -182], [-48, -178], [-80, -190], [-96, -214]], w: 4.2 },
    { p: [[24, -208], [12, -232], [4, -232]], w: 3.8 },
  ];
  for (const st of streets) { maskLine(mask1, 1, st.p, st.w, 1, 0.7); occLine(st.p, st.w, BIT.MEDIEVAL); }
  maskRect(mask2, 2, M.x, M.z, M.w, M.d, M.ang, 1);
  occMark(M.x, M.z, M.w, M.d, M.ang, BIT.MEDIEVAL);
  maskEllipse(mask2, 2, CATH.x + 2, CATH.z + 8, 36, 24, 0.9, 0.15);
  maskEllipse(mask2, 1, WALL.cx, WALL.cz, WALL.rx, WALL.rz, 1, 0.05);
  occMark(CATH.x - 2, CATH.z + 1, 62, 40, CATH.ang, BIT.MEDIEVAL);
  maskLine(mask1, 1, [[bridgeHead[0], bridgeHead[1]], [BRIDGE.bx - BRIDGE.ux * 4, BRIDGE.bz - BRIDGE.uz * 4]], 5, 1);

  buildTownWall(rng);
  buildStoneBridge(rng);
  buildQuay(-190, 52, -1, {});
  buildQuay(-13, 44, 1, {});

  // the near-bank approach: road, toll house, mill
  const nearRoad = [[BRIDGE.ax, BRIDGE.az], [-6, -106], [6, -100.5], [26, -99], [48, -103], [74, -112]];
  maskLine(mask1, 1, nearRoad, 4.2, 1, 0.8);
  const core = (x, z) => OLD_CORE(x, z);
  const houseDeath = (x, z) => {
    if (core(x, z)) return rng() < 0.55 ? [39.6 + rng() * 1.3, 0.8, DIE.CRUMBLE] : [52.4 + rng() * 2.2, 1.0, DIE.DISSOLVE];
    return [23.8 + rng() * 2.6, 0.7, DIE.CRUMBLE];
  };
  [[10, -92.5, 0.1, 7, 5.5, 2], [23, -91.5, -0.12, 9, 6, 2], [40, -93, 0.2, 7.5, 6, 2], [57, -99, 0.4, 8, 6, 1]].forEach(([x, z, a, w, d, f], i) => {
    const death = [24.4 + rng(), 0.7, DIE.CRUMBLE];
    const h = medievalHouse(x, z, a, w, d, f, 16.9 + rng() * 1.2, death, rng);
    dressNearHouse(h, x, z, a, w, d, death, makeRng(5150 + i), i);
  });
  WALKERS.push({ path: nearRoad, from: 18.0, to: 31.8, n: 18, speed: [8, 16], kind: 0 });

  const mdist = (x, z) => Math.hypot(x - M.x, z - M.z);
  const when = (x, z) => 15.9 + clamp(mdist(x, z) / 125) * 2.9 + rng() * 0.8;
  const inWall = (x, z, k = 0.93) => Math.hypot((x - WALL.cx) / WALL.rx, (z - WALL.cz) / WALL.rz) < k;
  const tryHouse = (x, z, ang, w, d, floors, t0, o) => {
    if (occHit(x, z, w + 0.5, d + 0.5, ang, BIT.MEDIEVAL) || !onLand(x, z, Math.max(w, d) * 0.5 + 3.6, -1)) return false;
    occMark(x, z, w + 0.2, d + 0.2, ang, BIT.MEDIEVAL);
    const dd = houseDeath(x, z);
    medievalHouse(x, z, ang, w, d, floors, t0, dd, rng, o);
    return true;
  };
  // frontages along the streets
  let count = 0;
  for (const st of streets) {
    const L = polyLength(st.p);
    for (const side of [-1, 1]) {
      let s = 1.5;
      while (s < L - 1) {
        const w = rng.range(4.4, 7.6), d = rng.range(5.4, 8.2);
        const p = polyAt(st.p, s + w / 2);
        const nx = -p.tz * side, nz = p.tx * side;
        const x = p.x + nx * (st.w / 2 + d / 2 + 0.4), z = p.z + nz * (st.w / 2 + d / 2 + 0.4);
        const ang = Math.atan2(-p.tz, p.tx);
        const floors = rng() < 0.22 ? 3 : rng() < 0.82 ? 2 : 1;
        if (inWall(x, z) && tryHouse(x, z, ang, w, d, floors, when(x, z))) count++;
        s += w + rng.range(0.1, 0.9);
      }
    }
  }
  // back lots
  for (let i = 0; i < 9000 && count < 390; i++) {
    const x = WALL.cx + (rng() - 0.5) * 2 * WALL.rx, z = WALL.cz + (rng() - 0.5) * 2 * WALL.rz;
    if (!inWall(x, z)) continue;
    const ang = rng.pick([0.1, 0.1, -0.35, 0.4, 1.65]) + rng.range(-0.08, 0.08);
    if (tryHouse(x, z, ang, rng.range(4.2, 7), rng.range(4.6, 7), rng() < 0.6 ? 2 : 1, when(x, z), { slate: rng() < 0.08 })) count++;
  }
  // faubourgs and farmsteads outside the walls
  let out = 0;
  for (let i = 0; i < 5000 && out < 70; i++) {
    const x = -190 + rng() * 270, z = -180 - rng() * 190;
    if (inWall(x, z, 1.1)) continue;
    if (Math.hypot((x - WALL.cx) / WALL.rx, (z - WALL.cz) / WALL.rz) > 1.55) continue;
    const ang = rng.range(-0.6, 0.6), w = rng.range(5, 9), d = rng.range(4.6, 6.5);
    if (occHit(x, z, w + 2, d + 2, ang, BIT.MEDIEVAL) || !onLand(x, z, 9, -1)) continue;
    occMark(x, z, w + 1, d + 1, ang, BIT.MEDIEVAL);
    medievalHouse(x, z, ang, w, d, rng() < 0.4 ? 2 : 1, 17.2 + rng() * 2.6, [24.0 + rng() * 2.4, 0.7, DIE.CRUMBLE], rng);
    out++;
  }

  // market square: fountain and awnings that flicker through market days
  {
    const y = terrainHeight(M.x, M.z);
    S.reset();
    S.set({ mat: MAT.STONE, color: C(0xcdbf9e), stage: [17.4, 18.2, y, y + 5], death: [40.2, 0.6, DIE.SINK, 0.3] });
    S.cylinder(M.x + 2, y, M.z - 1, 2.4, 2.4, 0.9, 12, { cap: true });
    S.cylinder(M.x + 2, y, M.z - 1, 0.5, 0.3, 4.2, 8, { cap: true });
    S.reset();
    const awn = [0xc4291e, 0x1f5fa8, 0xe0a11a, 0x2f7d4a, 0x9a2f80, 0xe56a1c, 0xf0e2c0];
    const slots = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
      const lx = (i - 3.5) * 3.9 + rng.range(-0.5, 0.5), lz = (j - 1.5) * 4.8 + rng.range(-0.6, 0.6);
      const c = Math.cos(M.ang), s = Math.sin(M.ang);
      const x = M.x + lx * c + lz * s, z = M.z - lx * s + lz * c;
      if (Math.hypot(x - M.x - 2, z - M.z + 1) > 3.4) slots.push([x, z]);
    }
    for (let day = 0; day < 7; day++) {
      const t0 = 17.7 + day * 0.95;
      for (const [x, z] of slots) {
        if (rng() < 0.28) continue;
        S.reset().frame(x, y, z, M.ang + rng.range(-0.15, 0.15));
        const stage = [t0 + rng() * 0.1, t0 + rng() * 0.1 + 0.14, y, y + 3];
        const death = [t0 + 0.68 + rng() * 0.08, 0.14, DIE.CRUMBLE, rng()];
        S.set({ mat: MAT.TIMBER, color: C(0x6b4d30), stage, death });
        for (const [px, pz] of [[-1.5, -1.1], [1.5, -1.1], [1.5, 1.1], [-1.5, 1.1]]) S.beam([px, 0, pz], [px, 2.7, pz], 0.2);
        S.box(0, 0.85, 0, 2.9, 0.22, 1.9);
        S.set({ mat: MAT.CLOTH, color: C(rng.pick(awn)) });
        S.shed(0, 2.35, 0, 3.6, 2.9, 1.15, { sideMat: MAT.CLOTH });
        S.reset();
      }
    }
    // the quayside market: more awnings on the open strip below the wall, where the camera can see them
    const quaySlots = [];
    for (let x = -94; x < -17; x += 4.3) for (const off of [6.2, 11.2]) {
      if (rng() < 0.2) continue;
      const q = bankPoint(x + rng.range(-0.9, 0.9), -1, off + rng.range(-0.7, 0.7));
      quaySlots.push([q.x, q.z, Math.atan2(-q.tz, q.tx)]);
    }
    // most stalls stand for the whole age; the rest come and go with market days
    const quayStall = (x, z, ang, stage0, dieAt) => {
      const qy = terrainHeight(x, z);
      S.reset().frame(x, qy, z, ang + rng.range(-0.18, 0.18));
      const stage = [stage0, stage0 + 0.14, qy, qy + 4];
      const death = [dieAt, 0.14, DIE.CRUMBLE, rng()];
      S.set({ mat: MAT.TIMBER, color: C(0x6b4d30), stage, death });
      for (const [px, pz] of [[-1.35, -1.0], [1.35, -1.0], [1.35, 1.0], [-1.35, 1.0]]) S.beam([px, 0, pz], [px, 2.7, pz], 0.2);
      S.box(0, 0.85, 0, 2.6, 0.22, 1.7);
      S.set({ mat: MAT.CLOTH, color: C(rng.pick(awn)) });
      S.shed(0, 2.35, 0, 3.5, 2.7, 1.25, { sideMat: MAT.CLOTH });
      S.box(0, 1.95, 1.37, 3.5, 0.45, 0.08);
      if (rng() < 0.4) { S.set({ mat: MAT.TIMBER, color: C(0x9a7844) }); S.cylinder(1.9, 0, 0.5, 0.45, 0.45, 0.9, 8, { cap: true }); }
      S.reset();
    };
    for (const [x, z, ang] of quaySlots) {
      if (rng() < 0.55) quayStall(x, z, ang, 17.9 + rng() * 1.1, 23.6 + rng() * 0.7);
      else for (let day = 0; day < 7; day++) {
        if (rng() < 0.3) continue;
        const t0 = 18.1 + day * 0.85 + rng() * 0.15;
        quayStall(x, z, ang, t0, Math.min(t0 + 0.8, 24.2));
      }
    }
    const quayPath = [-94, -74, -54, -34, -16].map((x) => { const q = bankPoint(x, -1, 8.6); return [q.x, q.z]; });
    WALKERS.push({ path: quayPath, from: 18.2, to: 24.2, n: 46, speed: [5, 12], kind: 0, width: 5.5 });
    // shoppers
    for (let i = 0; i < 9; i++) {
      const a = rng.range(-14, 14), b = rng.range(-14, 14);
      WALKERS.push({ path: [[M.x + a, M.z - 9], [M.x + b, M.z + 9]], from: 17.8, to: 24.4, n: 5, speed: [5, 10], kind: 0 });
    }
  }
  for (const st of streets) WALKERS.push({ path: st.p, from: 17.6, to: 31.9, n: Math.round(polyLength(st.p) / 6), speed: [6, 14], kind: 0, width: st.w * 0.6 });

  // treadwheel cranes at work
  woodCrane(CATH.x + 22, footing(CATH.x + 22, CATH.z + 14, 4, 4, 0), CATH.z + 14, 16.2, 21.6, 2.6);
  woodCrane(CATH.x - 27, footing(CATH.x - 27, CATH.z + 14, 4, 4, 0), CATH.z + 14, 16.9, 21.2, 0.2);
  woodCrane(32, footing(32, -196, 4, 4, 0), -196, 16.4, 18.9, 1.2);
  woodCrane(-96, footing(-96, -196, 4, 4, 0), -196, 16.7, 19.4, -0.4);
  woodCrane(-62, footing(-62, -178, 4, 4, 0), -178, 16.1, 18.4, 3.6);

  // windmills on the opposite hill
  windmill(-118, -462, 0.35, 17.6, rng);
  windmill(-66, -478, 0.1, 18.3, rng);
  windmill(60, -450, -0.3, 18.8, rng);
}
