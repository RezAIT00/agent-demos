// ───────────────────────── core: rng, noise, colour, voxel stores ─────────────────────────
const LOOP = 12, TAU = Math.PI * 2;
const QS = new URLSearchParams(location.search);
const RENDER = QS.get('render') === '1';

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rnd = mulberry32(20261212);
const rr = (a, b) => a + (b - a) * rnd();
const ri = (a, b) => Math.floor(rr(a, b + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }

// colours are stored linear
const _tc = new THREE.Color();
const col = hex => { _tc.set(hex); return [_tc.r, _tc.g, _tc.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const jit = (c, a = 0.08) => { const k = 1 + rr(-a, a); return [c[0] * k, c[1] * k, c[2] * k]; };
const hsv = (h, s, v) => { _tc.setHSL(0, 0, 0); const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s); const m = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][((i % 6) + 6) % 6]; _tc.setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace); return [_tc.r, _tc.g, _tc.b]; };

// shader pattern modes (iFx.y)
const M = { SOLID: 0, WIN: 1, LED: 2, BRICK: 3, TILE: 4, SPIRAL: 5, PEARL: 6, LANTERN: 7, BEACON: 8, EDGE: 9, FALL: 10, BANDS: 11, ICE: 12, RGBDOT: 13, SCALE: 14, PLAIN: 15 };

class BoxStore {
  constructor(cap = 4096) { this.n = 0; this.cap = cap; this.m = new Float32Array(cap * 16); this.c = new Float32Array(cap * 3); this.fx = new Float32Array(cap * 4); this.em = new Float32Array(cap * 3); }
  grow() { const g = (a, k) => { const b = new Float32Array(this.cap * 2 * k); b.set(a); return b; }; this.m = g(this.m, 16); this.c = g(this.c, 3); this.fx = g(this.fx, 4); this.em = g(this.em, 3); this.cap *= 2; }
  // centre + size
  add(cx, cy, cz, sx, sy, sz, c, o) {
    if (this.n >= this.cap) this.grow();
    const i = this.n++, m = this.m, k = i * 16;
    const ry = o && o.ry ? o.ry : 0;
    if (ry) { const cs = Math.cos(ry), sn = Math.sin(ry); m[k] = cs * sx; m[k + 1] = 0; m[k + 2] = -sn * sx; m[k + 8] = sn * sz; m[k + 9] = 0; m[k + 10] = cs * sz; }
    else { m[k] = sx; m[k + 1] = 0; m[k + 2] = 0; m[k + 8] = 0; m[k + 9] = 0; m[k + 10] = sz; }
    m[k + 3] = 0; m[k + 4] = 0; m[k + 5] = sy; m[k + 6] = 0; m[k + 7] = 0; m[k + 11] = 0;
    m[k + 12] = cx; m[k + 13] = cy; m[k + 14] = cz; m[k + 15] = 1;
    this.c[i * 3] = c[0]; this.c[i * 3 + 1] = c[1]; this.c[i * 3 + 2] = c[2];
    if (o) {
      const e = o.e || 0, ec = o.ec || c;
      this.fx[i * 4] = e; this.fx[i * 4 + 1] = o.m || 0; this.fx[i * 4 + 2] = o.p1 || 0; this.fx[i * 4 + 3] = o.p2 || 0;
      this.em[i * 3] = ec[0]; this.em[i * 3 + 1] = ec[1]; this.em[i * 3 + 2] = ec[2];
    }
    return i;
  }
}

// static world store + origin stack (used for islets)
const W = new BoxStore(1 << 17);
const ORG = { x: 0, y: 0, z: 0 };
const setOrigin = (x = 0, y = 0, z = 0) => { ORG.x = x; ORG.y = y; ORG.z = z; };
// centre-x/z, bottom-y box
function bb(cx, y0, cz, w, h, d, c, o) { return W.add(cx + ORG.x, y0 + h / 2 + ORG.y, cz + ORG.z, w, h, d, c, o); }
// min-corner box
function bm(x, y, z, w, h, d, c, o) { return W.add(x + w / 2 + ORG.x, y + h / 2 + ORG.y, z + d / 2 + ORG.z, w, h, d, c, o); }
// centred box
function bc(cx, cy, cz, w, h, d, c, o) { return W.add(cx + ORG.x, cy + ORG.y, cz + ORG.z, w, h, d, c, o); }

// baked lights -> 3D light volume.  grp -1 static, 0..3 animated colour groups
const LIGHTS = [];
function light(x, y, z, c, inten, rad, grp = -1) { LIGHTS.push(x + ORG.x, y + ORG.y, z + ORG.z, c[0] * inten, c[1] * inten, c[2] * inten, rad, grp); }
// additive halo sprites.  tw: twinkle phase (0 = steady)
const GLOWS = [];
function glow(x, y, z, c, size, inten = 1, tw = 0) { GLOWS.push(x + ORG.x, y + ORG.y, z + ORG.z, c[0] * inten, c[1] * inten, c[2] * inten, size, tw); }

// per-frame callbacks, dynamic glow slots, GPU particle list (consumed by the render section)
const LATE = [];                                 // run once the renderer / scene exist
const UPD = [];                                  // per-frame update callbacks (t in [0,12))
// dynamic glow slots
const DG = { n: 0, cap: 4096, pts: null };
function dglow(c, size, inten = 1) { const i = DG.n++; DG.init = DG.init || []; DG.init.push(c[0] * inten, c[1] * inten, c[2] * inten, size); return i; }
function dglowSet(i, x, y, z) { const p = DG.pts.geometry.attributes.position.array; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; }
function dglowCol(i, r, g, b) { const p = DG.pts.geometry.attributes.gcol.array; p[i * 3] = r; p[i * 3 + 1] = g; p[i * 3 + 2] = b; }

const PART = [];
function particle(x, y, z, vx, vy, vz, c, size, period, alpha = 1, spread = 0.3, grow = 1.5) { PART.push(x + ORG.x, y + ORG.y, z + ORG.z, vx, vy, vz, c[0] * alpha, c[1] * alpha, c[2] * alpha, size, period, rnd(), spread, grow); }

// ───────────────────────── palette ─────────────────────────
const P = {
  stone: col('#6f7384'), stoneD: col('#4d5063'), stoneL: col('#8f93a3'), strataA: col('#7a6a66'), strataB: col('#5d5468'), strataC: col('#8a7d70'), strataD: col('#4a4660'),
  earth: col('#5c4636'), root: col('#3e2a1e'), grass: col('#3f6a45'), grassD: col('#2c5038'), moss: col('#4f7a4a'),
  wallGrey: col('#8a8c93'), wallGreyD: col('#676a74'), brick: col('#7d7f88'),
  palRed: col('#b3241c'), palRedD: col('#8a1a16'), palGold: col('#e8a528'), palGoldD: col('#c2801a'), marble: col('#e9e6dc'), marbleD: col('#c9c5b8'), column: col('#c0271d'),
  green: col('#2f8a5a'), jade: col('#2aa67a'), blueTile: col('#2c5fa8'),
  bund: col('#d9b47a'), bundD: col('#b8925a'), bundL: col('#f0d6a0'), copper: col('#3fa07a'),
  glass: col('#1c2740'), glassB: col('#22345c'), steel: col('#9aa6bd'), white: col('#f2f2f0'), black: col('#15151c'),
  wood: col('#6b4a2e'), woodD: col('#4a3220'), bamboo: col('#5f9a3e'), bambooD: col('#3f7a30'), thatch: col('#8a7446'),
  lantern: col('#ff2a14'), warm: col('#ffb45a'), warmW: col('#ffd9a0'), gold: col('#ffc23a'), goldDeep: col('#ff9c1a'), silver: col('#cfe0ff'),
  magenta: col('#ff2bd0'), violet: col('#8a3cff'), cyan: col('#29d8ff'), blueLed: col('#3a7bff'), pink: col('#ff6fb5'), karst: col('#5a6660'), karstD: col('#434f4c'), karstG: col('#3d6a48'),
  water: col('#0d2a4a'), ice: col('#bfe8ff'), snow: col('#e6f0ff'),
};
const WARMS = [col('#ffb14e'), col('#ffc46b'), col('#ffa040'), col('#ffd089')];
const NEON = [col('#ff3355'), col('#ffb300'), col('#33ddff'), col('#ff4fd8'), col('#6cff5a'), col('#8a5cff'), col('#ff7a1a')];
const CLOTH = ['#d64545', '#3a6fd6', '#e8c04a', '#44a86a', '#c85ac8', '#e87a3a', '#f0f0f0', '#5cc8d8', '#8a8a9a', '#e85a8a', '#2f2f3a'].map(col);

// ───────────────────────── voxel shape helpers ─────────────────────────
// filled disc (stack of z-scanlines) – a voxel cylinder
function disc(cx, y0, cz, r, h, vs, c, o) {
  const n = Math.max(1, Math.round(r / vs));
  for (let i = -n; i < n; i++) { const z = (i + 0.5) * vs, hw = Math.sqrt(Math.max(0, r * r - z * z)); const w = Math.max(vs, Math.round(2 * hw / vs) * vs); bb(cx, y0, cz + z, w, h, vs, c, o); }
}
// voxel sphere made of stacked discs; cf(yNorm) -> [colour, opts]
function sphere(cx, cy, cz, r, vs, cf) {
  const n = Math.round(r / vs);
  for (let j = -n; j < n; j++) { const y = (j + 0.5) * vs, rr2 = Math.sqrt(Math.max(0, r * r - y * y)); if (rr2 < vs * 0.4) continue; const [c, o] = cf((j + n) / (2 * n)); disc(cx, cy + y - vs / 2, cz, rr2, vs, vs, c, o); }
}
// stepped Chinese hip roof with upturned corners.  axis 'x' = ridge along x
function hipRoof(cx, y0, cz, w, d, n, c, o = {}) {
  const lh = o.lh || 0.5, step = o.step || 0.5, opt = { m: M.TILE, p1: o.tile || 0.5, p2: 0.35, e: o.e || 0, ec: o.ec };
  let y = y0;
  for (let i = 0; i < n; i++) {
    const ww = w - i * step * 2, dd = d - i * step * 2 * (o.steep || 1); if (ww <= 0.2 || dd <= 0.2) break;
    bb(cx, y, cz, ww, lh, dd, i === 0 && o.eaveCol ? o.eaveCol : c, opt);
    if (i === 0 && o.upturn !== false) { const u = o.up || 0.35, s = o.cs || 0.6; for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb(cx + sx * (ww / 2 - s / 2 + 0.15), y + lh * 0.6, cz + sz * (dd / 2 - s / 2 + 0.15), s, u, s, c, opt); }
    y += lh;
  }
  const rw = Math.max(0.6, w - n * step * 2 + 0.6); bb(cx, y, cz, rw, lh * 0.7, 0.4, o.ridge || c, opt);
  if (o.finial) { bb(cx - rw / 2 + 0.2, y, cz, 0.4, lh * 1.4, 0.5, o.ridge || c, opt); bb(cx + rw / 2 - 0.2, y, cz, 0.4, lh * 1.4, 0.5, o.ridge || c, opt); }
  return y + lh * 0.7;
}
// square pyramid of stacked slabs
function pyramid(cx, y0, cz, w, n, lh, c, o) { for (let i = 0; i < n; i++) { const ww = w * (1 - i / n); if (ww < 0.15) break; bb(cx, y0 + i * lh, cz, ww, lh, ww, c, o); } }
// red lantern (swaying, glowing)
function lantern(x, y, z, s = 0.45, lit = 1, big = false) {
  const ph = rnd();
  bc(x, y, z, s, s * 1.15, s, P.lantern, { e: 2.6 * lit, ec: col('#ff3a12'), m: M.LANTERN, p1: ph, p2: 0.12 });
  bc(x, y + s * 0.72, z, s * 0.55, s * 0.25, s * 0.55, P.gold, { e: 1.2, ec: P.gold, m: M.LANTERN, p1: ph, p2: 0.12 });
  bc(x, y - s * 0.72, z, s * 0.55, s * 0.25, s * 0.55, P.gold, { e: 1.2, ec: P.gold, m: M.LANTERN, p1: ph, p2: 0.12 });
  glow(x, y, z, col('#ff3a1a'), big ? 3.2 : 2.0, 0.55 * lit, ph + 0.01);
}
// lamp post with warm head
function lampPost(x, y, z, h = 2.2, c = P.warm, power = 1) {
  bb(x, y, z, 0.18, h, 0.18, P.black);
  bb(x, y + h, z, 0.42, 0.42, 0.42, c, { e: 3.2 * power, ec: c });
  glow(x, y + h + 0.2, z, c, 3.4, 0.6 * power);
  light(x, y + h * 0.8, z, c, 1.5 * power, 7);
}
// simple trees
function pine(x, y, z, s = 1, c = P.grassD) {
  bb(x, y, z, 0.3 * s, 1.0 * s, 0.3 * s, P.woodD);
  bb(x, y + 0.8 * s, z, 1.6 * s, 0.7 * s, 1.6 * s, jit(c, 0.15)); bb(x, y + 1.5 * s, z, 1.1 * s, 0.7 * s, 1.1 * s, jit(c, 0.15)); bb(x, y + 2.2 * s, z, 0.6 * s, 0.7 * s, 0.6 * s, jit(c, 0.15));
}
function roundTree(x, y, z, s = 1, c = P.grass) {
  bb(x, y, z, 0.3 * s, 1.1 * s, 0.3 * s, P.woodD);
  bb(x, y + 1.0 * s, z, 1.5 * s, 1.1 * s, 1.5 * s, jit(c, 0.15)); bb(x, y + 1.4 * s, z, 1.9 * s, 0.5 * s, 1.0 * s, jit(c, 0.15)); bb(x, y + 1.4 * s, z, 1.0 * s, 0.5 * s, 1.9 * s, jit(c, 0.15)); bb(x, y + 2.1 * s, z, 0.9 * s, 0.4 * s, 0.9 * s, jit(c, 0.15));
}
function bambooStalk(x, y, z, h) {
  const lean = rr(-0.04, 0.04);
  for (let i = 0; i < h; i++) bb(x + lean * i, y + i, z, 0.16, 0.92, 0.16, i % 2 ? P.bamboo : P.bambooD);
  for (let i = 0; i < 4; i++) bb(x + lean * h + rr(-0.5, 0.5), y + h - rr(0.2, 2.2), z + rr(-0.5, 0.5), rr(0.5, 0.9), 0.3, rr(0.5, 0.9), jit(P.bamboo, 0.2));
}
