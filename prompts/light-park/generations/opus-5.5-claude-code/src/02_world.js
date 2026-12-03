
// ============================================================================
//  WORLD LAYOUT, VOXEL TERRAIN, WATER, WATERFALL, SKY
// ============================================================================
const GROUND_Y = 3, WATER_Y = 2.62;
const LAKE = { x: 2, z: 21, a: 25, b: 12.5 };
const HILL = { x: 46, z: -2, r: 19, h: 6 };
const TRAIN = { x: 0, z: -27, a: 30, b: 12 };
const SPRING = { x: -45, z: -7 };
const UPDATERS = [];

function islandF(x, z) {
  const a = Math.atan2(z / 52, x / 64), rr = Math.hypot(x / 64, z / 52);
  const e = 1 + 0.04 * Math.sin(3 * a + 0.7) + 0.025 * Math.sin(5 * a + 2.1) + 0.018 * Math.sin(9 * a + 0.3) + 0.05 * (fbm2(x * 0.07 + 3, z * 0.07 - 7, 3) - 0.5);
  return rr / e;
}
function lakeV(x, z) {
  const v = ((x - LAKE.x) / LAKE.a) ** 2 + ((z - LAKE.z) / LAKE.b) ** 2;
  return v * (1 + 0.12 * (vnoise2(x * 0.16, z * 0.16, 5) - 0.5));
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const u = L2 > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / L2) : 0;
  const qx = ax + dx * u - px, qz = az + dz * u - pz;
  return Math.sqrt(qx * qx + qz * qz);
}
class Poly {
  constructor(pts, closed = false, n = 0, width = 2.6) {
    let P = pts;
    if (n) {
      const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), closed, 'centripetal');
      P = c.getSpacedPoints(n).map(v => [v.x, v.z]);
      if (closed) P.pop();
    }
    this.P = P; this.closed = closed; this.w = width;
    this.m = closed ? P.length : P.length - 1;
    this.cum = [0]; let L = 0;
    for (let i = 0; i < this.m; i++) { const a = P[i], b = P[(i + 1) % P.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); this.cum.push(L); }
    this.L = L;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    this.bb = [x0, x1, z0, z1];
  }
  at(s, out = [0, 0, 0, 0]) {
    const L = this.L;
    s = this.closed ? ((s % L) + L) % L : clamp(s, 0, L);
    let lo = 0, hi = this.m - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.cum[mid] <= s) lo = mid; else hi = mid - 1; }
    const a = this.P[lo], b = this.P[(lo + 1) % this.P.length];
    const sl = this.cum[lo + 1] - this.cum[lo] || 1, u = (s - this.cum[lo]) / sl;
    out[0] = a[0] + (b[0] - a[0]) * u; out[1] = a[1] + (b[1] - a[1]) * u;
    out[2] = (b[0] - a[0]) / sl; out[3] = (b[1] - a[1]) / sl;
    return out;
  }
  dist(x, z) {
    const bb = this.bb, M = 9;
    if (x < bb[0] - M || x > bb[1] + M || z < bb[2] - M || z > bb[3] + M) return 99;
    let best = 1e9; const P = this.P, n = P.length;
    for (let i = 0; i < this.m; i++) { const a = P[i], b = P[(i + 1) % n]; const d = segDist(x, z, a[0], a[1], b[0], b[1]); if (d < best) best = d; }
    return best;
  }
  proj(x, z) {
    let best = 1e9, bs = 0; const P = this.P, n = P.length;
    for (let i = 0; i < this.m; i++) {
      const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
      const u = L2 > 0 ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2) : 0;
      const d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
      if (d < best) { best = d; bs = this.cum[i] + u * Math.sqrt(L2); }
    }
    return bs;
  }
}
const ellipsePts = (cx, cz, a, b, n, ph = 0) => Array.from({ length: n }, (_, i) => { const t = ph + i / n * TAU; return [cx + a * Math.cos(t), cz + b * Math.sin(t)]; });

const PROM = new Poly(ellipsePts(2, 21, 31, 17, 160), true, 0, 3.2);
const STREAM = new Poly([[-45, -6], [-41, 0], [-37, 5], [-33, 9], [-29, 13], [-25, 17], [-20, 21]], false, 70, 2.4);
const CHANNEL = new Poly([[24, 25], [30, 29], [35, 33], [40, 37], [45, 41], [50, 45], [56, 50], [62, 55]], false, 90, 2.8);
const TUN = { ax: -50, az: 15, bx: -30, bz: 36 };
const TUNNEL_P = new Poly([[-54, 11], [-50, 15], [-30, 36], [-23, 31]], false, 0, 3.4);
const P_WEST = new Poly([[-50, 15], [-51, 6], [-49, -4], [-44, -12], [-38, -12], [-34, -11]], false, 50, 2.4);
const P_NW = new Poly([[-25, 12], [-18, 4], [-11, -1], [-7, -2]], false, 30, 2.4);
const P_WHEEL = new Poly([[-5, -8], [-10, -16], [-14, -23], [-17, -27]], false, 30, 2.4);
const P_CAROUSEL = new Poly([[5, -8], [9, -15], [11, -20]], false, 20, 2.4);
const P_HILL = new Poly([[8, -1], [16, -3], [24, -6], [31, -8], [37, -6], [42, -2], [46, 1], [50, -3], [47, -8], [41, -7]], false, 90, 2.2);
const P_EAST = new Poly([[33, 21], [37, 15], [39, 8], [40, 2]], false, 30, 2.2);
const P_NORTH = new Poly([[-21, -29], [-27, -26], [-32, -21], [-35, -15], [-35, -11]], false, 40, 2.2);
const TRACK = new Poly(ellipsePts(TRAIN.x, TRAIN.z, TRAIN.a, TRAIN.b, 200), true, 0, 1.6);
const PATHS = [PROM, TUNNEL_P, P_WEST, P_NW, P_WHEEL, P_CAROUSEL, P_HILL, P_EAST, P_NORTH];
function pathDist(x, z, except = null) {
  let d = 99;
  for (const p of PATHS) { if (p === except) continue; const q = p.dist(x, z) - p.w / 2; if (q < d) d = q; }
  return d;
}

// ---------------------------------------------------------------- terrain columns
const GX0 = -76, GZ0 = -64, GNX = 152, GNZ = 128;
const NOCOL = -9999;
const T_TOP = new Int16Array(GNX * GNZ).fill(NOCOL), T_BOT = new Int16Array(GNX * GNZ), T_MAT = new Uint8Array(GNX * GNZ), T_WATER = new Uint8Array(GNX * GNZ);
const M_GRASS = 1, M_PATH = 2, M_PLAZA = 3, M_BED = 4, M_ROCK = 5, M_GRAVEL = 6, M_PLAZA2 = 7;
const SPIKES = [];
for (let i = 0; i < 200 && SPIKES.length < 30; i++) {
  const x = rnd(-60, 60), z = rnd(-48, 48);
  if (islandF(x, z) > 0.78) continue;
  SPIKES.push({ x, z, r: rnd(2.5, 6.5), L: rnd(6, 22) });
}
SPIKES.push({ x: 4, z: 3, r: 17, L: 15 }, { x: -9, z: 8, r: 7, L: 24 }, { x: 14, z: -10, r: 6, L: 20 });

for (let j = 0; j < GNZ; j++) for (let i = 0; i < GNX; i++) {
  const x = GX0 + i + 0.5, z = GZ0 + j + 0.5;
  const f = islandF(x, z); if (f >= 1) continue;
  const k = j * GNX + i;
  let top = GROUND_Y, mat = M_GRASS;
  const pd = pathDist(x, z);
  const dT = Math.hypot(x - TOWER_X, z - TOWER_Z);
  const dH = Math.hypot(x - HILL.x, z - HILL.z);
  const lv = lakeV(x, z);
  const trackD = TRACK.dist(x, z);
  if (dH < HILL.r) { const q = 1 - dH / HILL.r; top = GROUND_Y + Math.round(HILL.h * q * q * (3 - 2 * q)); }
  else if (pd > 3 && lv > 1.7 && dT > 12 && trackD > 3 && f < 0.86 && fbm2(x * 0.09 + 5, z * 0.09 + 1) > 0.6) top = GROUND_Y + 1;
  const dS = Math.hypot(x - (SPRING.x - 1.5), z - (SPRING.z - 1.5));
  if (dS < 3.6) { top = Math.max(top, GROUND_Y + 1 + Math.round(2.4 * (1 - dS / 3.6) + vnoise2(x * 0.9, z * 0.9) * 1.2)); mat = M_ROCK; }
  if (pd <= 0) { mat = M_PATH; if (dH >= HILL.r - 1) top = GROUND_Y; }
  if (trackD < 0.95) { mat = M_GRAVEL; top = GROUND_Y; }
  if (dT < 9) { mat = dT < 4.4 ? M_PLAZA2 : M_PLAZA; top = dT < 4.4 ? GROUND_Y + 1 : GROUND_Y; }
  if (z > 38.6 && z < 44.6 && x > -19 && x < 17) { mat = M_PATH; top = GROUND_Y; }
  let water = 0;
  if (lv < 1) { water = 1; top = lv < 0.5 ? GROUND_Y - 3 : GROUND_Y - 2; mat = M_BED; }
  else if (STREAM.dist(x, z) < 1.25) { water = 2; top = GROUND_Y - 2; mat = M_BED; }
  else if (CHANNEL.dist(x, z) < 1.5) { water = 3; top = GROUND_Y - 2; mat = M_BED; }
  if (!water && f > 0.93 && pd > 1 && trackD > 2 && vnoise2(x * 0.5, z * 0.5, 3) > 0.68) { top += 1; mat = M_ROCK; }
  const s = 1 - f;
  let depth = 3 + 28 * Math.pow(s, 0.8) + 7 * (fbm2(x * 0.11 + 11, z * 0.11 + 5, 3) - 0.5) * Math.min(1, s * 3);
  for (const sp of SPIKES) { const d = Math.hypot(x - sp.x, z - sp.z); if (d < sp.r) depth += sp.L * Math.pow(1 - d / sp.r, 1.5); }
  T_TOP[k] = top; T_BOT[k] = Math.min(top - 2, Math.round(GROUND_Y - depth)); T_MAT[k] = mat; T_WATER[k] = water;
}
function colIdx(x, z) { const i = Math.floor(x) - GX0, j = Math.floor(z) - GZ0; if (i < 0 || j < 0 || i >= GNX || j >= GNZ) return -1; return j * GNX + i; }
function topAt(x, z) { const k = colIdx(x, z); return k < 0 || T_TOP[k] === NOCOL ? -999 : T_TOP[k]; }
function isWater(x, z) { const k = colIdx(x, z); return k >= 0 && T_WATER[k] > 0; }
function isLand(x, z) { const k = colIdx(x, z); return k >= 0 && T_TOP[k] !== NOCOL && !T_WATER[k]; }

// ---------------------------------------------------------------- voxel mesher (column based, per-vertex AO)
const VFACES = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
const AOB = [0.36, 0.58, 0.79, 1.0];
function buildVoxelMesh(nx, nz, TOP, BOT, colorFn, ox, oz) {
  const pos = [], nor = [], col = [], emi = [], idx = [];
  const solid = (i, y, j) => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
    const t = TOP[j * nx + i]; if (t === NOCOL) return false;
    return y >= BOT[j * nx + i] && y < t;
  };
  const d = [0, 0, 0], e = [0, 0, 0], b = [0, 0, 0, 0];
  function emit(i, y, j, fi, isTop) {
    const F = VFACES[fi], n = F.n;
    const c = colorFn(i, y, j, isTop, fi);
    const oi = i + n[0], oy = y + n[1], oj = j + n[2];
    const ax = n[0] !== 0 ? 0 : n[1] !== 0 ? 1 : 2;
    const t1 = ax === 0 ? 1 : 0, t2 = ax === 2 ? 1 : 2;
    const base = pos.length / 3;
    for (let v = 0; v < 4; v++) {
      const cc = F.c[v];
      d[0] = d[1] = d[2] = 0; e[0] = e[1] = e[2] = 0;
      d[t1] = cc[t1] ? 1 : -1; e[t2] = cc[t2] ? 1 : -1;
      const s1 = solid(oi + d[0], oy + d[1], oj + d[2]) ? 1 : 0;
      const s2 = solid(oi + e[0], oy + e[1], oj + e[2]) ? 1 : 0;
      const cr = solid(oi + d[0] + e[0], oy + d[1] + e[1], oj + d[2] + e[2]) ? 1 : 0;
      const ao = (s1 && s2) ? 0 : 3 - (s1 + s2 + cr);
      const br = AOB[ao]; b[v] = br;
      pos.push(ox + i + cc[0], y + cc[1], oz + j + cc[2]);
      nor.push(n[0], n[1], n[2]);
      col.push(c[0] * br, c[1] * br, c[2] * br);
      emi.push(c[3] || 0, c[4] || 0, c[5] || 0);
    }
    if (b[0] + b[2] < b[1] + b[3]) idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const NB = [[1, 0, 0], [-1, 0, 1], [0, 1, 4], [0, -1, 5]];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const t = TOP[j * nx + i]; if (t === NOCOL) continue;
    const bt = BOT[j * nx + i];
    emit(i, t - 1, j, 2, true);
    emit(i, bt, j, 3, false);
    for (const [di, dj, f] of NB) {
      const ni = i + di, nj = j + dj;
      let nt = NOCOL, nb = 0;
      if (ni >= 0 && nj >= 0 && ni < nx && nj < nz) { nt = TOP[nj * nx + ni]; nb = BOT[nj * nx + ni]; }
      for (let y = bt; y < t; y++) {
        if (nt !== NOCOL && y >= nb && y < nt) continue;
        emit(i, y, j, f, false);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aEmis', new THREE.Float32BufferAttribute(emi, 3));
  g.setIndex(new THREE.Uint32BufferAttribute(new Uint32Array(idx), 1));
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- terrain colours
const C_GRASS = [0.036, 0.088, 0.024], C_GRASS2 = [0.05, 0.105, 0.03], C_GRASS3 = [0.03, 0.07, 0.03];
const C_PATH = [0.30, 0.258, 0.215], C_PLAZA = [0.34, 0.32, 0.37], C_PLAZA2 = [0.42, 0.40, 0.46];
const C_BED = [0.02, 0.028, 0.034], C_ROCK = [0.16, 0.155, 0.17], C_GRAVEL = [0.1, 0.09, 0.088];
const C_SOIL = [0.085, 0.048, 0.026];
const STRATA = [[0.13, 0.072, 0.038], [0.165, 0.08, 0.044], [0.15, 0.142, 0.158], [0.072, 0.072, 0.092], [0.11, 0.1, 0.12], [0.12, 0.085, 0.06]];
const CRYSTALS = [[0.1, 0.85, 1.3], [0.6, 0.25, 1.5], [1.35, 0.2, 0.85], [0.2, 1.2, 0.7]];
function strataColor(wx, y, wz, top, out) {
  const h = ih3(wx, y, wz), jit = 0.86 + 0.28 * h;
  const d = top - 1 - y;
  let c;
  out[3] = out[4] = out[5] = 0;
  if (d <= 2) c = C_SOIL;
  else {
    const v = vnoise3(wx * 0.14, y * 0.22, wz * 0.14);
    if (Math.abs(v - 0.5) < 0.032) {
      const ci = Math.floor(vnoise3(wx * 0.035 + 9, y * 0.04, wz * 0.035) * 4.999);
      const cc = CRYSTALS[clamp(ci, 0, 3)];
      out[0] = 0.25; out[1] = 0.26; out[2] = 0.35; out[3] = cc[0]; out[4] = cc[1]; out[5] = cc[2];
      return out;
    }
    const band = Math.floor((y + 3.5 * fbm2(wx * 0.08, wz * 0.08, 2)) / 2.4);
    let bi = ((band % 6) + 6) % 6;
    if (y < -14 && h < 0.6) bi = 2 + (bi % 3);
    c = STRATA[bi];
  }
  out[0] = c[0] * jit; out[1] = c[1] * jit; out[2] = c[2] * jit;
  return out;
}
const _tc = [0, 0, 0, 0, 0, 0];
function islandColor(i, y, j, isTop, fi) {
  const k = j * GNX + i, top = T_TOP[k], mat = T_MAT[k];
  const wx = GX0 + i, wz = GZ0 + j;
  if (y === top - 1 && (isTop || mat === M_GRASS || mat === M_PATH || mat === M_PLAZA || mat === M_PLAZA2)) {
    const h = ih3(wx, y, wz), jit = 0.86 + 0.28 * h;
    let c;
    switch (mat) {
      case M_GRASS: c = h > 0.88 ? C_GRASS2 : h < 0.12 ? C_GRASS3 : C_GRASS; break;
      case M_PATH: c = C_PATH; break;
      case M_PLAZA: c = ((wx + wz) & 1) ? C_PLAZA : [C_PLAZA[0] * 0.85, C_PLAZA[1] * 0.85, C_PLAZA[2] * 0.9]; break;
      case M_PLAZA2: c = C_PLAZA2; break;
      case M_BED: c = C_BED; break;
      case M_ROCK: c = C_ROCK; break;
      default: c = C_GRAVEL;
    }
    const sideDark = isTop ? 1 : 0.8;
    _tc[0] = c[0] * jit * sideDark; _tc[1] = c[1] * jit * sideDark; _tc[2] = c[2] * jit * sideDark; _tc[3] = _tc[4] = _tc[5] = 0;
    return _tc;
  }
  if (mat === M_ROCK && y >= top - 3) { const h = ih3(wx, y, wz) * 0.3 + 0.85; _tc[0] = C_ROCK[0] * h; _tc[1] = C_ROCK[1] * h; _tc[2] = C_ROCK[2] * h; _tc[3] = _tc[4] = _tc[5] = 0; return _tc; }
  if (mat === M_BED) { _tc[0] = C_BED[0]; _tc[1] = C_BED[1]; _tc[2] = C_BED[2]; _tc[3] = _tc[4] = _tc[5] = 0; return _tc; }
  return strataColor(wx, y, wz, top, _tc);
}
const matTerrain = stdMat({ vertexColors: true, roughness: 0.92 }, true);
const terrainGeo = buildVoxelMesh(GNX, GNZ, T_TOP, T_BOT, islandColor, GX0, GZ0);
const terrain = new THREE.Mesh(terrainGeo, matTerrain);
terrain.castShadow = true; terrain.receiveShadow = true;
scene.add(terrain);

// ---------------------------------------------------------------- water (planar mirror)
const WATER_SHADER = {
  name: 'LakeMirror',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: { value: 0 },
    uJets: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) },
    uWakes: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix; attribute vec3 aFlow;
    varying vec4 vUv; varying vec3 vWp; varying vec3 vFlow;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4( position, 1.0 );
      vWp = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
      vFlow = aFlow;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 color; uniform sampler2D tDiffuse; uniform float uTime; uniform vec4 uJets[ 14 ]; uniform vec4 uWakes[ 10 ];
    varying vec4 vUv; varying vec3 vWp; varying vec3 vFlow;
    #include <logdepthbuf_pars_fragment>
    float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
    float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
    void main() {
      #include <logdepthbuf_fragment>
      vec2 p = vWp.xz;
      vec2 d = 0.0016 * vec2( sin( p.x * 0.9 + uTime * 0.8 + sin( p.y * 0.7 ) ), sin( p.y * 1.1 - uTime * 0.6 + sin( p.x * 0.5 ) ) );
      if ( vFlow.z > 0.0 ) {
        vec2 fd = normalize( vFlow.xy + 1e-5 );
        vec2 q = vec2( dot( p, fd ), dot( p, vec2( -fd.y, fd.x ) ) );
        float n1 = vn( vec2( q.x * 1.2 - uTime * 3.2 * vFlow.z, q.y * 2.4 ) );
        float n2 = vn( vec2( q.x * 2.6 - uTime * 4.4 * vFlow.z, q.y * 4.0 + 3.0 ) );
        d += ( vec2( n1, n2 ) - 0.5 ) * 0.035 * vFlow.z;
      }
      for ( int i = 0; i < 14; i ++ ) {
        vec4 J = uJets[ i ]; if ( J.z <= 0.0 ) continue;
        vec2 v = p - J.xy; float r = length( v ) + 1e-4;
        d += ( v / r ) * sin( r * 4.0 - uTime * 9.0 + J.w ) * exp( -r * 0.33 ) * J.z * 0.018;
      }
      for ( int i = 0; i < 10; i ++ ) {
        vec4 K = uWakes[ i ]; if ( K.z <= 0.0 ) continue;
        vec2 v = p - K.xy; float r = length( v ) + 1e-4;
        d += ( v / r ) * sin( r * 6.0 - uTime * 6.0 + K.w ) * exp( -r * 0.7 ) * K.z * 0.01;
      }
      vec4 uv = vUv; uv.xy += d * uv.w;
      vec3 refl = texture2DProj( tDiffuse, uv ).rgb;
      vec3 V = normalize( cameraPosition - vWp );
      float fr = 0.3 + 0.7 * pow( 1.0 - clamp( V.y, 0.0, 1.0 ), 4.0 );
      vec3 col = vec3( 0.003, 0.005, 0.012 ) + refl * color * mix( 0.6, 0.94, fr );
      gl_FragColor = vec4( col, 1.0 );
    }`,
};
function buildWaterGeo() {
  const pos = [], flow = [], idx = [];
  const tmp = [0, 0, 0, 0];
  for (let j = 0; j < GNZ; j++) for (let i = 0; i < GNX; i++) {
    const k = j * GNX + i; const w = T_WATER[k]; if (!w) continue;
    const x0 = GX0 + i - 0.04, x1 = GX0 + i + 1.04, z0 = GZ0 + j - 0.04, z1 = GZ0 + j + 1.04;
    const base = pos.length / 3;
    // local plane coords: (x, -z, 0) ; mesh rotated -PI/2 about X
    pos.push(x0, -z0, 0, x1, -z0, 0, x1, -z1, 0, x0, -z1, 0);
    let fx = 0, fz = 0, fa = 0;
    if (w > 1) {
      const P = w === 2 ? STREAM : CHANNEL;
      P.at(P.proj(GX0 + i + 0.5, GZ0 + j + 0.5), tmp); fx = tmp[2]; fz = tmp[3]; fa = w === 2 ? 0.8 : 1.3;
    }
    for (let v = 0; v < 4; v++) flow.push(fx, fz, fa);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
const water = new Reflector(buildWaterGeo(), { textureWidth: BW, textureHeight: BH, clipBias: 0.003, color: 0xffffff, multisample: 4, shader: WATER_SHADER });
water.rotation.x = -Math.PI / 2;
water.position.y = WATER_Y;
scene.add(water);
const WU = water.material.uniforms;

// ---------------------------------------------------------------- waterfall
const WF = (() => {
  const a = [0, 0, 0, 0]; let prev = null;
  for (let s = 0; s < CHANNEL.L; s += 0.2) {
    CHANNEL.at(s, a);
    if (topAt(a[0], a[1]) === -999) break;
    prev = [a[0], a[1], a[2], a[3]];
  }
  return { x: prev[0], z: prev[1], dx: prev[2], dz: prev[3] };
})();
const WF_DROP = 52;
const wfGeo = (() => {
  const NU = 14, NV = 70, pos = [], uv = [], idx = [];
  const px = -WF.dz, pz = WF.dx;
  for (let iv = 0; iv <= NV; iv++) {
    const v = iv / NV;
    const horiz = -0.7 + 8.5 * v - 2.0 * v * v;
    const drop = WF_DROP * v * v + 0.6 * v;
    for (let iu = 0; iu <= NU; iu++) {
      const u = iu / NU * 2 - 1;
      const hw = 3.3 * (1 + 0.7 * v) + 0.35 * Math.sin(v * 9 + u * 3);
      // bowed outward so the curtain has body from any viewing angle
      const bow = Math.cos(u * Math.PI / 2) * hw * (0.55 + 0.35 * v);
      pos.push(WF.x + WF.dx * (horiz + bow) + px * u * hw, WATER_Y + 0.03 - drop, WF.z + WF.dz * (horiz + bow) + pz * u * hw);
      uv.push(u, v);
    }
  }
  for (let iv = 0; iv < NV; iv++) for (let iu = 0; iu < NU; iu++) {
    const a = iv * (NU + 1) + iu, b = a + 1, c = a + NU + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
})();
const wfMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uOn: { value: 0 }, uHue: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
  fragmentShader: /* glsl */`
    uniform float uTime; uniform float uOn; uniform float uHue; varying vec2 vUv;
    float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
    float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
    vec3 hue( float h ) { vec3 c = clamp( abs( mod( h * 6.0 + vec3( 0.0, 4.0, 2.0 ), 6.0 ) - 3.0 ) - 1.0, 0.0, 1.0 ); return pow( c, vec3( 2.2 ) ); }
    void main() {
      float u = vUv.x, v = vUv.y;
      float s1 = vn( vec2( u * 7.0, v * 5.0 - uTime * 2.4 ) );
      float s2 = vn( vec2( u * 19.0 + 4.0, v * 13.0 - uTime * 3.9 ) );
      float st = smoothstep( 0.2, 0.95, s1 * 0.6 + s2 * 0.4 );
      float edge = 1.0 - smoothstep( 0.55, 1.0, abs( u ) );
      float fade = ( 1.0 - smoothstep( 0.5, 1.0, v ) ) * smoothstep( 0.0, 0.02, v );
      vec3 hc = hue( uHue + v * 0.55 - u * 0.04 );
      vec3 moon = vec3( 0.05, 0.065, 0.11 ) * ( 0.4 + 1.2 * st );
      vec3 c = moon + hc * uOn * ( 0.3 + 1.25 * st );
      gl_FragColor = vec4( c * edge * fade, 1.0 );
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
});
const waterfall = new THREE.Mesh(wfGeo, wfMat); waterfall.renderOrder = 7; scene.add(waterfall);
UPDATERS.push((t) => {
  const on = onAt(t, WF.x, WF.z, 3.3);
  const hue = fract(t * 0.11 + 0.55);
  wfMat.uniforms.uOn.value = on; wfMat.uniforms.uHue.value = hue;
  const c = hueRGB(hue + 0.15, 1, 1);
  const lx = WF.x + WF.dx * 5, lz = WF.z + WF.dz * 5;
  setPL(10, lx, -10, lz, c, 2600 * on, 40);
  LM.add(WF.x, WF.z, 6, c[0] * 1.6 * on, c[1] * 1.6 * on, c[2] * 1.6 * on, 1.5);
  // spray at the lip and glowing mist below
  for (let i = 0; i < 46; i++) {
    const ph = fract(t * 0.55 + i * 0.6180339);
    const u = (hash1(i * 3.1) * 2 - 1);
    const v = 0.06 + ph * 0.94;
    const horiz = -0.7 + 8.5 * v - 2.0 * v * v, drop = WF_DROP * v * v;
    const hw = 3.3 * (1 + 0.7 * v);
    const x = WF.x + WF.dx * horiz - WF.dz * u * hw, z = WF.z + WF.dz * horiz + WF.dx * u * hw;
    const hc = hueRGB(hue + v * 0.55, 1, 1);
    const b = (0.25 + on * 1.4) * (1 - v * 0.6);
    SPR_SPARK.add(x + Math.sin(i * 7.1 + t * 2) * 0.3, WATER_Y - drop + 0.2, z + Math.cos(i * 5.3) * 0.3, 0.42, 0.5 * (hc[0] * on + 0.12), 0.5 * (hc[1] * on + 0.14), 0.5 * (hc[2] * on + 0.22), b);
  }
  const mx = WF.x + WF.dx * 6.8, mz = WF.z + WF.dz * 6.8, my = WATER_Y - WF_DROP + 2;
  for (let i = 0; i < 34; i++) {
    const ph = fract(t * 0.09 + i * 0.37);
    const ang = i * 2.39996, rr = 1.5 + ph * 9 + hash1(i) * 3;
    const hc = hueRGB(hue + 0.45 + hash1(i * 2) * 0.2, 0.8, 1);
    const a = Math.sin(ph * Math.PI) * (0.04 + 0.45 * on);
    SPR_GLOW.add(mx + Math.cos(ang) * rr, my - ph * 6 + Math.sin(i) * 2, mz + Math.sin(ang) * rr, 4 + ph * 6, hc[0] * 0.3 + 0.015, hc[1] * 0.3 + 0.02, hc[2] * 0.3 + 0.04, a * 0.8);
  }
  SPR_GLOW.add(mx, my - 1, mz, 11, c[0] * 0.2 + 0.01, c[1] * 0.2 + 0.01, c[2] * 0.2 + 0.03, 0.03 + 0.5 * on);
});

// ---------------------------------------------------------------- sky, moon, stars, moonlight
const skyGroup = new THREE.Group(); scene.add(skyGroup);
const MOON_DIR = new THREE.Vector3(-0.17, -0.12, -0.98).normalize();
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uMoon: { value: MOON_DIR } },
  vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
  fragmentShader: /* glsl */`
    uniform vec3 uMoon; varying vec3 vDir;
    void main(){
      vec3 d = normalize( vDir ); float e = d.y;
      vec3 zen = vec3( 0.0025, 0.003, 0.02 ), band = vec3( 0.02, 0.016, 0.07 ), nad = vec3( 0.002, 0.003, 0.014 );
      float b = exp( -abs( e + 0.1 ) * 5.0 );
      vec3 c = mix( e > -0.1 ? zen : nad, band, b );
      c += vec3( 0.008, 0.005, 0.018 ) * exp( -abs( e + 0.45 ) * 3.0 );
      float m = max( dot( d, normalize( uMoon ) ), 0.0 );
      c += vec3( 0.03, 0.035, 0.07 ) * pow( m, 80.0 ) + vec3( 0.01, 0.012, 0.028 ) * pow( m, 8.0 );
      gl_FragColor = vec4( c, 1.0 );
    }`,
  side: THREE.BackSide, depthWrite: false, fog: false,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), skyMat); skyDome.renderOrder = -10; skyDome.frustumCulled = false;
skyGroup.add(skyDome);
// stars
const starGeo = (() => {
  const N = 4200, pos = new Float32Array(N * 3), data = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    let x, y, z, l;
    do { x = rnd(-1, 1); y = rnd(-1, 1); z = rnd(-1, 1); l = Math.hypot(x, y, z); } while (l > 1 || l < 0.1);
    pos[i * 3] = x / l * 2500; pos[i * 3 + 1] = y / l * 2500; pos[i * 3 + 2] = z / l * 2500;
    data[i * 2] = Math.pow(rnd(), 3.2); data[i * 2 + 1] = rnd(0, TAU);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aData', new THREE.BufferAttribute(data, 2));
  return g;
})();
const starMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uPx: { value: SS } },
  vertexShader: /* glsl */`
    attribute vec2 aData; uniform float uTime; uniform float uPx; varying float vB;
    void main(){
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      float tw = 0.7 + 0.3 * sin( uTime * ( 1.5 + aData.y ) + aData.y * 7.0 );
      vB = ( 0.25 + 2.6 * aData.x ) * tw;
      gl_PointSize = uPx * ( 1.1 + 2.2 * aData.x );
    }`,
  fragmentShader: /* glsl */`
    varying float vB;
    void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot( c, c ) * 4.0; float f = exp( -d * 3.0 );
      gl_FragColor = vec4( vec3( 0.75, 0.8, 1.0 ) * vB * f, 1.0 ); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
});
const stars = new THREE.Points(starGeo, starMat); stars.frustumCulled = false; stars.renderOrder = -9; skyGroup.add(stars);
// moon (procedural texture)
const moonTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  const mr = mulberry32(99);
  const grd = g.createRadialGradient(256, 256, 10, 256, 256, 250);
  grd.addColorStop(0, '#f4f1e8'); grd.addColorStop(0.85, '#e0dccf'); grd.addColorStop(1, '#bdb8ae');
  g.fillStyle = grd; g.beginPath(); g.arc(256, 256, 248, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(256, 256, 248, 0, TAU); g.clip();
  // maria
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(120,120,128,${0.18 + mr() * 0.18})`; g.beginPath(); g.ellipse(120 + mr() * 270, 110 + mr() * 270, 40 + mr() * 70, 30 + mr() * 60, mr() * 3, 0, TAU); g.fill(); }
  for (let i = 0; i < 70; i++) {
    const x = mr() * 512, y = mr() * 512, r = 3 + Math.pow(mr(), 2.5) * 28;
    g.fillStyle = `rgba(90,90,96,${0.15 + mr() * 0.2})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = `rgba(255,255,250,${0.12 + mr() * 0.12})`; g.lineWidth = Math.max(1, r * 0.18); g.beginPath(); g.arc(x - r * 0.1, y - r * 0.1, r, 0, TAU); g.stroke();
  }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, fog: false, depthWrite: false, color: new THREE.Color(1.05, 1.08, 1.15) }));
moon.renderOrder = -8; moon.frustumCulled = false; skyGroup.add(moon);
const MOON_DIST = 2200, MOON_SIZE = 2 * MOON_DIST * Math.tan(THREE.MathUtils.degToRad(1.75));
moon.position.copy(MOON_DIR).multiplyScalar(MOON_DIST); moon.scale.setScalar(MOON_SIZE);
const moonHalo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
  fragmentShader: /* glsl */`varying vec2 vUv; void main(){ float d = length( vUv ); float f = exp( -d * 7.0 ) * 0.22 + exp( -d * 2.4 ) * 0.05; gl_FragColor = vec4( vec3( 0.45, 0.55, 0.9 ) * f * ( 1.0 - smoothstep( 0.8, 1.0, d ) ), 1.0 ); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
}));
moonHalo.renderOrder = -8.5; moonHalo.frustumCulled = false; skyGroup.add(moonHalo);
moonHalo.position.copy(MOON_DIR).multiplyScalar(MOON_DIST * 1.01); moonHalo.scale.setScalar(MOON_SIZE * 9);

const MOONLIGHT_DIR = new THREE.Vector3(MOON_DIR.x, 0.62, MOON_DIR.z).normalize();
const moonLight = new THREE.DirectionalLight(new THREE.Color(0.55, 0.68, 1.0), 1.7);
moonLight.position.copy(MOONLIGHT_DIR).multiplyScalar(160);
moonLight.target.position.set(0, 0, 0);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(4096, 4096);
Object.assign(moonLight.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 20, far: 340 });
moonLight.shadow.bias = -0.0004; moonLight.shadow.normalBias = 0.04; moonLight.shadow.radius = 2;
scene.add(moonLight, moonLight.target);
const hemi = new THREE.HemisphereLight(new THREE.Color(0.16, 0.19, 0.42), new THREE.Color(0.025, 0.02, 0.04), 0.75);
scene.add(hemi);

// ---------------------------------------------------------------- haze slabs (air glow from the light map)
const hazeMat = (dens) => new THREE.ShaderMaterial({
  uniforms: { uLmTex: U.uLmTex, uLmMin: U.uLmMin, uLmInv: U.uLmInv, uTime: U.uTime, uD: { value: dens } },
  vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uLmTex; uniform vec2 uLmMin; uniform float uLmInv; uniform float uTime; uniform float uD; varying vec3 vW;
    float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
    float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
    void main(){
      vec3 l = texture2D( uLmTex, ( vW.xz - uLmMin ) * uLmInv ).rgb;
      float n = 0.55 + 0.45 * vn( vW.xz * 0.08 + vec2( uTime * 0.15, -uTime * 0.07 ) + vW.y );
      gl_FragColor = vec4( min( l, vec3( 6.0 ) ) * uD * n, 1.0 );
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
});
for (const [y, d] of [[4.6, 0.009], [6.4, 0.0075], [8.6, 0.006], [11.5, 0.0045], [15.5, 0.003]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(232, 232), hazeMat(d));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 6; scene.add(m);
}

// ---------------------------------------------------------------- the switch-on wave
const waveMat = new THREE.ShaderMaterial({
  uniforms: { uI: { value: 0 }, uC: { value: new THREE.Color(0.35, 0.75, 1.5) } },
  vertexShader: /* glsl */`varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){ vY = position.y; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( -mv.xyz ); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: /* glsl */`uniform float uI; uniform vec3 uC; varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){ float prof = exp( -vY * 3.2 ) * smoothstep( 0.0, 0.04, vY ); float e = 0.3 + 0.7 * pow( 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ), 1.5 );
      gl_FragColor = vec4( uC * uI * prof * e, 1.0 ); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
});
const waveMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 200, 1, true).translate(0, 0.5, 0), waveMat);
waveMesh.frustumCulled = false; waveMesh.renderOrder = 9; scene.add(waveMesh);
UPDATERS.push((t) => {
  const R = waveR(t);
  const k = R > 0 ? (1 - smooth(50, 88, R)) * smooth(0, 3, R) : 0;
  waveMesh.visible = k > 0.001;
  waveMesh.position.set(TOWER_X, 1.2, TOWER_Z);
  waveMesh.scale.set(Math.max(R, 0.1), 11, Math.max(R, 0.1));
  waveMat.uniforms.uI.value = 2.8 * k;
  const wc = hueRGB(0.5 + R * 0.004, 0.75, 1);
  waveMat.uniforms.uC.value.setRGB(wc[0] * 1.3, wc[1] * 1.3, wc[2] * 1.3);
  if (k > 0.001) LM.add(TOWER_X, TOWER_Z, R, 2.6 * k * wc[0], 2.6 * k * wc[1], 2.6 * k * wc[2], 3.5, 3.2);
});
