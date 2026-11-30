import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const TAU = Math.PI * 2, LOOP = 12;
const QS = new URLSearchParams(location.search);
const RENDER = QS.get('render') === '1';
const T0 = performance.now();

// ───────── deterministic random / noise ─────────
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash3(x, y, z) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
const hash2 = (x, z) => hash3(x, 913, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
function vnoise2(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi; const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); const a = hash3(xi, 0, zi), b = hash3(xi + 1, 0, zi), c = hash3(xi, 0, zi + 1), d = hash3(xi + 1, 0, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm2(x, z, oct = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise2(x * f + i * 17.3, z * f - i * 9.1); n += a; a *= 0.5; f *= 2; } return s / n; }
function vnoise3(x, y, z) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf); const L = (a, b, t) => a + (b - a) * t; return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v), L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w); }
function fbm3(x, y, z, oct = 3) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise3(x * f + i * 11.7, y * f + i * 5.3, z * f - i * 7.9); n += a; a *= 0.5; f *= 2; } return s / n; }

// ───────── colour helpers (0xRRGGBB ints, sRGB) ─────────
function mixc(a, b, t) { const ar = a >> 16 & 255, ag = a >> 8 & 255, ab = a & 255, br = b >> 16 & 255, bg = b >> 8 & 255, bb = b & 255; return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t); }
function shade(c, f) { const r = Math.min(255, (c >> 16 & 255) * f), g = Math.min(255, (c >> 8 & 255) * f), b = Math.min(255, (c & 255) * f); return (r << 16) | (g << 8) | (b | 0); }
const SOLID = 0x01000000, EMIS = 0x02000000, WATER = 0x04000000, NOJIT = 0x08000000, GLOW2 = 0x10000000;
const E = (c) => c | EMIS;            // emissive voxel
const E2 = (c) => c | EMIS | GLOW2;   // strong emissive voxel

// ───────── voxel grid ─────────
class Vox {
  constructor(x0, y0, z0, x1, y1, z1) {
    this.x0 = x0; this.y0 = y0; this.z0 = z0; this.nx = x1 - x0; this.ny = y1 - y0; this.nz = z1 - z0;
    this.sz = this.nx; this.sy = this.nx * this.nz;
    this.d = new Uint32Array(this.nx * this.ny * this.nz);
  }
  ok(x, y, z) { return x > this.x0 && x < this.x0 + this.nx - 1 && y > this.y0 && y < this.y0 + this.ny - 1 && z > this.z0 && z < this.z0 + this.nz - 1; }
  i(x, y, z) { return (x - this.x0) + (z - this.z0) * this.sz + (y - this.y0) * this.sy; }
  get(x, y, z) { return this.ok(x, y, z) ? this.d[this.i(x, y, z)] : 0; }
  col(c, x, y, z) { if (typeof c === 'number') return c; if (Array.isArray(c)) return c[(hash3(x * 3 + 1, y * 5 + 2, z * 7 + 3) * c.length) | 0]; return c(x, y, z); }
  set(x, y, z, c) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (!this.ok(x, y, z)) return; const v = this.col(c, x, y, z); if (v === undefined || v < 0) return; this.d[this.i(x, y, z)] = v ? (v | SOLID) : 0; }
  setIfEmpty(x, y, z, c) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (!this.ok(x, y, z)) return; const i = this.i(x, y, z); if (this.d[i]) return; const v = this.col(c, x, y, z); if (v) this.d[i] = v | SOLID; }
  setIfSolid(x, y, z, c) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (!this.ok(x, y, z)) return; const i = this.i(x, y, z); if (!this.d[i]) return; const v = this.col(c, x, y, z); if (v) this.d[i] = v | SOLID; }
  box(x0, y0, z0, x1, y1, z1, c) { if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0]; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, c); }
  cyl(cx, cz, r, y0, y1, c) { const R = Math.ceil(r), r2 = r * r; for (let y = y0; y <= y1; y++) for (let z = Math.floor(cz - R); z <= Math.ceil(cz + R); z++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) { const dx = x - cx, dz = z - cz; if (dx * dx + dz * dz <= r2) this.set(x, y, z, c); } }
  // frustum / cone along +y : radius r0 at y0 → r1 at y1
  cone(cx, cz, r0, r1, y0, y1, c) { for (let y = y0; y <= y1; y++) { const t = y1 === y0 ? 0 : (y - y0) / (y1 - y0), r = r0 + (r1 - r0) * t, R = Math.ceil(r), r2 = r * r; for (let z = Math.floor(cz - R); z <= Math.ceil(cz + R); z++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) { const dx = x - cx, dz = z - cz; if (dx * dx + dz * dz <= r2) this.set(x, y, z, c); } } }
  ell(cx, cy, cz, rx, ry, rz, c) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x - cx) / rx, dy = (y - cy) / ry, dz = (z - cz) / rz; if (dx * dx + dy * dy + dz * dz <= 1) this.set(x, y, z, c); } }
  sph(cx, cy, cz, r, c) { this.ell(cx, cy, cz, r, r, r, c); }
  line(x0, y0, z0, x1, y1, z1, r, c) { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.ceil(L * 2)); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t; if (r <= 0.5) this.set(Math.round(x), Math.round(y), Math.round(z), c); else this.sph(x, y, z, r, c); } }
  // top solid voxel y in column (searching down from yTop), or null
  top(x, z, yTop, yBot) { for (let y = yTop; y >= yBot; y--) if (this.get(x, y, z)) return y; return null; }
}

// ───────── mesher: face culling + baked per-vertex AO ─────────
const AO_CURVE = [0.57, 0.72, 0.87, 1.0];
function meshVox(V, opt = {}) {
  const { nx, ny, nz, d, x0, y0, z0 } = V, SZ = nx, SY = nx * nz, stride = [1, SY, SZ];
  const F = [[0, 1, 1, 2], [0, -1, 2, 1], [1, 1, 2, 0], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 1, 0]];
  const nOff = new Int32Array(6), cOff = new Int32Array(72), cPos = new Int8Array(72), nrm = new Int8Array(18);
  for (let f = 0; f < 6; f++) {
    const [a, s, u, v] = F[f]; nOff[f] = s * stride[a]; nrm[f * 3 + a] = s * 127;
    for (let c = 0; c < 4; c++) {
      const cu = (c === 1 || c === 2) ? 1 : 0, cv = c >= 2 ? 1 : 0, su = cu ? 1 : -1, sv = cv ? 1 : -1, k = (f * 4 + c) * 3;
      cOff[k] = nOff[f] + su * stride[u]; cOff[k + 1] = nOff[f] + sv * stride[v]; cOff[k + 2] = nOff[f] + su * stride[u] + sv * stride[v];
      const p = [0, 0, 0]; p[a] = s > 0 ? 1 : 0; p[u] = cu; p[v] = cv; cPos[k] = p[0]; cPos[k + 1] = p[1]; cPos[k + 2] = p[2];
    }
  }
  const cnt = [0, 0, 0];
  for (let y = 1; y < ny - 1; y++) for (let z = 1; z < nz - 1; z++) { let i = y * SY + z * SZ + 1; for (let x = 1; x < nx - 1; x++, i++) { const v = d[i]; if (!v) continue; const cat = (v & WATER) ? 2 : (v & EMIS) ? 1 : 0; for (let f = 0; f < 6; f++) if (d[i + nOff[f]] === 0) cnt[cat]++; } }
  const fl = !!opt.float, ox = opt.ox || 0, oy = opt.oy || 0, oz = opt.oz || 0;
  const P = cnt.map(n => fl ? new Float32Array(n * 12) : new Int16Array(n * 12)), N = cnt.map(n => new Int8Array(n * 12)), C = cnt.map(n => new Uint8Array(n * 12));
  const I = cnt.map(n => n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6)), Ph = new Uint8Array(cnt[1] * 8), q = [0, 0, 0];
  const ao = [3, 3, 3, 3], jitAmt = opt.jit === undefined ? 0.1 : opt.jit;
  for (let y = 1; y < ny - 1; y++) for (let z = 1; z < nz - 1; z++) {
    let i = y * SY + z * SZ + 1;
    for (let x = 1; x < nx - 1; x++, i++) {
      const v = d[i]; if (!v) continue;
      const cat = (v & WATER) ? 2 : (v & EMIS) ? 1 : 0, r = (v >>> 16) & 255, g = (v >>> 8) & 255, b = v & 255;
      const wx = x + x0, wy = y + y0, wz = z + z0;
      const jit = (cat === 1 || (v & NOJIT)) ? 1 : 1 - jitAmt / 2 + jitAmt * hash3(wx, wy, wz);
      for (let f = 0; f < 6; f++) {
        if (d[i + nOff[f]] !== 0) continue;
        const n = q[cat]++, p = P[cat], nn = N[cat], cc = C[cat], ii = I[cat];
        for (let c = 0; c < 4; c++) {
          const k = (f * 4 + c) * 3, o = n * 12 + c * 3;
          p[o] = wx + cPos[k] - ox; p[o + 1] = wy + cPos[k + 1] - oy; p[o + 2] = wz + cPos[k + 2] - oz;
          nn[o] = nrm[f * 3]; nn[o + 1] = nrm[f * 3 + 1]; nn[o + 2] = nrm[f * 3 + 2];
          let a = 3;
          if (cat !== 1) { const s1 = d[i + cOff[k]] !== 0, s2 = d[i + cOff[k + 1]] !== 0, cr = d[i + cOff[k + 2]] !== 0; a = (s1 && s2) ? 0 : 3 - (s1 + s2 + cr); }
          ao[c] = a; const m = jit * AO_CURVE[a];
          cc[o] = Math.min(255, r * m); cc[o + 1] = Math.min(255, g * m); cc[o + 2] = Math.min(255, b * m);
        }
        const vb = n * 4, ib = n * 6;
        if (ao[0] + ao[2] >= ao[1] + ao[3]) { ii[ib] = vb; ii[ib + 1] = vb + 1; ii[ib + 2] = vb + 2; ii[ib + 3] = vb; ii[ib + 4] = vb + 2; ii[ib + 5] = vb + 3; }
        else { ii[ib] = vb + 1; ii[ib + 1] = vb + 2; ii[ib + 2] = vb + 3; ii[ib + 3] = vb + 1; ii[ib + 4] = vb + 3; ii[ib + 5] = vb; }
        if (cat === 1) { const ph = (hash3(wx * 7 + 1, wy * 3 + 5, wz * 5 + 9) * 255) | 0, gn = (v & GLOW2) ? 255 : 128; for (let c = 0; c < 4; c++) { Ph[n * 8 + c * 2] = ph; Ph[n * 8 + c * 2 + 1] = gn; } }
      }
    }
  }
  const mk = (cat) => {
    if (!cnt[cat]) return null; const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P[cat], 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N[cat], 3, true)); geo.setAttribute('color', new THREE.BufferAttribute(C[cat], 3, true));
    if (cat === 1) geo.setAttribute('ph', new THREE.BufferAttribute(Ph, 2, true));
    geo.setIndex(new THREE.BufferAttribute(I[cat], 1)); geo.computeBoundingSphere(); geo.computeBoundingBox(); return geo;
  };
  return { solid: mk(0), emis: mk(1), water: mk(2), faces: cnt[0] + cnt[1] + cnt[2] };
}

// ───────── shared materials ─────────
const U = { uTime: { value: 0 } };
const GAMMA_PATCH = '#include <color_vertex>\n#ifdef USE_COLOR\n vColor.rgb = pow(vColor.rgb, vec3(2.2));\n#endif';
const matVox = new THREE.MeshLambertMaterial({ vertexColors: true });
matVox.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', GAMMA_PATCH); };
const matEmis = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uGain: { value: 1.55 } },
  vertexShader: `attribute vec3 color; attribute vec2 ph; varying vec3 vC; uniform float uTime; uniform float uGain;
    void main(){ float k = floor(2.0 + ph.x*6.0); float tw = 0.8 + 0.2*sin(6.2831853*(uTime/12.0*k + ph.x*9.0));
      vC = pow(color, vec3(2.2)) * uGain * tw * (0.4 + ph.y*1.2); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.0); }`
});
const matWater = new THREE.MeshLambertMaterial({ vertexColors: true });
matWater.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = U.uTime;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
    .replace('#include <color_vertex>', GAMMA_PATCH)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = position; vWn = normal;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWp; varying vec3 vWn;\nfloat h21(vec2 p){ p=fract(p*vec2(0.1234,0.4562)+0.37); p+=dot(p,p+45.32); return fract(p.x*p.y); }')
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 wn = normalize(vWn);
      vec3 cell = floor(vWp - wn*0.5);
      float ph = 6.2831853*uTime/12.0;
      float hh = h21(cell.xz);
      vec3 spark = vec3(0.0);
      if (abs(wn.y) > 0.5) {
        float w = sin(cell.x*0.37 + cell.z*0.21 + ph*4.0) + sin(cell.z*0.43 - cell.x*0.17 - ph*3.0 + 1.7) + 0.7*sin((cell.x-cell.z)*0.9 + ph*6.0 + hh*6.28);
        diffuseColor.rgb *= 1.0 + 0.07*w;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72,0.97,0.94), smoothstep(1.5,2.3,w)*0.5);
        float k = 3.0 + floor(hh*9.0);
        float tw = pow(max(0.0, sin(ph*k + hh*40.0)), 20.0) * step(0.88, h21(cell.xz+3.7));
        spark = vec3(1.0,0.9,0.72)*tw*1.5;
      } else {
        float col = h21(cell.xz*1.31+2.0);
        float s = fract(cell.y/19.0 + col*7.0 + uTime*(3.0+floor(col*2.99))/6.0);
        float foam = smoothstep(0.5,0.97,s) * (0.55 + 0.45*h21(cell.xz*0.7+cell.y*0.13));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96,1.0,1.0), 0.1+0.62*foam);
      }`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += spark;');
};

// build THREE objects from a voxel grid
function voxObject(V, opt = {}) {
  const m = meshVox(V, opt), grp = new THREE.Group();
  if (m.solid) { const s = new THREE.Mesh(m.solid, matVox); s.castShadow = s.receiveShadow = true; grp.add(s); }
  if (m.emis) { const e = new THREE.Mesh(m.emis, matEmis); grp.add(e); }
  if (m.water) { const w = new THREE.Mesh(m.water, matWater); w.receiveShadow = true; grp.add(w); }
  grp.userData.faces = m.faces; return grp;
}
// a tiny model builder: fn(V) paints into a small grid; geometry is centred on (cx, y0, cz)
function model(sx, sy, sz, fn, opt = {}) {
  const V = new Vox(-1, -1, -1, sx + 1, sy + 1, sz + 1); fn(V);
  return voxObject(V, Object.assign({ float: true, ox: opt.ox === undefined ? sx / 2 : opt.ox, oy: opt.oy || 0, oz: opt.oz === undefined ? sz / 2 : opt.oz }, opt));
}
function cloneModel(g) { const c = new THREE.Group(); for (const ch of g.children) { const m = new THREE.Mesh(ch.geometry, ch.material); m.castShadow = ch.castShadow; m.receiveShadow = ch.receiveShadow; c.add(m); } return c; }

// closed Catmull-Rom helper with arc-length parametrisation
class Path {
  constructor(pts, closed = true, tension = 0.5) {
    this.curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), closed, 'catmullrom', tension);
    this.curve.arcLengthDivisions = Math.max(400, pts.length * 60); this.len = this.curve.getLength(); this.closed = closed;
  }
  at(u, out = new THREE.Vector3()) { if (this.closed) u = ((u % 1) + 1) % 1; else u = clamp(u, 0, 1); return this.curve.getPointAt(u, out); }
  tan(u, out = new THREE.Vector3()) { if (this.closed) u = ((u % 1) + 1) % 1; else u = clamp(u, 0, 1); return this.curve.getTangentAt(u, out); }
}

const scene = new THREE.Scene();
const updaters = [];   // functions (t) => void, pure functions of loop time
