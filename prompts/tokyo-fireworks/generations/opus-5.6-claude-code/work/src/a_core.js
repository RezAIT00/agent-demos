// ============================================================================
//  CORE: helpers, palette, voxel grids, greedy mesher
// ============================================================================
const T = 16;                       // loop length in seconds
const TAU = Math.PI * 2;
const QS = new URLSearchParams(location.search);
const RENDER = QS.get('render') === '1';
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, k) => a + (b - a) * k;
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const mod = (a, n) => ((a % n) + n) % n;
const osc = (t, k, ph = 0) => Math.sin(TAU * (k * t / T + ph));       // k = whole cycles per loop
function RNG(seed) { let s = seed >>> 0 || 1; const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + (b - a) * f(); f.i = (a, b) => Math.floor(a + (b - a + 1) * f()); f.pick = a => a[Math.floor(f() * a.length)]; f.chance = p => f() < p; return f; }
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function hash3(x, y, z) { return hash2(Math.imul(x | 0, 73856093) ^ Math.imul(z | 0, 19349663), y | 0); }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v); }
const fbm = (x, y) => vnoise(x, y) * .5 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * .28 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * .15 + vnoise(x * 8.7, y * 8.7) * .07;

// ---- palette -----------------------------------------------------------------
// every voxel stores a palette index. e = glow strength, fx = shader effect id,
// g = gloss 0..1, sw = sway weight / body part 0..15
const FX = { NONE: 0, TINTA: 1, TINTB: 2, WINDOW: 3, SCREEN: 10, SKYTREE: 20, DECK: 21, TOKYOT: 22, CABLE: 23, LANTERN: 24, NEON: 25, FLAME: 26, SCREENS2: 27, TOWERW: 28, BEACON: 29, WHEEL: 30 };
const PAL = [null], PALMAP = new Map();
function M(hex, o = {}) {
  const e = o.e || 0, fx = o.fx || 0, g = o.g || 0, sw = o.sw || 0, k = hex + '|' + e + '|' + fx + '|' + g + '|' + sw + '|' + (o.w ?? 1);
  let i = PALMAP.get(k); if (i) return i;
  i = PAL.length; PAL.push({ r: hex >> 16 & 255, g: hex >> 8 & 255, b: hex & 255, e, eb: Math.round(Math.sqrt(Math.min(e, 12) / 12) * 255), fx, gl: Math.round(g * 100), sw, w: o.w ?? 1 });
  PALMAP.set(k, i); return i;
}
const shade = (hex, k) => { const f = v => clamp(Math.round(v * k), 0, 255); return f(hex >> 16 & 255) << 16 | f(hex >> 8 & 255) << 8 | f(hex & 255); };
const mixHex = (a, b, k) => { const f = s => Math.round(lerp(a >> s & 255, b >> s & 255, k)); return f(16) << 16 | f(8) << 8 | f(0); };

// ---- voxel grid ----------------------------------------------------------------
class Vox {
  constructor(w, h, d) { this.w = w; this.h = h; this.d = d; this.a = new Uint16Array(w * h * d); }
  set(x, y, z, c) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.h || z >= this.d) return; this.a[x + this.w * (z + this.d * y)] = c; }
  get(x, y, z) { if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.h || z >= this.d) return 0; return this.a[x + this.w * (z + this.d * y)]; }
  box(x0, y0, z0, x1, y1, z1, c) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c); return this; }
  frame(x0, y, z0, x1, z1, c) { for (let x = x0; x <= x1; x++) { this.set(x, y, z0, c); this.set(x, y, z1, c); } for (let z = z0; z <= z1; z++) { this.set(x0, y, z, c); this.set(x1, y, z, c); } return this; }
  walls(x0, y0, z0, x1, y1, z1, c) { for (let y = y0; y <= y1; y++) this.frame(x0, y, z0, x1, z1, c); return this; }
  line(x0, y0, z0, x1, y1, z1, c, r = 0) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)) * 1.5) + 1;
    for (let i = 0; i <= n; i++) { const k = i / n, x = lerp(x0, x1, k), y = lerp(y0, y1, k), z = lerp(z0, z1, k); if (r <= 0) this.set(x, y, z, c); else this.ball(x, y, z, r, c); } return this; }
  ball(cx, cy, cz, r, c) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 + (z + .5 - cz) ** 2 <= r * r) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c); return this; }
  ell(cx, cy, cz, rx, ry, rz, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2 <= 1) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c); return this; }
  cyl(cx, cz, y0, y1, r, c, hollow = 0) { for (let y = y0; y <= y1; y++) for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const q = Math.hypot(x + .5 - cx, z + .5 - cz); if (q <= r && q >= r - (hollow || 1e9)) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c); } return this; }
  // 16x16 bitmap glyph painted on the plane; ax: 'x' (faces +z), '-x','z','-z'
  glyph(ch, x, y, z, ax, c, scale = 1, bold = 0) { const s = GLYPH[ch]; if (!s) return this; for (let r = 0; r < 16; r++) { const v = parseInt(s.substr(r * 4, 4), 16); for (let q = 0; q < 16; q++) if (v >> (15 - q) & 1) for (let b = 0; b <= bold; b++) for (let i = 0; i < scale; i++) for (let j = 0; j < scale; j++) { const u = (q + b) * scale + i, w = (15 - r) * scale + j;
        if (ax === 'x') this.set(x + u, y + w, z, c); else if (ax === '-x') this.set(x - u, y + w, z, c); else if (ax === 'z') this.set(x, y + w, z - u, c); else this.set(x, y + w, z + u, c); } } return this; }
}

// ---- mesh sink -------------------------------------------------------------------
const PS = 64;                      // positions stored as int16 / 64
class Sink {
  constructor(cap = 60000) { this.n = 0; this.cap = cap; this.alloc(cap); }
  alloc(c) { const g = (o, A, k) => { const b = new A(c * 4 * k); if (o) b.set(o); return b; }; this.pos = g(this.pos, Int16Array, 4); this.nrm = g(this.nrm, Int8Array, 4); this.col = g(this.col, Uint8Array, 4); this.loc = g(this.loc, Int16Array, 4); this.cap = c; }
  // P: 12 numbers (4 corners world), N normal, p palette entry, ao[4], L: 12 local voxel coords, seed
  quad(P, nx, ny, nz, p, ao, L, seed, col) {
    if (this.n >= this.cap) this.alloc(Math.floor(this.cap * 1.7));
    const flip = ao[0] + ao[2] < ao[1] + ao[3]; const b = this.n * 16;
    for (let i = 0; i < 4; i++) { const q = flip ? (i + 1) & 3 : i, o = b + i * 4;
      this.pos[o] = Math.round(P[q * 3] * PS); this.pos[o + 1] = Math.round(P[q * 3 + 1] * PS); this.pos[o + 2] = Math.round(P[q * 3 + 2] * PS); this.pos[o + 3] = p.fx + p.gl * 256;
      this.nrm[o] = Math.round(nx * 127); this.nrm[o + 1] = Math.round(ny * 127); this.nrm[o + 2] = Math.round(nz * 127); this.nrm[o + 3] = ao[q] | p.sw << 2;
      this.col[o] = p.r; this.col[o + 1] = p.g; this.col[o + 2] = p.b; this.col[o + 3] = p.eb;
      this.loc[o] = L[q * 3]; this.loc[o + 1] = L[q * 3 + 1]; this.loc[o + 2] = L[q * 3 + 2]; this.loc[o + 3] = seed; }
    this.n++;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n, v = n * 16;
    g.setAttribute('aPos', new THREE.BufferAttribute(this.pos.slice(0, v), 4)); g.setAttribute('aNrm', new THREE.BufferAttribute(this.nrm.slice(0, v), 4));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.slice(0, v), 4, true)); g.setAttribute('aLoc', new THREE.BufferAttribute(this.loc.slice(0, v), 4));
    const ix = new Uint32Array(n * 6); for (let i = 0; i < n; i++) { const o = i * 6, b = i * 4; ix[o] = b; ix[o + 1] = b + 1; ix[o + 2] = b + 2; ix[o + 3] = b; ix[o + 4] = b + 2; ix[o + 5] = b + 3; }
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); this.pos = this.nrm = this.col = this.loc = null; return g;
  }
}

// ---- world light / occupancy grids ------------------------------------------------
const GX = 272, GY = 112, GZ = 256, GO = [-136, -20, -128];             // 1-unit cells
const OCC = new Uint8Array(GX * GY * GZ);
const LAMPS = [];                   // {x,y,z,r,g,b}  static light emitters
const EMIT = new Map();
function occSet(x, y, z, a = 255) { const i = Math.floor(x - GO[0]), j = Math.floor(y - GO[1]), k = Math.floor(z - GO[2]); if (i < 0 || j < 0 || k < 0 || i >= GX || j >= GY || k >= GZ) return; const q = i + GX * (j + GY * k); const v = OCC[q] + a; OCC[q] = v > 255 ? 255 : v; }
const lin = v => Math.pow(v / 255, 2.2);
function emitAt(x, y, z, p, area) { const k = Math.floor(x / 3) + ',' + Math.floor(y / 3) + ',' + Math.floor(z / 3); let o = EMIT.get(k); if (!o) EMIT.set(k, o = [0, 0, 0, 0, 0, 0, 0]); const w = p.e * area * p.w; const r = lin(p.r) * w, g = lin(p.g) * w, b = lin(p.b) * w, l = r + g + b; o[0] += r; o[1] += g; o[2] += b; o[3] += x * l; o[4] += y * l; o[5] += z * l; o[6] += l; }
function lamp(x, y, z, hex, pow) { LAMPS.push({ x, y, z, r: lin(hex >> 16 & 255) * pow, g: lin(hex >> 8 & 255) * pow, b: lin(hex & 255) * pow }); }

// ---- greedy mesher ------------------------------------------------------------------
let SEED = 1;
// o: {x,y,z world of pivot, s voxel size, yaw, px,py,pz pivot in voxels, world: register in light grids}
function meshVox(v, sink, o = {}) {
  const s = o.s ?? .5, yaw = o.yaw || 0, c = Math.cos(yaw), sn = Math.sin(yaw), ox = o.x || 0, oy = o.y || 0, oz = o.z || 0, px = o.px ?? v.w / 2, py = o.py ?? 0, pz = o.pz ?? v.d / 2;
  const W = v.w, H = v.h, D = v.d, A = v.a, seed = (SEED = (SEED * 73 + 41) % 30011), dims = [W, H, D], inf = o.solid ? 0 : 1 / 80, P = new Float64Array(12), L = new Float64Array(12);
  const idx = (x, y, z) => x + W * (z + D * y), at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ? 0 : A[idx(x, y, z)];
  if (o.world) { const vol = Math.min(255, Math.round(255 * s * s * s * 1.15)); const sub = Math.max(1, Math.round(s)); for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const q = A[idx(x, y, z)]; if (!q) continue; const lx = (x + .5 - px) * s, lz = (z + .5 - pz) * s, wx = ox + lx * c + lz * sn, wz = oz - lx * sn + lz * c, wy = oy + (y + .5 - py) * s;
        if (s > 1) { for (let a = 0; a < sub; a++) for (let b = 0; b < sub; b++) for (let d = 0; d < sub; d++) occSet(wx - s / 2 + a + .5, wy - s / 2 + b + .5, wz - s / 2 + d + .5); } else occSet(wx, wy, wz, vol);
        const p = PAL[q]; if (p.e > 0 && p.w > 0) emitAt(wx, wy, wz, p, s * s); } }
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, w = (ax + 2) % 3, nu = dims[u], nw = dims[w], na = dims[ax], mask = new Int32Array(nu * nw), q = [0, 0, 0];
    for (let dir = -1; dir <= 1; dir += 2) for (let a = 0; a < na; a++) {
      let any = false; mask.fill(0);
      for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) {
        q[ax] = a; q[u] = i; q[w] = j; const cc = A[idx(q[0], q[1], q[2])]; if (!cc) continue;
        q[ax] = a + dir; if (at(q[0], q[1], q[2])) continue; if (o.noBottom && ax === 1 && dir < 0 && a === 0) continue;
        // corner AO from the 8 neighbours in the plane in front
        const g = (di, dj) => { q[u] = i + di; q[w] = j + dj; return at(q[0], q[1], q[2]) ? 1 : 0; };
        const e0 = g(-1, 0), e1 = g(1, 0), e2 = g(0, -1), e3 = g(0, 1); let k = 0;
        const ao = (s1, s2, cr) => s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
        if (e0 + e1 + e2 + e3 + g(-1, -1) + g(1, -1) + g(1, 1) + g(-1, 1) === 0) k = 255; else k = ao(e0, e2, g(-1, -1)) | ao(e1, e2, g(1, -1)) << 2 | ao(e1, e3, g(1, 1)) << 4 | ao(e0, e3, g(-1, 1)) << 6;
        mask[i + j * nu] = cc << 8 | k; any = true;
      }
      if (!any) continue;
      for (let j = 0; j < nw; j++) for (let i = 0; i < nu;) {
        const m = mask[i + j * nu]; if (!m) { i++; continue; }
        const aoU = m & 255, same = aoU === 255; let ww = 1, hh = 1;
        if (same) { while (i + ww < nu && mask[i + ww + j * nu] === m) ww++;
          grow: for (; j + hh < nw; hh++) for (let k = 0; k < ww; k++) if (mask[i + k + (j + hh) * nu] !== m) break grow; }
        for (let b = 0; b < hh; b++) for (let k = 0; k < ww; k++) mask[i + k + (j + b) * nu] = 0;
        const pl = dir > 0 ? a + 1 : a, cu = [i - inf, i + ww + inf, i + ww + inf, i - inf], cw = [j - inf, j - inf, j + hh + inf, j + hh + inf], lu = [i, i + ww, i + ww, i], lw = [j, j, j + hh, j + hh], n = [0, 0, 0], AO = [0, 0, 0, 0]; n[ax] = dir;
        for (let k = 0; k < 4; k++) { const kk = dir > 0 ? k : 3 - k, r = [0, 0, 0], l = [0, 0, 0]; r[ax] = pl; r[u] = cu[kk]; r[w] = cw[kk]; l[ax] = pl; l[u] = lu[kk]; l[w] = lw[kk]; AO[k] = aoU >> (kk * 2) & 3;
          const lx = (r[0] - px) * s, ly = (r[1] - py) * s, lz = (r[2] - pz) * s; P[k * 3] = ox + lx * c + lz * sn; P[k * 3 + 1] = oy + ly; P[k * 3 + 2] = oz - lx * sn + lz * c; L[k * 3] = l[0]; L[k * 3 + 1] = l[1]; L[k * 3 + 2] = l[2]; }
        sink.quad(P, n[0] * c + n[2] * sn, n[1], -n[0] * sn + n[2] * c, PAL[m >> 8], AO, L, seed);
        i += ww;
      }
    }
  }
}
