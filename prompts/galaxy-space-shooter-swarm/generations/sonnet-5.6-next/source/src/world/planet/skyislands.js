// ASCENDANT WP-B3 - SKY ISLANDS: Pandora-style floating islands over lush biomes (deterministic, hashed lattice cells, instanced, cheap).
//   island = smooth rocky body + hanging roots + glowing crystal spikes + lush top (grass, glowing trees/crystals) + animated waterfall ribbons turning to mist.
//   <= ~16 draws (5 island templates + 1 ribbon mesh, x2 depth passes), CPU ~0.1-0.2 ms. View-space maths only; aerial perspective + sun via ATMOS_GLSL.
//   API (via Planet): planet.skyIslands.list(posUniv, radius) -> [{id,centerUniv,radius,altitude,ground,hasFall,glow}], .setQuality(q), .enabled
import * as THREE from 'three';
import { SHARED_GLSL } from '../../core/engine.js';
import { ATMOS_GLSL } from '../atmosphere.js';
import { BIOME } from './terrain-fn.js';
import { bindSharedUniforms } from './material.js';

const TAU = Math.PI * 2;
const NA = 44, NR = 28; // body azimuth x profile resolution
const NTPL = 5;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------------------------------------------------------ hash / noise
function hash3(ix, iy, iz, seed) {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(iz | 0, 0x9e3779b1) ^ (seed | 0);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
function rngFrom(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function vn(x, y, z, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const c = (a, b, d) => hash3(ix + a, iy + b, iz + d, seed) / 4294967296;
  const x00 = c(0, 0, 0) + (c(1, 0, 0) - c(0, 0, 0)) * u, x10 = c(0, 1, 0) + (c(1, 1, 0) - c(0, 1, 0)) * u;
  const x01 = c(0, 0, 1) + (c(1, 0, 1) - c(0, 0, 1)) * u, x11 = c(0, 1, 1) + (c(1, 1, 1) - c(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}

// ------------------------------------------------------------------------------------------------------------------ island template geometry
// unit island: radius ~1, rim at y=0, lush top dome above, rocky belly below. aInfo = (kind, glow, rand, t)
// kind: 0 body 1 root 2 underside crystal 3 trunk 4 canopy 5 top crystal
class Geo {
  constructor() { this.p = []; this.i = []; this.f = []; }
  v(x, y, z, kind, glow, rnd, t) { const k = this.p.length / 3; this.p.push(x, y, z); this.f.push(kind, glow, rnd, t); return k; }
  /** flat triangle, wound to face away from `c` */
  tri(a, b, c, ctr, kind, glow, rnd) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const out = nx * (a[0] - ctr[0]) + ny * (a[1] - ctr[1]) + nz * (a[2] - ctr[2]);
    const [p0, p1, p2] = out >= 0 ? [a, b, c] : [a, c, b];
    const k = this.v(p0[0], p0[1], p0[2], kind, glow, rnd, 0); this.v(p1[0], p1[1], p1[2], kind, glow, rnd, 0); this.v(p2[0], p2[1], p2[2], kind, glow, rnd, 0);
    this.i.push(k, k + 1, k + 2);
  }
}

function bodyPoint(P, seed, az, s, out) {
  const lob = 1 + P.lobeAmp * (0.6 * Math.sin(az * P.l1 + P.ph1) + 0.4 * Math.sin(az * P.l2 + P.ph2));
  let rho, y;
  if (s <= 0.5) { const q = s / 0.5; rho = q; y = P.dome * (1 - Math.pow(q, 2.2)); }
  else { const u = (s - 0.5) / 0.5; rho = Math.pow(1 - Math.pow(u, 0.85), P.pw); y = -P.depth * Math.pow(u, 0.95); }
  const ca = Math.cos(az), sa = Math.sin(az), u2 = s > 0.5 ? (s - 0.5) * 2 : 0;
  const n = vn(ca * P.k + 3.1, sa * P.k + 7.7, u2 * 2.2, seed);   // ridges running down the belly
  const n2 = vn(ca * 9 + 1.3, sa * 9 + 4.1, s * 6, seed + 1);
  const bulge = 1 + 0.12 * Math.sin(Math.PI * Math.min(1, u2 * 1.25));          // belly bulge under the rim: chunky rock mass, not a cone
  const r = rho * bulge * lob * (1 + (n - 0.5) * P.rough * (0.2 + 1.4 * u2) + (n2 - 0.5) * 0.05);
  out[0] = ca * r; out[1] = y + (n2 - 0.5) * 0.05 * (1 - u2 * 0.3); out[2] = sa * r;
  return out;
}

function addTube(G, pts, radii, sides, kind, glowFn, rnd) {
  const base = G.p.length / 3, n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)];
    let ax = q[0] - o[0], ay = q[1] - o[1], az = q[2] - o[2]; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
    // orthonormal (a, b) with a x b = axis
    let rx = Math.abs(ax) < 0.8 ? 1 : 0, ry = rx ? 0 : 1; // reference vector
    let a0 = ay * 0 - az * ry, a1 = az * rx - ax * 0, a2 = ax * ry - ay * rx; const l = Math.hypot(a0, a1, a2) || 1; a0 /= l; a1 /= l; a2 /= l;
    const b0 = ay * a2 - az * a1, b1 = az * a0 - ax * a2, b2 = ax * a1 - ay * a0; // axis x a  => b  (so a x b = axis)
    const t = i / (n - 1), r = radii[i], gl = glowFn ? glowFn(t) : 0;
    for (let s = 0; s < sides; s++) {
      const ph = (s / sides) * TAU, c = Math.cos(ph), sn = Math.sin(ph);
      G.v(p[0] + (a0 * c + b0 * sn) * r, p[1] + (a1 * c + b1 * sn) * r, p[2] + (a2 * c + b2 * sn) * r, kind, gl, rnd, t);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) {
    const s1 = (s + 1) % sides, a = base + i * sides + s, b = base + i * sides + s1, c = base + (i + 1) * sides + s, d = base + (i + 1) * sides + s1;
    G.i.push(a, b, c, b, d, c);
  }
}
function addCrystal(G, c, dir, rad, len, sides, kind, glow, rnd) { // faceted spike: base ring + tip (+ small back tip)
  const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1, d = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
  const rx = Math.abs(d[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  let a = [d[1] * rx[2] - d[2] * rx[1], d[2] * rx[0] - d[0] * rx[2], d[0] * rx[1] - d[1] * rx[0]]; const al = Math.hypot(...a) || 1; a = a.map((x) => x / al);
  const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
  const tip = [c[0] + d[0] * len, c[1] + d[1] * len, c[2] + d[2] * len], back = [c[0] - d[0] * len * 0.25, c[1] - d[1] * len * 0.25, c[2] - d[2] * len * 0.25];
  const ring = [];
  for (let s = 0; s < sides; s++) { const ph = (s / sides) * TAU + rnd, cs = Math.cos(ph), sn = Math.sin(ph); ring.push([c[0] + (a[0] * cs + b[0] * sn) * rad, c[1] + (a[1] * cs + b[1] * sn) * rad, c[2] + (a[2] * cs + b[2] * sn) * rad]); }
  const ctr = [c[0] + d[0] * len * 0.3, c[1] + d[1] * len * 0.3, c[2] + d[2] * len * 0.3];
  for (let s = 0; s < sides; s++) { const n1 = ring[(s + 1) % sides]; G.tri(ring[s], n1, tip, ctr, kind, glow, rnd); G.tri(ring[s], n1, back, ctr, kind, glow * 0.5, rnd); }
}
function addBlob(G, c, rx, ry, rz, kind, glowBase, rnd) { // flat-shaded icosahedron: low-poly alien canopy
  const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map((v) => { const l = Math.hypot(...v); return [c[0] + (v[0] / l) * rx, c[1] + (v[1] / l) * ry, c[2] + (v[2] / l) * rz]; });
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < F.length; k++) G.tri(V[F[k][0]], V[F[k][1]], V[F[k][2]], c, kind, (rnd * 7 + k * 0.37) % 1 > 0.8 ? 1 : glowBase, rnd);
}

/** Build one island template. Returns { geometry, rim: Float32Array(NA) (rim radius per azimuth index), depth }. */
function buildTemplate(seed, crystalBias) {
  const rnd = rngFrom(seed);
  const P = { pw: 0.70 + rnd() * 0.32, depth: 0.75 + rnd() * 0.75, dome: 0.15 + rnd() * 0.17, lobeAmp: 0.08 + rnd() * 0.17, l1: 2 + Math.floor(rnd() * 3), l2: 4 + Math.floor(rnd() * 4), ph1: rnd() * TAU, ph2: rnd() * TAU, rough: 0.14 + rnd() * 0.2, k: 2.5 + rnd() * 3 };
  const G = new Geo(), tmp = [0, 0, 0], a0 = [0, 0, 0];
  // body grid
  for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) { bodyPoint(P, seed, (i / NA) * TAU, j / NR, tmp); G.v(tmp[0], tmp[1], tmp[2], 0, 0, ((i * 7 + j * 13) % 17) / 17, j / NR); }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
    const i1 = (i + 1) % NA, a = j * NA + i, b = j * NA + i1, c = (j + 1) * NA + i, d = (j + 1) * NA + i1;
    G.i.push(a, b, c, b, d, c);
  }
  const rim = new Float32Array(NA);
  for (let i = 0; i < NA; i++) { bodyPoint(P, seed, (i / NA) * TAU, 0.5, tmp); rim[i] = Math.hypot(tmp[0], tmp[2]); }
  // hanging roots (glowing tips)
  const nRoots = 12 + Math.floor(rnd() * 12);
  for (let r = 0; r < nRoots; r++) {
    const az = rnd() * TAU, s = 0.57 + rnd() * 0.32; bodyPoint(P, seed, az, s, a0);
    const len = (0.35 + rnd() * 1.15) * (1.15 - (s - 0.5)), sway = rnd() * TAU, swA = 0.05 + rnd() * 0.12, r0 = 0.018 + rnd() * 0.03;
    const pts = [], radii = [], SEG = 9;
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG;
      pts.push([a0[0] + Math.cos(az) * 0.1 * len * t + Math.sin(sway + t * 4) * swA * t, a0[1] + 0.02 - len * t, a0[2] + Math.sin(az) * 0.1 * len * t + Math.cos(sway * 1.3 + t * 3.2) * swA * t]);
      radii.push(r0 * (1 - t) + 0.004);
    }
    addTube(G, pts, radii, 6, 1, (t) => smooth(0.62, 1, t), rnd());
  }
  // underside crystal spikes (glowing)
  const nSp = Math.floor((5 + rnd() * 5) * (1 + crystalBias));
  for (let k = 0; k < nSp; k++) {
    const az = rnd() * TAU, s = 0.55 + rnd() * 0.3; bodyPoint(P, seed, az, s, a0);
    addCrystal(G, a0, [Math.cos(az) * 0.35, -1, Math.sin(az) * 0.35], 0.04 + rnd() * 0.06, 0.18 + rnd() * 0.4 * (1 + crystalBias * 0.5), 5, 2, 1, rnd() * TAU);
  }
  // lush top: trees (trunk + faceted glowing canopy), top crystals
  const nTree = 6 + Math.floor(rnd() * 9);
  for (let k = 0; k < nTree; k++) {
    const az = rnd() * TAU, rho = 0.08 + rnd() * 0.72; bodyPoint(P, seed, az, rho * 0.5, a0);
    const h = 0.12 + rnd() * 0.22, r0 = 0.016 + rnd() * 0.014, lean = (rnd() - 0.5) * 0.08;
    const pts = [[a0[0], a0[1] - 0.02, a0[2]], [a0[0] + lean * 0.4, a0[1] + h * 0.5, a0[2]], [a0[0] + lean, a0[1] + h, a0[2] + lean * 0.5]];
    addTube(G, pts, [r0, r0 * 0.8, r0 * 0.5], 5, 3, null, rnd());
    const cr = 0.07 + rnd() * 0.1; addBlob(G, [a0[0] + lean, a0[1] + h + cr * 0.45, a0[2] + lean * 0.5], cr, cr * 0.65, cr, 4, 0.12, rnd());
  }
  const nTop = 3 + Math.floor(rnd() * 5) + Math.floor(crystalBias * 4);
  for (let k = 0; k < nTop; k++) {
    const az = rnd() * TAU, rho = 0.1 + rnd() * 0.75; bodyPoint(P, seed, az, rho * 0.5, a0);
    addCrystal(G, a0, [(rnd() - 0.5) * 0.5, 1, (rnd() - 0.5) * 0.5], 0.025 + rnd() * 0.035, 0.1 + rnd() * 0.28, 4, 5, 1, rnd() * TAU);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(G.p), 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(G.f), 4));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(G.i), 1));
  g.computeVertexNormals();
  return { geometry: g, rim, depth: P.depth, dome: P.dome };
}

function buildRibbon() {
  const SEG = 14, p = [], idx = [];
  for (let k = 0; k <= SEG; k++) { const v = k / SEG; p.push(-0.5, v, 0, 0.5, v, 0); }
  for (let k = 0; k < SEG; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------------------------------------------------------ shaders
const ISL_VS = /* glsl */ `
attribute vec4 aInfo;
attribute vec4 aInst;     // x fade, y seed, z glow scale
varying vec3 vViewPos; varying vec3 vNormV; varying vec3 vNormL; varying vec3 vLocal; varying vec4 vInfo; varying vec4 vInst;
void main() {
  vec4 mv = modelViewMatrix * (instanceMatrix * vec4(position, 1.0));
  vViewPos = mv.xyz;
  vNormV = normalize(normalMatrix * (mat3(instanceMatrix) * normal));
  vNormL = normal; vLocal = position; vInfo = aInfo; vInst = aInst;
  gl_Position = projectionMatrix * mv;
}`;
const ISL_FS = /* glsl */ `
precision highp float;
${SHARED_GLSL}
${ATMOS_GLSL}
uniform vec3 uUpView, uGrass, uRockA, uRockB, uGlowA, uGlowB;
uniform float uGlowK;
varying vec3 vViewPos; varying vec3 vNormV; varying vec3 vNormL; varying vec3 vLocal; varying vec4 vInfo; varying vec4 vInst;
float h13(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn3(vec3 x) {
  vec3 p = floor(x), w = x - p; vec3 u = w * w * (3.0 - 2.0 * w);
  return mix(mix(mix(h13(p), h13(p + vec3(1, 0, 0)), u.x), mix(h13(p + vec3(0, 1, 0)), h13(p + vec3(1, 1, 0)), u.x), u.y),
             mix(mix(h13(p + vec3(0, 0, 1)), h13(p + vec3(1, 0, 1)), u.x), mix(h13(p + vec3(0, 1, 1)), h13(p + vec3(1, 1, 1)), u.x), u.y), u.z);
}
void main() {
  float dth = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (vInst.x < dth) discard;                       // dithered distance fade (no sorting, no blending)
  vec3 N = normalize(vNormV), L = normalize(uSunDirView), Nl = normalize(vNormL);
  float kind = vInfo.x, glow = vInfo.y;
  vec3 sd = vec3(vInst.y * 17.0);
  float n1 = vn3(vLocal * 5.0 + sd), n2 = vn3(vLocal * 17.0 + sd + 3.1);
  vec3 col; vec3 emis = vec3(0.0); float spec = 0.0;
  if (kind < 0.5) {                                 // rocky body
    float strata = 0.5 + 0.5 * sin(vLocal.y * 24.0 + n1 * 5.0);
    vec3 rock = mix(uRockA, uRockB, strata * 0.55 + n2 * 0.45);
    float up = smoothstep(0.34, 0.70, Nl.y + (n1 - 0.5) * 0.4);
    vec3 grass = uGrass * (0.65 + 0.7 * n2);
    rock *= mix(0.45, 1.0, smoothstep(-1.0, 0.1, vLocal.y)) * (0.75 + 0.5 * n1);   // belly falls into shadow, strata brightness varies
    col = mix(rock, grass, up);
    float vein = smoothstep(0.955, 0.992, 1.0 - abs(n1 * 2.0 - 1.0)) * (1.0 - up) * step(0.45, n2);
    emis = uGlowA * vein * 1.5;                      // glowing veins in the belly
    float dots = smoothstep(0.84, 0.93, vn3(vLocal * 46.0 + sd)) * up;
    emis += uGlowB * dots * 1.6;                     // bioluminescent flowers
  } else if (kind < 1.5) {                           // hanging roots, glowing tips
    col = vec3(0.075, 0.05, 0.035) * (0.6 + 0.8 * n2);
    emis = uGlowA * glow * 5.0;
  } else if (kind < 2.5) {                           // underside crystals
    col = vec3(0.04, 0.07, 0.09);
    emis = mix(uGlowA, uGlowB, step(0.5, fract(vInst.y * 7.0 + vInfo.z * 3.0))) * (1.6 + 2.2 * n2);
    spec = 0.6;
  } else if (kind < 3.5) {                           // trunks
    col = vec3(0.10, 0.065, 0.045) * (0.7 + 0.6 * n2);
  } else if (kind < 4.5) {                           // canopy (faceted, glowing patches)
    col = uGrass * (1.9 + 0.8 * n2) * vec3(0.8, 1.15, 0.9);
    emis = uGlowB * glow * 0.42 + uGlowA * glow * 0.35;
  } else {                                           // top crystals
    col = vec3(0.05, 0.07, 0.10);
    emis = mix(uGlowA, uGlowB, step(0.5, fract(vInst.y * 3.0 + vInfo.z * 5.0))) * (3.0 + 4.0 * glow);
    spec = 0.8;
  }
  vec3 sunC = uSunColor * asc_sunTransmittance(vViewPos);
  vec3 amb = asc_skyAmbient(vViewPos, N) + vec3(0.004, 0.005, 0.007);
  float ndl = max(dot(N, L), 0.0);
  float wrap = (kind > 3.5 && kind < 4.5) ? 0.35 : 0.0;                    // foliage translucency
  ndl = max((dot(N, L) + wrap) / (1.0 + wrap), 0.0);
  float down = clamp(-dot(N, uUpView), 0.0, 1.0);
  vec3 bounce = uGrass * 0.7 * down * (sunC * 0.10 + amb * 3.0);            // green bounce light on the belly from the jungle below
  vec3 rad = col * (sunC * ndl + amb + bounce);
  if (spec > 0.0) { vec3 H = normalize(L + normalize(-vViewPos)); rad += sunC * pow(max(dot(N, H), 0.0), 60.0) * spec; }
  float elev = dot(L, uUpView);
  float dusk = 1.0 + 3.5 * (1.0 - smoothstep(-0.05, 0.35, elev));          // bioluminescence blooms at dawn/dusk
  rad += emis * dusk * uGlowK * vInst.z;
  rad = asc_aerial(rad, vViewPos);
  gl_FragColor = vec4(rad, 1.0);
}`;
const RIB_VS = /* glsl */ `
attribute vec4 aInst;
uniform vec3 uUpView;
varying vec2 vUv; varying vec3 vViewPos; varying vec4 vInst;
void main() {
  vec3 c = (modelViewMatrix * (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0))).xyz;
  float width = length(instanceMatrix[0].xyz), len = length(instanceMatrix[1].xyz);
  float v = position.y;
  vec3 axis = -uUpView;
  vec3 side = normalize(cross(axis, normalize(c)));
  float widen = 1.0 + 3.5 * smoothstep(0.70, 1.0, v);                    // spreads into mist
  vec3 p = c + axis * (v * len) + side * (position.x * width * widen);
  vViewPos = p; vUv = vec2(position.x + 0.5, v); vInst = aInst;
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;
const RIB_FS = /* glsl */ `
precision highp float;
${SHARED_GLSL}
${ATMOS_GLSL}
uniform vec3 uUpView, uGlowA;
varying vec2 vUv; varying vec3 vViewPos; varying vec4 vInst;
void main() {
  float v = vUv.y, x = vUv.x - 0.5, t = uTime;
  float s1 = sin(x * 38.0 + sin(v * 7.0 - t * 5.0) * 2.2 + vInst.y * 9.0), s2 = sin(x * 71.0 - v * 31.0 + t * 9.0);
  float streak = 0.55 + 0.25 * s1 + 0.2 * s2;
  float edge = 1.0 - smoothstep(0.28, 0.5, abs(x));
  float top = smoothstep(0.0, 0.04, v), mist = smoothstep(0.70, 1.0, v);
  float body = (1.0 - mist) * edge * top * (0.4 + 0.6 * streak);
  float cloud = mist * (1.0 - smoothstep(0.0, 0.5, abs(x))) * (1.0 - smoothstep(0.90, 1.0, v)) * (0.75 + 0.25 * sin(x * 9.0 + t * 0.7 + v * 5.0));
  float a = clamp(body * 0.88 + cloud * 0.7, 0.0, 1.0) * vInst.x;
  vec3 L = normalize(uSunDirView);
  vec3 sunC = uSunColor * asc_sunTransmittance(vViewPos);
  vec3 amb = asc_skyAmbient(vViewPos, -L) + vec3(0.01);
  float elev = dot(L, uUpView), dusk = 1.0 + 2.5 * (1.0 - smoothstep(-0.05, 0.35, elev));
  vec3 col = vec3(0.80, 0.93, 1.0) * (sunC * 0.48 + amb * 3.2) + uGlowA * 0.9 * dusk * (body + cloud * 0.5);
  col = asc_aerial(col, vViewPos);
  gl_FragColor = vec4(col * a, a);                   // premultiplied
}`;

// ------------------------------------------------------------------------------------------------------------------ palettes
const PAL = {
  jungle: { grass: [0.05, 0.22, 0.06], rockA: [0.055, 0.062, 0.072], rockB: [0.15, 0.158, 0.17], glowA: [0.04, 0.95, 0.72], glowB: [1.0, 0.22, 0.62], crystal: 0.0 },
  terran: { grass: [0.08, 0.20, 0.05], rockA: [0.085, 0.085, 0.09], rockB: [0.2, 0.19, 0.18], glowA: [0.25, 0.80, 1.0], glowB: [1.0, 0.68, 0.28], crystal: 0.0 },
  crystal: { grass: [0.17, 0.09, 0.33], rockA: [0.07, 0.06, 0.15], rockB: [0.20, 0.15, 0.32], glowA: [0.20, 0.85, 1.0], glowB: [1.0, 0.20, 0.90], crystal: 1.0 },
};
const LUSH = { jungle: [BIOME.JUNGLE, BIOME.FOREST, BIOME.FUNGAL, BIOME.SWAMP, BIOME.GRASSLAND, BIOME.SAVANNA], terran: [BIOME.FOREST, BIOME.JUNGLE, BIOME.FUNGAL, BIOME.SWAMP, BIOME.GRASSLAND], crystal: [BIOME.CRYSTAL, BIOME.FUNGAL, BIOME.ROCK, BIOME.SNOW] };

export class SkyIslands {
  /** planets whose climate/type suits: jungle | terran (life > 0.5) | crystal (alien life > 0.2) */
  static suits(desc) {
    const life = desc.climate && desc.climate.life != null ? desc.climate.life : 0;
    return (desc.type === 'jungle' && life > 0.5) || (desc.type === 'terran' && life > 0.5) || (desc.type === 'crystal' && life > 0.2);
  }
  constructor(planet, engine, opts = {}) {
    this.pl = planet; this.engine = engine; this.desc = planet.desc; this.T = planet.terrain; this.R = planet.R;
    this.type = PAL[this.desc.type] ? this.desc.type : 'terran'; const pal = PAL[this.type];
    this.seed = (this.desc.seed ^ 0x51ab5) | 0;
    this.enabled = true;
    this.C = 700;                                        // lattice cell (m): ~1 candidate per C^2 of surface
    this.density = this.type === 'jungle' ? 0.62 : this.type === 'crystal' ? 0.5 : 0.42;
    this.maxD = 6500; this.maxN = 40; this.fallsOn = true; this.quality = 1;
    this.cache = new Map(); this.active = []; this._cell = [NaN, NaN, NaN]; this._vis = []; this._visList = []; this._cnt = new Int32Array(NTPL); this._starved = false; this._wait = 0; this._cmp = (a, c) => a.dist - c.dist;
    this._v = new THREE.Vector3(); this._u = new THREE.Vector3(); this._ref = new THREE.Vector3(); this._camInv = new THREE.Quaternion(); this._cl = new THREE.Vector3(); this._cs = new THREE.Vector3(); this._qi = new THREE.Quaternion();
    this.time0 = 0;
    // GPU objects
    const cap = 48;
    const uni = Object.assign({}, engine.shared, {
      uUpView: { value: new THREE.Vector3(0, 1, 0) }, uGrass: { value: new THREE.Vector3(...pal.grass) }, uRockA: { value: new THREE.Vector3(...pal.rockA) }, uRockB: { value: new THREE.Vector3(...pal.rockB) },
      uGlowA: { value: new THREE.Vector3(...pal.glowA) }, uGlowB: { value: new THREE.Vector3(...pal.glowB) }, uGlowK: { value: 1.0 },
    });
    this.mat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: ISL_VS, fragmentShader: ISL_FS });
    this.ribMat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, engine.shared, { uUpView: uni.uUpView, uGlowA: uni.uGlowA }), vertexShader: RIB_VS, fragmentShader: RIB_FS,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    bindSharedUniforms(this.mat, engine); bindSharedUniforms(this.ribMat, engine);
    this.tpl = [];
    const bound = new THREE.Sphere(new THREE.Vector3(), this.maxD + 800);
    for (let t = 0; t < NTPL; t++) {
      const T = buildTemplate(hash3(t, 7, 3, this.seed), pal.crystal);
      T.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
      const mesh = new THREE.InstancedMesh(T.geometry, this.mat, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.boundingSphere = bound.clone(); mesh.visible = false; mesh.name = 'skyisland-' + t;
      engine.scene.add(mesh); T.mesh = mesh; this.tpl.push(T);
    }
    const rg = buildRibbon();
    rg.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3 * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.rib = new THREE.InstancedMesh(rg, this.ribMat, cap * 3);
    this.rib.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.rib.count = 0; this.rib.boundingSphere = bound.clone(); this.rib.visible = false; this.rib.renderOrder = 5; this.rib.name = 'skyisland-falls';
    engine.scene.add(this.rib);
    this.stats = { active: 0, shown: 0, falls: 0, cells: 0 };
    this.progReady = true; this._prewarm(engine);
  }

  /** compile the island + ribbon programs in the background (dummy instanced meshes sharing the materials) so the first appearance never hitches; drawing waits for it. */
  _prewarm(engine) {
    try {
      const r = engine.renderer; if (!r || !r.compileAsync || engine.noPrewarm) return;
      const mk = (mat, ribbon) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); if (!ribbon) { g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(12), 4)); } g.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); const m = new THREE.InstancedMesh(g, mat, 1); m.frustumCulled = false; return m; };
      const sc = new THREE.Scene(), a = mk(this.mat, false), b = mk(this.ribMat, true); sc.add(a, b);
      const prev = r.getRenderTarget(); r.setRenderTarget(engine.hdr || null);
      const pr = r.compileAsync(sc, engine.camera); r.setRenderTarget(prev);
      this.progReady = false; this._compiling = true;
      const done = () => { this.progReady = true; this._compiling = false; a.geometry.dispose(); b.geometry.dispose(); if (this._matDisposePending) { this._matDisposePending = false; this.mat.dispose(); this.ribMat.dispose(); } };
      pr.then(done, done);
    } catch (e) { this.progReady = true; this._compiling = false; }
  }

  setQuality(q) {
    const k = q === 'ultra' ? 1 : q === 'medium' ? 0.55 : 0.85;
    this.quality = k; this.maxN = Math.round(40 * (q === 'ultra' ? 1.2 : q === 'medium' ? 0.6 : 1)); this.maxD = 6500 * (q === 'medium' ? 0.8 : q === 'ultra' ? 1.1 : 1);
    this.fallsOn = true; this._cell[0] = NaN; // force regather
  }

  // ---------------------------------------------------------------------------------------------------------- deterministic cell -> island
  _cellKey(ix, iy, iz) { return ((ix + 8192) * 16384 + (iy + 8192)) * 16384 + (iz + 8192); }
  _island(ix, iy, iz) {
    const key = this._cellKey(ix, iy, iz);
    let d = this.cache.get(key);
    if (d !== undefined) return d;
    d = null;
    const h = hash3(ix, iy, iz, this.seed), r = rngFrom(h);
    if (r() < this.density) {
      const C = this.C, px = (ix + r()) * C, py = (iy + r()) * C, pz = (iz + r()) * C, L = Math.hypot(px, py, pz) || 1;
      const dx = px / L, dy = py / L, dz = pz / L, T = this.T;
      const hg = T.height(dx, dy, dz), sea = T.seaLevel == null ? -1e9 : T.seaLevel;
      if (hg > sea + 3) {
        const b = T.biome(dx, dy, dz, hg);
        if (LUSH[this.type].includes(b.id) && (b.hum > 0.42 || this.type === 'crystal')) {
          const size = 55 + 200 * Math.pow(r(), 1.7), alt = 150 + 750 * r();
          const falls = [];
          const nf = size > 85 ? (r() < 0.62 ? (r() < 0.3 ? 2 : 1) : 0) : (r() < 0.25 ? 1 : 0);
          for (let k = 0; k < nf; k++) falls.push({ az: r() * TAU, w: 4 + size * 0.07 * (0.6 + r() * 0.8), lenJ: r() });
          d = { id: key, ix, iy, iz, dx, dy, dz, ground: hg, alt, rad: this.R + hg + alt, size, tpl: Math.floor(r() * NTPL), yaw0: r() * TAU, yawRate: (r() - 0.5) * 0.05,
            bobAmp: 2 + r() * 5, bobPer: 18 + r() * 24, bobPh: r() * TAU, seed: r(), falls, glow: r() };
        }
      }
    }
    this.cache.set(key, d === null ? 0 : d);
    return d === null ? 0 : d;
  }
  /** gather candidate cells (shell filter: cell centre within half a cell of the surface sphere => ~1 cell per C^2) */
  _gather(cl, rad, out, budget = 1e9) {
    this._starved = false;
    const C = this.C, R = this.R, n = Math.ceil(rad / C) + 1, cx = Math.floor(cl.x / C), cy = Math.floor(cl.y / C), cz = Math.floor(cl.z / C);
    for (let ix = cx - n; ix <= cx + n; ix++) for (let iy = cy - n; iy <= cy + n; iy++) for (let iz = cz - n; iz <= cz + n; iz++) {
      const ex = (ix + 0.5) * C, ey = (iy + 0.5) * C, ez = (iz + 0.5) * C, L = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (Math.abs(L - R) > C * 0.5) continue;
      if (budget <= 0 && !this.cache.has(this._cellKey(ix, iy, iz))) { this._starved = true; continue; }
      if (!this.cache.has(this._cellKey(ix, iy, iz))) budget--;
      const d = this._island(ix, iy, iz);
      if (d) { const ax = d.dx * R - cl.x, ay = d.dy * R - cl.y, az = d.dz * R - cl.z; if (ax * ax + ay * ay + az * az <= rad * rad) out.push(d); } // disc, not the whole cube
    }
    return out;
  }

  /** islands within `radius` m of a universe position (deterministic; bobbing ignored). For the film director. */
  list(posUniv, radius = 3000, out = []) {
    const b = this.pl.body, cl = this._cl.copy(posUniv).sub(b.centerUniv).applyQuaternion(this._qi.copy(b.quat).invert());
    const cand = this._gather(this._cs.copy(cl).normalize().multiplyScalar(this.R), Math.min(radius + 400, 14000), []);
    for (const d of cand) {
      const c = new THREE.Vector3(d.dx, d.dy, d.dz).multiplyScalar(d.rad);
      if (c.distanceTo(cl) > radius) continue;
      out.push({ id: d.id, centerUniv: c.applyQuaternion(b.quat).add(b.centerUniv), radius: d.size, altitude: d.alt, ground: d.ground, hasFall: d.falls.length > 0, glow: d.glow, size: d.size * 2 });
    }
    return out;
  }

  // ---------------------------------------------------------------------------------------------------------- frame
  update(dt, engine) {
    if (!this.enabled) return;
    const C = this.C, cs = this._cs.copy(this.pl.camDir).multiplyScalar(this.R); // camera projected onto the surface shell (cells live on the shell, islands sit above the terrain)
    const cx = Math.floor(cs.x / C), cy = Math.floor(cs.y / C), cz = Math.floor(cs.z / C);
    // only meaningful near the ground: skip entirely when the camera is above the islands' altitude band + view range
    this.near = this.pl.camR - this.R < this.T.maxHeight + 900 + this.maxD + 500;
    if (!this.near) { this.active.length = 0; this._cell[0] = NaN; return; }
    if (cx !== this._cell[0] || cy !== this._cell[1] || cz !== this._cell[2] || this._starved) {
      this._cell[0] = cx; this._cell[1] = cy; this._cell[2] = cz;
      this.active.length = 0;
      this._gather(cs, this.maxD * 1.05, this.active, 14);   // <= 14 new cells (terrain+biome evaluations) per frame: no spike when crossing cells
      if (this.cache.size > 20000) this.cache.clear();
      this.stats.cells = this.cache.size;
    }
  }
  sync(engine) {
    const t0 = this.pl.profile ? performance.now() : 0;
    this._sync(engine);
    if (this.pl.profile) { const d = performance.now() - t0; this.stats.syncMs = (this.stats.syncMs || d) * 0.95 + d * 0.05; }
  }
  _sync(engine) {
    const hide = () => { for (const t of this.tpl) { t.mesh.count = 0; t.mesh.visible = false; } this.rib.count = 0; this.rib.visible = false; };
    if (this.progReady === false && ++this._wait > 900) this.progReady = true; // safety
    if (!this.enabled || !this.near || !this.active.length || this.progReady === false) { hide(); this.stats.shown = 0; return; }
    const pl = this.pl, b = pl.body, q = b.quat, t = engine.time, cam = engine.camPos;
    this._camInv.copy(engine.camQuat).invert();
    this._ref.set(1, 0.31, 0.17).normalize().applyQuaternion(q);
    // planet-up at the camera, in view space (dusk factor + belly bounce)
    this.mat.uniforms.uUpView.value.copy(pl.camDir).applyQuaternion(q).applyQuaternion(this._camInv);
    bindSharedUniforms(this.mat, engine); bindSharedUniforms(this.ribMat, engine);
    // distance-sort the active set
    const vis = this._vis; let nv = 0;
    for (const d of this.active) {
      const U = this._u.set(d.dx, d.dy, d.dz).applyQuaternion(q);
      const bob = d.bobAmp * Math.sin((TAU * t) / d.bobPer + d.bobPh), rad = d.rad + bob;
      const p = this._v.copy(U).multiplyScalar(rad).add(b.centerUniv).sub(cam);
      const dist = p.length();
      if (dist > this.maxD) continue;
      let r = vis[nv]; if (!r) r = vis[nv] = { d: null, x: 0, y: 0, z: 0, ux: 0, uy: 0, uz: 0, dist: 0 };
      r.d = d; r.x = p.x; r.y = p.y; r.z = p.z; r.ux = U.x; r.uy = U.y; r.uz = U.z; r.dist = dist; nv++;
    }
    const arr = this._visList; arr.length = nv; for (let i = 0; i < nv; i++) arr[i] = vis[i];
    arr.sort(this._cmp);
    const n = Math.min(arr.length, this.maxN);
    const cnt = this._cnt; cnt.fill(0); let nr = 0;
    const ribA = this.rib.geometry.getAttribute('aInst'), ribM = this.rib.instanceMatrix.array;
    for (let i = 0; i < n; i++) {
      const r = arr[i], d = r.d, T = this.tpl[d.tpl], m = T.mesh, k = cnt[d.tpl]++;
      const fade = 1 - smooth(this.maxD * 0.74, this.maxD, r.dist), S = d.size;
      // basis: Y = up, X = yawed reference, Z = X x Y
      const dot = this._ref.x * r.ux + this._ref.y * r.uy + this._ref.z * r.uz;
      let rx = this._ref.x - r.ux * dot, ry = this._ref.y - r.uy * dot, rz = this._ref.z - r.uz * dot; const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
      const yaw = d.yaw0 + d.yawRate * t, c = Math.cos(yaw), s = Math.sin(yaw);
      const cxv = r.uy * rz - r.uz * ry, cyv = r.uz * rx - r.ux * rz, czv = r.ux * ry - r.uy * rx;   // U x right0
      const X0 = rx * c + cxv * s, X1 = ry * c + cyv * s, X2 = rz * c + czv * s;
      const Z0 = X1 * r.uz - X2 * r.uy, Z1 = X2 * r.ux - X0 * r.uz, Z2 = X0 * r.uy - X1 * r.ux;       // X x Y
      const a = m.instanceMatrix.array, o = k * 16;
      a[o] = X0 * S; a[o + 1] = X1 * S; a[o + 2] = X2 * S; a[o + 3] = 0; a[o + 4] = r.ux * S; a[o + 5] = r.uy * S; a[o + 6] = r.uz * S; a[o + 7] = 0;
      a[o + 8] = Z0 * S; a[o + 9] = Z1 * S; a[o + 10] = Z2 * S; a[o + 11] = 0; a[o + 12] = r.x; a[o + 13] = r.y; a[o + 14] = r.z; a[o + 15] = 1;
      const ia = m.geometry.getAttribute('aInst'); ia.array[k * 4] = fade; ia.array[k * 4 + 1] = d.seed; ia.array[k * 4 + 2] = 0.55 + 0.9 * d.glow; ia.array[k * 4 + 3] = 0;
      if (this.fallsOn) for (let f = 0; f < d.falls.length && nr < 144; f++) {
        const F = d.falls[f], ai = Math.round(((F.az / TAU) * NA)) % NA, rr = T.rim[ai] * 0.93 * S, lx = Math.cos(F.az) * rr, lz = Math.sin(F.az) * rr, ly = 0.02 * S;
        const sx = r.x + X0 * lx + r.ux * ly + Z0 * lz, sy = r.y + X1 * lx + r.uy * ly + Z1 * lz, sz = r.z + X2 * lx + r.uz * ly + Z2 * lz;
        const len = Math.max(60, Math.min(d.alt - 40, T.depth * S + 140 + F.lenJ * 380));
        const o2 = nr * 16;
        ribM[o2] = F.w; ribM[o2 + 1] = 0; ribM[o2 + 2] = 0; ribM[o2 + 3] = 0; ribM[o2 + 4] = 0; ribM[o2 + 5] = len; ribM[o2 + 6] = 0; ribM[o2 + 7] = 0;
        ribM[o2 + 8] = 0; ribM[o2 + 9] = 0; ribM[o2 + 10] = 1; ribM[o2 + 11] = 0; ribM[o2 + 12] = sx; ribM[o2 + 13] = sy; ribM[o2 + 14] = sz; ribM[o2 + 15] = 1;
        ribA.array[nr * 4] = fade; ribA.array[nr * 4 + 1] = d.seed + f; ribA.array[nr * 4 + 2] = 0; ribA.array[nr * 4 + 3] = 0; nr++;
      }
    }
    for (let ti = 0; ti < NTPL; ti++) { const m = this.tpl[ti].mesh; m.count = cnt[ti]; m.visible = cnt[ti] > 0; m.instanceMatrix.needsUpdate = true; m.geometry.getAttribute('aInst').needsUpdate = true; }
    this.rib.count = nr; this.rib.visible = nr > 0; this.rib.instanceMatrix.needsUpdate = true; ribA.needsUpdate = true;
    this.stats.active = this.active.length; this.stats.shown = n; this.stats.falls = nr;
  }

  dispose() {
    for (const t of this.tpl) { this.engine.scene.remove(t.mesh); t.geometry.dispose(); t.mesh.dispose && t.mesh.dispose(); }
    this.engine.scene.remove(this.rib); this.rib.geometry.dispose(); this.cache.clear(); this.active.length = 0;
    if (this._compiling) { this._matDisposePending = true; setTimeout(() => { if (this._matDisposePending) { this._matDisposePending = false; this.mat.dispose(); this.ribMat.dispose(); } }, 4000); } else { this.mat.dispose(); this.ribMat.dispose(); }
  }
}
