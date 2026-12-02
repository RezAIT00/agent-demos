// ---------------------------------------------------------------------------------------------
// LIGHTING (flood fill of sky light + RGB block light) and MESHING.
// One mesh serves every Lens: per vertex we store position, normal id, face UV, AO, sky light,
// RGB block light, texture layer, exposed-edge flags, a per-block hash, biome tint and material class.
// ---------------------------------------------------------------------------------------------
(function () {
  'use strict';
  const { R, BLOCKS, T_R, T_OPAQUE, T_LOP } = PH;
  const ID = PH.ID;

  // ---- full light for the centre column of a 3x3 neighbourhood -------------------------------
  // Light travels at most 15 blocks, so a 48x48 region gives exact values for the centre 16x16
  // plus its one-block border.
  const W = 48, WW = W * W;
  let scratch = null;
  function getScratch(n) {
    if (!scratch || scratch.size < n) scratch = { size: n, op: new Uint8Array(n), sky: new Uint8Array(n), r: new Uint8Array(n), g: new Uint8Array(n), b: new Uint8Array(n), q: new Int32Array(1 << 20) };
    return scratch;
  }
  function topOf(col) { // highest y (index 0..319) containing a non-air block
    for (let i = col.length - 1; i >= 0; i--) if (col[i] !== 0) return i >> 8;
    return 0;
  }
  PH.computeLight = function (cols) {
    let top = 0;
    for (let k = 0; k < 9; k++) top = Math.max(top, topOf(cols[k]));
    const H = Math.min(320, top + 3);
    const n = WW * H, s = getScratch(n), { op, sky, r, g, b, q } = s;
    sky.fill(0, 0, n); r.fill(0, 0, n); g.fill(0, 0, n); b.fill(0, 0, n);
    const emitters = [];
    for (let cz = 0; cz < 3; cz++) for (let cx = 0; cx < 3; cx++) {
      const col = cols[cz * 3 + cx];
      for (let y = 0; y < H; y++) for (let z = 0; z < 16; z++) {
        let src = (z << 4) | (y << 8), dst = cx * 16 + (cz * 16 + z) * W + y * WW;
        for (let x = 0; x < 16; x++, src++, dst++) {
          const v = col[src];
          if (v === 0) { op[dst] = 0; continue; }
          const id = v & 1023;
          op[dst] = T_LOP[id];
          if (PH.T_EMIT[id] || BLOCKS[id].emitFn) { const e = PH.emitOf(v); if (e) emitters.push(dst, e); }
        }
      }
    }
    // sky: straight down first
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
      let level = 15, i = x + z * W + (H - 1) * WW;
      for (let y = H - 1; y >= 0 && level > 0; y--, i -= WW) {
        const o = op[i];
        if (o >= 15) break;
        if (o > 0) level = Math.max(0, level - o);
        sky[i] = level;
      }
    }
    const QM = q.length - 1;
    const spread = (field, head, tail, isSky) => {
      while (head !== tail) {
        const i = q[head]; head = (head + 1) & QM;
        const lv = field[i];
        if (lv <= 1) continue;
        const x = i % W, z = ((i / W) | 0) % W, y = (i / WW) | 0;
        for (let d = 0; d < 6; d++) {
          let j;
          if (d === 0) { if (x === W - 1) continue; j = i + 1; } else if (d === 1) { if (x === 0) continue; j = i - 1; }
          else if (d === 2) { if (y === H - 1) continue; j = i + WW; } else if (d === 3) { if (y === 0) continue; j = i - WW; }
          else if (d === 4) { if (z === W - 1) continue; j = i + W; } else { if (z === 0) continue; j = i - W; }
          const o = op[j];
          if (o >= 15) continue;
          const nl = (isSky && d === 3 && lv === 15 && o === 0) ? 15 : lv - (o > 1 ? o : 1);
          if (nl > field[j]) { field[j] = nl; q[tail] = j; tail = (tail + 1) & QM; }
        }
      }
    };
    let tail = 0;
    for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
      const i = x + z * W + y * WW, lv = sky[i];
      if (lv <= 1) continue;
      if ((x > 0 && sky[i - 1] < lv - 1 && op[i - 1] < 15) || (x < W - 1 && sky[i + 1] < lv - 1 && op[i + 1] < 15) ||
        (z > 0 && sky[i - W] < lv - 1 && op[i - W] < 15) || (z < W - 1 && sky[i + W] < lv - 1 && op[i + W] < 15) ||
        (y > 0 && sky[i - WW] < lv - 1 && op[i - WW] < 15)) q[tail++] = i;
    }
    spread(sky, 0, tail, true);
    const chans = [r, g, b];
    for (let c = 0; c < 3; c++) {
      const field = chans[c]; tail = 0;
      const shift = (2 - c) * 4;
      for (let k = 0; k < emitters.length; k += 2) {
        const lv = (emitters[k + 1] >> shift) & 15, i = emitters[k];
        if (lv > field[i]) { field[i] = lv; q[tail] = i; tail = (tail + 1) & QM; }
      }
      spread(field, 0, tail, false);
    }
    return { H, sky, r, g, b };
  };
  PH.extractCentreLight = function (L) {
    const out = new Uint16Array(PH.C.COL_VOL).fill(0xF000);
    for (let y = 0; y < L.H; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const i = 16 + x + (16 + z) * W + y * WW;
      out[x | (z << 4) | (y << 8)] = (L.sky[i] << 12) | (L.r[i] << 8) | (L.g[i] << 4) | L.b[i];
    }
    return out;
  };

  // ---- padded 18 x (H+2) x 18 neighbourhood used by the mesher -------------------------------
  const PW = 18, PWW = PW * PW;
  PH.makePadded = function (cols, lights, region) {
    let top = 0;
    if (region) top = region.H - 1; else for (let k = 0; k < 9; k++) top = Math.max(top, topOf(cols[k]) + 2);
    const H = Math.min(320, top + 1), n = PWW * (H + 2);
    const blk = new Uint16Array(n), lit = new Uint16Array(n).fill(0xF000);
    blk.fill(PH.ID.bedrock, 0, PWW); lit.fill(0, 0, PWW);
    for (let pz = 0; pz < PW; pz++) for (let px = 0; px < PW; px++) {
      const x = px - 1, z = pz - 1, cx = x < 0 ? 0 : x > 15 ? 2 : 1, cz = z < 0 ? 0 : z > 15 ? 2 : 1;
      const lx = (x + 16) & 15, lz = (z + 16) & 15, col = cols[cz * 3 + cx], lc = lights ? lights[cz * 3 + cx] : null;
      for (let y = 0; y < H; y++) {
        const dst = px + pz * PW + (y + 1) * PWW, src = lx | (lz << 4) | (y << 8);
        blk[dst] = col[src];
        if (lc) lit[dst] = lc[src];
        else if (region) { const i = 16 + x + (16 + z) * W + y * WW; lit[dst] = (region.sky[i] << 12) | (region.r[i] << 8) | (region.g[i] << 4) | region.b[i]; }
      }
    }
    return { blk, lit, H };
  };

  // ---- vertex buffer builder: 24 bytes per vertex, 4 vertices per quad -------------------------
  const STRIDE = 24;
  let curLens = 0; // the Lens of the block being meshed: written into byte 6 of every vertex (see 07_realms.js)
  class VB {
    constructor() { this.cap = 1024; this.alloc(this.cap); this.n = 0; this.minY = 1e9; this.maxY = -1e9; this.mask = 0; }
    alloc(cap) { const buf = new ArrayBuffer(cap * STRIDE); const old = this.u8; this.buf = buf; this.u8 = new Uint8Array(buf); this.i16 = new Int16Array(buf); this.u16 = new Uint16Array(buf); if (old) this.u8.set(old); this.cap = cap; }
    vert(x, y, z, nid, u, v, ao, sky, br, bg, bb, layer, eh, tr, tg, tb, fl) {
      if (this.n >= this.cap) this.alloc(this.cap * 2);
      const o = this.n * STRIDE, h = o >> 1, i16 = this.i16, u8 = this.u8, u16 = this.u16;
      i16[h] = Math.round(x * 64); i16[h + 1] = Math.round(y * 64); i16[h + 2] = Math.round(z * 64); i16[h + 3] = curLens; this.mask |= 1 << curLens;
      u8[o + 8] = nid; u8[o + 9] = Math.round(u * 128); u8[o + 10] = Math.round(v * 128); u8[o + 11] = ao;
      u8[o + 12] = sky; u8[o + 13] = br; u8[o + 14] = bg; u8[o + 15] = bb;
      u16[h + 8] = layer; u16[h + 9] = eh;
      u8[o + 20] = tr; u8[o + 21] = tg; u8[o + 22] = tb; u8[o + 23] = fl;
      this.n++;
      if (y < this.minY) this.minY = y; if (y > this.maxY) this.maxY = y;
    }
    finish() { return { data: this.buf.slice(0, this.n * STRIDE), verts: this.n, minY: this.minY, maxY: this.maxY, mask: this.mask }; }
  }

  // corner tables: for each face, 4 corners in CCW order seen from outside, with U and V axes
  const FACES = [
    { n: [1, 0, 0], p: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], U: [0, 0, -1], V: [0, 1, 0] },
    { n: [-1, 0, 0], p: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], U: [0, 0, 1], V: [0, 1, 0] },
    { n: [0, 1, 0], p: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], U: [1, 0, 0], V: [0, 0, -1] },
    { n: [0, -1, 0], p: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], U: [1, 0, 0], V: [0, 0, 1] },
    { n: [0, 0, 1], p: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], U: [1, 0, 0], V: [0, 1, 0] },
    { n: [0, 0, -1], p: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], U: [-1, 0, 0], V: [0, 1, 0] }];
  PH.FACES = FACES;
  const CORNER_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const off = (d) => d[0] + d[2] * PW + d[1] * PWW;
  for (const f of FACES) { f.on = off(f.n); f.oU = off(f.U); f.oV = off(f.V); f.corners = CORNER_UV.map(([u, v]) => [u ? 1 : -1, v ? 1 : -1]); }

  // material class: lets shaders treat families differently without knowing block ids
  const MC = PH.MC = { stone: 0, dirt: 1, wood: 2, plant: 3, water: 4, lava: 5, ore: 6, glass: 7, metal: 8, snow: 9, sand: 10, device: 11, cloth: 12, crystal: 13, ash: 14, coral: 15 };
  const matClass = new Uint8Array(1024);
  for (const b of BLOCKS) {
    let m = MC.stone;
    const s = b.snd;
    if (s === 'dirt' || s === 'gravel' || s === 'mud') m = MC.dirt; else if (s === 'wood') m = MC.wood; else if (s === 'grass' || s === 'leaves') m = MC.plant;
    else if (s === 'glass') m = MC.glass; else if (s === 'metal') m = MC.metal; else if (s === 'snow') m = MC.snow; else if (s === 'sand') m = MC.sand;
    else if (s === 'wool') m = MC.cloth; else if (s === 'crystal') m = MC.crystal; else if (s === 'coral') m = MC.coral;
    if (b.name === 'water') m = MC.water; if (b.name === 'lava' || b.name === 'magma_rock') m = MC.lava;
    if (/_ore$/.test(b.name)) m = MC.ore;
    if (b.cat === 'utility' || b.cat === 'engineering') m = m === MC.metal ? MC.metal : MC.device;
    if (b.name === 'ash_block') m = MC.ash;
    matClass[b.id] = m;
  }
  PH.matClass = matClass;

  const isWater = (v) => { const id = v & 1023; return id === ID.water || PH.T_FLUID[id] === 1; };
  PH.isWaterValue = isWater;
  const fullish = (v) => { const r = T_R[v & 1023]; return r === R.CUBE || r === R.CUTOUT || r === R.TRANS; };

  function connMask(blk, i, selfId) {
    let c = 0;
    const test = (j) => { const id = blk[j] & 1023; if (!id) return false; if (PH.isFence(selfId)) return PH.isFence(id) || T_OPAQUE[id]; return PH.isPane(id) || T_OPAQUE[id] || id === ID.glass; };
    if (test(i + 1)) c |= 1; if (test(i - 1)) c |= 2; if (test(i + PW)) c |= 4; if (test(i - PW)) c |= 8;
    return c;
  }
  const WIRE_SINKS = new Set(['spark_wire', 'spark_torch', 'lever', 'stone_button', 'pressure_plate', 'daylight_sensor', 'relay', 'spark_lamp', 'piston', 'sticky_piston', 'dispenser', 'hopper', 'note_block', 'powered_rail', 'powder_keg']);
  function wireMask(blk, i) {
    let c = 0;
    const off4 = [1, -1, PW, -PW];
    for (let d = 0; d < 4; d++) {
      const j = i + off4[d], id = blk[j] & 1023, name = BLOCKS[id].name;
      if (WIRE_SINKS.has(name) || /_door$|_trapdoor$/.test(name)) c |= 1 << d;
      else if (!T_OPAQUE[id] && (blk[j - PWW] & 1023) === ID.spark_wire) c |= 1 << d;
      else if (T_OPAQUE[id] && (blk[j + PWW] & 1023) === ID.spark_wire && !T_OPAQUE[blk[i + PWW] & 1023]) c |= (1 << d) | (16 << d);
    }
    return c;
  }
  PH.wireMask = wireMask;

  PH.meshColumn = function (pad, cx, cz, biomes9, splitY, realms, isDeep) {
    const { blk, lit, H } = pad;
    const out = [new VB(), new VB(), new VB(), new VB(), new VB(), new VB()]; // [opaque, cutout, translucent] x [upper, deep]
    const anchors = [], emitters = [];
    // per-corner biome tints (17x17) for smooth colour gradients between biomes
    const tints = [new Uint8Array(17 * 17 * 3), new Uint8Array(17 * 17 * 3), new Uint8Array(17 * 17 * 3)];
    const biomeAt = (x, z) => { const ax = x < 0 ? 0 : x > 15 ? 2 : 1, az = z < 0 ? 0 : z > 15 ? 2 : 1; return biomes9[az * 3 + ax][((z + 16) & 15) * 16 + ((x + 16) & 15)]; };
    const tables = [PH.TINT_GRASS, PH.TINT_FOLIAGE, PH.TINT_WATER];
    for (let z = 0; z <= 16; z++) for (let x = 0; x <= 16; x++) {
      for (let t = 0; t < 3; t++) {
        let r = 0, g = 0, b = 0;
        for (let dz = -3; dz <= 2; dz += 2) for (let dx = -3; dx <= 2; dx += 2) { const c = tables[t][biomeAt(x + dx, z + dz)]; r += c[0]; g += c[1]; b += c[2]; }
        const o = (z * 17 + x) * 3; tints[t][o] = r / 9; tints[t][o + 1] = g / 9; tints[t][o + 2] = b / 9;
      }
    }
    const white = [255, 255, 255];
    const tintAt = (kind, x, z) => { if (!kind) return white; const o = (Math.max(0, Math.min(16, Math.round(z))) * 17 + Math.max(0, Math.min(16, Math.round(x)))) * 3, a = tints[kind - 1]; return [a[o], a[o + 1], a[o + 2]]; };

    const wx0 = cx * 16, wz0 = cz * 16;
    let x, y, z, i, v, id, s, B, hash;
    const L = (j) => lit[j];
    const flatLight = (j) => { const l = lit[j]; return [((l >> 12) & 15) * 17, ((l >> 8) & 15) * 17, ((l >> 4) & 15) * 17, (l & 15) * 17]; };
    const passOf = (p) => out[p + ((y - 64) < splitY ? 3 : 0)];

    // a full-block face with AO, smooth light and edge flags
    function cubeFace(vb, f, layer, fl, tintKind, sameCull) {
      const F = FACES[f], nI = i + F.on;
      let edges = 0;
      const dirs = [-F.oU, F.oU, -F.oV, F.oV];
      for (let e = 0; e < 4; e++) {
        const nb = blk[i + dirs[e]], diag = blk[i + dirs[e] + F.on];
        let t;
        if (!fullish(nb)) t = 1;
        else if (fullish(diag) && T_R[diag & 1023] !== R.TRANS) t = 2;
        else t = (nb & 1023) !== id ? 3 : 0;
        edges |= t << (e * 2);
      }
      const ao = [0, 0, 0, 0], sk = [0, 0, 0, 0], cr = [0, 0, 0, 0], cg = [0, 0, 0, 0], cb = [0, 0, 0, 0];
      for (let c = 0; c < 4; c++) {
        const [su, sv] = F.corners[c];
        const a = nI + su * F.oU, b2 = nI + sv * F.oV, d = a + sv * F.oV;
        const oa = T_OPAQUE[blk[a] & 1023], ob = T_OPAQUE[blk[b2] & 1023], od = T_OPAQUE[blk[d] & 1023];
        ao[c] = (oa && ob) ? 0 : 3 - (oa + ob + od);
        let n = 1, l = lit[nI], S = (l >> 12) & 15, Rr = (l >> 8) & 15, G = (l >> 4) & 15, Bb = l & 15;
        if (!oa) { l = lit[a]; S += (l >> 12) & 15; Rr += (l >> 8) & 15; G += (l >> 4) & 15; Bb += l & 15; n++; }
        if (!ob) { l = lit[b2]; S += (l >> 12) & 15; Rr += (l >> 8) & 15; G += (l >> 4) & 15; Bb += l & 15; n++; }
        if (!od && !(oa && ob)) { l = lit[d]; S += (l >> 12) & 15; Rr += (l >> 8) & 15; G += (l >> 4) & 15; Bb += l & 15; n++; }
        const k = 17 / n;
        sk[c] = Math.round(S * k); cr[c] = Math.round(Rr * k); cg[c] = Math.round(G * k); cb[c] = Math.round(Bb * k);
      }
      // choose the diagonal that interpolates AO without the usual anisotropy
      const flip = ao[0] + ao[2] + (sk[0] + sk[2]) / 255 < ao[1] + ao[3] + (sk[1] + sk[3]) / 255 ? 1 : 0;
      const eh = edges | (hash << 8);
      for (let k = 0; k < 4; k++) {
        const c = (k + flip) & 3, p = F.p[c], t = tintAt(tintKind, x + p[0], z + p[2]);
        vb.vert(x + p[0], y - 64 + p[1], z + p[2], f, CORNER_UV[c][0], CORNER_UV[c][1], ao[c] * 85, sk[c], cr[c], cg[c], cb[c], layer, eh, t[0], t[1], t[2], fl);
      }
    }
    // arbitrary quad with flat lighting; pts = [[x,y,z,u,v] x4] local to the block
    function quad(vb, pts, nid, layer, light, edges, tintKind, fl, ao = 255) {
      const eh = edges | (hash << 8);
      for (let k = 0; k < 4; k++) {
        const p = pts[k], t = tintAt(tintKind, x + p[0], z + p[2]);
        vb.vert(x + p[0], y - 64 + p[1], z + p[2], nid, p[3], p[4], ao, light[0], light[1], light[2], light[3], layer, eh, t[0], t[1], t[2], fl);
      }
    }
    function boxFaces(vb, box, layerFn, fl, tintKind, cullIdx) {
      const bx0 = box[0] / 16, by0 = box[1] / 16, bz0 = box[2] / 16, bx1 = box[3] / 16, by1 = box[4] / 16, bz1 = box[5] / 16;
      for (let f = 0; f < 6; f++) {
        const F = FACES[f];
        const onEdge = f === 0 ? bx1 >= 1 : f === 1 ? bx0 <= 0 : f === 2 ? by1 >= 1 : f === 3 ? by0 <= 0 : f === 4 ? bz1 >= 1 : bz0 <= 0;
        if (onEdge && T_OPAQUE[blk[i + F.on] & 1023]) continue;
        let light = flatLight(onEdge ? i + F.on : i);
        if (!onEdge) { const up = flatLight(i + PWW); light = [Math.max(light[0], up[0]), Math.max(light[1], up[1]), Math.max(light[2], up[2]), Math.max(light[3], up[3])]; }
        const pts = [];
        for (let c = 0; c < 4; c++) {
          const p = F.p[c];
          const px = p[0] ? bx1 : bx0, py = p[1] ? by1 : by0, pz = p[2] ? bz1 : bz0;
          let u, v2;
          if (f === 0) { u = 1 - pz; v2 = py; } else if (f === 1) { u = pz; v2 = py; } else if (f === 2) { u = px; v2 = 1 - pz; } else if (f === 3) { u = px; v2 = pz; } else if (f === 4) { u = px; v2 = py; } else { u = 1 - px; v2 = py; }
          pts.push([px, py, pz, PH.clamp(u, 0, 1), PH.clamp(v2, 0, 1)]);
        }
        quad(vb, pts, f, layerFn(f), light, 0x55, tintKind, fl);
      }
    }
    function liquid(isLava) {
      const same = isLava ? (w) => (w & 1023) === ID.lava : isWater;
      const above = blk[i + PWW];
      const level = (w) => { const st = w >> 10; if ((w & 1023) !== ID.lava && (w & 1023) !== ID.water) return 0.875; if (st & 16) return 0.99; const l = st & 15; return l === 0 ? 0.875 : Math.max(0.1, 0.875 * (8 - l) / 8); };
      const cornerH = (cx2, cz2) => { // corner shared by 4 columns
        let sum = 0, n = 0;
        for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) {
          const j = i + (cx2 + dx) + (cz2 + dz) * PW, w = blk[j];
          if (same(blk[j + PWW])) return 1;
          if (same(w)) { const l = level(w); const wt = (w >> 10) === 0 ? 4 : 1; sum += l * wt; n += wt; }
          else if (!PH.T_SOLID[w & 1023]) { n += 1; }
        }
        return n ? sum / n : 0.875;
      };
      const full = same(above);
      const hs = [[full ? 1 : cornerH(0, 0), full ? 1 : cornerH(1, 0)], [full ? 1 : cornerH(0, 1), full ? 1 : cornerH(1, 1)]];
      const layer = PH.SPEC_ID[isLava ? 'lava' : 'water'];
      const vb = passOf(isLava ? 0 : 2);
      const fl = (isLava ? 4 : 3) | ((isLava ? MC.lava : MC.water) << 4) | (isLava ? 8 : 0);
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], nv = blk[i + F.on];
        if (same(nv)) continue;
        if (f !== 2 && T_OPAQUE[nv & 1023]) continue;
        if (f === 2 && full) continue;
        if (!isLava && T_R[nv & 1023] === R.TRANS) continue;
        const pts = [];
        for (let c = 0; c < 4; c++) {
          const p = F.p[c];
          const py = p[1] ? hs[p[2]][p[0]] : 0;
          pts.push([p[0], py, p[2], CORNER_UV[c][0], CORNER_UV[c][1] * (f === 2 || f === 3 ? 1 : Math.max(py, 0.001))]);
          if (f !== 2 && f !== 3) pts[c][4] = p[1] ? py : 0;
        }
        const light = flatLight(f === 2 && !T_OPAQUE[nv & 1023] ? i + F.on : (T_OPAQUE[nv & 1023] ? i : i + F.on));
        if (isLava) { light[1] = Math.max(light[1], 255); light[2] = Math.max(light[2], 150); light[3] = Math.max(light[3], 60); }
        // flow direction is packed into the edge bits so water can scroll the right way
        let flow = 0;
        const st = v >> 10;
        if (st & 16) flow = 5; else if ((st & 15) > 0) { const l = st & 15; for (let d = 0; d < 4; d++) { const o2 = [1, -1, PW, -PW][d], w = blk[i + o2]; if (same(w) && ((w >> 10) & 15) < l) { flow = [2, 1, 4, 3][d]; break; } } }
        quad(vb, pts, f, layer, light, flow, isLava ? 0 : 3, fl);
      }
    }

    for (y = 0; y < H; y++) for (z = 0; z < 16; z++) for (x = 0; x < 16; x++) {
      i = (x + 1) + (z + 1) * PW + (y + 1) * PWW;
      v = blk[i];
      if (v === 0) continue;
      id = v & 1023; s = v >> 10; B = BLOCKS[id];
      hash = PH.hashI(4242, wx0 + x, y, wz0 + z) & 255;
      if (realms) { const ci = z * 16 + x, dyc = realms[256 + ci]; curLens = realms[ci]; if (dyc) { const d = dyc - 64, wy = y - 64; if (wy < d - 4) curLens = 2; else if (wy < d + 4 && isDeep(wx0 + x, wy, wz0 + z)) curLens = 2; } } else curLens = 0;
      const mc = matClass[id] << 4;
      const emissive = PH.emitOf(v) ? 8 : 0;
      switch (B.r) {
        case R.CUBE: case R.CUTOUT: case R.TRANS: {
          const pass = B.r === R.CUBE ? 0 : B.r === R.CUTOUT ? 1 : 2;
          let vb = null;
          for (let f = 0; f < 6; f++) {
            const nv = blk[i + FACES[f].on], nid = nv & 1023;
            if (T_OPAQUE[nid]) continue;
            if (B.r !== R.CUBE && nid === id) continue;
            if (!vb) vb = passOf(pass);
            let wave = B.wave === 1 ? 1 : 0;
            let tk = B.tint;
            if (id === ID.grass_block && f === 3) tk = 0;
            cubeFace(vb, f, PH.faceLayer(v, f), wave | emissive | mc, tk);
          }
          if (B.snd === 'leaves') {
            // extra cluster cards for the lenses that grow leaves out past the cube (flagged wave=5)
            if ((hash & 3) !== 0 && (!T_OPAQUE[blk[i + PWW] & 1023])) {
              let exposed = 0; for (let f = 0; f < 6; f++) if ((blk[i + FACES[f].on] & 1023) === 0) exposed++;
              if (exposed >= 1) {
                const light = flatLight((blk[i + PWW] & 1023) === 0 ? i + PWW : i), layer = PH.faceLayer(v, 0);
                const a = (hash / 255) * 3.14, dx = Math.cos(a) * 0.72, dz = Math.sin(a) * 0.72, oy = ((hash >> 3) & 3) * 0.08;
                quad(passOf(1), [[0.5 - dx, -0.12 + oy, 0.5 - dz, 0, 0], [0.5 + dx, 0.18 + oy, 0.5 + dz, 1, 0], [0.5 + dx, 1.24 + oy, 0.5 + dz, 1, 1], [0.5 - dx, 0.94 + oy, 0.5 - dz, 0, 1]], 6, layer, light, 0, B.tint, 5 | mc);
              }
            }
          }
          break;
        }
        case R.CROSS: {
          const vb = passOf(1), layer = PH.faceLayer(v, 0), light = flatLight(i);
          const support = B.support, jit = support === 'soil' && B.name !== 'cactus';
          const ox = jit ? (((hash & 15) / 15) - 0.5) * 0.34 : 0, oz = jit ? ((((hash >> 4) & 15) / 15) - 0.5) * 0.34 : 0;
          const hang = B.name === 'hanging_roots' || (id === ID.dripstone_spike && (s & 1));
          const fl = (hang || B.wave === 0 ? 0 : (PH.T_FLUID[id] === 1 ? 6 : 2)) | emissive | mc;
          const tall = B.name === 'kelp' || B.name === 'reeds' || B.name === 'bamboo';
          const v0 = hang && id === ID.dripstone_spike ? 1 : 0, v1 = 1 - v0;
          const d = tall && B.name === 'bamboo' ? 0.2 : 0.46;
          for (let q = 0; q < 2; q++) {
            const sx = q === 0 ? 1 : -1;
            quad(vb, [[0.5 - d + ox, 0, 0.5 - d * sx + oz, 0, v0], [0.5 + d + ox, 0, 0.5 + d * sx + oz, 1, v0], [0.5 + d + ox, 1, 0.5 + d * sx + oz, 1, v1], [0.5 - d + ox, 1, 0.5 - d * sx + oz, 0, v1]], 6 + q, layer, light, 0, B.tint, fl);
          }
          if (PH.T_FLUID[id] === 1) liquid(false);
          break;
        }
        case R.CROP: {
          const vb = passOf(1), layer = PH.faceLayer(v, 0), light = flatLight(i), fl = 2 | mc;
          for (const o of [0.26, 0.74]) {
            quad(vb, [[0, -0.062, o, 0, 0], [1, -0.062, o, 1, 0], [1, 0.938, o, 1, 1], [0, 0.938, o, 0, 1]], 6, layer, light, 0, 0, fl);
            quad(vb, [[o, -0.062, 0, 0, 0], [o, -0.062, 1, 1, 0], [o, 0.938, 1, 1, 1], [o, 0.938, 0, 0, 1]], 7, layer, light, 0, 0, fl);
          }
          break;
        }
        case R.BOXES: {
          const conn = (PH.isFence(id) || PH.isPane(id)) ? connMask(blk, i, id) : 0;
          const boxes = B.boxes(s, conn);
          const cut = B.t === 'glass' || B.name === 'lantern' || /_door$|_trapdoor$/.test(B.name) || B.name === 'torch' || B.name === 'spark_torch';
          const vb = passOf(cut ? 1 : 0);
          const isTorch = B.name === 'torch' || B.name === 'spark_torch';
          if (isTorch) {
            // torches: two crossed sprite cards, tilted when mounted on a wall
            const layer = PH.faceLayer(v, 0), light = flatLight(i), a = s & 7;
            let bx = 0.5, bz = 0.5, by = 0, tx = 0, tz = 0;
            if (a !== 2 && a !== 3) { const D = PH.DIRS[a]; bx = 0.5 + D[0] * 0.42; bz = 0.5 + D[2] * 0.42; by = 0.18; tx = -D[0] * 0.22; tz = -D[2] * 0.22; }
            for (let q = 0; q < 2; q++) {
              const dx = q === 0 ? 0.5 : 0, dz = q === 0 ? 0 : 0.5;
              quad(vb, [[bx - dx, by, bz - dz, 0, 0], [bx + dx, by, bz + dz, 1, 0], [bx + dx + tx, by + 1, bz + dz + tz, 1, 1], [bx - dx + tx, by + 1, bz - dz + tz, 0, 1]], 6 + q, layer, light, 0, 0, emissive | mc);
            }
          } else for (let bi = 0; bi < boxes.length; bi++) boxFaces(vb, boxes[bi], (f) => PH.faceLayer(v, f), emissive | mc, B.tint, i);
          break;
        }
        case R.LIQUID: liquid(id === ID.lava); break;
        case R.FLAT: {
          const vb = passOf(1), layer = PH.faceLayer(v, 2), light = flatLight(i);
          const yy = 0.025 + (id === ID.lily_pad ? -0.09 : 0);
          if (id === ID.spark_wire) {
            const m = wireMask(blk, i), fl = emissive | mc, pw = s & 15;
            const seg = (x0, z0, x1, z1) => quad(vb, [[x0, yy, z1, x0, 1 - z1], [x1, yy, z1, x1, 1 - z1], [x1, yy, z0, x1, 1 - z0], [x0, yy, z0, x0, 1 - z0]], 2, layer, light, pw, 0, fl);
            seg(0.34, 0.34, 0.66, 0.66);
            const any = m & 15;
            if (any & 1 || any === 2) seg(0.66, 0.4, 1, 0.6);
            if (any & 2 || any === 1) seg(0, 0.4, 0.34, 0.6);
            if (any & 4 || any === 8) seg(0.4, 0.66, 0.6, 1);
            if (any & 8 || any === 4) seg(0.4, 0, 0.6, 0.34);
            for (let d = 0; d < 4; d++) if (m & (16 << d)) { const D = [[1, 0], [-1, 0], [0, 1], [0, -1]][d]; const px = 0.5 + D[0] * 0.47, pz = 0.5 + D[1] * 0.47, ux = D[1] ? 0.1 : 0, uz = D[0] ? 0.1 : 0; quad(vb, [[px - ux, 0, pz - uz, 0.4, 0], [px + ux, 0, pz + uz, 0.6, 0], [px + ux, 1.02, pz + uz, 0.6, 1], [px - ux, 1.02, pz - uz, 0.4, 1]], 6, layer, light, pw, 0, fl); }
            if (!any) { seg(0.2, 0.4, 0.34, 0.6); seg(0.66, 0.4, 0.8, 0.6); }
          } else {
            let rot = 0, h0 = [0, 0, 0, 0];
            const isRail = id === ID.rail || id === ID.powered_rail;
            if (isRail) {
              const sh = s & 15;
              if (sh === 1) rot = 1; else if (sh >= 2 && sh <= 5) rot = [0, 1, 3, 2][sh - 2];
              else if (sh >= 6) { // ascending toward +X, -X, +Z, -Z
                rot = sh <= 7 ? 1 : 0;
                // corner order: (x0,z1) (x1,z1) (x1,z0) (x0,z0)
                h0 = sh === 6 ? [0, 1, 1, 0] : sh === 7 ? [1, 0, 0, 1] : sh === 8 ? [1, 1, 0, 0] : [0, 0, 1, 1];
              }
            } else if (id === ID.lily_pad) rot = hash & 3;
            else rot = (s & 7) === 0 ? 2 : (s & 7) === 1 ? 0 : (s & 7) === 4 ? 1 : 3;
            const base = [[0, 1], [1, 1], [1, 0], [0, 0]];
            const pts = base.map(([px, pz], k) => { const uv = CORNER_UV[(k + rot) & 3]; return [px, yy + h0[k], pz, uv[0], uv[1]]; });
            quad(vb, pts, 2, layer, light, 0, B.tint, emissive | mc);
          }
          break;
        }
        case R.WALL: {
          const vb = passOf(1), layer = PH.faceLayer(v, 0), light = flatLight(i), f = s & 7;
          const e = 0.06;
          let pts;
          if (f === 0) pts = [[1 - e, 0, 0, 0, 0], [1 - e, 0, 1, 1, 0], [1 - e, 1, 1, 1, 1], [1 - e, 1, 0, 0, 1]];
          else if (f === 1) pts = [[e, 0, 1, 0, 0], [e, 0, 0, 1, 0], [e, 1, 0, 1, 1], [e, 1, 1, 0, 1]];
          else if (f === 4) pts = [[1, 0, 1 - e, 0, 0], [0, 0, 1 - e, 1, 0], [0, 1, 1 - e, 1, 1], [1, 1, 1 - e, 0, 1]];
          else pts = [[0, 0, e, 0, 0], [1, 0, e, 1, 0], [1, 1, e, 1, 1], [0, 1, e, 0, 1]];
          quad(vb, pts, f === 0 ? 1 : f === 1 ? 0 : f === 4 ? 5 : 4, layer, light, 0, B.tint, (B.wave === 1 ? 0 : 0) | emissive | mc);
          break;
        }
        case R.FIRE: {
          const vb = passOf(1), layer = PH.faceLayer(v, 0), light = [255, 255, 200, 120], fl = 8 | mc;
          for (let f = 0; f < 4; f++) {
            const lean = 0.22;
            const pts = f === 0 ? [[0.05, 0, 0.05, 0, 0], [0.95, 0, 0.05, 1, 0], [0.95, 1.1, lean + 0.05, 1, 1], [0.05, 1.1, lean + 0.05, 0, 1]]
              : f === 1 ? [[0.95, 0, 0.95, 0, 0], [0.05, 0, 0.95, 1, 0], [0.05, 1.1, 0.95 - lean, 1, 1], [0.95, 1.1, 0.95 - lean, 0, 1]]
                : f === 2 ? [[0.05, 0, 0.95, 0, 0], [0.05, 0, 0.05, 1, 0], [0.05 + lean, 1.1, 0.05, 1, 1], [0.05 + lean, 1.1, 0.95, 0, 1]]
                  : [[0.95, 0, 0.05, 0, 0], [0.95, 0, 0.95, 1, 0], [0.95 - lean, 1.1, 0.95, 1, 1], [0.95 - lean, 1.1, 0.05, 0, 1]];
            quad(vb, pts, 6, layer, light, 0, 0, fl);
          }
          break;
        }
      }
      // gather anchors for 3-D grass and sources for torch flames, drips and similar particles
      if (id === ID.grass_block && (blk[i + PWW] & 1023) === 0) { const t = tintAt(1, x + 0.5, z + 0.5), l = lit[i + PWW]; anchors.push(x, y - 64 + 1, z, (t[0] << 16) | (t[1] << 8) | t[2], l); }
      if (id === ID.torch || id === ID.hearth || id === ID.fire || id === ID.pale_fire || id === ID.cinder_portal || id === ID.pale_portal) emitters.push(wx0 + x, y - 64, wz0 + z, v);
      else if (id === ID.lava && (blk[i + PWW] & 1023) === 0 && (hash & 15) === 0) emitters.push(wx0 + x, y - 64, wz0 + z, v);
      else if (B.name.endsWith('_leaves') && id === ID.cherry_leaves && (blk[i - PWW] & 1023) === 0 && (hash & 7) === 0) emitters.push(wx0 + x, y - 64, wz0 + z, v);
    }

    // ---- cave-culling visibility: which faces of each 16^3 section see each other -------------
    const vis = new Uint8Array(20 * 6);
    const seen = new Uint8Array(4096), stack = new Int16Array(4096);
    for (let sec = 0; sec < 20; sec++) {
      const base = sec * 16;
      if (base >= H) { vis.fill(63, sec * 6, sec * 6 + 6); continue; }
      seen.fill(0);
      for (let start = 0; start < 4096; start++) {
        if (seen[start]) continue;
        const sx = start & 15, sz = (start >> 4) & 15, sy = start >> 8;
        // only floods that begin on the section boundary matter
        if (sx > 0 && sx < 15 && sz > 0 && sz < 15 && sy > 0 && sy < 15) continue;
        const yy = base + sy;
        if (yy < H && T_OPAQUE[blk[(sx + 1) + (sz + 1) * PW + (yy + 1) * PWW] & 1023]) { seen[start] = 1; continue; }
        let top = 0, faces = 0; stack[top++] = start; seen[start] = 1;
        while (top > 0) {
          const c = stack[--top], px = c & 15, pz = (c >> 4) & 15, py = c >> 8;
          if (px === 15) faces |= 1; if (px === 0) faces |= 2; if (py === 15) faces |= 4; if (py === 0) faces |= 8; if (pz === 15) faces |= 16; if (pz === 0) faces |= 32;
          const tryN = (nx, ny, nz) => { const k = nx | (nz << 4) | (ny << 8); if (seen[k]) return; seen[k] = 1; const wy = base + ny; if (wy < H && T_OPAQUE[blk[(nx + 1) + (nz + 1) * PW + (wy + 1) * PWW] & 1023]) return; stack[top++] = k; };
          if (px < 15) tryN(px + 1, py, pz); if (px > 0) tryN(px - 1, py, pz); if (py < 15) tryN(px, py + 1, pz); if (py > 0) tryN(px, py - 1, pz); if (pz < 15) tryN(px, py, pz + 1); if (pz > 0) tryN(px, py, pz - 1);
        }
        for (let a = 0; a < 6; a++) if (faces & (1 << a)) vis[sec * 6 + a] |= faces;
      }
    }
    return { passes: out.map(b => b.finish()), vis, anchors: Int32Array.from(anchors), emitters: Int32Array.from(emitters) };
  };
  PH.VSTRIDE = STRIDE;
})();
