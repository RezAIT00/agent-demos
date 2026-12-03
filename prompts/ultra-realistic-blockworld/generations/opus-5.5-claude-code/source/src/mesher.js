// ===================== mesher: voxel light propagation + chunk geometry (runs in workers) =====================
class GrowBuf {
  constructor(Type, n = 4096) { this.T = Type; this.a = new Type(n); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { let m = this.a.length * 2; while (m < this.n + k) m *= 2; const b = new this.T(m); b.set(this.a.subarray(0, this.n)); this.a = b; } }
  out() { return this.a.slice(0, this.n); }
}
// Face tables: corners (CCW from outside), normal, U/V axes (shader-consistent)
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], U: [0, 0, -1], V: [0, 1, 0] },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], U: [0, 0, 1], V: [0, 1, 0] },
  { n: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], U: [1, 0, 0], V: [0, 0, 1] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], U: [1, 0, 0], V: [0, 0, 1] },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], U: [1, 0, 0], V: [0, 1, 0] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], U: [-1, 0, 0], V: [0, 1, 0] },
];
const RW = 48, RA = RW * RW;

class Mesher {
  constructor() {
    this.reg = new Uint8Array(RA * WORLD_H); this.regMeta = new Uint8Array(RA * WORLD_H);
    this.sky = new Uint8Array(RA * WORLD_H); this.lr = new Uint8Array(RA * WORLD_H); this.lg = new Uint8Array(RA * WORLD_H); this.lb = new Uint8Array(RA * WORLD_H);
    this.q = new Int32Array(RA * WORLD_H);
    this.FULL = new Uint8Array(256); for (const b of BLOCKS) this.FULL[b.id] = (b.render === 'cube' && b.opaque) ? 1 : 0;
  }
  // chunks: array of 9 {blocks, meta, biome, flow, cold} ordered (dz+1)*3+(dx+1)
  build(cx, cz, chunks, opts) {
    const reg = this.reg, regMeta = this.regMeta;
    let yTop = 0;
    for (let k = 0; k < 9; k++) {
      const c = chunks[k], ox = (k % 3) * 16, oz = ((k / 3) | 0) * 16;
      if (!c) { for (let y = 0; y < WORLD_H; y++) for (let z = 0; z < 16; z++) { const ri = (y * RW + oz + z) * RW + ox; reg.fill(y < SEA ? B.stone : 0, ri, ri + 16); regMeta.fill(0, ri, ri + 16); } continue; }
      const bl = c.blocks, me = c.meta;
      for (let y = 0; y < WORLD_H; y++) for (let z = 0; z < 16; z++) {
        const si = (y * 16 + z) * 16, ri = (y * RW + oz + z) * RW + ox;
        reg.set(bl.subarray(si, si + 16), ri); regMeta.set(me.subarray(si, si + 16), ri);
      }
    }
    for (let y = WORLD_H - 1; y >= 0 && !yTop; y--) { const s = y * RA; for (let i = 0; i < RA; i++) if (reg[s + i]) { yTop = y; break; } }
    const HL = Math.min(WORLD_H, yTop + 2);
    this.HL = HL;
    this.light(HL);
    return this.mesh(cx, cz, chunks, opts, HL);
  }
  light(HL) {
    const reg = this.reg, sky = this.sky, lr = this.lr, lg = this.lg, lb = this.lb, q = this.q, N = RA * HL, QN = q.length;
    sky.fill(0, 0, N); lr.fill(0, 0, N); lg.fill(0, 0, N); lb.fill(0, 0, N);
    for (let c = 0; c < RA; c++) { let l = 15; for (let y = HL - 1; y >= 0; y--) { const i = y * RA + c, id = reg[i]; if (OPAQUE[id]) l = 0; else if (ATTEN[id]) l = Math.max(0, l - ATTEN[id]); sky[i] = l; if (!l) { /* rest stays 0 */ if (OPAQUE[id]) { } } } }
    let qh = 0, qt = 0;
    for (let y = 0; y < HL; y++) for (let z = 0; z < RW; z++) for (let x = 0; x < RW; x++) {
      const i = (y * RW + z) * RW + x, l = sky[i]; if (l < 2) continue;
      const t = l - 1;
      if ((x > 0 && sky[i - 1] < t && !OPAQUE[reg[i - 1]]) || (x < RW - 1 && sky[i + 1] < t && !OPAQUE[reg[i + 1]]) || (z > 0 && sky[i - RW] < t && !OPAQUE[reg[i - RW]]) || (z < RW - 1 && sky[i + RW] < t && !OPAQUE[reg[i + RW]]) || (y > 0 && sky[i - RA] < t && !OPAQUE[reg[i - RA]])) { q[qt++] = i; }
    }
    const prop = (arr) => {
      while (qh !== qt) {
        const i = q[qh++]; if (qh === QN) qh = 0;
        const l = arr[i]; if (l < 2) continue;
        const x = i % RW, z = ((i / RW) | 0) % RW, y = (i / RA) | 0;
        for (let d = 0; d < 6; d++) {
          let j;
          if (d === 0) { if (x === RW - 1) continue; j = i + 1; } else if (d === 1) { if (x === 0) continue; j = i - 1; }
          else if (d === 2) { if (z === RW - 1) continue; j = i + RW; } else if (d === 3) { if (z === 0) continue; j = i - RW; }
          else if (d === 4) { if (y === HL - 1) continue; j = i + RA; } else { if (y === 0) continue; j = i - RA; }
          const id = reg[j]; if (OPAQUE[id]) continue;
          const nl = l - 1 - ATTEN[id];
          if (nl > arr[j]) { arr[j] = nl; q[qt++] = j; if (qt === QN) qt = 0; }
        }
      }
    };
    prop(sky);
    // block light RGB: one BFS per channel (sparse sources)
    const chans = [lr, lg, lb];
    for (let ch = 0; ch < 3; ch++) {
      const arr = chans[ch]; qh = 0; qt = 0;
      for (let i = 0; i < N; i++) { const e = EMIT[reg[i] * 3 + ch]; if (e) { arr[i] = e; q[qt++] = i; } }
      if (qt) prop(arr);
    }
  }
  mesh(cx, cz, chunks, opts, HL) {
    const reg = this.reg, regMeta = this.regMeta, sky = this.sky, lr = this.lr, lg = this.lg, lb = this.lb, FULL = this.FULL;
    const center = chunks[4];
    const g = (x, y, z) => y < 0 ? B.bedrock : y >= WORLD_H ? 0 : reg[(y * RW + z) * RW + x];
    const op = (x, y, z) => y < 0 ? 1 : y >= WORLD_H ? 0 : OPAQUE[reg[(y * RW + z) * RW + x]];
    // light lookup -> packs into tmp
    const LT = [0, 0, 0, 0];
    const lightAt = (x, y, z) => { if (y >= HL) { LT[0] = 0; LT[1] = 0; LT[2] = 0; LT[3] = 15; return; } if (y < 0) { LT[0] = LT[1] = LT[2] = LT[3] = 0; return; } const i = (y * RW + z) * RW + x; LT[0] = lr[i]; LT[1] = lg[i]; LT[2] = lb[i]; LT[3] = sky[i]; };
    // biome tint (smoothed 5x5) per column of center chunk
    const tintAt = (lx, lz, out) => {
      let r = 0, gg = 0, b = 0, n = 0;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const X = lx + dx + 16, Z = lz + dz + 16; const k = ((Z / 16) | 0) * 3 + ((X / 16) | 0); const c = chunks[k]; if (!c) continue;
        const bi = c.biome[(Z & 15) * 16 + (X & 15)]; const t = BIOME_TINT[bi]; r += t[0]; gg += t[1]; b += t[2]; n++;
      }
      out[0] = r / n; out[1] = gg / n; out[2] = b / n;
    };
    const TINT = new Uint8Array(256 * 3);
    { const t = [0, 0, 0]; for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { tintAt(x, z, t); const k = (z * 16 + x) * 3; TINT[k] = t[0]; TINT[k + 1] = t[1]; TINT[k + 2] = t[2]; } }

    // ---- terrain buffers (opaque + translucent)
    const mk = () => ({ pos: new GrowBuf(Uint16Array, 1 << 16), lit: new GrowBuf(Uint8Array, 1 << 16), tint: new GrowBuf(Uint8Array, 1 << 16), idx: new GrowBuf(Uint32Array, 1 << 15), v: 0, y0: 1e9, y1: -1e9 });
    const OPQ = mk(), TRN = mk();
    const pushQuad = (M, verts, aos, lits, layer, face, edge, flags, tr, tg, tb) => {
      // verts: 4x3 in 1/16 units chunk-local
      M.pos.need(16); M.lit.need(16); M.tint.need(16); M.idx.need(6);
      const v0 = M.v;
      for (let k = 0; k < 4; k++) {
        const p = M.pos.n; M.pos.a[p] = verts[k * 3]; M.pos.a[p + 1] = verts[k * 3 + 1]; M.pos.a[p + 2] = verts[k * 3 + 2];
        M.pos.a[p + 3] = face | (aos[k] << 3) | (edge << 5) | (flags << 9); M.pos.n += 4;
        const l = M.lit.n; M.lit.a[l] = lits[k * 4]; M.lit.a[l + 1] = lits[k * 4 + 1]; M.lit.a[l + 2] = lits[k * 4 + 2]; M.lit.a[l + 3] = lits[k * 4 + 3]; M.lit.n += 4;
        const t = M.tint.n; M.tint.a[t] = tr; M.tint.a[t + 1] = tg; M.tint.a[t + 2] = tb; M.tint.a[t + 3] = layer; M.tint.n += 4;
        const yy = verts[k * 3 + 1] / 16; if (yy < M.y0) M.y0 = yy; if (yy > M.y1) M.y1 = yy;
      }
      const I = M.idx.a, n = M.idx.n;
      if (aos[0] + aos[2] < aos[1] + aos[3]) { I[n] = v0 + 1; I[n + 1] = v0 + 2; I[n + 2] = v0 + 3; I[n + 3] = v0 + 1; I[n + 4] = v0 + 3; I[n + 5] = v0; }
      else { I[n] = v0; I[n + 1] = v0 + 1; I[n + 2] = v0 + 2; I[n + 3] = v0; I[n + 4] = v0 + 2; I[n + 5] = v0 + 3; }
      M.idx.n += 6; M.v += 4;
    };
    const verts = new Float32Array(12), aos = [0, 0, 0, 0], lits = new Uint8Array(16), vi = new Uint16Array(12);
    // full cube face emission with smooth light + AO + edge mask
    const cubeFace = (M, x, y, z, f, layer, flags, tint, h0, h1, inset, sx0, sx1) => {
      const F = FACES[f], n = F.n, nx = x + n[0], ny = y + n[1], nz = z + n[2];
      const U = F.U, V = F.V;
      // tangent axes for AO: use absolute U,V
      const e1 = [Math.abs(U[0]), Math.abs(U[1]), Math.abs(U[2])], e2 = [Math.abs(V[0]), Math.abs(V[1]), Math.abs(V[2])];
      for (let k = 0; k < 4; k++) {
        const c = F.c[k];
        const s1 = (c[0] * e1[0] + c[1] * e1[1] + c[2] * e1[2]) * 2 - 1, s2 = (c[0] * e2[0] + c[1] * e2[1] + c[2] * e2[2]) * 2 - 1;
        const ax = nx + e1[0] * s1, ay = ny + e1[1] * s1, az = nz + e1[2] * s1;
        const bx = nx + e2[0] * s2, by = ny + e2[1] * s2, bz = nz + e2[2] * s2;
        const cx2 = nx + e1[0] * s1 + e2[0] * s2, cy2 = ny + e1[1] * s1 + e2[1] * s2, cz2 = nz + e1[2] * s1 + e2[2] * s2;
        const o1 = op(ax, ay, az), o2 = op(bx, by, bz), oc = op(cx2, cy2, cz2);
        aos[k] = o1 && o2 ? 0 : 3 - (o1 + o2 + oc);
        let r = 0, gg = 0, b = 0, s = 0, cnt = 0;
        lightAt(nx, ny, nz); r += LT[0]; gg += LT[1]; b += LT[2]; s += LT[3]; cnt++;
        if (!o1) { lightAt(ax, ay, az); r += LT[0]; gg += LT[1]; b += LT[2]; s += LT[3]; cnt++; }
        if (!o2) { lightAt(bx, by, bz); r += LT[0]; gg += LT[1]; b += LT[2]; s += LT[3]; cnt++; }
        if (!oc && !(o1 && o2)) { lightAt(cx2, cy2, cz2); r += LT[0]; gg += LT[1]; b += LT[2]; s += LT[3]; cnt++; }
        const m = 16 / cnt; lits[k * 4] = Math.min(255, r * m); lits[k * 4 + 1] = Math.min(255, gg * m); lits[k * 4 + 2] = Math.min(255, b * m); lits[k * 4 + 3] = Math.min(255, s * m);
        // vertex position (1/16 units), with optional height range and inset
        let px = c[0], py = c[1], pz = c[2];
        if (h0 !== undefined) { py = c[1] ? h1 : h0; }
        if (inset) { if (f >= 2 && f <= 3) { px = px ? 1 - inset : inset; pz = pz ? 1 - inset : inset; } else if (f <= 1) { pz = pz ? 1 - inset : inset; px = f === 0 ? 1 - inset : inset; } else { px = px ? 1 - inset : inset; pz = f === 4 ? 1 - inset : inset; } }
        vi[k * 3] = Math.round((x - 16 + px) * 16); vi[k * 3 + 1] = Math.round((y + py) * 16); vi[k * 3 + 2] = Math.round((z - 16 + pz) * 16);
      }
      // edge mask (convex edges) bits: -U,+U,-V,+V
      let edge = 0;
      if (!FULL[g(x - U[0], y - U[1], z - U[2])]) edge |= 1;
      if (!FULL[g(x + U[0], y + U[1], z + U[2])]) edge |= 2;
      if (!FULL[g(x - V[0], y - V[1], z - V[2])]) edge |= 4;
      if (!FULL[g(x + V[0], y + V[1], z + V[2])]) edge |= 8;
      pushQuad(M, vi, aos, lits, layer, f, edge, flags, tint[0], tint[1], tint[2]);
    };
    // box model (torch/ladder/cactus) in 1/16 units: min/max 0..16 local
    const boxFace = (M, x, y, z, x0, y0, z0, x1, y1, z1, f, layer, flags, lit4) => {
      const F = FACES[f]; const mn = [x0, y0, z0], mx = [x1, y1, z1];
      for (let k = 0; k < 4; k++) { const c = F.c[k]; vi[k * 3] = (x - 16) * 16 + (c[0] ? mx[0] : mn[0]); vi[k * 3 + 1] = y * 16 + (c[1] ? mx[1] : mn[1]); vi[k * 3 + 2] = (z - 16) * 16 + (c[2] ? mx[2] : mn[2]); aos[k] = 3; lits[k * 4] = lit4[0]; lits[k * 4 + 1] = lit4[1]; lits[k * 4 + 2] = lit4[2]; lits[k * 4 + 3] = lit4[3]; }
      pushQuad(M, vi, aos, lits, layer, f, 15, flags | 4, 255, 255, 255);
    };
    const cellLit = (x, y, z, out) => { lightAt(x, y, z); out[0] = LT[0] * 16; out[1] = LT[1] * 16; out[2] = LT[2] * 16; out[3] = LT[3] * 16; return out; };

    // ---- detail buffers (leaf cards, grass, plants, crystals)
    const DET = { pos: new GrowBuf(Float32Array, 1 << 16), nrm: new GrowBuf(Int8Array, 1 << 16), uv: new GrowBuf(Uint8Array, 1 << 16), lit: new GrowBuf(Uint8Array, 1 << 16), tint: new GrowBuf(Uint8Array, 1 << 16), idx: new GrowBuf(Uint32Array, 1 << 15), v: 0, y0: 1e9, y1: -1e9 };
    const dv = (px, py, pz, nx, ny, nz, bend, u, v, type, rnd, L, tr, tg, tb, ta) => {
      DET.pos.need(3); DET.nrm.need(4); DET.uv.need(4); DET.lit.need(4); DET.tint.need(4);
      let p = DET.pos.n; DET.pos.a[p] = px; DET.pos.a[p + 1] = py; DET.pos.a[p + 2] = pz; DET.pos.n += 3;
      if (py < DET.y0) DET.y0 = py; if (py > DET.y1) DET.y1 = py;
      const il = 1 / (Math.hypot(nx, ny, nz) || 1);
      p = DET.nrm.n; DET.nrm.a[p] = nx * il * 127; DET.nrm.a[p + 1] = ny * il * 127; DET.nrm.a[p + 2] = nz * il * 127; DET.nrm.a[p + 3] = bend * 127; DET.nrm.n += 4;
      p = DET.uv.n; DET.uv.a[p] = u * 255; DET.uv.a[p + 1] = v * 255; DET.uv.a[p + 2] = type; DET.uv.a[p + 3] = rnd * 255; DET.uv.n += 4;
      p = DET.lit.n; DET.lit.a[p] = L[0]; DET.lit.a[p + 1] = L[1]; DET.lit.a[p + 2] = L[2]; DET.lit.a[p + 3] = L[3]; DET.lit.n += 4;
      p = DET.tint.n; DET.tint.a[p] = tr; DET.tint.a[p + 1] = tg; DET.tint.a[p + 2] = tb; DET.tint.a[p + 3] = ta; DET.tint.n += 4;
      return DET.v++;
    };
    const dtri = (a, b, c) => { DET.idx.need(3); const I = DET.idx.a, n = DET.idx.n; I[n] = a; I[n + 1] = b; I[n + 2] = c; DET.idx.n += 3; };
    const dquad = (a, b, c, d) => { dtri(a, b, c); dtri(a, c, d); };
    // generic curved strip (blade/frond/reed): base point, lean dir, height, width, segments
    const strip = (bx, by, bz, ang, lean, hgt, wid, seg, type, rnd, L, tint, ta, curl = 1, taper = 1) => {
      const dx = Math.cos(ang), dz = Math.sin(ang); // lean direction
      const sx = -dz, sz = dx; // side
      let first = -1, prevL = 0, prevR = 0;
      for (let s = 0; s <= seg; s++) {
        const t = s / seg; const off = lean * t * t * hgt * curl, yy = by + hgt * (t - lean * lean * t * t * 0.35);
        const w = wid * (1 - t * taper * 0.92) * 0.5;
        const cxp = bx + dx * off, czp = bz + dz * off;
        // normal: perpendicular to side and tangent
        const tx = dx * 2 * lean * t * curl, ty = 1, tz = dz * 2 * lean * t * curl;
        let nx = sz * ty - 0 * tz, ny = 0 * tx - sx * tz, nz = sx * 0 - sz * tx; // side x tangent
        nx = ty * sz; ny = tz * sx - tx * sz; nz = -ty * sx;
        const a = dv(cxp - sx * w, yy, czp - sz * w, nx - sx * 0.45, ny, nz - sz * 0.45, t, 0, t, type, rnd, L, tint[0], tint[1], tint[2], ta);
        const b = dv(cxp + sx * w, yy, czp + sz * w, nx + sx * 0.45, ny, nz + sz * 0.45, t, 1, t, type, rnd, L, tint[0], tint[1], tint[2], ta);
        if (s > 0) dquad(prevL, prevR, b, a);
        prevL = a; prevR = b;
      }
    };
    // flat card centred at c with axes a,b (half extents), normal n
    const card = (cxp, cyp, czp, ax, ay, az, bx2, by2, bz2, nx, ny, nz, type, rnd, L, tint, ta, bend, rot) => {
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
      const r = rot & 3, fl = rot & 4;
      const ids = [];
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let k = 0; k < 4; k++) {
        const [i, j] = corners[k]; let [u, v] = uvs[(k + r) & 3]; if (fl) u = 1 - u;
        ids.push(dv(cxp + ax * i + bx2 * j, cyp + ay * i + by2 * j, czp + az * i + bz2 * j, nx, ny, nz, bend[k], u, v, type, rnd, L, tint[0], tint[1], tint[2], ta));
      }
      dquad(ids[0], ids[1], ids[2], ids[3]);
    };

    // ---- water buffers
    const WAT = { pos: new GrowBuf(Float32Array, 1 << 14), lit: new GrowBuf(Uint8Array, 1 << 14), flow: new GrowBuf(Int8Array, 1 << 14), idx: new GrowBuf(Uint32Array, 1 << 13), v: 0, y0: 1e9, y1: -1e9 };
    // per-column wave amplitude & flow for center + 1 border
    const colInfo = (X, Z) => { // region coords
      const k = ((Z / 16) | 0) * 3 + ((X / 16) | 0), c = chunks[k]; if (!c) return [0, 0, 0];
      const ci = (Z & 15) * 16 + (X & 15); const bi = c.biome[ci];
      const ocean = bi === BIOME.OCEAN || bi === BIOME.REEF ? 1 : bi === BIOME.BEACH ? 0.6 : 0.18;
      return [c.flow[ci * 2], c.flow[ci * 2 + 1], ocean];
    };
    const depthAt = (X, Y, Z) => { let d = 0; while (Y - d > 0 && d < 12 && reg[((Y - d) * RW + Z) * RW + X] === B.water) d++; return d; };
    const vtxWater = new Map();
    const waterVtxInfo = (X, Y, Z) => { // corner X,Z region coords (corner between columns X-1..X, Z-1..Z)
      const key = (Y * 64 + Z) * 64 + X; let v = vtxWater.get(key); if (v) return v;
      let fx = 0, fz = 0, amp = 0, n = 0;
      for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) {
        const xx = X + dx, zz = Z + dz; if (xx < 0 || zz < 0 || xx >= RW || zz >= RW) continue;
        const id = reg[(Y * RW + zz) * RW + xx];
        const ci = colInfo(xx, zz);
        if (id === B.water) { fx += ci[0]; fz += ci[1]; amp += ci[2] * Math.min(1, depthAt(xx, Y, zz) / 7); n++; }
        else n += 1; // land neighbour -> damp waves
      }
      v = [n ? fx / n : 0, n ? fz / n : 0, n ? amp / n : 0]; vtxWater.set(key, v); return v;
    };
    const waterQuad = (pts, f, L) => {
      WAT.pos.need(12); WAT.lit.need(16); WAT.flow.need(16); WAT.idx.need(6);
      const v0 = WAT.v;
      for (let k = 0; k < 4; k++) {
        const P = pts[k]; let p = WAT.pos.n; WAT.pos.a[p] = P[0] - 16; WAT.pos.a[p + 1] = P[1]; WAT.pos.a[p + 2] = P[2] - 16; WAT.pos.n += 3;
        if (P[1] < WAT.y0) WAT.y0 = P[1]; if (P[1] > WAT.y1) WAT.y1 = P[1];
        const info = P[3]; p = WAT.flow.n; WAT.flow.a[p] = info[0]; WAT.flow.a[p + 1] = info[1]; WAT.flow.a[p + 2] = f; WAT.flow.a[p + 3] = Math.min(127, info[2] * 127); WAT.flow.n += 4;
        p = WAT.lit.n; WAT.lit.a[p] = L[0]; WAT.lit.a[p + 1] = L[1]; WAT.lit.a[p + 2] = L[2]; WAT.lit.a[p + 3] = L[3]; WAT.lit.n += 4;
      }
      const I = WAT.idx.a, n = WAT.idx.n; I[n] = v0; I[n + 1] = v0 + 1; I[n + 2] = v0 + 2; I[n + 3] = v0; I[n + 4] = v0 + 2; I[n + 5] = v0 + 3; WAT.idx.n += 6; WAT.v += 4;
    };
    const WTOP = 14 / 16;

    const L4 = [0, 0, 0, 0], tint0 = [255, 255, 255], tmpT = [0, 0, 0];
    const foliage = opts.foliage, fdens = opts.grassDensity || 1;
    const cold = center.cold;
    for (let y = 0; y < HL; y++) for (let z = 16; z < 32; z++) for (let x = 16; x < 32; x++) {
      const i = (y * RW + z) * RW + x, id = reg[i]; if (!id) continue;
      const R = RENDER[id], bd = BLOCKS[id], lx = x - 16, lz = z - 16, ci = lz * 16 + lx;
      const wx = cx * 16 + lx, wz = cz * 16 + lz;
      if (R === 1 || R === 2) {
        const M = R === 1 ? OPQ : TRN;
        const ti = ci * 3; const tint = bd.tint ? [TINT[ti], TINT[ti + 1], TINT[ti + 2]] : tint0;
        let flags = cold[ci] ? 2 : 0;
        const meta = regMeta[i];
        for (let f = 0; f < 6; f++) {
          const F = FACES[f], n = F.n; const nid = g(x + n[0], y + n[1], z + n[2]);
          if (OPAQUE[nid] && RENDER[nid] === 1) continue;
          if (R === 2 && nid === id) continue;
          if (R === 1 && OPAQUE[nid]) continue;
          let layer = bd.texL[f];
          if (bd.axis && meta) { // log axis: swap top/side mapping
            const ax = meta; const isEnd = (ax === 1 && f <= 1) || (ax === 2 && f >= 4);
            layer = isEnd ? bd.texL[2] : bd.texL[0];
          }
          if (bd.facing && bd.frontL !== undefined && f !== 2 && f !== 3) { const fdir = [4, 0, 5, 1][meta & 3]; if (f === fdir) layer = bd.frontL; }
          let fl = flags; if (nid === B.water) fl |= 1;
          cubeFace(M, x, y, z, f, layer, fl, tint);
        }
      } else if (R === 4) { // lava: opaque emissive surface lowered
        const above = g(x, y + 1, z), top = above === B.lava ? 1 : WTOP;
        for (let f = 0; f < 6; f++) {
          const n = FACES[f].n; const nid = g(x + n[0], y + n[1], z + n[2]);
          if (nid === B.lava || (OPAQUE[nid] && RENDER[nid] === 1)) continue;
          if (f === 2 && above === B.lava) continue;
          cubeFace(OPQ, x, y, z, f, TX.lava, 8, tint0, 0, top);
        }
      } else if (R === 3) { // water
        const above = g(x, y + 1, z), surf = above !== B.water && !OPAQUE[above];
        const top = above === B.water ? 1 : WTOP;
        const L = cellLit(x, y, z, [0, 0, 0, 0]);
        for (let f = 0; f < 6; f++) {
          const F = FACES[f], n = F.n; const nid = g(x + n[0], y + n[1], z + n[2]);
          if (nid === B.water || OPAQUE[nid] || nid === B.ice || nid === B.seagrass) continue;
          if (f !== 2 && nid !== 0 && g(x + n[0], y + n[1] + 1, z + n[2]) === B.water) continue; // waterlogged neighbour
          if (f === 2 && !surf) continue;
          if (f === 3 && nid !== 0) continue;
          const pts = F.c.map(c => { const X = x + c[0], Z = z + c[2], Yc = c[1] ? y + top : y; return [X, Yc, Z, (c[1] && top < 1) ? waterVtxInfo(X, y, Z) : [0, 0, 0]]; });
          waterQuad(pts, f, L);
        }
      } else if (R === 5) { // leaves -> cards
        const L = cellLit(x, y, z, [0, 0, 0, 0]);
        let exposed = 0, gx = 0, gy = 0, gz = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy && !dz) continue; const nid = g(x + dx, y + dy, z + dz);
          if (RENDER[nid] !== 5 && !OPAQUE[nid]) { gx += dx; gy += dy; gz += dz; if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) === 1) exposed++; }
        }
        const sp = id - B.oak_leaves; const ti = ci * 3;
        const tint = bd.tint ? [TINT[ti], TINT[ti + 1], TINT[ti + 2]] : [255, 255, 255];
        const snow = cold[ci] ? 1 : 0;
        const cards = exposed ? (sp === 2 ? 7 : 6) + (exposed > 2 ? 2 : 0) : 1;
        const gl = Math.hypot(gx, gy, gz) || 1;
        for (let k = 0; k < cards; k++) {
          const h1 = hash3i(wx, y, wz, k * 7 + 1), h2 = hash3i(wx, y, wz, k * 7 + 2), h3 = hash3i(wx, y, wz, k * 7 + 3), h4 = hash3i(wx, y, wz, k * 7 + 4);
          const ox = (h1 - 0.5) * 0.7, oy = (h2 - 0.5) * 0.7, oz = (h3 - 0.5) * 0.7;
          // random orientation
          const th = h4 * Math.PI * 2, ph = Math.acos(2 * hash3i(wx, y, wz, k * 7 + 5) - 1);
          let nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
          // bias normals outward from canopy
          if (exposed) { nx = nx * 0.5 + gx / gl * 0.8; ny = ny * 0.5 + gy / gl * 0.8 + 0.25; nz = nz * 0.5 + gz / gl * 0.8; }
          const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
          // tangent basis
          let ax = -nz, ay = 0, az = nx; let al = Math.hypot(ax, az); if (al < 0.1) { ax = 1; az = 0; al = 1; } ax /= al; az /= al;
          let bx2 = ny * az - nz * ay, by2 = nz * ax - nx * az, bz2 = nx * ay - ny * ax;
          const s = (sp === 2 ? 0.62 : 0.7) + hash3i(wx, y, wz, k * 7 + 6) * 0.25;
          const sn = Math.sin(h1 * 6.28), cs = Math.cos(h1 * 6.28);
          const Ax = (ax * cs + bx2 * sn) * s, Ay = (ay * cs + by2 * sn) * s, Az = (az * cs + bz2 * sn) * s;
          const Bx = (bx2 * cs - ax * sn) * s, By = (by2 * cs - ay * sn) * s, Bz = (bz2 * cs - az * sn) * s;
          // shading normal: blend of card normal and outward canopy direction (soft canopy lighting)
          const snx = exposed ? gx / gl * 0.7 + nx * 0.3 : nx, sny = exposed ? gy / gl * 0.7 + ny * 0.3 + 0.2 : ny, snz = exposed ? gz / gl * 0.7 + nz * 0.3 : nz;
          card(lx + 0.5 + ox, y + 0.5 + oy, lz + 0.5 + oz, Ax, Ay, Az, Bx, By, Bz, snx, sny, snz, 1, h2, L, tint, TX.oak_leaves + sp, [0.8, 0.8, 0.8, 0.8], (k * 3 + (h3 * 8 | 0)) & 7);
          for (let q = 1; q <= 4; q++) { const ii = DET.uv.n - (q - 1) * 4 - 1; DET.uv.a[ii] = (DET.uv.a[ii] & 0xFE) | snow; } // LSB of rnd = snowy flag
        }
      } else if (R === 6) { // plants
        const L = cellLit(x, y, z, [0, 0, 0, 0]); const ti = ci * 3; const tint = [TINT[ti], TINT[ti + 1], TINT[ti + 2]];
        this.plant(bd.plant, lx, y, lz, wx, wz, L, tint, strip, card, dv, dquad, dtri, regMeta[i]);
      } else if (R === 12) { // crystal
        const L = [240, 240, 240, 0]; lightAt(x, y, z); L[3] = LT[3] * 16;
        // find attached face
        let ax = 0, ay = -1, az = 0;
        if (OPAQUE[g(x, y - 1, z)]) { ay = -1; } else if (OPAQUE[g(x, y + 1, z)]) { ay = 1; } else if (OPAQUE[g(x - 1, y, z)]) { ax = -1; ay = 0; } else if (OPAQUE[g(x + 1, y, z)]) { ax = 1; ay = 0; } else if (OPAQUE[g(x, y, z - 1)]) { az = -1; ay = 0; } else if (OPAQUE[g(x, y, z + 1)]) { az = 1; ay = 0; }
        this.crystal(lx + 0.5 + ax * 0.5, y + 0.5 + ay * 0.5, lz + 0.5 + az * 0.5, -ax, -ay, -az, wx, y, wz, L, dv, dtri);
      } else if (R === 13) { // glow fungus
        const L = cellLit(x, y, z, [0, 0, 0, 0]);
        this.fungus(lx, y, lz, wx, wz, L, dv, dtri);
      } else if (R === 7) { // torch model
        const L = cellLit(x, y, z, [0, 0, 0, 0]); L[0] = 240; L[1] = 190; L[2] = 120;
        const m = regMeta[i] & 7; // 0 floor, 1..4 wall facing
        let ox = 7, oz = 7, oy = 0;
        if (m === 1) { ox = 13; oy = 3; } else if (m === 2) { ox = 1; oy = 3; } else if (m === 3) { oz = 13; oy = 3; } else if (m === 4) { oz = 1; oy = 3; }
        for (let f = 0; f < 6; f++) boxFace(OPQ, x, y, z, ox, oy, oz, ox + 2, oy + 10, oz + 2, f, TX.torch, 0, L);
      } else if (R === 8) { // ladder panel
        const L = cellLit(x, y, z, [0, 0, 0, 0]); const m = regMeta[i] & 3;
        const b = [[0, 0, 15, 16, 16, 16], [15, 0, 0, 16, 16, 16], [0, 0, 0, 16, 16, 1], [0, 0, 0, 1, 16, 16]][m];
        for (let f = 0; f < 6; f++) boxFace(OPQ, x, y, z, b[0], b[1], b[2], b[3], b[4], b[5], f, TX.ladder, 0, L);
      } else if (R === 11) { // cactus: inset core
        const L = cellLit(x, y, z, [0, 0, 0, 0]);
        for (let f = 0; f < 6; f++) {
          if (f === 2 && g(x, y + 1, z) === B.cactus) continue; if (f === 3 && OPAQUE[g(x, y - 1, z)]) continue; if (f === 3 && g(x, y - 1, z) === B.cactus) continue;
          boxFace(OPQ, x, y, z, 1, 0, 1, 15, 16, 15, f, f === 2 || f === 3 ? TX.cactus_top : TX.cactus_side, 0, L);
        }
      }
      // grass blade carpet on top of turf/moss
      if (foliage && (id === B.grass || id === B.moss || id === B.snow || id === B.litter) && y + 1 < WORLD_H) {
        const ab = g(x, y + 1, z);
        if (ab === 0 || (RENDER[ab] === 6 && ab !== B.lily)) {
          const bi = center.biome[ci];
          let n = id === B.grass ? (bi === BIOME.MEADOW ? 46 : bi === BIOME.FOREST ? 28 : bi === BIOME.SWAMP ? 34 : bi === BIOME.GROVE ? 40 : 34) : id === B.moss ? 14 : id === B.snow ? 6 : 8;
          n = Math.round(n * fdens);
          const tall = bi === BIOME.MEADOW ? 1.25 : bi === BIOME.SWAMP ? 1.15 : bi === BIOME.FOREST ? 0.75 : 1;
          const L = cellLit(x, y + 1, z, [0, 0, 0, 0]); const ti = ci * 3;
          const dry = id === B.snow || id === B.litter;
          const tint = dry ? [150, 140, 90] : [TINT[ti], TINT[ti + 1], TINT[ti + 2]];
          const patch = (Math.sin(wx * 0.31 + Math.sin(wz * 0.17) * 2) + Math.sin(wz * 0.23 + wx * 0.05)) * 0.25 + 0.5;
          for (let k = 0; k < n; k++) {
            const r1 = hash3i(wx, k, wz, 31), r2 = hash3i(wx, k, wz, 32), r3 = hash3i(wx, k, wz, 33), r4 = hash3i(wx, k, wz, 34);
            const px = lx + r1, pz = lz + r2;
            const hgt = (0.22 + r3 * 0.42) * tall * (0.75 + patch * 0.5) * (dry ? 0.6 : 1);
            strip(px, y + 1, pz, r4 * 6.283, 0.25 + r3 * 0.45, hgt, 0.022 + r1 * 0.018, 3, 0, r2, L, tint, dry ? 1 : 0);
          }
        }
      }
    }
    // light payload for main thread: center chunk sky|r|g|b nibbles
    const light = new Uint16Array(CH_VOL);
    for (let y = 0; y < WORLD_H; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      if (y >= HL) { light[IDX(x, y, z)] = 15 << 12; continue; }
      const i = (y * RW + z + 16) * RW + x + 16;
      light[IDX(x, y, z)] = (sky[i] << 12) | (lr[i] << 8) | (lg[i] << 4) | lb[i];
    }
    const fin = M => M.v ? { pos: M.pos.out(), lit: M.lit.out(), tint: M.tint.out(), idx: M.idx.out(), y0: M.y0, y1: M.y1 } : null;
    const det = DET.v ? { pos: DET.pos.out(), nrm: DET.nrm.out(), uv: DET.uv.out(), lit: DET.lit.out(), tint: DET.tint.out(), idx: DET.idx.out(), y0: DET.y0, y1: DET.y1 } : null;
    const wat = WAT.v ? { pos: WAT.pos.out(), lit: WAT.lit.out(), flow: WAT.flow.out(), idx: WAT.idx.out(), y0: WAT.y0, y1: WAT.y1 } : null;
    return { cx, cz, light, opaque: fin(OPQ), trans: fin(TRN), detail: det, water: wat };
  }

  plant(kind, lx, y, lz, wx, wz, L, tint, strip, card, dv, dquad, dtri, meta) {
    const H = (k) => hash3i(wx, y + k * 13, wz, 77 + k);
    const cxp = lx + 0.5, czp = lz + 0.5;
    if (kind === 0) { // tall grass clump
      for (let k = 0; k < 22; k++) { const a = H(k) * 6.28, r = H(k + 40) * 0.38; strip(cxp + Math.cos(a) * r, y, czp + Math.sin(a) * r, H(k + 80) * 6.28, 0.3 + H(k + 9) * 0.5, 0.6 + H(k + 20) * 0.6, 0.05, 4, 0, H(k + 3), L, tint, 0); }
    } else if (kind === 1) { // fern: arched fronds, leaflets cut procedurally in shader (type 4)
      const n = 6 + (H(1) * 3 | 0);
      for (let k = 0; k < n; k++) { const a = k / n * 6.28 + H(k) * 0.5; strip(cxp, y, czp, a, 0.85 + H(k + 5) * 0.3, 0.55 + H(k + 7) * 0.35, 0.34, 6, 4, H(k + 11), L, tint, 0, 1.0, 0.75); }
    } else if (kind >= 2 && kind <= 6) { // flowers
      const cols = { 2: [235, 190, 40], 3: [70, 110, 220], 4: [200, 40, 30], 5: [240, 238, 230], 6: [140, 80, 190] }[kind];
      const nf = 1 + (H(2) * 3 | 0);
      for (let f = 0; f < nf; f++) {
        const ox = cxp + (H(f + 30) - 0.5) * 0.5, oz = czp + (H(f + 31) - 0.5) * 0.5, sh = 0.32 + H(f + 32) * 0.3;
        strip(ox, y, oz, H(f + 33) * 6.28, 0.12, sh, 0.022, 3, 3, H(f), L, tint, 0, 1, 0.2);
        for (let l = 0; l < 2; l++) strip(ox, y, oz, H(f + 34 + l) * 6.28, 0.7, sh * 0.45, 0.07, 3, 0, H(f + 2), L, tint, 0);
        const np = kind === 3 ? 5 : kind === 6 ? 9 : 6, hy = y + sh, pr = kind === 3 ? 0.05 : 0.075;
        const tilt = 0.35;
        for (let p = 0; p < np; p++) {
          const a = p / np * 6.28 + H(f + 50);
          const dx = Math.cos(a), dz = Math.sin(a);
          // petal card: from center outward, tilted up
          const ccx = ox + dx * pr, ccz = oz + dz * pr, ccy = hy + pr * tilt;
          const Ax = dx * pr, Ay = pr * tilt, Az = dz * pr, Bx = -dz * pr * 0.55, By = 0, Bz = dx * pr * 0.55;
          const nx = -dx * tilt, ny = 1, nz = -dz * tilt;
          card(ccx, ccy, ccz, Ax, Ay, Az, Bx, By, Bz, nx, ny, nz, 2, H(p + 60), L, cols, 0, [1, 1, 1, 1], 0);
        }
        // centre disc
        card(ox, hy + 0.01, oz, 0.035, 0, 0, 0, 0, 0.035, 0, 1, 0, 2, 0.99, L, kind === 5 ? [230, 200, 60] : [90, 60, 20], 1, [1, 1, 1, 1], 0);
      }
    } else if (kind === 7) { // reeds / cattails
      for (let k = 0; k < 9; k++) { const a = H(k) * 6.28, r = H(k + 40) * 0.3; const hh = 1.1 + H(k + 9) * 0.8; const bx = cxp + Math.cos(a) * r, bz = czp + Math.sin(a) * r; strip(bx, y, bz, H(k + 80) * 6.28, 0.15, hh, 0.045, 5, 5, H(k + 3), L, tint, 0);
        if (k < 3) { const hy = y + hh * 0.82; strip(bx + 0.0, hy, bz, 0, 0.0, 0.18, 0.05, 1, 5, 0.99, L, [90, 55, 30], 2, 1, 0); } }
    } else if (kind === 8) { // dry scrub
      for (let k = 0; k < 10; k++) strip(cxp + (H(k) - 0.5) * 0.2, y, czp + (H(k + 1) - 0.5) * 0.2, H(k + 2) * 6.28, 0.9, 0.35 + H(k + 3) * 0.3, 0.025, 3, 11, H(k + 4), L, [120, 90, 60], 0);
    } else if (kind === 9) { // berry shrub: leaf cards cluster
      for (let k = 0; k < 14; k++) {
        const a = H(k) * 6.28, e = H(k + 1) * 1.2, r = 0.25 + H(k + 2) * 0.2;
        const ox = cxp + Math.cos(a) * r * Math.cos(e), oy = y + 0.38 + Math.sin(e) * r * 0.8, oz = czp + Math.sin(a) * r * Math.cos(e);
        const nx = Math.cos(a), nz = Math.sin(a), ny = 0.6; const s = 0.32;
        card(ox, oy, oz, -nz * s, 0, nx * s, nx * ny * s * 0.5, s, nz * ny * s * 0.5 * 1, nx, ny, nz, 12, H(k + 3), L, tint, TX.oak_leaves, [0.3, 0.3, 0.6, 0.6], k & 7);
      }
      for (let k = 0; k < 7; k++) { const a = H(k + 20) * 6.28, r = 0.3 + H(k + 21) * 0.12; card(cxp + Math.cos(a) * r, y + 0.3 + H(k + 22) * 0.4, czp + Math.sin(a) * r, 0.03, 0, 0, 0, 0.03, 0, Math.cos(a), 0.3, Math.sin(a), 8, 0.5, L, [150, 20, 40], 3, [0, 0, 0, 0], 0); }
    } else if (kind === 10) { // mushrooms
      const n = 1 + (H(1) * 3 | 0);
      for (let k = 0; k < n; k++) this.mushroom(cxp + (H(k + 3) - 0.5) * 0.5, y, czp + (H(k + 4) - 0.5) * 0.5, 0.08 + H(k + 5) * 0.08, 0.1 + H(k + 6) * 0.1, L, dv, dtri, 8, [150, 105, 70], 0);
    } else if (kind === 11) { // lily pad on water surface
      const a = H(1) * 6.28, s = 0.36 + H(2) * 0.12, yy = y - 1 + 14 / 16 + 0.012;
      card(cxp + (H(3) - 0.5) * 0.3, yy, czp + (H(4) - 0.5) * 0.3, Math.cos(a) * s, 0, Math.sin(a) * s, -Math.sin(a) * s, 0, Math.cos(a) * s, 0, 1, 0, 6, H(5), L, [70, 120, 45], 0, [0, 0, 0, 0], 0);
      if (H(6) < 0.3) { const fx = cxp + (H(3) - 0.5) * 0.3, fz = czp + (H(4) - 0.5) * 0.3; for (let p = 0; p < 8; p++) { const b = p / 8 * 6.28; card(fx + Math.cos(b) * 0.05, yy + 0.05, fz + Math.sin(b) * 0.05, Math.cos(b) * 0.05, 0.04, Math.sin(b) * 0.05, -Math.sin(b) * 0.03, 0, Math.cos(b) * 0.03, -Math.cos(b) * 0.5, 1, -Math.sin(b) * 0.5, 2, 0.3, L, [245, 210, 225], 0, [0, 0, 0, 0], 0); } }
    } else if (kind === 12) { // seagrass
      for (let k = 0; k < 10; k++) strip(cxp + (H(k) - 0.5) * 0.7, y, czp + (H(k + 1) - 0.5) * 0.7, H(k + 2) * 6.28, 0.2, 0.5 + H(k + 3) * 0.6, 0.06, 5, 13, H(k + 4), L, [60, 120, 60], 0);
    } else if (kind === 13) { // pebbles
      const n = 3 + (H(1) * 4 | 0);
      for (let k = 0; k < n; k++) this.rock(cxp + (H(k + 2) - 0.5) * 0.8, y, czp + (H(k + 3) - 0.5) * 0.8, 0.04 + H(k + 4) * 0.07, L, dv, dtri, H(k + 5));
    }
  }
  rock(x, y, z, r, L, dv, dtri, seed) {
    // jittered octahedron-ish pebble (flattened)
    const pts = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0.7, 0.5, 0.7], [-0.7, 0.5, 0.7], [-0.7, 0.5, -0.7], [0.7, 0.5, -0.7]];
    const ids = pts.map((p, k) => { const j = 0.75 + hash3i(k, seed * 1000 | 0, 3, 9) * 0.5; const px = p[0] * r * j, py = p[1] * r * 0.55 * j, pz = p[2] * r * j; return dv(x + px, y + py, z + pz, p[0], p[1] + 0.3, p[2], 0, 0.5, 0.5, 7, seed, L, 128, 124, 118, 0); });
    const T = [[0, 5, 1], [0, 2, 5], [5, 2, 1], [0, 6, 2], [0, 3, 6], [6, 3, 2], [0, 7, 3], [0, 4, 7], [7, 4, 3], [0, 8, 4], [0, 1, 8], [8, 1, 4]];
    for (const t of T) dtri(ids[t[0]], ids[t[1]], ids[t[2]]);
  }
  mushroom(x, y, z, cr, h, L, dv, dtri, type, col, emis) {
    const seg = 7; const stem = [], capB = [], capT = [];
    for (let s = 0; s < seg; s++) {
      const a = s / seg * 6.28, c = Math.cos(a), sn = Math.sin(a);
      stem.push(dv(x + c * cr * 0.25, y, z + sn * cr * 0.25, c, 0, sn, 0, 0, 0, type, 0.1, L, 220, 210, 190, emis));
      stem.push(dv(x + c * cr * 0.22, y + h, z + sn * cr * 0.22, c, 0, sn, 0, 0, 0.6, type, 0.1, L, 220, 210, 190, emis));
      capB.push(dv(x + c * cr, y + h, z + sn * cr, c, -0.3, sn, 0, 0, 0.8, type, 0.9, L, col[0], col[1], col[2], emis));
      capT.push(dv(x + c * cr * 0.6, y + h + cr * 0.45, z + sn * cr * 0.6, c, 0.8, sn, 0, 0, 1, type, 0.9, L, col[0], col[1], col[2], emis));
    }
    const top = dv(x, y + h + cr * 0.6, z, 0, 1, 0, 0, 0, 1, type, 0.9, L, col[0], col[1], col[2], emis);
    for (let s = 0; s < seg; s++) {
      const n = (s + 1) % seg;
      dtri(stem[s * 2], stem[n * 2], stem[n * 2 + 1]); dtri(stem[s * 2], stem[n * 2 + 1], stem[s * 2 + 1]);
      dtri(capB[s], capB[n], capT[n]); dtri(capB[s], capT[n], capT[s]);
      dtri(capT[s], capT[n], top);
      dtri(capB[n], capB[s], stem[s * 2 + 1]);
    }
  }
  crystal(x, y, z, nx, ny, nz, wx, wy, wz, L, dv, dtri) {
    const n = 3 + (hash3i(wx, wy, wz, 1) * 4 | 0); const hue = hash3i(wx >> 2, wy >> 2, wz >> 2, 9); const cc = hue < 0.55 ? [150, 90, 255] : hue < 0.85 ? [90, 170, 255] : [200, 120, 255];
    for (let k = 0; k < n; k++) {
      const h = (s) => hash3i(wx, wy * 7 + k, wz, s);
      // direction: around surface normal with random tilt
      let dx = nx + (h(2) - 0.5) * 1.1, dy = ny + (h(3) - 0.5) * 1.1, dz = nz + (h(4) - 0.5) * 1.1; const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      let ax = -dz, ay = 0, az = dx; if (Math.abs(dy) > 0.9) { ax = 1; ay = 0; az = 0; } const al = Math.hypot(ax, ay, az); ax /= al; ay /= al; az /= al;
      const bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax;
      const len = 0.35 + h(5) * 0.55, r = 0.05 + h(6) * 0.07;
      const ox = x + (h(7) - 0.5) * 0.4 * (1 - Math.abs(nx)), oy = y + (h(8) - 0.5) * 0.4 * (1 - Math.abs(ny)), oz = z + (h(9) - 0.5) * 0.4 * (1 - Math.abs(nz));
      const base = [], mid = [];
      for (let s = 0; s < 6; s++) {
        const a = s / 6 * 6.28, c = Math.cos(a) * r, sn = Math.sin(a) * r;
        const px = ax * c + bx * sn, py = ay * c + by * sn, pz = az * c + bz * sn;
        base.push(dv(ox + px, oy + py, oz + pz, px, py, pz, 0, s & 1, 0, 9, h(10), L, cc[0], cc[1], cc[2], 0));
        mid.push(dv(ox + px + dx * len * 0.78, oy + py + dy * len * 0.78, oz + pz + dz * len * 0.78, px, py, pz, 0, s & 1, 0.78, 9, h(10), L, cc[0], cc[1], cc[2], 0));
      }
      const tip = dv(ox + dx * len, oy + dy * len, oz + dz * len, dx, dy, dz, 0, 0.5, 1, 9, h(10), L, Math.min(255, cc[0] + 50), Math.min(255, cc[1] + 50), 255, 0);
      for (let s = 0; s < 6; s++) { const t = (s + 1) % 6; dtri(base[s], base[t], mid[t]); dtri(base[s], mid[t], mid[s]); dtri(mid[s], mid[t], tip); }
    }
  }
  fungus(lx, y, lz, wx, wz, L, dv, dtri) {
    const n = 3 + (hash3i(wx, y, wz, 2) * 5 | 0);
    for (let k = 0; k < n; k++) {
      const h = s => hash3i(wx, y * 5 + k, wz, s);
      this.mushroom(lx + 0.15 + h(1) * 0.7, y, lz + 0.15 + h(2) * 0.7, 0.04 + h(3) * 0.07, 0.06 + h(4) * 0.16, L, dv, dtri, 10, [60, 230, 200], 0);
    }
  }
}
