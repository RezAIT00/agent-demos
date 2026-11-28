// D2 asteroid belt. Deterministic virtual field: rocks come from hashed 3D cells around the camera (instanced, 4 lumpy variants, lit with the real star),
// plus a far "dust band" impostor that fades out when you are inside. belt.nearby(pos, r) -> [{ pos:Vector3(univ), radius, id }] for collisions/mining.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAYER_FAR_ONLY, SHARED_GLSL } from '../core/engine.js';
import { Rng, hash32 } from '../core/rng.js';
import { NOISE_GLSL } from './glsl.js';
import { skyInfo, irradianceAt, toView } from './state.js';

const CS = 1500;          // cell size (m)
const VIS = 7;            // cells radius of the live field (~10 km)
const MAXN = 3600;
const VARIANTS = 4;
const CAP = 1100;

const ROCK_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vObj;
varying vec3 vCol;
varying vec3 vVP;
varying float vS;
void main() {
  vec4 wp = instanceMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelViewMatrix) * (mat3(instanceMatrix) * normal));
  vVP = (modelViewMatrix * wp).xyz;
  vS = length(instanceMatrix[0].xyz);
  vObj = position;
  #ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
  #else
  vCol = vec3(0.5);
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * wp;
}`;
const ROCK_FS = /* glsl */ `
precision highp float;
varying vec3 vN;
varying vec3 vObj;
varying vec3 vCol;
varying vec3 vVP;
varying float vS;
${SHARED_GLSL}
${NOISE_GLSL}
void main() {
  vec3 n = normalize(vN);
  vec3 po = vObj * 4.2 + vCol * 9.0;
  float tx = sk_fbm(po, 3);
  float cr = sk_cell(vObj * 2.6 + vCol * 5.0);
  float bowl = 1.0 - smoothstep(0.0, 0.34, cr);                 // craters: dark bowls, bright rims
  float rimc = smoothstep(0.26, 0.36, cr) * (1.0 - smoothstep(0.36, 0.52, cr));
  float h = tx * 0.65 + 0.35 * (1.0 - bowl * 0.9) + rimc * 0.12;
  // bump from screen-space derivatives (height in metres = h * rock size * 0.07)
  float hm = h * vS * 0.07;
  vec3 dpx = dFdx(vVP), dpy = dFdy(vVP);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dFdx(hm) * r1 + dFdy(hm) * r2);
  n = normalize(abs(det) * n - grad);
  vec3 alb = vCol * (0.50 + 0.90 * tx) * (0.55 + 0.55 * h) * (1.0 - 0.35 * bowl);
  float d = max(dot(n, normalize(uSunDirView)), 0.0);
  float ao = 0.45 + 0.55 * h;
  float fill = 0.5 + 0.5 * n.y;
  vec3 col = alb * uSunColor * d * ao + alb * uSunColor * 0.008 + alb * vec3(0.018, 0.024, 0.040) * fill * ao;
  gl_FragColor = vec4(col, 1.0);
}`;

const BAND_VS = /* glsl */ `
varying vec3 vP;
varying vec2 vUv;
uniform vec3 uCenter, uE1, uE2;
uniform float uOuter;
void main() {
  vUv = position.xy;
  vec3 p = uCenter + (uE1 * position.x + uE2 * position.y) * uOuter;
  vP = p;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;
const BAND_FS = /* glsl */ `
precision highp float;
varying vec3 vP;
varying vec2 vUv;
uniform vec3 uE1, uE2, uN, uCol;
uniform float uInner, uOuter, uFade, uE;
${NOISE_GLSL}
void main() {
  float rho = length(vUv) * uOuter;
  float t = (rho - uInner) / (uOuter - uInner);
  if (t < 0.0 || t > 1.0) discard;
  vec3 Prel = (uE1 * vUv.x + uE2 * vUv.y) * uOuter;
  float prof = smoothstep(0.0, 0.22, t) * (1.0 - smoothstep(0.78, 1.0, t));
  float clump = sk_fbm(Prel / (uOuter * 0.10) + vec3(5.0), 4);
  float fine = sk_fbm(Prel / (uOuter * 0.018), 2);
  float dens = prof * (0.15 + 1.3 * clump * clump) * (0.55 + 0.9 * fine);
  vec3 V = normalize(vP);
  float vn = abs(dot(uN, V));
  dens *= min(0.16 / (vn + 0.06), 2.6);
  float a = clamp(dens * 0.75, 0.0, 0.8) * uFade;
  gl_FragColor = vec4(uCol * uE * 0.35 * a, a * 0.55);
}`;

// --- rock geometry (lumpy, faceted) ---------------------------------------------------------------------------------
function vnoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (a, b, c) => hash32(xi + a, yi + b, zi + c, s) / 4294967296;
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
function rockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const pos = g.attributes.position, rng = new Rng(seed);
  const sx = rng.range(0.8, 1.15), sy = rng.range(0.6, 1.0), sz = rng.range(0.7, 1.1);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let d = 0.62 + 0.38 * vnoise(v.x * 1.7 + 11, v.y * 1.7 + 3, v.z * 1.7 + 7, seed);
    d += 0.22 * (vnoise(v.x * 4.1, v.y * 4.1, v.z * 4.1, seed + 1) - 0.5);
    d += 0.07 * (vnoise(v.x * 9.3, v.y * 9.3, v.z * 9.3, seed + 2) - 0.5);
    pos.setXYZ(i, v.x * d * sx, v.y * d * sy, v.z * d * sz);
  }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-4);            // indexed -> smooth, lumpy normals (not faceted)
  m.computeVertexNormals();
  m.computeBoundingSphere();
  g.dispose();
  return m;
}

let _quad = null;
function quad() { return _quad || (_quad = new THREE.PlaneGeometry(2, 2)); }
const _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _col = new THREE.Color();
/** allocation-free 4-int hash -> uint32 (core hash32 uses rest args = one array per call) */
function rnd(h, k) { return h4(h, k, 4242, 7) / 4294967296; }
function h4(a, b, c, d) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export class AsteroidBelt {
  /** body.desc = { inner, outer, count, seed } (BeltDesc); body.centerUniv = orbit centre (the star); plane normal = body.quat * +Y (default universe +Y). */
  constructor(engine, body) {
    this.engine = engine; this.body = body; this.order = 54;
    const d = (body && body.desc) || body || {};        // Body{desc:BeltDesc} or a bare BeltDesc
    this.inner = d.inner || 2e10; this.outer = d.outer || 3e10;
    this.seed = (d.seed != null ? d.seed : 1) >>> 0;
    this.count = d.count || 8000;
    this.thick = (this.outer - this.inner) * 0.10 + 5e6;
    this.density = 0.62;
    this.center = (body && body.centerUniv) || new THREE.Vector3();
    this.N = new THREE.Vector3(0, 1, 0);
    this.u1 = new THREE.Vector3(); this.u2 = new THREE.Vector3();
    this._t = new THREE.Vector3(); this._t2 = new THREE.Vector3(); this._q = new THREE.Quaternion();
    this.lastCell = new Int32Array([1e9, 1e9, 1e9]); this.dirty = true;
    // rock storage
    this.px = new Float64Array(MAXN); this.py = new Float64Array(MAXN); this.pz = new Float64Array(MAXN);
    this.rad = new Float32Array(MAXN); this.rot = new Float32Array(MAXN * 9); this.variant = new Uint8Array(MAXN); this.slot = new Uint16Array(MAXN); this.ids = new Uint32Array(MAXN);
    this.n = 0; this.vcount = new Uint16Array(VARIANTS);
    this._pc = { h: 0, rho: 0 };
    this.hiddenIds = new Set();            // rocks removed by mining / fracturing (persist across field rebuilds)

    this.rockMat = new THREE.ShaderMaterial({ vertexShader: ROCK_VS, fragmentShader: ROCK_FS, uniforms: { ...engine.shared }, toneMapped: false });
    this.meshes = [];
    for (let v = 0; v < VARIANTS; v++) {
      const m = new THREE.InstancedMesh(rockGeometry(hash32(this.seed, v, 77) | 1), this.rockMat, CAP);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), VIS * CS * 2.2);
      m.frustumCulled = true;
      engine.scene.add(m);
      this.meshes.push(m);
    }
    // far dust band
    this.bandMat = new THREE.ShaderMaterial({
      vertexShader: BAND_VS, fragmentShader: BAND_FS,
      uniforms: {
        uCenter: { value: new THREE.Vector3() }, uE1: { value: new THREE.Vector3(1, 0, 0) }, uE2: { value: new THREE.Vector3(0, 0, 1) }, uN: { value: new THREE.Vector3(0, 1, 0) },
        uCol: { value: new THREE.Vector3(0.75, 0.66, 0.55) }, uInner: { value: this.inner }, uOuter: { value: this.outer }, uFade: { value: 1 }, uE: { value: 3 },
      },
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.band = new THREE.Mesh(quad(), this.bandMat);
    this.band.frustumCulled = false; this.band.layers.set(LAYER_FAR_ONLY); this.band.renderOrder = 9;
    engine.scene.add(this.band);
    this.insideAmt = 0;
  }

  _basis() {
    this.N.set(0, 1, 0);
    if (this.body && this.body.quat) this.N.applyQuaternion(this.body.quat);
    const ref = Math.abs(this.N.y) < 0.9 ? this._t.set(0, 1, 0) : this._t.set(1, 0, 0);
    this.u1.crossVectors(this.N, ref).normalize();
    this.u2.crossVectors(this.N, this.u1).normalize();
  }

  /** (belt-local plane coords of a universe point) */
  _planeCoords(x, y, z) {
    const c = this.center, N = this.N;
    const rx = x - c.x, ry = y - c.y, rz = z - c.z;
    const h = rx * N.x + ry * N.y + rz * N.z;
    const ox = rx - N.x * h, oy = ry - N.y * h, oz = rz - N.z * h;
    const o = this._pc; o.h = h; o.rho = Math.sqrt(ox * ox + oy * oy + oz * oz); return o;     // reused object: no per-call allocation
  }
  _density(rho, h) {
    const w = this.outer - this.inner;
    const e = Math.min(Math.max((rho - this.inner) / (0.18 * w), 0), 1) * Math.min(Math.max((this.outer - rho) / (0.18 * w), 0), 1);
    const hh = h / this.thick;
    return this.density * e * e * (3 - 2 * e) * Math.exp(-hh * hh);
  }

  _rebuild(cam) {
    const cx = Math.floor(cam.x / CS), cy = Math.floor(cam.y / CS), cz = Math.floor(cam.z / CS);
    this.lastCell[0] = cx; this.lastCell[1] = cy; this.lastCell[2] = cz; this.dirty = false;
    this.vcount.fill(0);
    let n = 0;
    const colV = _col;
    for (let iz = cz - VIS; iz <= cz + VIS && n < MAXN; iz++) for (let iy = cy - VIS; iy <= cy + VIS && n < MAXN; iy++) for (let ix = cx - VIS; ix <= cx + VIS && n < MAXN; ix++) {
      const dx = ix - cx, dy = iy - cy, dz = iz - cz;
      if (dx * dx + dy * dy + dz * dz > VIS * VIS) continue;
      const hsh = h4(ix, iy, iz, this.seed);
      if (this.hiddenIds.size && this.hiddenIds.has(hsh >>> 0)) continue;
      const r0 = (hsh & 0xffff) / 65536;
      const ox = (ix + 0.1 + 0.8 * (((hsh >>> 4) & 0xff) / 256)) * CS, oy = (iy + 0.1 + 0.8 * (((hsh >>> 12) & 0xff) / 256)) * CS, oz = (iz + 0.1 + 0.8 * (((hsh >>> 20) & 0xff) / 256)) * CS;
      const pc = this._planeCoords(ox, oy, oz);
      if (r0 > this._density(pc.rho, pc.h)) continue;
      const u = h4(hsh, 1, 4242, 7) / 4294967296;                   // deterministic per-rock randoms, zero allocations
      const r = 14 + 330 * Math.pow(u, 4.2);
      const v = Math.min(VARIANTS - 1, Math.floor(rnd(hsh, 2) * VARIANTS));
      if (this.vcount[v] >= CAP) continue;
      this.px[n] = ox; this.py[n] = oy; this.pz[n] = oz; this.rad[n] = r; this.variant[n] = v; this.ids[n] = hsh;
      // random rotation matrix
      _q.set(rnd(hsh, 3) * 2 - 1, rnd(hsh, 4) * 2 - 1, rnd(hsh, 5) * 2 - 1, rnd(hsh, 6) * 2 - 1);
      if (_q.lengthSq() < 1e-6) _q.set(0, 0, 0, 1);
      _q.normalize();
      const m = _m4.makeRotationFromQuaternion(_q).elements;
      const o = n * 9;
      this.rot[o] = m[0]; this.rot[o + 1] = m[1]; this.rot[o + 2] = m[2]; this.rot[o + 3] = m[4]; this.rot[o + 4] = m[5]; this.rot[o + 5] = m[6]; this.rot[o + 6] = m[8]; this.rot[o + 7] = m[9]; this.rot[o + 8] = m[10];
      const slot = this.vcount[v]++;
      this.slot[n] = slot;
      const tone = 0.30 + 0.34 * rnd(hsh, 7);
      const warm = rnd(hsh, 8);
      const ice = rnd(hsh, 9) < 0.08;
      if (ice) colV.setRGB(0.55 * tone + 0.2, 0.62 * tone + 0.2, 0.7 * tone + 0.22); else colV.setRGB(tone * (0.46 + 0.16 * warm), tone * (0.40 + 0.05 * warm), tone * (0.34 - 0.06 * warm));
      const ic = this.meshes[v].instanceColor.array;
      ic[slot * 3] = colV.r; ic[slot * 3 + 1] = colV.g; ic[slot * 3 + 2] = colV.b;
      n++;
    }
    this.n = n;
    for (let v = 0; v < VARIANTS; v++) { this.meshes[v].count = this.vcount[v]; this.meshes[v].instanceColor.needsUpdate = true; }
  }

  update(dt, engine) {
    if (this.body && this.body.centerUniv) this.center = this.body.centerUniv;
    else { const si = skyInfo(engine); if (si.hasStar) this.center = si.starPos; }
    this._basis();
    const cam = engine.camPos;
    const pc = this._planeCoords(cam.x, cam.y, cam.z);
    const reach = VIS * CS * 1.1;
    const near = pc.rho > this.inner - reach && pc.rho < this.outer + reach && Math.abs(pc.h) < this.thick * 3 + reach;
    this._near = near;
    const k = Math.abs(pc.h) / this.thick;
    const inRange = pc.rho > this.inner && pc.rho < this.outer;
    const tgt = inRange ? Math.min(Math.max((k - 0.6) / 2.2, 0), 1) : 1;
    this.insideAmt = tgt;
    if (near) {
      const cx = Math.floor(cam.x / CS), cy = Math.floor(cam.y / CS), cz = Math.floor(cam.z / CS);
      if (this.dirty || cx !== this.lastCell[0] || cy !== this.lastCell[1] || cz !== this.lastCell[2]) this._rebuild(cam);
    } else if (this.n > 0) { this.n = 0; for (const m of this.meshes) m.count = 0; this.dirty = true; }
  }

  sync(engine) {
    const o = engine.origin;
    if (this._near && this.n > 0) {
      const arrs = this._arrs || (this._arrs = this.meshes.map((m) => m.instanceMatrix.array));
      for (let i = 0; i < this.n; i++) {
        const v = this.variant[i], a = arrs[v], b = this.slot[i] * 16, s = this.rad[i], r = i * 9, R = this.rot;
        a[b] = R[r] * s; a[b + 1] = R[r + 1] * s; a[b + 2] = R[r + 2] * s; a[b + 3] = 0;
        a[b + 4] = R[r + 3] * s; a[b + 5] = R[r + 4] * s; a[b + 6] = R[r + 5] * s; a[b + 7] = 0;
        a[b + 8] = R[r + 6] * s; a[b + 9] = R[r + 7] * s; a[b + 10] = R[r + 8] * s; a[b + 11] = 0;
        a[b + 12] = this.px[i] - o.x; a[b + 13] = this.py[i] - o.y; a[b + 14] = this.pz[i] - o.z; a[b + 15] = 1;
      }
      for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
    }
    // dust band
    const u = this.bandMat.uniforms, rel = engine.rel(this.center, this._t);
    toView(engine, rel, u.uCenter.value);
    this._q.copy(engine.camQuat).invert();
    u.uN.value.copy(this.N).applyQuaternion(this._q);
    u.uE1.value.copy(this.u1).applyQuaternion(this._q); u.uE2.value.copy(this.u2).applyQuaternion(this._q);
    const mid = this._t2.copy(this.center).addScaledVector(this.u1, (this.inner + this.outer) * 0.5);
    irradianceAt(engine, mid, this._t); u.uE.value = (this._t.x + this._t.y + this._t.z) / 3;
    u.uFade.value = this.insideAmt;
    this.band.visible = this.insideAmt > 0.01;
  }

  /** hide / remove ONE rock (id from nearby()): invisible immediately, stays gone when the field rebuilds. returns true if it was live. */
  hide(id) {
    id >>>= 0; this.hiddenIds.add(id);
    for (let i = 0; i < this.n; i++) if (this.ids[i] === id) { this.rad[i] = 0; return true; }
    return false;
  }
  unhide(id) { this.hiddenIds.delete(id >>> 0); this.dirty = true; }

  /** active rocks within r of a universe position */
  nearby(pos, r) {
    const out = [];
    for (let i = 0; i < this.n; i++) {
      if (this.rad[i] <= 0) continue;
      const dx = this.px[i] - pos.x, dy = this.py[i] - pos.y, dz = this.pz[i] - pos.z, rr = r + this.rad[i];
      if (dx * dx + dy * dy + dz * dz < rr * rr) out.push({ pos: new THREE.Vector3(this.px[i], this.py[i], this.pz[i]), radius: this.rad[i], id: this.ids[i] });
    }
    return out;
  }

  dispose() {
    for (const m of this.meshes) { this.engine.scene.remove(m); m.geometry.dispose(); m.dispose && m.dispose(); }
    this.engine.scene.remove(this.band); this.bandMat.dispose(); this.rockMat.dispose();
  }
}
