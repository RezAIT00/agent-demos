import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const T_BUILD0 = performance.now();
const Q = new URLSearchParams(location.search);
const RENDER = Q.get('render') === '1';
const DEBUG_CAM = Q.get('cam') || '';
const LOOP = 16, TAU = Math.PI * 2, DEG = Math.PI / 180;

// ---------- deterministic randomness ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
Math.random = mulberry32(0xA51C0DE); // three's internal noise textures (GTAO denoise) become deterministic too
const rng = mulberry32(20261203);
const R = (a = 0, b = 1) => a + (b - a) * rng();
const RI = (a, b) => Math.floor(a + (b - a + 1) * rng());
const pick = arr => arr[Math.floor(rng() * arr.length)];

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x9E3779B1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const hash2 = (x, z) => hash3(x, 7919, z);

function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
function fbm(x, z, o = 4) {
  let s = 0, a = 1, f = 1, n = 0;
  for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, z * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  const x00 = h(0, 0, 0) + (h(1, 0, 0) - h(0, 0, 0)) * u, x10 = h(0, 1, 0) + (h(1, 1, 0) - h(0, 1, 0)) * u;
  const x01 = h(0, 0, 1) + (h(1, 0, 1) - h(0, 0, 1)) * u, x11 = h(0, 1, 1) + (h(1, 1, 1) - h(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return (y0 + (y1 - y0) * w) * 2 - 1;
}
function fbm3(x, y, z, o = 3) {
  let s = 0, a = 1, f = 1, n = 0;
  for (let i = 0; i < o; i++) { s += a * vnoise3(x * f + i * 5.1, y * f - i * 3.7, z * f + i * 1.3); n += a; a *= 0.5; f *= 2.07; }
  return s / n;
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ph = (t, k = 1, off = 0) => (((t / LOOP) * k + off) % 1 + 1) % 1; // loop-safe phase in [0,1)
const osc = (t, k = 1, off = 0) => Math.sin(TAU * ((t / LOOP) * k + off));
const ease = x => x * x * (3 - 2 * x);

// ---------- renderer / scene ----------
let VW = 1920, VH = 1080, PR = 1;
if (RENDER) { VW = +(Q.get('w') || 1920); VH = +(Q.get('h') || 1080); PR = +(Q.get('ss') || 2); document.body.classList.add('render'); }
else {
  const s = Math.min(innerWidth / 16, innerHeight / 9);
  VW = Math.floor(s * 16); VH = Math.floor(s * 9); PR = Math.min(devicePixelRatio || 1, 1.5);
}
const canvas = document.createElement('canvas');
canvas.id = 'gl';
document.body.appendChild(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: RENDER, stencil: false });
// render mode: canvas at output size; the composer works at PR x and its final pass box-downsamples exactly 2x2 -> 1
renderer.setPixelRatio(RENDER ? 1 : PR);
renderer.setSize(VW, VH, true);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = true;
renderer.localClippingEnabled = true;
{
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.__gpuInfo = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 16 / 9, 4, 30000);
const HAZE = new THREE.Color(0xf3c9a6);
scene.fog = new THREE.Fog(HAZE, 650, 3400);

// golden-hour sun from the front-left, low
const SUN_DIR = new THREE.Vector3(-0.62, 0.30, 0.72).normalize();
const sun = new THREE.DirectionalLight(0xffcb94, 3.4);
sun.position.copy(SUN_DIR).multiplyScalar(700).add(new THREE.Vector3(0, 0, -30));
sun.target.position.set(0, 0, -30);
sun.castShadow = true;
sun.shadow.mapSize.set(8192, 8192);
{
  const sc = sun.shadow.camera;
  sc.left = -270; sc.right = 270; sc.top = 230; sc.bottom = -230; sc.near = 200; sc.far = 1300;
}
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.25;
sun.shadow.radius = 2.5;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0x9cc0ff, 0x7a4f3c, 0.5);
scene.add(hemi);

// ---------- post ----------
// render mode: pure supersampling (MSAA resolve is not bit-deterministic on D3D11), live mode: MSAA
const rtMain = new THREE.WebGLRenderTarget(VW * PR, VH * PR, { type: THREE.HalfFloatType, samples: RENDER ? 0 : 4 });
const composer = new EffectComposer(renderer, rtMain);
composer.setPixelRatio(PR);
composer.setSize(VW, VH);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, VW * PR, VH * PR);
gtao.updateGtaoMaterial({ radius: 3.0, distanceExponent: 1.6, thickness: 2.5, scale: 1.0, samples: 16, distanceFallOff: 1.0, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 });
gtao.blendIntensity = 0.75;
{
  const ov = gtao._overrideVisibility.bind(gtao);
  gtao._overrideVisibility = function () {
    ov();
    const c = this._visibilityCache;
    scene.traverse(o => { if (o.userData.noAO && o.visible) { o.visible = false; c.push(o); } });
  };
}
if (!Q.get('noao')) composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(VW * PR, VH * PR), 0.7, 0.55, 2.3);
{ const s = bloom.setSize.bind(bloom), k = Math.min(1, 2 / PR); bloom.setSize = (w, h) => s(Math.round(w * k), Math.round(h * k)); } // same look at any supersampling
if (!Q.get('nobloom')) composer.addPass(bloom);
composer.addPass(new OutputPass());
if (RENDER && PR > 1) {
  // exact N x N box filter from the supersampled, tone-mapped image down to the output canvas
  composer.addPass(new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null } },
    defines: { SSN: Math.round(PR) },
    vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse;
      void main(){ ivec2 o = ivec2(floor(gl_FragCoord.xy)) * SSN; vec4 s = vec4(0.0);
        for (int j = 0; j < SSN; j++) for (int i = 0; i < SSN; i++) s += texelFetch(tDiffuse, o + ivec2(i, j), 0);
        gl_FragColor = s / float(SSN * SSN); }`,
    depthTest: false, depthWrite: false,
  })));
}

// ---------- animation registry ----------
const ANIM = [];
const onFrame = f => ANIM.push(f);
const STATS = {};

// ---------- colors ----------
const _cc = new Map();
function C(hex) { let c = _cc.get(hex); if (!c) { c = new THREE.Color(hex); _cc.set(hex, c); } return c; }
const cmul = (c, k) => new THREE.Color(c.r * k, c.g * k, c.b * k);
const cmix = (a, b, t) => new THREE.Color().copy(a).lerp(b, t);

// ---------- geometry builder (boxes + merged primitives with vertex colors) ----------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3();
const _n3 = new THREE.Matrix3();
const BOX_FACES = [
  [[1, 0, 0], [[.5, -.5, .5], [.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5]]],
  [[-1, 0, 0], [[-.5, -.5, -.5], [-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5]]],
  [[0, 1, 0], [[-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5], [-.5, .5, -.5]]],
  [[0, -1, 0], [[-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5], [-.5, -.5, .5]]],
  [[0, 0, 1], [[-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]]],
  [[0, 0, -1], [[.5, -.5, -.5], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5]]],
];
class GB {
  constructor() { this.p = []; this.n = []; this.c = []; }
  get count() { return this.p.length / 3; }
  // axis-aligned (optionally rotated) box centred at (x,y,z)
  box(x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) {
    const c = typeof col === 'number' ? C(col) : col;
    const rot = ry || rx || rz;
    if (rot) { _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); }
    for (const [nrm, cs] of BOX_FACES) {
      const pts = cs.map(([a, b, d]) => {
        _v3.set(a * sx, b * sy, d * sz);
        if (rot) _v3.applyQuaternion(_q);
        return [_v3.x + x, _v3.y + y, _v3.z + z];
      });
      _s3.set(nrm[0], nrm[1], nrm[2]);
      if (rot) _s3.applyQuaternion(_q);
      for (const k of [0, 1, 2, 0, 2, 3]) {
        this.p.push(pts[k][0], pts[k][1], pts[k][2]);
        this.n.push(_s3.x, _s3.y, _s3.z);
        this.c.push(c.r, c.g, c.b);
      }
    }
    return this;
  }
  // box given a full matrix (unit cube scaled by sx,sy,sz then transformed)
  boxM(m, sx, sy, sz, col) {
    const c = typeof col === 'number' ? C(col) : col;
    _n3.getNormalMatrix(m);
    for (const [nrm, cs] of BOX_FACES) {
      const pts = cs.map(([a, b, d]) => _v3.set(a * sx, b * sy, d * sz).applyMatrix4(m).toArray());
      _s3.set(nrm[0], nrm[1], nrm[2]).applyMatrix3(_n3).normalize();
      for (const k of [0, 1, 2, 0, 2, 3]) {
        this.p.push(pts[k][0], pts[k][1], pts[k][2]);
        this.n.push(_s3.x, _s3.y, _s3.z);
        this.c.push(c.r, c.g, c.b);
      }
    }
    return this;
  }
  geo(g, m, col) {
    const c = typeof col === 'number' ? C(col) : col;
    const gi = g.index ? g.toNonIndexed() : g;
    if (!gi.attributes.normal) gi.computeVertexNormals();
    const p = gi.attributes.position, n = gi.attributes.normal, vc = gi.attributes.color;
    _n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      _v3.fromBufferAttribute(p, i).applyMatrix4(m);
      this.p.push(_v3.x, _v3.y, _v3.z);
      _s3.fromBufferAttribute(n, i).applyMatrix3(_n3).normalize();
      this.n.push(_s3.x, _s3.y, _s3.z);
      if (vc) this.c.push(vc.getX(i) * c.r, vc.getY(i) * c.g, vc.getZ(i) * c.b); else this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}
const M4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(s, s, s));
};

// shared static accumulators -> merged into a handful of meshes at the end
const SB = {
  matte: new GB(),   // rough painted / natural
  gloss: new GB(),   // white ceramic, glass-fibre, polished stone
  metal: new GB(),   // gold / brass
  emit: new GB(),    // HDR emissive (colors may exceed 1)
  glass: new GB(),   // transparent glass
};
const MATS = {
  vox: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.0 }),
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.0 }),
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.0 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 1.0 }),
  emit: new THREE.MeshBasicMaterial({ vertexColors: true }),
  glass: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6, specularIntensity: 1.0, clearcoat: 1.0 }),
};
function addMesh(geo, mat, { cast = true, recv = true, noAO = false, order = 0 } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv; m.userData.noAO = noAO; m.renderOrder = order;
  m.matrixAutoUpdate = false; m.updateMatrix();
  scene.add(m);
  return m;
}
function finalizeStatic() {
  if (SB.matte.count) addMesh(SB.matte.build(), MATS.matte);
  if (SB.gloss.count) addMesh(SB.gloss.build(), MATS.gloss);
  if (SB.metal.count) addMesh(SB.metal.build(), MATS.metal);
  if (SB.emit.count) addMesh(SB.emit.build(), MATS.emit, { cast: false, recv: false });
  if (SB.glass.count) addMesh(SB.glass.build(), MATS.glass, { cast: false, recv: false, noAO: true, order: 5 });
}

// instanced helper: one geometry, many transforms updated per frame
function makeInst(geo, mat, n, { cast = true, recv = true, noAO = false } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.castShadow = cast; im.receiveShadow = recv; im.userData.noAO = noAO;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;
  scene.add(im);
  return im;
}
const _d = new THREE.Object3D();
function setInst(im, i, x, y, z, ry = 0, s = 1, rx = 0, rz = 0, sy = s) {
  _d.position.set(x, y, z); _d.rotation.set(rx, ry, rz, 'YXZ'); _d.scale.set(s, sy, s); _d.updateMatrix();
  im.setMatrixAt(i, _d.matrix);
}
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

// ---------- voxel grid ----------
const GX0 = -216, GY0 = -124, GZ0 = -150, NX = 432, NY = 230, NZ = 226;
const SXY = NX * NZ;
const grid = new Uint8Array(NX * NY * NZ);
const inG = (x, y, z) => x > GX0 && x < GX0 + NX - 1 && y > GY0 && y < GY0 + NY - 1 && z > GZ0 && z < GZ0 + NZ - 1;
const gidx = (x, y, z) => ((y - GY0) * NZ + (z - GZ0)) * NX + (x - GX0);
function gset(x, y, z, id) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (inG(x, y, z)) grid[gidx(x, y, z)] = id; }
function gget(x, y, z) { x = Math.round(x); y = Math.round(y); z = Math.round(z); return inG(x, y, z) ? grid[gidx(x, y, z)] : 0; }
function gfill(x0, y0, z0, x1, y1, z1, id) {
  for (let y = Math.round(y0); y <= Math.round(y1); y++) for (let z = Math.round(z0); z <= Math.round(z1); z++) for (let x = Math.round(x0); x <= Math.round(x1); x++) gset(x, y, z, id);
}

// palette: kind 1 = opaque, 2 = emissive, 3 = water
const PAL = [null];
const KIND = new Uint8Array(256);
const VARY = new Float32Array(256);
const M = {};
function defMat(name, hex, kind = 1, vary = 0.07, hdr = 1) {
  const id = PAL.length;
  const c = new THREE.Color(hex);
  PAL.push([c.r * hdr, c.g * hdr, c.b * hdr]);
  KIND[id] = kind; VARY[id] = vary; M[name] = id;
  return id;
}
