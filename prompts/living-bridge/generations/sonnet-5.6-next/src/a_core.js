import * as THREE from 'three';

// ------------------------------------------------------------------ configuration
const Q = new URLSearchParams(location.search);
const RENDER_MODE = Q.get('render') === '1';
const FILM_LEN = 24, FPS = 30;
const CFG = RENDER_MODE
  ? { out: 1080, ss: 2, msaa: 4, sub: 7, shutter: 0.28 / 30, shadow: 4096, aoTaps: 22, volSteps: 44, dofStep: 0.62, live: false }
  : { out: Math.min(1080, Math.max(480, Math.min(innerWidth, innerHeight))), ss: 1, msaa: 4, sub: 1, shutter: 0, shadow: 2048, aoTaps: 10, volSteps: 20, dofStep: 1.15, live: true };
for (const [k, key] of [['ss', 'ss'], ['sub', 'sub'], ['msaa', 'msaa'], ['size', 'out']]) if (Q.has(k)) CFG[key] = Number(Q.get(k));
const DEBUG_VIEW = Q.get('view') || '';

// ------------------------------------------------------------------ small math
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const fract = x => x - Math.floor(x);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => Math.sqrt(-2 * Math.log(f() + 1e-9)) * Math.cos(TAU * f());
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  return f;
}

function hashI(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hashI(xi, yi, 0), hashI(xi + 1, yi, 0), u), lerp(hashI(xi, yi + 1, 0), hashI(xi + 1, yi + 1, 0), u), v) * 2 - 1;
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const a = lerp(lerp(hashI(xi, yi, zi), hashI(xi + 1, yi, zi), u), lerp(hashI(xi, yi + 1, zi), hashI(xi + 1, yi + 1, zi), u), v);
  const b = lerp(lerp(hashI(xi, yi, zi + 1), hashI(xi + 1, yi, zi + 1), u), lerp(hashI(xi, yi + 1, zi + 1), hashI(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w) * 2 - 1;
}
function fbm2(x, y, oct = 4) { let a = 0.5, s = 0; for (let i = 0; i < oct; i++) { s += a * noise2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 5.3; a *= 0.5; } return s; }
function fbm3(x, y, z, oct = 4) { let a = 0.5, s = 0; for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); x = x * 2.02 + 11.7; y = y * 2.02 + 3.1; z = z * 2.02 + 7.9; a *= 0.5; } return s; }

// Catmull-Rom through scalar keys [[x, value], ...] with non-uniform x (cubic Hermite, finite-difference tangents).
function spline1(keys, x) {
  const n = keys.length;
  if (x <= keys[0][0]) return keys[0][1];
  if (x >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (x > keys[i + 1][0]) i++;
  const [x0, p0] = keys[i], [x1, p1] = keys[i + 1], h = x1 - x0, t = (x - x0) / h;
  const m0 = i > 0 ? (p1 - keys[i - 1][1]) / (x1 - keys[i - 1][0]) : (p1 - p0) / h;
  const m1 = i + 2 < n ? (keys[i + 2][1] - p0) / (keys[i + 2][0] - x0) : (p1 - p0) / h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * h * m1;
}
function splineN(keys, x, dim) { const out = []; for (let d = 0; d < dim; d++) out.push(spline1(keys.map(k => [k[0], k[1][d]]), x)); return out; }

// Quaternion from an ant-style basis: forward (+Z local) and approximate up (+Y local). Writes xyzw into out[o..o+3].
function quatFromFU(fx, fy, fz, ux, uy, uz, out, o) {
  let fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
  // right-handed: X = U x F, Y = F x X, Z = F
  let xx = uy * fz - uz * fy, xy = uz * fx - ux * fz, xz = ux * fy - uy * fx;
  let xl = Math.hypot(xx, xy, xz);
  if (xl < 1e-6) { xx = fz; xy = 0; xz = -fx; xl = Math.hypot(xx, xy, xz) || 1; }
  xx /= xl; xy /= xl; xz /= xl;
  const yx = fy * xz - fz * xy, yy = fz * xx - fx * xz, yz = fx * xy - fy * xx;
  const m00 = xx, m01 = yx, m02 = fx, m10 = xy, m11 = yy, m12 = fy, m20 = xz, m21 = yz, m22 = fz;
  const tr = m00 + m11 + m22;
  let x, y, z, w;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); w = 0.25 / s; x = (m21 - m12) * s; y = (m02 - m20) * s; z = (m10 - m01) * s; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); w = (m21 - m12) / s; x = 0.25 * s; y = (m01 + m10) / s; z = (m02 + m20) / s; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); w = (m02 - m20) / s; x = (m01 + m10) / s; y = 0.25 * s; z = (m12 + m21) / s; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = 0.25 * s; }
  out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = w;
}
function quatSlerp4(a, b, t, out) {
  let [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  let d = ax * bx + ay * by + az * bz + aw * bw;
  if (d < 0) { d = -d; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let s0, s1;
  if (d > 0.9995) { s0 = 1 - t; s1 = t; }
  else { const th = Math.acos(d), st = Math.sin(th); s0 = Math.sin((1 - t) * th) / st; s1 = Math.sin(t * th) / st; }
  out[0] = ax * s0 + bx * s1; out[1] = ay * s0 + by * s1; out[2] = az * s0 + bz * s1; out[3] = aw * s0 + bw * s1;
  const l = Math.hypot(out[0], out[1], out[2], out[3]); out[0] /= l; out[1] /= l; out[2] /= l; out[3] /= l;
  return out;
}
function quatApply(q, o, x, y, z) { // rotate (x,y,z) by q[o..o+3]
  const qx = q[o], qy = q[o + 1], qz = q[o + 2], qw = q[o + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  return [x + qw * tx + (qy * tz - qz * ty), y + qw * ty + (qz * tx - qx * tz), z + qw * tz + (qx * ty - qy * tx)];
}

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.setPixelRatio(1);
renderer.setSize(CFG.out, CFG.out, true);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
renderer.sortObjects = true;
document.body.appendChild(renderer.domElement);
const GPU_NAME = (() => {
  const gl = renderer.getContext(); const d = gl.getExtension('WEBGL_debug_renderer_info');
  return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
})();
window.__gpu = GPU_NAME;
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
renderer.domElement.addEventListener('webglcontextlost', () => { window.__lost = true; });

const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const FS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
function fsPass(fragmentShader, uniforms, extra = {}) {
  const mat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
  const mesh = new THREE.Mesh(fsGeo, mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  return { mat, u: uniforms, run(target) { renderer.setRenderTarget(target); renderer.render(scene, fsCam); } };
}
