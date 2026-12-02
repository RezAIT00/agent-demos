// ---------------------------------------------------------------------------------------------
// WORLD GENERATION: seeded, deterministic, infinite in x and z. Overworld, Cinder Deep, Pale Reach.
// Everything is a pure function of (seed, position), so any chunk can be built in any order.
// ---------------------------------------------------------------------------------------------
(function () {
  'use strict';
  const { ID, BI, V, R } = PH;
  const SEA = PH.C.SEA;
  const smooth = PH.smooth, lerp = PH.lerp, clamp = PH.clamp;

  // Writes into one column, clipping anything outside it. Used by trees and structures.
  class Placer {
    constructor(cx, cz, blocks) { this.cx = cx; this.cz = cz; this.x0 = cx * 16; this.z0 = cz * 16; this.b = blocks; this.tiles = []; this.ents = []; }
    inside(x, y, z) { return x >= this.x0 && x < this.x0 + 16 && z >= this.z0 && z < this.z0 + 16 && y >= -64 && y <= 255; }
    get(x, y, z) { return this.inside(x, y, z) ? this.b[PH.idx(x - this.x0, y, z - this.z0)] : -1; }
    set(x, y, z, v) { if (this.inside(x, y, z)) this.b[PH.idx(x - this.x0, y, z - this.z0)] = v; }
    // only into air / replaceable plants
    air(x, y, z, v) {
      if (!this.inside(x, y, z)) return;
      const i = PH.idx(x - this.x0, y, z - this.z0), o = this.b[i] & 1023;
      if (o === 0 || PH.BLOCKS[o].repl && o !== ID.water && o !== ID.lava) this.b[i] = v;
    }
    // trunks may push through leaves, plants and water
    soft(x, y, z, v) {
      if (!this.inside(x, y, z)) return;
      const i = PH.idx(x - this.x0, y, z - this.z0), o = this.b[i] & 1023, r = PH.T_R[o];
      if (o === 0 || r === R.CUTOUT || r === R.CROSS || r === R.LIQUID || r === R.FLAT || PH.BLOCKS[o].repl) this.b[i] = v;
    }
    fill(x0, y0, z0, x1, y1, z1, v) {
      const ax = Math.max(x0, this.x0), bx = Math.min(x1, this.x0 + 15), az = Math.max(z0, this.z0), bz = Math.min(z1, this.z0 + 15);
      for (let y = Math.max(y0, -64); y <= Math.min(y1, 255); y++)
        for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) this.b[PH.idx(x - this.x0, y, z - this.z0)] = v;
    }
    tile(x, y, z, type, data) { if (this.inside(x, y, z)) this.tiles.push({ x, y, z, type, data }); }
    ent(x, y, z, type, data) { if (this.inside(Math.floor(x), Math.floor(y), Math.floor(z))) this.ents.push({ x, y, z, type, data: data || {} }); }
  }
  PH.Placer = Placer;

  PH.makeGen = function (seed, dim) {
    seed = seed >>> 0;
    const N = PH.Noise(seed ^ 0x51ed270b), N2 = PH.Noise(seed ^ 0x2c1b3c6d), N3 = PH.Noise(seed ^ 0x6c8e9cf5), NC = PH.Noise(seed ^ 0x1f83d9ab), NC2 = PH.Noise(seed ^ 0x5be0cd19);
    const gen = { seed, dim };

    // =====================================================================================
    // OVERWORLD climate and height
    // =====================================================================================
    const cache = new Map();
    function column2D(x, z) {
      const key = (x + 1048576) * 2097152 + (z + 1048576);
      let c = cache.get(key);
      if (c) return c;
      c = computeColumn2D(x, z);
      if (cache.size > 120000) cache.clear();
      cache.set(key, c);
      return c;
    }
    function computeColumn2D(x, z) {
      const wx = x + N2.n2(x / 41, z / 41) * 9 + N2.n2(x / 13, z / 13) * 2.5;
      const wz = z + N2.n2(x / 41 + 71, z / 41 - 13) * 9 + N2.n2(x / 13 - 5, z / 13 + 9) * 2.5;
      const C = N.fbm2(x / 1100 + 0.37, z / 1100 - 0.81, 4) * 1.55 + 0.1;
      const E = N.fbm2(x / 760 + 113.1, z / 760 + 7.9, 3) * 1.5;
      const W = N.fbm2(wx / 420 - 207.3, wz / 420 + 51.2, 3) * 1.5;
      const T = N3.fbm2(wx / 1250 + 5.2, wz / 1250 + 17.7, 3) * 1.75 + 0.08;
      const H = N3.fbm2(wx / 880 - 71.4, wz / 880 - 29.1, 3) * 1.75;
      const base = PH.spline([[-1.2, 18], [-0.72, 27], [-0.46, 36], [-0.28, 48], [-0.15, 57], [-0.07, 62.2], [0.0, 64.5], [0.12, 67], [0.34, 71], [0.65, 77], [1.2, 86]], C);
      const mtn = smooth(-0.08, -0.46, E) * smooth(0.02, 0.28, C);
      const peaks = N.ridge2(x / 340 + 9.1, z / 340 - 4.7, 4);
      // continuous weights for biome-specific land shaping, so borders blend
      const hot = smooth(0.24, 0.42, T), arid = hot * smooth(-0.12, -0.3, H);
      const mesaW = arid * smooth(0.05, 0.24, W), duneW = arid * (1 - mesaW);
      const swampW = hot * smooth(0.26, 0.42, H) * smooth(0.3, 0.1, C) * smooth(-0.14, -0.04, C);
      const temperate = smooth(-0.28, -0.18, T) * smooth(0.34, 0.22, T);
      const cherryW = temperate * smooth(0.04, 0.16, W) * smooth(0.34, 0.16, E) * smooth(-0.26, -0.14, H) * smooth(0.2, 0.1, H) * smooth(0.0, 0.12, C);
      const hillAmp = lerp(2.5, 13, smooth(0.35, -0.25, E)) * smooth(-0.1, 0.14, C) + 2.2 + cherryW * 9;
      const detail = N.fbm2(x / 96, z / 96, 4);
      let h = base + detail * hillAmp + N2.fbm2(x / 27, z / 27, 2) * 1.4;
      h += mtn * (8 + Math.pow(Math.max(0, peaks - 0.18) * 1.25, 2.1) * 132 + detail * 12);
      h += cherryW * (Math.max(0, N2.n2(x / 63, z / 63)) * 12);
      if (duneW > 0.001) {
        const ridge = 1 - Math.abs(Math.sin(x * 0.047 + z * 0.019 + N2.n2(x / 140, z / 140) * 4.5));
        h = lerp(h, 66 + ridge * ridge * 7 + detail * 5, duneW * 0.85 * smooth(0.0, 0.1, C));
      }
      if (mesaW > 0.001) {
        const m = N2.fbm2(x / 130 - 17, z / 130 + 23, 3) * 0.9 + 0.5;
        h += mesaW * (smooth(0.5, 0.545, m) * 19 + smooth(0.66, 0.7, m) * 15 + smooth(0.83, 0.86, m) * 9) * smooth(0.02, 0.12, C);
      }
      if (swampW > 0.001) h = lerp(h, 62.2 + N2.fbm2(x / 22, z / 22, 3) * 3.2, swampW);
      // rivers: valleys carved along the zero set of a low-frequency field, reaching down to sea level
      const rv = Math.abs(N.fbm2(wx / 640 + 33.1, wz / 640 - 91.7, 3));
      let riverK = 0;
      if (C > -0.2) {
        const bank = smooth(0.085, 0.02, rv), bed = smooth(0.034, 0.012, rv);
        const damp = 1 - mtn * 0.55;
        if (h > SEA + 1) h = lerp(h, SEA + 1.2, bank * damp * (1 - duneW * 0.6) * (1 - mesaW * 0.3));
        if (bed > 0) { const target = SEA - 4.5; h = lerp(h, Math.min(h, target), bed * damp); }
        riverK = bed * damp * (1 - duneW * 0.8);
      }
      // ocean trenches
      if (C < -0.42) { const tr = N.ridge2(x / 230 - 41, z / 230 + 3, 3); h -= smooth(0.78, 0.93, tr) * 22 * smooth(-0.42, -0.6, C); }
      h = clamp(h, -20, 232);

      // ---- biome choice ----
      const jT = T + N2.n2(x / 23, z / 23) * 0.02, jH = H + N2.n2(x / 19 + 31, z / 19) * 0.02;
      let b;
      if (h < SEA - 0.5 && C < -0.09) b = C < -0.46 ? BI.deep_ocean : jT > 0.12 ? BI.warm_ocean : BI.cold_ocean;
      else if (riverK > 0.45 && h < SEA + 0.4) b = BI.river;
      else if (h < SEA + 2.2 && C < -0.0 && swampW < 0.4) b = BI.beach;
      else if (mtn > 0.4 && h > 104) b = BI.alpine_peaks;
      else if (jT < -0.52) b = W > 0.02 ? BI.ice_fields : BI.snowy_tundra;
      else if (jT < -0.24) b = jH > -0.12 ? BI.redwood_taiga : BI.snowy_tundra;
      else if (jT < 0.31) {
        if (cherryW > 0.3) b = BI.cherry_hills;
        else if (jH > 0.33) b = BI.gloamwood;
        else if (jH > 0.02) b = W > 0.08 ? BI.birch_forest : BI.oak_forest;
        else if (jH > -0.18) b = W < -0.16 ? BI.flower_meadow : BI.plains;
        else b = W < -0.3 ? BI.flower_meadow : BI.plains;
      } else {
        if (jH > 0.26) b = (swampW > 0.35 && h < SEA + 4) ? BI.mangrove_swamp : BI.jungle;
        else if (jH > 0.08) b = BI.jungle;
        else if (jH > -0.2) b = BI.savanna;
        else b = mesaW > 0.35 ? BI.badlands : BI.desert;
      }
      return { h, ih: Math.floor(h), biome: b, C, E, W, T, H, mtn, riverK, mesaW };
    }
    gen.column2D = column2D;
    gen.biomeAt = (x, z) => dim === 0 ? column2D(x, z).biome : dim === 1 ? cinderBiome(x, z) : paleBiome(x, z);
    gen.heightAt = (x, z) => dim === 0 ? column2D(x, z).ih : dim === 1 ? 40 : paleTop(x, z);

    // =====================================================================================
    // Caves: five 3-D fields sampled on a 4-block lattice and interpolated.
    // =====================================================================================
    const LY = 4, FIELDS = 5;
    function latticeSample(x, y, z, out, o) {
      out[o] = NC.n3(x / 66, y / 40, z / 66) * 0.78 + NC.n3(x / 27, y / 19, z / 27) * 0.3;
      out[o + 1] = NC.n3(x / 74 + 91, y / 50, z / 74);
      out[o + 2] = NC2.n3(x / 74, y / 50 + 37, z / 74 - 55);
      out[o + 3] = NC2.n3(x / 38 - 13, y / 28, z / 38);
      out[o + 4] = NC.n3(x / 38, y / 28 - 71, z / 38 + 29);
    }
    const tmpS = new Float32Array(FIELDS);
    function caveTest(f, y, h, x, z, col) {
      // f: interpolated field values; returns true when the voxel should be hollow
      const depth = h - y;
      const entrance = col.entr;
      const wet = h <= SEA + 2;
      const roof = wet ? 7 : entrance ? 0 : 5;
      if (depth < roof) return false;
      if (y <= -61) return false;
      const deepBonus = y < 8 ? 0.07 : y < 30 ? 0.03 : 0;
      if (depth > 9 && f[0] > 0.56 - deepBonus) return true;
      const sp = f[1] * f[1] + f[2] * f[2];
      if (sp < (entrance && depth < 12 ? 0.012 : 0.0056)) return true;
      if (y < 56) { const nd = f[3] * f[3] + f[4] * f[4]; if (nd < 0.0024) return true; }
      return false;
    }
    function entranceAt(x, z) { return NC.n2(x / 90 + 7.7, z / 90 - 3.3) > 0.52; }
    function ravineAt(x, z, y, h) {
      if (h <= SEA + 2) return false;
      if (NC.n2(x / 620 - 9, z / 620 + 4) < 0.34) return false;
      const rv = Math.abs(NC2.n2(x / 250 + 41, z / 250 - 7) + NC2.n2(x / 60, z / 60) * 0.05);
      if (rv > 0.022) return false;
      const bottom = 8 + NC.n2(x / 55, z / 55) * 12;
      if (y < bottom) return false;
      return rv < 0.006 + 0.014 * smooth(bottom, bottom + 34, y);
    }
    // pointwise carve test matching the interpolated version (used to keep trees off cave mouths)
    gen.carvedAt = function (x, y, z) {
      const col = column2D(x, z);
      const x0 = Math.floor(x / 4) * 4, z0 = Math.floor(z / 4) * 4, y0 = Math.floor((y + 64) / LY) * LY - 64;
      const tx = (x - x0) / 4, ty = (y - y0) / LY, tz = (z - z0) / 4;
      const acc = new Float32Array(FIELDS);
      for (let i = 0; i < 8; i++) {
        latticeSample(x0 + (i & 1) * 4, y0 + ((i >> 1) & 1) * LY, z0 + ((i >> 2) & 1) * 4, tmpS, 0);
        const w = ((i & 1) ? tx : 1 - tx) * ((i & 2) ? ty : 1 - ty) * ((i & 4) ? tz : 1 - tz);
        for (let k = 0; k < FIELDS; k++) acc[k] += tmpS[k] * w;
      }
      return caveTest(acc, y, col.ih, x, z, { entr: entranceAt(x, z) }) || ravineAt(x, z, y, col.ih);
    };
    gen.caveBiome = function (x, y, z) {
      if (dim !== 0) return -1;
      if (y < -40 && N2.n2(x / 170 + 3, z / 170 - 8) > -0.15) return BI.magma_depths;
      if (y > -2 && y < 56 && N2.n2(x / 190 + 9.3, z / 190) > 0.34) return BI.lush_caves;
      if (y < 34 && y > -48 && N2.n2(x / 150 - 51, z / 150 + 12) > 0.46) return BI.geode_caverns;
      if (y < 48 && N2.n2(x / 180 + 70, z / 180 - 33) < -0.34) return BI.dripstone_caves;
      return -1;
    };

    // =====================================================================================
    // OVERWORLD column
    // =====================================================================================
    const BANDS = ['terracotta', 'terracotta', 'orange_terracotta', 'terracotta', 'yellow_terracotta', 'terracotta', 'red_terracotta', 'brown_terracotta', 'white_terracotta', 'terracotta', 'orange_terracotta', 'lightgray_terracotta', 'red_terracotta', 'terracotta', 'orange_terracotta', 'brown_terracotta'].map(n => ID[n]);

    function overworldColumn(cx, cz) {
      const blocks = new Uint16Array(PH.C.COL_VOL);
      const biomes = new Uint8Array(256);
      const x0 = cx * 16, z0 = cz * 16;
      const hs = new Int16Array(18 * 18);
      const cols = new Array(256);
      for (let dz = -1; dz <= 16; dz++) for (let dx = -1; dx <= 16; dx++) {
        const c = column2D(x0 + dx, z0 + dz);
        hs[(dz + 1) * 18 + dx + 1] = c.ih;
        if (dx >= 0 && dx < 16 && dz >= 0 && dz < 16) { cols[dz * 16 + dx] = c; biomes[dz * 16 + dx] = c.biome; }
      }
      let maxH = 0;
      for (let i = 0; i < 256; i++) maxH = Math.max(maxH, cols[i].ih);
      // lattice
      const latTop = Math.ceil((Math.min(maxH + 6, 255) + 64) / LY) + 1;
      const lat = new Float32Array(5 * 5 * (latTop + 1) * FIELDS);
      for (let j = 0; j <= latTop; j++) for (let k = 0; k < 5; k++) for (let i = 0; i < 5; i++)
        latticeSample(x0 + i * 4, -64 + j * LY, z0 + k * 4, lat, ((j * 5 + k) * 5 + i) * FIELDS);

      const STONE = ID.stone, SLATE = ID.slate, GRANITE = ID.granite, LIME = ID.limestone, BED = ID.bedrock, WATER = ID.water, LAVA = ID.lava;
      const f = new Float32Array(FIELDS), cav = [];
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const wx = x0 + x, wz = z0 + z, c = cols[z * 16 + x], h = c.ih, b = c.biome;
        const slope = Math.max(Math.abs(hs[(z + 1) * 18 + x + 2] - hs[(z + 1) * 18 + x]), Math.abs(hs[(z + 2) * 18 + x + 1] - hs[z * 18 + x + 1]));
        const deepLine = 2 + N2.n2(wx / 31, wz / 31) * 5;
        const jitter = PH.hashF(seed, wx, 7, wz);
        // surface material choice
        let top = ID.grass_block, under = ID.dirt, depthU = 3 + (jitter < 0.4 ? 1 : 0);
        switch (b) {
          case BI.desert: top = ID.sand; under = ID.sand; depthU = 5; break;
          case BI.badlands: top = h < 74 ? ID.red_sand : -1; under = -1; depthU = 4; break;
          case BI.beach: top = ID.sand; under = ID.sand; if (slope >= 3) { top = ID.gravel; under = ID.stone; } if (c.T < -0.3) top = ID.gravel; break;
          case BI.snowy_tundra: top = ID.snowy_grass; break;
          case BI.ice_fields: top = ID.snow_block; under = ID.snow_block; depthU = 4; break;
          case BI.alpine_peaks: {
            const line = 132 + N2.n2(wx / 40, wz / 40) * 9;
            if (h > line && slope < 5) { top = ID.snow_block; under = ID.snow_block; depthU = 2; }
            else if (slope >= 3 || h > 118) { top = jitter < 0.25 ? ID.gravel : STONE; under = STONE; }
            else { top = h > 112 ? ID.snowy_grass : ID.grass_block; }
            break;
          }
          case BI.gloamwood: top = N2.n2(wx / 12, wz / 12) > 0.15 ? ID.podzol : N2.n2(wx / 9 + 40, wz / 9) > 0.45 ? ID.moss_block : ID.grass_block; break;
          case BI.redwood_taiga: top = N2.n2(wx / 15, wz / 15) > -0.05 ? ID.podzol : N2.n2(wx / 8 + 9, wz / 8) > 0.5 ? ID.coarse_dirt : ID.grass_block; break;
          case BI.mangrove_swamp: top = h < SEA + 1 ? ID.mud : N2.n2(wx / 10, wz / 10) > 0.1 ? ID.mud : ID.grass_block; under = ID.mud; break;
          case BI.savanna: top = N2.n2(wx / 11 + 3, wz / 11) > 0.62 ? ID.coarse_dirt : ID.grass_block; break;
          case BI.river: top = N2.n2(wx / 9, wz / 9) > 0.2 ? ID.gravel : N2.n2(wx / 7 + 20, wz / 7) > 0.3 ? ID.clay_block : ID.sand; under = ID.sand; break;
          case BI.warm_ocean: top = ID.sand; under = ID.sand; break;
          case BI.cold_ocean: top = N2.n2(wx / 14, wz / 14) > 0.0 ? ID.gravel : ID.sand; under = ID.gravel; break;
          case BI.deep_ocean: top = N2.n2(wx / 17, wz / 17) > 0.35 ? ID.clay_block : ID.gravel; under = ID.gravel; break;
          default: break;
        }
        if (h < SEA - 1 && (top === ID.grass_block || top === ID.podzol || top === ID.snowy_grass || top === ID.moss_block)) { top = jitter < 0.5 ? ID.dirt : ID.sand; under = ID.dirt; }
        if (slope >= 4 && b !== BI.badlands && b !== BI.alpine_peaks && b !== BI.ice_fields && h > SEA + 2) { top = STONE; under = STONE; }

        // carve helper values for this column
        const cd = { entr: entranceAt(wx, wz) };
        const aq = NC2.n2(wx / 85 + 5, wz / 85 - 41);
        const aqLevel = aq > 0.38 ? Math.floor(-10 + NC2.n2(wx / 120, wz / 120 + 9) * 34) : -999;
        const fx = x / 4, fz = z / 4, ix = Math.min(3, fx | 0), iz = Math.min(3, fz | 0), tx = fx - ix, tz = fz - iz;
        const ylimit = Math.min(255, Math.max(h, SEA) + 1);
        let jPrev = -1;
        const lo = new Float32Array(FIELDS), hi = new Float32Array(FIELDS);
        for (let y = -64; y <= ylimit; y++) {
          const i = x | (z << 4) | ((y + 64) << 8);
          if (y > h) { if (y <= SEA) blocks[i] = WATER; continue; }
          if (y <= -64 + (PH.hashI(seed, wx, y, wz) & 3)) { blocks[i] = BED; continue; }
          let v = y < deepLine ? SLATE : STONE;
          if (v === STONE) {
            const s = N3.n3(wx / 22, y / 16, wz / 22);
            if (s > 0.62) v = GRANITE; else if (s < -0.64) v = LIME;
            if (y > 38 && y < 54 && N3.n2(wx / 74, wz / 74) > 0.28 && Math.abs(y - 46 - N3.n2(wx / 30, wz / 30) * 5) < 2.5) v = LIME; // fossil beds
          }
          const d = h - y;
          if (b === BI.badlands) {
            if (y > 56) v = d === 0 && h < 74 ? ID.red_sand : (d < 2 && h < 74) ? ID.red_sand : BANDS[(((y + Math.floor(N2.n2(wx / 90, wz / 90) * 3)) % 16) + 16) % 16];
          } else if (d === 0) v = top;
          else if (d <= depthU) v = under;
          else if ((b === BI.desert || b === BI.beach) && d <= depthU + 6) v = ID.sandstone;
          // caves
          if (y > -62) {
            const jy = ((y + 64) / LY) | 0, ty = (y + 64) / LY - jy;
            if (jy !== jPrev) {
              for (let k = 0; k < FIELDS; k++) {
                const o = ((jy * 5 + iz) * 5 + ix) * FIELDS + k, o2 = o + 25 * FIELDS;
                const dX = FIELDS, dZ = 5 * FIELDS;
                lo[k] = lerp(lerp(lat[o], lat[o + dX], tx), lerp(lat[o + dZ], lat[o + dZ + dX], tx), tz);
                hi[k] = lerp(lerp(lat[o2], lat[o2 + dX], tx), lerp(lat[o2 + dZ], lat[o2 + dZ + dX], tx), tz);
              }
              jPrev = jy;
            }
            for (let k = 0; k < FIELDS; k++) f[k] = lo[k] + (hi[k] - lo[k]) * ty;
            if (caveTest(f, y, h, wx, wz, cd) || (y > 4 && ravineAt(wx, wz, y, h))) {
              if (y < -50) v = LAVA; else if (y <= aqLevel && h > SEA + 2) v = WATER; else { v = 0; if (d > 3) cav.push(i); }
            }
          }
          blocks[i] = v;
        }
        // water surface features
        if (h < SEA) {
          const iTop = x | (z << 4) | ((SEA + 64) << 8);
          if (b === BI.ice_fields || b === BI.snowy_tundra || (b === BI.river && c.T < -0.3) || (b === BI.cold_ocean && c.T < -0.46)) blocks[iTop] = ID.ice;
        }
      }
      const P = new Placer(cx, cz, blocks);
      decorateCaves(P, cav, x0, z0);
      ores(P, cx, cz, cols);
      geodes(P, cx, cz);
      springs(P, cx, cz);
      surfaceFeatures(P, cx, cz, cols);
      if (PH.applyStructures) PH.applyStructures(gen, P);
      groundCover(P, cx, cz, cols);
      trees(P, cx, cz);
      snowCap(P, cols);
      return { blocks, biomes, tiles: P.tiles, ents: P.ents };
    }

    function decorateCaves(P, cav, x0, z0) {
      const B = P.b;
      const solidStone = (id) => id === ID.stone || id === ID.slate || id === ID.granite || id === ID.limestone || id === ID.dirt || id === ID.sandstone;
      for (let n = 0; n < cav.length; n++) {
        const i = cav[n];
        if (B[i] !== 0) continue;
        const x = i & 15, z = (i >> 4) & 15, y = (i >> 8) - 64, wx = x0 + x, wz = z0 + z;
        const cb = gen.caveBiome(wx, y, wz);
        const below = i - 256, above = i + 256;
        const fl = y > -63 && solidStone(B[below] & 1023), ce = y < 254 && solidStone(B[above] & 1023);
        const r = PH.hashF(seed ^ 77, wx, y, wz);
        const side = () => {
          if (x > 0 && solidStone(B[i - 1] & 1023)) return 1;
          if (x < 15 && solidStone(B[i + 1] & 1023)) return 0;
          if (z > 0 && solidStone(B[i - 16] & 1023)) return 5;
          if (z < 15 && solidStone(B[i + 16] & 1023)) return 4;
          return -1;
        };
        if (cb === BI.lush_caves) {
          if (fl) { B[below] = ID.moss_block; if (r < 0.1) B[i] = ID.short_grass; else if (r < 0.17) B[i] = ID.moss_carpet; else if (r < 0.2) B[i] = ID.fern; else if (r < 0.215) B[i] = ID.glowcap; else if (r < 0.22) B[i] = ID.bush; }
          else if (ce) { if (r < 0.25) B[above] = ID.moss_block; if (r < 0.1) { const len = 1 + (PH.hashI(seed, wx, y, wz + 5) % 3); for (let k = 0; k < len && B[i - 256 * k] === 0; k++) B[i - 256 * k] = ID.hanging_roots; } }
          else if (r < 0.12) { const s = side(); if (s >= 0) B[i] = ID.vine | (s << 10); }
        } else if (cb === BI.geode_caverns) {
          if (fl) { if (r < 0.5) B[below] = r < 0.07 ? ID.geode_crystal : ID.geode_shell; if (r > 0.93) { B[below] = ID.geode_shell; B[i] = r > 0.965 ? ID.geode_cluster : ID.quartz_cluster; } }
          else if (ce) { if (r < 0.5) B[above] = r < 0.08 ? ID.geode_crystal : ID.geode_shell; if (r > 0.95) B[i] = ID.geode_cluster; }
        } else if (cb === BI.dripstone_caves) {
          if (fl) { if (r < 0.55) B[below] = ID.dripstone; if (r > 0.9) B[i] = ID.dripstone_spike; if (r > 0.975 && B[above] === 0) { B[i] = ID.dripstone; B[above] = ID.dripstone_spike; } }
          else if (ce) { if (r < 0.55) B[above] = ID.dripstone; if (r > 0.86) B[i] = ID.dripstone_spike | (1 << 10); }
        } else if (cb === BI.magma_depths) {
          if (fl && r < 0.22) B[below] = ID.magma_rock; else if (fl && r < 0.27) B[below] = ID.basalt; else if (ce && r < 0.2) B[above] = ID.basalt;
        } else {
          if (!fl && !ce && r < 0.012) { const s = side(); if (s >= 0 && y < 40) B[i] = ID.glow_lichen | (s << 10); }
          else if (fl && r < 0.004 && y < 45) B[i] = r < 0.002 ? ID.brown_mushroom : ID.red_mushroom;
          else if (fl && r > 0.996 && y < 20) B[i] = ID.glowcap;
        }
      }
    }

    function ores(P, cx, cz, cols) {
      const spec = [
        // block, veins, ymin, ymax, size
        ['coal', 18, -4, 150, 14], ['copper', 11, -16, 96, 10], ['tin', 8, -24, 82, 8], ['iron', 13, -58, 74, 8],
        ['silver', 4, -58, 22, 7], ['gold', 3, -60, 6, 7], ['sapphire', 2, -60, -12, 4], ['ruby', 2, -60, -22, 4], ['quartz', 3, -34, 40, 6], ['amber', 3, 36, 56, 5], ['sparkdust', 5, -60, 8, 7]];
      for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
        const r = PH.rng(PH.hashI(seed ^ 0x0e5, ncx, 0, ncz));
        for (let s = 0; s < spec.length; s++) {
          const [name, count, y0, y1, size] = spec[s];
          const ore = ID[name + '_ore'], deep = name === 'amber' ? ore : ID['deep_' + name + '_ore'];
          for (let v = 0; v < count; v++) {
            let x = ncx * 16 + r.int(16), y = y0 + r.int(y1 - y0), z = ncz * 16 + r.int(16);
            if (name === 'coal' && r() < 0.35) y = 60 + r.int(60);
            const steps = 2 + r.int(size);
            for (let k = 0; k < steps; k++) {
              const o = P.get(x, y, z);
              if (o === ID.stone || o === ID.granite || o === ID.limestone) { if (name !== 'amber' || o === ID.limestone) P.set(x, y, z, ore); }
              else if (o === ID.slate) P.set(x, y, z, deep);
              const o2 = P.get(x + 1, y, z);
              if (k % 2 === 0 && (o2 === ID.stone || o2 === ID.slate) && name !== 'amber') P.set(x + 1, y, z, o2 === ID.slate ? deep : ore);
              const a = r.int(6); x += PH.DIRS[a][0]; y += name === 'amber' ? 0 : PH.DIRS[a][1]; z += PH.DIRS[a][2];
            }
          }
        }
      }
    }

    function geodes(P, cx, cz) {
      for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
        const r = PH.rng(PH.hashI(seed ^ 0x9e0de, ncx, 1, ncz));
        if (r() > 0.035) continue;
        const gx = ncx * 16 + r.int(16), gy = -36 + r.int(62), gz = ncz * 16 + r.int(16), rad = 4 + r() * 3;
        for (let y = Math.floor(gy - rad - 1); y <= gy + rad + 1; y++) for (let z = Math.floor(gz - rad - 1); z <= gz + rad + 1; z++) for (let x = Math.floor(gx - rad - 1); x <= gx + rad + 1; x++) {
          const o = P.get(x, y, z);
          if (o < 0 || o === ID.water || o === ID.lava) continue;
          const d = Math.hypot(x - gx, (y - gy) * 1.15, z - gz) + N3.n3(x / 5, y / 5, z / 5) * 0.8;
          if (d > rad) continue;
          if (d > rad - 1) P.set(x, y, z, ID.geode_shell);
          else if (d > rad - 2) P.set(x, y, z, PH.hashF(seed, x, y, z) < 0.55 ? ID.quartz_block : ID.geode_crystal);
          else P.set(x, y, z, 0);
        }
        for (let k = 0; k < 40; k++) {
          const x = gx + r.int(9) - 4, y = gy + r.int(9) - 4, z = gz + r.int(9) - 4;
          if (P.get(x, y, z) === 0 && P.get(x, y - 1, z) > 0 && PH.T_OPAQUE[P.get(x, y - 1, z) & 1023]) P.set(x, y, z, r() < 0.5 ? ID.geode_cluster : ID.quartz_cluster);
        }
      }
    }

    // waterfalls and lavafalls pouring out of cave walls
    function springs(P, cx, cz) {
      const r = PH.rng(PH.hashI(seed ^ 0x5921, cx, 2, cz));
      for (let k = 0; k < 40; k++) {
        const x = P.x0 + 1 + r.int(14), z = P.z0 + 1 + r.int(14), y = -46 + r.int(100);
        const w = P.get(x, y, z) & 1023;
        if (w !== ID.stone && w !== ID.slate) continue;
        if (P.get(x, y + 1, z) <= 0) continue;
        let dir = -1;
        for (const d of [0, 1, 4, 5]) { const D = PH.DIRS[d]; if (P.get(x + D[0], y, z + D[2]) === 0) { dir = d; break; } }
        if (dir < 0) continue;
        const ax = x + PH.DIRS[dir][0], az = z + PH.DIRS[dir][2];
        let depth = 0; while (depth < 40 && P.get(ax, y - 1 - depth, az) === 0) depth++;
        if (depth < 4) continue;
        const lava = y < 6 ? r() < 0.75 : r() < 0.12;
        const liq = lava ? ID.lava : ID.water;
        P.set(x, y, z, liq);
        P.set(ax, y, az, liq | (1 << 10));
        for (let d = 1; d <= depth; d++) P.set(ax, y - d, az, liq | (16 << 10));
        k += 12;
      }
    }

    // ice spires, icebergs, boulders, reefs
    function surfaceFeatures(P, cx, cz, cols) {
      for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
        const r = PH.rng(PH.hashI(seed ^ 0xfea7, ncx, 3, ncz));
        for (let k = 0; k < 3; k++) {
          const x = ncx * 16 + r.int(16), z = ncz * 16 + r.int(16), c = column2D(x, z), roll = r();
          if (c.biome === BI.ice_fields && roll < 0.3) {
            const hgt = 8 + r.int(r() < 0.15 ? 28 : 12), rad = 1.5 + r() * 2.2, lean = (r() - 0.5) * 0.2;
            for (let y = -2; y < hgt; y++) {
              const rr = rad * (1 - y / hgt) + 0.35;
              for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (dx * dx + dz * dz <= rr * rr) P.set(Math.round(x + dx + lean * y), c.ih + 1 + y, z + dz, (dx + dz + y) % 5 === 0 ? ID.blue_ice : ID.packed_ice);
            }
          } else if ((c.biome === BI.cold_ocean && c.T < -0.25 && roll < 0.09) || (c.biome === BI.ice_fields && c.ih < SEA - 6 && roll < 0.2)) {
            const rad = 3 + r.int(7), up = 3 + r.int(9);
            for (let y = -Math.floor(rad * 0.8); y <= up; y++) {
              const rr = y >= 0 ? rad * Math.pow(1 - y / (up + 1), 0.8) : rad * Math.pow(1 + y / (rad + 1), 0.5);
              for (let dz = -10; dz <= 10; dz++) for (let dx = -10; dx <= 10; dx++) {
                if (Math.hypot(dx, dz) + N3.n3((x + dx) / 4, y / 4, (z + dz) / 4) * 1.6 <= rr) P.set(x + dx, SEA + y, z + dz, y > 1 ? ID.snow_block : y > -2 ? ID.packed_ice : ID.blue_ice);
              }
            }
          } else if (c.biome === BI.warm_ocean && c.ih < SEA - 3 && roll < 0.78) {
            // coral reef mound with branches, fans and tide lamps
            const kind = r.int(5), rad = 1 + r.int(3), cid = ID[PH.CORALS[kind][0] + '_coral'];
            for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
              const hh = Math.floor((rad - Math.hypot(dx, dz) * 0.8) * (0.7 + PH.hashF(seed, x + dx, 9, z + dz)));
              const gc = column2D(x + dx, z + dz).ih;
              for (let y = 0; y <= hh && gc + y < SEA - 1; y++) P.set(x + dx, gc + y, z + dz, cid);
            }
            for (let b = 0; b < 5; b++) {
              let bx = x + r.int(7) - 3, bz = z + r.int(7) - 3, by = column2D(bx, bz).ih + 1;
              const bk = ID[PH.CORALS[(kind + (r() < 0.3 ? 1 : 0)) % 5][0] + '_coral'], len = 1 + r.int(4);
              for (let s = 0; s < len && by < SEA - 2; s++) { P.set(bx, by, bz, bk); by++; if (r() < 0.45) { bx += r.int(3) - 1; bz += r.int(3) - 1; } }
              if (by < SEA - 1) P.set(bx, by, bz, r() < 0.72 ? ID[PH.CORALS[r.int(5)][0] + '_coral_fan'] : ID.water);
            }
            if (r() < 0.22) P.set(x, Math.min(SEA - 2, c.ih + rad + 1), z, ID.tide_lamp);
          } else if ((c.biome === BI.redwood_taiga || c.biome === BI.gloamwood) && roll < 0.05 && c.ih > SEA) {
            const rad = 1.3 + r() * 1.7;
            for (let dy = -2; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dy * 1.2, dz) < rad) P.set(x + dx, c.ih + 1 + dy, z + dz, PH.hashF(seed, x + dx, dy, z + dz) < 0.6 ? ID.mossy_cobblestone : ID.cobblestone);
          }
        }
      }
    }

    function groundCover(P, cx, cz, cols) {
      const x0 = P.x0, z0 = P.z0;
      const flowerSets = {
        [BI.plains]: ['sunpetal', 'whitedaisy', 'cornstar'], [BI.flower_meadow]: ['sunpetal', 'redwick', 'bluecup', 'foxspire', 'emberlily', 'rosemallow', 'cornstar', 'whitedaisy', 'goldpuff', 'mintsprig'],
        [BI.oak_forest]: ['violet', 'redwick', 'whitedaisy'], [BI.birch_forest]: ['snowdrop', 'violet', 'bluecup'], [BI.gloamwood]: ['inkbloom', 'violet'],
        [BI.redwood_taiga]: ['violet', 'foxspire'], [BI.snowy_tundra]: ['snowdrop'], [BI.savanna]: ['goldpuff', 'emberlily'], [BI.jungle]: ['emberlily', 'mintsprig', 'rosemallow'],
        [BI.mangrove_swamp]: ['marshbell'], [BI.cherry_hills]: ['rosemallow', 'whitedaisy', 'snowdrop'], [BI.river]: ['marshbell'], [BI.alpine_peaks]: ['bluecup', 'snowdrop']
      };
      const grassP = { [BI.plains]: 0.09, [BI.flower_meadow]: 0.14, [BI.oak_forest]: 0.07, [BI.birch_forest]: 0.08, [BI.gloamwood]: 0.06, [BI.redwood_taiga]: 0.07, [BI.savanna]: 0.2, [BI.jungle]: 0.26, [BI.mangrove_swamp]: 0.09, [BI.cherry_hills]: 0.09, [BI.alpine_peaks]: 0.04 };
      const flowerP = { [BI.flower_meadow]: 0.17, [BI.plains]: 0.012, [BI.cherry_hills]: 0.035, [BI.jungle]: 0.012, [BI.mangrove_swamp]: 0.02, [BI.alpine_peaks]: 0.01 };
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const c = cols[z * 16 + x], b = c.biome, wx = x0 + x, wz = z0 + z;
        let h = c.ih;
        if (h < -60 || h >= 250) continue;
        const r = PH.hashF(seed ^ 0xc0ffee, wx, 5, wz), r2 = PH.hashF(seed ^ 0xbee, wx, 6, wz);
        const ground = P.get(wx, h, wz) & 1023;
        if (P.get(wx, h + 1, wz) < 0) continue;
        if (h < SEA) {
          // sea floor
          if (!PH.T_OPAQUE[ground] || (P.get(wx, h + 1, wz) & 1023) !== ID.water) { }
          else if (b === BI.cold_ocean || b === BI.deep_ocean || b === BI.warm_ocean) {
            const forest = N2.n2(wx / 28 + 3, wz / 28);
            if (b !== BI.warm_ocean && forest > 0.18 && r < 0.18 && h < SEA - 4) { const len = 2 + Math.floor(r2 * Math.min(16, SEA - h - 2)); for (let k = 1; k <= len; k++) if ((P.get(wx, h + k, wz) & 1023) === ID.water) P.set(wx, h + k, wz, ID.kelp); }
            else if (r < (b === BI.warm_ocean ? 0.2 : 0.09)) P.set(wx, h + 1, wz, ID.seagrass);
            else if (b === BI.warm_ocean && r < 0.25) P.set(wx, h + 1, wz, ID[PH.CORALS[Math.floor(r2 * 5)][0] + '_coral_fan']);
          } else if (r < 0.08 && h < SEA - 1) P.set(wx, h + 1, wz, ID.seagrass);
          if ((b === BI.mangrove_swamp || (b === BI.river && c.T > 0.15)) && r2 < 0.09 && (P.get(wx, SEA, wz) & 1023) === ID.water && P.get(wx, SEA + 1, wz) === 0) P.set(wx, SEA + 1, wz, ID.lily_pad);
          continue;
        }
        if (P.get(wx, h + 1, wz) !== 0) continue;
        const grassy = ground === ID.grass_block || ground === ID.podzol || ground === ID.moss_block || ground === ID.snowy_grass;
        // reeds beside water
        if (h === SEA && (grassy || ground === ID.sand || ground === ID.mud) && r < 0.13 && (c.T > -0.2)) {
          let wet = false;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = column2D(wx + dx, wz + dz); if (nc.ih < SEA) wet = true; }
          if (wet) { const len = 1 + Math.floor(r2 * 3); for (let k = 1; k <= len; k++) P.air(wx, h + k, wz, ID.reeds); continue; }
        }
        if (b === BI.desert || b === BI.badlands) {
          if ((ground === ID.sand || ground === ID.red_sand)) {
            if (r < 0.006 && x > 0 && x < 15 && z > 0 && z < 15 && hasRoom(P, wx, h + 1, wz)) { const len = 2 + Math.floor(r2 * 3); for (let k = 1; k <= len; k++) P.air(wx, h + k, wz, ID.cactus); }
            else if (r < 0.018) P.air(wx, h + 1, wz, ID.dead_bush);
          } else if (r < 0.006) P.air(wx, h + 1, wz, ID.dead_bush);
          continue;
        }
        if (!grassy) continue;
        const patch = N2.n2(wx / 17 - 60, wz / 17 + 11);
        const fs = flowerSets[b];
        const fp = (flowerP[b] || 0.003) * (patch > 0.35 ? 3 : 0.6);
        if (fs && r < fp) {
          const pickN = Math.floor((N2.n2(wx / 23 + 99, wz / 23) * 0.5 + 0.5) * fs.length * 1.7 + (r2 < 0.2 ? 1 : 0)) % fs.length;
          P.set(wx, h + 1, wz, ID[fs[pickN]]);
        } else if (r2 < (grassP[b] || 0) * (patch > -0.2 ? 1.3 : 0.5)) {
          const ferny = (b === BI.redwood_taiga || b === BI.jungle || b === BI.gloamwood) && r < 0.55;
          P.set(wx, h + 1, wz, ferny ? ID.fern : ID.short_grass);
        } else if ((b === BI.redwood_taiga) && r < 0.022 && patch > 0.1) P.set(wx, h + 1, wz, ID.berry_bush | (6 << 10));
        else if ((b === BI.gloamwood) && r < 0.04) P.set(wx, h + 1, wz, r2 < 0.45 ? ID.brown_mushroom : r2 < 0.9 ? ID.red_mushroom : ID.glowcap);
        else if ((b === BI.oak_forest || b === BI.jungle || b === BI.plains) && r < (b === BI.jungle ? 0.05 : b === BI.plains ? 0.002 : 0.012)) P.set(wx, h + 1, wz, ID.bush);
        else if (b === BI.plains && r > 0.9993) P.set(wx, h + 1, wz, ID.pumpkin);
        else if (b === BI.jungle && r > 0.996) P.set(wx, h + 1, wz, ID.melon);
        else if (b === BI.jungle && patch > 0.52 && r < 0.2) { const len = 4 + Math.floor(r2 * 40) % 9; for (let k = 1; k <= len; k++) P.air(wx, h + k, wz, ID.bamboo); }
      }
    }
    function hasRoom(P, x, y, z) { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (P.get(x + dx, y, z + dz) !== 0) return false; return true; }

    function snowCap(P, cols) {
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const c = cols[z * 16 + x], b = c.biome;
        if (!(b === BI.snowy_tundra || b === BI.ice_fields || (b === BI.alpine_peaks && c.ih > 110))) continue;
        let y = Math.min(250, c.ih + 40);
        while (y > c.ih - 3 && P.b[PH.idx(x, y, z)] === 0) y--;
        const top = P.b[PH.idx(x, y, z)] & 1023;
        if (y < SEA) continue;
        if (PH.T_OPAQUE[top] && top !== ID.ice && top !== ID.snow_block && P.b[PH.idx(x, y + 1, z)] === 0) P.b[PH.idx(x, y + 1, z)] = ID.snow_layer;
        else if (PH.T_R[top] === R.CUTOUT && PH.BLOCKS[top].snd === 'leaves') P.b[PH.idx(x, y + 1, z)] = ID.snow_layer;
      }
    }

    // ---- trees ------------------------------------------------------------------------------
    const TREE_DENSITY = {
      [BI.plains]: [['oak', 0.012]], [BI.flower_meadow]: [['oak', 0.01], ['birch', 0.012]], [BI.oak_forest]: [['oak', 0.42], ['oak_big', 0.05], ['birch', 0.05]],
      [BI.birch_forest]: [['birch', 0.5], ['birch_tall', 0.08]], [BI.gloamwood]: [['gloam', 0.21], ['shroom_red', 0.055], ['shroom_brown', 0.05], ['shroom_gloam', 0.075]],
      [BI.redwood_taiga]: [['redwood_giant', 0.055], ['redwood', 0.13], ['spruce', 0.11]], [BI.snowy_tundra]: [['spruce', 0.03]], [BI.alpine_peaks]: [['spruce', 0.05]],
      [BI.savanna]: [['acacia', 0.055], ['baobab', 0.008]], [BI.jungle]: [['jungle_giant', 0.075], ['jungle', 0.34], ['jungle_bush', 0.2]],
      [BI.mangrove_swamp]: [['mangrove', 0.3]], [BI.cherry_hills]: [['cherry', 0.16]], [BI.river]: [['oak', 0.01]],
    };
    const TREE_CELL = 5;
    function trees(P, cx, cz) {
      const ax = Math.floor((P.x0 - 12) / TREE_CELL), bx = Math.floor((P.x0 + 27) / TREE_CELL);
      const az = Math.floor((P.z0 - 12) / TREE_CELL), bz = Math.floor((P.z0 + 27) / TREE_CELL);
      for (let gz = az; gz <= bz; gz++) for (let gx = ax; gx <= bx; gx++) {
        const r = PH.rng(PH.hashI(seed ^ 0x7ee5, gx, 11, gz));
        const x = gx * TREE_CELL + r.int(4), z = gz * TREE_CELL + r.int(4);
        const c = column2D(x, z), set = TREE_DENSITY[c.biome];
        if (!set) continue;
        let roll = r(), type = null;
        for (const [t, p] of set) { if (roll < p) { type = t; break; } roll -= p; }
        if (!type) continue;
        const y = c.ih;
        const minY = type === 'mangrove' ? SEA - 3 : SEA + 1;
        if (y < minY || y > 190) continue;
        if (c.biome === BI.alpine_peaks && y > 124) continue;
        if (y - 1 > -60 && gen.carvedAt(x, y, z)) continue;
        if (PH.structureBlocks && PH.structureBlocks(gen, x, z)) continue;
        buildTree(P, type, x, y + 1, z, r);
      }
    }
    function blob(P, cx, cy, cz, rx, ry, leaf, r, ragged = 0.35) {
      const R2 = Math.ceil(rx);
      for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) for (let dz = -R2; dz <= R2; dz++) for (let dx = -R2; dx <= R2; dx++) {
        const d = (dx * dx + dz * dz) / (rx * rx) + (dy * dy) / (ry * ry);
        if (d > 1.0) continue;
        if (d > 0.6 && PH.hashF(seed ^ 0x1eaf, cx + dx, cy + dy, cz + dz) < ragged) continue;
        P.air(cx + dx, cy + dy, cz + dz, leaf);
      }
    }
    function limb(P, x, y, z, dx, dy, dz, len, log) {
      let px = x + 0.5, py = y + 0.5, pz = z + 0.5;
      const ax = Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > Math.abs(dz) ? 1 : Math.abs(dz) > Math.abs(dy) ? 2 : 0;
      for (let i = 0; i < len; i++) { px += dx; py += dy; pz += dz; P.soft(Math.floor(px), Math.floor(py), Math.floor(pz), log | (ax << 10)); }
      return [Math.floor(px), Math.floor(py), Math.floor(pz)];
    }
    function trunk(P, x, y, z, h, log, w = 1) {
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < w; dz++) P.soft(x + dx, y + dy, z + dz, log);
      // roots down to the ground so nothing floats on slopes
      for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < w; dz++) {
        const gh = column2D(x + dx, z + dz).ih;
        for (let yy = gh + 1; yy < y; yy++) P.soft(x + dx, yy, z + dz, log);
      }
    }
    function vines(P, cx, cy, cz, rad, r, n) {
      for (let k = 0; k < n; k++) {
        const a = r() * 6.283, x = cx + Math.round(Math.cos(a) * rad), z = cz + Math.round(Math.sin(a) * rad);
        const face = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 1 : 0) : (Math.sin(a) > 0 ? 5 : 4);
        const len = 2 + r.int(6);
        for (let i = 0; i < len; i++) P.air(x, cy - i, z, ID.vine | (face << 10));
      }
    }
    function buildTree(P, type, x, y, z, r) {
      const L = (n) => ID[n + '_log'], F = (n) => ID[n + '_leaves'];
      switch (type) {
        case 'oak': {
          const h = 4 + r.int(3);
          blob(P, x, y + h - 1, z, 2.6, 1.9, F('oak'), r); blob(P, x, y + h + 1, z, 1.6, 1.3, F('oak'), r, 0.25);
          trunk(P, x, y, z, h, L('oak')); break;
        }
        case 'oak_big': {
          const h = 7 + r.int(4);
          trunk(P, x, y, z, h, L('oak'));
          for (let b = 0; b < 4; b++) { const a = b * 1.57 + r() * 0.9; const e = limb(P, x, y + h - 4 + r.int(3), z, Math.cos(a) * 0.9, 0.55, Math.sin(a) * 0.9, 3 + r.int(2), L('oak')); blob(P, e[0], e[1] + 1, e[2], 2.7, 1.9, F('oak'), r); }
          blob(P, x, y + h + 1, z, 3.2, 2.4, F('oak'), r); break;
        }
        case 'birch': case 'birch_tall': {
          const h = (type === 'birch' ? 5 : 9) + r.int(3);
          blob(P, x, y + h - 1, z, 2.1, 2.6, F('birch'), r, 0.3); blob(P, x, y + h + 1, z, 1.2, 1.4, F('birch'), r, 0.15);
          trunk(P, x, y, z, h, L('birch')); break;
        }
        case 'gloam': {
          const h = 9 + r.int(6);
          trunk(P, x, y, z, h, L('gloam'), 2);
          for (let b = 0; b < 5; b++) {
            const a = b * 1.257 + r() * 0.8, sy = y + h - 5 + r.int(4);
            const e = limb(P, x + (Math.cos(a) > 0 ? 1 : 0), sy, z + (Math.sin(a) > 0 ? 1 : 0), Math.cos(a), 0.35 + r() * 0.4, Math.sin(a), 3 + r.int(3), L('gloam'));
            blob(P, e[0], e[1] + 1, e[2], 3.3, 1.8, F('gloam'), r, 0.3);
            if (r() < 0.5) vines(P, e[0], e[1] - 1, e[2], 2, r, 3);
          }
          blob(P, x, y + h + 1, z, 4.4, 2.6, F('gloam'), r, 0.25);
          for (const [dx, dz] of [[-1, 0], [2, 1], [0, 2], [1, -1]]) if (r() < 0.7) P.soft(x + dx, y, z + dz, L('gloam'));
          break;
        }
        case 'shroom_red': case 'shroom_brown': case 'shroom_gloam': {
          const h = 5 + r.int(6), cap = type === 'shroom_red' ? ID.red_cap : type === 'shroom_brown' ? ID.brown_cap : ID.gloam_cap;
          const rad = 3 + r.int(2);
          if (type === 'shroom_red') {
            for (let dy = 0; dy < 4; dy++) { const rr = dy === 3 ? rad - 2 : dy === 2 ? rad - 0.6 : rad; for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) { const d = Math.hypot(dx, dz); if (d <= rr + 0.2 && (dy >= 2 || d > rr - 1.2)) P.air(x + dx, y + h - 2 + dy, z + dz, cap); } }
          } else {
            for (let dz = -rad - 1; dz <= rad + 1; dz++) for (let dx = -rad - 1; dx <= rad + 1; dx++) { const d = Math.hypot(dx, dz); if (d <= rad + 1.2) P.air(x + dx, y + h, z + dz, cap); if (d <= rad - 1.4) P.air(x + dx, y + h + 1, z + dz, cap); if (type === 'shroom_gloam' && d > rad && d <= rad + 1.2 && PH.hashF(seed, x + dx, 1, z + dz) < 0.35) P.air(x + dx, y + h - 1, z + dz, cap); }
          }
          trunk(P, x, y, z, h, ID.mushroom_stem); break;
        }
        case 'redwood': {
          const h = 14 + r.int(10);
          for (let i = 0; i < h - 5; i += 2) { const rr = Math.max(1.1, 3.4 * (1 - i / h) + (i % 4 === 0 ? 0.4 : -0.5)); blob(P, x, y + 6 + i, z, rr, 0.9, F('redwood'), r, 0.25); }
          blob(P, x, y + h, z, 1.1, 2, F('redwood'), r, 0.1);
          trunk(P, x, y, z, h, L('redwood')); break;
        }
        case 'redwood_giant': {
          const h = 30 + r.int(18);
          trunk(P, x, y, z, h, L('redwood'), 2);
          for (let i = Math.floor(h * 0.45); i < h; i += 2) {
            const rr = 2.2 + 3.8 * (1 - i / h) + r() * 0.8;
            const a = r() * 6.283;
            blob(P, x + Math.round(Math.cos(a) * 1.2), y + i, z + Math.round(Math.sin(a) * 1.2), rr, 1.15, F('redwood'), r, 0.3);
          }
          blob(P, x, y + h + 1, z, 2.2, 3, F('redwood'), r, 0.2);
          for (const [dx, dz] of [[-1, 0], [2, 0], [0, -1], [1, 2], [-1, 1], [2, 1]]) if (r() < 0.55) { const len = 1 + r.int(3); for (let k = 0; k < len; k++) P.soft(x + dx, y + k, z + dz, L('redwood')); }
          break;
        }
        case 'spruce': {
          const h = 6 + r.int(5);
          for (let i = 0; i < h - 1; i++) { const rr = ((h - i) % 2 === 0 ? 2.6 : 1.5) * (1 - i / (h + 3)) + 0.45; blob(P, x, y + 2 + i, z, rr, 0.6, F('spruce'), r, 0.12); }
          P.air(x, y + h + 1, z, F('spruce')); P.air(x, y + h, z, F('spruce'));
          trunk(P, x, y, z, h, L('spruce')); break;
        }
        case 'acacia': {
          const h = 4 + r.int(3), a = r() * 6.283;
          trunk(P, x, y, z, h - 1, L('acacia'));
          const e = limb(P, x, y + h - 2, z, Math.cos(a) * 0.8, 0.7, Math.sin(a) * 0.8, 3 + r.int(2), L('acacia'));
          blob(P, e[0], e[1] + 1, e[2], 3.9, 0.9, F('acacia'), r, 0.2); blob(P, e[0], e[1] + 2, e[2], 2.2, 0.7, F('acacia'), r, 0.15);
          if (r() < 0.7) { const e2 = limb(P, x, y + h - 3, z, -Math.cos(a) * 0.9, 0.7, -Math.sin(a) * 0.9, 2 + r.int(2), L('acacia')); blob(P, e2[0], e2[1] + 1, e2[2], 2.7, 0.8, F('acacia'), r, 0.2); }
          break;
        }
        case 'baobab': {
          const h = 9 + r.int(5);
          for (let dy = -2; dy < h; dy++) {
            const rr = 2.5 + Math.sin(Math.min(1, (dy + 2) / h) * 3.14) * 0.8 - (dy > h - 3 ? 0.8 : 0);
            for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (Math.hypot(dx, dz) <= rr) P.soft(x + dx, y + dy, z + dz, L('baobab'));
          }
          for (let b = 0; b < 5; b++) { const a = b * 1.257 + r() * 0.6; const e = limb(P, x, y + h - 2, z, Math.cos(a), 0.55, Math.sin(a), 4 + r.int(3), L('baobab')); blob(P, e[0], e[1] + 1, e[2], 2.6, 1.0, F('baobab'), r, 0.25); }
          blob(P, x, y + h + 1, z, 2.8, 1.1, F('baobab'), r, 0.2); break;
        }
        case 'jungle': {
          const h = 6 + r.int(8);
          trunk(P, x, y, z, h, L('jungle'));
          blob(P, x, y + h, z, 3.2, 1.6, F('jungle'), r, 0.3); blob(P, x, y + h + 2, z, 1.8, 1.0, F('jungle'), r, 0.2);
          vines(P, x, y + h - 1, z, 3, r, 5);
          if (h > 8) { const a = r() * 6.28; const e = limb(P, x, y + h - 4, z, Math.cos(a), 0.3, Math.sin(a), 3, L('jungle')); blob(P, e[0], e[1] + 1, e[2], 2.0, 1.0, F('jungle'), r, 0.3); }
          break;
        }
        case 'jungle_giant': {
          const h = 20 + r.int(11);
          trunk(P, x, y, z, h, L('jungle'), 2);
          // buttress roots
          for (const [ox, oz, dx, dz] of [[-1, 0, -1, 0], [2, 1, 1, 0], [1, -1, 0, -1], [0, 2, 0, 1]]) {
            const len = 2 + r.int(3);
            for (let k = 0; k < len; k++) { const rx = x + ox + dx * k, rz = z + oz + dz * k, gh = column2D(rx, rz).ih; for (let yy = gh + 1; yy <= y + (len - k) * 2 - 2; yy++) P.soft(rx, yy, rz, L('jungle')); }
          }
          for (let b = 0; b < 4; b++) { const a = b * 1.57 + r(); const sy = y + Math.floor(h * (0.55 + 0.1 * b)); const e = limb(P, x, sy, z, Math.cos(a), 0.3, Math.sin(a), 4 + r.int(3), L('jungle')); blob(P, e[0], e[1] + 1, e[2], 3.4, 1.4, F('jungle'), r, 0.3); vines(P, e[0], e[1], e[2], 3, r, 4); }
          blob(P, x, y + h, z, 5.6, 2.0, F('jungle'), r, 0.28); blob(P, x + 1, y + h + 2, z + 1, 3.4, 1.4, F('jungle'), r, 0.2);
          vines(P, x, y + h - 1, z, 5, r, 10);
          for (let k = 2; k < h - 2; k += 1) if (r() < 0.35) { const f = r.int(4); const off = [[-1, 0, 0], [2, 0, 1], [0, -1, 4], [1, 2, 5]][f]; P.air(x + off[0], y + k, z + off[1], ID.vine | (off[2] << 10)); }
          break;
        }
        case 'jungle_bush': {
          P.soft(x, y, z, L('jungle')); blob(P, x, y + 1, z, 2.2, 1.2, F('jungle'), r, 0.3); break;
        }
        case 'mangrove': {
          const lift = 2 + r.int(3), h = 4 + r.int(4), base = Math.max(y, SEA) + lift;
          for (let b = 0; b < 5; b++) {
            const a = b * 1.257 + r() * 0.5, reach = 1.5 + r() * 2;
            for (let s = 0; s <= 8; s++) {
              const t = s / 8, rx = Math.round(x + Math.cos(a) * reach * t), rz = Math.round(z + Math.sin(a) * reach * t);
              const gy = column2D(rx, rz).ih, ry = Math.round(base - (base - gy) * t * t);
              P.soft(rx, ry, rz, L('mangrove'));
              if (s === 8) for (let yy = gy; yy <= ry; yy++) P.soft(rx, yy, rz, L('mangrove'));
            }
          }
          for (let k = 0; k < h; k++) P.soft(x, base + k, z, L('mangrove'));
          blob(P, x, base + h, z, 3.3, 1.8, F('mangrove'), r, 0.3); blob(P, x, base + h + 2, z, 1.8, 1, F('mangrove'), r, 0.2);
          vines(P, x, base + h - 1, z, 3, r, 6); break;
        }
        case 'cherry': {
          const h = 4 + r.int(3);
          trunk(P, x, y, z, h, L('cherry'));
          const a0 = r() * 6.283;
          for (let b = 0; b < 3; b++) {
            const a = a0 + b * 2.1 + r() * 0.4;
            const e = limb(P, x, y + h - 2 + r.int(2), z, Math.cos(a) * 0.85, 0.6, Math.sin(a) * 0.85, 3 + r.int(3), L('cherry'));
            blob(P, e[0], e[1] + 1, e[2], 3.1, 1.9, F('cherry'), r, 0.35);
            for (let k = 0; k < 5; k++) P.air(e[0] + r.int(5) - 2, e[1] - 1 - r.int(2), e[2] + r.int(5) - 2, F('cherry'));
          }
          blob(P, x, y + h + 2, z, 3.0, 2.0, F('cherry'), r, 0.35); break;
        }
      }
    }
    gen.buildTree = buildTree;

    // =====================================================================================
    // THE CINDER DEEP
    // =====================================================================================
    function cinderBiome(x, z) {
      const a = N.fbm2(x / 260 + 5, z / 260 - 9, 2) * 1.6, b = N2.fbm2(x / 220 - 31, z / 220 + 3, 2) * 1.6;
      if (a > 0.34) return BI.lava_sea;
      if (b > 0.22) return BI.fungus_forest;
      if (b < -0.22) return BI.basalt_forest;
      return BI.ash_plains;
    }
    function cinderDensity(x, y, z, sea) {
      let d = NC.n3(x / 78, y / 44, z / 78) * 0.9 + NC2.n3(x / 31, y / 24, z / 31) * 0.38;
      if (y < 40) d += smooth(40, 10, y) * 1.15 - sea * 0.75 * smooth(14, 30, y);
      if (y > 88) d += smooth(88, 122, y) * 1.4;
      d -= 0.12 + sea * 0.2;
      return d;
    }
    function cinderColumn(cx, cz) {
      const blocks = new Uint16Array(PH.C.COL_VOL), biomes = new Uint8Array(256);
      const x0 = cx * 16, z0 = cz * 16, NY = 34;
      const lat = new Float32Array(5 * 5 * NY);
      const seaW = (x, z) => smooth(0.18, 0.46, N.fbm2(x / 260 + 5, z / 260 - 9, 2) * 1.6);
      for (let k = 0; k < 5; k++) for (let i = 0; i < 5; i++) { const sw = seaW(x0 + i * 4, z0 + k * 4); for (let j = 0; j < NY; j++) lat[(j * 5 + k) * 5 + i] = cinderDensity(x0 + i * 4, j * 4, z0 + k * 4, sw); }
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const wx = x0 + x, wz = z0 + z, bm = cinderBiome(wx, wz); biomes[z * 16 + x] = bm;
        const ix = Math.min(3, x >> 2), iz = Math.min(3, z >> 2), tx = (x - ix * 4) / 4, tz = (z - iz * 4) / 4;
        for (let y = 0; y <= 131; y++) {
          const j = y >> 2, ty = (y - j * 4) / 4;
          const at = (jj) => { const o = (jj * 5 + iz) * 5 + ix; return lerp(lerp(lat[o], lat[o + 1], tx), lerp(lat[o + 5], lat[o + 6], tx), tz); };
          const d = lerp(at(j), at(j + 1), ty);
          const i = x | (z << 4) | ((y + 64) << 8);
          let v = 0;
          if (y <= (PH.hashI(seed, wx, y, wz) & 3) || y >= 127 - (PH.hashI(seed, wx, y + 3, wz) & 3)) v = ID.bedrock;
          else if (y >= 127) v = ID.cinder_rock;
          else if (d > 0) {
            v = ID.cinder_rock;
            const s = N3.n3(wx / 14, y / 11, wz / 14);
            if (bm === BI.basalt_forest && s > 0.15) v = ID.basalt;
            else if (s < -0.55) v = ID.magma_rock;
            else if (s > 0.6) v = ID.glassrock;
          } else if (y <= 31) v = ID.lava;
          blocks[i] = v;
        }
        // surface dressing on cave floors
        for (let y = 126; y > 2; y--) {
          const i = x | (z << 4) | ((y + 64) << 8);
          if (blocks[i] !== 0) continue;
          const below = blocks[i - 256] & 1023;
          if (below === ID.cinder_rock || below === ID.basalt) {
            const rr = PH.hashF(seed ^ 0xa5, wx, y, wz);
            if (bm === BI.ash_plains) { blocks[i - 256] = ID.ash_block; if ((blocks[i - 512] & 1023) === ID.cinder_rock) blocks[i - 512] = ID.ash_block; if (rr < 0.004) blocks[i] = ID.fire; else if (rr < 0.012) blocks[i] = ID.dead_bush; }
            else if (bm === BI.fungus_forest) { blocks[i - 256] = ID.ash_moss; if (rr < 0.06) blocks[i] = ID.fern; else if (rr < 0.085) blocks[i] = ID.glowcap; else if (rr < 0.095) blocks[i] = ID.red_mushroom; }
            else if (rr < 0.006) blocks[i] = ID.fire;
          }
          const above = blocks[i + 256] & 1023;
          if (above === ID.cinder_rock && y > 70) { const rr = PH.hashF(seed ^ 0x51, wx, y, wz); if (rr < 0.006) { blocks[i + 256] = ID.shroomlight; if (rr < 0.002) blocks[i] = ID.shroomlight; } }
        }
      }
      const P = new Placer(cx, cz, blocks);
      // ember ore and quartz veins
      for (let ncz = cz - 1; ncz <= cz + 1; ncz++) for (let ncx = cx - 1; ncx <= cx + 1; ncx++) {
        const r = PH.rng(PH.hashI(seed ^ 0xe3be5, ncx, 4, ncz));
        for (let v = 0; v < 15; v++) {
          let x = ncx * 16 + r.int(16), y = 6 + r.int(112), z = ncz * 16 + r.int(16);
          const id = v < 6 ? ID.ember_ore : v < 11 ? ID.quartz_ore : ID.gold_ore;
          for (let k = 0; k < 2 + r.int(v < 6 ? 4 : 8); k++) { const o = P.get(x, y, z) & 1023; if (o === ID.cinder_rock || o === ID.basalt) P.set(x, y, z, id); const a = r.int(6); x += PH.DIRS[a][0]; y += PH.DIRS[a][1]; z += PH.DIRS[a][2]; }
        }
        // lavafalls from the ceiling
        for (let f = 0; f < 2; f++) {
          const x = ncx * 16 + 2 + r.int(12), z = ncz * 16 + 2 + r.int(12);
          if (r() > 0.4) continue;
          if (ncx !== cx || ncz !== cz) continue;
          let y = 118; while (y > 40 && P.get(x, y, z) !== 0) y--;
          if (y <= 44 || (P.get(x, y + 1, z) <= 0)) continue;
          P.set(x, y + 1, z, ID.lava);
          for (let yy = y; yy > 1 && P.get(x, yy, z) === 0; yy--) P.set(x, yy, z, ID.lava | (16 << 10));
        }
        // basalt pillars and giant cinder fungi (may span chunk borders)
        for (let k = 0; k < 14; k++) {
          const x = ncx * 16 + r.int(16), z = ncz * 16 + r.int(16), bm = cinderBiome(x, z), roll = r();
          if (bm === BI.basalt_forest && roll < 0.55) {
            const rad = r() < 0.2 ? 2.4 : 1.2 + r() * 0.7;
            for (let y = 24; y < 126; y++) {
              const rr = rad * (0.75 + 0.45 * Math.abs(y - 75) / 50) + (PH.hashF(seed, x, y >> 2, z) - 0.5) * 0.5;
              for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dz) <= rr) { const o = P.get(x + dx, y, z + dz); if (o === 0 || o === ID.lava) P.set(x + dx, y, z + dz, ID.basalt); }
            }
          } else if (bm === BI.fungus_forest && roll < 0.42) {
            let y = 40 + r.int(40);
            while (y > 30 && cinderSolid(x, y, z) <= 0) y--;
            if (y <= 31 || cinderSolid(x, y + 6, z) > 0) continue;
            const h = 6 + r.int(12), rad = 2.5 + r() * 3;
            for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) { const d = Math.hypot(dx, dz); if (d <= rad) { P.air(x + dx, y + h + (d < rad - 1.5 ? 1 : 0), z + dz, ID.fungus_cap); if (d < rad - 2.4) P.air(x + dx, y + h + 2, z + dz, ID.fungus_cap); if (d > rad - 1.2 && PH.hashF(seed, x + dx, y, z + dz) < 0.28) P.air(x + dx, y + h - 1, z + dz, ID.shroomlight); } }
            for (let dy = -2; dy <= h; dy++) P.soft(x, y + dy, z, ID.fungus_stem);
          }
        }
      }
      if (PH.applyStructures) PH.applyStructures(gen, P);
      return { blocks, biomes, tiles: P.tiles, ents: P.ents };
    }
    function cinderSolid(x, y, z) {
      const x0 = Math.floor(x / 4) * 4, z0 = Math.floor(z / 4) * 4, y0 = Math.floor(y / 4) * 4, tx = (x - x0) / 4, ty = (y - y0) / 4, tz = (z - z0) / 4;
      const seaW = (a, b) => smooth(0.18, 0.46, N.fbm2(a / 260 + 5, b / 260 - 9, 2) * 1.6);
      let s = 0;
      for (let i = 0; i < 8; i++) { const px = x0 + (i & 1) * 4, py = y0 + ((i >> 1) & 1) * 4, pz = z0 + ((i >> 2) & 1) * 4; s += cinderDensity(px, py, pz, seaW(px, pz)) * ((i & 1) ? tx : 1 - tx) * ((i & 2) ? ty : 1 - ty) * ((i & 4) ? tz : 1 - tz); }
      return s;
    }
    gen.cinderSolid = cinderSolid;

    // =====================================================================================
    // THE PALE REACH
    // =====================================================================================
    function paleShape(x, z) {
      // returns [top, bottom] of the island under (x,z), or null over the void
      const d = Math.hypot(x, z);
      const edge = 74 + N.n2(x / 34, z / 34) * 9 + N.n2(x / 11, z / 11) * 3;
      if (d < edge) {
        const k = 1 - Math.pow(d / edge, 2);
        const top = Math.floor(64 + N2.fbm2(x / 46, z / 46, 3) * 4.5 * smooth(18, 40, d));
        return [top, Math.floor(top - 3 - k * 34 - Math.max(0, N.n2(x / 9, z / 9)) * 14 * k)];
      }
      if (d > 102 && d < 175) { // satellite islets, torn apart during the final fight
        const m = N3.n2(x / 27, z / 27);
        if (m > 0.52) { const k = (m - 0.52) * 2.6; const top = Math.floor(62 + N3.n2(x / 90, z / 90) * 12); return [top, Math.floor(top - 2 - k * 16)]; }
        return null;
      }
      if (d > 520) { // the outer reach
        const m = N.fbm2(x / 105 + 3, z / 105, 3) * 1.6;
        if (m > 0.36) { const k = Math.min(1, (m - 0.36) * 2.4); const top = Math.floor(60 + N2.n2(x / 140, z / 140) * 18 + N2.n2(x / 31, z / 31) * 4); return [top, Math.floor(top - 2 - k * 26)]; }
      }
      return null;
    }
    function paleBiome(x, z) { return paleShape(x, z) ? BI.pale_isles : BI.pale_void; }
    function paleTop(x, z) { const s = paleShape(x, z); return s ? s[0] : -64; }
    function paleColumn(cx, cz) {
      const blocks = new Uint16Array(PH.C.COL_VOL), biomes = new Uint8Array(256);
      const x0 = cx * 16, z0 = cz * 16;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const wx = x0 + x, wz = z0 + z, s = paleShape(wx, wz);
        biomes[z * 16 + x] = s ? BI.pale_isles : BI.pale_void;
        if (!s) continue;
        const [top, bot] = s;
        for (let y = bot; y <= top; y++) {
          let v = ID.pale_stone;
          if (y === top && N.n2(wx / 13, wz / 13) > 0.1) v = ID.pale_moss;
          else if (N3.n3(wx / 9, y / 9, wz / 9) > 0.66) v = ID.void_crystal;
          if (Math.hypot(wx, wz) > 520 && y < top - 1 && PH.hashF(seed ^ 0x9215, wx, y, wz) < 0.006) v = ID.prismite_ore;
          blocks[x | (z << 4) | ((y + 64) << 8)] = v;
        }
        const r = PH.hashF(seed ^ 0x77a1, wx, 3, wz);
        if (r < 0.006 && Math.hypot(wx, wz) > 12) blocks[x | (z << 4) | ((top + 1 + 64) << 8)] = ID.geode_cluster;
        else if (r > 0.994) blocks[x | (z << 4) | ((top + 1 + 64) << 8)] = ID.glowcap;
        if (r > 0.5 && r < 0.5006) for (let k = 1; k <= 3; k++) blocks[x | (z << 4) | ((bot - k + 64) << 8)] = ID.void_crystal;
      }
      const P = new Placer(cx, cz, blocks);
      if (PH.applyStructures) PH.applyStructures(gen, P);
      return { blocks, biomes, tiles: P.tiles, ents: P.ents };
    }
    gen.paleShape = paleShape;

    gen.column = function (cx, cz) {
      const out = dim === 0 ? overworldColumn(cx, cz) : dim === 1 ? cinderColumn(cx, cz) : paleColumn(cx, cz);
      out.realms = gen.realms.column(cx, cz); // which Lens each block column wears (see 07_realms.js)
      return out;
    };
    gen.cinderFields = (x, z) => [N.fbm2(x / 260 + 5, z / 260 - 9, 2) * 1.6, N2.fbm2(x / 220 - 31, z / 220 + 3, 2) * 1.6];
    // a gentle, dry, green place near the origin to begin a new world
    gen.findSpawn = function () {
      const good = new Set([BI.plains, BI.flower_meadow, BI.oak_forest, BI.birch_forest, BI.cherry_hills]);
      for (let rad = 0; rad <= 4000; rad += 24) {
        const n = Math.max(1, Math.floor(6.283 * rad / 24));
        for (let i = 0; i < n; i++) {
          const a = i / n * 6.283, x = Math.round(Math.cos(a) * rad), z = Math.round(Math.sin(a) * rad), c = column2D(x, z);
          if (!good.has(c.biome) || c.ih < SEA + 2 || c.ih > 90) continue;
          if (gen.carvedAt(x, c.ih, z) || (PH.structureBlocks && PH.structureBlocks(gen, x, z))) continue;
          return { x: x + 0.5, y: c.ih + 1.05, z: z + 0.5 };
        }
      }
      return { x: 0.5, y: 120, z: 0.5 };
    };
    // find the nearest column (spiral search over pure climate data) that has the wanted biome
    gen.findBiome = function (biomeId, ox = 0, oz = 0, maxR = 9000, step = 48, want = 1) {
      const isIt = (x, z) => gen.biomeAt(x, z) === biomeId;
      for (let rad = 0; rad <= maxR; rad += step) {
        const n = Math.max(1, Math.floor(6.283 * rad / step));
        for (let i = 0; i < n; i++) {
          const a = i / n * 6.283, x = Math.round(ox + Math.cos(a) * rad), z = Math.round(oz + Math.sin(a) * rad);
          if (!isIt(x, z)) continue;
          if (want > 0) { let hits = 0; for (const [dx, dz] of [[40, 0], [-40, 0], [0, 40], [0, -40]]) if (isIt(x + dx, z + dz)) hits++; if (hits < 3) continue; }
          return { x, z, y: gen.heightAt(x, z) };
        }
      }
      return want > 0 ? gen.findBiome(biomeId, ox, oz, maxR, step, 0) : null;
    };
    gen.realms = PH.makeRealms(gen, seed, dim);
    return gen;
  };
})();
