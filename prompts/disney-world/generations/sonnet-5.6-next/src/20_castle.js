// ───────────────────────────── the castle ─────────────────────────────
const CS_S = 0.6; // castle voxel size
const FLAGS = [];

/** small fluttering pennant made of chained voxel segments (world position of pole top) */
function addFlag(x, y, z, color, size = 1) {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  const pole = prop(0.22 * size, (v) => { v.box(0, -9, 0, 1, 2, 1, 0xf3c455, M.GOLD); v.box(0, 2, 0, 1, 3, 1, 0xffe9a0, M.GOLD); }, { cast: false });
  root.add(pole);
  const segs = [];
  let parent = root;
  const heights = [8, 7, 5, 4, 2];
  heights.forEach((h, i) => {
    const seg = prop(0.22 * size, (v) => { v.box(0, -Math.ceil(h / 2) - 3, 0, 4, Math.floor(h / 2) - 3, 1, (xx) => (i === 0 && xx < 1 ? 0xffe08a : color)); }, { cast: false });
    seg.position.set(i === 0 ? 0.2 * size : 4 * 0.22 * size, 0, 0);
    parent.add(seg);
    parent = seg;
    segs.push(seg);
  });
  const phase = hash3(x * 7, y * 3, z * 5);
  onFrame((t) => {
    segs.forEach((s, i) => { s.rotation.y = (i === 0 ? 0.25 : 0) + 0.34 * Math.sin(TAU * ((t / T_LOOP) * 14 + phase) - i * 1.25); });
  });
  scene.add(root);
  return root;
}

function buildCastle() {
  const v = new Vox(CS_S);
  const OX = CASTLE.x, OZ = CASTLE.z;
  const W = (x, y, z) => [OX + x * CS_S, y * CS_S, OZ + z * CS_S];
  const light = (x, y, z, col, r, k) => addLight(...W(x, y, z), col, r, k);

  const STONE = 0xd5c8b4, CREAM = 0xf3e7d1, WHITE = 0xfbf4e8, TRIM = 0xfffbf2, ROSE = 0xe9cdb9;
  const GOLD = 0xf6c04e, BLUE = 0x2d55c6, BLUE_D = 0x2040a2, BLUE_L = 0x5a8aea;
  const LIT = 0xffc766, LIT2 = 0xffb04a, DARK = 0x2c3766;

  // stone with courses: darker mortar line every few voxels, block-to-block variation
  const masonry = (base, course = 5) => (x, y, z) => {
    const row = Math.floor(y / course);
    const blk = Math.floor((x + z + (row & 1) * 3) / 6);
    let c = shade(base, 0.955 + hash3(blk, row, 3) * 0.085);
    if (((y % course) + course) % course === 0) c = shade(c, 0.9);
    return jit(c, 0.045, x, y, z);
  };
  const roofCol = (cx, cz) => (x, y, z) => {
    const a = Math.atan2(z + 0.5 - cz, x + 0.5 - cx);
    const rib = Math.abs(fract((a / TAU) * 8 + 0.03) - 0.5) > 0.43;
    let c = rib ? BLUE_L : (y % 4 === 0 ? BLUE_D : BLUE);
    return jit(c, 0.09, x, y, z);
  };
  const slopeCol = (x, y, z) => jit(y % 3 === 0 ? BLUE_D : BLUE, 0.09, x, y, z);

  // arched window on a flat face. axis: 'z' (face looks +z) or 'x'; dir: outward sign
  const win = (axis, plane, c, y0, w, h, lit, dir = 1, frame = true) => {
    const r = w / 2;
    for (let y = y0 - 1; y <= y0 + h; y++)
      for (let u = Math.floor(c - r - 1); u <= Math.ceil(c + r); u++) {
        const du = u + 0.5 - c, top = y0 + h - r;
        const inside = Math.abs(du) < r && y >= y0 && (y < top || du * du + (y + 0.5 - top) ** 2 < r * r);
        const near = Math.abs(du) < r + 1 && y >= y0 - 1 && (y < top || du * du + (y + 0.5 - top) ** 2 < (r + 1) * (r + 1));
        const put = (pl, col, m) => (axis === 'z' ? v.set(u, y, pl, col, m) : v.set(pl, y, u, col, m));
        if (inside) {
          const mullion = w >= 3 && (Math.abs(du) < 0.6 || y === y0 + (h >> 1));
          if (lit) put(plane, mullion ? 0xd89a50 : (y > y0 + h * 0.6 ? LIT : LIT2), mullion ? M.MATTE : M.WINDOW);
          else put(plane, mullion ? 0x8a90b4 : DARK, mullion ? M.MATTE : M.GLASS);
        } else if (near && frame) {
          put(plane, y >= y0 + h - 1 ? GOLD : TRIM, y >= y0 + h - 1 ? M.GOLD : 0);
          if (y === y0 - 1) put(plane + dir, TRIM, 0);
        }
      }
  };
  // narrow windows wrapped around a round tower
  const ringWins = (cx, cz, r, y, h, n, litP, off = 0) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + off + Math.PI / 2;
      const px = Math.floor(cx + Math.cos(a) * (r - 0.35)), pz = Math.floor(cz + Math.sin(a) * (r - 0.35));
      const lit = hash3(px, y, pz) < litP;
      for (let j = 0; j < h; j++) v.paint(px, y + j, pz, lit ? LIT : DARK, lit ? M.WINDOW : M.GLASS);
      v.paint(px, y + h, pz, TRIM);
      const ox = Math.floor(cx + Math.cos(a) * (r + 0.55)), oz = Math.floor(cz + Math.sin(a) * (r + 0.55));
      v.set(ox, y - 1, oz, TRIM);
    }
  };
  const merlons = (cx, cz, r, y, h, col = TRIM) => {
    const n = Math.max(8, Math.round((TAU * r) / 3.6));
    v.cyl(cx, cz, y, y + h, r, (x, yy, z) => {
      const a = Math.atan2(z + 0.5 - cz, x + 0.5 - cx);
      return fract((a / TAU) * n) < 0.55 || yy === y ? jit(col, 0.04, x, yy, z) : null;
    }, 0, r - 1.35);
  };
  const finial = (cx, cz, y, len) => {
    v.cyl(cx, cz, y - 1, y + 1, 1.25, GOLD, M.GOLD);
    v.ellipsoid(cx, y + 2.2, cz, 1.5, 1.6, 1.5, GOLD, M.GOLD);
    const ix = Math.floor(cx), iz = Math.floor(cz);
    const L = Math.max(2, len - 2);
    v.box(ix, y + 3, iz, ix + 1, y + 3 + L, iz + 1, 0xffd56a, M.GOLD);
    if (len >= 12) { v.set(ix, y + 3 + L, iz, 0xfff2b8, M.LAMP); for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) v.set(ix + ax, y + 1 + L, iz + az, 0xffe9a0, M.GOLD); }
  };
  // conical blue spire with flared eave, gold ring and finial
  const spire = (cx, cz, r, y, h, fin = 5) => {
    v.cyl(cx, cz, y - 1, y, r + 0.9, GOLD, M.GOLD);
    v.cyl(cx, cz, y, y + 2, r + 0.75, roofCol(cx, cz));
    const n = h - 2;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const rr = Math.max(0.72, r * Math.pow(1 - t, 1.12) + 0.28);
      v.cyl(cx, cz, y + 2 + i, y + 3 + i, rr, roofCol(cx, cz));
    }
    finial(cx, cz, y + h, fin);
  };
  /** slender corbelled turret */
  const turret = (cx, cz, r, yc, yt, coneH, o = {}) => {
    const col = o.col ?? masonry(o.base ?? WHITE, 6);
    const drop = Math.round(r * 2.4);
    if (!o.noCorbel) {
      for (let i = 0; i < drop; i++) {
        const t = i / drop;
        v.cyl(cx, cz, yc - drop + i, yc - drop + i + 1, Math.max(0.75, r * (0.25 + 0.75 * t * t)), i % 3 === 0 ? ROSE : CREAM);
      }
      v.cyl(cx, cz, yc - 1, yc, r + 0.65, GOLD, M.GOLD);
    }
    v.cyl(cx, cz, yc, yt, r, col);
    const levels = Math.max(1, Math.floor((yt - yc - 6) / 13));
    for (let l = 0; l < levels; l++) ringWins(cx, cz, r, yt - 11 - l * 13, r > 3.2 ? 5 : 4, r > 3.5 ? 8 : 6, 0.55, l * 0.4);
    v.cyl(cx, cz, yt - 4, yt - 3, r + 0.5, ROSE);
    v.cyl(cx, cz, yt - 2, yt - 1, r + 0.7, TRIM);
    v.cyl(cx, cz, yt - 1, yt, r + 1.2, TRIM);
    if (r >= 3.4) merlons(cx, cz, r + 1.25, yt, 2);
    spire(cx, cz, r + 0.55, yt, coneH, o.fin ?? 4);
  };

  // ── plinth and garden terrace ──
  const plinthIn = (x, z, g) => {
    const dx = (x + 0.5) / (53 + g), dz = (z + 0.5 + 1) / (34.5 + g);
    return Math.pow(Math.abs(dx), 3.2) + Math.pow(Math.abs(dz), 3.2) <= 1;
  };
  for (let z = -40; z < 40; z++)
    for (let x = -60; x < 60; x++) {
      if (plinthIn(x, z, 1.4)) v.box(x, -3, z, x + 1, 2, z + 1, masonry(0xa89c8c, 2));
      if (plinthIn(x, z, 0)) v.box(x, 2, z, x + 1, 6, z + 1, masonry(0xbdb09c, 2));
      if (plinthIn(x, z, 0) && !plinthIn(x, z, -1.2)) { v.set(x, 6, z, STONE); if (((x + z) & 3) < 2) v.set(x, 7, z, TRIM); }
      else if (plinthIn(x, z, -1.2)) v.set(x, 5, z, jit(hash3(x, 1, z) < 0.12 ? 0xe65a8a : hash3(x, 2, z) < 0.5 ? 0x3f8a33 : 0x56a13c, 0.14, x, 0, z));
    }

  // ── main keep ──
  v.box(-31, 6, -23, 31, 15, 19, masonry(STONE, 3));
  v.box(-30, 15, -22, 30, 50, 18, masonry(CREAM, 5));
  v.box(-31, 33, -23, 31, 34, 19, ROSE);
  v.box(-31, 48, -23, 31, 49, 19, GOLD, M.GOLD);
  v.box(-32, 49, -24, 32, 51, 20, TRIM);
  for (let x = -32; x < 32; x++) if ((x & 3) < 2) { v.box(x, 51, 19, x + 1, 54, 20, TRIM); v.box(x, 51, -24, x + 1, 54, -23, TRIM); }
  for (let z = -24; z < 20; z++) if ((z & 3) < 2) { v.box(-32, 51, z, -31, 54, z + 1, TRIM); v.box(31, 51, z, 32, 54, z + 1, TRIM); }
  for (const s of [-1, 1]) {
    const face = s > 0 ? 29 : -30;
    for (const z of [-17, -9, -1, 7]) { win('x', face, z + 0.5, 20, 3, 9, hash3(z, s, 1) < 0.55, s); win('x', face, z + 0.5, 37, 3, 8, hash3(z, s, 2) < 0.45, s); }
  }
  for (const x of [-27.5, 27.5]) { win('z', 17, x, 20, 3, 8, true); win('z', 17, x, 37, 3, 8, false); }

  // ── side wings ──
  const wing = (x0, x1, top, s) => {
    v.box(x0, 6, -15, x1, 14, 13, masonry(STONE, 3));
    v.box(x0, 14, -14, x1, top, 12, masonry(CREAM, 5));
    v.box(x0 - 1, top - 2, -15, x1 + 1, top - 1, 13, GOLD, M.GOLD);
    v.box(x0 - 1, top - 1, -15, x1 + 1, top + 1, 13, TRIM);
    v.gable(x0, top + 1, -13, x1, 11, 17, 'x', slopeCol, 0, masonry(WHITE, 5));
    v.box(x0, top + 17, -2, x1, top + 19, 0, GOLD, M.GOLD);
    for (let x = x0 + 4; x < x1 - 2; x += 6) {
      win('z', 11, x + 0.5, 18, 3, 8, hash3(x, s, 5) < 0.6);
      if (top > 31) win('z', 11, x + 0.5, 30, 3, 6, hash3(x, s, 6) < 0.4);
    }
    // dormers
    const mid = Math.round((x0 + x1) / 2);
    v.box(mid - 3, top + 1, 6, mid + 3, top + 9, 13, WHITE);
    win('z', 12, mid, top + 2, 3, 6, true);
    v.gable(mid - 4, top + 9, 5, mid + 4, 14, 8, 'z', slopeCol, 0, WHITE);
    finial(mid, 13.5, top + 16, 3);
  };
  wing(-48, -30, 35, -1);
  wing(30, 48, 31, 1);

  // ── corner towers ──
  const bigTower = (cx, cz, r, top, coneH) => {
    v.cyl(cx, cz, 6, 15, r + 1, masonry(STONE, 3));
    v.cyl(cx, cz, 15, top, r, masonry(CREAM, 5));
    v.cyl(cx, cz, 15, 16, r + 0.8, TRIM);
    for (let y = 20; y < top - 12; y += 12) ringWins(cx, cz, r, y, 5, 8, 0.5, (y % 24) * 0.05);
    v.cyl(cx, cz, top - 7, top - 6, r + 0.6, ROSE);
    v.cyl(cx, cz, top - 2, top - 1, r + 0.9, GOLD, M.GOLD);
    v.cyl(cx, cz, top - 1, top + 1, r + 1.6, TRIM);
    merlons(cx, cz, r + 1.6, top + 1, 3);
    v.cyl(cx, cz, top + 1, top + 6, r - 0.9, masonry(WHITE, 4));
    ringWins(cx, cz, r - 0.9, top + 1, 3, 8, 0.7);
    spire(cx, cz, r + 0.2, top + 6, coneH, 6);
  };
  bigTower(-48, 11, 7.2, 46, 32);
  bigTower(48, 11, 6.6, 42, 28);
  bigTower(-45, -15, 6.2, 58, 32);
  bigTower(46, -13, 5.8, 52, 30);

  // ── upper keep ──
  v.box(-19, 49, -19, 19, 78, 9, masonry(WHITE, 5));
  v.box(-20, 63, -20, 20, 64, 10, ROSE);
  v.box(-20, 76, -20, 20, 77, 10, GOLD, M.GOLD);
  v.box(-21, 77, -21, 21, 79, 11, TRIM);
  for (const x of [-14.5, -8.5, 8.5, 14.5]) { win('z', 8, x, 54, 3, 8, hash3(x * 2, 3, 3) < 0.7); win('z', 8, x, 66, 3, 8, hash3(x * 2, 4, 3) < 0.5); }
  win('z', 8, 0, 56, 5, 16, true);
  for (const s of [-1, 1]) for (const z of [-13, -6, 1]) win('x', s > 0 ? 18 : -19, z + 0.5, 56, 3, 12, hash3(z, s, 9) < 0.5, s);
  v.hip(-20, 79, -20, 20, 10, 22, slopeCol, 0, 8);
  v.gable(-9, 79, -4, 9, 11, 20, 'z', slopeCol, 0, masonry(WHITE, 5));
  win('z', 10, 0, 81, 5, 9, true);
  for (let i = 0; i < 20; i++) { const w = Math.round(9 * (1 - i / 20)); v.set(-w, 79 + i, 11, GOLD, M.GOLD); v.set(w - 1, 79 + i, 11, GOLD, M.GOLD); }
  finial(0, 10.5, 99, 6);

  // ── front gatehouse ──
  v.box(-15, 6, 16, 15, 15, 33, masonry(STONE, 3));
  v.box(-14, 15, 16, 14, 52, 32, masonry(CREAM, 5));
  v.box(-15, 49, 16, 15, 50, 33, GOLD, M.GOLD);
  v.box(-16, 50, 15, 16, 52, 34, TRIM);
  // steep front gable
  v.gable(-14, 52, 12, 14, 33, 26, 'z', slopeCol, 0, null);
  for (let i = 0; i < 24; i++) {
    const w = Math.round(13 * (1 - i / 24));
    if (w > 1) v.box(-w + 1, 52 + i, 32, w - 1, 53 + i, 33, masonry(WHITE, 4));
    v.box(-w - 1, 52 + i, 33, -w + 1, 53 + i, 34, GOLD, M.GOLD);
    v.box(w - 1, 52 + i, 33, w + 1, 53 + i, 34, GOLD, M.GOLD);
  }
  finial(0, 32.5, 78, 8);
  win('z', 32, -4.5, 54, 3, 9, true); win('z', 32, 4.5, 54, 3, 9, true); win('z', 32, 0, 62, 3, 8, false);
  for (const s of [-13, 13]) turret(s, 31.5, 2.3, 44, 62, 18, { fin: 3 });

  // rose window above the arch
  for (let y = 33; y <= 49; y++)
    for (let x = -9; x <= 8; x++) {
      const dx = x + 0.5, dy = y + 0.5 - 41.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (d < 6.1) {
        const spoke = d > 1.6 && Math.abs(fract((a / TAU) * 8) - 0.5) > 0.38;
        if (d < 1.6) v.set(x, y, 31, 0xfff1c4, M.LAMP);
        else if (spoke || Math.abs(d - 4.1) < 0.5) v.set(x, y, 31, GOLD, M.GOLD);
        else v.set(x, y, 31, [0x6fa8ff, 0xff9ac0, 0xffd36a, 0x9be0d0][((a / TAU + 1) * 8 | 0) % 4], M.WINDOW);
      } else if (d < 7.6) { v.set(x, y, 31, TRIM); v.set(x, y, 32, d < 6.9 ? GOLD : TRIM, d < 6.9 ? M.GOLD : 0); }
    }

  // arched passage with a warm glowing interior
  const archIn = (x, y, hw, spring) => Math.abs(x + 0.5) < hw && y >= 6 && (y < spring || (x + 0.5) ** 2 + (y + 0.5 - spring) ** 2 < hw * hw);
  for (let y = 6; y < 36; y++)
    for (let x = -11; x < 11; x++) {
      if (archIn(x, y, 7.2, 21)) {
        for (let z = 8; z < 36; z++) v.del(x, y, z);
        v.set(x, y, 8, jit(y < 14 ? 0xff9c40 : 0xffc878, 0.2, x, y, 1), M.SOFT);
      } else if (archIn(x, y, 9.8, 21)) {
        v.set(x, y, 32, archIn(x, y, 8.3, 21) ? GOLD : TRIM, archIn(x, y, 8.3, 21) ? M.GOLD : 0);
        if (!archIn(x, y, 8.8, 21)) v.set(x, y, 33, WHITE);
      }
    }
  for (let z = 10; z < 32; z += 5) for (const x of [-6, 5]) { v.set(x, 16, z, 0xffe2a0, M.LAMP); }
  for (let z = 6; z < 34; z++) for (let x = -7; x < 7; x++) v.set(x, 5, z, jit(((x + z) & 1) ? 0xd9a77c : 0xc99870, 0.1, x, 5, z));
  // raised portcullis teeth
  for (let x = -6; x < 7; x += 2) v.box(x, 24, 30, x + 1, 28, 31, 0x4a3a30);
  for (const y of [25]) v.box(-6, y, 30, 6, y + 1, 31, 0x4a3a30);

  // flanking gate towers
  for (const s of [-1, 1]) {
    const cx = s * 20.5, cz = 26;
    v.cyl(cx, cz, 6, 15, 9.4, masonry(STONE, 3));
    v.cyl(cx, cz, 15, 56, 8.4, masonry(CREAM, 5));
    v.cyl(cx, cz, 15, 16, 9.2, TRIM);
    v.cyl(cx, cz, 33, 34, 8.9, ROSE);
    for (const y of [20, 38]) ringWins(cx, cz, 8.4, y, 7, 10, 0.55, y * 0.07);
    for (let i = 0; i < 4; i++) v.cyl(cx, cz, 53 + i, 54 + i, 8.6 + i * 0.65, i === 3 ? TRIM : i & 1 ? CREAM : ROSE);
    v.cyl(cx, cz, 57, 59, 10.9, TRIM);
    v.cyl(cx, cz, 56, 57, 10.5, GOLD, M.GOLD);
    merlons(cx, cz, 10.9, 59, 4);
    v.cyl(cx, cz, 59, 72, 7.2, masonry(WHITE, 5));
    ringWins(cx, cz, 7.2, 62, 6, 10, 0.7);
    v.cyl(cx, cz, 71, 73, 8.3, TRIM);
    spire(cx, cz, 8.4, 73, 38, 7);
    // little roof dormers
    const dx = cx, dz = cz + 6;
    v.box(Math.floor(dx) - 2, 76, dz - 1, Math.floor(dx) + 2, 81, dz + 3, WHITE);
    v.set(Math.floor(dx) - 1, 78, dz + 2, LIT, M.WINDOW); v.set(Math.floor(dx), 78, dz + 2, LIT, M.WINDOW);
    v.gable(Math.floor(dx) - 3, 81, dz - 2, Math.floor(dx) + 3, dz + 4, 5, 'z', GOLD, M.GOLD);
  }

  // ── great central tower ──
  const gx = 3, gz = -8;
  v.cyl(gx, gz, 49, 114, 10.2, masonry(WHITE, 5));
  for (const y of [82, 96]) ringWins(gx, gz, 10.2, y, 8, 12, 0.6, y * 0.03);
  v.cyl(gx, gz, 93, 94, 10.8, ROSE);
  for (let i = 0; i < 5; i++) v.cyl(gx, gz, 107 + i, 108 + i, 10.4 + i * 0.8, i & 1 ? CREAM : ROSE);
  v.cyl(gx, gz, 111, 112, 13.2, GOLD, M.GOLD);
  v.cyl(gx, gz, 112, 114, 13.9, TRIM);
  merlons(gx, gz, 13.9, 114, 4);
  v.cyl(gx, gz, 114, 136, 8.0, masonry(WHITE, 5));
  ringWins(gx, gz, 8.0, 118, 9, 10, 0.85);
  v.cyl(gx, gz, 130, 131, 8.5, GOLD, M.GOLD);
  v.cyl(gx, gz, 134, 137, 9.6, TRIM);
  merlons(gx, gz, 9.7, 137, 2, GOLD);
  spire(gx, gz, 9.2, 137, 56, 12);
  // gablets around the foot of the great spire
  for (const [ax, az] of [[0, 1], [1, 0], [-1, 0]]) {
    const px = gx + ax * 8.2, pz = gz + az * 8.2;
    v.box(Math.round(px - 2), 138, Math.round(pz - 2), Math.round(px + 2), 146, Math.round(pz + 2), WHITE);
    v.set(Math.floor(px + ax * 1.5), 142, Math.floor(pz + az * 1.5), LIT, M.WINDOW);
    v.set(Math.floor(px + ax * 1.5), 143, Math.floor(pz + az * 1.5), LIT, M.WINDOW);
    for (let i = 0; i < 6; i++) { const w = 3 - i * 0.5; v.box(Math.round(px - w), 146 + i, Math.round(pz - w), Math.round(px + w), 147 + i, Math.round(pz + w), GOLD, M.GOLD); }
  }
  for (let k = 0; k < 4; k++) {
    const a = k * (TAU / 4) + 0.65;
    turret(gx + Math.cos(a) * 10.8, gz + Math.sin(a) * 10.8, 2.7, 118, 142 + (k % 2) * 5, 24, { fin: 4 });
  }

  // ── the cluster of slender turrets ──
  turret(-17, 8, 4.5, 56, 100, 38);
  turret(16.5, 9, 3.7, 58, 90, 30);
  turret(-9, -13, 4.2, 74, 130, 42, { fin: 6 });
  turret(17, -15, 5.2, 62, 113, 40, { fin: 6 });
  turret(-25, -11, 5.6, 46, 91, 40, { base: CREAM, fin: 6 });
  turret(26, -3, 3.6, 46, 82, 28);
  turret(-8, 7, 2.6, 78, 108, 26);
  turret(12.5, 0, 2.6, 82, 121, 28);
  turret(-14, -5, 3.0, 76, 114, 30);
  turret(-35, 13, 3.8, 28, 62, 26, { base: CREAM });
  turret(35, 13, 3.8, 28, 58, 24, { base: CREAM });
  turret(-38, -6, 3.0, 36, 76, 26);
  turret(38.5, -8, 3.4, 36, 81, 30);
  turret(-27, 15, 2.5, 34, 58, 20);
  turret(8, -19, 3.0, 76, 104, 30);

  // ── gardens at the foot ──
  const rng = makeRng(301);
  for (let i = 0; i < 70; i++) {
    const a = rng.range(0, TAU);
    const x = Math.cos(a) * rng.range(46, 51), z = Math.sin(a) * rng.range(28.5, 32.5) - 1;
    if (Math.abs(x) < 14 && z > 0) continue;
    const r = rng.range(1.6, 3.2);
    v.ellipsoid(x, 6.5 + r * 0.5, z, r, r * rng.range(0.9, 1.8), r, PAL([0x2f7a34, 0x3f8f37, 0x2a6b38], 0.18), M.FOLIAGE, 0.5, 0.7);
  }

  // ── bridge over the moat ──
  for (let z = 33; z < 56; z++) {
    const rise = Math.round(Math.max(0, Math.sin(((z - 33) / 23) * Math.PI)) * 2);
    const deck = Math.round(lerp(6, 1, smooth(36, 52, z))) ;
    const top = Math.max(1, deck);
    for (let x = -10; x < 10; x++) {
      const under = -3;
      const pier = ((z - 35) % 8 + 8) % 8 < 2;
      const archTop = pier ? under : top - 2 - (Math.abs((((z - 35) % 8) + 8) % 8 - 5) > 1.5 ? 1 : 0);
      for (let y = under; y < top; y++) {
        if (!pier && y < archTop && Math.abs(x + 0.5) < 9) continue;
        v.set(x, y, z, y === top - 1 ? jit(((x + z) & 1) ? 0xd9b49a : 0xcda489, 0.08, x, y, z) : jit(STONE, 0.1, x, y, z));
      }
    }
    for (const x of [-10, 9]) {
      v.box(x, top, z, x + 1, top + 2, z + 1, jit(TRIM, 0.05, x, 0, z));
      if (z % 6 === 0) {
        v.box(x, top + 2, z, x + 1, top + 6, z + 1, 0x3a3040);
        v.set(x, top + 6, z, 0xffd98a, M.LAMP);
        light(x + 0.5, top + 7, z + 0.5, 0xffb858, 5.5, 0.9);
      }
    }
    void rise;
  }

  // ── glow ──
  for (const s of [-1, 1]) {
    light(s * 13, 9, 40, 0xffa64d, 17, 0.95);
    light(s * 33, 9, 35, 0xff7fc2, 19, 0.8);
    light(s * 58, 9, 12, 0x8f78ff, 18, 0.75);
    light(s * 28, 56, 24, 0xffc27a, 11, 0.65);
  }
  light(0, 16, 22, 0xffb050, 14, 1.35);
  light(0, 41, 36, 0xffd9a0, 8, 0.7);
  light(3, 118, 6, 0xffc98a, 13, 0.55);
  light(-24, 92, 6, 0xbfa0ff, 13, 0.4);
  light(24, 92, 6, 0xffa8c8, 13, 0.4);

  addStatic(v, [OX, 0, OZ], 0, { aoStrength: 0.95 });

  // pennants
  const F = (x, y, z, c, s) => addFlag(...W(x, y, z), c, s);
  F(gx + 0.5, 137 + 56 + 15, gz + 0.5, 0xe8335c, 1.25);
  F(-20.5, 73 + 38 + 10, 26.5, 0xffd23e, 1.0);
  F(20.5, 73 + 38 + 10, 26.5, 0xffd23e, 1.0);
  F(-47.5, 52 + 32 + 9, 11.5, 0xe8335c, 0.85);
  F(48.5, 48 + 28 + 9, 11.5, 0x4fc3ff, 0.85);
  F(-8.5, 130 + 42 + 9, -12.5, 0x4fc3ff, 0.9);
  F(17.5, 113 + 40 + 9, -14.5, 0xffd23e, 0.9);
  F(-24.5, 91 + 40 + 9, -10.5, 0xe8335c, 0.9);
}
BUILDERS.push(['castle', buildCastle]);
