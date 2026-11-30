// ───────────────────────────── floating island terrain ─────────────────────────────
const TG = { x0: -196, x1: 196, z0: -166, z1: 182 };
const TW = TG.x1 - TG.x0, TH = TG.z1 - TG.z0;
const waterGrid = new Uint8Array(TW * TH);
const landGrid = new Uint8Array(TW * TH); // 1 = inside island
const topH = new Int8Array(TW * TH);
const gi = (x, z) => x - TG.x0 + (z - TG.z0) * TW;
const isWaterCell = (x, z) => x >= TG.x0 && x < TG.x1 && z >= TG.z0 && z < TG.z1 && waterGrid[gi(x, z)] === 1;
const isLandCell = (x, z) => x >= TG.x0 && x < TG.x1 && z >= TG.z0 && z < TG.z1 && landGrid[gi(x, z)] === 1;
const groundY = (x, z) => {
  const ix = Math.floor(x), iz = Math.floor(z);
  if (!isLandCell(ix, iz)) return 0;
  return topH[gi(ix, iz)];
};

const GRASS = [0x5aa636, 0x66b33c, 0x4f9733, 0x71bb42];
const SAVANNA = [0xc9a847, 0xb9993b, 0xd4b655, 0xa89a3f];

function surfaceColor(x, z, nearWater) {
  const cx = x + 0.5, cz = z + 0.5;
  const h = hash3(x, 5, z);
  // plazas
  for (const P of PLAZAS) {
    const d = Math.hypot(cx - P.x, cz - P.z);
    if (d > P.r) continue;
    const a = Math.atan2(cz - P.z, cx - P.x);
    const edge = d > P.r - 1.4;
    if (P.style === 'hub') {
      if (edge) return jit(0xf0e2cc, 0.05, x, 0, z);
      const ring = Math.floor(d / 2.6) % 2;
      return jit(ring ? 0xd9a58a : 0xe6bd9f, 0.07, x, 0, z);
    }
    if (P.style === 'tomorrow') {
      if (edge) return jit(0x7f8fc0, 0.06, x, 0, z);
      if (Math.abs(d - 24.2) < 0.7 || Math.abs((d % 6) - 3) < 0.45) return jit(0x6fb6d8, 0.05, x, 0, z);
      return jit((Math.floor((a / TAU) * 24) & 1) ? 0xb9bdd0 : 0xc7cadb, 0.06, x, 0, z);
    }
    if (P.style === 'epcot') {
      if (edge) return jit(0x9a8fb5, 0.06, x, 0, z);
      const w = Math.sin(a * 6 + d * 0.42);
      return jit(w > 0.45 ? 0xb9a8cf : w < -0.55 ? 0x9fc4cf : 0xd5d0da, 0.06, x, 0, z);
    }
    if (P.style === 'studio') return jit(edge ? 0xa8644c : ((x + z) & 2) ? 0xd29a78 : 0xc58b6b, 0.07, x, 0, z);
    if (P.style === 'resort') return jit(edge ? 0xe9ddc2 : (Math.floor(d / 3) & 1) ? 0xd8c6a4 : 0xcdb994, 0.07, x, 0, z);
    return jit(0xb98f63, 0.12, x, 0, z);
  }
  // Main Street road, kerbs, sidewalks, trolley rails
  if (cz > MAINST.z0 && cz < MAINST.z1 && Math.abs(cx) < MAINST.bx) {
    const ax = Math.abs(cx);
    if (ax < MAINST.x1) {
      if (Math.abs(ax - 1.5) < 0.5) return 0x6d625e;
      return jit(((x + (z & 1)) & 3) === 0 ? 0xa8604e : 0xb56b55, 0.09, x, 0, z);
    }
    if (ax < MAINST.x1 + 1) return jit(0xf1e7d4, 0.04, x, 0, z);
    return jit(((x ^ z) & 1) ? 0xd7c7ae : 0xcbbaa1, 0.06, x, 0, z);
  }
  // town square in front of the station
  if (cz >= 83.5 && cz < 93 && Math.abs(cx) < 24) {
    const d = Math.hypot(cx, (cz - 87) * 1.7);
    return jit(Math.floor(d / 2.4) & 1 ? 0xdfc1a0 : 0xcfa585, 0.07, x, 0, z);
  }
  // paths
  for (const P of PATHS) {
    const d = polyDist(cx, cz, P.p);
    if (d < P.w) {
      if (d > P.w - 0.9) return jit(0xb98d6f, 0.08, x, 0, z);
      return jit(h < 0.18 ? 0xcfa283 : 0xe2bc9b, 0.07, x, 0, z);
    }
  }
  // World Showcase promenade
  if (inEll(cx, cz, WSL.x, WSL.z, WSL.rx + 4.2, WSL.rz + 4.2)) return jit(((x + z) & 1) ? 0xd9cbbb : 0xcdbdae, 0.05, x, 0, z);
  // moat edge stone
  if (nearWater && inEll(cx, cz, CASTLE.x, CASTLE.z, CASTLE.mo[0] + 4, CASTLE.mo[1] + 4)) return jit(0xb9ad9d, 0.14, x, 0, z);
  // beaches
  const nearLag = inEll(cx, cz, LAGOON.x, LAGOON.z, LAGOON.rx + 9, LAGOON.rz + 8) || inEll(cx, cz, BAYLAKE.x, BAYLAKE.z, BAYLAKE.rx + 7, BAYLAKE.rz + 7);
  if (nearWater && nearLag) return jit(0xf0dca4, 0.09, x, 0, z);
  if (nearWater) return jit(h < 0.5 ? 0x8c7a4e : 0x6f8c3a, 0.12, x, 0, z);
  // savanna
  const sv = ((cx + 94) / 54) ** 2 + ((cz + 94) / 38) ** 2 + (fbm2(cx * 0.07, cz * 0.07) - 0.5) * 0.7;
  if (sv < 1) {
    const n = fbm2(cx * 0.12 + 7, cz * 0.12);
    if (n > 0.62) return jit(0x9c7a42, 0.1, x, 0, z);
    return jit(SAVANNA[(vnoise2(cx * 0.31, cz * 0.31) * 3.99) | 0], 0.12, x, 0, z);
  }
  // frontier red dirt
  const fd = Math.hypot(cx + 82, cz - 8) + (fbm2(cx * 0.1, cz * 0.1) - 0.5) * 14;
  if (fd < 29) return jit(h < 0.3 ? 0xc2703c : h < 0.6 ? 0xd28a4a : 0xb9653a, 0.1, x, 0, z);
  if (fd < 33) return jit(0xb59248, 0.12, x, 0, z);
  // lawn
  const n = fbm2(cx * 0.055, cz * 0.055);
  let g = GRASS[clamp(((n - 0.25) * 8) | 0, 0, 3)];
  if (Math.abs(cx) < 46 && cz > -58 && cz < 106 && ((Math.floor((cx + cz) / 3)) & 1)) g = shade(g, 1.07);
  if (h > 0.985) g = [0xffe25a, 0xff8ab0, 0xffffff, 0xb47cff][(hash3(x, 9, z) * 4) | 0];
  return jit(g, 0.09, x, 0, z);
}

// layered Florida strata, by depth below the surface
function strataColor(x, y, z) {
  const d0 = -y - 1;
  const d = d0 + (fbm2(x * 0.032 + 3, z * 0.032 - 9) - 0.5) * 9 + (vnoise3(x * 0.16, 0.5, z * 0.16) - 0.5) * 2.2;
  let c;
  if (d < 3) c = 0x6a4527;
  else if (d < 11) c = (d % 3.4 < 0.9) ? 0xd2ba86 : 0xf0dfb4;
  else if (d < 13.4) c = 0x5e3d2a;
  else if (d < 23) c = (d % 4.2 < 1.2) ? 0xc4622a : 0xdf8640;
  else if (d < 26.5) c = 0xefdcaa;
  else if (d < 35) c = (d % 3 < 1) ? 0xc89a60 : 0xdcb87c;
  else if (d < 40.5) c = (d % 2.6 < 1) ? 0x3c2619 : 0x543522;
  else if (d < 50) c = (d % 3.6 < 1) ? 0xc6aa7c : 0xe0c79a;
  else if (d < 61) c = (d % 4 < 1.3) ? 0x9f4f28 : 0xbe6b33;
  else if (d < 68) c = 0xb6915f;
  else if (d < 74) c = 0x47291d;
  else if (d < 90) c = (d % 5 < 1.6) ? 0x74503f : 0x91694f;
  else if (d < 112) c = (d % 6 < 2) ? 0x5a4048 : 0x6f4d4a;
  else c = 0x4b3a50;
  const patch = vnoise3(x * 0.13, y * 0.2, z * 0.13);
  c = shade(c, 0.9 + patch * 0.22);
  return jit(c, 0.13, x, y, z);
}

function buildTerrain() {
  const terra = new Vox(1);
  const rng = makeRng(101);
  // stalactites under the island
  const spikes = [];
  const fixed = [[0, 4, 26, 40], [-62, 30, 20, 34], [66, -20, 19, 36], [-20, -60, 17, 28], [40, 66, 18, 30], [-104, -30, 15, 30], [106, 30, 15, 26], [16, -16, 11, 52], [-34, 18, 10, 40], [30, 20, 9, 34]];
  for (const f of fixed) spikes.push(f);
  for (let i = 0; i < 70; i++) {
    const th = rng.range(-Math.PI, Math.PI), r = Math.sqrt(rng()) * 0.9;
    spikes.push([ISL.A * r * Math.cos(th), ISL.cz + ISL.B * r * Math.sin(th), rng.range(4, 10), rng.range(9, 24) * (1.1 - r * 0.45)]);
  }

  // 1. classify cells
  for (let z = TG.z0; z < TG.z1; z++)
    for (let x = TG.x0; x < TG.x1; x++) {
      const cx = x + 0.5, cz = z + 0.5;
      const rn = islRN(cx, cz) + (vnoise2(cx * 0.21, cz * 0.21) - 0.5) * 0.014;
      if (rn >= 1) continue;
      const i = gi(x, z);
      landGrid[i] = 1;
      if (isWaterRaw(cx, cz)) { waterGrid[i] = 1; maskSet(x, z, 1, true); continue; }
      let h = 0;
      const pd = Math.hypot((cx - PALMISLE.x) / (PALMISLE.r * 1.25), (cz - PALMISLE.z) / (PALMISLE.r * 0.82));
      if (pd < 0.92) h = Math.round(3 * (1 - pd * pd));
      const td = Math.hypot((cx - RIVER.x - 0.5) / RIVER.irx, (cz - RIVER.z) / RIVER.irz);
      if (td < 0.85) h = Math.round(3.4 * (1 - td * td));
      topH[i] = h;
    }
  for (const P of PATHS) for (let z = TG.z0; z < TG.z1; z++) for (let x = TG.x0; x < TG.x1; x++)
    if (landGrid[gi(x, z)] && !waterGrid[gi(x, z)] && polyDist(x + 0.5, z + 0.5, P.p) < P.w + 0.4) maskSet(x, z, 2);
  for (const P of PLAZAS) maskCircle(P.x, P.z, P.r, 2);
  maskRect(-MAINST.bx, MAINST.z0, MAINST.bx, 94, 2);

  // 2. fill columns
  for (let z = TG.z0; z < TG.z1; z++)
    for (let x = TG.x0; x < TG.x1; x++) {
      const i = gi(x, z);
      if (!landGrid[i]) continue;
      const cx = x + 0.5, cz = z + 0.5;
      const rn = islRN(cx, cz);
      let bot = 37 + 86 * Math.pow(Math.max(0, 1 - rn * rn), 0.82);
      bot += (fbm2(cx * 0.05, cz * 0.05) - 0.5) * 30 + (fbm2(cx * 0.15 + 40, cz * 0.15) - 0.5) * 13;
      let sp = 0;
      for (const s of spikes) {
        const dx = cx - s[0], dz = cz - s[1];
        if (Math.abs(dx) > s[2] || Math.abs(dz) > s[2]) continue;
        const k = 1 - Math.hypot(dx, dz) / s[2];
        if (k > 0) sp = Math.max(sp, s[3] * 1.3 * Math.pow(k, 1.55));
      }
      bot = Math.round(Math.max(15, bot + sp));
      const water = waterGrid[i] === 1;
      const top = water ? -3 : topH[i];
      const rim = rn > 0.86;
      let nearWater = false;
      if (!water) for (let dz = -2; dz <= 2 && !nearWater; dz++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dz * dz <= 5 && isWaterCell(x + dx, z + dz)) { nearWater = true; break; }
      for (let y = top - 1; y >= -bot; y--) {
        const d = -y - 1;
        if (rim && d > 2) {
          const hardness = (d < 11 || (d > 23 && d < 27) || (d > 40 && d < 50)) ? -0.012 : (d > 13 && d < 23) ? 0.012 : 0;
          const ero = (fbm3(cx * 0.075, y * 0.085, cz * 0.075) - 0.42) * 0.13 + hardness + d * 0.00055;
          if (rn > 1 - ero) continue;
        }
        let c;
        if (y === top - 1) c = water ? jit(0x3fa7a0, 0.14, x, y, z) : surfaceColor(x, z, nearWater);
        else if (d < 2 && !water && rn > 0.9) c = jit(d < 1 ? 0x4e8a2c : 0x6a4a2a, 0.18, x, y, z);
        else c = strataColor(x, y, z);
        terra.set(x, y, z, c);
      }
    }

  decorateCliffs(terra, spikes);
  return terra;
}

/** outermost solid voxel along the radial direction at a given depth */
function cliffSurface(terra, th, y) {
  for (let inset = -3; inset < 34; inset += 0.5) {
    const [px, pz] = rimPoint(th, inset);
    const x = Math.floor(px), z = Math.floor(pz);
    if (terra.get(x, y, z)) {
      const nx = Math.cos(th) / ISL.A, nz = Math.sin(th) / ISL.B, l = Math.hypot(nx, nz);
      return { x: px, z: pz, nx: nx / l, nz: nz / l };
    }
  }
  return null;
}
const nearFall = (th, pad) => FALLS.some((f) => Math.abs(angDiff(th, f.th)) < f.hw + pad);

function decorateCliffs(terra) {
  const rng = makeRng(202);
  const randTh = (pad) => { for (let k = 0; k < 20; k++) { const t = rng.range(-Math.PI, Math.PI); if (!nearFall(t, pad)) return t; } return 1.6; };
  const MOSS = [0x5d8c2c, 0x6fa233, 0x4c7a27, 0x87b440];

  // mossy rock outcrops
  for (let i = 0; i < 78; i++) {
    const th = randTh(0.05);
    const y = -rng.int(5, 38);
    const s = cliffSurface(terra, th, y);
    if (!s) continue;
    const rx = rng.range(2.2, 5.2), ry = rng.range(1.6, 3.6);
    const ox = s.x + s.nx * rx * 0.25, oz = s.z + s.nz * rx * 0.25;
    terra.ellipsoid(ox, y, oz, rx, ry, rx, (x, yy, z) => (yy > y + ry * 0.3 - (hash3(x, yy, z) < 0.3 ? 1 : 0) ? jit(MOSS[(hash3(x, 2, z) * 4) | 0], 0.15, x, yy, z) : strataColor(x, yy, z)), 0, 0.7, 0.4);
    // moss tufts hanging below the outcrop
    for (let k = 0; k < 5; k++) {
      const a = rng.range(-1.2, 1.2), px = ox + (s.nx * Math.cos(a) - s.nz * Math.sin(a)) * rx * 0.85, pz = oz + (s.nz * Math.cos(a) + s.nx * Math.sin(a)) * rx * 0.85;
      const len = rng.int(2, 6);
      for (let j = 0; j < len; j++) terra.dot(px, y - j, pz, jit(MOSS[k % 4], 0.14, k, j, i), M.FOLIAGE);
    }
  }
  // flat moss patches creeping over the rock face
  for (let i = 0; i < 260; i++) {
    const th = randTh(0.02), y = -rng.int(3, 30);
    const s = cliffSurface(terra, th, y);
    if (!s) continue;
    const r = rng.range(1.4, 3.6);
    for (let dy = -4; dy <= 4; dy++) for (let dt = -4; dt <= 4; dt++) {
      if (dt * dt + dy * dy * 1.7 > r * r || hash3(i, dy, dt) < 0.3) continue;
      const q = cliffSurface(terra, th + dt * 0.0063, y + dy);
      if (q) terra.paint(Math.floor(q.x), y + dy, Math.floor(q.z), jit(MOSS[(hash3(dt, dy, i) * 4) | 0], 0.18, dt, dy, i));
    }
  }
  // hanging roots
  for (let i = 0; i < 190; i++) {
    const th = randTh(0.03), y0 = -rng.int(2, 14);
    const s = cliffSurface(terra, th, y0);
    if (!s) continue;
    let px = s.x + s.nx * 1.2, pz = s.z + s.nz * 1.2;
    const len = rng.int(6, 24);
    const col = rng.pick([0x7a5232, 0x8e6440, 0x5e3f28, 0x9a7650]);
    terra.line([s.x - s.nx, y0 + 1.5, s.z - s.nz], [px, y0, pz], col);
    for (let j = 0; j < len; j++) {
      px += Math.sin(j * 0.55 + i) * 0.22; pz += Math.cos(j * 0.43 + i * 2) * 0.22;
      terra.dot(px, y0 - j, pz, jit(col, 0.14, i, j, 1));
      if (j === (len >> 1) && rng.chance(0.5)) terra.line([px, y0 - j, pz], [px + rng.range(-3, 3), y0 - j - rng.range(3, 8), pz + rng.range(-3, 3)], jit(col, 0.1, i, j, 4));
    }
  }
  // Spanish moss curtains
  const SM = [0xaab99e, 0x95a98c, 0xbfcab0, 0x879c80];
  for (let i = 0; i < 165; i++) {
    const th = randTh(0.025), y0 = -rng.int(1, rng.chance(0.75) ? 8 : 30);
    const s = cliffSurface(terra, th, y0);
    if (!s) continue;
    const w = rng.int(2, 6);
    for (let k = 0; k < w; k++) {
      const off = k - w / 2;
      const px = s.x + s.nx * 1.15 - s.nz * off, pz = s.z + s.nz * 1.15 + s.nx * off;
      const len = Math.round(rng.range(2, 10) * (1 - Math.abs(off) / (w + 1)));
      for (let j = 0; j < len; j++) terra.dot(px, y0 - j, pz, jit(SM[(i + k) % 4], 0.12, i, j, k), M.FOLIAGE);
      terra.dot(px - s.nx, y0, pz - s.nz, SM[i % 4], M.FOLIAGE);
    }
  }
  // roots under the belly
  for (let i = 0; i < 220; i++) {
    const th = rng.range(-Math.PI, Math.PI), r = Math.sqrt(rng()) * 0.9;
    const x = Math.floor(ISL.A * r * Math.cos(th)), z = Math.floor(ISL.cz + ISL.B * r * Math.sin(th));
    let y = -200;
    while (y < -8 && !terra.get(x, y, z)) y++;
    if (y < -150) continue;
    if (y >= -8) continue;
    const len = rng.int(4, 15);
    const mossy = rng.chance(0.35);
    for (let j = 1; j <= len; j++) terra.dot(x + Math.sin(j * 0.5 + i) * 0.8 + 0.5, y - j, z + Math.cos(j * 0.4 + i) * 0.8 + 0.5, mossy ? jit(SM[i % 4], 0.12, i, j, 0) : jit(0x6e4a30, 0.18, i, j, 0), mossy ? M.FOLIAGE : 0);
  }
  // bougainvillea spilling over the rim
  const BG = [0xe8357f, 0xf75a9d, 0xc92370, 0xff86b4, 0xd63a9e];
  for (let i = 0; i < 46; i++) {
    const th = randTh(0.045);
    const s = cliffSurface(terra, th, -3);
    if (!s) continue;
    const w = rng.range(2.5, 5.5), drop = rng.int(5, 15);
    for (let j = -1; j < drop; j++) {
      const q = cliffSurface(terra, th, -Math.max(1, j)) || s;
      const ww = w * (1 - j / (drop + 2));
      for (let k = -ww; k <= ww; k += 0.8) {
        if (hash3(i, j, Math.round(k * 3)) < 0.28) continue;
        const out = 0.7 + hash3(k * 5, j, i) * 1.5 - Math.max(0, -j) * 1.4;
        const px = q.x + q.nx * out - q.nz * (k + Math.sin(j * 0.6) * 1.2), pz = q.z + q.nz * out + q.nx * (k + Math.sin(j * 0.6) * 1.2);
        const leaf = hash3(j, k * 7, i) < 0.22;
        terra.dot(px, -j - 1 + (j < 0 ? 1 : 0), pz, leaf ? jit(0x3f7f2e, 0.2, i, j, k) : jit(BG[(i + (hash3(j, k, 2) * 2 | 0)) % 5], 0.14, i, j, k), M.FOLIAGE);
      }
    }
  }
  // palm fronds drooping over the edge
  for (let i = 0; i < 64; i++) {
    const th = randTh(0.035);
    const s = cliffSurface(terra, th, -2);
    if (!s) continue;
    const col = rng.pick([0x2f8a35, 0x45a23c, 0x57ae3a, 0x37772c]);
    const nf = rng.int(2, 4);
    for (let f = 0; f < nf; f++) {
      const a = rng.range(-0.8, 0.8);
      const dx = s.nx * Math.cos(a) - s.nz * Math.sin(a), dz = s.nz * Math.cos(a) + s.nx * Math.sin(a);
      const len = rng.range(6, 11), droop = rng.range(5, 11);
      for (let t = 0; t <= 1; t += 0.07) {
        const px = s.x - s.nx * 1.5 + dx * len * t, pz = s.z - s.nz * 1.5 + dz * len * t;
        const py = 0.4 + 2.2 * t - droop * t * t;
        terra.dot(px, py, pz, jit(0x8fae4a, 0.1, i, f, t * 20), M.FOLIAGE);
        const wdt = Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) * 2.4;
        for (let q = 1; q <= wdt; q++) {
          terra.dot(px - dz * q, py - q * 0.5, pz + dx * q, jit(col, 0.18, i, q, t * 30), M.FOLIAGE);
          terra.dot(px + dz * q, py - q * 0.5, pz - dx * q, jit(col, 0.18, i, -q, t * 30), M.FOLIAGE);
        }
      }
    }
  }
}
