// ================================================================ LANDMARKS
// ---- Space Mountain: white ribbed cone ringed by thin spires
function buildSpaceMountain() {
  vox.ox = -85; vox.oz = -115;
  const W = C.SM_W, R = C.SM_RIB, S = C.SM_SH, D = C.SM_DARK;
  const rad = (y) => 27.5 * Math.pow(1 - (y - 6) / 32, 1.3) + 1.2;
  vox.cyl(0, 0, 1, 5, 28, W);
  vox.cyl(0, 0, 3, 3, 28.4, D);
  for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; vox.box(Math.floor(Math.cos(a) * 27.6), 3, Math.floor(Math.sin(a) * 27.6), Math.floor(Math.cos(a) * 27.6), 3, Math.floor(Math.sin(a) * 27.6), W); }
  for (let y = 6; y <= 38; y++) vox.cyl(0, 0, y, y, rad(y), W);
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * TAU;
    for (let y = 6; y <= 37; y++) { const r = rad(y) + 0.9; vox.set(Math.floor(Math.cos(a) * r), y, Math.floor(Math.sin(a) * r), R); vox.set(Math.floor(Math.cos(a) * (r - 0.8)), y, Math.floor(Math.sin(a) * (r - 0.8)), R); }
  }
  for (let y = 11; y <= 36; y += 5) { const r = rad(y); for (let k = 0; k < 240; k++) { if (k % 10 < 2) continue; const a = k / 240 * TAU; vox.setIf(Math.floor(Math.cos(a) * r), y, Math.floor(Math.sin(a) * r), S); } }
  vox.cyl(0, 0, 39, 41, 2.6, W); vox.cyl(0, 0, 42, 42, 3.3, R); vox.box(0, 43, 0, 0, 49, 0, R);
  for (let k = 0; k < 20; k++) {
    const a = (k + 0.5) / 20 * TAU, x = Math.floor(Math.cos(a) * 30.5), z = Math.floor(Math.sin(a) * 30.5), h = 13 + (k % 3) * 3;
    vox.box(x, 1, z, x, 4, z, W); vox.box(x, 5, z, x, h, z, R); vox.set(x, h + 1, z, R);
  }
  vox.box(-4, 1, 27, 4, 5, 29, D); vox.box(-6, 6, 26, 6, 6, 31, W); vox.box(-5, 7, 27, 5, 7, 30, S);
  vox.ox = 0; vox.oz = 0;
}

// ---- Big Thunder Mountain: red-orange hoodoos, mine train track, trestles
let MINEPATH = null;
function buildBigThunder() {
  vox.ox = 84; vox.oz = -100;
  const spires = [[0, -4, 15, 50], [15, 6, 11, 38], [-14, 5, 11, 34], [-17, -12, 9, 30], [10, -17, 9, 32], [23, -6, 7, 24], [-25, -2, 7, 22], [0, 15, 8, 26], [-6, -21, 7, 24], [25, 11, 6, 18], [-10, 12, 6, 20], [18, -12, 6, 22]];
  const bands = [C.ROCK_R1, C.ROCK_R2, C.ROCK_O, C.ROCK_R3, C.ROCK_R1, C.ROCK_D];
  for (const [sx, sz, R, H] of spires) {
    for (let y = 1; y <= H; y++) {
      const t = y / H;
      const r = R * Math.pow(1 - t, 0.72) + 0.12 * R * Math.exp(-Math.pow((t - 0.84) / 0.07, 2)) + 0.035 * R * Math.sin(t * 42 + sx) + 0.5;
      const m = bands[Math.floor((y + 2 * vnoise(sx * 0.3, sz * 0.3)) / 3 + 100) % bands.length];
      vox.cyl(sx, sz, y, y, Math.max(0.6, r), y >= H - 1 ? C.ROCK_T : m);
    }
  }
  for (let z = -26; z <= 26; z++) for (let x = -30; x <= 30; x++) {
    const m = 1 - Math.hypot(x / 31, z / 26);
    if (m <= 0) continue;
    const h = Math.round(6 * Math.min(1, m * 3.5) + 2 * (vnoise(x * 0.3 + 5, z * 0.3) - 0.5));
    for (let y = 1; y <= h; y++) vox.set(x, y, z, y === h ? (hash2(x, z) < 0.5 ? C.ROCK_T : C.DESERT) : bands[Math.floor((y + 1.5 * vnoise(x * 0.15, z * 0.15)) / 2 + 100) % bands.length]);
  }
  // mine train track: closed loop climbing round the back, tunnels where it meets rock
  const pts = [[0, 4, 22], [14, 5, 20], [26, 8, 9], [28, 12, -6], [21, 17, -19], [6, 21, -23], [-9, 19, -21], [-21, 14, -19], [-28, 10, -6], [-26, 6, 9], [-14, 4, 19]].map((p) => [p[0], p[1], p[2]]);
  MINEPATH = new Path(pts.map((p) => [p[0] + 84, p[1], p[2] - 100]), true, 1200);
  const lp = new Path(pts, true, 1200);
  for (let s = 0; s < lp.len; s += 0.5) {
    const o = lp.at(s);
    const y = Math.round(o.y);
    for (let dy = 0; dy <= 3; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dz * dz + dy * dy * 0.6 > 6.5) continue;
      vox.set(Math.floor(o.x) + dx, y + dy, Math.floor(o.z) + dz, 0);
    }
    vox.set(Math.floor(o.x), y - 1, Math.floor(o.z), C.WOOD_D); vox.set(Math.floor(o.x), y - 1, Math.floor(o.z) + 1, C.WOOD_D);
    if (Math.floor(s) % 4 === 0) for (const dz of [-1, 2]) { let yy = y - 2; while (yy > 0 && vox.get(Math.floor(o.x), yy, Math.floor(o.z) + dz) === 0) { vox.set(Math.floor(o.x), yy, Math.floor(o.z) + dz, C.WOOD); yy--; } }
  }
  // mine shack, water tower, cacti
  vox.box(-24, 1, 16, -17, 6, 22, C.WOOD); vox.box(-25, 7, 15, -16, 7, 23, C.R_RED); vox.box(-23, 8, 17, -18, 8, 21, C.R_RED); vox.box(-21, 1, 22, -20, 4, 22, C.WOOD_D);
  vox.box(20, 1, 18, 20, 9, 18, C.WOOD_D); vox.box(19, 1, 19, 19, 9, 19, C.WOOD_D); vox.box(21, 1, 19, 21, 9, 19, C.WOOD_D); vox.box(19, 1, 17, 21, 9, 17, C.WOOD_D);
  vox.box(18, 10, 16, 22, 14, 20, C.WOOD); vox.box(17, 15, 15, 23, 15, 21, C.R_BROWN); vox.box(19, 16, 17, 21, 16, 19, C.R_BROWN);
  for (const [cx, cz, ch] of [[-30, 8, 5], [31, -14, 4], [-8, 26, 5], [12, 26, 4], [33, 4, 5], [-33, -10, 4], [4, 28, 3]]) { vox.box(cx, 1, cz, cx, ch, cz, C.CACTUS); if (ch > 3) { vox.set(cx + 1, 2, cz, C.CACTUS); vox.set(cx + 1, 3, cz, C.CACTUS); vox.set(cx - 1, 3, cz, C.CACTUS); vox.set(cx - 1, 4, cz, C.CACTUS); } }
  vox.ox = 0; vox.oz = 0;
}

// ---- EPCOT: Spaceship Earth (geodesic sphere on legs) + World Showcase pavilions
function icosphere(n) {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map((p) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; });
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((q) => q.map((i) => v[i]));
  const mid = (a, b) => { const m = [a[0] + b[0], a[1] + b[1], a[2] + b[2]], l = Math.hypot(m[0], m[1], m[2]); return [m[0] / l, m[1] / l, m[2] / l]; };
  for (let s = 0; s < n; s++) { const nf = []; for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); } f = nf; }
  const cr = (a, b) => { const m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(m[0], m[1], m[2]); return [m[0] / l, m[1] / l, m[2] / l]; };
  return f.map(([a, b, c]) => {
    const m = [a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]], l = Math.hypot(m[0], m[1], m[2]);
    return { c: [m[0] / l, m[1] / l, m[2] / l], e: [cr(a, b), cr(b, c), cr(c, a)], h: hash3(Math.round(a[0] * 997), Math.round(a[1] * 991), Math.round(a[2] * 983)) };
  });
}
function buildSpaceshipEarth() {
  vox.ox = -160; vox.oz = -225;
  const cy = 40, R = 30, tris = icosphere(3);
  for (let y = cy - R; y <= cy + R; y++) for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
    const d = Math.hypot(x + 0.5, y + 0.5 - cy, z + 0.5);
    if (d > R || d < R - 2.4) continue;
    const ux = (x + 0.5) / d, uy = (y + 0.5 - cy) / d, uz = (z + 0.5) / d;
    let best = 0, bd = -2;
    for (let k = 0; k < tris.length; k++) { const q = ux * tris[k].c[0] + uy * tris[k].c[1] + uz * tris[k].c[2]; if (q > bd) { bd = q; best = k; } }
    const T = tris[best];
    const ed = Math.min(Math.abs(ux * T.e[0][0] + uy * T.e[0][1] + uz * T.e[0][2]), Math.abs(ux * T.e[1][0] + uy * T.e[1][1] + uz * T.e[1][2]), Math.abs(ux * T.e[2][0] + uy * T.e[2][1] + uz * T.e[2][2]));
    vox.set(x, y, z, ed < 0.011 ? C.SE_LINE : (T.h < 0.34 ? C.SE_1 : T.h < 0.67 ? C.SE_2 : C.SE_3));
  }
  vox.ell(0, cy, 0, R - 2.3, R - 2.3, R - 2.3, C.SE_DARK);
  // legs: three pairs
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * TAU + 0.52;
    for (const off of [-0.2, 0.2]) {
      const a2 = a + off;
      vox.line(Math.cos(a2) * 29, 1, Math.sin(a2) * 29, Math.cos(a2) * 21, 19, Math.sin(a2) * 21, C.SE_LEG, 1);
      vox.line(Math.cos(a2) * 29 + 1, 1, Math.sin(a2) * 29, Math.cos(a2) * 21 + 1, 19, Math.sin(a2) * 21, C.SE_LEG, 1);
    }
  }
  vox.cyl(0, 0, 1, 7, 15, C.SE_BASE); vox.cyl(0, 0, 8, 9, 11, C.SE_DARK);
  vox.box(-3, 1, 14, 3, 5, 15, C.SE_DARK); vox.box(-5, 6, 13, 5, 6, 16, C.SE_1);
  // fountain with three pylons in front
  vox.ring(0, 40, 1, 1, 6.2, 7.6, C.SE_1); vox.cyl(0, 40, 0, 0, 6.2, C.POOL);
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 1.57; vox.box(Math.floor(Math.cos(a) * 3.4), 1, Math.floor(40 + Math.sin(a) * 3.4), Math.floor(Math.cos(a) * 3.4), 13, Math.floor(40 + Math.sin(a) * 3.4), C.GLASS); }
  vox.box(0, 1, 40, 0, 4, 40, C.FL_WHITE);
  vox.ox = 0; vox.oz = 0;
}
function pagoda() {
  for (let tier = 0; tier < 4; tier++) {
    const w = 6 - tier, y0 = 1 + tier * 5;
    vox.box(-w + 1, y0, -w + 1, w - 1, y0 + 3, w - 1, C.PAG_RED);
    for (let k = -w + 1; k <= w - 1; k += 2) { vox.set(k, y0 + 1, w - 1, C.PAG_W); vox.set(k, y0 + 1, -w + 1, C.PAG_W); vox.set(w - 1, y0 + 1, k, C.PAG_W); vox.set(-w + 1, y0 + 1, k, C.PAG_W); }
    vox.box(-w - 2, y0 + 4, -w - 2, w + 2, y0 + 4, w + 2, C.PAG_ROOF);
    vox.box(-w - 1, y0 + 5, -w - 1, w + 1, y0 + 5, w + 1, C.PAG_ROOF);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) vox.set(sx * (w + 2), y0 + 5, sz * (w + 2), C.PAG_ROOF);
  }
  vox.box(-1, 21, -1, 1, 23, 1, C.PAG_ROOF); vox.box(0, 24, 0, 0, 28, 0, C.GOLD);
}
function pyramid() {
  for (let s = 0; s < 5; s++) { const w = 8 - s * 1.5; vox.box(Math.ceil(-w), 1 + s * 2, Math.ceil(-w), Math.floor(w), 2 + s * 2, Math.floor(w), s % 2 ? C.PYR_D : C.PYR); }
  for (let s = 0; s < 5; s++) { const w = Math.floor(8 - s * 1.5); vox.box(-1, 1 + s * 2, w, 1, 2 + s * 2, w + 2, C.PAG_W); }
  vox.box(-2, 11, -2, 2, 13, 2, C.PYR_T); vox.box(-3, 14, -3, 3, 14, 3, C.PAG_ROOF); vox.box(-1, 12, 2, 1, 12, 2, C.IRON); vox.box(-1, 11, 3, 1, 11, 3, C.PAG_W);
}
function moorish() {
  vox.box(-7, 1, -2, 7, 12, 2, C.MOOR); vox.box(-8, 12, -3, 8, 12, 3, C.MOOR_W);
  for (let x = -7; x <= 7; x += 2) { vox.set(x, 13, 2, C.MOOR_W); vox.set(x, 13, -2, C.MOOR_W); }
  for (let x = -3; x <= 3; x++) { const top = 6 + Math.round(Math.sqrt(Math.max(0, 9 - x * x))); for (let y = 1; y <= top; y++) for (let z = -2; z <= 2; z++) vox.set(x, y, z, 0); }
  vox.box(-7, 10, 2, 7, 10, 2, C.MOOR_B); vox.box(-7, 10, -2, 7, 10, -2, C.MOOR_B);
  vox.box(9, 1, -2, 13, 18, 2, C.MOOR); vox.box(8, 19, -3, 14, 19, 3, C.MOOR_W); vox.box(10, 20, -1, 12, 22, 1, C.MOOR_B);
  vox.ell(11.5, 23.5, 0.5, 2.3, 2.3, 2.3, C.MOOR_G); vox.box(11, 26, 0, 11, 28, 0, C.GOLD);
  for (let y = 5; y <= 16; y += 4) vox.set(11, y, 2, C.MOOR_B);
}
function halfTimber(x, z, w, d, h, roofM) {
  vox.box(x - w, 1, z - d, x + w, h, z + d, C.HALF_W);
  for (let y = 1; y <= h; y += 3) { vox.box(x - w, y, z + d, x + w, y, z + d, C.TIMBER); vox.box(x - w, y, z - d, x + w, y, z - d, C.TIMBER); }
  for (let k = -w; k <= w; k += 3) { vox.box(x + k, 1, z + d, x + k, h, z + d, C.TIMBER); vox.box(x + k, 1, z - d, x + k, h, z - d, C.TIMBER); }
  for (let k = 0; k <= d + 1; k++) vox.box(x - w - 1, h + 1 + k, z - d - 1 + k, x + w + 1, h + 1 + k, z + d + 1 - k, roofM || C.R_BROWN);
  vox.box(x - 1, 1, z + d, x + 1, 3, z + d, C.WOOD_D); vox.set(x - w + 1, 5, z + d, C.WIN_G); vox.set(x + w - 1, 5, z + d, C.WIN_D);
}
function buildWorldShowcase() {
  vox.ox = -118; vox.oz = -268; pagoda(); vox.ox = 0; vox.oz = 0;
  vox.ox = -78; vox.oz = -238; pyramid(); vox.ox = 0; vox.oz = 0;
  vox.ox = -14; vox.oz = -240; moorish(); vox.ox = 0; vox.oz = 0;
  vox.ox = 26; vox.oz = -282;
  halfTimber(-6, -4, 4, 3, 7); halfTimber(5, -2, 4, 3, 9, C.R_RED); halfTimber(-1, 6, 3, 3, 6);
  vox.box(-12, 1, 2, -9, 16, 5, C.HALF_W); for (let y = 4; y <= 14; y += 4) vox.box(-12, y, 2, -9, y, 5, C.TIMBER);
  for (let k = 0; k < 3; k++) vox.box(-12 + k, 17 + k, 2 + k, -9 - k, 17 + k, 5 - k, C.R_RED);
  vox.set(-10, 13, 5, C.CLOCK); vox.set(-11, 13, 5, C.CLOCK);
  vox.ox = 0; vox.oz = 0;
  // two more tiny pavilions on the far shore: white dome + bell tower
  vox.ox = -96; vox.oz = -322;
  vox.box(-5, 1, -4, 5, 6, 4, C.PAG_W); vox.ell(0, 7, 0, 4.6, 4.2, 4.6, C.MOOR_B); vox.box(0, 12, 0, 0, 13, 0, C.GOLD);
  for (let x = -4; x <= 4; x += 2) vox.box(x, 2, 4, x, 4, 4, C.GLASS_D);
  vox.ox = 0; vox.oz = 0;
  vox.ox = -28; vox.oz = -324;
  vox.box(-3, 1, -3, 3, 14, 3, C.P_CREAM); for (let y = 4; y <= 12; y += 4) vox.box(-3, y, -3, 3, y, 3, C.PYR_D);
  vox.box(-4, 15, -4, 4, 15, 4, C.PAG_W); for (let k = 0; k < 3; k++) vox.box(-3 + k, 16 + k, -3 + k, 3 - k, 16 + k, 3 - k, C.R_TEAL);
  vox.ox = 0; vox.oz = 0;
}

// ---- Tree of Life: baobab trunk with carved animals, vast leaf dome
const CARVINGS = [
  ['...##......', '..####.....', '.######....', '.########..', '##########.', '###########', '.##########', '.##.##.##.#', '.##.##.##.#'],
  ['......##...', '.....##....', '....##.....', '....##.....', '...####....', '..######...', '..######...', '..##..##...', '..##..##...'],
  ['..###......', '.#####.....', '#######....', '.#####.##..', '..###..##..', '..###......', '.#####.....', '.##.##.....', '.##.##.....'],
  ['#....#....#', '##..###..##', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....'],
  ['....###....', '..#######..', '.#########.', '###########', '.#########.', '..##...##..', '..##...##..'],
  ['.....###...', '....#####..', '###########', '.##########', '.##########', '.##.##.##..', '.##.##.##..'],
  ['.##...##...', '.########..', '.########..', '..######...', '.#########.', '.#########.', '.##.##.##..', '.##.##.##..'],
];
function buildTreeOfLife() {
  vox.ox = -190; vox.oz = -30;
  const trunkR = (y) => 19 - 7 * (y / 50);
  for (let y = 1; y <= 51; y++) {
    for (let k = 0; k < 420; k++) {
      const a = k / 420 * TAU;
      const r = trunkR(y) + 1.2 * Math.sin(a * 23 + y * 0.13) + Math.pow(Math.max(0, Math.cos(a * 7 + 0.5)), 2) * 10 * Math.max(0, 1 - y / 10) + 0.9 * (hash2(k, y) - 0.5);
      for (let rr = Math.max(0, r - 2.4); rr <= r; rr += 0.6) {
        const x = Math.floor(Math.cos(a) * rr), z = Math.floor(Math.sin(a) * rr);
        vox.set(x, y, z, hash3(x, y, z) < 0.28 ? C.TOL_BARK_D : (hash3(x, y, z) > 0.9 ? C.TOL_BARK_L : C.TOL_BARK));
      }
    }
    vox.cyl(0, 0, y, y, trunkR(y) - 2, C.TOL_BARK);
  }
  // carved animal reliefs on the bark
  const place = [[1.15, 12, 0], [1.75, 28, 1], [2.3, 10, 2], [2.85, 26, 3], [3.4, 13, 4], [3.95, 30, 5], [4.5, 11, 6], [0.55, 27, 4], [5.1, 26, 1], [5.7, 12, 5], [1.45, 40, 6], [2.6, 41, 0], [3.7, 40, 3]];
  for (const [ang, y0, si] of place) {
    const sp = CARVINGS[si], h = sp.length, w = sp[0].length;
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      if (sp[py][px] !== '#') continue;
      const y = y0 + (h - 1 - py), a = ang + (px - w / 2) / trunkR(y);
      const r = trunkR(y) + 1.9;
      vox.set(Math.floor(Math.cos(a) * r), y, Math.floor(Math.sin(a) * r), C.TOL_BARK_L);
      vox.set(Math.floor(Math.cos(a) * (r - 1)), y, Math.floor(Math.sin(a) * (r - 1)), C.TOL_BARK_L);
    }
  }
  // limbs
  for (let k = 0; k < 11; k++) {
    const a = k / 11 * TAU + 0.3, a2 = a + 0.35 * (k % 2 ? 1 : -1);
    vox.line(Math.cos(a) * 7, 44, Math.sin(a) * 7, Math.cos(a2) * 33, 63, Math.sin(a2) * 33, C.TOL_BARK, 2);
    vox.line(Math.cos(a) * 9, 40, Math.sin(a) * 9, Math.cos(a2) * 24, 57, Math.sin(a2) * 24, C.TOL_BARK_D, 1);
  }
  // canopy
  const cyc = 74;
  for (let y = 49; y <= 99; y++) for (let z = -48; z <= 48; z++) for (let x = -48; x <= 48; x++) {
    const dx = x / 46, dy = (y - cyc) / 24, dz = z / 46, q = dx * dx + dy * dy + dz * dz;
    const n = vnoise3(x * 0.13 + 3, y * 0.13 + 7, z * 0.13 + 11), n2 = vnoise3(x * 0.37 + 1, y * 0.37 + 5, z * 0.37 + 9);
    const s = 1 + 0.3 * (n - 0.5) + 0.14 * (n2 - 0.5);
    if (q > s * s) continue;
    if (q > 0.72 * s * s && hash3(x, y, z) < 0.22) continue;
    const t = n2 * 0.6 + n * 0.4;
    vox.set(x, y, z, q > 0.6 * s * s ? (t < 0.3 ? C.LEAF_D : t < 0.52 ? C.LEAF : t < 0.72 ? C.LEAF_L : t < 0.88 ? C.LEAF_LL : C.LEAF_Y) : C.LEAF_D);
  }
  vox.ox = 0; vox.oz = 0;
}

// ---- savanna animals (quarter-turn rotation q)
function rot2(x, z, q) { return q === 0 ? [x, z] : q === 1 ? [-z, x] : q === 2 ? [-x, -z] : [z, -x]; }
function giraffe(px, pz, q) {
  vox.ox = px; vox.oz = pz;
  const put = (x, y, z, m) => { const [rx, rz] = rot2(x, z, q); vox.set(rx, y, rz, m); };
  for (let y = 4; y <= 6; y++) for (let x = 0; x <= 4; x++) for (let z = 0; z <= 1; z++) put(x, y, z, hash3(x + px, y, z + pz) < 0.4 ? C.GIRAFFE_S : C.GIRAFFE);
  for (const [lx, lz] of [[0, 0], [4, 0], [0, 1], [4, 1]]) for (let y = 1; y <= 3; y++) put(lx, y, lz, y === 1 ? C.GIRAFFE_S : C.GIRAFFE);
  for (let y = 7; y <= 11; y++) { put(4 + (y > 9 ? 1 : 0), y, 0, hash3(y, px, pz) < 0.4 ? C.GIRAFFE_S : C.GIRAFFE); put(4 + (y > 9 ? 1 : 0), y, 1, C.GIRAFFE); }
  put(6, 11, 0, C.GIRAFFE); put(7, 11, 0, C.GIRAFFE); put(6, 11, 1, C.GIRAFFE); put(7, 11, 1, C.GIRAFFE_S); put(6, 12, 0, C.GIRAFFE_S); put(6, 12, 1, C.GIRAFFE_S);
  put(-1, 5, 0, C.GIRAFFE_S); put(-1, 4, 0, C.GIRAFFE_S);
  vox.ox = 0; vox.oz = 0;
}
function elephant(px, pz, q) {
  vox.ox = px; vox.oz = pz;
  const put = (x, y, z, m) => { const [rx, rz] = rot2(x, z, q); vox.set(rx, y, rz, m); };
  for (let y = 3; y <= 7; y++) for (let x = 0; x <= 6; x++) for (let z = 0; z <= 3; z++) put(x, y, z, y === 7 && (x === 0 || x === 6) ? C.ELEPHANT_D : C.ELEPHANT);
  for (const [lx, lz] of [[0, 0], [1, 0], [5, 0], [6, 0], [0, 3], [1, 3], [5, 3], [6, 3]]) for (let y = 1; y <= 2; y++) put(lx, y, lz, C.ELEPHANT_D);
  for (let y = 4; y <= 8; y++) for (let x = 7; x <= 8; x++) for (let z = 0; z <= 3; z++) put(x, y, z, C.ELEPHANT);
  for (let y = 5; y <= 8; y++) for (let z = -1; z <= 4; z += 5) { put(7, y, z, C.ELEPHANT_D); put(6, y, z, C.ELEPHANT_D); }
  for (let y = 2; y <= 5; y++) put(9, y, 1, C.ELEPHANT); put(9, 1, 1, C.ELEPHANT); put(9, 2, 2, C.ELEPHANT);
  put(9, 4, 0, C.TUSK); put(9, 3, 0, C.TUSK); put(9, 4, 3, C.TUSK); put(9, 3, 3, C.TUSK);
  put(-1, 6, 1, C.ELEPHANT_D); put(-1, 5, 1, C.ELEPHANT_D);
  vox.ox = 0; vox.oz = 0;
}
function acacia(px, pz, h, r) {
  const y0 = topH[mi(px, pz)] || 1;
  vox.box(px, y0, pz, px, y0 + h - 1, pz, C.TRUNK);
  vox.set(px + 1, y0 + Math.floor(h / 2), pz, C.TRUNK);
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + px; vox.line(px, y0 + h - 1, pz, px + Math.cos(a) * r * 0.6, y0 + h + 1, pz + Math.sin(a) * r * 0.6, C.TRUNK); }
  for (let y = y0 + h + 1; y <= y0 + h + 2; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, z) / (r + 0.5 * Math.sin(Math.atan2(z, x) * 3 + px));
    if (d <= 1 && (y === y0 + h + 1 || d < 0.7)) vox.set(px + x, y, pz + z, hash3(px + x, y, pz + z) < 0.5 ? C.ACACIA_L : C.ACACIA_L2);
  }
}

// ---- Hollywood Tower Hotel
const TOWER = { x: 140, z: -235 };
function buildTower() {
  vox.ox = TOWER.x; vox.oz = TOWER.z;
  const T = C.TOL_TAN, T2 = C.TOL_TAN2, R = C.TOL_ROSE, R2 = C.TOL_ROSE2, Wn = C.TOL_WIN, S = C.TOL_SCAR;
  vox.box(-18, 1, -11, 18, 58, 9, T);
  for (let x = -18; x <= 18; x++) {
    const pier = ((x + 18) % 6 === 0) || x === 18;
    for (let y = 4; y <= 56; y++) { const m = pier ? (y % 12 === 0 ? R2 : R) : ((y % 4) >= 2 ? ((x * 7 + y * 3) % 11 === 0 ? C.WIN_G : Wn) : T2); vox.set(x, y, 9, m); vox.set(x, y, -11, m); }
  }
  for (let z = -11; z <= 9; z++) for (let y = 4; y <= 56; y++) { const pier = ((z + 11) % 5 === 0); const m = pier ? R : ((y % 4) >= 2 ? Wn : T2); vox.set(-18, y, z, m); vox.set(18, y, z, m); }
  vox.box(-19, 58, -12, 19, 58, 10, T2);
  vox.box(-12, 59, -9, 12, 70, 7, R);
  for (let x = -12; x <= 12; x++) for (let y = 61; y <= 68; y++) if ((x + 12) % 4 !== 0 && (y % 4) >= 2) { vox.set(x, y, 7, Wn); vox.set(x, y, -9, Wn); }
  vox.box(-13, 70, -10, 13, 70, 8, T2); vox.box(-9, 71, -7, 9, 73, 5, R2); vox.box(-5, 74, -5, 5, 75, 3, R);
  for (let k = 0; k < 3; k++) vox.box(-3 + k, 76 + k, -3 + k, 3 - k, 76 + k, 1 - k, C.TOL_ROOF);
  for (const [tx, tz] of [[-17, 8], [17, 8], [-17, -10], [17, -10]]) {
    vox.box(tx - 2, 59, tz - 2, tx + 2, 63, tz + 2, R);
    for (let k = 0; k < 3; k++) vox.box(tx - 2 + k, 64 + k, tz - 2 + k, tx + 2 - k, 64 + k, tz + 2 - k, C.TOL_ROOF);
  }
  // elevator shafts and the lightning scar
  for (const sx of [-5, 2]) vox.box(sx, 13, 9, sx + 3, 52, 9, S);
  for (let k = 0; k < 90; k++) {
    const y = 40 + Math.floor(hash2(k, 3) * 20), x = Math.round((hash2(k, 7) - 0.5) * 22 * (1 - Math.abs(y - 50) / 16));
    if (Math.abs(x) < 9 || y > 57) vox.set(x, y, 9, S);
  }
  vox.box(-1, 30, 9, 1, 58, 9, S);
  // entrance block
  vox.box(-13, 1, 10, 13, 11, 15, T2); vox.box(-14, 12, 9, 14, 12, 16, C.TOL_ROOF); vox.box(-11, 13, 11, 11, 13, 14, C.TOL_ROOF);
  for (let x = -11; x <= 11; x += 4) vox.box(x, 4, 15, x + 1, 8, 15, Wn);
  vox.box(-3, 1, 15, 3, 7, 15, C.IRON); vox.box(-4, 8, 15, 4, 8, 15, R);
  vox.ox = 0; vox.oz = 0;
}

// ---- Contemporary Resort: A-frame with the monorail through its atrium
const CONT = { x: 245, z: -40 };
function buildContemporary() {
  vox.ox = CONT.x; vox.oz = CONT.z;
  const Wc = C.CONT_W, G = C.CONT_G, GL = C.CONT_GL;
  const hw = (y) => 18 * (1 - y / 43);
  for (let y = 1; y <= 42; y++) {
    const z0 = Math.ceil(-hw(y)), z1 = Math.floor(hw(y));
    vox.box(-30, y, z0, 30, y, z1, Wc);
    if ((y % 5) >= 3 && y > 4 && y < 38) { vox.box(-30, y, z0, 30, y, z0, G); vox.box(-30, y, z1, 30, y, z1, G); }
  }
  for (let z = -17; z <= 17; z++) for (let y = 3; y <= 40; y++) if (Math.abs(z) <= hw(y) - 1 && (z % 4 !== 0) && (y % 5) >= 2) { vox.set(-30, y, z, y % 5 === 4 ? GL : G); vox.set(30, y, z, y % 5 === 4 ? GL : G); }
  for (let y = 1; y <= 30; y++) { const h = hw(y) - 2; vox.box(-10, y, Math.ceil(-h), 10, y, Math.floor(h), 0); }
  for (let y = 31; y <= 42; y++) { const h = hw(y); vox.box(-10, y, Math.ceil(-h), 10, y, Math.floor(h), GL); }
  for (let y = 12; y <= 22; y++) vox.box(-10, y, -18, 10, y, 18, 0);
  vox.box(-10, 11, -9, 10, 11, 9, C.CONT_B);            // station deck
  vox.box(-30, 1, -24, 30, 6, -19, Wc); vox.box(-30, 3, -24, 30, 4, -24, G); vox.box(-31, 7, -25, 31, 7, -18, Wc);
  for (let x = -20; x <= -8; x += 4) vox.box(x, 1, -24, x + 1, 5, -24, G);
  for (let x = -22; x <= -6; x++) for (let z = 23; z <= 33; z++) { vox.set(x, 0, z, C.POOL); if (inMap(x + CONT.x, z + CONT.z)) kind[mi(x + CONT.x, z + CONT.z)] = 11; }
  for (let x = -23; x <= -5; x++) { vox.set(x, 0, 22, C.PLAZA_D); vox.set(x, 0, 34, C.PLAZA_D); }
  for (let z = 22; z <= 34; z++) { vox.set(-23, 0, z, C.PLAZA_D); vox.set(-5, 0, z, C.PLAZA_D); }
  for (const [ux, uz, um] of [[-25, 26, C.FL_RED], [-18, 30, C.FL_YEL], [-11, 25, C.FL_BLUE]]) { vox.box(ux, 1, uz, ux, 3, uz, C.TRIM); vox.box(ux - 1, 4, uz - 1, ux + 1, 4, uz + 1, um); }
  vox.ox = 0; vox.oz = 0;
}

// ---- Skyliner: towers in the grid; cables + cabins are dynamic
const SKYLINES = [
  { a: [-126, -226], b: [140, -214], y: 34 },
  { a: [140, -214], b: [216, 0], y: 34 },
  { a: [-126, -226], b: [-192, -62], y: 34 },
];
function buildSkyliner() {
  for (const L of SKYLINES) {
    const len = Math.hypot(L.b[0] - L.a[0], L.b[1] - L.a[1]), n = Math.max(2, Math.round(len / 62));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = Math.round(lerp(L.a[0], L.b[0], t)), z = Math.round(lerp(L.a[1], L.b[1], t));
      const y0 = vox.get(x, 0, z) === 0 ? -4 : 1;
      vox.box(x - 1, y0, z - 1, x + 1, L.y - 2, z + 1, C.PYLON);
      vox.box(x - 3, L.y - 1, z - 3, x + 3, L.y - 1, z + 3, C.PYLON);
    }
  }
}
STEPS.push({ name: 'building the landmarks', fn: () => { buildSpaceMountain(); buildBigThunder(); buildSpaceshipEarth(); buildWorldShowcase(); buildTreeOfLife(); buildTower(); buildContemporary(); buildSkyliner(); } });
STEPS.push({ name: 'laying track and beam', fn: () => { buildRailroad(); buildMonorail(); } });
