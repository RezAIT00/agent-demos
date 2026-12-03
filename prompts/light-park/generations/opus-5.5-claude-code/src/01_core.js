// ============================================================================
//  LIGHT PARK - a floating voxel diorama of a park of light installations
//  Everything is procedural. window.renderAt(t) renders one deterministic frame.
// ============================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const QS = new URLSearchParams(location.search);
const CAPTURE = QS.has('capture');
const W = 1280, H = 720, DUR = 14, FPS = 30;
const SS = QS.has('ss') ? Math.max(0.5, parseFloat(QS.get('ss'))) : (CAPTURE ? 2 : Math.min(window.devicePixelRatio || 1, 1.5));
const BW = Math.round(W * SS), BH = Math.round(H * SS);
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);

// ---------------------------------------------------------------- randomness
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const _rng = mulberry32(20261203);
const rnd = (a = 0, b = 1) => a + (b - a) * _rng();
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(_rng() * arr.length) % arr.length];
function ih3(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const hash1 = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
function vnoise2(x, z, s = 7) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = ih3(xi, zi, s), b = ih3(xi + 1, zi, s), c = ih3(xi, zi + 1, s), d = ih3(xi + 1, zi + 1, s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function fbm2(x, z, oct = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise2(x * f + i * 17.3, z * f - i * 9.1, 11 + i); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (i, j, k) => ih3(xi + i, (yi + j) * 7919 + 13, zi + k);
  const x00 = lerp(h(0, 0, 0), h(1, 0, 0), u), x10 = lerp(h(0, 1, 0), h(1, 1, 0), u);
  const x01 = lerp(h(0, 0, 1), h(1, 0, 1), u), x11 = lerp(h(0, 1, 1), h(1, 1, 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}

// ---------------------------------------------------------------- colour
// saturated hue -> linear rgb
function hueRGB(h, s = 1, v = 1, out) {
  h = fract(h);
  const r = clamp(Math.abs(h * 6 - 3) - 1), g = clamp(2 - Math.abs(h * 6 - 2)), b = clamp(2 - Math.abs(h * 6 - 4));
  out = out || [0, 0, 0];
  out[0] = v * Math.pow(1 - s + s * r, 2.2);
  out[1] = v * Math.pow(1 - s + s * g, 2.2);
  out[2] = v * Math.pow(1 - s + s * b, 2.2);
  return out;
}
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const lum3 = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// ---------------------------------------------------------------- switch-on wave
const TOWER_X = 0, TOWER_Z = -2;
const WAVE_T0 = 0.42, WAVE_SPEED = 62;
const waveR = (t) => Math.max(0, (t - WAVE_T0) * WAVE_SPEED);
// 0 before the wave reaches distance d, flickers for half a second, then 1
function onD(t, d, seed = 0) {
  const x = t - (WAVE_T0 + d / WAVE_SPEED);
  if (x <= 0) return 0;
  if (x >= 0.5) return 1;
  if (x < 0.034) return 1.35;
  const k = Math.floor(x * 30 + fract(seed * 0.618) * 0.999);
  const h = hash1(k * 1.618 + seed * 31.7);
  const ramp = x / 0.5;
  return h < 0.3 + 0.65 * ramp ? 0.7 + 0.3 * ramp : 0.05;
}
const onAt = (t, x, z, seed = 0) => onD(t, Math.hypot(x - TOWER_X, z - TOWER_Z), seed);

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, stencil: false });
renderer.setPixelRatio(SS);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
function fitCanvas() {
  const s = CAPTURE ? 1 : Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = (W * s) + 'px'; canvas.style.height = (H * s) + 'px';
}
fitCanvas(); addEventListener('resize', fitCanvas);

const scene = new THREE.Scene();
const FOG_COL = new THREE.Color(0.02, 0.018, 0.055);
scene.fog = new THREE.FogExp2(FOG_COL, 0.0019);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.5, 6000);

// ---------------------------------------------------------------- shared uniforms
const LM_HALF = 116, LM_RES = 1024;
const U = {
  uTime: { value: 0 },
  uLmTex: { value: null },
  uLmMin: { value: new THREE.Vector2(-LM_HALF, -LM_HALF) },
  uLmInv: { value: 1 / (2 * LM_HALF) },
  uLmTexel: { value: 1 / LM_RES },
  uLmGain: { value: 0.72 },
  uCrystal: { value: 0.6 },
};

// Light-map injection: every lit material also receives the coloured light
// splatted into a top-down HDR light texture (thousands of light sources).
const LM_PARS_V = /* glsl */`
varying vec3 vLmPos;
#ifdef LM_BEVEL
attribute vec3 aEmis;
varying vec3 vEmis;
varying vec3 vTerrN;
varying vec3 vBev;
#endif
`;
const LM_VERT = /* glsl */`
{
  vec4 lmWp = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    lmWp = instanceMatrix * lmWp;
  #endif
  lmWp = modelMatrix * lmWp;
  vLmPos = lmWp.xyz;
  #ifdef LM_BEVEL
    vEmis = aEmis;
    vTerrN = objectNormal;
    vBev = transformed;
  #endif
}
`;
const LM_PARS_F = /* glsl */`
uniform sampler2D uLmTex; uniform vec2 uLmMin; uniform float uLmInv; uniform float uLmTexel; uniform float uLmGain; uniform float uCrystal; uniform float uTime;
varying vec3 vLmPos;
#ifdef LM_BEVEL
varying vec3 vEmis;
varying vec3 vTerrN;
varying vec3 vBev;
#endif
float lmLum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
`;
const LM_BEVEL_F = /* glsl */`
#ifdef LM_BEVEL
{
  vec3 n0 = normalize( vTerrN );
  vec3 an = abs( n0 );
  vec2 q; vec3 t1; vec3 t2; float amt = 0.85;
  if ( an.y > 0.5 ) { q = fract( vBev.xz ); t1 = vec3( 1., 0., 0. ); t2 = vec3( 0., 0., 1. ); amt = 0.55; }
  else if ( an.x > 0.5 ) { q = fract( vBev.zy ); t1 = vec3( 0., 0., 1. ); t2 = vec3( 0., 1., 0. ); }
  else { q = fract( vBev.xy ); t1 = vec3( 1., 0., 0. ); t2 = vec3( 0., 1., 0. ); }
  float bw = 0.17;
  float du = smoothstep( 1.0 - bw, 1.0, q.x ) - ( 1.0 - smoothstep( 0.0, bw, q.x ) );
  float dv = smoothstep( 1.0 - bw, 1.0, q.y ) - ( 1.0 - smoothstep( 0.0, bw, q.y ) );
  vec3 bn = normalize( n0 + ( t1 * du + t2 * dv ) * amt );
  normal = normalize( ( viewMatrix * vec4( bn, 0.0 ) ).xyz );
}
#endif
`;
const LM_APPLY_F = /* glsl */`
{
  vec2 lmuv = ( vLmPos.xz - uLmMin ) * uLmInv;
  vec4 lms = texture2D( uLmTex, lmuv );
  float lmL = lmLum( lms.rgb );
  if ( lmL > 1e-4 ) {
    float lh = lms.a / lmL - 50.0;
    float dy = vLmPos.y - lh;
    float hf = exp( -max( abs( dy ) - 1.5, 0.0 ) * ( dy < 0.0 ? 0.34 : 0.2 ) );
    vec3 wn = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
    float e = uLmTexel * 2.5;
    float gx = lmLum( texture2D( uLmTex, lmuv + vec2( e, 0. ) ).rgb ) - lmLum( texture2D( uLmTex, lmuv - vec2( e, 0. ) ).rgb );
    float gz = lmLum( texture2D( uLmTex, lmuv + vec2( 0., e ) ).rgb ) - lmLum( texture2D( uLmTex, lmuv - vec2( 0., e ) ).rgb );
    vec2 g = vec2( gx, gz );
    float gl = length( g );
    vec2 gd = g / max( gl, 1e-6 );
    float dirAmt = clamp( gl / ( lmL * 0.5 + 1e-4 ), 0.0, 1.0 );
    float up = max( wn.y, 0.0 ); float dn = max( -wn.y, 0.0 );
    float above = smoothstep( -1.0, 2.0, -dy );
    float below = smoothstep( -0.5, 2.0, dy );
    float side = clamp( 0.62 + 0.55 * dot( wn.xz, gd ) * dirAmt, 0.1, 1.15 );
    float nf = up * ( 0.3 + 0.7 * above ) + dn * 0.85 * below + ( 1.0 - up - dn ) * side;
    reflectedLight.directDiffuse += lms.rgb * diffuseColor.rgb * ( nf * hf * uLmGain );
  }
}
`;
function patchLM(mat, bevel = false) {
  if (bevel) mat.defines = Object.assign(mat.defines || {}, { LM_BEVEL: '' });
  mat.onBeforeCompile = (sh) => {
    for (const k of ['uLmTex', 'uLmMin', 'uLmInv', 'uLmTexel', 'uLmGain', 'uCrystal', 'uTime']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + LM_PARS_V)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + LM_VERT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + LM_PARS_F)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + LM_BEVEL_F)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef LM_BEVEL\n totalEmissiveRadiance += vEmis * uCrystal * ( 0.8 + 0.2 * sin( uTime * 2.0 + vLmPos.x * 0.3 + vLmPos.y * 0.5 ) );\n#endif\n')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LM_APPLY_F)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = clamp( gl_FragColor.rgb, 0.0, 40.0 ); if ( any( isnan( gl_FragColor.rgb ) ) ) gl_FragColor.rgb = vec3( 0.0 );');
  };
  mat.customProgramCacheKey = () => 'lm' + (bevel ? 'b' : '') + (mat.vertexColors ? 'v' : '');
  return mat;
}
function stdMat(opts = {}, bevel = false) {
  return patchLM(new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.86, metalness: 0.0 }, opts)), bevel);
}
const matVox = stdMat();
const matVoxV = stdMat({ vertexColors: true });
const matMetal = stdMat({ roughness: 0.45, metalness: 0.55 });
const matBulb = new THREE.MeshBasicMaterial({ color: 0xffffff });
const matBulbNF = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });

// ---------------------------------------------------------------- geometry
const GEO_BOX = new THREE.BoxGeometry(1, 1, 1);
const GEO_RBOX = new RoundedBoxGeometry(1, 1, 1, 1, 0.14);
const GEO_BULB = new THREE.IcosahedronGeometry(1, 1);
const GEO_BULB0 = new THREE.IcosahedronGeometry(1, 0);

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const _up = new THREE.Vector3(0, 1, 0);
function quatFromDir(dx, dy, dz, out = _q) { _v.set(dx, dy, dz).normalize(); return out.setFromUnitVectors(_up, _v); }

// Static instanced batch (built once)
class StaticBatch {
  constructor(geo, mat, opts = {}) { this.geo = geo; this.mat = mat; this.M = []; this.C = []; this.opts = opts; }
  add(x, y, z, sx, sy, sz, col, q = null) {
    _v.set(x, y, z); _s.set(sx, sy, sz);
    _m4.compose(_v, q || _q.identity(), _s);
    for (let i = 0; i < 16; i++) this.M.push(_m4.elements[i]);
    this.C.push(col[0], col[1], col[2]);
    return this.C.length / 3 - 1;
  }
  addYaw(x, y, z, sx, sy, sz, col, yaw) { _e.set(0, yaw, 0); _q.setFromEuler(_e); return this.add(x, y, z, sx, sy, sz, col, _q); }
  // a beam between two points
  addBeam(a, b, th, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    quatFromDir(dx, dy, dz);
    return this.add((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, th, L, th, col, _q);
  }
  get count() { return this.C.length / 3; }
  build(parent = scene) {
    const n = Math.max(1, this.count);
    const mesh = new THREE.InstancedMesh(this.geo, this.mat, n);
    if (this.count) mesh.instanceMatrix.array.set(this.M);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    if (this.count) mesh.instanceColor.array.set(this.C);
    mesh.count = this.count;
    mesh.castShadow = this.opts.cast !== false;
    mesh.receiveShadow = this.opts.receive !== false;
    mesh.computeBoundingSphere();
    if (this.opts.noCull) mesh.frustumCulled = false;
    parent.add(mesh);
    this.mesh = mesh; this.colors = mesh.instanceColor.array;
    return mesh;
  }
}

// Dynamic instanced batch (refilled each frame)
class DynBatch {
  constructor(geo, mat, max, opts = {}) {
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = !!opts.cast; mesh.receiveShadow = opts.receive !== false;
    mesh.count = 0;
    (opts.parent || scene).add(mesh);
    this.mesh = mesh; this.max = max; this.n = 0;
    this.ma = mesh.instanceMatrix.array; this.ca = mesh.instanceColor.array;
  }
  begin() { this.n = 0; }
  // yaw-only fast path
  add(x, y, z, sx, sy, sz, r, g, b, yaw = 0) {
    if (this.n >= this.max) return;
    const o = this.n * 16, m = this.ma, c = Math.cos(yaw), s = Math.sin(yaw);
    m[o] = c * sx; m[o + 1] = 0; m[o + 2] = -s * sx; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = sy; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = s * sz; m[o + 9] = 0; m[o + 10] = c * sz; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    const k = this.n * 3; this.ca[k] = r; this.ca[k + 1] = g; this.ca[k + 2] = b;
    this.n++;
  }
  addM(mat4, r, g, b) {
    if (this.n >= this.max) return;
    this.ma.set(mat4.elements, this.n * 16);
    const k = this.n * 3; this.ca[k] = r; this.ca[k + 1] = g; this.ca[k + 2] = b;
    this.n++;
  }
  addQ(x, y, z, sx, sy, sz, q, r, g, b) { _v.set(x, y, z); _s.set(sx, sy, sz); _m4.compose(_v, q, _s); this.addM(_m4, r, g, b); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
}

// Fixed-position bulbs whose colours change every frame
class BulbSet {
  constructor(geo = GEO_BULB, mat = matBulb) { this.geo = geo; this.mat = mat; this.P = []; }
  add(x, y, z, sx, sy = sx, sz = sx) { this.P.push(x, y, z, sx, sy, sz); return this.P.length / 6 - 1; }
  get count() { return this.P.length / 6; }
  build(parent = scene) {
    const n = Math.max(1, this.count);
    const mesh = new THREE.InstancedMesh(this.geo, this.mat, n);
    const m = mesh.instanceMatrix.array;
    for (let i = 0; i < this.count; i++) {
      const P = this.P, b = i * 6, o = i * 16;
      m.fill(0, o, o + 16);
      m[o] = P[b + 3]; m[o + 5] = P[b + 4]; m[o + 10] = P[b + 5]; m[o + 15] = 1;
      m[o + 12] = P[b]; m[o + 13] = P[b + 1]; m[o + 14] = P[b + 2];
    }
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = this.count; mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.computeBoundingSphere();
    parent.add(mesh);
    this.mesh = mesh; this.c = mesh.instanceColor.array;
    return mesh;
  }
  set(i, r, g, b) { const k = i * 3; this.c[k] = r; this.c[k + 1] = g; this.c[k + 2] = b; }
  flush() { this.mesh.instanceColor.needsUpdate = true; }
}

// ---------------------------------------------------------------- light map
const lmRT = new THREE.WebGLRenderTarget(LM_RES, LM_RES, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
U.uLmTex.value = lmRT.texture;
const lmScene = new THREE.Scene();
const lmCam = new THREE.Camera();
class LMBatch {
  constructor(max) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new Float32Array(max * 4); this.C = new Float32Array(max * 4);
    this.aA = new THREE.InstancedBufferAttribute(this.A, 4).setUsage(THREE.DynamicDrawUsage);
    this.aC = new THREE.InstancedBufferAttribute(this.C, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.aA); g.setAttribute('iC', this.aC);
    g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMin: U.uLmMin, uInv: U.uLmInv },
      vertexShader: /* glsl */`
        attribute vec4 iA; attribute vec4 iC; uniform vec2 uMin; uniform float uInv;
        varying vec2 vL; varying vec4 vC; varying vec2 vR;
        void main(){
          float ext = iA.w > 0.0 ? iA.z + iA.w * 3.0 : iA.z;
          vec2 wp = iA.xy + position.xy * ext;
          vL = position.xy * ext; vC = iC; vR = iA.zw;
          vec2 uv = ( wp - uMin ) * uInv;
          gl_Position = vec4( uv * 2.0 - 1.0, 0.0, 1.0 );
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vL; varying vec4 vC; varying vec2 vR;
        void main(){
          float d = length( vL ); float w;
          if ( vR.y > 0.0 ) {
            float x = ( d - vR.x ) / vR.y;
            w = exp( -x * x * 2.0 ) + ( d < vR.x ? 0.3 * exp( -( vR.x - d ) / ( vR.y * 5.0 ) ) : 0.0 );
          } else {
            float q = clamp( 1.0 - d * d / ( vR.x * vR.x ), 0.0, 1.0 ); w = q * q;
          }
          vec3 c = vC.rgb * w;
          float L = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
          gl_FragColor = vec4( c, L * ( vC.a + 50.0 ) );
        }`,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, blendEquationAlpha: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false;
    lmScene.add(this.mesh);
    this.g = g; this.max = max; this.n = 0;
  }
  begin() { this.n = 0; }
  add(x, z, r, R, G, B, h = 4, ring = 0) {
    if (this.n >= this.max || (R + G + B) < 1e-4) return;
    const o = this.n * 4;
    this.A[o] = x; this.A[o + 1] = z; this.A[o + 2] = r; this.A[o + 3] = ring;
    this.C[o] = R; this.C[o + 1] = G; this.C[o + 2] = B; this.C[o + 3] = h;
    this.n++;
  }
  end() { this.g.instanceCount = this.n; this.aA.needsUpdate = true; this.aC.needsUpdate = true; }
}
const LM = new LMBatch(9000);

// ---------------------------------------------------------------- billboards
class SpriteBatch {
  constructor(max, mode = 'add', shape = 0, order = 10) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.P = new Float32Array(max * 4); this.C = new Float32Array(max * 4);
    this.aP = new THREE.InstancedBufferAttribute(this.P, 4).setUsage(THREE.DynamicDrawUsage);
    this.aC = new THREE.InstancedBufferAttribute(this.C, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iP', this.aP); g.setAttribute('iC', this.aC);
    g.instanceCount = 0;
    const add = mode === 'add';
    const mat = new THREE.ShaderMaterial({
      uniforms: { uShape: { value: shape } },
      vertexShader: /* glsl */`
        attribute vec4 iP; attribute vec4 iC; varying vec2 vUv; varying vec4 vC;
        void main(){
          vec4 mv = modelViewMatrix * vec4( iP.xyz, 1.0 );
          mv.xy += position.xy * iP.w;
          vUv = position.xy; vC = iC;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform float uShape; varying vec2 vUv; varying vec4 vC;
        void main(){
          float d2 = dot( vUv, vUv );
          if ( d2 > 1.0 ) discard;
          float f;
          if ( uShape < 0.5 ) f = exp( -d2 * 3.2 ) * ( 1.0 - d2 );
          else if ( uShape < 1.5 ) f = ( exp( -d2 * 18.0 ) + 0.16 * exp( -d2 * 3.5 ) ) * ( 1.0 - d2 );
          else f = ( 1.0 - d2 ) * ( 1.0 - d2 );
          ${add ? 'gl_FragColor = vec4( vC.rgb * vC.a * f, 1.0 );' : 'gl_FragColor = vec4( vC.rgb, vC.a * f );'}
        }`,
      transparent: true, depthWrite: false, fog: false,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    scene.add(this.mesh);
    this.g = g; this.max = max; this.n = 0;
  }
  begin() { this.n = 0; }
  add(x, y, z, size, r, g, b, a = 1) {
    if (this.n >= this.max) return;
    const o = this.n * 4;
    this.P[o] = x; this.P[o + 1] = y; this.P[o + 2] = z; this.P[o + 3] = size;
    this.C[o] = r; this.C[o + 1] = g; this.C[o + 2] = b; this.C[o + 3] = a;
    this.n++;
  }
  end() { this.g.instanceCount = this.n; this.aP.needsUpdate = true; this.aC.needsUpdate = true; }
}
const SPR_SMOKE = new SpriteBatch(1500, 'alpha', 2, 8);
const SPR_GLOW = new SpriteBatch(4000, 'add', 0, 11);
const SPR_SPARK = new SpriteBatch(30000, 'add', 1, 12);

// ---------------------------------------------------------------- volumetric beams
const GEO_CONE = new THREE.CylinderGeometry(1, 0.015, 1, 40, 1, true).translate(0, 0.5, 0);
const GEO_LASER = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0);
const BEAM_VS = /* glsl */`
varying vec3 vN; varying vec3 vV; varying float vA;
void main(){
  vA = position.y;
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  vN = normalize( normalMatrix * normal ); vV = normalize( -mv.xyz );
  gl_Position = projectionMatrix * mv;
}`;
const BEAM_FS = /* glsl */`
uniform vec3 uColor; uniform float uI; uniform float uEdge; uniform float uFall; uniform float uStart;
varying vec3 vN; varying vec3 vV; varying float vA;
void main(){
  float e = pow( abs( dot( normalize( vN ), normalize( vV ) ) ), uEdge );
  float a = clamp( vA, 0.0, 1.0 );
  float f = pow( 1.0 - a, uFall ) * smoothstep( 0.0, max( uStart, 1e-4 ), a );
  gl_FragColor = vec4( min( uColor * ( uI * e * f ), vec3( 20.0 ) ), 1.0 );
}`;
function makeBeam(geo = GEO_CONE, edge = 1.6, fall = 1.4, start = 0.02) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uI: { value: 0 }, uEdge: { value: edge }, uFall: { value: fall }, uStart: { value: start } },
    vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 9;
  scene.add(m);
  return m;
}
function poseBeam(m, x, y, z, dx, dy, dz, len, rad, col, I) {
  m.position.set(x, y, z);
  quatFromDir(dx, dy, dz, m.quaternion);
  m.scale.set(rad, len, rad);
  m.material.uniforms.uColor.value.setRGB(col[0], col[1], col[2]);
  m.material.uniforms.uI.value = I;
  m.visible = I > 1e-4;
}

// ---------------------------------------------------------------- point lights (fixed set)
const PL = [];
for (let i = 0; i < 16; i++) {
  const l = new THREE.PointLight(0xffffff, 0, 40, 2);
  l.castShadow = false; scene.add(l); PL.push(l);
}
function setPL(i, x, y, z, c, I, dist) {
  const l = PL[i]; l.position.set(x, y, z); l.color.setRGB(c[0], c[1], c[2]); l.intensity = I; l.distance = dist;
}
