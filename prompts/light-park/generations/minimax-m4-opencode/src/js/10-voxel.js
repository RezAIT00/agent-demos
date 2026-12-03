// ---------------------------------------------------------------- voxel grid
const GX = 176, GY = 140, GZ = 176, OX = 88, OY = 76, OZ = 88;
const grid = new Uint8Array(GX * GY * GZ);
const inGrid = (x, y, z) => x >= -OX && x < GX - OX && y >= -OY && y < GY - OY && z >= -OZ && z < GZ - OZ;
const gi = (x, y, z) => ((y + OY) * GZ + (z + OZ)) * GX + (x + OX);
function setV(x, y, z, m) {
  x = Math.round(x); y = Math.round(y); z = Math.round(z);
  if (inGrid(x, y, z)) grid[gi(x, y, z)] = m;
}
function getV(x, y, z) { return inGrid(x, y, z) ? grid[gi(x, y, z)] : 0; }
function fillBox(x0, y0, z0, x1, y1, z1, m) {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) setV(x, y, z, m);
}
const gridSolid = (x, y, z) => (inGrid(x, y, z) ? grid[gi(x, y, z)] !== 0 : false);

// ---------------------------------------------------------------- materials
const MATS = [null];
function defMat(hexes, opt = {}) {
  const m = {
    id: MATS.length,
    shades: hexes.map(srgb),
    v: opt.v ?? 0.08,
    em: opt.em || null,
    kind: opt.kind ?? 0,
    pick: opt.pick || null,
  };
  MATS.push(m);
  return m.id;
}

const FACES = [
  [1, 0, 0, 0, 0, 1, 0, 1, 0, 1],
  [-1, 0, 0, 0, 0, 1, 0, 1, 0, 0],
  [0, 1, 0, 1, 0, 0, 0, 0, 1, 1],
  [0, -1, 0, 1, 0, 0, 0, 0, 1, 0],
  [0, 0, 1, 1, 0, 0, 0, 1, 0, 0],
  [0, 0, -1, 1, 0, 0, 0, 1, 0, 1],
];
const AO = [0.40, 0.62, 0.83, 1.0];
const _ao = [0, 0, 0, 0];

function newMeshOut() {
  return {
    pos: new FBuf(1 << 20), nor: new FBuf(1 << 20), col: new FBuf(1 << 20), uv: new FBuf(1 << 19), idx: new IBuf(1 << 20),
    epos: new FBuf(1 << 14), ecol: new FBuf(1 << 14), eon: new FBuf(1 << 13), eki: new FBuf(1 << 13), eidx: new IBuf(1 << 12),
  };
}

function emitVoxel(solid, x, y, z, M, h, h2, O) {
  let cr, cg, cb;
  if (M.em) { cr = M.em[0]; cg = M.em[1]; cb = M.em[2]; }
  else {
    const si = M.pick ? M.pick(x, y, z, h) : (h < 0.55 ? 0 : (h < 0.85 ? 1 : 2));
    const sh = M.shades[si % M.shades.length];
    const j = 1 + (h2 - 0.5) * 2 * M.v;
    cr = sh[0] * j; cg = sh[1] * j; cb = sh[2] * j;
  }
  for (let f = 0; f < 6; f++) {
    const F = FACES[f];
    const nx = F[0], ny = F[1], nz = F[2];
    if (solid(x + nx, y + ny, z + nz)) continue;
    const tux = F[3], tuy = F[4], tuz = F[5], tvx = F[6], tvy = F[7], tvz = F[8];
    const base = M.em ? O.epos.n / 3 : O.pos.n / 3;
    for (let c = 0; c < 4; c++) {
      const su = (c === 1 || c === 2) ? 1 : -1, sv = (c >= 2) ? 1 : -1;
      const px = x + 0.5 + 0.5 * nx + 0.5 * su * tux + 0.5 * sv * tvx;
      const py = y + 0.5 + 0.5 * ny + 0.5 * su * tuy + 0.5 * sv * tvy;
      const pz = z + 0.5 + 0.5 * nz + 0.5 * su * tuz + 0.5 * sv * tvz;
      if (M.em) {
        O.epos.p3(px, py, pz); O.ecol.p3(cr, cg, cb); O.eon.p1(Math.hypot(px, pz)); O.eki.p1(M.kind);
        _ao[c] = 3;
      } else {
        const s1 = solid(x + nx + su * tux, y + ny + su * tuy, z + nz + su * tuz) ? 1 : 0;
        const s2 = solid(x + nx + sv * tvx, y + ny + sv * tvy, z + nz + sv * tvz) ? 1 : 0;
        const sc = solid(x + nx + su * tux + sv * tvx, y + ny + su * tuy + sv * tvy, z + nz + su * tuz + sv * tvz) ? 1 : 0;
        const ai = (s1 && s2) ? 0 : 3 - (s1 + s2 + sc);
        _ao[c] = ai;
        const ao = AO[ai];
        O.pos.p3(px, py, pz); O.nor.p3(nx, ny, nz); O.col.p3(cr * ao, cg * ao, cb * ao); O.uv.p2((su + 1) / 2, (sv + 1) / 2);
      }
    }
    const I = M.em ? O.eidx : O.idx;
    const flip = F[9] === 1;
    if (_ao[0] + _ao[2] >= _ao[1] + _ao[3]) {
      if (!flip) { I.p(base); I.p(base + 1); I.p(base + 2); I.p(base); I.p(base + 2); I.p(base + 3); }
      else { I.p(base); I.p(base + 2); I.p(base + 1); I.p(base); I.p(base + 3); I.p(base + 2); }
    } else {
      if (!flip) { I.p(base + 1); I.p(base + 2); I.p(base + 3); I.p(base + 1); I.p(base + 3); I.p(base); }
      else { I.p(base + 1); I.p(base + 3); I.p(base + 2); I.p(base + 1); I.p(base); I.p(base + 3); }
    }
  }
}

function meshGrid() {
  const O = newMeshOut();
  for (let y = -OY; y < GY - OY; y++)
    for (let z = -OZ; z < GZ - OZ; z++)
      for (let x = -OX; x < GX - OX; x++) {
        const m = grid[gi(x, y, z)];
        if (!m) continue;
        emitVoxel(gridSolid, x, y, z, MATS[m], hash3(x, y, z), hash3(x + 91, y - 37, z + 53), O);
      }
  return O;
}

// small sparse voxel model (islets)
class VoxelModel {
  constructor() { this.map = new Map(); }
  key(x, y, z) { return (x + 512) + (y + 512) * 1024 + (z + 512) * 1048576; }
  set(x, y, z, m) { x = Math.round(x); y = Math.round(y); z = Math.round(z); this.map.set(this.key(x, y, z), m); }
  get(x, y, z) { return this.map.get(this.key(Math.round(x), Math.round(y), Math.round(z))) || 0; }
  solid(x, y, z) { return this.map.has(this.key(x, y, z)); }
  box(x0, y0, z0, x1, y1, z1, m) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, z, m);
  }
  mesh() {
    const O = newMeshOut();
    for (const [k, m] of this.map) {
      const x = (k % 1024) - 512, y = (Math.floor(k / 1024) % 1024) - 512, z = Math.floor(k / 1048576) - 512;
      emitVoxel((a, b, c) => this.solid(a, b, c), x, y, z, MATS[m], hash3(x, y, z), hash3(x + 91, y - 37, z + 53), O);
    }
    return O;
  }
}

// ---------------------------------------------------------------- lit (lambert + baked point light) material
function makeLitMaterial(instanced) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.defines = {};
  if (instanced) m.defines.LIT_INSTANCED = '';
  m.userData.uLightGain = { value: 1 };
  m.userData.uExtraLight = { value: new THREE.Color(0, 0, 0) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWaveR = UNI.uWaveR;
    sh.uniforms.uWaveAmp = UNI.uWaveAmp;
    sh.uniforms.uWaveCol = UNI.uWaveCol;
    sh.uniforms.uLightGain = m.userData.uLightGain;
    sh.uniforms.uExtraLight = m.userData.uExtraLight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aLight;
#ifdef LIT_INSTANCED
attribute vec3 aLightDir;
#endif
uniform float uLightGain;
uniform vec3 uExtraLight;
varying vec3 vLightV;
varying vec2 vFuv;
varying vec3 vTu;
varying vec3 vTv;
varying vec3 vWPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vFuv = uv;
  vec3 btu = abs(normal.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 btv = abs(normal.y) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  #ifdef USE_INSTANCING
    mat3 bim = mat3(instanceMatrix);
    btu = bim * btu; btv = bim * btv;
    vec3 bwn = normalize(bim * normal);
  #else
    vec3 bwn = normal;
  #endif
  vTu = normalize(normalMatrix * btu);
  vTv = normalize(normalMatrix * btv);
  #ifdef LIT_INSTANCED
    vLightV = max(aLight + aLightDir * bwn, vec3(0.0)) + uExtraLight;
    vec4 bwp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  #else
    vLightV = aLight * uLightGain + uExtraLight;
    vec4 bwp = modelMatrix * vec4(transformed, 1.0);
  #endif
  vWPos = bwp.xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uWaveR;
uniform float uWaveAmp;
uniform vec3 uWaveCol;
varying vec3 vLightV;
varying vec2 vFuv;
varying vec3 vTu;
varying vec3 vTv;
varying vec3 vWPos;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 bev = smoothstep(0.30, 0.5, abs(vFuv - 0.5));
  diffuseColor.rgb *= 1.0 - 0.13 * max(bev.x, bev.y);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  {
    vec2 bsf = sign(vFuv - 0.5);
    normal = normalize(normal + (vTu * bsf.x * bev.x + vTv * bsf.y * bev.y) * 0.55);
  }`)
      .replace('#include <opaque_fragment>', `outgoingLight += vLightV * diffuseColor.rgb;
  {
    float bwr = (length(vWPos.xz) - uWaveR) / 2.0;
    float btr = (length(vWPos.xz) - uWaveR + 4.0) / 4.2;
    outgoingLight += uWaveCol * ((exp(-bwr * bwr) + 0.22 * exp(-btr * btr) * step(btr, 0.0)) * uWaveAmp) * (0.3 + diffuseColor.rgb);
  }
#include <opaque_fragment>`);
  };
  return m;
}

const emMat = new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
  vertexColors: true,
  fog: true,
  vertexShader: `
attribute float aOn;
attribute float aKind;
varying vec3 vC;
varying float vOn;
varying float vKind;
#include <common>
#include <fog_pars_vertex>
void main() {
  vC = color; vOn = aOn; vKind = aKind;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
  fragmentShader: `
uniform float uTime;
varying vec3 vC;
varying float vOn;
varying float vKind;
#include <common>
#include <fog_pars_fragment>
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float dt = uTime - (0.12 + vOn / 37.0);
  float on = 0.0;
  if (dt > 0.0) {
    if (dt > 0.36) on = 1.0;
    else on = h1(floor(dt * 24.0) + vOn * 0.37) > 0.52 - 0.5 * dt / 0.36 ? 1.0 : 0.1;
  }
  float base = vKind > 0.5 ? 0.55 : 0.0;
  float pulse = vKind > 0.5 ? 0.82 + 0.18 * sin(uTime * 1.7 + vOn * 0.21) : 1.0;
  gl_FragColor = vec4(vC * (base + (1.0 - base) * on) * pulse, 1.0);
  #include <fog_fragment>
}`,
});

// ---------------------------------------------------------------- static lit geometry registry (voxel mesh + water + haze)
const litRanges = [];
class LitStatic {
  add(pos, nor, gain) { litRanges.push({ pos, nor, gain }); }
  finalize() {
    let n = 0;
    for (const r of litRanges) n += r.pos.length / 3;
    this.n = n;
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n);
    this.nx = new Float32Array(n); this.ny = new Float32Array(n); this.nz = new Float32Array(n);
    this.gain = new Float32Array(n);
    this.acc = new Float32Array(n * 3);
    let o = 0;
    for (const r of litRanges) {
      const c = r.pos.length / 3;
      for (let i = 0; i < c; i++, o++) {
        this.px[o] = r.pos[i * 3]; this.py[o] = r.pos[i * 3 + 1]; this.pz[o] = r.pos[i * 3 + 2];
        this.nx[o] = r.nor[i * 3]; this.ny[o] = r.nor[i * 3 + 1]; this.nz[o] = r.nor[i * 3 + 2];
        this.gain[o] = r.gain;
      }
    }
    const CS = this.CS = 8;
    const cx = Math.ceil(GX / CS), cy = Math.ceil(GY / CS), cz = Math.ceil(GZ / CS);
    const cnt = new Int32Array(cx * cy * cz + 1);
    const cell = (i) => {
      const a = clamp(Math.floor((this.px[i] + OX) / CS), 0, cx - 1);
      const b = clamp(Math.floor((this.py[i] + OY) / CS), 0, cy - 1);
      const c = clamp(Math.floor((this.pz[i] + OZ) / CS), 0, cz - 1);
      return (b * cz + c) * cx + a;
    };
    for (let i = 0; i < n; i++) cnt[cell(i) + 1]++;
    for (let i = 0; i < cnt.length - 1; i++) cnt[i + 1] += cnt[i];
    this.cs = cnt;
    this.ci = new Int32Array(n);
    const fill = cnt.slice(0, cnt.length - 1);
    for (let i = 0; i < n; i++) this.ci[fill[cell(i)]++] = i;
    this.dims = [cx, cy, cz];
  }
  update() {
    const acc = this.acc, n = this.n, px = this.px, py = this.py, pz = this.pz;
    const nx = this.nx, ny = this.ny, nz = this.nz, gain = this.gain;
    acc.fill(0);
    const CS = this.CS, [cx, cy, cz] = this.dims;
    for (let li = 0; li < LN; li++) {
      const o = li * 7;
      const x = LIGHTS[o], y = LIGHTS[o + 1], z = LIGHTS[o + 2];
      const cr = LIGHTS[o + 3], cg = LIGHTS[o + 4], cb = LIGHTS[o + 5], rad = LIGHTS[o + 6];
      const r2 = rad * rad, ir2 = 1 / r2;
      if (rad > 20) {
        for (let v = 0; v < n; v++) {
          const dx = x - px[v], dy = y - py[v], dz = z - pz[v];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= r2) continue;
          const a = 1 - d2 * ir2;
          let ndl = (nx[v] * dx + ny[v] * dy + nz[v] * dz) / (Math.sqrt(d2) + 1e-3);
          if (ndl < 0) ndl = 0;
          const w = a * a * (0.25 + 0.75 * ndl) * gain[v];
          const k = v * 3;
          acc[k] += cr * w; acc[k + 1] += cg * w; acc[k + 2] += cb * w;
        }
      } else {
        const a0 = clamp(Math.floor((x - rad + OX) / CS), 0, cx - 1), a1 = clamp(Math.floor((x + rad + OX) / CS), 0, cx - 1);
        const b0 = clamp(Math.floor((y - rad + OY) / CS), 0, cy - 1), b1 = clamp(Math.floor((y + rad + OY) / CS), 0, cy - 1);
        const c0 = clamp(Math.floor((z - rad + OZ) / CS), 0, cz - 1), c1 = clamp(Math.floor((z + rad + OZ) / CS), 0, cz - 1);
        for (let b = b0; b <= b1; b++) for (let c = c0; c <= c1; c++) {
          const row = (b * cz + c) * cx;
          for (let a = a0; a <= a1; a++) {
            const s = this.cs[row + a], e = this.cs[row + a + 1];
            for (let q = s; q < e; q++) {
              const v = this.ci[q];
              const dx = x - px[v], dy = y - py[v], dz = z - pz[v];
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= r2) continue;
              const aa = 1 - d2 * ir2;
              let ndl = (nx[v] * dx + ny[v] * dy + nz[v] * dz) / (Math.sqrt(d2) + 1e-3);
              if (ndl < 0) ndl = 0;
              const w = aa * aa * (0.25 + 0.75 * ndl) * gain[v];
              const k = v * 3;
              acc[k] += cr * w; acc[k + 1] += cg * w; acc[k + 2] += cb * w;
            }
          }
        }
      }
    }
  }
}
const LIT = new LitStatic();

// ---------------------------------------------------------------- instanced batches
const BOX = new THREE.BoxGeometry(1, 1, 1);
class Batch {
  constructor(geom, cap, lit) {
    const g = geom.clone();
    this.mesh = new THREE.InstancedMesh(g, lit ? makeLitMaterial(true) : new THREE.MeshBasicMaterial({ color: 0xffffff }), cap);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.col = new Float32Array(cap * 3);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(this.col, 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.m = this.mesh.instanceMatrix.array;
    if (lit) {
      this.la = new Float32Array(cap * 3); this.ld = new Float32Array(cap * 3);
      g.setAttribute('aLight', new THREE.InstancedBufferAttribute(this.la, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('aLightDir', new THREE.InstancedBufferAttribute(this.ld, 3).setUsage(THREE.DynamicDrawUsage));
      this.mesh.castShadow = false;
    }
    this.cap = cap; this.n = 0; this.lit = !!lit;
  }
  begin() { this.n = 0; }
  // yaw-rotated box
  add(x, y, z, sx, sy, sz, yaw, r, g, b) {
    if (PASS === 0 || this.n >= this.cap) return;
    const o = this.n * 16, m = this.m, c = Math.cos(yaw), s = Math.sin(yaw);
    m[o] = c * sx; m[o + 1] = 0; m[o + 2] = -s * sx; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = sy; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = s * sz; m[o + 9] = 0; m[o + 10] = c * sz; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    const k = this.n * 3;
    if (this.lit) { this.col[k] = r; this.col[k + 1] = g; this.col[k + 2] = b; this._sh(x, y, z, k); }
    else { this.col[k] = r * EM; this.col[k + 1] = g * EM; this.col[k + 2] = b * EM; }
    this.n++;
  }
  // arbitrary basis: columns A (x axis), B (y axis), C (z axis), each already scaled
  addB(x, y, z, ax, ay, az, bx, by, bz, cx, cy, cz, r, g, b) {
    if (PASS === 0 || this.n >= this.cap) return;
    const o = this.n * 16, m = this.m;
    m[o] = ax; m[o + 1] = ay; m[o + 2] = az; m[o + 3] = 0;
    m[o + 4] = bx; m[o + 5] = by; m[o + 6] = bz; m[o + 7] = 0;
    m[o + 8] = cx; m[o + 9] = cy; m[o + 10] = cz; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    const k = this.n * 3;
    if (this.lit) { this.col[k] = r; this.col[k + 1] = g; this.col[k + 2] = b; this._sh(x, y, z, k); }
    else { this.col[k] = r * EM; this.col[k + 1] = g * EM; this.col[k + 2] = b * EM; }
    this.n++;
  }
  _sh(x, y, z, k) {
    const s = lightSH(x, y, z);
    this.la[k] = s[0]; this.la[k + 1] = s[1]; this.la[k + 2] = s[2];
    this.ld[k] = s[3]; this.ld[k + 1] = s[4]; this.ld[k + 2] = s[5];
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    if (this.lit) {
      this.mesh.geometry.attributes.aLight.needsUpdate = true;
      this.mesh.geometry.attributes.aLightDir.needsUpdate = true;
    }
  }
}
