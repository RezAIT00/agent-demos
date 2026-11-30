// ───────────────────────────── Florida greenery & theme-park gardens ─────────────────────────────
const FS = 0.7; // flora voxel size

// areas where only low planting is allowed so landmarks stay readable from the camera
const LOW_ZONES = [
  { x: 0, z: 14, rx: 34, rz: 26 },      // castle approach and hub
  { x: -76, z: -63, rx: 24, rz: 14 },   // Tree of Life carvings
  { x: -124, z: -6, rx: 19, rz: 18 },   // tower entrance
  { x: 126, z: -50, rx: 36, rz: 36 },   // World Showcase
  { x: 78, z: -54, rx: 22, rz: 15 },    // Spaceship Earth front
  { x: 66, z: 18, rx: 22, rz: 13 },     // Space Mountain front
  { x: 82, z: 108, rx: 20, rz: 11 },    // Contemporary front
  { x: -82, z: 33, rx: 22, rz: 8 },     // Big Thunder front
  { x: 0, z: 108, rx: 40, rz: 10 },     // station front
  { x: -94, z: -88, rx: 50, rz: 38 },   // savanna
];
const inLow = (x, z, r = 0) => LOW_ZONES.some((L) => ((x - L.x) / (L.rx + r)) ** 2 + ((z - L.z) / (L.rz + r)) ** 2 < 1);

function buildFlora() {
  const v = new Vox(FS);
  const rng = makeRng(900);
  const U = 1 / FS;
  const gy = (x, z) => Math.round(groundY(x, z) * U);

  const palm = (wx, wz, h, royal = false) => {
    const x = wx * U, z = wz * U, y0 = gy(wx, wz) - 1;
    const H = h * U;
    const lean = royal ? 0 : rng.range(0.6, 2.6), la = rng.range(0, TAU);
    let tx = x, tz = z;
    for (let i = 0; i <= H; i++) {
      const k = i / H;
      tx = x + Math.cos(la) * lean * k * k * 2.2; tz = z + Math.sin(la) * lean * k * k * 2.2;
      const ring = royal ? (k > 0.82 ? 0x6aa83e : (i % 3 ? 0xcfc6b4 : 0xb6ad9c)) : (i % 2 ? 0x9a7248 : 0x80592f);
      v.put(Math.floor(tx), y0 + i, Math.floor(tz), jit(ring, 0.1, i, wx | 0, wz | 0));
      if (i < H * 0.18 || (royal && i < H * 0.4)) { v.set(Math.floor(tx) + 1, y0 + i, Math.floor(tz), jit(ring, 0.1, i, 2, 1)); v.set(Math.floor(tx), y0 + i, Math.floor(tz) + 1, jit(ring, 0.1, i, 3, 1)); }
    }
    const ty = y0 + H;
    const green = rng.pick([0x2f8f38, 0x43a23a, 0x5ab238, 0x2e7d33]);
    const nf = royal ? 9 : rng.int(7, 9);
    const off = rng.range(0, TAU);
    for (let f = 0; f < nf; f++) {
      const a = off + (f / nf) * TAU + rng.range(-0.2, 0.2);
      const len = rng.range(5.6, 8.2), lift = rng.range(1.4, 3.6), droop = rng.range(3.6, 6.4);
      const dx = Math.cos(a), dz = Math.sin(a);
      const tint = f % 2 ? shade(green, 1.14) : green;
      for (let s = 0; s <= 1.001; s += 0.09) {
        const px = tx + 0.5 + dx * len * s, pz = tz + 0.5 + dz * len * s, py = ty + lift * s * 2 - droop * s * s;
        v.dot(px, py, pz, jit(tint, 0.14, f, s * 40, 1), M.FOLIAGE);
        const wide = s > 0.12 && s < 0.86;
        if (wide) {
          v.dot(px - dz * 1.05, py - 0.55, pz + dx * 1.05, jit(shade(tint, 0.86), 0.14, f, s * 40, 2), M.FOLIAGE);
          v.dot(px + dz * 1.05, py - 0.55, pz - dx * 1.05, jit(shade(tint, 0.86), 0.14, f, s * 40, 3), M.FOLIAGE);
        }
      }
    }
    v.ellipsoid(tx + 0.5, ty, tz + 0.5, 1.5, 1.2, 1.5, jit(shade(green, 0.85), 0.1, 1, 2, 3), M.FOLIAGE);
    if (!royal) for (let c = 0; c < 3; c++) v.dot(tx + Math.cos(c * 2.1) * 1.3, ty - 1, tz + Math.sin(c * 2.1) * 1.3, 0x8a5a22);
  };

  const oak = (wx, wz, r) => {
    const x = wx * U, z = wz * U, y0 = gy(wx, wz) - 1, R = r * U;
    const th = Math.round(R * 0.75);
    v.capsule([x, y0, z], [x + rng.range(-1, 1), y0 + th, z + rng.range(-1, 1)], 1.45, 1.05, J(0x6b4a30, 0.16));
    const base = rng.pick([0x3f7a2a, 0x4d8a2e, 0x357030, 0x5a8f2c]);
    const lobes = [[0, 0.35, 0, 0.82]];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + rng.range(-0.4, 0.4); lobes.push([Math.cos(a) * 0.58, rng.range(0, 0.3), Math.sin(a) * 0.58, rng.range(0.52, 0.66)]); }
    for (const [lx, ly, lz, lr] of lobes) {
      const cx = x + lx * R, cy = y0 + th + ly * R + 1, cz = z + lz * R;
      v.capsule([x, y0 + th - 2, z], [cx, cy - 1, cz], 0.8, 0.6, J(0x6b4a30, 0.16));
      v.ellipsoid(cx, cy + 0.8, cz, R * lr, R * lr * 0.62, R * lr, (a, b, c) => {
        const up = (b - cy) / (R * lr * 0.62);
        return jit(up > 0.45 ? mix(base, 0xb4cc48, 0.45) : up < -0.2 ? shade(base, 0.76) : base, 0.2, a, b, c);
      }, M.FOLIAGE, 0.85, 0.62);
    }
    // Spanish moss streamers
    const n = Math.round(R * 2.4);
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, TAU), rr = rng.range(0.55, 1.08) * R;
      const px = Math.floor(x + Math.cos(a) * rr), pz = Math.floor(z + Math.sin(a) * rr);
      let y = y0 + th - 2;
      while (y < y0 + th + R && !v.get(px, y, pz)) y++;
      if (y >= y0 + th + R) continue;
      const len = rng.int(2, Math.max(3, Math.round(R * 0.55)));
      const c = rng.pick([0xb4c0a4, 0x9eae92, 0xc3ccb4]);
      for (let j = 1; j <= len; j++) { if (y - j <= y0 + 1) break; v.set(px, y - j, pz, jit(c, 0.1, i, j, 5), M.FOLIAGE); }
    }
  };

  const cypress = (wx, wz, h) => {
    const x = wx * U, z = wz * U, y0 = gy(wx, wz) - 2, H = Math.round(h * U);
    v.cone(x, z, y0, y0 + 4, 1.9, 0.9, J(0x7c5236, 0.14));
    v.box(Math.floor(x), y0, Math.floor(z), Math.floor(x) + 1, y0 + H - 2, Math.floor(z) + 1, J(0x73492f, 0.14));
    for (const [ax, az] of [[2, 0.5], [-1.5, 1.5], [0, -2]]) if (rng.chance(0.7)) v.box(Math.floor(x + ax), y0, Math.floor(z + az), Math.floor(x + ax) + 1, y0 + rng.int(2, 4), Math.floor(z + az) + 1, J(0x80563a, 0.16));
    const col = rng.pick([0x47762c, 0x5a8530, 0x3d6e30, 0x7a8c2e]);
    for (let i = 3; i < H; i++) {
      const k = (i - 3) / (H - 3);
      const rr = (1 - k) * h * 0.24 * U * (i % 3 === 0 ? 1.18 : 0.88) + 0.55;
      v.cyl(x, z, y0 + i, y0 + i + 1, rr, (a, b, c) => (hash3(a, b, c) < 0.2 ? null : jit(col, 0.24, a, b, c)), M.FOLIAGE);
    }
    for (let i = 0; i < 5; i++) {
      const a = rng.range(0, TAU), rr = rng.range(1, h * 0.16 * U + 1), y = y0 + rng.int(5, Math.max(6, H >> 1));
      const len = rng.int(2, 4);
      for (let j = 0; j < len; j++) v.dot(x + Math.cos(a) * rr, y - j, z + Math.sin(a) * rr, jit(0xaeba9c, 0.1, i, j, 3), M.FOLIAGE);
    }
  };

  const roundTree = (wx, wz, r) => {
    const x = wx * U, z = wz * U, y0 = gy(wx, wz) - 1, R = r * U;
    const th = Math.round(R * 0.8) + 1;
    v.box(Math.floor(x), y0, Math.floor(z), Math.floor(x) + 1, y0 + th + 1, Math.floor(z) + 1, J(0x70482c, 0.15));
    const blossom = rng.chance(0.09);
    const base = blossom ? rng.pick([0xf06aa8, 0xb47ae8, 0xff8a5a]) : rng.pick([0x358a30, 0x4aa034, 0x2c7536, 0x62ad34, 0x7cae30]);
    v.ellipsoid(x + 0.5, y0 + th + R * 0.65, z + 0.5, R, R * rng.range(0.82, 1.08), R, (a, b, c) => {
      const up = (b - y0 - th - R * 0.65) / R;
      return jit(up > 0.4 ? mix(base, 0xd6dc54, blossom ? 0.15 : 0.34) : up < -0.3 ? shade(base, 0.74) : base, 0.22, a, b, c);
    }, M.FOLIAGE, 0.75, 0.8);
  };

  const bush = (wx, wz, r, col) => {
    const x = wx * U, z = wz * U, y0 = gy(wx, wz);
    v.ellipsoid(x, y0 + r * 0.35 * U, z, r * U, r * 0.78 * U, r * U, (a, b, c) => (col && hash3(a, b, c) < 0.3 && b > y0 + r * 0.4 * U ? jit(col, 0.1, a, b, c) : jit(0x358532, 0.24, a, b, c)), M.FOLIAGE, 0.6, 0.9);
  };

  const topiary = (wx, wz, type) => {
    const x = Math.floor(wx * U) + 0.5, z = Math.floor(wz * U) + 0.5, y0 = gy(wx, wz);
    const g = (a, b, c) => jit(0x2f8a3a, 0.16, a, b, c);
    v.box(x - 1.5, y0, z - 1.5, x + 1.5, y0 + 2, z + 1.5, J(0xe6dac4, 0.06));
    if (type === 0) { v.box(x, y0 + 2, z, x + 1, y0 + 4, z + 1, 0x6b4a30); v.sphere(x, y0 + 6, z, 2.5, g, M.FOLIAGE); }
    else if (type === 1) { v.box(x, y0 + 2, z, x + 1, y0 + 10, z + 1, 0x6b4a30); v.sphere(x, y0 + 4.5, z, 2.4, g, M.FOLIAGE); v.sphere(x, y0 + 9, z, 1.8, g, M.FOLIAGE); }
    else if (type === 2) v.cone(x, z, y0 + 2, y0 + 11, 2.6, 0.6, g, M.FOLIAGE);
    else for (let i = 0; i < 12; i++) { const rr = 2.8 * (1 - i / 13); v.cyl(x, z, y0 + 2 + i, y0 + 3 + i, rr * (i % 3 === 0 ? 0.55 : 1), g, M.FOLIAGE); }
  };

  const FLOWERS = [[0xff2e4c, 0xffd21e], [0xffd21e, 0x9b4dff], [0xff5fb0, 0xffffff], [0x9b4dff, 0xffd21e], [0xff7a1e, 0xff2e4c], [0xffffff, 0xff2e4c]];
  const flowerBed = (wx, wz, rx, rz, pal) => {
    const x = wx * U, z = wz * U, y0 = gy(wx, wz);
    const [a1, a2] = pal ?? rng.pick(FLOWERS);
    for (let dz = Math.floor(-rz * U) - 1; dz <= rz * U + 1; dz++)
      for (let dx = Math.floor(-rx * U) - 1; dx <= rx * U + 1; dx++) {
        const d = Math.hypot(dx / (rx * U), dz / (rz * U));
        if (d > 1) continue;
        const px = Math.floor(x + dx), pz = Math.floor(z + dz);
        if (isWaterCell(Math.floor(px * FS), Math.floor(pz * FS))) continue;
        if (d > 0.8) v.set(px, y0, pz, jit(0x2f7c30, 0.2, px, 0, pz), M.FOLIAGE);
        else {
          const c = d > 0.45 ? a1 : a2;
          v.set(px, y0, pz, jit(hash2(px, pz) < 0.22 ? 0x3c8f34 : c, 0.12, px, 0, pz), M.FOLIAGE);
          if (d < 0.4 && hash2(px + 3, pz) < 0.5) v.set(px, y0 + 1, pz, jit(c, 0.1, px, 1, pz), M.FOLIAGE);
        }
      }
  };

  // ── formal planting ──
  // hub: flower crescents, topiary and lamps around the plaza, plus a centre planter
  flowerBed(HUB.x, HUB.z + 0.5, 3.6, 3.6, [0xff2e4c, 0xffd21e]);
  topiary(HUB.x, HUB.z + 0.5, 3);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU + TAU / 32;
    const x = HUB.x + Math.cos(a) * 10.2, z = HUB.z + Math.sin(a) * 10.2;
    if (Math.abs(x) < 6 || isWaterCell(Math.floor(x), Math.floor(z))) continue;
    if (k % 2) topiary(x, z, k % 4 === 1 ? 0 : 2); else flowerBed(x, z, 2.2, 1.7);
  }
  // castle gardens flanking the bridge
  for (const s of [-1, 1]) {
    flowerBed(s * 14, 14, 5.2, 3.4, [0xffd21e, 0xff2e4c]); flowerBed(s * 25, 12, 4.2, 3, [0xff5fb0, 0xffffff]);
    flowerBed(s * 22, 27, 4.6, 3.2, [0x9b4dff, 0xffd21e]); flowerBed(s * 31, 33, 3.6, 2.8);
    for (const [x, z, t] of [[9, 10, 1], [19, 10, 2], [28, 7, 0], [35, 3, 2], [17, 20, 0], [27, 20, 3], [14, 33, 2], [27, 38, 1], [37, 14, 0]]) if (isFree(s * x, z, 1.4, [1, 2, 3])) topiary(s * x, z, t);
  }
  // ring of clipped shrubs around the moat
  for (let k = 0; k < 56; k++) {
    const a = (k / 56) * TAU;
    const x = CASTLE.x + Math.cos(a) * (CASTLE.mo[0] + 3.2), z = CASTLE.z + Math.sin(a) * (CASTLE.mo[1] + 3.2);
    if (!isFree(x, z, 1.2, [1, 2, 4])) continue;
    if (k % 3 === 0) topiary(x, z, (k / 3) % 4 | 0); else bush(x, z, 1.3, [0xff5fb0, 0xffd21e, 0xffffff][k % 3]);
  }
  // Epcot and station gardens
  for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU + 0.17; const x = SE.x + Math.cos(a) * 30.5, z = SE.z + Math.sin(a) * 30.5; if (isFree(x, z, 1.6, [1, 2, 3, 4])) { if (k % 2) flowerBed(x, z, 2.6, 2.1); else topiary(x, z, 2); } }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (25 + i * 6.5), z = 98 - i * 2.2; if (isFree(x, z, 1.6, [1, 2, 3, 4])) { flowerBed(x, z, 2.7, 1.8); } }
  // palm avenues
  for (let x = -66; x <= 54; x += 9.5) { const z = 117.2 + Math.abs(x) * -0.006; if (Math.abs(x) > 6 && isFree(x, z, 0.8, [1, 3])) palm(x, z, rng.range(6.5, 8.5), true); }
  for (const s of [-1, 1]) for (let z = 40; z <= 84; z += 11) { const x = s * 26.5; if (isFree(x, z, 1.2, [1, 2, 3, 4])) palm(x, z, rng.range(9, 11.5), true); }
  for (const [x, z, h] of [[-139, -8, 13], [-108, -6, 12], [-137, 4, 10], [-106, 7, 9], [44, 30, 9], [89, 12, 10], [86, -28, 9], [68, 22, 8]]) if (isFree(x, z, 1, [1, 3, 4])) palm(x, z, h);
  // palm island and Tom Sawyer Island
  for (const [dx, dz, h] of [[-6, -1, 10], [0, 2, 13], [5, -2, 9], [8, 2, 7], [-9, 2, 7.5], [2, -4, 8], [-3, 4, 7]]) palm(PALMISLE.x + dx, PALMISLE.z + dz * 0.85, h);
  for (let i = 0; i < 14; i++) bush(PALMISLE.x + rng.range(-9, 9), PALMISLE.z + rng.range(-5, 5), rng.range(1.2, 2.2), rng.pick(FLOWERS)[0]);
  for (let i = 0; i < 60; i++) {
    const a = rng.range(0, TAU), r = Math.sqrt(rng()) * 0.86;
    const x = RIVER.x + 0.5 + Math.cos(a) * RIVER.irx * r, z = RIVER.z + Math.sin(a) * RIVER.irz * r;
    if (Math.hypot(x - RIVER.x - 1, z - RIVER.z + 1) < 6.8 || isWaterCell(Math.floor(x), Math.floor(z))) continue;
    if (i % 3 === 0) cypress(x, z, rng.range(5.5, 8.5)); else if (i % 3 === 1) roundTree(x, z, rng.range(1.7, 2.6)); else bush(x, z, rng.range(1, 1.8));
  }

  // ── natural planting by rejection sampling ──
  const planted = [];
  const room = (x, z, r) => planted.every((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 > (p[2] + r) ** 2);
  const waterNear = (x, z, d) => [[d, 0], [-d, 0], [0, d], [0, -d], [d * 0.7, d * 0.7], [-d * 0.7, -d * 0.7], [d * 0.7, -d * 0.7], [-d * 0.7, d * 0.7]].some(([a, b]) => isWaterCell(Math.floor(x + a), Math.floor(z + b)));
  const scatter = (tries, fn) => {
    for (let i = 0; i < tries; i++) {
      const x = rng.range(-170, 170), z = rng.range(-146, 156);
      if (islRN(x, z) > 0.955) continue;
      fn(x, z);
    }
  };
  // cypress along every shore
  scatter(9000, (x, z) => {
    if (!waterNear(x, z, 3.2) || waterNear(x, z, 0.8) || inLow(x, z, 2) || !isFree(x, z, 1, [1, 2, 3, 4]) || !room(x, z, 3.2)) return;
    if (Math.hypot(x - CASTLE.x, z - CASTLE.z) < 46) return;
    if (z > 108 && rng.chance(0.55)) palm(x, z, rng.range(6, 10.5)); else cypress(x, z, rng.range(6, z > 100 ? 8.5 : 11.5));
    planted.push([x, z, 2.6]);
  });
  // big trees
  scatter(13000, (x, z) => {
    if (inLow(x, z, 3) || !isFree(x, z, 3.1, [1, 2, 3, 4])) return;
    const kind = rng();
    const frontish = z > 90;
    if (frontish || (x > 36 && z > -30) || (x < -104 && z > -20 && z < 30)) {
      const r = 2.7;
      if (!room(x, z, r + 0.6)) return;
      if (kind < 0.6) palm(x, z, rng.range(6.5, frontish ? 9.5 : 12)); else roundTree(x, z, rng.range(2, 3.1));
      planted.push([x, z, r]);
    } else if (kind < 0.46) {
      const r = rng.range(3.8, 5.6);
      if (!room(x, z, r * 0.9) || !isFree(x, z, r * 0.75, [1, 3, 4]) || Math.hypot(x + 82, z - 8) < 36) return;
      oak(x, z, r * (z > 40 ? 0.88 : 1));
      planted.push([x, z, r * 0.9]);
    } else {
      const r = rng.range(2.1, 3.4);
      if (!room(x, z, r * 0.9) || Math.hypot(x + 82, z - 8) < 32) return;
      if (kind > 0.9) palm(x, z, rng.range(7, 11)); else roundTree(x, z, r);
      planted.push([x, z, r * 0.9]);
    }
  });
  // low shrubs, grasses and flower clumps fill the gaps (also in the protected sightlines)
  scatter(9000, (x, z) => {
    if (!isFree(x, z, 1.8, [1, 2, 3, 4]) || !room(x, z, 1.1)) return;
    const sv = ((x + 94) / 54) ** 2 + ((z + 94) / 38) ** 2 < 1, frontier = Math.hypot(x + 82, z - 8) < 31;
    if (sv || frontier) return;
    const k = rng();
    if (k < 0.5) bush(x, z, rng.range(0.9, 1.7), rng.chance(0.45) ? rng.pick(FLOWERS)[0] : null);
    else if (k < 0.7) flowerBed(x, z, rng.range(1.3, 2.4), rng.range(1.1, 2));
    else return;
    planted.push([x, z, 1.15]);
  });
  // flower borders hugging the paths
  for (const P of PATHS) {
    for (let s = 0; s + 1 < P.p.length; s++) {
      const [ax, az] = P.p[s], [bx, bz] = P.p[s + 1];
      const L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let d = 4; d < L; d += 8.5) {
        const side = rng.chance(0.5) ? 1 : -1;
        const x = ax + ((bx - ax) * d) / L + nx * side * (P.w + 1.4), z = az + ((bz - az) * d) / L + nz * side * (P.w + 1.4);
        if (isFree(x, z, 1.3, [1, 2, 3, 4]) && room(x, z, 0.9)) { flowerBed(x, z, 1.7, 1.5); planted.push([x, z, 1.3]); }
      }
    }
  }
  // frontier cacti and scrub
  for (let i = 0; i < 140; i++) {
    const x = rng.range(-112, -50), z = rng.range(-24, 36);
    if (Math.hypot(x + 82, z - 8) > 32 || !isFree(x, z, 1.2, [1, 2, 3, 4])) continue;
    const vx = Math.floor(x * U), vz = Math.floor(z * U);
    if (rng.chance(0.3)) { v.box(vx, 0, vz, vx + 1, rng.int(3, 6), vz + 1, J(0x568a3c, 0.14)); v.box(vx - 1, 2, vz, vx, 4, vz + 1, J(0x568a3c, 0.14)); }
    else v.ellipsoid(vx, 0.5, vz, rng.range(1, 2.4), rng.range(0.8, 1.6), rng.range(1, 2.4), PAL([0x8a9a3c, 0xa89a40, 0x6f8a36], 0.18), M.FOLIAGE, 0.6, 0.9);
  }
  addStatic(v, [0, 0, 0], 0, { aoStrength: 0.85 });
}
BUILDERS.push(['flora', buildFlora]);
