// ===================== worldgen: seeded terrain, biomes, caves, ores, trees =====================
const STONEISH = new Uint8Array(256);
['stone', 'slate', 'limestone', 'basalt', 'sandstone', 'ochre'].forEach(n => STONEISH[B[n]] = 1);

function spline(x, pts) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x < pts[i][0]) { const a = pts[i - 1], b = pts[i]; const t = (x - a[0]) / (b[0] - a[0]); const s = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * s; }
  return pts[pts.length - 1][1];
}
const CONT = [[-1.2, -42], [-0.5, -28], [-0.25, -12], [-0.12, -3], [-0.04, 1], [0.05, 3], [0.25, 9], [0.5, 20], [0.8, 32], [1.4, 46]];

class WorldGen {
  constructor(seed) {
    this.seed = seed | 0;
    const S = k => new Simplex((seed * 131 + k * 7919) | 0);
    this.na = S(1); this.nb = S(2); this.nc = S(3); this.ne = S(4); this.nt = S(5); this.nh = S(6); this.nr = S(7); this.nd = S(8);
    this.nv = S(9); this.nm = S(10); this.ns = S(11); this.ncave = S(12); this.ncave2 = S(13); this.nchz = S(14); this.np = S(15); this.nx = S(16);
    this.col = {};
  }
  // Column climate + height. Returns object (reused) with h, biome, mount, river, flow, t, hum, cold
  column(wx, wz, o) {
    o = o || {};
    const wa = this.na.fbm2(wx * 0.0011, wz * 0.0011, 3) * 140, wb = this.nb.fbm2(wx * 0.0011 + 31, wz * 0.0011 - 17, 3) * 140;
    const x = wx + wa, z = wz + wb;
    const c = this.nc.fbm2(x / 2300, z / 2300, 5) * 1.5 + 0.2;
    const e = this.ne.fbm2(x / 1000, z / 1000, 4) * 1.35;
    const t = this.nt.fbm2(wx / 1700, wz / 1700, 3) * 1.7 + this.nd.n2(wx / 23, wz / 23) * 0.03;
    const hum = this.nh.fbm2(wx / 1300, wz / 1300, 3) * 1.7 + this.nd.n2(wx / 21 + 9, wz / 21) * 0.03;
    const base = spline(c, CONT);
    const mMask = smoothstep(0.0, 0.55, c) * smoothstep(0.45, -0.35, e);
    const ridge = this.nr.ridge2(x / 540, z / 540, 5);
    let mount = mMask * (Math.pow(ridge, 1.7) * 150 + this.nr.fbm2(x / 110, z / 110, 3) * 9 * ridge);
    const hillAmp = 3 + 13 * smoothstep(-0.7, 0.4, -e) * smoothstep(-0.15, 0.25, c);
    const hills = this.nd.fbm2(x / 230, z / 230, 4) * hillAmp + this.nd.fbm2(x / 47, z / 47, 2) * 1.3;
    let h = SEA + base + hills + mount;
    // desert: dunes and mesas
    const wd = smoothstep(0.22, 0.42, t) * smoothstep(0.08, -0.12, hum);
    let wm = 0;
    if (wd > 0) {
      const dn = this.nx.n2(x / 90, z / 90);
      const dune = Math.pow(1 - Math.abs(Math.sin(x * 0.045 + z * 0.018 + dn * 3.2)), 2.2) * 6 * (0.6 + 0.4 * this.nx.n2(x / 300, z / 300));
      wm = wd * smoothstep(0.05, 0.35, mMask + this.nm.n2(x / 400, z / 400) * 0.25);
      h += wd * (dune - mount * 0.8 * wm);
      if (wm > 0) {
        const p = this.nm.fbm2(x / 230, z / 230, 4) + this.nm.n2(x / 40, z / 40) * 0.04;
        const tier = smoothstep(0.02, 0.07, p) * 26 + smoothstep(0.2, 0.24, p) * 16 + smoothstep(0.34, 0.37, p) * 10;
        const hm = SEA + 6 + tier + this.nm.n2(x / 60, z / 60) * 1.5;
        h = lerp(h, hm, smoothstep(0, 0.5, wm));
      }
    }
    // swamp flattening
    const ws = smoothstep(0.28, 0.5, hum) * smoothstep(-0.15, 0.1, t) * smoothstep(SEA + 18, SEA + 8, h);
    if (ws > 0) h = lerp(h, SEA - 0.4 + this.nd.fbm2(x / 18, z / 18, 2) * 2.6, ws * 0.92);
    // rivers
    const landF = smoothstep(-0.14, 0.0, c) * (1 - smoothstep(0.35, 0.75, mMask)) * (1 - wm);
    let river = 0, fx = 0, fz = 0;
    if (landF > 0) {
      const rvf = (X, Z) => Math.abs(this.nv.fbm2(X / 680, Z / 680, 4) + this.nv.n2(X / 90, Z / 90) * 0.02);
      const rv = rvf(x, z);
      const w = 0.022;
      const k = smoothstep(w * 0.35, w, rv), valley = smoothstep(w, w * 6, rv);
      const hv = lerp(SEA + 1.2 + Math.max(0, h - SEA) * 0.2, h, valley);
      const hr = lerp(SEA - 3.6, hv, k);
      h = lerp(h, hr, landF);
      river = (1 - k) * landF;
      if (river > 0.05) {
        const gx = rvf(x + 2, z) - rvf(x - 2, z), gz = rvf(x, z + 2) - rvf(x, z - 2);
        let px = -gz, pz = gx; const len = Math.hypot(px, pz) || 1; px /= len; pz /= len;
        // orient downstream towards lower continentalness
        const dc = this.nc.fbm2((x + px * 60) / 2300, (z + pz * 60) / 2300, 3) - this.nc.fbm2((x - px * 60) / 2300, (z - pz * 60) / 2300, 3);
        if (dc > 0) { px = -px; pz = -pz; }
        fx = px * river; fz = pz * river;
      }
    }
    // biome
    let b;
    const sn = this.nd.n2(wx / 30, wz / 30) * 6;
    if (h < SEA - 1.0) b = river > 0.4 ? BIOME.RIVER : (t > 0.2 && h > SEA - 16 ? BIOME.REEF : BIOME.OCEAN);
    else if (river > 0.55) b = BIOME.RIVER;
    else if (h < SEA + 2.6 && c < 0.07 && wm < 0.3) b = BIOME.BEACH;
    else if (wm > 0.45) b = BIOME.MESA;
    else if (h > SEA + 98 + sn || (mMask > 0.45 && h > SEA + 75 + sn && t < 0.1)) b = BIOME.ALPINE;
    else if (t < -0.28) b = BIOME.TAIGA;
    else if (wd > 0.5) b = BIOME.DESERT;
    else if (ws > 0.5) b = BIOME.SWAMP;
    else if (hum > 0.06) b = BIOME.FOREST;
    else if (t > 0.04) b = BIOME.GROVE;
    else b = BIOME.MEADOW;
    o.h = h; o.biome = b; o.mount = mMask; o.river = river; o.fx = fx; o.fz = fz; o.t = t; o.hum = hum; o.c = c; o.wd = wd; o.wm = wm;
    o.cold = t < -0.28 || h > SEA + 92 + sn;
    return o;
  }
  surfaceY(wx, wz) { return Math.floor(this.column(wx, wz).h); }

  stoneAt(wx, y, wz, b) {
    const warp = this.ns.n2(wx / 90, wz / 90) * 5 + this.ns.n2(wx / 23 + y * 0.01, wz / 23) * 1.2;
    if (y < 10 + this.ns.n2(wx / 30, wz / 30) * 4) return B.basalt;
    if (b === BIOME.MESA || b === BIOME.DESERT) {
      if (y > SEA - 12) { const band = Math.floor((y + warp * 0.4) / 2.5); const r = hash2i(band, 11, this.seed); return r < 0.45 ? B.ochre : r < 0.85 ? B.sandstone : B.limestone; }
    }
    const band = Math.floor((y + warp) / 4.2); const r = hash2i(band, 77, this.seed);
    return r < 0.22 ? B.slate : r < 0.34 ? B.limestone : B.stone;
  }

  generate(cx, cz) {
    const blocks = new Uint8Array(CH_VOL), meta = new Uint8Array(CH_VOL), biome = new Uint8Array(256), flow = new Int8Array(512), cold = new Uint8Array(256);
    const X0 = cx * CHUNK, Z0 = cz * CHUNK;
    const HB = new Float32Array(20 * 20); const cols = new Array(256);
    for (let dz = -2; dz < 18; dz++) for (let dx = -2; dx < 18; dx++) {
      const o = this.column(X0 + dx, Z0 + dz, {});
      HB[(dz + 2) * 20 + dx + 2] = o.h;
      if (dx >= 0 && dx < 16 && dz >= 0 && dz < 16) cols[dz * 16 + dx] = o;
    }
    const tops = new Int16Array(256);
    const ncv = this.ncave, ncv2 = this.ncave2, nchz = this.nchz;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const o = cols[z * 16 + x], wx = X0 + x, wz = Z0 + z, ci = z * 16 + x;
      biome[ci] = o.biome; flow[ci * 2] = Math.round(o.fx * 127); flow[ci * 2 + 1] = Math.round(o.fz * 127); cold[ci] = o.cold ? 1 : 0;
      const h = o.h, hi = (dx, dz) => HB[(z + 2 + dz) * 20 + x + 2 + dx];
      const slope = Math.max(Math.abs(hi(1, 0) - hi(-1, 0)), Math.abs(hi(0, 1) - hi(0, -1))) * 0.5;
      let maxN = -1e9; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) maxN = Math.max(maxN, hi(dx, dz));
      const amp3 = o.mount > 0.15 ? (o.mount - 0.15) * 26 : 0;
      const topF = Math.floor(h);
      const yMax = Math.min(WORLD_H - 2, topF + Math.ceil(amp3) + 1);
      const underwater = topF < SEA;
      // solid fill with 3D overhang noise in mountains
      for (let y = 0; y <= yMax; y++) {
        let solid = y <= topF;
        if (amp3 > 0.5 && Math.abs(y - h) < amp3 + 1) {
          const d = (h - y) + this.nm.fbm3(wx / 26, y / 18, wz / 26, 2) * amp3;
          solid = d > 0;
        }
        if (!solid) continue;
        blocks[IDX(x, y, z)] = y < 1 + (hash3i(wx, y, wz, 5) < 0.5 ? 1 : 0) ? B.bedrock : this.stoneAt(wx, y, wz, o.biome);
      }
      // caves
      const caveTop = underwater || o.biome === BIOME.SWAMP || o.biome === BIOME.BEACH || o.river > 0.1 ? topF - 7 : topF + 4;
      const ravN = Math.abs(this.nx.n2(wx / 260, wz / 260)), ravMask = this.nx.n2(wx / 900 + 50, wz / 900);
      const ravine = !underwater && o.river < 0.05 && ravMask > 0.35 && ravN < 0.014 ? (1 - ravN / 0.014) : 0;
      for (let y = 2; y <= Math.min(yMax, caveTop); y++) {
        const i = IDX(x, y, z); if (blocks[i] === 0 || blocks[i] === B.bedrock) continue;
        let carve = false;
        // spaghetti tunnels
        const a = ncv.n3(wx / 46, y / 30, wz / 46), bb = ncv2.n3(wx / 46, y / 30, wz / 46);
        const thick = 0.0045 + 0.004 * smoothstep(60, 10, y);
        if (a * a + bb * bb < thick) carve = true;
        // cheese caverns deep
        else if (y < 52) { const ch = nchz.n3(wx / 70, y / 38, wz / 70) + nchz.n3(wx / 22, y / 16, wz / 22) * 0.18; if (ch > 0.5 + smoothstep(52, 20, y) * -0.12 + smoothstep(30, 8, y) * 0.1) carve = true; }
        // ravines
        if (!carve && ravine > 0 && y > 14 && y > topF - 50) { if (ravine > 0.35 + Math.abs(y - (topF - 20)) * 0.012) carve = true; }
        if (carve) blocks[i] = y <= 11 ? B.lava : 0;
      }
      // surface layering: walk down from top over the first solid run
      let top = -1;
      for (let y = yMax; y >= 0; y--) if (blocks[IDX(x, y, z)] !== 0) { top = y; break; }
      tops[ci] = top;
      if (top < 0) continue;
      const b = o.biome;
      let topB = B.grass, fill = B.dirt, fillDepth = 3 + (hash2i(wx, wz, 3) * 2 | 0);
      const steep = slope > 1.55 || (amp3 > 3 && slope > 1.1);
      const talus = !steep && maxN - h > 7 && slope < 1.2;
      if (b === BIOME.OCEAN || b === BIOME.REEF) { const r = this.np.n2(wx / 24, wz / 24); topB = r > 0.45 ? B.gravel : r < -0.5 ? B.clay : B.sand; fill = B.sand; if (b === BIOME.OCEAN && top < SEA - 18) topB = r > 0 ? B.gravel : B.clay; }
      else if (b === BIOME.RIVER) { topB = this.np.n2(wx / 9, wz / 9) > -0.2 ? B.gravel : B.sand; fill = B.gravel; if (top >= SEA) topB = top <= SEA + 1 ? B.wet_sand : B.grass; }
      else if (b === BIOME.BEACH) { topB = o.t < -0.3 ? B.gravel : (top <= SEA ? B.wet_sand : B.sand); fill = B.sand; fillDepth = 4; }
      else if (b === BIOME.DESERT) { topB = B.sand; fill = B.sand; fillDepth = 4; }
      else if (b === BIOME.MESA) { topB = slope > 1.0 ? this.stoneAt(wx, top, wz, b) : B.sand; fill = B.ochre; }
      else if (b === BIOME.TAIGA) { topB = B.snow; if (this.np.n2(wx / 14, wz / 14) > 0.45) topB = B.litter; }
      else if (b === BIOME.ALPINE) { topB = top > SEA + 110 + this.nd.n2(wx / 25, wz / 25) * 8 ? B.snow_block : (slope > 0.9 ? B.scree : B.snow); fill = B.dirt; }
      else if (b === BIOME.SWAMP) { topB = top < SEA + 1 ? B.mud : B.grass; fill = B.mud; }
      else if (b === BIOME.FOREST && this.np.n2(wx / 18, wz / 18) > 0.55) topB = B.litter;
      if (steep) { topB = b === BIOME.ALPINE && top > SEA + 100 ? B.snow_block : (b === BIOME.ALPINE || b === BIOME.TAIGA) && slope < 2.2 ? B.scree : this.stoneAt(wx, top, wz, b); fill = topB; fillDepth = 1; }
      else if (talus && b !== BIOME.DESERT && b !== BIOME.OCEAN) { topB = hash2i(wx, wz, 9) < 0.6 ? B.scree : B.gravel; fill = B.gravel; }
      if (top <= SEA + 1 && top >= SEA - 1 && (topB === B.grass || topB === B.sand) && b !== BIOME.SWAMP) {
        // wet strip at waterline if near water
        let nearW = false; for (let d = -2; d <= 2 && !nearW; d++) if (hi(d, 0) < SEA - 0.2 || hi(0, d) < SEA - 0.2) nearW = true;
        if (nearW) topB = topB === B.sand ? B.wet_sand : (hash2i(wx, wz, 4) < 0.5 ? B.wet_sand : B.gravel);
      }
      for (let y = top, d = 0; y >= 1 && d <= fillDepth; y--, d++) {
        const i = IDX(x, y, z); if (blocks[i] === 0 || blocks[i] === B.lava) break;
        if (!STONEISH[blocks[i]]) break;
        blocks[i] = d === 0 ? topB : fill;
      }
      if (top < SEA - 1 && b !== BIOME.SWAMP && blocks[IDX(x, top, z)] === B.grass) blocks[IDX(x, top, z)] = B.dirt;
      // water fill
      for (let y = top + 1; y <= SEA; y++) { const i = IDX(x, y, z); if (blocks[i] === 0) blocks[i] = (y === SEA && o.t < -0.42 && b !== BIOME.RIVER) ? B.ice : B.water; }
    }
    // underwater cave flooding guard: air adjacent to water below sea -> water (one pass)
    const rng = mulberry32((cx * 73856093) ^ (cz * 19349663) ^ this.seed);
    // ores
    const ORES = [[B.coal_ore, 22, 18, 150, 7], [B.copper_ore, 10, 28, 96, 6], [B.iron_ore, 12, 5, 72, 5], [B.gold_ore, 4, 3, 34, 4], [B.gem_ore, 2, 3, 18, 3]];
    for (const [ore, n, y0, y1, sz] of ORES) for (let k = 0; k < n; k++) {
      let x = rng() * 16 | 0, y = y0 + (rng() * (y1 - y0) | 0), z = rng() * 16 | 0; const s = 2 + (rng() * sz | 0);
      for (let j = 0; j < s; j++) {
        if (x >= 0 && x < 16 && z >= 0 && z < 16 && y > 0 && y < WORLD_H) { const i = IDX(x, y, z); if (STONEISH[blocks[i]]) blocks[i] = ore; }
        const r = rng() * 6 | 0; if (r === 0) x++; else if (r === 1) x--; else if (r === 2) y++; else if (r === 3) y--; else if (r === 4) z++; else z--;
      }
    }
    // cave decorations: crystals and glow fungus
    for (let k = 0; k < 900; k++) {
      const x = rng() * 16 | 0, y = 3 + (rng() * 55 | 0), z = rng() * 16 | 0, wx = X0 + x, wz = Z0 + z;
      const i = IDX(x, y, z); if (blocks[i] !== 0 || y >= tops[z * 16 + x] - 3) continue;
      const region = this.nx.n3(wx / 60, y / 40, wz / 60);
      const below = blocks[IDX(x, y - 1, z)], above = y < WORLD_H - 1 ? blocks[IDX(x, y + 1, z)] : 0;
      if (region > 0.32 && (STONEISH[below] || STONEISH[above] || (x > 0 && STONEISH[blocks[IDX(x - 1, y, z)]]) || (x < 15 && STONEISH[blocks[IDX(x + 1, y, z)]]))) { blocks[i] = B.crystal; meta[i] = rng() * 255 | 0; }
      else if (region < -0.2 && STONEISH[below] && rng() < 0.7) { blocks[i] = B.glow_fungus; meta[i] = rng() * 255 | 0; }
    }
    // surface plants
    const ctx = { blocks, meta, X0, Z0 };
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const top = tops[z * 16 + x]; if (top < 1 || top >= WORLD_H - 3) continue;
      const wx = X0 + x, wz = Z0 + z, b = cols[z * 16 + x].biome;
      const tb = blocks[IDX(x, top, z)], ai = IDX(x, top + 1, z), above = blocks[ai];
      const r = hash2i(wx, wz, 21), patch = this.np.n2(wx / 13, wz / 13), sp = this.np.n2(wx / 31 + 40, wz / 31);
      if (above === 0) {
        if (tb === B.grass) {
          if (b === BIOME.MEADOW || b === BIOME.GROVE || b === BIOME.FOREST || b === BIOME.SWAMP || b === BIOME.RIVER || b === BIOME.BEACH) {
            const fl = patch > 0.3 ? (b === BIOME.MEADOW ? 0.32 : 0.14) : 0.008;
            if (r < fl) blocks[ai] = sp > 0.35 ? B.flower_yellow : sp > 0.05 ? B.flower_white : sp > -0.25 ? B.flower_blue : sp > -0.5 ? B.flower_violet : B.flower_red;
            else if (r < fl + (b === BIOME.FOREST ? 0.07 : 0.03)) blocks[ai] = B.fern;
            else if (r < fl + 0.1 + (b === BIOME.MEADOW ? 0.12 : 0.0)) blocks[ai] = B.tall_grass;
            else if (b === BIOME.FOREST && r < fl + 0.125) blocks[ai] = B.bush;
            else if (b === BIOME.FOREST && r < fl + 0.13) blocks[ai] = B.mushroom;
          }
          if (blocks[ai] === 0 && top <= SEA + 1 && r > 0.6) { // reeds by water
            let nearW = false; for (let d = -1; d <= 1; d += 2) { if (x + d >= 0 && x + d < 16 && blocks[IDX(x + d, top, z)] === B.water) nearW = true; if (z + d >= 0 && z + d < 16 && blocks[IDX(x, top, z + d)] === B.water) nearW = true; }
            if (nearW) blocks[ai] = B.reeds;
          }
        } else if (tb === B.snow || tb === B.litter) { if (r < 0.05) blocks[ai] = B.fern; else if (r < 0.065) blocks[ai] = B.bush; else if (r < 0.075) blocks[ai] = B.mushroom; }
        else if (tb === B.sand && (b === BIOME.DESERT || b === BIOME.MESA)) { if (r < 0.012) blocks[ai] = B.dead_bush; else if (r < 0.016) blocks[ai] = B.pebbles; }
        else if ((tb === B.gravel || tb === B.wet_sand || tb === B.sand || tb === B.scree) && r < 0.05) blocks[ai] = B.pebbles;
        else if (tb === B.mud && r < 0.25) blocks[ai] = B.reeds;
      } else if (above === B.water) {
        // underwater flora + lily pads
        let wt = top + 1; while (wt < WORLD_H - 1 && blocks[IDX(x, wt + 1, z)] === B.water) wt++;
        const depth = wt - top;
        if ((b === BIOME.OCEAN || b === BIOME.REEF || b === BIOME.RIVER) && depth > 1 && r < 0.22) blocks[ai] = B.seagrass;
        if (b === BIOME.REEF && depth > 2 && patch > 0.0 && r > 0.55) {
          const c = [B.coral_brain, B.coral_tube, B.coral_fan][(sp * 3 + 3) % 3 | 0]; const hgt = 1 + (r * 7 | 0) % 3;
          for (let k = 0; k < hgt && top + 1 + k < wt - 1; k++) blocks[IDX(x, top + 1 + k, z)] = c;
        }
        if ((b === BIOME.SWAMP || (b === BIOME.RIVER && depth < 3)) && depth <= 3 && r < (b === BIOME.SWAMP ? 0.12 : 0.025) && wt + 1 < WORLD_H && blocks[IDX(x, wt + 1, z)] === 0) { blocks[IDX(x, wt + 1, z)] = B.lily; meta[IDX(x, wt + 1, z)] = r * 2550 & 255; }
        if (b === BIOME.SWAMP && depth <= 1 && r > 0.75) blocks[ai] = B.reeds;
      }
    }
    // trees and features (deterministic per world cell, may straddle chunks)
    this.placeFeatures(cx, cz, ctx);
    return { blocks, meta, biome, flow, cold };
  }

  placeFeatures(cx, cz, ctx) {
    const G = 5; const X0 = cx * 16, Z0 = cz * 16;
    const g0x = Math.floor((X0 - 9) / G), g1x = Math.floor((X0 + 25) / G), g0z = Math.floor((Z0 - 9) / G), g1z = Math.floor((Z0 + 25) / G);
    const o = {};
    for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) {
      const hr = hash2i(gx, gz, this.seed + 101);
      const px = gx * G + (hash2i(gx, gz, this.seed + 7) * G | 0), pz = gz * G + (hash2i(gx, gz, this.seed + 8) * G | 0);
      this.column(px, pz, o);
      const b = o.biome;
      let dens = 0;
      if (b === BIOME.FOREST) dens = 0.62; else if (b === BIOME.GROVE) dens = 0.3; else if (b === BIOME.TAIGA) dens = 0.42; else if (b === BIOME.SWAMP) dens = 0.22;
      else if (b === BIOME.MEADOW) dens = 0.035; else if (b === BIOME.DESERT) dens = 0.05; else if (b === BIOME.ALPINE) dens = 0.06; else if (b === BIOME.BEACH) dens = 0.0; else if (b === BIOME.MESA) dens = 0.02;
      const forestPatch = this.np.n2(px / 70, pz / 70);
      if (b === BIOME.MEADOW && forestPatch > 0.45) dens = 0.4;
      if (b === BIOME.FOREST && forestPatch < -0.55) dens = 0.15;
      if (o.mount > 0.35 || o.river > 0.02) dens = b === BIOME.ALPINE ? dens : 0;
      const by = Math.floor(o.h) + 1;
      if (by <= SEA + 1 && b !== BIOME.SWAMP) dens = 0;
      if (by >= WORLD_H - 30) dens = 0;
      const rng = mulberry32(((px * 92837111) ^ (pz * 689287499) ^ this.seed) | 0);
      if (hr < dens) {
        // slope check
        const s = Math.max(Math.abs(this.column(px + 2, pz, {}).h - this.column(px - 2, pz, {}).h), Math.abs(this.column(px, pz + 2, {}).h - this.column(px, pz - 2, {}).h));
        if (s > 3.2) continue;
        const pick = rng();
        if (b === BIOME.FOREST) { if (pick < 0.72) this.treeOak(ctx, px, by, pz, rng); else this.treeBirch(ctx, px, by, pz, rng); }
        else if (b === BIOME.GROVE) { if (pick < 0.55) this.treeBlossom(ctx, px, by, pz, rng); else this.treeBirch(ctx, px, by, pz, rng); }
        else if (b === BIOME.TAIGA || b === BIOME.ALPINE) this.treePine(ctx, px, by, pz, rng);
        else if (b === BIOME.SWAMP) { if (by >= SEA) this.treeWillow(ctx, px, Math.max(by, SEA + 1), pz, rng); }
        else if (b === BIOME.MEADOW) { if (pick < 0.6) this.treeOak(ctx, px, by, pz, rng); else this.treeBlossom(ctx, px, by, pz, rng); }
        else if (b === BIOME.DESERT || b === BIOME.MESA) this.cactus(ctx, px, by, pz, rng);
      } else if (hr > 0.985 && (b === BIOME.FOREST || b === BIOME.GROVE || b === BIOME.TAIGA || b === BIOME.MEADOW || b === BIOME.ALPINE) && by > SEA + 1 && o.river < 0.02) {
        this.boulder(ctx, px, by - 1, pz, rng, b);
      } else if (hr > 0.965 && hr <= 0.985 && (b === BIOME.FOREST || b === BIOME.TAIGA || b === BIOME.GROVE) && by > SEA + 1 && o.river < 0.02 && o.mount < 0.3) {
        this.fallenLog(ctx, px, by, pz, rng, b === BIOME.TAIGA ? 'pine' : b === BIOME.GROVE ? 'birch' : 'oak');
      }
    }
  }
  set(ctx, wx, y, wz, id, mode, meta) { // mode 0: only air/plants, 1: replace leaves too, 2: force
    const x = wx - ctx.X0, z = wz - ctx.Z0;
    if (x < 0 || x > 15 || z < 0 || z > 15 || y < 1 || y >= WORLD_H) return;
    const i = IDX(x, y, z), cur = ctx.blocks[i];
    if (mode === 2 || cur === 0 || (BLOCKS[cur].replaceable && cur !== B.water && cur !== B.lava) || (mode === 1 && BLOCKS[cur].render === 'leaves')) { ctx.blocks[i] = id; ctx.meta[i] = meta || 0; }
  }
  blob(ctx, cx, cy, cz, rx, ry, rz, id, seed, holes = 0.32) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, dz = (z - cz) / rz; const d = dx * dx + dy * dy + dz * dz;
      if (d < 1 - hash3i(x, y, z, seed) * holes) this.set(ctx, x, y, z, id, 0);
    }
  }
  logLine(ctx, x0, y0, z0, x1, y1, z1, id) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)) * 2 + 1;
    let px = -999, py = -999, pz = -999;
    for (let i = 0; i <= n; i++) {
      const t = i / n; const x = Math.round(lerp(x0, x1, t)), y = Math.round(lerp(y0, y1, t)), z = Math.round(lerp(z0, z1, t));
      if (x === px && y === py && z === pz) continue;
      const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), dz = Math.abs(z1 - z0);
      const axis = dy >= dx && dy >= dz ? 0 : dx >= dz ? 1 : 2;
      this.set(ctx, x, y, z, id, 1, axis); px = x; py = y; pz = z;
    }
  }
  treeOak(ctx, x, y, z, rng) {
    const H = 6 + (rng() * 5 | 0), log = B.oak_log, lv = B.oak_leaves, sd = (x * 31 + z * 17) | 0;
    for (let i = 0; i < H; i++) this.set(ctx, x, y + i, z, log, 1, 0);
    // root flare
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rng() < 0.55) { this.set(ctx, x + dx, y, z + dz, log, 1, dx ? 1 : 2); }
    const nb = 3 + (rng() * 3 | 0);
    for (let k = 0; k < nb; k++) {
      const a = (k / nb) * Math.PI * 2 + rng() * 0.9, L = 2.5 + rng() * 2.5, sy = y + Math.floor(H * (0.45 + rng() * 0.4));
      const ex = x + Math.cos(a) * L, ez = z + Math.sin(a) * L, ey = sy + 1.5 + rng() * 2;
      this.logLine(ctx, x, sy, z, Math.round(ex), Math.round(ey), Math.round(ez), log);
      this.blob(ctx, ex, ey + 0.8, ez, 2.4 + rng() * 0.9, 1.8 + rng() * 0.6, 2.4 + rng() * 0.9, lv, sd + k);
    }
    this.blob(ctx, x, y + H + 0.2, z, 3.1, 2.4, 3.1, lv, sd + 99);
  }
  treeBirch(ctx, x, y, z, rng) {
    const H = 9 + (rng() * 6 | 0), sd = (x * 13 + z * 7) | 0;
    for (let i = 0; i < H; i++) this.set(ctx, x, y + i, z, B.birch_log, 1, 0);
    for (let k = 0; k < 3; k++) { const a = rng() * 6.28, sy = y + Math.floor(H * (0.55 + rng() * 0.3)); this.logLine(ctx, x, sy, z, Math.round(x + Math.cos(a) * 1.6), sy + 1, Math.round(z + Math.sin(a) * 1.6), B.birch_log); }
    this.blob(ctx, x, y + H - 2.5, z, 2.3, 3.8, 2.3, B.birch_leaves, sd, 0.4);
    this.blob(ctx, x, y + H + 0.5, z, 1.3, 1.2, 1.3, B.birch_leaves, sd + 3, 0.2);
  }
  treeBlossom(ctx, x, y, z, rng) {
    const H = 5 + (rng() * 3 | 0), sd = (x * 11 + z * 23) | 0; const lx = rng() < 0.5 ? 1 : -1, lz = rng() < 0.5 ? 1 : 0;
    let tx = x, tz = z;
    for (let i = 0; i < H; i++) { if (i === Math.floor(H / 2)) { tx += lx; tz += lz; } this.set(ctx, tx, y + i, tz, B.blossom_log, 1, 0); }
    const nb = 2 + (rng() * 2 | 0);
    for (let k = 0; k < nb; k++) {
      const a = k / nb * 6.28 + rng(), L = 3 + rng() * 1.5, sy = y + H - 2 - (rng() * 2 | 0);
      const ex = tx + Math.cos(a) * L, ez = tz + Math.sin(a) * L, ey = sy + 1.5;
      this.logLine(ctx, tx, sy, tz, Math.round(ex), Math.round(ey), Math.round(ez), B.blossom_log);
      this.blob(ctx, ex, ey + 1, ez, 3.0 + rng(), 1.6, 3.0 + rng(), B.blossom_leaves, sd + k, 0.38);
    }
    this.blob(ctx, tx, y + H + 0.5, tz, 3.6, 1.8, 3.6, B.blossom_leaves, sd + 50, 0.36);
  }
  treePine(ctx, x, y, z, rng) {
    const H = 12 + (rng() * 9 | 0), sd = (x * 5 + z * 29) | 0;
    for (let i = 0; i < H; i++) this.set(ctx, x, y + i, z, B.pine_log, 1, 0);
    const start = 3 + (rng() * 2 | 0); const R0 = 3.4 + rng() * 1.2;
    for (let yy = start; yy <= H + 1; yy++) {
      const t = (yy - start) / (H + 1 - start); let r = (1 - t) * R0 + 0.6;
      if ((yy - start) % 3 === 2) r *= 0.55; // whorl gaps
      const ri = Math.ceil(r);
      for (let dz = -ri; dz <= ri; dz++) for (let dx = -ri; dx <= ri; dx++) {
        const d = Math.sqrt(dx * dx + dz * dz); if (d > r - hash3i(x + dx, y + yy, z + dz, sd) * 0.9) continue;
        if (dx === 0 && dz === 0 && yy < H) continue;
        this.set(ctx, x + dx, y + yy, z + dz, B.pine_leaves, 0);
      }
    }
    this.set(ctx, x, y + H + 2, z, B.pine_leaves, 0);
  }
  treeWillow(ctx, x, y, z, rng) {
    const H = 6 + (rng() * 3 | 0), sd = (x * 7 + z * 3) | 0;
    for (let i = 0; i < H; i++) this.set(ctx, x, y + i, z, B.willow_log, 1, 0);
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + rng() * 0.6; this.logLine(ctx, x, y + H - 2, z, Math.round(x + Math.cos(a) * 2.5), y + H - 1, Math.round(z + Math.sin(a) * 2.5), B.willow_log); }
    const R = 4.2; this.blob(ctx, x, y + H, z, R, 2.2, R, B.willow_leaves, sd, 0.3);
    for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) {
      const d = Math.hypot(dx, dz); if (d < 2.5 || d > R + 0.3) continue;
      if (hash3i(x + dx, 0, z + dz, sd) < 0.45) { const L = 2 + (hash3i(x + dx, 1, z + dz, sd) * 4 | 0); for (let k = 0; k < L; k++) this.set(ctx, x + dx, y + H - 1 - k, z + dz, B.willow_leaves, 0); }
    }
  }
  cactus(ctx, x, y, z, rng) {
    const H = 2 + (rng() * 4 | 0);
    for (let i = 0; i < H; i++) this.set(ctx, x, y + i, z, B.cactus, 0);
    if (H >= 4 && rng() < 0.6) { const d = rng() < 0.5 ? [1, 0] : [0, 1]; const s = rng() < 0.5 ? 1 : -1; this.set(ctx, x + d[0] * s, y + 2, z + d[1] * s, B.cactus, 0); this.set(ctx, x + d[0] * s, y + 3, z + d[1] * s, B.cactus, 0); }
  }
  boulder(ctx, x, y, z, rng, b) {
    const id = b === BIOME.FOREST ? B.mossy_cobble : b === BIOME.ALPINE ? B.slate : B.stone;
    const r = 1.2 + rng() * 1.3;
    for (let dy = -1; dy <= Math.ceil(r); dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const d = (dx * dx + dz * dz) / (r * r) + (dy * dy) / (r * r * 0.6);
      if (d < 1 - hash3i(x + dx, y + dy, z + dz, 4) * 0.3) this.set(ctx, x + dx, y + dy, z + dz, hash3i(x + dx, y + dy, z + dz, 9) < 0.3 ? B.mossy_cobble : id, 2);
    }
  }
  fallenLog(ctx, x, y, z, rng, sp) {
    const L = 3 + (rng() * 4 | 0), ax = rng() < 0.5; const id = B[sp + '_log'];
    for (let i = 0; i < L; i++) this.set(ctx, x + (ax ? i : 0), y, z + (ax ? 0 : i), id, 0, ax ? 1 : 2);
  }
}
