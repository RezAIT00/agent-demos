/* =====================================================================
   World 3 — the industrial age, about 1890, a soot-hazed afternoon.
   ===================================================================== */
const IND = { hall: { x: 6, z0: -19, z1: -63, hw: 15 }, clock: [-15, -9], wheel: [-37, -44], carousel: [27, -27] };
const BRICKS = [0x8c3f2c, 0x9a4a30, 0x7a3a2a, 0xa65a38, 0x6e3c30, 0x95603e, 0x855044];

/* ---------- terraced houses ---------- */
function terraceGeo(v) {
  const b = new MB(); const rng = new RNG(300 + v);
  const brick = [0x8c3f2c, 0x9c5434, 0x6f3a2e, 0x8a5a40, 0xa8886a][v]; const slate = [0x32343c, 0x3c3a40, 0x2c3038, 0x6a342a, 0x3a3e3e][v];
  const W = 1.72, D = 2.0, H = v % 2 ? 2.05 : 1.62;
  const sash = (x, y, z, ww, wh, face, lit) => { /* framed sash window with stone lintel and sill */
    b.set(0xe8dfca, M.PLAIN); b.box(ww + 0.07, wh + 0.07, 0.035, x, y, z + face * 0.012);
    b.set(0xffbf6a, M.WINDOW, lit); b.box(ww, wh, 0.03, x, y, z + face * 0.03);
    b.set(0xe8dfca, M.PLAIN); b.box(ww, 0.026, 0.02, x, y, z + face * 0.052); b.box(0.022, wh, 0.02, x, y, z + face * 0.052);
    b.set(0xc9b998, M.STONE); b.box(ww + 0.16, 0.075, 0.1, x, y + wh / 2 + 0.07, z + face * 0.03); b.box(ww + 0.14, 0.055, 0.13, x, y - wh / 2 - 0.055, z + face * 0.05);
  };
  b.set(brick, M.BRICK); b.boxB(W, H, D);
  b.set(slate, M.TILES); b.push(); b.ry(Math.PI / 2); b.gable(D, 0.7, W, 0, H, 0, 0.06, brick, M.BRICK); b.pop();
  b.set(0xc9bda4, M.STONE); b.boxB(W + 0.04, 0.07, D + 0.07, 0, H - 0.05, 0); b.boxB(W + 0.02, 0.11, D + 0.05, 0, 0, 0);
  for (const x of [-W * 0.42, W * 0.4]) { b.set(brick, M.BRICK); b.boxB(0.24, 0.76, 0.3, x, H + 0.34, -0.1); b.set(0xc2b49a, M.STONE); b.boxB(0.28, 0.05, 0.34, x, H + 1.1, -0.1); b.set(0xb0603c, M.PLAIN); for (let k = -1; k <= 1; k += 2) b.cyl(0.05, 0.04, 0.2, 6, x, H + 1.15, -0.1 + k * 0.07); }
  for (const face of [1, -1]) {
    const z = face * D / 2;
    const lit = () => (rng.chance(0.38) ? rng.range(0.5, 1.0) : 0.04);
    sash(-0.44, H - 0.42, z, 0.27, 0.42, face, lit()); sash(0.1, H - 0.42, z, 0.27, 0.42, face, lit()); sash(0.6, H - 0.42, z, 0.22, 0.42, face, lit());
    if (H > 1.8) { sash(-0.44, H - 1.06, z, 0.27, 0.4, face, lit()); sash(0.1, H - 1.06, z, 0.27, 0.4, face, lit()); }
    sash(0.38, 0.48, z, 0.46, 0.44, face, v % 3 === 0 ? 0.85 : lit());
    b.set(0xe0d4ba, M.STONE); b.box(0.42, 0.78, 0.04, -0.44, 0.42, z + face * 0.005);
    b.set(rng.pick([0x2a3a2a, 0x5a1c18, 0x1c2438, 0x3a2a1a]), M.WOOD); b.boxB(0.3, 0.66, 0.05, -0.44, 0.06, z + face * 0.02);
    b.set(0xd8cdb6, M.STONE); b.boxB(0.46, 0.07, 0.22, -0.44, 0.0, z + face * 0.11);
  }
  return b.geo();
}

/* ---------- factory sheds with north-light roofs ---------- */
function factory(b, rng, wd, dp, h) {
  const brick = rng.pick(BRICKS);
  b.set(brick, M.BRICKWIN); b.boxB(wd, h, dp);
  b.set(0xbfae90, M.STONE); b.boxB(wd + 0.14, 0.14, dp + 0.14, 0, h - 0.1, 0); b.boxB(wd + 0.1, 0.18, dp + 0.1);
  const bays = Math.max(2, Math.round(wd / 2.1)); const bw = wd / bays;
  for (let k = 0; k < bays; k++) {
    const x0 = -wd / 2 + k * bw, x1 = x0 + bw, rh = 0.95;
    b.set(0x3a3c42, M.TILES); b.quad([x0, h, dp / 2], [x1, h + rh, dp / 2], [x1, h + rh, -dp / 2], [x0, h, -dp / 2]);
    b.set(0xffd890, M.WINDOW, 0.38); b.quad([x1, h, dp / 2], [x1, h, -dp / 2], [x1, h + rh, -dp / 2], [x1, h + rh, dp / 2]);
    b.set(brick, M.BRICK); b.tri([x0, h, dp / 2 - 0.001], [x1, h, dp / 2 - 0.001], [x1, h + rh, dp / 2 - 0.001]); b.tri([x1, h, -dp / 2 + 0.001], [x0, h, -dp / 2 + 0.001], [x1, h + rh, -dp / 2 + 0.001]);
  }
  b.set(brick, M.BRICK); for (let x = -wd / 2; x <= wd / 2 + 0.01; x += wd / Math.max(3, Math.round(wd / 1.5))) { b.boxB(0.2, h, 0.12, x, 0, dp / 2 + 0.03); b.boxB(0.2, h, 0.12, x, 0, -dp / 2 - 0.03); }
}
function chimney(b, x, y, z, H, r, col) {
  b.set(col, M.BRICK); b.boxB(r * 3.1, 1.5, r * 3.1, x, y, z);
  b.set(0xbfae90, M.STONE); b.boxB(r * 3.4, 0.16, r * 3.4, x, y + 1.5, z);
  b.set(col, M.BRICK); b.cyl(r * 1.25, r * 0.82, H - 1.5, 14, x, y + 1.6, z, false);
  b.set(0xc4b494, M.STONE); b.torus(r * 0.97, 0.08, 18, 5, x, y + H * 0.88, z); b.cyl(r * 0.86, r * 1.06, 0.4, 14, x, y + H - 0.05, z, false); b.torus(r * 1.07, 0.09, 18, 5, x, y + H + 0.35, z);
  b.set(0x161210, M.PLAIN); b.disc(r * 0.9, 14, x, y + H + 0.18, z, 1);
  return y + H + 0.4;
}

/* ---------- spoked wheel (axis along X) ---------- */
function spokedWheel(b, x, y, z, R, rim, spoke, n = 10) {
  b.push(); b.at(x, y, z); b.rz(Math.PI / 2);
  b.set(rim, M.METAL); b.torus(R, Math.max(R * 0.09, 0.018), 20, 5);
  b.set(spoke, M.WOOD); for (let k = 0; k < n / 2; k++) { const a = (k / n) * TAU; b.beam([Math.sin(a) * R, 0, Math.cos(a) * R], [-Math.sin(a) * R, 0, -Math.cos(a) * R], R * 0.08, R * 0.07); }
  b.set(rim, M.METAL); b.cyl(R * 0.16, R * 0.16, 0.09, 8, 0, -0.045, 0);
  b.pop();
}
function carriageGeo(kind) {
  const b = new MB(true);
  const wheel = (x, y, z, R, sp = 0x9a2a1c) => { b.part(9, x, y, z); b.slot(0); spokedWheel(b, x, y, z, R, 0x14120f, sp, 12); b.part(0); };
  const paint = () => b.slot(1).set(WHITE, M.GLOSS);
  const fix = (c, m = M.PLAIN, e = 0) => b.slot(0).set(c, m, e);
  if (kind === 'cab') {
    wheel(0.36, 0.4, -0.1, 0.4); wheel(-0.36, 0.4, -0.1, 0.4);
    paint(); b.push(); b.ry(-Math.PI / 2); b.extrude([[-0.46, 0.34], [0.2, 0.34], [0.38, 0.6], [0.3, 1.18], [-0.46, 1.18]], 0.58); b.pop();
    fix(0x0e1318, M.DARKGLASS); b.box(0.6, 0.3, 0.3, 0, 0.92, -0.2); fix(0x161412); b.box(0.64, 0.07, 0.82, 0, 1.21, -0.08);
    fix(0x1a1612); b.box(0.34, 0.1, 0.2, 0, 1.33, -0.52);
    fix(0x3a2a1a, M.WOOD); b.rod([0.22, 0.42, 0.2], [0.24, 0.52, 1.35], 0.022, 0.02, 4); b.rod([-0.22, 0.42, 0.2], [-0.24, 0.52, 1.35], 0.022, 0.02, 4);
    fix(0x20222c, M.CLOTH); b.rod([0, 1.36, -0.5], [0, 1.72, -0.46], 0.12, 0.08, 7); fix(0xd8a07c); b.sphere(0.075, 7, 6, 0, 1.82, -0.45); fix(0x0c0b0d); b.cyl(0.09, 0.09, 0.012, 9, 0, 1.87, -0.45); b.cyl(0.055, 0.06, 0.12, 9, 0, 1.87, -0.45);
    fix(0xffce80, M.GLOW, 2.6); b.sphere(0.05, 6, 4, 0.34, 0.98, 0.18); b.sphere(0.05, 6, 4, -0.34, 0.98, 0.18);
  } else if (kind === 'omnibus') {
    wheel(0.44, 0.34, 0.68, 0.34, 0xe8b020); wheel(-0.44, 0.34, 0.68, 0.34, 0xe8b020); wheel(0.44, 0.44, -0.66, 0.44, 0xe8b020); wheel(-0.44, 0.44, -0.66, 0.44, 0xe8b020);
    paint(); b.boxB(0.72, 0.34, 1.75, 0, 0.5, -0.02); fix(0xffcf8a, M.WINDOW, 0.45); b.boxB(0.7, 0.34, 1.68, 0, 0.84, -0.02); paint(); for (let z = -0.8; z <= 0.8; z += 0.32) b.boxB(0.725, 0.34, 0.05, 0, 0.84, z - 0.02); b.boxB(0.76, 0.12, 1.82, 0, 1.18, -0.02);
    fix(0xe8dcc0, M.PLAIN); b.box(0.766, 0.07, 1.78, 0, 1.24, -0.02); fix(0x2a241c, M.METAL); for (const s of [-1, 1]) { b.boxB(0.02, 0.2, 1.8, s * 0.37, 1.3, -0.02); }
    const cl = [0x1c1c28, 0x4a2a22, 0x2a3a4a, 0x5a5048, 0x6a1c28];
    for (let k = 0; k < 8; k++) { const x = (k % 2 ? 0.17 : -0.17), z = -0.68 + Math.floor(k / 2) * 0.4; fix(cl[k % 5], M.CLOTH); b.cyl(0.09, 0.065, 0.26, 7, x, 1.3, z); fix(0xd8a07c); b.sphere(0.06, 6, 5, x, 1.63, z); fix(0x0e0c0e); b.cyl(0.045, 0.048, 0.09, 7, x, 1.67, z); }
    fix(0x3a2a1a, M.WOOD); b.rod([0, 0.46, 0.9], [0, 0.5, 2.2], 0.025, 0.02, 4); b.box(0.5, 0.06, 0.2, 0, 1.06, 0.99);
  } else if (kind === 'motorcar') {
    wheel(0.34, 0.27, 0.42, 0.27, 0xb0a890); wheel(-0.34, 0.27, 0.42, 0.27, 0xb0a890); wheel(0.36, 0.36, -0.34, 0.36, 0xb0a890); wheel(-0.36, 0.36, -0.34, 0.36, 0xb0a890);
    paint(); b.boxB(0.58, 0.18, 1.05, 0, 0.36, 0.0); b.push(); b.at(0, 0.54, -0.36); b.rx(-0.18); b.boxB(0.58, 0.4, 0.07, 0, 0, 0); b.pop(); b.push(); b.at(0, 0.54, 0.52); b.rx(0.5); b.boxB(0.56, 0.26, 0.05, 0, 0, 0); b.pop();
    fix(0x5a2a1a, M.HIDE); b.boxB(0.52, 0.1, 0.36, 0, 0.54, -0.18);
    fix(0xc89a48, M.BRASS); b.rod([0.05, 0.54, 0.34], [0.12, 1.02, 0.12], 0.02, 0.018, 4); b.torus(0.09, 0.016, 12, 4, 0.12, 1.03, 0.12); b.sphere(0.07, 8, 6, 0.24, 0.66, 0.54); b.sphere(0.07, 8, 6, -0.24, 0.66, 0.54);
    for (const [x, col] of [[0.13, 0x2a2420], [-0.14, 0x5a2438]]) { fix(col, M.CLOTH); b.cyl(0.11, 0.075, 0.34, 8, x, 0.64, -0.18); b.rod([x, 0.7, -0.14], [x, 0.66, 0.18], 0.05, 0.04, 5); fix(0xd8a07c); b.sphere(0.075, 7, 6, x, 1.07, -0.18); fix(0x100e10); b.cyl(0.1, 0.1, 0.012, 9, x, 1.12, -0.18); b.cyl(0.058, 0.062, 0.12, 9, x, 1.12, -0.18); }
  } else { /* dray cart with barrels and sacks */
    wheel(0.42, 0.36, -0.1, 0.36, 0x7a5a38); wheel(-0.42, 0.36, -0.1, 0.36, 0x7a5a38);
    fix(0x7a5632, M.WOOD); b.boxB(0.72, 0.08, 1.4, 0, 0.42, -0.05); for (const s of [-1, 1]) b.boxB(0.05, 0.24, 1.4, s * 0.36, 0.5, -0.05); b.rod([0.24, 0.46, 0.6], [0.26, 0.55, 1.45], 0.025, 0.02, 4); b.rod([-0.24, 0.46, 0.6], [-0.26, 0.55, 1.45], 0.025, 0.02, 4);
    for (const [x, z] of [[0.16, -0.5], [-0.16, -0.46], [0.02, -0.1]]) { fix(0x8a5a30, M.WOOD); b.lathe([[0.13, 0], [0.165, 0.2], [0.13, 0.4]], 10, { x, y: 0.5, z }); b.disc(0.13, 10, x, 0.9, z); fix(0x2a2420, M.METAL); b.torus(0.155, 0.012, 12, 3, x, 0.62, z); b.torus(0.155, 0.012, 12, 3, x, 0.78, z); }
    fix(0xc2a878, M.CLOTH); b.blob(0.2, 8, 6, 0.1, 0.62, 0.34, 1.1, 0.7, 1, 0.2, 3); b.blob(0.18, 8, 6, -0.16, 0.6, 0.3, 1, 0.75, 1, 0.2, 7);
  }
  const out = b.geo(); out.userData.kind = 'vehicle'; return out;
}

/* ---------- locomotive, tender and coaches (forward = +Z) ---------- */
function locoGeo() {
  const b = new MB();
  b.set(0x161a18, M.METAL); b.boxB(1.35, 0.2, 4.2, 0, 0.5, 0);
  b.set(0x1f3a2a, M.GLOSS); b.push(); b.at(0, 1.36, 0.45); b.rx(Math.PI / 2); b.cyl(0.62, 0.62, 2.6, 22, 0, -1.3, 0); b.pop();
  b.set(0xd0a24a, M.BRASS); for (const z of [-0.6, 0.25, 1.1]) { b.push(); b.at(0, 1.36, z); b.rx(Math.PI / 2); b.torus(0.63, 0.035, 28, 4); b.pop(); }
  b.set(0x101214, M.METAL); b.push(); b.at(0, 1.36, 2.0); b.rx(Math.PI / 2); b.cyl(0.66, 0.66, 0.55, 22, 0, -0.27, 0); b.pop(); b.sphere(0.5, 14, 10, 0, 1.36, 2.28, 1, 1, 0.22);
  b.cyl(0.19, 0.17, 0.8, 12, 0, 1.9, 1.95); b.set(0x101214, M.METAL); b.cyl(0.19, 0.34, 0.34, 14, 0, 2.7, 1.95); b.set(0xd0a24a, M.BRASS); b.torus(0.34, 0.035, 18, 4, 0, 3.05, 1.95);
  b.set(0xd0a24a, M.BRASS); b.cyl(0.26, 0.24, 0.34, 14, 0, 1.9, 0.62); b.dome(0.26, 14, 8, 0, 2.24, 0.62, 1.1); b.cyl(0.12, 0.1, 0.32, 8, 0, 1.92, -0.25); b.sphere(0.12, 8, 6, 0, 2.24, -0.25);
  b.set(0x1f3a2a, M.GLOSS); b.boxB(1.4, 0.75, 1.15, 0, 0.7, -1.45); for (const s of [-1, 1]) for (const z of [-0.95, -1.95]) b.boxB(0.07, 0.85, 0.1, s * 0.66, 1.45, z);
  b.set(0x14120e, M.PLAIN); b.boxB(1.55, 0.1, 1.45, 0, 2.3, -1.48); b.set(0xff7a28, M.GLOW, 2.8); b.box(0.5, 0.4, 0.04, 0, 1.2, -2.03);
  b.set(0x9a2016, M.GLOSS); b.boxB(1.42, 0.26, 0.2, 0, 0.45, 2.2); for (let k = -4; k <= 4; k++) { b.set(0x8a1c14, M.METAL); b.beam([k * 0.1, 0.5, 2.3], [k * 0.175, 0.06, 2.85], 0.055); } b.beam([-0.75, 0.08, 2.85], [0.75, 0.08, 2.85], 0.08);
  b.set(0xd0a24a, M.BRASS); b.boxB(0.28, 0.28, 0.2, 0, 1.97, 2.22); b.set(0xfff0c0, M.GLOW, 4); b.sphere(0.1, 8, 6, 0, 2.11, 2.34);
  b.set(0xb8bcc4, M.METAL); for (const s of [-1, 1]) { b.push(); b.at(s * 0.74, 0.55, 1.75); b.rx(Math.PI / 2); b.cyl(0.19, 0.19, 0.65, 10, 0, -0.33, 0); b.pop(); b.beam([s * 0.69, 1.45, -0.8], [s * 0.69, 1.45, 2.1], 0.045); }
  return b.geo();
}
function wheelPairGeo(R, col = 0x9a2016) { const b = new MB(); for (const s of [-1, 1]) spokedWheel(b, s * 0.63, 0, 0, R, 0x15130f, col, 14); b.set(0x2a2826, M.METAL); b.push(); b.rz(Math.PI / 2); b.cyl(0.05, 0.05, 1.3, 6, 0, -0.65, 0); b.pop(); b.set(0xb8bcc4, M.METAL); for (const s of [-1, 1]) b.sphere(0.06, 6, 5, s * 0.74, R * 0.5, 0); return b.geo(); }
function coachGeo(col, kind) {
  const b = new MB();
  b.set(0x15140f, M.METAL); b.boxB(1.1, 0.16, 3.3, 0, 0.42, 0);
  for (const z of [-1.2, 1.2]) for (const s of [-1, 1]) spokedWheel(b, s * 0.6, 0.3, z, 0.3, 0x15130f, 0x2a2420, 8);
  if (kind === 'tender') { b.set(0x1f3a2a, M.GLOSS); b.boxB(1.28, 0.78, 2.5, 0, 0.58, 0.2); b.set(0x0b0b0c, M.ROCK); for (let k = 0; k < 22; k++) b.blob(0.2 + (k % 3) * 0.06, 5, 4, ((k * 7) % 10) / 10 - 0.45, 1.38 + (k % 2) * 0.08, -0.75 + (k % 7) * 0.3, 1, 0.7, 1, 0.4, k, true); b.set(0xd0a24a, M.BRASS); b.box(1.3, 0.05, 2.52, 0, 1.3, 0.2); }
  else { b.set(col, M.GLOSS); b.boxB(1.26, 0.48, 3.35, 0, 0.58, 0); b.set(0xffc978, M.WINDOW, 1.25); b.boxB(1.22, 0.5, 3.27, 0, 1.06, 0); b.set(col, M.GLOSS); for (let k = -4; k <= 4; k++) b.boxB(1.27, 0.5, 0.11, 0, 1.06, k * 0.405); b.boxB(1.28, 0.2, 3.37, 0, 1.56, 0); b.set(0xd8b058, M.BRASS); b.box(1.292, 0.04, 3.38, 0, 1.03, 0); b.box(1.292, 0.04, 3.38, 0, 1.69, 0); b.set(0x4a4640, M.PLAIN); b.push(); b.at(0, 1.74, 0); b.rx(Math.PI / 2); b.sc(1, 1, 0.3); b.cyl(0.68, 0.68, 3.45, 16, 0, -1.72, 0); b.pop(); b.set(0x5a564e, M.PLAIN); b.boxB(0.34, 0.14, 2.6, 0, 1.9, 0); }
  return b.geo();
}

function buildIndustrial(i) {
  const w = new World(i, 'industrial', 1890); const rng = w.rng;
  w.entryEl = 10 * DEG;
  w.child = { pos: V3(6, GY + 8.3, -40), r: 4.1, az: 0, el: 8, glow: [1.0, 0.76, 0.42], halo: 0.3, reflGain: 1.2 };
  w.path = [
    { t: 18.68, p: [-6.5, GY + 25.5, 69], look: [-24, GY + 7, 28], fov: 60, focus: 44, ap: 0.4 },
    { t: 20.08, p: [-19, GY + 17.5, 32], look: [-13, GY + 14, -9], fov: 57, focus: 38, ap: 0.4 },
    { t: 21.38, p: [3, GY + 19.5, 17], look: [29, GY + 8, -9], fov: 58, focus: 32, ap: 0.4 },
    { t: 22.52, p: [10.5, GY + 13.5, -4], look: [5.5, GY + 9.5, -38], fov: 56, focus: 34, ap: 0.5 },
    { t: 23.55, p: [6.8, GY + 10.8, -22.5], look: 'child', fov: 52, focus: 13.5, ap: 0.75 }
  ];
  w.pathPts = samplePath(w, i);
  const std = new MB(); const U = w.U;
  U.uWinCol.value.set(0xffa440); U.uWinCol2.value.set(0xffd08a); U.uWinLit.value = 0.13; U.uWinGain.value = 1.25; U.uAccent.value.set(0xffb050); U.uWave.value = 0.22;
  const SUN = V3(0.62, 0.52, 0.42).normalize();

  makeSky(w, /* glsl */`
    float el=d.y; float az=atan(d.x,d.z); vec2 hd=normalize(d.xz+1e-6); vec3 sd=uSun;
    float sunAmt=max(dot(d,sd),0.);
    col=mix(vec3(.60,.43,.24), vec3(.42,.37,.29), smoothstep(.0,.25,el));
    col=mix(col, vec3(.17,.20,.23), smoothstep(.2,.75,el));
    col+=vec3(.75,.50,.22)*pow(sunAmt,9.)*.55;
    col=mix(col, vec3(2.6,2.05,1.2), smoothstep(.99895,.99935,dot(d,sd))*.8);
    col+=vec3(1.1,.82,.42)*pow(sunAmt,260.)*.7;
    /* soot clouds drifting on the wind */
    vec2 cp=d.xz/(max(el,0.)+.22)*vec2(1.2,1.9)+vec2(uTime*.018,uTime*.004);
    float warp=fbm2l(cp*.8);
    float n=fbm2(cp*1.05+warp*1.8);
    float cl=smoothstep(.44,.78,n)*smoothstep(.0,.12,el);
    vec3 soot=mix(vec3(.17,.135,.11), vec3(.52,.40,.26), smoothstep(.5,.9,fbm2l(cp*2.1+warp))+pow(sunAmt,5.)*.5);
    col=mix(col, soot, cl*.85);
    col+=vec3(.9,.6,.28)*smoothstep(.44,.52,n)*(1.-smoothstep(.52,.68,n))*pow(sunAmt,3.)*.5*smoothstep(.02,.2,el);
    /* far chimneys, spires and their smoke along the horizon */
    float r1=.006+.07*fbm3(vec3(hd*4.,3.));
    col=mix(col, vec3(.33,.245,.17), (1.-smoothstep(r1-.003,r1+.003,el))*.9);
    float ax=az*95.4930; float bx=floor(ax); float fx=abs(fract(ax)-.5);
    float chim=step(.72,h11(bx*3.1))*(.025+h11(bx*7.7)*.075)*step(fx,.13);
    float bld=(.006+.022*h11(floor(az*47.7465)*1.9))*step(.35,h11(floor(az*47.7465)*5.3));
    float sk=max(chim,bld)+.004+.02*fbm3(vec3(hd*7.,8.));
    col=mix(col, vec3(.19,.135,.1), 1.-smoothstep(sk-.0018,sk+.0018,el));
    float plume=step(.72,h11(bx*3.1))*smoothstep(chim,chim+.015,el)*(1.-smoothstep(chim+.05,chim+.13,el))*smoothstep(.62,.0,abs(fract(ax-(el-chim)*14.)-.5)*1.6)*smoothstep(.35,.7,fbm2l(vec2(bx,el*55.-uTime*.5)));
    col=mix(col, vec3(.25,.19,.15), plume*.7);
    col=mix(col, vec3(.15,.11,.08), smoothstep(-.03,-.18,el));
  `, { uSun: { value: SUN } });

  /* ---------------- terrain, river and canal ---------------- */
  const riverX = (z) => 42 + 6 * Math.sin(z * 0.043 + 0.6) - Math.max(z - 30, 0) * 0.16;
  const canalPts = [[-92, -2], [-66, 4], [-48, 14], [-34, 22], [-24, 30], [-18, 44], [-17, 60], [-20, 76], [-24, 92]];
  const canal = new Lane(canalPts.map(([x, z]) => V3(x, GY - 0.72, z)));
  const hall = IND.hall;
  const inHall = (x, z, m = 0) => Math.abs(x - hall.x) < hall.hw + m && z < hall.z0 + m && z > hall.z1 - m;
  const valley = (x, z) => { const zv = 41 + (x + 20) * 0.1; return 1 - smooth(4, 10, Math.abs(z - zv)); };
  const hf = (x, z) => {
    const rr = Math.hypot(x, z);
    let y = GY + smooth(68, 90, rr) * (3 + 7 * fbm(x * 0.055, z * 0.055 + 7, 3));
    const dr = Math.abs(x - riverX(z)); y -= 2.0 * (1 - smooth(5.2, 6.6, dr));
    const dc = laneDist(canal, x, z); y -= 1.45 * (1 - smooth(1.85, 2.35, dc));
    return y;
  };
  terrain(w, hf, (x, z, y, c) => {
    const rr = Math.hypot(x, z);
    if (y < GY - 0.5) c.set(0x3a3226);
    else if (rr > 72) c.set(0x5a5a2c).lerp(COL(0x7a6a30), fbm(x * 0.09, z * 0.09, 3));
    else if (Math.hypot(x - 6, z + 6) < 17) c.set(0x948268).multiplyScalar(0.88 + 0.24 * fbm(x * 0.3, z * 0.3, 2));
    else c.set(0x5c4c3c).lerp(COL(0x756048), fbm(x * 0.12, z * 0.12 + 3, 3));
  }, { matFn: (x, z, y) => (y < GY - 0.5 ? M.DIRT : Math.hypot(x, z) > 72 ? M.GRASS : Math.hypot(x - 6, z + 6) < 17 ? M.COBBLE : M.DIRT), rings: 200, segs: 440 });
  underside(w, hf, { c1: 0x5c3e2a, c2: 0x2e2018 });
  {
    const wb = new MB(); const A = [], B = []; for (let k = 0; k <= 120; k++) { const z = -90 + k * 1.55; const x = riverX(z); const cl = (p) => { const r = Math.hypot(p[0], p[2]); if (r > 94.5) { p[0] *= 94.5 / r; p[2] *= 94.5 / r; } return p; }; A.push(cl([x - 5.9, GY - 0.85, z])); B.push(cl([x + 5.9, GY - 0.85, z])); }
    wb.set(0x2c332c, M.WATER); wb.grid([B, A], false, false);
    road(wb, canal, 4.1, { color: 0x232c22, mat: M.WATER, lines: false, centerCol: null });
    w.mesh(wb, 'double', { cast: false });
    for (const s of [-1, 1]) { for (let d = 1; d < canal.len - 1; d += 1.5) { const p = V3(), yaw = canal.frame(d, p); const x = p.x + Math.cos(yaw) * s * 2.2, z = p.z - Math.sin(yaw) * s * 2.2; if (Math.hypot(x, z) > 93) continue; std.set(rng.pick([0x9a8a70, 0x8c7c64, 0xa69678]), M.STONE); std.push(); std.at(x, GY - 0.35, z); std.ry(yaw); std.box(0.42, 0.9, 1.56); std.pop(); } }
  }

  /* ---------------- streets ---------------- */
  const streets = [];
  const st = (pts, wdt, opt = {}) => { const l = new Lane(pts.map(([x, z, h = 0]) => V3(x, GY + 0.08 + h, z)), opt.closed || false); road(std, l, wdt, { ground: hf, color: 0x6a5d4e, mat: M.COBBLE, lines: false, centerCol: null, step: 1.4 }); streets.push({ lane: l, width: wdt, ...opt }); return l; };
  st([[-74, 24], [-50, 27], [-36, 33.5], [-28, 50], [-27, 66], [-30, 80]], 3.0, { n: 8 });
  st([[-4, -16], [-5, -2], [-9, 10], [-9, 22], [-8, 33], [-7, 44], [-6, 58], [-6, 74], [-8, 86]], 3.2, { n: 12 });
  st([[-72, -22], [-52, -19], [-34, -20], [-18, -18], [-4, -16], [8, -15], [20, -16], [28, -15], [34, -12]], 3.4, { n: 14 });
  st([[-4, -16], [10, -2], [20, 8], [28, 16], [32, 28], [29, 44], [26, 60], [27, 78]], 2.8, { n: 10 });
  st([[-9, 10], [-22, 7], [-30, -4], [-28, -20], [-27, -34], [-24, -50], [-28, -66]], 2.8, { n: 9 });
  st([[-60, -2], [-45, -2], [-30, -4]], 2.4, { n: 4 });
  const quayL = st(Array.from({ length: 12 }, (_, k) => { const z = -62 + k * 10.5; return [riverX(z) - 9.0, z]; }), 2.8, { n: 12 });
  /* iron bridge across the river */
  {
    const z = 20; const x = riverX(z);
    const l = new Lane([V3(28, GY + 0.08, 16.5), V3(x - 8.5, GY + 0.35, z - 1), V3(x - 5, GY + 1.1, z), V3(x, GY + 1.55, z), V3(x + 5, GY + 1.1, z), V3(x + 9, GY + 0.25, z + 0.5), V3(x + 18, GY + 0.1, z + 3)]);
    road(std, l, 3.0, { ground: hf, color: 0x5c5044, mat: M.COBBLE, lines: false, centerCol: null, step: 0.8 }); streets.push({ lane: l, width: 3, n: 5 });
    std.set(0x2c3a34, M.METAL); for (const s of [-1, 1]) { const arch = Array.from({ length: 21 }, (_, k) => { const u = k / 20; return V3(x - 6.4 + 12.8 * u, GY - 1.2 + Math.sin(u * Math.PI) * 2.2, z + s * 1.45); }); std.tube(arch, 0.16, 6); for (let k = 2; k < 19; k += 2) std.rod([arch[k].x, arch[k].y, arch[k].z], [arch[k].x, l.at(l.len * 0.5, V3()).y - Math.pow(Math.abs(k - 10) / 10, 2) * 0.8, arch[k].z], 0.05, 0.05, 4); }
    std.set(0x8a7a62, M.STONE); for (const s of [-1, 1]) std.boxB(1.4, 2.8, 4, x + s * 6.8, GY - 2.2, z);
  }
  /* canal bridges */
  for (const d of [canal.len * 0.2, canal.len * 0.43]) { const p = V3(), yaw = canal.frame(d, p); std.push(); std.at(p.x, GY, p.z); std.ry(yaw + Math.PI / 2); std.set(0x8a4a34, M.BRICK); std.extrude([[-0.7, -0.6], [0.7, -0.6], [0.7, 0.0], [-0.7, 0]], 0.01); std.pop(); std.push(); std.at(p.x, GY, p.z); std.ry(yaw); std.set(0x2a3430, M.METAL); for (const s of [-1, 1]) { std.tube(Array.from({ length: 15 }, (_, k) => { const u = k / 14; return V3(-3.2 + 6.4 * u, 0.55 + Math.sin(u * Math.PI) * 0.75, s * 0.7); }), 0.07, 5); for (let k = 0; k <= 8; k++) { const u = k / 8; std.rod([-3.2 + 6.4 * u, Math.sin(u * Math.PI) * 0.75, s * 0.7], [-3.2 + 6.4 * u, 0.55 + Math.sin(u * Math.PI) * 0.75, s * 0.7], 0.03, 0.03, 4); } } std.set(0x6a5440, M.WOOD); for (let k = 0; k < 20; k++) { const u = (k + 0.5) / 20; std.push(); std.at(-3.2 + 6.4 * u, Math.sin(u * Math.PI) * 0.75, 0); std.rz(Math.cos(u * Math.PI) * 0.36); std.box(0.36, 0.08, 1.45); std.pop(); } std.pop(); }

  const blocks = [];
  const free = (x, z, rad) => blocks.every((q) => Math.hypot(x - q[0], z - q[1]) > q[2] + rad);
  const streetDist = (x, z) => { let m = 99; for (const s of streets) m = Math.min(m, laneDist(s.lane, x, z) - s.width / 2); return m; };
  const smoke = new Smoke(w, 3200, { lit: 0xd6b98a, shade: 0x41362c });
  const lamps = new Glows(w, 600);

  /* ---------------- the viaduct and the express ---------------- */
  const viaZ = (x) => 40.5 + (x + 20) * 0.12;
  const deckY = GY + 8.0;
  {
    const x0 = -78, x1 = 31, span = 7.0; const dir = Math.atan2(1, 0.12);
    const n = Math.floor((x1 - x0) / span);
    for (let k = 0; k <= n; k++) {
      const x = x0 + k * span, z = viaZ(x);
      std.push(); std.at(x, GY - 2.4, z); std.ry(dir - Math.PI / 2);
      std.set(0x8a4430, M.BRICK); std.boxB(1.5, deckY - GY - 0.9, 3.0);
      std.set(0xb4a284, M.STONE); std.boxB(1.9, 0.5, 3.4, 0, 2.0, 0); std.boxB(1.72, 0.22, 3.2, 0, deckY - GY - 2.6, 0);
      std.pop();
      if (k < n) {
        const mx = x + span / 2, mz = viaZ(mx); const L = Math.hypot(span, span * 0.12);
        std.push(); std.at(mx, 0, mz); std.ry(dir - Math.PI / 2);
        std.set(0x9a4c34, M.BRICK);
        const spring = deckY - 4.0, aw = L - 1.4, rise = 2.75;
        const outline = [[-L / 2, spring]]; for (let j = 0; j <= 20; j++) { const a = Math.PI - (j / 20) * Math.PI; outline.push([Math.cos(a) * aw / 2, spring + Math.sin(a) * rise]); } outline.push([L / 2, spring], [L / 2, deckY], [-L / 2, deckY]);
        std.extrude(outline, 2.9);
        std.set(0xc2b090, M.STONE); std.tube(Array.from({ length: 21 }, (_, j) => { const a = Math.PI - (j / 20) * Math.PI; return V3(Math.cos(a) * aw / 2, spring + Math.sin(a) * rise, 1.47); }), 0.1, 4); std.tube(Array.from({ length: 21 }, (_, j) => { const a = Math.PI - (j / 20) * Math.PI; return V3(Math.cos(a) * aw / 2, spring + Math.sin(a) * rise, -1.47); }), 0.1, 4);
        std.boxB(L + 0.05, 0.3, 3.2, 0, deckY, 0);
        std.set(0x8a4430, M.BRICK); for (const s of [-1, 1]) { std.boxB(L, 0.5, 0.22, 0, deckY + 0.3, s * 1.45); std.set(0xc2b090, M.STONE); std.boxB(L, 0.1, 0.3, 0, deckY + 0.8, s * 1.45); std.set(0x8a4430, M.BRICK); }
        std.pop();
      }
    }
    const rail = new Lane(Array.from({ length: 20 }, (_, k) => { const x = -90 + k * 7; return V3(x, deckY + 0.42, viaZ(x)); }));
    for (let s = 0.5; s < rail.len; s += 0.6) { const p = rail.at(s, V3()); if (p.x > x1 + 4 || p.x < -84) continue; std.set(0x3c2c20, M.WOOD); std.push(); std.at(p.x, p.y - 0.09, p.z); std.ry(dir); std.box(1.5, 0.08, 0.2); std.pop(); }
    for (const o of [-0.52, 0.52]) { std.set(0x8c8880, M.METAL); for (let s = 5; s < rail.len - 6; s += 3) { const a = rail.at(s, V3()), c = rail.at(s + 3, V3()); if (a.x > x1 + 3) continue; std.beam([a.x, a.y, a.z + o], [c.x, c.y, c.z + o], 0.07); } }
    /* tunnel mouth swallowing the line at the eastern end */
    std.push(); const tx = x1 + 3.2; std.at(tx, GY - 1.6, viaZ(tx)); std.ry(dir - Math.PI / 2);
    std.set(0x6a5a46, M.ROCK); std.blob(4.4, 16, 12, 3.8, 4.5, 0, 1.15, 1.5, 1.2, 0.22, 4, true);
    std.set(0x9c8a6c, M.STONE); std.push(); std.at(-0.9, 0, 0); std.ry(Math.PI / 2); std.extrude([[-2.5, 0], [2.5, 0], [2.5, 13.8], [-2.5, 13.8]], 0.7, 0, [archPts(2.3, 11.3 - 0, 1.2, 10, 0, 9.2).reverse()]); std.pop();
    std.set(0x050404, M.PLAIN); std.boxB(0.1, 3.4, 2.5, -0.45, 9.4, 0); std.pop();
    /* the train */
    const loco = w.mesh(locoGeo(), 'local');
    const driver = wheelPairGeo(0.52), small = wheelPairGeo(0.3, 0x2a2420);
    const wheels = []; for (const [z, R, geo] of [[-0.75, 0.52, driver], [0.38, 0.52, driver], [1.65, 0.3, small], [-1.75, 0.3, small]]) { const m = w.mesh(geo, 'local'); wheels.push([m, z, R]); }
    const rodGeo = (() => { const b = new MB(); b.set(0xc4c8d0, M.METAL); b.box(0.06, 0.09, 1.22); return b.geo(); })();
    const rods = [w.mesh(rodGeo, 'local'), w.mesh(rodGeo, 'local')];
    const cars = [[coachGeo(0, 'tender'), 3.9], [coachGeo(0x6a1c1c, 'c'), 7.7], [coachGeo(0x6a1c1c, 'c'), 11.35], [coachGeo(0x243a5a, 'c'), 15.0], [coachGeo(0x6a1c1c, 'c'), 18.65], [coachGeo(0x5a4a1c, 'c'), 22.3], [coachGeo(0x6a1c1c, 'c'), 25.95]].map(([g, o]) => [w.mesh(g, 'local'), o]);
    const speed = 7.2; const headS = (t) => 46 + (t - 18) * speed;
    const loop = rail.len + 14;
    const place = (m, s, yOff = 0) => { const u = mod(s, loop); const p = V3(); const yaw = rail.frame(u, p, 1.5); m.position.set(p.x, p.y + yOff, p.z); m.rotation.y = yaw; m.visible = u > 6 && p.x < x1 + 2.4; return m; };
    const lampId = lamps.add(0, 0, 0, 0.9, 0xffe2a8, 2.2);
    w.onUpdate((t) => {
      const h = headS(t); place(loco, h);
      for (const [m, z, R] of wheels) { place(m, h + z, R); m.rotation.order = 'YXZ'; m.rotation.x = (h / R); }
      const a = h / 0.52;
      rods.forEach((r, k) => { place(r, h - 0.18, 0.52); r.position.y += -Math.sin(a + k * 1.57) * 0.0 + Math.cos(a) * 0.26; r.position.x += Math.cos(r.rotation.y) * (k ? -0.76 : 0.76); r.position.z += -Math.sin(r.rotation.y) * (k ? -0.76 : 0.76); r.position.x += Math.sin(r.rotation.y) * Math.sin(a) * 0.26; r.position.z += Math.cos(r.rotation.y) * Math.sin(a) * 0.26; });
      for (const [m, o] of cars) place(m, h - o);
      const v = V3(0, 2.1, 2.55).applyAxisAngle(V3(0, 1, 0), loco.rotation.y).add(loco.position); lamps.pos(lampId, v.x, loco.visible ? v.y : -90, v.z); lamps.touch();
    });
    /* billowing exhaust trailing the funnel: each puff stays where it was born */
    const steam = new Smoke(w, 150, { lit: 0xf1e6d2, shade: 0x6e6258 });
    const puffs = []; for (let k = 0; k < 130; k++) { const life = 3.2; const off = k / 130; steam.puff(0, -90, 0, rng.range(-0.25, 0.25), rng.range(0.7, 1.25), rng.range(-0.25, 0.25), life, off, 0.34, rng.range(1.5, 2.5), 0xffffff, 0.62); puffs.push([life, off]); }
    const tmp = V3();
    w.onUpdate((t) => {
      puffs.forEach(([life, off], k) => { const age = fract(t / life + off) * life; const tb = t - age; const u = mod(headS(tb) + 1.95, loop); rail.at(u, tmp); const hide = u < 7 || tmp.x > x1 + 2; steam.g.attributes.iPos.setXYZ(k, tmp.x, hide ? -90 : tmp.y + 3.15, tmp.z); });
      steam.g.attributes.iPos.needsUpdate = true;
    });
  }

  /* ---------------- clock tower and town hall ---------------- */
  {
    const [cx, cz] = IND.clock; const gy = GY;
    const b = new MB();
    b.set(0xb09878, M.STONE); b.boxB(5.6, 0.7, 5.6); b.set(0x9a5438, M.BRICKWIN); b.boxB(4.4, 13.5, 4.4, 0, 0.7, 0);
    b.set(0xcdb996, M.STONE); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.boxB(0.75, 17.6, 0.75, sx * 2.2, 0.7, sz * 2.2); b.pyramid(0.85, 2.3, 0.85, sx * 2.2, 18.3, sz * 2.2); }
    for (const y of [5.2, 9.6, 14.0]) b.boxB(4.9, 0.3, 4.9, 0, y, 0);
    b.boxB(4.5, 4.1, 4.5, 0, 14.2, 0); b.boxB(5.2, 0.4, 5.2, 0, 18.2, 0);
    for (let f = 0; f < 4; f++) {
      b.push(); b.ry(f * Math.PI / 2); b.at(0, 16.25, 2.27);
      b.set(0xfff0c8, M.GLOW, 1.15); b.push(); b.rx(Math.PI / 2); b.disc(1.5, 40, 0, 0.02, 0, 1); b.set(0xd0a54c, M.BRASS); b.torus(1.55, 0.13, 44, 6, 0, 0.04, 0); b.torus(1.12, 0.035, 40, 4, 0, 0.07, 0); b.pop();
      b.set(0x1c1612, M.PLAIN); for (let h = 0; h < 12; h++) { const a = (h / 12) * TAU; b.beam([Math.sin(a) * 1.14, Math.cos(a) * 1.14, 0.07], [Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0.07], h % 3 === 0 ? 0.13 : 0.07, 0.03); }
      b.pop();
      b.push(); b.ry(f * Math.PI / 2); b.set(0x2a1c12, M.PLAIN); for (const x of [-1.05, 0, 1.05]) { b.push(); b.at(x, 18.7, 1.86); b.extrude(archPts(0.65, 1.5, 0.55, 8, 0, 0, true), 0.12); b.pop(); } b.set(0xcdb996, M.STONE); for (const x of [-1.58, -0.53, 0.53, 1.58]) b.boxB(0.24, 2.5, 0.28, x, 18.6, 1.92); b.pop();
    }
    b.set(0x8a5038, M.BRICK); b.boxB(3.5, 2.5, 3.5, 0, 18.6, 0); b.set(0xcdb996, M.STONE); b.boxB(4.6, 0.35, 4.6, 0, 21.1, 0);
    b.set(0x2e4a40, M.TILES); b.pyramid(4.2, 6.6, 4.2, 0, 21.45, 0); b.set(0xd0a54c, M.BRASS); b.cyl(0.08, 0.02, 2.2, 6, 0, 27.6, 0); b.sphere(0.26, 10, 8, 0, 28.0, 0);
    for (let f = 0; f < 4; f++) { b.push(); b.ry(f * Math.PI / 2); b.set(0x2e4a40, M.TILES); b.push(); b.at(0, 22.2, 1.75); b.gable(0.9, 0.9, 0.8, 0, 0.7, 0, 0.08, 0xcdb996, M.STONE); b.set(0xffca80, M.WINDOW, 0.8); b.box(0.7, 0.7, 0.75, 0, 0.35, 0); b.pop(); b.pop(); }
    const m = w.mesh(b, 'local'); m.position.set(cx, gy, cz);
    /* hands turn on every face */
    const hands = [];
    for (let f = 0; f < 4; f++) {
      const g = w.group(); g.position.set(cx + Math.sin(f * Math.PI / 2) * 2.39, gy + 16.25, cz + Math.cos(f * Math.PI / 2) * 2.39); g.rotation.y = f * Math.PI / 2;
      for (const [len, wd, k] of [[1.28, 0.09, 1], [0.84, 0.15, 0]]) { const hb = new MB(); hb.set(0x120d0a, M.METAL); hb.boxB(wd, len, 0.04, 0, -0.18, k * 0.05); const hm = new THREE.Mesh(hb.geo(), w.mats.local); g.add(hm); hands.push([hm, k]); }
    }
    w.onUpdate((t) => { for (const [hm, k] of hands) hm.rotation.z = k ? -(1.1 + t * 0.35) : -(2.6 + t * 0.035); });
    blocks.push([cx, cz, 4.4]);
    /* town hall wings with steep gables */
    for (const [dx, dz, wd, dp, ry] of [[-6.6, 0.4, 7.4, 4.6, 0], [0.3, -6.2, 4.6, 6.4, 0]]) {
      std.push(); std.at(cx + dx, gy, cz + dz); std.ry(ry); std.set(0x9a5a3c, M.BRICKWIN); std.boxB(wd, 5.2, dp); std.set(0xcdb996, M.STONE); std.boxB(wd + 0.2, 0.3, dp + 0.2, 0, 5.1, 0); std.set(0x2c3a40, M.TILES);
      if (wd > dp) { std.push(); std.ry(Math.PI / 2); std.gable(dp, 2.6, wd, 0, 5.4, 0, 0.14, 0x9a5a3c, M.BRICK); std.pop(); for (let x = -wd / 2 + 1.2; x < wd / 2; x += 2.2) { std.set(0xcdb996, M.STONE); std.boxB(0.9, 1.5, 0.3, x, 5.3, dp / 2 - 0.1); std.set(0x2c3a40, M.TILES); std.gable(0.95, 0.75, 1.5, x, 6.8, dp / 2 - 0.7, 0.07, 0xcdb996, M.STONE); std.set(0xffca80, M.WINDOW, 0.55); std.box(0.5, 0.8, 0.06, x, 6.1, dp / 2 + 0.07); } }
      else std.gable(wd, 2.6, dp, 0, 5.4, 0, 0.14, 0x9a5a3c, M.BRICK);
      std.pop(); blocks.push([cx + dx, cz + dz, Math.max(wd, dp) * 0.62]);
    }
  }

  /* ---------------- the exhibition hall of iron and glass ---------------- */
  const Q = w.child.pos, qr = w.child.r;
  const glassPanels = new MB();
  {
    const { x: hx, z0, z1, hw } = hall; const spring = 9.5, vaultR = hw, vH = 12.8;
    const iron = 0x2f5a54, trim = 0xd9c9a2;
    const arc = (u, z, k = 1) => { const a = Math.PI - u * Math.PI; return [hx + Math.cos(a) * vaultR * k, GY + spring + Math.sin(a) * vH * k, z]; };
    const bays = 11; const dz = (z0 - z1) / bays;
    for (let k = 0; k <= bays; k++) {
      const z = z0 - k * dz;
      std.set(iron, M.METAL); std.tube(Array.from({ length: 33 }, (_, j) => V3(...arc(j / 32, z))), k === 0 || k === bays ? 0.34 : 0.17, 6);
      std.set(trim, M.METAL); std.tube(Array.from({ length: 29 }, (_, j) => V3(...arc(j / 28, z, 0.935))), 0.065, 4);
      for (let j = 1; j < 16; j++) { std.beam(arc(j / 16, z), arc((j + 0.5) / 16, z, 0.935), 0.06); std.beam(arc((j + 0.5) / 16, z, 0.935), arc((j + 1) / 16, z), 0.06); }
      for (const s of [-1, 1]) { const x = hx + s * hw; std.set(iron, M.METAL); std.cyl(0.24, 0.2, spring, 8, x, GY, z); std.set(trim, M.BRASS); std.cyl(0.34, 0.24, 0.35, 8, x, GY + spring - 0.35, z); std.cyl(0.4, 0.3, 0.25, 8, x, GY, z); std.set(iron, M.METAL); std.cyl(0.13, 0.13, spring, 6, x - s * 3.6, GY, z); }
      if (k < bays) for (const s of [-1, 1]) {
        const x = hx + s * hw, zb = z - dz; std.set(iron, M.METAL);
        std.beam([x, GY + spring, z], [x, GY + spring, zb], 0.24); std.beam([x, GY + 4.6, z], [x, GY + 4.6, zb], 0.16);
        std.set(trim, M.METAL); std.tube(Array.from({ length: 13 }, (_, j) => V3(x - s * 0.03, GY + 6.6 + Math.sin(j / 12 * Math.PI) * 2.3, z - dz * (j / 12))), 0.07, 4);
        for (let q = 1; q < 4; q++) { std.set(trim, M.METAL); std.beam([x, GY, z - dz * q / 4], [x, GY + 6.6 + Math.sin(q / 4 * Math.PI) * 2.3, z - dz * q / 4], 0.05); }
        /* gallery balcony */
        std.set(0x7a5434, M.WOOD); std.boxB(3.7, 0.22, dz, x - s * 1.85, GY + 4.55, (z + zb) / 2);
        std.set(trim, M.BRASS); std.beam([x - s * 3.65, GY + 5.55, z], [x - s * 3.65, GY + 5.55, zb], 0.09); for (let q = 0; q < 7; q++) std.rod([x - s * 3.65, GY + 4.75, z - dz * q / 7], [x - s * 3.65, GY + 5.55, z - dz * q / 7], 0.025, 0.025, 4);
        std.set(rng.pick([0x9a2428, 0x1c3a6a, 0xb88a2a, 0x1c5a3a]), M.CLOTH); std.quad([x - s * 3.72, GY + 3.0, (z + zb) / 2 + 0.55], [x - s * 3.72, GY + 3.0, (z + zb) / 2 - 0.55], [x - s * 3.72, GY + 4.55, (z + zb) / 2 - 0.55], [x - s * 3.72, GY + 4.55, (z + zb) / 2 + 0.55]); std.quad([x - s * 3.72, GY + 3.0, (z + zb) / 2 - 0.55], [x - s * 3.72, GY + 3.0, (z + zb) / 2 + 0.55], [x - s * 3.72, GY + 4.55, (z + zb) / 2 + 0.55], [x - s * 3.72, GY + 4.55, (z + zb) / 2 - 0.55]);
        /* side glazing */
        glassPanels.quad([x, GY + 0.1, z], [x, GY + 0.1, zb], [x, GY + spring, zb], [x, GY + spring, z]);
      }
    }
    std.set(iron, M.METAL); for (let j = 0; j <= 12; j++) std.beam(arc(j / 12, z0), arc(j / 12, z1), j % 3 === 0 ? 0.15 : 0.07);
    for (let k = 0; k < bays; k++) for (let j = 0; j < 12; j++) { const za = z0 - k * dz, zb = z0 - (k + 1) * dz; glassPanels.quad(arc(j / 12, za), arc(j / 12, zb), arc((j + 1) / 12, zb), arc((j + 1) / 12, za)); }
    /* end walls: open great arch toward the visitor, glazed fan at the back */
    for (const [z, front] of [[z0, true], [z1, false]]) {
      std.set(iron, M.METAL); std.beam([hx - hw, GY + spring, z], [hx - 8.2, GY + spring, z], 0.3); std.beam([hx + 8.2, GY + spring, z], [hx + hw, GY + spring, z], 0.3);
      if (front) {
        std.tube(Array.from({ length: 33 }, (_, j) => { const a = Math.PI - (j / 32) * Math.PI; return V3(hx + Math.cos(a) * 8.2, GY + 9.2 + Math.sin(a) * 9.0, z); }), 0.3, 7);
        std.set(trim, M.BRASS); std.tube(Array.from({ length: 33 }, (_, j) => { const a = Math.PI - (j / 32) * Math.PI; return V3(hx + Math.cos(a) * 8.75, GY + 9.2 + Math.sin(a) * 9.55, z + 0.05); }), 0.1, 5);
        for (let j = 1; j < 16; j++) { const a = (j / 16) * Math.PI; const A = [hx + Math.cos(a) * 8.75, GY + 9.2 + Math.sin(a) * 9.55, z]; std.set(iron, M.METAL); std.beam(A, arc(1 - j / 16, z), 0.09); }
        for (const s of [-1, 1]) {
          std.set(0xcdb996, M.STONE); std.boxB(1.5, 9.4, 1.5, hx + s * 8.9, GY, z); std.boxB(1.9, 0.5, 1.9, hx + s * 8.9, GY + 9.2, z);
          std.set(trim, M.BRASS); std.sphere(0.5, 12, 9, hx + s * 8.9, GY + 10.2, z);
          for (const q of [10.4, 12.6]) { std.set(iron, M.METAL); std.cyl(0.14, 0.14, spring, 6, hx + s * q, GY, z); }
          glassPanels.quad([hx + s * 9.6, GY + 0.1, z], [hx + s * hw, GY + 0.1, z], [hx + s * hw, GY + spring, z], [hx + s * 9.6, GY + spring, z]);
        }
        for (let j = 0; j < 20; j++) glassPanels.quad(arc(j / 20, z), arc((j + 1) / 20, z), [hx - Math.cos(((j + 1) / 20) * Math.PI) * 8.3, GY + 9.25 + Math.sin(((j + 1) / 20) * Math.PI) * 9.1, z], [hx - Math.cos((j / 20) * Math.PI) * 8.3, GY + 9.25 + Math.sin((j / 20) * Math.PI) * 9.1, z]);
      } else {
        for (let j = 0; j <= 16; j++) { const A = arc(j / 16, z); std.set(trim, M.METAL); std.beam([hx, GY + spring, z], A, 0.09); }
        for (let q = -hw; q <= hw; q += 2.5) std.beam([hx + q, GY, z], [hx + q, GY + spring, z], 0.1);
        std.tube(Array.from({ length: 33 }, (_, j) => V3(...arc(j / 32, z, 0.55))), 0.12, 5);
        glassPanels.quad([hx - hw, GY + 0.1, z], [hx + hw, GY + 0.1, z], [hx + hw, GY + spring, z], [hx - hw, GY + spring, z]);
        for (let j = 0; j < 20; j++) glassPanels.tri([hx, GY + spring, z], arc((j + 1) / 20, z), arc(j / 20, z));
      }
    }
    /* flags along the ridge */
    const flags = new MB();
    for (let k = 0; k <= bays; k += 1) { const z = z0 - k * dz; std.set(trim, M.METAL); std.cyl(0.05, 0.03, 2.4, 5, hx, GY + spring + vH, z); flag(flags, hx, GY + spring + vH + 2.35, z, 1.5, 0.75, [0xb02a24, 0x1c3f7a, 0xd8a82a][k % 3], 0.8); }
    for (const s of [-1, 1]) { std.set(trim, M.METAL); std.cyl(0.08, 0.05, 6, 5, hx + s * 12.5, GY + spring + 2, z0 + 0.3); flag(flags, hx + s * 12.5, GY + spring + 7.9, z0 + 0.3, 2.8, 1.5, 0xb02a24, 0.2); }
    w.mesh(flags, 'cloth');
    /* floor: inlaid marble and a red carpet to the globe */
    std.set(0xc9b494, M.MARBLE); std.boxB(hw * 2 - 0.2, 0.16, z0 - z1 - 0.2, hx, GY - 0.02, (z0 + z1) / 2);
    for (let a = -hw + 1; a < hw; a += 2) for (let c = z1 + 1; c < z0; c += 2) if (((Math.round(a + c) / 2) | 0) % 2 === 0) { std.set(0x8a6a4c, M.MARBLE); std.boxB(1.0, 0.02, 1.0, hx + a, GY + 0.14, c); }
    std.set(0x8a1c22, M.CLOTH); std.boxB(3.2, 0.05, z0 - Q.z - 6, hx, GY + 0.15, (z0 + Q.z + 6) / 2);
    std.set(trim, M.BRASS); for (const s of [-1, 1]) std.boxB(0.12, 0.07, z0 - Q.z - 6, hx + s * 1.65, GY + 0.15, (z0 + Q.z + 6) / 2);
    blocks.push([hx, -28, 17], [hx, -42, 18], [hx, -56, 17]);
  }
  /* glazing is a faint reflective veil */
  {
    const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uSun: { value: SUN } },
      vertexShader: `attribute vec4 aData; varying vec2 vU; varying vec3 vN, vV; void main(){ vU=aData.xy; vec4 wp=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=cameraPosition-wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform vec3 uSun; varying vec2 vU; varying vec3 vN, vV; ${GLSL_NOISE}
        void main(){ vec3 V=normalize(vV); vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=clamp(dot(N,V),0.,1.); float F=.04+.96*pow(1.-nv,4.);
          vec2 g=vU/vec2(.62,1.25); vec2 f=abs(fract(g)-.5); float bar=max(smoothstep(.5-fwidth(g.x)*1.4,.5,f.x),smoothstep(.5-fwidth(g.y)*1.4,.5,f.y))*(1.-smoothstep(.35,.8,max(fwidth(g.x),fwidth(g.y))));
          vec3 R=reflect(-V,N); float sp=pow(max(dot(R,uSun),0.),60.);
          vec3 c=mix(vec3(.34,.40,.38), vec3(.9,.72,.45), smoothstep(-.2,.8,R.y))*(.75+.5*vn(vU*.35));
          c=mix(c, vec3(.16,.2,.18), bar*.8); c+=vec3(2.,1.5,.8)*sp;
          float a=clamp(.055+F*.42+bar*.24+sp*.35,0.,.78); gl_FragColor=vec4(c,a); }` });
    const gmesh = new THREE.Mesh(glassPanels.geo(), gm); gmesh.renderOrder = 8; w.fx.add(gmesh);
  }

  /* ---------------- the brass armillary and the globe within ---------------- */
  {
    const gy = GY + 0.14;
    std.set(0xcdb996, M.MARBLE); std.cyl(6.8, 6.8, 0.22, 48, Q.x, gy, Q.z); std.cyl(5.8, 5.8, 0.22, 48, Q.x, gy + 0.22, Q.z);
    std.set(0x4a2414, M.WOOD); std.lathe([[3.4, 0], [3.0, 0.3], [1.9, 0.6], [1.35, 1.4], [1.75, 2.1], [2.3, 2.45], [2.45, 2.62]], 8, { x: Q.x, y: gy + 0.4, z: Q.z, flat: true, shape: () => 1 });
    std.set(0xd2a54e, M.BRASS); std.torus(3.35, 0.14, 64, 7, Q.x, gy + 0.46, Q.z); std.torus(2.45, 0.13, 56, 7, Q.x, gy + 3.05, Q.z); std.torus(1.4, 0.09, 40, 6, Q.x, gy + 1.8, Q.z);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + Math.PI / 4; std.set(0xd2a54e, M.BRASS); std.tube([V3(Q.x + Math.sin(a) * 4.6, gy + 0.45, Q.z + Math.cos(a) * 4.6), V3(Q.x + Math.sin(a) * 4.9, gy + 1.8, Q.z + Math.cos(a) * 4.9), V3(Q.x + Math.sin(a) * 3.1, gy + 2.5, Q.z + Math.cos(a) * 3.1), V3(Q.x + Math.sin(a) * 2.5, gy + 3.05, Q.z + Math.cos(a) * 2.5)], (u) => 0.34 - u * 0.2, 9, true); std.sphere(0.45, 12, 9, Q.x + Math.sin(a) * 4.6, gy + 0.62, Q.z + Math.cos(a) * 4.6, 1.2, 0.65, 1.2); for (let j = -1; j <= 1; j++) std.sphere(0.16, 8, 6, Q.x + Math.sin(a + j * 0.07) * 5.1, gy + 0.5, Q.z + Math.cos(a + j * 0.07) * 5.1); }
    /* cradle cup holding the sphere */
    std.cyl(1.3, 2.4, Q.y - qr - (gy + 3.05) + 0.28, 32, Q.x, gy + 3.05, Q.z, false);
    std.set(0x6a3a1a, M.WOOD); std.disc(2.35, 40, Q.x, gy + 3.08, Q.z); std.set(0xd2a54e, M.BRASS);
    /* engraved rings: none lies in a plane containing the approach axis */
    const ringAt = (R, normal, tube, ticks) => {
      const b = new MB(); b.set(0xd2a54e, M.BRASS); b.torus(R, tube, 128, 8); b.set(0xf0d08a, M.BRASS); b.torus(R, tube * 0.35, 128, 4, 0, tube * 1.15, 0); b.torus(R, tube * 0.35, 128, 4, 0, -tube * 1.15, 0);
      if (ticks) for (let k = 0; k < ticks; k++) { const a = (k / ticks) * TAU; b.set(k % 6 === 0 ? 0x1a1208 : 0x6a4a1c, M.METAL); b.beam([Math.sin(a) * (R - tube * 1.1), 0, Math.cos(a) * (R - tube * 1.1)], [Math.sin(a) * (R + tube * 1.1), 0, Math.cos(a) * (R + tube * 1.1)], k % 6 === 0 ? 0.075 : 0.035, tube * 1.7); if (k % 6 === 0) { b.set(0xf0d08a, M.BRASS); b.sphere(tube * 0.65, 8, 6, Math.sin(a) * (R + tube * 1.5), 0, Math.cos(a) * (R + tube * 1.5)); } }
      const m = w.mesh(b, 'local'); m.position.copy(Q); m.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...normal).normalize()); return m;
    };
    ringAt(qr * 1.2, [0, Math.cos(0.43), Math.sin(0.43)], 0.15, 72);
    ringAt(qr * 1.3, [Math.cos(0.96), 0, Math.sin(0.96)], 0.13, 36);
    ringAt(qr * 1.34, [Math.cos(-0.96), 0, Math.sin(-0.96)], 0.13, 36);
    ringAt(qr * 1.44, [0, 0.14, 0.99], 0.2, 60);
    ringAt(qr * 1.25, [0.05, Math.cos(0.92), Math.sin(0.92)], 0.075, 0);
    /* geared drive turning at the foot of the stand */
    const gears = [];
    for (const [dx, dz, R, spd] of [[-3.7, 2.6, 1.05, 0.9], [-5.0, 1.5, 0.62, -1.55], [3.9, 2.4, 0.85, -1.1], [4.9, 1.1, 0.5, 1.9]]) { const b = new MB(); b.set(0xc89a46, M.BRASS); b.torus(R * 0.82, R * 0.1, 36, 6); b.cyl(R * 0.2, R * 0.2, 0.16, 12, 0, -0.08, 0); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.beam([0, 0, 0], [Math.sin(a) * R * 0.82, 0, Math.cos(a) * R * 0.82], R * 0.12, 0.09); } for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; b.push(); b.ry(a); b.box(R * 0.14, 0.12, R * 0.2, 0, 0, R * 0.97); b.pop(); } const m = w.mesh(b, 'local'); m.position.set(Q.x + dx, gy + 0.62, Q.z + dz); gears.push([m, spd]); }
    w.onUpdate((t) => { for (const [m, s] of gears) m.rotation.y = t * s; });
    /* velvet ropes around the dais */
    for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; if (Math.abs(mod(a + Math.PI, TAU) - Math.PI) < 0.22) continue; const x = Q.x + Math.sin(a) * 7.4, z = Q.z + Math.cos(a) * 7.4; std.set(0xd2a54e, M.BRASS); std.cyl(0.07, 0.05, 0.75, 8, x, gy, z); std.sphere(0.1, 8, 6, x, gy + 0.8, z); const a2 = ((k + 1) / 28) * TAU; if (Math.abs(mod(a2 + Math.PI, TAU) - Math.PI) < 0.22) continue; std.set(0x7a1420, M.CLOTH); std.tube([V3(x, gy + 0.72, z), V3(Q.x + Math.sin((a + a2) / 2) * 7.4, gy + 0.5, Q.z + Math.cos((a + a2) / 2) * 7.4), V3(Q.x + Math.sin(a2) * 7.4, gy + 0.72, Q.z + Math.cos(a2) * 7.4)], 0.05, 5); }
    lamps.add(Q.x, Q.y - qr - 0.4, Q.z, 4.5, 0xffb056, 0.45);
  }
  /* exhibits: engines with spinning flywheels, telescope, palms, lamps */
  {
    const flywheels = [];
    const engine = (x, z, ry) => {
      std.push(); std.at(x, GY + 0.14, z); std.ry(ry);
      std.set(0x3a3a38, M.STONE); std.boxB(3.6, 0.35, 1.7);
      std.set(0x1e5a48, M.GLOSS); std.push(); std.at(-0.9, 0.95, 0); std.rz(Math.PI / 2); std.cyl(0.46, 0.46, 1.5, 16, 0, -0.75, 0); std.pop();
      std.set(0xd2a54e, M.BRASS); for (const q of [-1.5, -0.9, -0.3]) { std.push(); std.at(q, 0.95, 0); std.rz(Math.PI / 2); std.torus(0.47, 0.035, 20, 4); std.pop(); }
      std.set(0x22221f, M.METAL); std.boxB(0.3, 1.5, 0.9, 1.0, 0.35, 0); std.rod([-0.15, 0.95, 0], [1.0, 1.7, 0.5], 0.06, 0.06, 6); std.cyl(0.11, 0.09, 1.6, 8, -1.2, 1.3, 0); std.set(0xd2a54e, M.BRASS); std.sphere(0.17, 10, 8, -1.2, 2.95, 0); std.sphere(0.09, 8, 6, -1.45, 2.65, 0); std.sphere(0.09, 8, 6, -0.95, 2.65, 0);
      std.pop();
      const b = new MB(); b.set(0x9a1c18, M.GLOSS); b.push(); b.rx(Math.PI / 2); b.torus(1.15, 0.13, 40, 8); b.set(0x22221f, M.METAL); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI; b.beam([Math.sin(a) * 1.1, 0, Math.cos(a) * 1.1], [-Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1], 0.1, 0.09); } b.set(0xd2a54e, M.BRASS); b.cyl(0.22, 0.22, 0.34, 12, 0, -0.17, 0); b.pop();
      const m = w.mesh(b, 'local'); const off = V3(1.0, 1.75, 0.62).applyAxisAngle(V3(0, 1, 0), ry); m.position.set(x + off.x, GY + 0.14 + off.y, z + off.z); m.rotation.y = ry; m.rotation.order = 'YXZ'; flywheels.push(m);
    };
    engine(hall.x - 7.3, -27, 0.35); engine(hall.x + 7.4, -28.5, -0.45); engine(hall.x - 7.8, -53, -0.2); engine(hall.x + 7.2, -52, 0.5);
    w.onUpdate((t) => flywheels.forEach((m, k) => { m.rotation.z = t * (2.2 + k * 0.3) * (k % 2 ? 1 : -1); }));
    /* great refractor */
    std.set(0xd2a54e, M.BRASS); std.rod([hall.x - 8.4, GY + 3.1, -40.5], [hall.x - 10.2, GY + 6.0, -37], 0.42, 0.58, 16); std.set(0x2a1c12, M.WOOD); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; std.rod([hall.x - 9.1 + Math.sin(a) * 1.5, GY + 0.1, -39 + Math.cos(a) * 1.5], [hall.x - 9.2, GY + 4.0, -39.1], 0.12, 0.09, 6); }
    /* potted palms */
    const palm = (x, z, s) => { std.set(0x7a3c22, M.PLAIN); std.cyl(0.42 * s, 0.58 * s, 0.75 * s, 12, x, GY + 0.14, z); std.set(0xd2a54e, M.BRASS); std.torus(0.58 * s, 0.05, 18, 4, x, GY + 0.14 + 0.75 * s, z); std.set(0x6a5030, M.WOOD); std.rod([x, GY + 0.8 * s, z], [x + 0.14, GY + 3.2 * s, z], 0.14 * s, 0.09 * s, 6); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + x; const mid = [x + Math.sin(a) * 1.0 * s, GY + 3.65 * s, z + Math.cos(a) * 1.0 * s], tip = [x + Math.sin(a) * 1.85 * s, GY + 2.75 * s, z + Math.cos(a) * 1.85 * s]; const top = [x + 0.14, GY + 3.2 * s, z]; const px = Math.cos(a) * 0.28 * s, pz = -Math.sin(a) * 0.28 * s; std.set(0x356a2a, M.FOLIAGE); std.tri(top, [mid[0] + px, mid[1], mid[2] + pz], [mid[0] - px, mid[1], mid[2] - pz]); std.tri(top, [mid[0] - px, mid[1], mid[2] - pz], [mid[0] + px, mid[1], mid[2] + pz]); std.tri([mid[0] + px, mid[1], mid[2] + pz], tip, [mid[0] - px, mid[1], mid[2] - pz]); std.tri([mid[0] - px, mid[1], mid[2] - pz], tip, [mid[0] + px, mid[1], mid[2] + pz]); } };
    for (const z of [-23, -33, -47, -58]) for (const s of [-1, 1]) palm(hall.x + s * 10.2, z, rng.range(0.9, 1.2));
    /* globe lamps on slender standards */
    for (const z of [-22.5, -29, -35.5, -44.5, -51, -59]) for (const s of [-1, 1]) { const x = hall.x + s * 4.9; if (Math.hypot(x - Q.x, z - Q.z) < 7.8) continue; std.set(0x2f5a54, M.METAL); std.cyl(0.09, 0.055, 2.9, 8, x, GY + 0.14, z); std.set(0xffd99a, M.GLOW, 3.2); std.sphere(0.2, 10, 8, x, GY + 3.2, z); lamps.add(x, GY + 3.2, z, 1.0, 0xffb050, 0.8); }
    /* chandeliers strung down the nave */
    for (const z of [-26, -34, -48, -57]) { std.set(0x3a3a34, M.METAL); std.rod([hall.x, GY + 22.2, z], [hall.x, GY + 16.6, z], 0.035, 0.035, 4); std.set(0xd2a54e, M.BRASS); std.torus(1.2, 0.09, 36, 5, hall.x, GY + 16.5, z); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; std.set(0xffe0a8, M.GLOW, 3); std.sphere(0.1, 7, 5, hall.x + Math.sin(a) * 1.2, GY + 16.75, z + Math.cos(a) * 1.2); } lamps.add(hall.x, GY + 16.7, z, 2.4, 0xffb858, 0.55); }
    const pools = new Glows(w, 60, { flat: true, order: 9 });
    for (const z of [-26, -34, -48, -57]) pools.add(hall.x, GY + 0.22, z, 5, 0xffa848, 0.12);
    pools.add(Q.x, GY + 0.62, Q.z, 8, 0xffa848, 0.2);
    w.point(0xffb866, 95, Q.x + 0.5, Q.y + 6.5, Q.z + 4, 24, 2); w.point(0xffa850, 55, hall.x, GY + 8, -27, 18, 2); w.point(0xffa850, 55, hall.x, GY + 8, -54, 18, 2);
  }

  /* ---------------- factories, chimneys and gasometers ---------------- */
  const stacks = [];
  {
    const zones = [[-52, -4, 0], [-62, -30, 1], [-48, -62, 0], [-30, -70, 1], [-72, 6, 0], [-46, 44, 1], [-58, 54, 0], [-40, 62, 1], [-66, -12, 0], [-16, -76, 0], [28, -64, 1], [14, -78, 0], [62, -30, 1], [66, 10, 0], [58, 36, 1], [64, -52, 0], [-34, -3, 1], [-44, -22, 0]];
    for (const [x, z, ry] of zones) {
      const wd = rng.range(7.5, 11), dp = rng.range(4.4, 6.2), h = rng.range(3.4, 5.4); const rad = Math.max(wd, dp) * 0.62;
      if (Math.abs(x - riverX(z)) < rad + 5 || laneDist(canal, x, z) < rad * 0.7 + 1.5 || Math.abs(z - viaZ(x)) < rad * 0.5 + 2 || !free(x, z, rad)) continue;
      const top = hf(x, z) + h + 1.5; if (!pathClear(w, x, z, rad, top, 2.5)) continue;
      const b = new MB(); factory(b, rng, wd, dp, h);
      std.push(); std.at(x, hf(x, z) - 0.05, z); std.ry(ry * 0.5 + rng.range(-0.2, 0.2)); appendBuilder(std, b); std.pop();
      blocks.push([x, z, rad]);
      const nch = rng.int(1, 3);
      for (let k = 0; k < nch; k++) {
        const cx = x + rng.range(-1, 1) * wd * 0.45, cz = z + (dp / 2 + 1.4) * (k % 2 ? 1 : -1);
        const H = rng.range(11, 21); const r = rng.range(0.55, 0.82);
        if (!pathClear(w, cx, cz, 1.2, GY + H + 2, 3) || Math.abs(cx - riverX(cz)) < 7 || inHall(cx, cz, 2) || Math.abs(cz - viaZ(cx)) < 3.5) continue;
        stacks.push([cx, chimney(std, cx, hf(cx, cz) - 0.1, cz, H, r, rng.pick(BRICKS)), cz, r]); blocks.push([cx, cz, 1.3]);
      }
    }
    for (const [x, z, H] of [[-24, -62, 24], [-74, -26, 20], [-58, 28, 17], [52, -66, 22], [33, 52, 15], [-12, -70, 19], [72, -8, 18]]) { if (!pathClear(w, x, z, 1.4, GY + H + 2, 3) || !free(x, z, 1.4)) continue; stacks.push([x, chimney(std, x, hf(x, z) - 0.1, z, H, 0.82, rng.pick(BRICKS)), z, 0.82]); blocks.push([x, z, 1.5]); }
    for (const [x, y, z, r] of stacks) smoke.plume(rng, x, y, z, { count: 26, vel: [0.75, 1.55, 0.2], life: 9.5, s0: r * 0.75, s1: r * 4.6, color: rng.pick([0xffffff, 0xcfc4b4, 0xa89c8c]), alpha: 0.55 });
    for (const [x, z, R, H] of [[-62, -48, 5.2, 7.5], [-76, -2, 4.0, 6.0], [24, -74, 4.4, 6.4]]) {
      if (!pathClear(w, x, z, R, GY + H + 3, 2)) continue;
      const gy = hf(x, z); std.set(0x4a4a44, M.METAL); std.cyl(R * 0.9, R * 0.9, H * 0.62, 32, x, gy, z, false); std.set(0x5c584e, M.METAL); std.dome(R * 0.9, 32, 6, x, gy + H * 0.62, z, 0.22);
      std.set(0x2c2c28, M.METAL); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, a2 = ((k + 1) / 12) * TAU; const A = [x + Math.sin(a) * R, gy, z + Math.cos(a) * R]; std.rod(A, [A[0], gy + H, A[2]], 0.14, 0.1, 5); for (const q of [0.5, 1]) std.beam([A[0], gy + H * q, A[2]], [x + Math.sin(a2) * R, gy + H * q, z + Math.cos(a2) * R], 0.12); std.beam([A[0], gy + H * 0.5, A[2]], [x + Math.sin(a2) * R, gy + H, z + Math.cos(a2) * R], 0.05); }
      blocks.push([x, z, R + 0.5]);
    }
  }
  /* wharf warehouses and cargo along the river */
  for (let k = 0; k < 14; k++) {
    const z = -58 + k * 8.4 + rng.range(-2, 2); const x = riverX(z) + 12.5 + rng.range(0, 3);
    if (Math.hypot(x, z) > 84 || !free(x, z, 3.4) || !pathClear(w, x, z, 3, GY + 7, 2)) continue;
    const H = rng.range(2.8, 4.8); const c = rng.pick(BRICKS);
    std.push(); std.at(x, hf(x, z) - 0.05, z); std.ry(Math.PI / 2 + rng.range(-0.12, 0.12)); std.set(c, M.BRICKWIN); std.boxB(5.6, H, 4); std.set(0x393b42, M.TILES); std.gable(5.6, 1.5, 4, 0, H, 0, 0.18, c, M.BRICK); std.set(0x3a2c20, M.WOOD); std.beam([0, H + 0.5, 2.0], [0, H + 0.5, 2.9], 0.14); std.pop();
    blocks.push([x, z, 3.4]);
  }
  for (let k = 0; k < 24; k++) { const z = rng.range(-50, 48); const x = riverX(z) - 7.0; if (Math.abs(z - 20) < 4 || Math.abs(z - viaZ(x)) < 4) continue; if (rng.chance(0.55)) { std.set(0x8a5a30, M.WOOD); for (let j = 0; j < 3; j++) { std.lathe([[0.2, 0], [0.26, 0.28], [0.2, 0.56]], 9, { x: x + (j % 2) * 0.5, y: GY, z: z + j * 0.34 }); std.disc(0.2, 9, x + (j % 2) * 0.5, GY + 0.56, z + j * 0.34); } } else { std.set(0x9a7648, M.WOOD); std.boxB(0.7, 0.55, 0.7, x, GY, z); std.boxB(0.5, 0.42, 0.5, x + 0.1, GY + 0.55, z + 0.05); } }
  /* dockside cranes */
  for (const z of [-34, 2, 33]) { const x = riverX(z) - 6.9; if (!pathClear(w, x, z, 2, GY + 6, 2)) continue; std.set(0x2a2c28, M.METAL); std.cyl(0.55, 0.42, 1.2, 10, x, GY, z); std.beam([x, GY + 1.2, z], [x + 3.9, GY + 5.2, z], 0.26); std.rod([x, GY + 3.4, z], [x + 3.9, GY + 5.2, z], 0.04, 0.04, 4); std.beam([x, GY + 1.2, z], [x, GY + 3.5, z], 0.2); std.rod([x + 3.9, GY + 5.2, z], [x + 3.9, GY + 1.0, z], 0.025, 0.025, 4); std.set(0x7a5a34, M.WOOD); std.boxB(0.8, 0.6, 0.8, x + 3.9, GY + 0.4, z); }

  /* ---------------- great wheel, carousel and fairground ---------------- */
  {
    const [x, z] = IND.wheel; const R = 12.5; const cy = GY + R + 2.2; const ry = 0.62;
    const axis = V3(Math.sin(ry), 0, Math.cos(ry)), side = V3(Math.cos(ry), 0, -Math.sin(ry));
    for (const s of [-1, 1]) for (const f of [-1, 1]) { const A = V3(x, GY, z).addScaledVector(axis, s * 2.2).addScaledVector(side, f * 6.6); std.set(0x9a9488, M.METAL); std.rod(A.toArray(), V3(x, cy, z).addScaledVector(axis, s * 1.25).toArray(), 0.3, 0.2, 8); std.rod(A.clone().add(V3(0, 0.1, 0)).toArray(), V3(x, GY + 5.4, z).addScaledVector(axis, s * 1.9).toArray(), 0.1, 0.1, 5); }
    std.set(0x5a5248, M.METAL); std.rod(V3(x, cy, z).addScaledVector(axis, -1.5).toArray(), V3(x, cy, z).addScaledVector(axis, 1.5).toArray(), 0.45, 0.45, 12);
    const b = new MB(); for (const s of [-0.8, 0.8]) { b.set(0xe0d4bc, M.METAL); b.push(); b.at(0, 0, s); b.rx(Math.PI / 2); b.torus(R, 0.17, 110, 6); b.torus(R * 0.82, 0.09, 90, 5); b.pop(); for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; b.set(0xc8bca4, M.METAL); b.rod([0, 0, s], [Math.cos(a) * R, Math.sin(a) * R, s], 0.065, 0.065, 4); b.beam([Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, s], [Math.cos(a + TAU / 18) * R, Math.sin(a + TAU / 18) * R, s], 0.05); } }
    for (let k = 0; k < 54; k++) { const a = (k / 54) * TAU; b.set(0xffd488, M.GLOW, 2.6); for (const s of [-0.98, 0.98]) b.sphere(0.12, 6, 4, Math.cos(a) * R, Math.sin(a) * R, s); }
    const wheel = w.mesh(b, 'local'); wheel.position.set(x, cy, z); wheel.rotation.y = ry; wheel.rotation.order = 'YXZ';
    const gb = new MB(); gb.set(0x8a2a22, M.GLOSS); gb.boxB(1.6, 0.55, 1.2, 0, -1.55, 0); gb.set(0xffc878, M.WINDOW, 0.9); gb.boxB(1.55, 0.5, 1.15, 0, -1.0, 0); gb.set(0x8a2a22, M.GLOSS); for (const px of [-0.76, 0, 0.76]) { gb.boxB(0.09, 0.5, 1.22, px, -1.0, 0); } gb.set(0xd8c89c, M.PLAIN); gb.push(); gb.at(0, -0.5, 0); gb.rx(Math.PI / 2); gb.sc(1, 1, 0.34); gb.cyl(0.85, 0.85, 1.3, 14, 0, -0.65, 0); gb.pop(); gb.set(0x5a5248, M.METAL); gb.rod([0, 0, -0.75], [0, 0, 0.75], 0.07, 0.07, 6); gb.rod([-0.6, -0.3, 0], [0, 0, 0], 0.04, 0.04, 4); gb.rod([0.6, -0.3, 0], [0, 0, 0], 0.04, 0.04, 4);
    const gg = gb.geo(); const gonds = []; for (let k = 0; k < 18; k++) { const m = w.mesh(gg, 'local'); m.rotation.y = ry; gonds.push(m); }
    w.onUpdate((t) => { const th = t * 0.12; wheel.rotation.z = th; gonds.forEach((m, k) => { const a = (k / 18) * TAU + th; m.position.set(x + side.x * Math.cos(a) * R, cy + Math.sin(a) * R, z + side.z * Math.cos(a) * R); }); });
    blocks.push([x, z, 8.5]);
  }
  {
    const [x, z] = IND.carousel; blocks.push([x, z, 5.6]);
    std.set(0xa8885c, M.WOOD); std.cyl(4.6, 4.6, 0.45, 36, x, GY, z);
    const b = new MB(); b.set(0xd9b25a, M.BRASS); b.cyl(0.4, 0.4, 4.4, 12, 0, 0, 0); b.cyl(1.3, 1.3, 2.4, 16, 0, 0.2, 0); b.set(0xffd9a0, M.WINDOW, 0.9); b.cyl(1.34, 1.34, 1.1, 16, 0, 1.1, 0, false);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, a2 = ((k + 1) / 16) * TAU; b.set(k % 2 ? 0xb02a24 : 0xefe4c8, M.CLOTH); b.tri([Math.sin(a) * 5.0, 4.2, Math.cos(a) * 5.0], [Math.sin(a2) * 5.0, 4.2, Math.cos(a2) * 5.0], [0, 6.4, 0]); b.tri([Math.sin(a) * 5.0, 4.2, Math.cos(a) * 5.0], [Math.sin((a + a2) / 2) * 5.05, 3.65, Math.cos((a + a2) / 2) * 5.05], [Math.sin(a2) * 5.0, 4.2, Math.cos(a2) * 5.0]); b.set(0xffdc90, M.GLOW, 3); b.sphere(0.12, 6, 4, Math.sin(a) * 5.02, 4.22, Math.cos(a) * 5.02); }
    b.set(0xd9b25a, M.BRASS); b.torus(5.0, 0.1, 64, 5, 0, 4.2, 0); b.sphere(0.35, 10, 8, 0, 6.55, 0); b.cyl(0.04, 0.02, 1.2, 4, 0, 6.8, 0);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; b.set(0xd9b25a, M.BRASS); b.cyl(0.05, 0.05, 3.9, 6, Math.sin(a) * 3.55, 0.2, Math.cos(a) * 3.55); }
    const roundabout = w.mesh(b, 'local'); roundabout.position.set(x, GY + 0.45, z);
    const horses = new Troupe(w, quadGeo('horse'), 12); const riders = new Troupe(w, personGeo('vman'), 12);
    for (let k = 0; k < 12; k++) {
      const a0 = (k / 12) * TAU; const ride = (dy, s) => (t, o) => { const a = a0 + t * 0.62; o.x = x + Math.sin(a) * 3.55; o.z = z + Math.cos(a) * 3.55; o.y = GY + 0.95 + Math.sin(t * 2.6 + k * 1.6) * 0.34 + dy; o.yaw = a + Math.PI / 2; };
      horses.add({ mode: 23, phase: k, speed: 3.5, s: 0.82, c1: rng.pick([0xf2ece0, 0x8a4a24, 0x24201c, 0xc9a064]), c3: rng.pick([0xd9b25a, 0x6a1c1c]), move: ride(0, 0.82) });
      if (k % 2 === 0) riders.add({ mode: 7, phase: k, speed: 3, s: 0.72, c1: rng.pick([0x24364a, 0x5a2430, 0x3a4428]), c2: 0x1c1c20, c3: 0x7a1c20, move: ride(0.3, 0.72) });
    }
    w.onUpdate((t) => { roundabout.rotation.y = t * 0.62; });
    lamps.add(x, GY + 3.2, z, 3.2, 0xffb050, 0.4);
  }
  /* striped marquees on the fairground */
  for (const [x, z, R, c] of [[-9, -29, 2.6, 0xb02a24], [-12.5, -39, 2.2, 0x2a4a7a], [25.5, -41, 2.4, 0x2a6a44], [26, -52, 2.8, 0xb07a22], [-10, -51, 2.5, 0x6a2a5a], [18.5, -7.5, 1.9, 0xb02a24], [-8, -7, 1.6, 0x2a4a7a]]) {
    if (!free(x, z, R * 0.8) || !pathClear(w, x, z, R, GY + 4, 1.5)) continue;
    for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU, a2 = ((k + 1) / 14) * TAU; const P = (q, r, y) => [x + Math.sin(q) * r, GY + y, z + Math.cos(q) * r]; std.set(k % 2 ? c : 0xece0c4, M.CLOTH); std.quad(P(a, R, 0), P(a2, R, 0), P(a2, R, 1.5), P(a, R, 1.5)); std.tri(P(a, R * 1.15, 1.45), P(a2, R * 1.15, 1.45), [x, GY + 3.4, z]); }
    std.set(0xd9b25a, M.BRASS); std.cyl(0.05, 0.02, 1.2, 4, x, GY + 3.35, z); blocks.push([x, z, R]);
  }
  /* bandstand */
  { const x = -2.5, z = 1.5; if (pathClear(w, x, z, 2.6, GY + 4.4, 1.5)) { std.set(0xcdb996, M.STONE); std.cyl(2.5, 2.7, 0.6, 8, x, GY, z); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; std.set(0xe8e0cc, M.METAL); std.cyl(0.07, 0.07, 2.3, 6, x + Math.sin(a) * 2.2, GY + 0.6, z + Math.cos(a) * 2.2); } std.set(0x2a5a4a, M.TILES); std.cone(2.9, 1.5, 8, x, GY + 2.9, z); std.set(0xd9b25a, M.BRASS); std.sphere(0.2, 8, 6, x, GY + 4.5, z); blocks.push([x, z, 3]); w.bandstand = [x, z]; } }

  /* ---------------- terraces, villas and churches ---------------- */
  {
    const lists = [[], [], [], [], []]; let count = 0;
    const place = (x, z, ry, v) => {
      if (Math.hypot(x, z) > 85 || !free(x, z, 0.92) || inHall(x, z, 2.5)) return false;
      if (Math.abs(x - riverX(z)) < 7.6 || laneDist(canal, x, z) < 3.4 || Math.abs(z - viaZ(x)) < 3.2 && x < 36) return false;
      if (streetDist(x, z) < 0.85 || Math.hypot(x - 6, z + 5) < 12.5) return false;
      if (!pathClear(w, x, z, 1.1, hf(x, z) + 3.6, 1.7)) return false;
      lists[v].push({ x, y: hf(x, z) - 0.06, z, ry, s: rng.range(0.94, 1.07) }); blocks.push([x, z, 0.82]); count++; return true;
    };
    /* houses face the streets in unbroken terraces */
    for (const s of streets) {
      for (const side of [-1, 1]) {
        let v = rng.int(0, 4);
        for (let d = 1; d < s.lane.len; d += 1.66) {
          if (rng.chance(0.1)) v = rng.int(0, 4);
          const p = V3(); const yaw = s.lane.frame(d, p); const o = (s.width / 2 + 1.95) * side;
          place(p.x + Math.cos(yaw) * o, p.z - Math.sin(yaw) * o, yaw - side * Math.PI / 2, v);
        }
      }
    }
    for (let rowZ = -80; rowZ < 82; rowZ += 5.4) {
      let v = rng.int(0, 4); const ang = Math.sin(rowZ * 0.7) * 0.14;
      for (let x = -84; x < 84; x += 1.68) { if (rng.chance(0.07)) { x += rng.range(1.5, 4); v = rng.int(0, 4); } if (count > 820) break; place(x, rowZ + Math.sin(x * 0.07 + rowZ) * 1.3, ang + (Math.floor(rowZ / 5.4) % 2 ? Math.PI : 0), v); }
    }
    lists.forEach((l, v) => scatter(w, terraceGeo(v), l, { mat: 'local' }));
    const houses = lists.flat();
    for (let k = 0; k < houses.length; k += 11) { const h = houses[k]; smoke.plume(rng, h.x, h.y + 3.3, h.z, { count: 7, vel: [0.4, 0.75, 0.1], life: 6, s0: 0.14, s1: 0.95, color: 0xd8ccbc, alpha: 0.34 }); }
  }
  for (const [x, z] of [[-45, 6], [56, -8], [-20, 66], [16, 66]]) { if (!pathClear(w, x, z, 3, GY + 13, 2.5) || Math.abs(x - riverX(z)) < 9) continue; std.set(0xa8967a, M.STONE); std.boxB(2.4, 7.4, 2.4, x, GY - 0.1, z); std.set(0x34424a, M.TILES); std.pyramid(2.7, 5.6, 2.7, x, GY + 7.3, z); std.set(0xa8967a, M.STONE); std.boxB(3.2, 3.4, 6, x, GY - 0.1, z - 4); std.set(0x34424a, M.TILES); std.gable(3.2, 2.2, 6, x, GY + 3.3, z - 4, 0.2, 0xa8967a, M.STONE); std.set(0xffca80, M.WINDOW, 0.65); for (let k = 0; k < 4; k++) { std.box(0.06, 1.5, 0.5, x + 1.62, GY + 1.8, z - 6 + k * 1.3); std.box(0.06, 1.5, 0.5, x - 1.62, GY + 1.8, z - 6 + k * 1.3); } std.box(0.5, 0.9, 2.46, x, GY + 6, z); std.box(2.46, 0.9, 0.5, x, GY + 6, z); std.set(0xd0a54c, M.BRASS); std.cyl(0.05, 0.02, 1.4, 4, x, GY + 12.8, z); }

  /* ---------------- gas lamps ---------------- */
  {
    const lamp = new MB(); lamp.set(0x16201c, M.METAL); lamp.cyl(0.11, 0.075, 0.28, 8, 0, 0, 0); lamp.cyl(0.04, 0.03, 1.65, 6, 0, 0.25, 0); lamp.beam([-0.16, 1.55, 0], [0.16, 1.55, 0], 0.03); lamp.set(0xffc266, M.GLOW, 3.4); lamp.cyl(0.08, 0.13, 0.26, 6, 0, 1.92, 0, false); lamp.set(0x16201c, M.METAL); lamp.cone(0.17, 0.13, 6, 0, 2.18, 0); lamp.sphere(0.03, 5, 4, 0, 2.34, 0); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; lamp.rod([Math.sin(a) * 0.082, 1.92, Math.cos(a) * 0.082], [Math.sin(a) * 0.132, 2.18, Math.cos(a) * 0.132], 0.008, 0.008, 3); }
    const list = [];
    for (const s of streets) for (let d = 1.5, k = 0; d < s.lane.len && list.length < 230; d += 5.2, k++) { const p = V3(); const yaw = s.lane.frame(d, p); const o = (s.width / 2 + 0.32) * (k % 2 ? 1 : -1); const x = p.x + Math.cos(yaw) * o, z = p.z - Math.sin(yaw) * o; if (Math.hypot(x, z) > 88 || !pathClear(w, x, z, 0.2, p.y + 2.4, 1.1)) continue; list.push({ x, y: p.y - 0.08, z }); }
    for (let k = 0; k < 22; k++) { const a = (k / 22) * TAU; const x = 6 + Math.sin(a) * 12.6, z = -5 + Math.cos(a) * 10.2; if (!inHall(x, z, 0.5) && pathClear(w, x, z, 0.2, GY + 2.4, 1.1)) list.push({ x, y: GY + 0.04, z }); }
    scatter(w, lamp.geo(), list, { mat: 'std' });
    for (const l of list) lamps.add(l.x, l.y + 2.03, l.z, 0.55, 0xffa63c, 0.95, 1, 2.2, 0.12, rng.r());
  }

  /* ---------------- zeppelin and balloons ---------------- */
  {
    const b = new MB(); const L = 17, R = 2.35;
    const prof = []; for (let k = 0; k <= 30; k++) { const u = k / 30; const s = u * 2 - 1; prof.push([Math.max(R * Math.pow(1 - Math.pow(Math.abs(s), 2.6), 0.55), 0.04), s * L / 2]); }
    b.push(); b.rx(Math.PI / 2); b.set(0xcfc3a4, M.CLOTH); b.lathe(prof, 20, { flat: true }); b.set(0x8a7a5a, M.METAL); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; b.tube(prof.map(([r, y]) => V3(Math.sin(a) * r * 1.008, y, Math.cos(a) * r * 1.008)), 0.035, 3); } for (let k = 4; k <= 26; k += 4) b.torus(prof[k][0] * 1.006, 0.035, 40, 3, 0, prof[k][1], 0); b.pop();
    for (const [a, col] of [[0, 0x9a2a22], [Math.PI, 0x9a2a22], [Math.PI / 2, 0xcfc3a4], [-Math.PI / 2, 0xcfc3a4]]) { b.push(); b.rz(a); b.set(col, M.CLOTH); const A = [0, 0.9, -5.2], B = [0, 3.2, -7.8], C = [0, 3.0, -9.0], D = [0, 0.3, -8.3]; b.quad(A, B, C, D); b.quad(D, C, B, A); b.pop(); }
    for (const z of [-3.4, 3.4]) { b.set(0x6a4a2a, M.WOOD); b.boxB(0.9, 0.55, 2.2, 0, -3.5, z); b.set(0x2a2420, M.METAL); for (const s of [-1, 1]) { b.rod([s * 0.4, -3.0, z - 0.9], [s * 0.7, -2.1, z - 0.7], 0.03, 0.03, 4); b.rod([s * 0.4, -3.0, z + 0.9], [s * 0.7, -2.1, z + 0.7], 0.03, 0.03, 4); b.rod([s * 0.45, -3.2, z], [s * 1.55, -3.0, z], 0.04, 0.04, 4); } b.set(0xffc060, M.GLOW, 2); b.box(0.92, 0.14, 1.6, 0, -3.12, z); }
    b.set(0x7a5a34, M.WOOD); b.box(0.34, 0.2, 6.8, 0, -3.35, 0);
    const zep = w.mesh(b, 'local');
    const prop = (() => { const p = new MB(); p.set(0x3a2c1c, M.WOOD); p.box(1.15, 0.12, 0.04); p.box(0.12, 1.15, 0.04); return p.geo(); })();
    const props = []; for (const z of [-3.4, 3.4]) for (const s of [-1, 1]) { const m = w.mesh(prop, 'local', { cast: false }); zep.add(m); m.position.set(s * 1.62, -3.0, z - 0.2); props.push(m); }
    w.onUpdate((t) => { const u = t - 18; zep.position.set(-37 + u * 2.1, GY + 30.5 + Math.sin(t * 0.5) * 0.35, -19 - u * 0.3); zep.rotation.y = 1.82; zep.rotation.z = Math.sin(t * 0.7) * 0.02; props.forEach((m, k) => { m.rotation.z = t * 21 + k; }); });
    const balloon = (cols, S) => {
      const q = new MB(); const gores = 16; const pr = [[0.45, 0], [1.2, 0.8], [2.35, 2.1], [2.9, 3.5], [2.75, 4.8], [2.0, 5.8], [0.9, 6.35], [0.05, 6.5]];
      const curve = new THREE.SplineCurve(pr.map((p) => new THREE.Vector2(p[0], p[1]))).getPoints(30);
      for (let k = 0; k < gores; k++) { const rows = curve.map((p) => { const row = []; for (let j = 0; j <= 3; j++) { const a = ((k + j / 3) / gores) * TAU; const puff = 1 + 0.045 * Math.sin((j / 3) * Math.PI); row.push([Math.sin(a) * Math.max(p.x, 0.05) * puff, p.y, Math.cos(a) * Math.max(p.x, 0.05) * puff]); } return row; }); q.set(cols[k % cols.length], M.CLOTH); q.grid(rows, false, true); }
      q.set(0xd9b25a, M.CLOTH); q.torus(2.93, 0.08, 48, 4, 0, 3.5, 0);
      q.set(0x2a2018, M.METAL); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; q.rod([Math.sin(a) * 1.2, 0.8, Math.cos(a) * 1.2], [Math.sin(a) * 0.55, -1.7, Math.cos(a) * 0.55], 0.018, 0.018, 3); }
      q.set(0x8a5c30, M.WOOD); q.boxB(1.1, 0.7, 1.1, 0, -2.4, 0); q.set(0x5a3a1c, M.WOOD); q.boxB(1.2, 0.12, 1.2, 0, -1.72, 0);
      q.set(0x24202a, M.CLOTH); q.cyl(0.14, 0.1, 0.34, 8, 0.25, -1.75, 0.2); q.cyl(0.18, 0.08, 0.34, 8, -0.25, -1.75, -0.15); q.set(0xd8a07c, M.PLAIN); q.sphere(0.1, 7, 5, 0.25, -1.3, 0.2); q.sphere(0.1, 7, 5, -0.25, -1.3, -0.15);
      q.set(0xffa030, M.GLOW, 4); q.sphere(0.17, 8, 6, 0, -0.55, 0, 1, 1.8, 1);
      const m = w.mesh(q, 'local'); m.scale.setScalar(S); return m;
    };
    const b1 = balloon([0xa8322a, 0xe8d8b0, 0x2a4a68, 0xe8d8b0], 1.08), b2 = balloon([0xc8902a, 0x6a2438, 0xe8d8b0], 0.9), b3 = balloon([0x2f5a48, 0xe0c890], 0.75);
    const bg = new Glows(w, 3); const ids = [bg.add(0, 0, 0, 1.2, 0xff9a30, 1.2, 1, 5, 0.4, 0.1), bg.add(0, 0, 0, 1.0, 0xff9a30, 1.2, 1, 6, 0.4, 0.5), bg.add(0, 0, 0, 0.8, 0xff9a30, 1.2, 1, 7, 0.4, 0.9)];
    w.onUpdate((t) => { [[b1, 32, GY + 26, -9, 1.08], [b2, -48, GY + 37, -26, 0.9], [b3, -2, GY + 39, -66, 0.75]].forEach(([m, x, y, z, s], k) => { const dy = Math.sin(t * 0.45 + k * 2) * 0.7 + (t - 20) * 0.16; m.position.set(x + (t - 20) * 0.18, y + dy, z); m.rotation.y = t * 0.06 + k; bg.pos(ids[k], m.position.x, y + dy - 0.55 * s, z); }); bg.touch(); });
  }

  /* ---------------- paddle steamer and narrowboats ---------------- */
  {
    const river = new Lane(Array.from({ length: 22 }, (_, k) => { const z = -80 + k * 8; return V3(riverX(z), GY - 0.82, z); }));
    const b = new MB();
    const hullRows = [0, 0.35, 0.7, 1.0].map((u) => Array.from({ length: 33 }, (_, k) => { const a = (k / 32) * TAU; const x = Math.sin(a), z = Math.cos(a); const taper = z > 0 ? 1 - Math.pow(z, 4) * 0.85 : 1 - Math.pow(-z, 8) * 0.35; return [x * 1.5 * taper * (0.65 + 0.35 * u), u * 0.9, z * 5.4 * (0.9 + 0.1 * u)]; }));
    b.set(0x1c1c20, M.GLOSS); b.grid(hullRows.slice(0, 3), false, true); b.set(0xa8281e, M.GLOSS); b.grid(hullRows.slice(2), false, true);
    b.set(0x8a6038, M.WOOD); for (let k = 0; k < 32; k++) b.tri([0, 0.86, 0], hullRows[3][k], hullRows[3][k + 1]);
    for (const [y, wd, ln] of [[0.9, 2.1, 6.6], [1.95, 1.8, 4.6]]) { b.set(0xf2ead8, M.PLAIN); b.boxB(wd, 0.85, ln, 0, y, -0.2); b.set(0xffc878, M.WINDOW, 1.0); b.boxB(wd + 0.02, 0.4, ln - 0.3, 0, y + 0.25, -0.2); b.set(0xf2ead8, M.PLAIN); for (let z = -ln / 2; z <= ln / 2; z += 0.55) b.boxB(wd + 0.035, 0.85, 0.12, 0, y, z - 0.2); b.set(0xd8ccb0, M.WOOD); b.boxB(wd + 0.55, 0.1, ln + 0.5, 0, y + 0.85, -0.2); b.set(0xf2ead8, M.METAL); for (const s of [-1, 1]) { b.beam([s * (wd + 0.5) / 2, y + 1.42, -ln / 2 - 0.4], [s * (wd + 0.5) / 2, y + 1.42, ln / 2], 0.05); for (let z = -ln / 2 - 0.4; z <= ln / 2; z += 0.42) b.rod([s * (wd + 0.5) / 2, y + 0.95, z], [s * (wd + 0.5) / 2, y + 1.42, z], 0.016, 0.016, 3); } }
    for (const z of [0.7, -1.2]) { b.set(0x17171a, M.METAL); b.cyl(0.3, 0.27, 2.3, 14, 0, 2.85, z); b.set(0xa8281e, M.GLOSS); b.cyl(0.31, 0.3, 0.42, 14, 0, 4.4, z); b.set(0xe8d8b0, M.PLAIN); b.torus(0.31, 0.04, 16, 4, 0, 4.85, z); }
    b.set(0xf2ead8, M.PLAIN); b.boxB(1.1, 0.6, 0.9, 0, 2.9, 1.9); b.set(0x17252e, M.DARKGLASS); b.boxB(1.14, 0.3, 0.94, 0, 3.1, 1.9); b.set(0xa8281e, M.PLAIN); b.boxB(1.3, 0.1, 1.1, 0, 3.5, 1.9);
    for (const s of [-1, 1]) { b.set(0xf2ead8, M.PLAIN); b.push(); b.at(s * 1.65, 0.75, -0.3); b.rz(Math.PI / 2); b.cyl(1.45, 1.45, 0.14, 24, 0, -s * 0.3 - 0.07, 0); b.pop(); }
    const cl = [0x24364a, 0x6a2430, 0x2c2c30, 0x4a5a34, 0x8a6a38];
    for (let k = 0; k < 16; k++) { const x = (k % 2 ? 1 : -1) * rng.range(0.55, 0.95), z = -2.9 + (k * 0.37); const y = k % 3 === 0 ? 2.92 : 2.92; if (Math.abs(z - 0.7) < 0.4 || Math.abs(z + 1.2) < 0.4) continue; b.set(cl[k % 5], M.CLOTH); b.cyl(0.14, 0.07, 0.46, 7, x * 0.8, y, z); b.set(0xd8a07c, M.PLAIN); b.sphere(0.08, 6, 5, x * 0.8, y + 0.54, z); b.set(0x100e10, M.PLAIN); b.cyl(0.07, 0.07, 0.1, 7, x * 0.8, y + 0.59, z); }
    const ship = w.mesh(b, 'local');
    const pw = new MB(); pw.set(0x9a2418, M.GLOSS); for (const r of [1.25, 0.75]) { pw.push(); pw.rz(Math.PI / 2); pw.torus(r, 0.05, 32, 4); pw.pop(); } for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; pw.set(0x8a6038, M.WOOD); pw.push(); pw.rx(a); pw.box(0.5, 0.34, 0.06, 0, 1.18, 0); pw.box(0.06, 1.25, 0.06, 0, 0.62, 0); pw.pop(); }
    const pwg = pw.geo(); const paddles = [-1, 1].map((s) => { const m = w.mesh(pwg, 'local'); ship.add(m); m.position.set(s * 1.72, 0.62, -0.3); return m; });
    const flagB = new MB(); flag(flagB, 0, 3.4, -4.2, 1.2, 0.7, 0xb02a24, 0); std.set(0xcccccc, M.METAL); const fm = w.mesh(flagB, 'cloth'); ship.add(fm);
    const p = V3(); const shipS = (t) => river.len * 0.44 + (t - 21.5) * 2.7;
    w.onUpdate((t) => { const s = mod(shipS(t), river.len); const yaw = river.frame(s, p, 3); ship.position.set(p.x + 0.8, p.y - 0.18, p.z); ship.rotation.y = yaw; paddles.forEach((m) => { m.rotation.x = t * 2.6; }); });
    wake(w, rng, new Lane(river.pts.filter((q, k) => k % 6 === 0).map((q) => V3(q.x + 0.8, q.y - 0.02, q.z))), 2.7, river.len * 0.44 - 21.5 * 2.7 - 4, 80, 0.24);
    const funnel = new Smoke(w, 80, { lit: 0xbfae94, shade: 0x2e2822 });
    const pf = []; for (let k = 0; k < 64; k++) { const life = 5.5, off = k / 64; funnel.puff(0, -90, 0, rng.range(0.2, 0.7), rng.range(0.7, 1.15), rng.range(-0.2, 0.2), life, off, 0.32, rng.range(1.4, 2.4), 0xffffff, 0.55); pf.push([life, off, k % 2 ? 0.7 : -1.2]); }
    w.onUpdate((t) => { pf.forEach(([life, off, fz], k) => { const age = fract(t / life + off) * life; const s = mod(shipS(t - age), river.len); const yaw = river.frame(s, p, 3); funnel.g.attributes.iPos.setXYZ(k, p.x + 0.8 + Math.sin(yaw) * fz, p.y + 4.9, p.z + Math.cos(yaw) * fz); }); funnel.g.attributes.iPos.needsUpdate = true; });
    /* little sailing wherries and a steam launch */
    for (const [kind, s0, sp, off] of [['sail', 30, -1.2, 2.6], ['sail', 96, -1.5, -2.2], ['barge', 140, -1.6, 2.4]]) { const m = w.mesh(boatGeo(kind), 'local'); const q = V3(); m.scale.setScalar(0.9); w.onUpdate((t) => { const s = mod(s0 + sp * t, river.len); const yaw = river.frame(s, q); m.position.set(q.x + Math.cos(yaw) * off, q.y - 0.03, q.z - Math.sin(yaw) * off); m.rotation.y = yaw + (sp < 0 ? Math.PI : 0); }); }
    /* canal narrowboats, towed from the bank */
    const nb = new MB(); nb.set(0x16181c, M.GLOSS); nb.push(); nb.rx(-Math.PI / 2); nb.extrude([[-0.52, -2.3], [0.52, -2.3], [0.52, 1.6], [0.0, 2.5], [-0.52, 1.6]], 0.5, 0.25); nb.pop();
    const trims = [0xb02a24, 0x1f6a4a, 0xc89a2a];
    const bargeGeos = trims.map((c, k) => { const q = new MB(); q.set(c, M.GLOSS); q.boxB(1.0, 0.1, 3.9, 0, 0.48, -0.35); q.set(0x2a5a44, M.WOOD); q.boxB(0.86, 0.52, 1.2, 0, 0.55, -1.55); q.set(c, M.PLAIN); q.boxB(0.94, 0.07, 1.3, 0, 1.07, -1.55); q.set(0xffc060, M.WINDOW, 0.7); q.box(0.88, 0.2, 0.3, 0, 0.84, -1.55); q.set(0x14120f, M.METAL); q.cyl(0.07, 0.06, 0.45, 7, 0.25, 1.1, -1.9); if (k === 1) { q.set(0x0c0c0d, M.ROCK); for (let j = 0; j < 20; j++) q.blob(0.25, 5, 4, ((j * 3) % 5) * 0.14 - 0.28, 0.66, -0.7 + j * 0.13, 1, 0.7, 1, 0.4, j, true); } else { q.set(k ? 0x6e5430 : 0x8a7450, M.HIDE); for (let j = 0; j < 12; j++) q.blob(0.25, 8, 6, (j % 2 - 0.5) * 0.42, 0.66 + (j % 3 === 0 ? 0.13 : 0), -0.62 + Math.floor(j / 2) * 0.44, 1.15, 0.58, 1.2, 0.3, j + k); } return q.geo(); });
    const hullG = nb.geo(); const horses = new Troupe(w, quadGeo('horse'), 6);
    [[canal.len * 0.5, 0.85], [canal.len * 0.66, -0.75], [canal.len * 0.3, 0.7], [canal.len * 0.12, -0.9]].forEach(([s0, sp], k) => {
      const g = w.group(); const m1 = new THREE.Mesh(hullG, w.mats.local), m2 = new THREE.Mesh(bargeGeos[k % 3], w.mats.local); m1.castShadow = m2.castShadow = true; m1.receiveShadow = m2.receiveShadow = true; g.add(m1, m2);
      const q = V3(); const place = (t) => { const s = mod(s0 + sp * t, canal.len); const yaw = canal.frame(s, q); const off = sp > 0 ? 0.55 : -0.55; g.position.set(q.x + Math.cos(yaw) * off, GY - 0.82, q.z - Math.sin(yaw) * off); g.rotation.y = yaw + (sp < 0 ? Math.PI : 0); };
      w.onUpdate(place);
      horses.add({ mode: 20, phase: k * 2, speed: Math.abs(sp) * 6.5, s: 0.95, c1: [0x5a3418, 0x2a221c, 0xc9b69a, 0x7a4a24][k], c3: 0x1c120a, move: (t, o) => { const s = mod(s0 + sp * t + 4.6 * Math.sign(sp), canal.len); const yaw = canal.frame(s, q); const off = sp > 0 ? 3.05 : -3.05; o.x = q.x + Math.cos(yaw) * off; o.z = q.z - Math.sin(yaw) * off; o.y = GY + 0.02; o.yaw = yaw + (sp < 0 ? Math.PI : 0); } });
    });
  }

  /* ---------------- horse traffic, motorcars and townsfolk ---------------- */
  {
    const total = streets.reduce((a, s) => a + (s.n || 0), 0);
    const kinds = { cab: new Troupe(w, carriageGeo('cab'), total), omnibus: new Troupe(w, carriageGeo('omnibus'), 30), motorcar: new Troupe(w, carriageGeo('motorcar'), 30), dray: new Troupe(w, carriageGeo('dray'), total) };
    const horses = new Troupe(w, quadGeo('horse'), total * 2 + 4);
    let idx = 0;
    for (const s of streets) {
      for (let k = 0; k < (s.n || 0); k++) {
        const type = idx % 7 === 3 ? 'motorcar' : idx % 9 === 5 ? 'omnibus' : idx % 3 === 0 ? 'dray' : 'cab'; idx++;
        const dir = k % 2 ? 1 : -1; const off = s.width * 0.22 * (dir > 0 ? 1 : -1);
        const sp = (type === 'motorcar' ? 2.9 : type === 'omnibus' ? 1.6 : type === 'dray' ? 1.1 : 2.0) * dir * rng.range(0.9, 1.1);
        const s0 = (k / s.n) * s.lane.len + rng.range(-1.5, 1.5);
        const drive = (lead, lat, yo = 0.0) => (t, o) => { const u = mod(s0 + sp * t + lead * dir, s.lane.len); const yaw = s.lane.frame(u, _tp); const edge = smooth(0, 1.4, u) * smooth(s.lane.len, s.lane.len - 1.4, u); o.x = _tp.x + Math.cos(yaw) * (off + lat); o.z = _tp.z - Math.sin(yaw) * (off + lat); o.y = _tp.y + yo; o.yaw = yaw + (dir < 0 ? Math.PI : 0); o.pitch = -Lane.pitch * dir; o.s = 0.82 * Math.max(edge, 0.001); };
        const bodyCol = type === 'omnibus' ? rng.pick([0x8a2418, 0x1f5238, 0x1c2c54]) : type === 'motorcar' ? rng.pick([0x16141a, 0x5a1c1c, 0x1c3a2c]) : rng.pick([0x16141a, 0x2a1c14, 0x3a1418, 0x14241c]);
        kinds[type].add({ mode: 0, speed: Math.abs(sp) * 3.2, s: 0.82, c1: bodyCol, move: drive(0, 0) });
        if (type !== 'motorcar') {
          const hc = rng.pick([0x4a2a14, 0x231a12, 0x8a6a4a, 0xb8a890, 0x6a3a1c]);
          const lead = type === 'omnibus' ? 1.75 : 1.25;
          for (const lat of type === 'omnibus' ? [-0.28, 0.28] : [0]) horses.add({ mode: 20, phase: rng.r() * 6, speed: Math.abs(sp) * 6, s: 0.82, c1: hc, c3: 0x140c06, move: drive(lead, lat) });
        }
      }
    }
    /* townsfolk */
    const dk = [0x1c1c24, 0x2c2420, 0x24303c, 0x3a2c24, 0x30343a, 0x44342a, 0x14181c];
    const dresses = [0x7a2a3a, 0x2c3a5e, 0x3a5240, 0x6a4a6a, 0x9a6a3a, 0x4a2c28, 0x8a8a7a, 0x23232c, 0xb8a078, 0x5a1c24];
    const men = [new Troupe(w, personGeo('vman', 0xdca884), 300), new Troupe(w, personGeo('vman', 0xc08c68), 90)];
    const women = [new Troupe(w, personGeo('vwoman', 0xe6b898), 320)];
    const workers = new Troupe(w, personGeo('worker', 0xc8946c), 220);
    const dress = (style) => style === 'm' ? { c1: rng.pick(dk), c2: rng.pick(dk), c3: rng.pick([0x5a1c20, 0x1c1c20, 0x6a5a3a]) } : style === 'w' ? { c1: rng.pick(dresses), c2: rng.pick(dresses), c3: rng.pick(dresses) } : { c1: rng.pick([0x5a4a38, 0x3a4450, 0x6a5440, 0x44403a, 0x7a3a28]), c2: rng.pick(dk), c3: rng.pick([0x3a2c20, 0x55504a, 0x2a2a30]) };
    const someone = (cfg) => { const r = rng.r(); const st2 = r < 0.38 ? 'm' : r < 0.72 ? 'w' : 'k'; const t = st2 === 'm' ? rng.pick(men) : st2 === 'w' ? women[0] : workers; return t.add({ ...cfg, ...dress(st2) }); };
    const gentry = (cfg) => { const f = rng.chance(0.48); return (f ? women[0] : rng.pick(men)).add({ ...cfg, ...dress(f ? 'w' : 'm') }); };
    /* crowds in the exhibition hall: floor and galleries */
    let n = 0;
    for (let k = 0; k < 1500 && n < 175; k++) {
      const x = hall.x + rng.range(-11.2, 11.2), z = rng.range(-61, -20.5);
      const dq = Math.hypot(x - Q.x, z - Q.z); if (dq < 7.75) continue;
      if (Math.abs(x - hall.x) < 1.5 && z > Q.z) { if (!rng.chance(0.12)) continue; }
      if (!pathClear(w, x, z, 0.3, GY + 1.6, 0.9)) continue;
      const near = dq < 12.5;
      if (near || rng.chance(0.55)) gentry({ x, y: GY + 0.15, z, yaw: near ? Math.atan2(Q.x - x, Q.z - z) + rng.range(-0.35, 0.35) : rng.r() * TAU, mode: rng.pick([1, 1, 1, 9, 11]), phase: rng.r() * 9, speed: rng.range(1.2, 2.4), s: rng.range(0.86, 1.06) });
      else gentry({ mode: 0, phase: rng.r() * 9, speed: 4.5, s: rng.range(0.86, 1.06), move: Move.loop(x, z, rng.range(0.3, 1.2), rng.range(0.5, 2.0), rng.range(0.25, 0.5) * rng.sign(), rng.r() * TAU, GY + 0.15) });
      n++;
    }
    for (let k = 0; k < 66; k++) { const s2 = k % 2 ? 1 : -1; const x = hall.x + s2 * rng.range(11.6, 13.8), z = rng.range(-61, -21); if (!pathClear(w, x, z, 0.3, GY + 6.4, 1)) continue; gentry({ x, y: GY + 4.77, z, yaw: -s2 * Math.PI / 2 + rng.range(-0.4, 0.4), mode: rng.pick([1, 1, 11]), phase: rng.r() * 9, speed: 2, s: rng.range(0.86, 1.02) }); }
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; if (Math.abs(mod(a + Math.PI, TAU) - Math.PI) < 0.5) continue; gentry({ x: Q.x + Math.sin(a) * 8.0, y: GY + 0.15, z: Q.z + Math.cos(a) * 8.0, yaw: a + Math.PI, mode: k % 3 ? 9 : 1, phase: k, speed: 1.6, s: 1 }); }
    /* fairground promenade */
    for (let k = 0; k < 150; k++) { const x = 6 + rng.range(-15, 15), z = rng.range(-17, 5); if (!pathClear(w, x, z, 0.4, GY + 1.5, 0.8) || !free(x, z, 0.2)) continue; if (rng.chance(0.35)) someone({ x, y: GY + 0.06, z, yaw: rng.r() * TAU, mode: rng.pick([1, 1, 11, 9]), phase: rng.r() * 9, speed: 2, s: rng.range(0.84, 1.05) }); else someone({ mode: 0, phase: rng.r() * 9, speed: 5, s: rng.range(0.84, 1.05), move: Move.loop(x, z, rng.range(0.5, 2.8), rng.range(0.4, 2.0), rng.range(0.25, 0.6) * rng.sign(), rng.r() * TAU, GY + 0.06) }); }
    if (w.bandstand) { const [bx, bz] = w.bandstand; for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; men[0].add({ x: bx + Math.sin(a) * 1.4, y: GY + 0.62, z: bz + Math.cos(a) * 1.4, yaw: a + Math.PI, mode: 5, phase: k, speed: 5, s: 0.95, c1: 0x7a1c20, c2: 0x14141a, c3: 0xd9b25a }); } }
    /* pavements */
    for (const s of streets) { const m = Math.round(s.lane.len / 3.4); for (let k = 0; k < m; k++) { const sp = rng.range(0.4, 0.9) * rng.sign(); someone({ mode: 0, phase: rng.r() * 9, speed: Math.abs(sp) * 8, s: rng.range(0.82, 1.02), move: Move.along(s.lane, rng.r() * s.lane.len, sp, (s.width / 2 + rng.range(0.15, 0.75)) * rng.sign()) }); } }
    /* wharf hands and carnival goers */
    for (let k = 0; k < 40; k++) { const z = rng.range(-46, 46); const x = riverX(z) - rng.range(6.7, 7.8); if (Math.abs(z - 20) < 3) continue; workers.add({ x, y: GY + 0.05, z, yaw: rng.r() * TAU, mode: rng.pick([5, 10, 1]), phase: rng.r() * 9, speed: rng.range(3, 6), s: 0.95, ...dress('k') }); }
    for (let k = 0; k < 50; k++) { const [cx, cz] = k % 2 ? IND.carousel : IND.wheel; const a = rng.r() * TAU, R = rng.range(5.6, 8.6) + (k % 2 ? 0 : 3); const x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; someone({ x, y: hf(x, z) + 0.04, z, yaw: a + Math.PI, mode: rng.pick([1, 9, 11]), phase: rng.r() * 9, speed: 2, s: rng.range(0.84, 1.04) }); }
  }

  /* ---------------- countryside rim, trees and pigeons ---------------- */
  {
    const kinds = [['oak', 11], ['poplar', 5], ['oak', 4]]; const lists = kinds.map(() => []);
    let n = 0;
    for (let k = 0; k < 12000 && n < 620; k++) {
      const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 92, x = Math.sin(a) * R, z = Math.cos(a) * R;
      if (R < 70 && !rng.chance(0.07)) continue;
      if (Math.abs(x - riverX(z)) < 7 || laneDist(canal, x, z) < 3 || !free(x, z, 0.7) || inHall(x, z, 2) || streetDist(x, z) < 0.8 || !pathClear(w, x, z, 0.9, hf(x, z) + 3, 1.4) || (Math.abs(z - viaZ(x)) < 2.8 && x < 36)) continue;
      lists[rng.int(0, 2)].push({ x, y: hf(x, z) - 0.08, z, s: rng.range(0.55, 1.15), ry: rng.r() * TAU, c: rng.pick([0x56662a, 0x6a6a2a, 0x7a5a24, 0x4a5a28, 0x8a6a2a]) }); n++;
    }
    lists.forEach((l, k) => scatter(w, treeGeo(kinds[k][0], kinds[k][1]), l));
    flocks(w, [{ n: 24, c: [-12, GY + 25, -6], r: 7, w: 0.62, a: 0, s: 0.55 }, { n: 18, c: [10, GY + 29, -24], r: 12, w: -0.4, a: 2, s: 0.55 }, { n: 16, c: [-40, GY + 17, 8], r: 8, w: 0.45, a: 4, s: 0.5 }], 0x2c2822);
    /* low river mist and street dust */
    const mist = new Smoke(w, 150, { lit: 0xd8bc90, shade: 0x8a7458, order: 11 });
    for (let k = 0; k < 130; k++) { const z = rng.range(-70, 70); const x = k % 3 ? riverX(z) + rng.range(-5, 5) : rng.range(-70, 70); mist.puff(x, GY + rng.range(0.2, 1.6), z, rng.range(0.15, 0.4), 0.03, rng.range(-0.1, 0.1), rng.range(9, 16), rng.r(), 1.6, rng.range(3, 5.2), 0xffffff, 0.12); }
    particles(w, rng, 700, (k, r) => [[r.range(-60, 60), r.range(GY + 1, GY + 30), r.range(-62, 70), r.r()], [r.range(0.012, 0.035), 0, 0, 0], [0, 0, 0, 0]], `
      pos=a0.xyz+vec3(sin(uTime*.22+a0.w*30.),sin(uTime*.3+a0.w*17.)*.6,cos(uTime*.18+a0.w*11.))*1.4;
      size=a1.x; col=vec4(vec3(1.2,.86,.46)*(.7+.5*sin(uTime*1.7+a0.w*60.)),.42);`);
  }

  w.mesh(std, 'std');
  w.sun(0xffd49a, 3.1, SUN.toArray(), { ext: 100, radius: 3 });
  w.hemi(0xb9b0a0, 0x5a4634, 1.15);
  w.look = { ...w.look, exposure: 0.98, tint: [1.06, 0.98, 0.84], sat: 0.84, contrast: 1.05, lift: [0.0065, 0.004, 0.0022], hazeCol: [0.40, 0.285, 0.165], hazeSun: [0.86, 0.60, 0.29], hazeDensity: 0.0092, hazeFalloff: 0.065, hazeStart: 14, sunDir: SUN, ao: 1.0, aoRadius: 1.0, bloom: 0.8, bloomThresh: 1.15, vignette: 0.36, envInt: 0.75, glintCol: [1.0, 0.82, 0.54] };
  return w;
}

/* a little pennant that ripples (cloth material, u = distance from the pole) */
function flag(b, x, y, z, len, h, color, yaw = 0) {
  b.set(color, M.CLOTH);
  const n = 10; const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const top = [], bot = [];
  for (let k = 0; k <= n; k++) { const u = k / n; top.push([x + cy * u * len, y - u * h * 0.14, z - sy * u * len]); bot.push([x + cy * u * len, y - h + u * h * 0.14, z - sy * u * len]); }
  const base = b.n;
  for (let k = 0; k <= n; k++) { b.v(...bot[k], sy, 0, cy, (k / n) * len, 0); b.v(...top[k], sy, 0, cy, (k / n) * len, h); }
  for (let k = 0; k < n; k++) { const a = base + k * 2; b.I.push(a, a + 2, a + 3, a, a + 3, a + 1); }
}
