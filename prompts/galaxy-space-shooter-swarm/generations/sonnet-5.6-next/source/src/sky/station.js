// D2 station v2 (art pass): a huge procedural orbital station. buildStation(seed, { kind: 'ring' | 'spire' | 'derelict', scale }) ->
//   { group, update, sync, dispose, attach(engine), radius, scale, setScale(s), dockPoints[], dockPointUniv(i,outPos,outDir), centerUniv, quat, setBounce(dir, rgb), spin }
// Model units are metres of a 1.6 km-radius station; `scale` (world m per model m, set from desc.radius by the factory) shrinks it to the world's size.
// ring: layered/segmented habitat ring + counter-rotating inner ring, spindle with glowing reactor waist + engine cluster, sun-tracking solar wings, radiators,
//       docking arms with pulsing beacons + landing-light cones, antenna dishes/masts, thousands of flickering instanced window lights (bright on the night side),
//       small ships (docked + flying with engine glows), emissive accent bands, rim-lit panelled hull. spire / derelict reuse the same kit.
import * as THREE from 'three';
import { Rng, hash32 } from '../core/rng.js';
import { NOISE_GLSL } from './glsl.js';
import { sunDirAt } from './state.js';

const TAU = Math.PI * 2;
const WHITE = [1, 1, 1];
const Y = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _s = new THREE.Vector3(), _col = new THREE.Color();

// ------------------------------------------------------------------------------------------------------------------ geometry builder
class GB {
  constructor() { this.P = []; this.N = []; this.U = []; this.T = []; this.W = []; this.m = new THREE.Matrix4(); this.nm = new THREE.Matrix3(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); }
  setM(m) { this.m.copy(m); this.nm.getNormalMatrix(this.m); return this; }
  reset() { return this.setM(_m.identity()); }
  _v(p, n, u, v, t, w) {
    const a = this._a.set(p[0], p[1], p[2]).applyMatrix4(this.m); this.P.push(a.x, a.y, a.z);
    const b = this._b.set(n[0], n[1], n[2]).applyMatrix3(this.nm).normalize(); this.N.push(b.x, b.y, b.z);
    this.U.push(u, v); this.T.push(t[0], t[1], t[2]); this.W.push(w);
  }
  quad(p, n, uv, tone, win) {
    const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2], vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    const an = [(n[0][0] + n[2][0]) * 0.5, (n[0][1] + n[2][1]) * 0.5, (n[0][2] + n[2][2]) * 0.5];
    const ord = gx * an[0] + gy * an[1] + gz * an[2] >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    if (!uv) {
      const ax = Math.abs(an[0]), ay = Math.abs(an[1]), az = Math.abs(an[2]);
      uv = p.map((q) => (ax >= ay && ax >= az ? [q[2], q[1]] : ay >= az ? [q[0], q[2]] : [q[0], q[1]]));
    }
    for (const k of ord) this._v(p[k], n[k], uv[k][0], uv[k][1], tone || WHITE, win || 0);
  }
  box(cx, cy, cz, sx, sy, sz, tone, win) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const f = (pts, nn) => this.quad(pts, [nn, nn, nn, nn], null, tone, win);
    f([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]);
    f([[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]], [-1, 0, 0]);
    f([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0]);
    f([[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], [0, -1, 0]);
    f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
    f([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1]);
  }
  /** box with its own placement matrix (position, yaw about Y, size) without disturbing the current matrix */
  boxAt(px, py, pz, yaw, sx, sy, sz, tone, win) {
    const keep = this.m.clone();
    _q.setFromAxisAngle(Y, yaw); _m.compose(_v.set(px, py, pz), _q, _s.set(1, 1, 1)); _m.premultiply(keep); this.setM(_m);
    this.box(0, 0, 0, sx, sy, sz, tone, win);
    this.setM(keep);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setAttribute('aTone', new THREE.Float32BufferAttribute(this.T, 3));
    g.setAttribute('aWin', new THREE.Float32BufferAttribute(this.W, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** surface of revolution about Y; prof: [{r,y,win?,tone?}] (edge j starts at point j); outward normal = (dy,-dr) of the edge */
function revolve(gb, prof, segs, o = {}) {
  const n = prof.length, edges = o.closed ? n : n - 1;
  const s = [0];
  for (let j = 0; j < edges; j++) { const a = prof[j], b = prof[(j + 1) % n]; s.push(s[j] + Math.hypot(b.r - a.r, b.y - a.y)); }
  const arc = o.arc || TAU;
  for (let i = 0; i < segs; i++) {
    if (o.skip && o.skip(i, segs)) continue;
    const a0 = (i / segs) * arc, a1 = ((i + 1) / segs) * arc;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const mt = o.toneFn ? o.toneFn(i, segs) : null;
    for (let j = 0; j < edges; j++) {
      const A = prof[j], B = prof[(j + 1) % n];
      const dr = B.r - A.r, dy = B.y - A.y, L = Math.hypot(dr, dy);
      if (L < 1e-6) continue;
      const nr = dy / L, ny = -dr / L, ru = (A.r + B.r) * 0.5 + 1e-3;
      const p00 = [A.r * c0, A.y, A.r * s0], p10 = [A.r * c1, A.y, A.r * s1], p11 = [B.r * c1, B.y, B.r * s1], p01 = [B.r * c0, B.y, B.r * s0];
      const n0 = [nr * c0, ny, nr * s0], n1 = [nr * c1, ny, nr * s1];
      let tone = A.tone || WHITE; if (mt) tone = [tone[0] * mt[0], tone[1] * mt[1], tone[2] * mt[2]];
      gb.quad([p00, p10, p11, p01], [n0, n1, n1, n0], [[a0 * ru, s[j]], [a1 * ru, s[j]], [a1 * ru, s[j + 1]], [a0 * ru, s[j + 1]]], tone, A.win || 0);
    }
  }
}
/** radius of an open revolve profile at height y (largest r where the profile is vertical) */
function profileRadius(prof, y) {
  let best = 0;
  for (let i = 0; i < prof.length - 1; i++) {
    const a = prof[i], b = prof[i + 1], lo = Math.min(a.y, b.y), hi = Math.max(a.y, b.y);
    if (y < lo || y > hi) continue;
    const r = hi - lo < 1e-6 ? Math.max(a.r, b.r) : a.r + ((y - a.y) / (b.y - a.y)) * (b.r - a.r);
    if (r > best) best = r;
  }
  return best;
}
/** thin emissive loop (accent band) at radius R / height y, `th` radial thickness, `h` height. mode in aWin: 0 steady, 1 chase, 2 breathe, 3 plasma */
function emitRing(gb, R, y, h, th, color, mode, segs = 192) {
  revolve(gb, [{ r: R, y: y - h / 2, tone: color, win: mode }, { r: R + th, y: y - h / 2, tone: color, win: mode }, { r: R + th, y: y + h / 2, tone: color, win: mode }, { r: R, y: y + h / 2, tone: color, win: mode }], segs, { closed: true });
}

// ------------------------------------------------------------------------------------------------------------------ shaders
const HULL_VS = /* glsl */ `
attribute vec3 aTone;
varying vec3 vN;
varying vec3 vVP;
varying vec3 vTone;
varying vec2 vUv;
void main() {
  #ifdef USE_INSTANCING
  mat4 im = instanceMatrix;
  #else
  mat4 im = mat4(1.0);
  #endif
  vec4 lp = im * vec4(position, 1.0);
  vec4 mv = modelViewMatrix * lp;
  vVP = mv.xyz;
  vN = normalize(mat3(modelViewMatrix) * (mat3(im) * normal));
  vTone = aTone;
  #ifdef USE_INSTANCING_COLOR
  vTone *= instanceColor;
  #endif
  #ifdef USE_INSTANCING
  vec3 sp = vec3(position.x * length(im[0].xyz), position.y * length(im[1].xyz), position.z * length(im[2].xyz));
  vec3 an = abs(normal);
  vec2 puv = an.x >= an.y && an.x >= an.z ? sp.zy : (an.y >= an.z ? sp.xz : sp.xy);
  vUv = puv + vec2(im[3].x * 0.137 + im[3].z * 0.071, im[3].y * 0.113);
  #else
  vUv = uv;
  #endif
  gl_Position = projectionMatrix * mv;
}`;

const HULL_FS = /* glsl */ `
precision highp float;
varying vec3 vN;
varying vec3 vVP;
varying vec3 vTone;
varying vec2 vUv;
uniform vec3 uSunDirView, uSunColor, uBounceDirView, uBounceCol, uBase;
uniform float uTime, uPanel, uWear, uRim;
${NOISE_GLSL}
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vVP);
  vec2 g = vUv / uPanel;
  vec2 gi = floor(g), gf = fract(g);
  float px = length(fwidth(g));
  float lod = 1.0 - smoothstep(0.14, 0.55, px);
  float seamW = 0.016 + px * 0.5;
  vec2 e = min(gf, 1.0 - gf);
  float seam = 1.0 - smoothstep(seamW * 0.5, seamW, min(e.x, e.y));
  float id = sk_h12(gi);
  float plate = sk_h12(floor(g * 0.25) + 7.0);
  float px6 = px * 6.0;
  float rivet = (1.0 - smoothstep(0.07, 0.11 + px6, length(fract(g * 6.0) - 0.5))) * (1.0 - smoothstep(0.12, 0.45, px6));
  vec2 g2 = g * 2.0; vec2 e2 = min(fract(g2), 1.0 - fract(g2));
  float groove = (1.0 - smoothstep(0.0, 0.025 + px, min(e2.x, e2.y))) * (1.0 - smoothstep(0.10, 0.34, px * 2.0));
  // height field (metres) -> screen-space bump
  float hgt = lod * (-0.20 * seam - 0.05 * groove + 0.07 * plate + 0.05 * rivet) * uPanel * 0.12;
  vec3 dpx = dFdx(vVP), dpy = dFdy(vVP);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
  N = normalize(abs(det) * N - grad);

  vec3 alb = uBase * vTone * (0.80 + 0.20 * id) * (0.86 + 0.28 * plate);
  alb *= mix(vec3(1.0), vec3(0.86, 0.95, 1.12), step(0.74, plate));
  alb *= mix(vec3(1.0), vec3(1.22, 0.86, 0.66), step(0.94, id) * lod);
  float gr = sk_noise(vec3(g * 0.33, 3.1)) * 0.6 + sk_noise(vec3(g * 1.7, 9.0)) * 0.4;
  alb *= mix(1.0, 0.45 + 0.85 * gr, (0.25 + 0.75 * lod) * uWear);
  float ao = 1.0 - 0.62 * seam * lod - 0.25 * groove;
  alb += rivet * 0.05 * lod;

  vec3 L = uSunDirView;
  float ndl = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float rough = 0.28 + 0.45 * id;
  float spec = pow(max(dot(N, H), 0.0), mix(180.0, 24.0, rough)) * (1.0 - 0.45 * rough);
  vec3 col = alb * uSunColor * ndl * ao + uSunColor * spec * (0.5 + 0.7 * seam * lod) * step(0.001, ndl);
  col += alb * uBounceCol * (0.5 + 0.5 * dot(N, uBounceDirView)) * ao;
  col += alb * vec3(0.014, 0.018, 0.030) * (0.4 + 0.6 * uSunColor.x) * ao;
  // rim light: strong on the sun-lit edges, and edges ignite when the sun is behind the structure
  float nv = max(dot(N, V), 0.0);
  float fr = pow(1.0 - nv, 2.4);
  col += uSunColor * fr * smoothstep(-0.05, 0.55, dot(N, L)) * 1.35 * uRim;
  col += uSunColor * vec3(1.0, 0.84, 0.66) * pow(1.0 - nv, 3.0) * pow(max(dot(L, -V), 0.0), 1.4) * 1.5 * uRim;
  col += uSunColor * vec3(0.55, 0.72, 1.0) * 0.03 * fr;
  // bold accent strips on a few panels (teal / amber)
  float acc = step(0.93, id) * (1.0 - smoothstep(0.0, 0.08 + px, e.y)) * lod;
  col += mix(vec3(0.10, 0.85, 1.0), vec3(1.0, 0.50, 0.12), step(0.5, sk_h12(gi + 5.0))) * acc * 6.0;
  gl_FragColor = vec4(col, 1.0);
}`;

const PANEL_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vVP;
varying vec2 vUv;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vVP = mv.xyz; vN = normalize(mat3(modelViewMatrix) * normal); vUv = uv;
  gl_Position = projectionMatrix * mv;
}`;
const PANEL_FS = /* glsl */ `
precision highp float;
varying vec3 vN;
varying vec3 vVP;
varying vec2 vUv;
uniform vec3 uSunDirView, uSunColor, uBounceDirView, uBounceCol;
${NOISE_GLSL}
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vVP);
  vec2 g = vUv / vec2(2.6, 1.3);
  vec2 f = fract(g);
  float px = length(fwidth(g));
  float lod = 1.0 - smoothstep(0.2, 0.7, px);
  vec2 e = min(f, 1.0 - f);
  float line = (1.0 - smoothstep(0.02, 0.05 + px, min(e.x, e.y))) * lod;
  float bf = fract(vUv.x / 13.0);
  float bus = (1.0 - smoothstep(0.0, 0.03 + px * 0.5, min(bf, 1.0 - bf))) * lod;
  float cell = sk_h12(floor(g));
  vec3 alb = mix(vec3(0.030, 0.075, 0.22), vec3(0.055, 0.12, 0.34), cell) * (0.8 + 0.4 * lod * sk_noise(vec3(g * 3.0, 1.0)));
  alb = mix(alb, vec3(0.85, 0.66, 0.34), line * 0.8 + bus * 0.6);                  // golden cell frames
  float ndl = max(dot(N, uSunDirView), 0.0);
  vec3 R = reflect(-uSunDirView, N);
  float spec = pow(max(dot(R, V), 0.0), 26.0);
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 col = alb * uSunColor * ndl + uSunColor * vec3(0.7, 0.85, 1.0) * (spec * 3.2 + fr * 0.45 * (0.3 + ndl));
  col += alb * uBounceCol * (0.5 + 0.5 * dot(N, uBounceDirView)) + alb * 0.02;
  gl_FragColor = vec4(col, 1.0);
}`;

// emissive geometry: aTone = HDR colour, aWin = animation mode (0 steady, 1 chase around a ring, 2 breathe, 3 plasma)
const EMIT_VS = /* glsl */ `
attribute vec3 aTone;
attribute float aWin;
varying vec3 vC;
varying float vMode;
varying vec3 vOP;
varying float vAng;
void main() {
  vC = aTone; vMode = aWin; vOP = position; vAng = atan(position.z, position.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const EMIT_FS = /* glsl */ `
precision highp float;
varying vec3 vC;
varying float vMode;
varying vec3 vOP;
varying float vAng;
uniform float uTime, uAlive;
${NOISE_GLSL}
void main() {
  float k = 1.0;
  if (vMode > 0.5 && vMode < 1.5) k = 0.28 + 0.72 * pow(0.5 + 0.5 * sin(vAng * 18.0 - uTime * 2.2), 3.0);
  else if (vMode > 1.5 && vMode < 2.5) k = 0.80 + 0.20 * sin(uTime * 1.7 + vOP.y * 0.02);
  else if (vMode > 2.5) k = 0.55 + 0.9 * sk_noise(vec3(vOP.xz * 0.04, vOP.y * 0.06 - uTime * 1.4));
  float alive = uAlive;
  if (uAlive < 0.5) alive *= step(0.60, sk_noise(vec3(vAng * 5.0, vOP.y * 0.02, uTime * 2.5)));
  gl_FragColor = vec4(vC * k * alive, 1.0);
}`;

// lights as point sprites: windows (far LOD), beacons, strobes, engine glows, sparks
const PT_VS = /* glsl */ `
attribute vec3 aCol;
attribute vec4 aInfo;     // x size (m), y phase, z flicker amount, w mode (0 window, 1 blink, 2 strobe, 3 steady glow, 4 spark)
attribute vec3 aNrm;
uniform float uTime, uPx, uAlive;
uniform vec3 uSunDirW;
varying vec3 vCol;
varying float vI;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.5);
  float mode = aInfo.w;
  float inten = 1.0, facing = 1.0;
  if (dot(aNrm, aNrm) > 0.01) {
    vec3 nV = normalize(mat3(modelViewMatrix) * aNrm);
    facing = smoothstep(-0.05, 0.28, dot(nV, normalize(-mv.xyz)));
    vec3 nW = normalize(mat3(modelMatrix) * aNrm);
    inten *= mix(1.0, 0.16, smoothstep(0.0, 0.6, dot(nW, uSunDirW)));          // washed out in sunlight, blazing on the night side
  }
  float t = uTime;
  if (mode < 0.5) { float s = t * (0.6 + 2.4 * fract(aInfo.y * 7.31)) + aInfo.y * 61.0; inten *= 1.0 - aInfo.z * smoothstep(0.80, 0.96, sin(s) * 0.5 + 0.5); }
  else if (mode < 1.5) { float ph = fract(t * 0.5 + aInfo.y); inten *= ph < 0.12 ? 1.0 : 0.05; }
  else if (mode < 2.5) { float ph = fract(t * 1.1 + aInfo.y); inten *= (ph < 0.04 || (ph > 0.12 && ph < 0.16)) ? 1.0 : 0.0; }
  else if (mode < 3.5) { inten *= 0.88 + 0.12 * sin(t * 7.0 + aInfo.y * 30.0); }
  else { float ph = fract(t * (1.3 + 2.2 * fract(aInfo.y * 3.7)) + aInfo.y * 13.0); inten *= pow(max(1.0 - ph * 6.0, 0.0), 2.0) * step(0.4, fract(aInfo.y * 91.7)); }
  if (mode < 0.5 || mode > 3.5) inten *= uAlive;
  float sz = aInfo.x * 1100.0 * uPx / dist;
  float k = clamp(sz / 1.7, 0.0, 1.0);
  vCol = aCol; vI = inten * facing * k * k;
  gl_PointSize = clamp(sz, 1.7, 80.0);
  gl_Position = projectionMatrix * mv;
}`;
const PT_FS = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vI;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float r2 = dot(q, q) * 4.0;
  float a = (exp(-r2 * 7.0) + 0.14 / (1.0 + r2 * 30.0)) * vI;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol * a, 1.0);
}`;

// near-LOD window strips (instanced quads)
const WQ_VS = /* glsl */ `
attribute vec2 aPh;
uniform float uTime, uAlive;
uniform vec3 uSunDirW;
varying vec3 vC;
varying vec2 vUv;
varying float vI;
void main() {
  mat4 im = instanceMatrix;
  vec3 nL = normalize(mat3(im) * vec3(0.0, 0.0, 1.0));
  vec3 nW = normalize(mat3(modelMatrix) * nL);
  float inten = mix(1.0, 0.14, smoothstep(0.0, 0.6, dot(nW, uSunDirW)));
  float s = uTime * (0.6 + 2.4 * fract(aPh.x * 7.31)) + aPh.x * 61.0;
  inten *= 1.0 - aPh.y * smoothstep(0.80, 0.96, sin(s) * 0.5 + 0.5);
  vec4 mvp = modelViewMatrix * im * vec4(position, 1.0);
  inten *= mix(0.30, 1.0, smoothstep(25.0, 420.0, -mvp.z));          // close up the strips would just bloom into blobs: dim them
  vI = inten * uAlive;
  vC = instanceColor;
  vUv = uv;
  gl_Position = projectionMatrix * mvp;
}`;
const WQ_FS = /* glsl */ `
precision highp float;
varying vec3 vC;
varying vec2 vUv;
varying float vI;
void main() {
  float ax = smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
  float ay = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
  float grad = 0.75 + 0.5 * vUv.y;
  gl_FragColor = vec4(vC * ax * ay * grad * vI, 1.0);
}`;

// soft additive cones: landing-light beams / engine plumes
const CONE_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vVP;
varying vec2 vUv;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vVP = mv.xyz; vN = normalize(mat3(modelViewMatrix) * normal); vUv = uv;
  gl_Position = projectionMatrix * mv;
}`;
const CONE_FS = /* glsl */ `
precision highp float;
varying vec3 vN;
varying vec3 vVP;
varying vec2 vUv;
uniform vec3 uColor;
uniform float uLen, uTime, uPulse, uK;
void main() {
  vec3 N = normalize(vN), V = normalize(-vVP);
  float t = clamp(vUv.y / uLen, 0.0, 1.0);
  float edge = pow(abs(dot(N, V)), 0.8);
  float a = pow(1.0 - t, 1.8) * (0.08 + 0.92 * edge) * (0.82 + 0.18 * sin(uTime * 3.1 + uPulse * 9.0)) * uK;
  gl_FragColor = vec4(uColor * a, 1.0);
}`;

const LIGHT_VS = /* glsl */ `
attribute vec3 aPh;       // x: phase along the strip, y: speed, z: intensity
uniform float uTime, uAlive;
varying vec3 vCol;
void main() {
  mat4 im = instanceMatrix;
  float c = fract(uTime * aPh.y - aPh.x);
  float pulse = pow(1.0 - c, 6.0);
  vCol = vec3(1.0, 0.82, 0.55) * (0.25 + 9.0 * pulse) * aPh.z * uAlive;
  gl_Position = projectionMatrix * modelViewMatrix * im * vec4(position, 1.0);
}`;
const LIGHT_FS = /* glsl */ `
precision highp float;
varying vec3 vCol;
void main() { gl_FragColor = vec4(vCol, 1.0); }`;

// ------------------------------------------------------------------------------------------------------------------ light field (window strips as instanced quads + point sprites)
class LightField {
  constructor() { this.pos = []; this.nrm = []; this.right = []; this.size = []; this.col = []; this.ph = []; this.fl = []; }
  add(p, n, r, w, h, c, ph, fl) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.right.push(r[0], r[1], r[2]); this.size.push(w, h); this.col.push(c[0], c[1], c[2]); this.ph.push(ph); this.fl.push(fl); }
  get count() { return this.ph.length; }
  /** -> { quads: InstancedMesh, points: Points } */
  build(quadMat, pointMat) {
    const n = this.count;
    const qg = new THREE.PlaneGeometry(1, 1);
    const ph = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { ph[i * 2] = this.ph[i]; ph[i * 2 + 1] = this.fl[i]; }
    qg.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 2));
    const quads = new THREE.InstancedMesh(qg, quadMat, Math.max(1, n));
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), info = new Float32Array(n * 4), nrm = new Float32Array(n * 3);
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < n; i++) {
      const p = [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], nn = [this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]], rr = [this.right[i * 3], this.right[i * 3 + 1], this.right[i * 3 + 2]];
      _v.set(rr[0], rr[1], rr[2]); _v2.set(nn[0], nn[1], nn[2]); _v3.crossVectors(_v2, _v).normalize();
      _m.makeBasis(_v, _v3, _v2); _m.scale(_s.set(this.size[i * 2], this.size[i * 2 + 1], 1)); _m.setPosition(p[0], p[1], p[2]);
      quads.setMatrixAt(i, _m);
      _col.setRGB(this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]); quads.setColorAt(i, _col);
      pos[i * 3] = p[0] + nn[0] * 0.3; pos[i * 3 + 1] = p[1] + nn[1] * 0.3; pos[i * 3 + 2] = p[2] + nn[2] * 0.3;
      col[i * 3] = this.col[i * 3]; col[i * 3 + 1] = this.col[i * 3 + 1]; col[i * 3 + 2] = this.col[i * 3 + 2];
      info[i * 4] = Math.max(this.size[i * 2], this.size[i * 2 + 1]) * 0.8; info[i * 4 + 1] = this.ph[i]; info[i * 4 + 2] = this.fl[i]; info[i * 4 + 3] = 0;
      nrm[i * 3] = nn[0]; nrm[i * 3 + 1] = nn[1]; nrm[i * 3 + 2] = nn[2];
      cx += p[0]; cy += p[1]; cz += p[2];
    }
    quads.instanceMatrix.needsUpdate = true; if (quads.instanceColor) quads.instanceColor.needsUpdate = true;
    quads.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000); quads.frustumCulled = true;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4)); g.setAttribute('aNrm', new THREE.BufferAttribute(nrm, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2200);
    const points = new THREE.Points(g, pointMat); points.frustumCulled = true;
    return { quads, points };
  }
}

// ------------------------------------------------------------------------------------------------------------------ station
export class Station {
  constructor(seed, kind = 'ring', opts = {}) {
    this.seed = seed >>> 0; this.kind = kind; this.order = 60;
    const rng = new Rng(hash32(this.seed, 'station2-' + kind));
    this.rng = rng;
    this.group = new THREE.Group(); this.group.name = 'station-' + kind;
    this.ringGroup = new THREE.Group(); this.ring2Group = new THREE.Group(); this.group.add(this.ringGroup, this.ring2Group);
    this.centerUniv = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.dockPoints = []; this.wings = []; this.engine = null; this.bodyRef = null;
    this.spin = opts.spin != null ? opts.spin : 0.045;
    this.time0 = rng.range(0, 6);
    this.bounceDir = new THREE.Vector3(0, -1, 0); this.bounceCol = new THREE.Vector3(0.035, 0.05, 0.08);
    this._tmp = new THREE.Vector3(); this._qq = new THREE.Quaternion();
    this.derelict = kind === 'derelict';
    this.scale = 1;
    this.lod = { winQuads: [], winPoints: [], greebles: [], ships: [], cones: [], dockLights: [], ringNear: [], ringFar: [] };
    this.fleet = null;
    const alive = this.derelict ? 0.35 : 1;
    this.U = {
      uSunDirView: { value: new THREE.Vector3(0, 0, 1) }, uSunDirW: { value: new THREE.Vector3(0, 0, 1) }, uSunColor: { value: new THREE.Vector3(3, 3, 3) }, uBounceDirView: { value: new THREE.Vector3(0, -1, 0) },
      uBounceCol: { value: this.bounceCol }, uTime: { value: 0 }, uBase: { value: this.derelict ? new THREE.Vector3(0.15, 0.135, 0.125) : kind === 'spire' ? new THREE.Vector3(0.36, 0.38, 0.43) : new THREE.Vector3(0.60, 0.62, 0.67) }, uPanel: { value: 8.0 },
      uWear: { value: this.derelict ? 1.7 : 0.75 }, uPx: { value: 1 }, uAlive: { value: alive }, uRim: { value: this.derelict ? 0.45 : kind === 'spire' ? 0.75 : 1.0 },
    };
    const U = this.U;
    this.hullMat = new THREE.ShaderMaterial({ vertexShader: HULL_VS, fragmentShader: HULL_FS, uniforms: U, toneMapped: false });
    this.panelMat = new THREE.ShaderMaterial({ vertexShader: PANEL_VS, fragmentShader: PANEL_FS, uniforms: U, side: THREE.DoubleSide, toneMapped: false });
    this.emitMat = new THREE.ShaderMaterial({ vertexShader: EMIT_VS, fragmentShader: EMIT_FS, uniforms: U, toneMapped: false });
    this.pointMat = new THREE.ShaderMaterial({ vertexShader: PT_VS, fragmentShader: PT_FS, uniforms: U, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, transparent: true, toneMapped: false });
    this.winMat = new THREE.ShaderMaterial({ vertexShader: WQ_VS, fragmentShader: WQ_FS, uniforms: U, toneMapped: false });
    this.lightMat = new THREE.ShaderMaterial({ vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS, uniforms: U, toneMapped: false });
    const coneMat = (c, len, k) => new THREE.ShaderMaterial({
      vertexShader: CONE_VS, fragmentShader: CONE_FS, uniforms: { uColor: { value: new THREE.Vector3(...c) }, uLen: { value: len }, uTime: U.uTime, uPulse: { value: 0 }, uK: { value: k } },
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, side: THREE.DoubleSide, toneMapped: false,
    });
    this.coneAmber = coneMat([1.5, 1.05, 0.55], 330, 0.30); this.coneBlue = coneMat([0.7, 1.1, 1.8], 330, 0.34); this.plumeMat = coneMat([0.9, 2.4, 3.8], 300, 1.0);
    if (kind === 'spire') this._buildSpire(rng); else this._buildRing(rng);
    this.dockLights();
    this._buildFleet(rng);
    this.modelRadius = kind === 'spire' ? 2700 : 1760;
    this.nominalRadius = kind === 'spire' ? 1300 : 1580;       // desc.radius maps to this many model metres (ring radius / spire half-width scale)
    this.radius = this.modelRadius;
    this.geos = [];
    this.group.traverse((o) => { if (o.geometry && !o.isPoints && !o.isInstancedMesh) this.geos.push(o.geometry); });
    this.setScale(opts.scale || 1);
  }

  setScale(s) { this.scale = s; this.group.scale.setScalar(s); this.radius = this.modelRadius * s; return this; }

  _mesh(geo, mat, parent = this.group) { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; }
  _lights(lf, parent) {
    if (!lf.count) return;
    const { quads, points } = lf.build(this.winMat, this.pointMat);
    parent.add(quads, points); this.lod.winQuads.push(quads); this.lod.winPoints.push(points);
  }

  // ---- window / habitat light fields -------------------------------------------------------------------------------------------------------------
  _wallLights(rng, R, ys, cols, sign, litByModule, len, h, hdr, modules = 24, warmBias = 0.65) {
    const lf = new LightField();
    const PAL = [[1.0, 0.70, 0.36], [0.62, 0.86, 1.0], [1.0, 0.46, 0.78]];
    const modCol = []; for (let i = 0; i < modules; i++) { const r = rng.next(); modCol.push(r < warmBias ? PAL[0] : r < warmBias + 0.26 ? PAL[1] : PAL[2]); }
    for (const y of ys) for (let i = 0; i < cols; i++) {
      const a = ((i + rng.range(0, 0.7)) / cols) * TAU;
      const mod = Math.min(modules - 1, Math.floor((a / TAU) * modules));
      if (rng.next() > litByModule[mod % litByModule.length]) continue;
      const L = rng.range(len[0], len[1]), c = modCol[mod], k = hdr * rng.range(0.7, 1.3);
      const ca = Math.cos(a), sa = Math.sin(a);
      lf.add([R * ca, y + rng.range(-0.6, 0.6), R * sa], [sign * ca, 0, sign * sa], [-sa, 0, ca], L, h, [c[0] * k, c[1] * k, c[2] * k], rng.next(), rng.chance(0.045) ? 0.92 : 0.10);
    }
    return lf;
  }
  _cylLights(rng, R, y0, y1, rows, cols, len, h, hdr, p) {
    const lf = new LightField();
    for (let r = 0; r < rows; r++) {
      const y = y0 + ((r + 0.5) / rows) * (y1 - y0);
      for (let i = 0; i < cols; i++) {
        if (rng.next() > p) continue;
        const a = ((i + rng.range(0, 0.8)) / cols) * TAU, ca = Math.cos(a), sa = Math.sin(a), c = rng.chance(0.72) ? [1.0, 0.72, 0.4] : [0.62, 0.86, 1.0], k = hdr * rng.range(0.7, 1.3);
        lf.add([R * ca, y, R * sa], [ca, 0, sa], [-sa, 0, ca], rng.range(len[0], len[1]), h, [c[0] * k, c[1] * k, c[2] * k], rng.next(), rng.chance(0.05) ? 0.9 : 0.1);
      }
    }
    return lf;
  }

  // ---- greebles (instanced boxes on the surfaces) ------------------------------------------------------------------------------------------------
  _greebles(rng, count, place, big = false) {
    const g = new GB(); g.box(0, 0.5, 0, 1, 1, 1, WHITE, 0);
    const mesh = new THREE.InstancedMesh(g.build(), this.hullMat, count);
    const o = {};
    for (let i = 0; i < count; i++) {
      place(rng, o);
      const a = o.a, cx = Math.cos(a), sz = Math.sin(a);
      let nx = 0, ny = 0, nz = 0;
      if (o.nrm === 'r') { nx = cx; nz = sz; } else if (o.nrm === 'ir') { nx = -cx; nz = -sz; } else if (o.nrm === 'y') ny = 1; else ny = -1;
      const plate = rng.chance(big ? 0.22 : 0.10);
      const kS = (o.small ? 0.35 : 1);
      const w = (plate ? 20 + 60 * rng.next() : 2 + 20 * Math.pow(rng.next(), 3.4)) * kS, d = (plate ? 14 + 40 * rng.next() : 2 + 20 * Math.pow(rng.next(), 3.4)) * kS, h = (plate ? 1.2 + 2.6 * rng.next() : 1.0 + 7 * Math.pow(rng.next(), 2.6)) * (o.small ? 0.6 : 1);
      _v.set(nx, ny, nz);                                                                                   // Y = surface normal
      if (o.nrm === 'r' || o.nrm === 'ir') _v2.set(-sz, 0, cx); else _v2.set(cx, 0, sz);                      // X = along the ring tangent (radial on the flanges)
      _v3.crossVectors(_v2, _v).normalize();                                                              // Z = X x Y
      _m.makeBasis(_v2, _v, _v3); _m.scale(_s.set(w, h, d)); _m.setPosition(o.R * cx, o.y, o.R * sz); mesh.setMatrixAt(i, _m);
      const t = 0.8 + 0.5 * rng.next();
      if (rng.chance(0.05)) _col.setRGB(1.3, 0.55 + 0.4 * rng.next(), 0.25); else if (rng.chance(0.05)) _col.setRGB(0.5, 1.0, 1.2); else _col.setRGB(t, t * 0.99, t * 1.03);
      mesh.setColorAt(i, _col);
    }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000);
    this.lod.greebles.push(mesh);
    return mesh;
  }

  // ---- ring station -------------------------------------------------------------------------------------------------------------------------------
  _ringProfile(RR, hw, lit) {
    const T = lit ? [1, 1, 1] : [1, 1, 1];
    return [
      { r: RR - 60, y: -hw }, { r: RR + 60, y: -hw }, { r: RR + 60, y: -hw * 0.8 }, { r: RR + 78, y: -hw * 0.8 }, { r: RR + 78, y: hw * 0.8 },
      { r: RR + 60, y: hw * 0.8 }, { r: RR + 60, y: hw }, { r: RR - 60, y: hw }, { r: RR - 60, y: hw * 0.9 }, { r: RR - 60, y: -hw * 0.9 }, { r: RR - 60, y: -hw },
    ].map((p) => ({ ...p, tone: T }));
  }

  _buildRing(rng) {
    const derelict = this.derelict;
    const RR = 1500, RR2 = 1000;
    const modTone = (n) => { const t = []; for (let i = 0; i < n; i++) { const k = 0.84 + 0.30 * rng.next(), warm = rng.next(); t.push([k * (1 + 0.06 * (warm - 0.5)), k, k * (1 - 0.06 * (warm - 0.5))]); } return t; };
    const skip1 = derelict ? (i, n) => { const a = i / n; return (a > 0.08 && a < 0.19) || (a > 0.53 && a < 0.60) || (a > 0.80 && a < 0.835); } : null;
    const tones1 = modTone(24), tones2 = modTone(16);
    // ring 1 (layered: armoured band, stepped flanges, windowed inner wall) - near + far LOD
    const g1 = new GB(); revolve(g1, this._ringProfile(RR, 130), 288, { closed: true, skip: skip1, toneFn: (i, n) => tones1[Math.floor((i / n) * 24) % 24] });
    this.lod.ringNear.push(this._mesh(g1.build(), this.hullMat, this.ringGroup));
    const g1f = new GB(); revolve(g1f, this._ringProfile(RR, 130), 72, { closed: true, skip: skip1 ? (i, n) => skip1(i * 4, n * 4) : null, toneFn: (i, n) => tones1[Math.floor((i / n) * 24) % 24] });
    const rf = this._mesh(g1f.build(), this.hullMat, this.ringGroup); rf.visible = false; this.lod.ringFar.push(rf);
    // joint ribs (module segmentation) + accent bands
    const gr = new GB();
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU; if (derelict && skip1(Math.floor((k / 24) * 288), 288)) continue;
      _q.setFromAxisAngle(Y, a); _m.compose(_v.set(0, 0, 0), _q, _s.set(1, 1, 1)); gr.setM(_m);
      gr.box(RR + 10, 0, 0, 144, 276, 9, [0.5, 0.52, 0.56], 0); gr.box(RR + 82, 0, 0, 10, 150, 14, [0.55, 0.57, 0.62], 0);
    }
    gr.reset(); this._mesh(gr.build(), this.hullMat, this.ringGroup);
    const ge = new GB();
    if (!derelict || true) {
      emitRing(ge, RR + 78, 62, 3.0, 1.6, [0.10, 0.85, 1.0].map((v) => v * 9), 1, 288);
      emitRing(ge, RR + 78, -62, 3.0, 1.6, [1.0, 0.52, 0.12].map((v) => v * 8), 1, 288);
      emitRing(ge, RR + 60, 128, 2.5, 1.5, [0.9, 0.95, 1.0].map((v) => v * 5), 2, 288);
      emitRing(ge, RR + 60, -128, 2.5, 1.5, [0.9, 0.95, 1.0].map((v) => v * 5), 2, 288);
    }
    this._mesh(ge.build(), this.emitMat, this.ringGroup);
    // spokes + conduits + hub bearing (rotate with ring 1)
    const gs = new GB(), gc = new GB();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.1; if (derelict && (k === 2 || k === 5)) continue;
      _q.setFromAxisAngle(Y, a); _m.compose(_v.set(0, 0, 0), _q, _s.set(1, 1, 1)); gs.setM(_m); gc.setM(_m);
      gs.box((170 + RR - 62) / 2, 0, 0, RR - 232, 30, 36, [0.82, 0.84, 0.88], 0);
      gs.box((170 + RR - 62) / 2, 21, 0, RR - 232, 6, 14, [0.6, 0.62, 0.68], 0); gs.box((170 + RR - 62) / 2, -21, 0, RR - 232, 6, 14, [0.6, 0.62, 0.68], 0);
      for (let j = 0; j < 9; j++) gs.box(260 + j * 130, 0, 0, 7, 40, 44, [0.5, 0.52, 0.58], 0);
      gc.box((170 + RR - 62) / 2, 0, 19, RR - 232, 2.0, 1.4, [0.2, 0.9, 1.0].map((v) => v * 6), 1);
    }
    gs.reset();
    revolve(gs, [{ r: 150, y: -72 }, { r: 214, y: -72 }, { r: 214, y: 72 }, { r: 150, y: 72 }], 48, { closed: true });
    this._mesh(gs.build(), this.hullMat, this.ringGroup); this._mesh(gc.build(), this.emitMat, this.ringGroup);

    // ring 2: smaller, counter-rotating, cooler lights
    const g2 = new GB(); revolve(g2, this._ringProfile(RR2, 92), 192, { closed: true, toneFn: (i, n) => tones2[Math.floor((i / n) * 16) % 16] });
    const ge2 = new GB();
    emitRing(ge2, RR2 + 78, 0, 3.0, 1.6, [0.9, 0.35, 1.0].map((v) => v * 7), 1, 192);
    emitRing(ge2, RR2 + 60, 94, 2.2, 1.4, [0.4, 0.9, 1.0].map((v) => v * 5), 2, 192);
    const gs2 = new GB();
    for (let k = 0; k < 4; k++) { _q.setFromAxisAngle(Y, (k / 4) * TAU + 0.5); _m.compose(_v.set(0, 0, 0), _q, _s.set(1, 1, 1)); gs2.setM(_m); gs2.box((100 + RR2 - 62) / 2, 0, 0, RR2 - 162, 22, 26, [0.8, 0.82, 0.86], 0); }
    gs2.reset();
    this.ring2Group.position.y = 640;
    this._mesh(g2.build(), this.hullMat, this.ring2Group); this._mesh(ge2.build(), this.emitMat, this.ring2Group); this._mesh(gs2.build(), this.hullMat, this.ring2Group);

    // spindle (static): docking caps, hub collars, reactor waist, aft engine mount
    const sp = [
      { r: 0, y: -1340 }, { r: 84, y: -1340 }, { r: 84, y: -1296 }, { r: 58, y: -1276 }, { r: 58, y: -1010 }, { r: 76, y: -1000 }, { r: 76, y: -700 }, { r: 58, y: -690 },
      { r: 58, y: -300 }, { r: 130, y: -285 }, { r: 130, y: 285 }, { r: 58, y: 300 }, { r: 58, y: 590 }, { r: 98, y: 602 }, { r: 98, y: 680 }, { r: 58, y: 692 },
      { r: 58, y: 1000 }, { r: 76, y: 1010 }, { r: 76, y: 1270 }, { r: 58, y: 1282 }, { r: 58, y: 1296 }, { r: 92, y: 1310 }, { r: 92, y: 1340 }, { r: 0, y: 1340 },
    ];
    const gp = new GB(); revolve(gp, sp, 56);
    // docking arms (4) at y = +-1000 with cradles
    const arms = [[0.785, 1000], [2.356, 1000], [3.927, -1000], [5.498, -1000]];
    arms.forEach(([a, y], idx) => {
      _q.setFromAxisAngle(Y, a); _m.compose(_v.set(0, y, 0), _q, _s.set(1, 1, 1)); gp.setM(_m);
      gp.box(150, 0, 0, 220, 16, 16, [0.74, 0.76, 0.82], 0); gp.box(300, 0, 0, 12, 34, 34, [0.55, 0.57, 0.63], 0);
      gp.box(336, 0, 0, 52, 8, 44, [0.86, 0.84, 0.78], 0); gp.box(336, 22, 0, 52, 6, 44, [0.64, 0.66, 0.72], 0); gp.box(336, -22, 0, 52, 6, 44, [0.64, 0.66, 0.72], 0);
      gp.box(336, 0, 25, 52, 44, 6, [0.64, 0.66, 0.72], 0); gp.box(336, 0, -25, 52, 44, 6, [0.64, 0.66, 0.72], 0);
      const dir = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).normalize();
      this.dockPoints.push({ name: 'arm' + idx, pos: new THREE.Vector3(dir.x * 362, y, dir.z * 362), dir, radius: 26 });
    });
    gp.reset();
    this.dockPoints.push({ name: 'spindle+', pos: new THREE.Vector3(0, 1352, 0), dir: new THREE.Vector3(0, 1, 0), radius: 40 }, { name: 'spindle-', pos: new THREE.Vector3(0, -1352, 0), dir: new THREE.Vector3(0, -1, 0), radius: 40 });
    // radiators: big white slabs with hot conduit lines
    const gem = new GB();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.785; _q.setFromAxisAngle(Y, a); _m.compose(_v.set(0, -520, 0), _q, _s.set(1, 1, 1)); gp.setM(_m); gem.setM(_m);
      gp.box(190, 0, 0, 260, 3, 150, [1.5, 1.5, 1.55], 0); gp.box(60, 0, 0, 90, 8, 12, [0.6, 0.62, 0.68], 0);
      for (let j = 0; j < 5; j++) gem.box(190, 2.2, -60 + j * 30, 250, 0.8, 1.6, [1.0, 0.45, 0.12].map((v) => v * 4.5), 2);
    }
    gp.reset(); gem.reset();
    // antenna dishes + phased-array masts
    const dish = [{ r: 0, y: 0 }, { r: 22, y: 2.4 }, { r: 44, y: 9.6 }, { r: 66, y: 21.6 }, { r: 80, y: 32 }, { r: 80, y: 35 }, { r: 66, y: 24 }, { r: 44, y: 12 }, { r: 22, y: 5 }, { r: 0, y: 3 }];
    const placeDish = (px, py, pz, yaw, tilt, sc) => { _q.setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')); _m.compose(_v.set(px, py, pz), _q, _s.set(sc, sc, sc)); gp.setM(_m); revolve(gp, dish, 28, { closed: true }); gp.box(0, -26, 0, 5, 52, 5, [0.6, 0.62, 0.68], 0); };
    placeDish(0, 1346, 0, 0, 0, 1.0); placeDish(150, 380, 0, 1.2, 0.9, 0.75); placeDish(-150, -380, 0, 4.3, 0.9, 0.75);
    gp.reset();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; gp.box(Math.cos(a) * 82, 1286 + (k % 3) * 20, Math.sin(a) * 82, 3, 90 + (k % 4) * 30, 3, [0.7, 0.72, 0.78], 0); }
    this._mesh(gp.build(), this.hullMat, this.group); this._mesh(gem.build(), this.emitMat, this.group);

    // reactor waist (glowing plasma) + engine cluster
    const gx = new GB();
    revolve(gx, [{ r: 62, y: 330, tone: [0.35, 0.85, 1.0].map((v) => v * 5), win: 3 }, { r: 62, y: 520, tone: [0.35, 0.85, 1.0].map((v) => v * 5), win: 3 }], 40);
    emitRing(gx, 60, 326, 6, 14, [0.5, 1.0, 1.3].map((v) => v * 8), 2, 48); emitRing(gx, 60, 524, 6, 14, [0.5, 1.0, 1.3].map((v) => v * 8), 2, 48);
    const gen = new GB();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU, nx = Math.cos(a) * 44, nz = Math.sin(a) * 44;
      gen.setM(_m.makeTranslation(nx, -1340, nz));
      revolve(gen, [{ r: 18, y: 0 }, { r: 30, y: -44 }, { r: 36, y: -62 }, { r: 31, y: -62 }, { r: 25, y: -44 }, { r: 13, y: 0 }], 20, { closed: true });
      revolve(gx, [{ r: 0, y: -1340 - 60, tone: [6, 14, 18], win: 0 }, { r: 28, y: -1340 - 60, tone: [6, 14, 18], win: 0 }].map((p) => ({ ...p, r: p.r })), 1, {});
    }
    gen.reset();
    this._mesh(gx.build(), this.emitMat, this.group);
    // engine glow discs (emissive) via a second emissive pass
    const gd = new GB();
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; gd.setM(_m.makeTranslation(Math.cos(a) * 44, -1340 - 61, Math.sin(a) * 44)); revolve(gd, [{ r: 0, y: 0, tone: [4, 11, 16], win: 2 }, { r: 29, y: 0, tone: [4, 11, 16], win: 2 }], 20, {}); }
    gd.reset();
    this._mesh(gen.build(), this.hullMat, this.group); this._mesh(gd.build(), this.emitMat, this.group);
    if (!derelict) for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; this._cone(this.plumeMat, 33, 14, 300, new THREE.Vector3(Math.cos(a) * 44, -1340 - 62, Math.sin(a) * 44), new THREE.Vector3(0, -1, 0)); }

    // wings: sun-tracking segmented arrays (huge)
    for (const wy of [-820, 820]) for (const sgn of [-1, 1]) {
      if (derelict && rng.chance(0.5)) continue;
      const g = new THREE.Group(); g.position.set(sgn * 76, wy, 0); this.group.add(g);
      const nseg = derelict ? rng.int(2, 3) : 5, segLen = 150, wid = 250;
      const boom = new GB(); boom.box(sgn * 150, 0, 0, 300, 8, 8, [0.62, 0.64, 0.7], 0); boom.box(sgn * 8, 0, 0, 18, 18, 18, [0.52, 0.54, 0.6], 0);
      for (let j = 0; j < nseg; j++) {
        const cx = sgn * (90 + segLen * (j + 0.5) + j * 6);
        boom.box(cx, 0, 0, segLen + 4, 6, 6, [0.62, 0.64, 0.7], 0);
        for (const e of [-1, 1]) boom.box(cx, e * (wid / 2 + 1.5), 0, segLen + 5, 3, 5, [0.9, 0.78, 0.46], 0);
        boom.box(cx - sgn * (segLen / 2 + 3), 0, 0, 3, wid + 6, 5, [0.9, 0.78, 0.46], 0);
        const pg = new THREE.PlaneGeometry(segLen, wid, 4, 1);
        const pm = new THREE.Mesh(pg, this.panelMat); pm.position.set(cx, 0, 0); pm.rotation.x = (j % 2 ? 1 : -1) * 0.02; g.add(pm);
        const uvA = pg.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * segLen + j * segLen, uvA.getY(i) * wid);
      }
      g.add(new THREE.Mesh(boom.build(), this.hullMat));
      this.wings.push({ g, sgn, tip: new THREE.Vector3(sgn * (90 + (segLen + 6) * nseg), 0, 0), beaconDone: false });
    }

    // instanced greebles: ring 1 (rotating), ring 2, static
    const place1 = (r, out) => {
      const t = r.next();
      if (t < 0.40) { out.R = RR + 78; out.y = r.range(-100, 100); out.nrm = 'r'; }
      else if (t < 0.60) { out.R = r.range(RR - 55, RR + 55); out.y = r.chance(0.5) ? 130 : -130; out.nrm = out.y > 0 ? 'y' : 'ny'; }
      else if (t < 0.86) { out.R = RR + 60; out.y = r.chance(0.5) ? r.range(105, 128) : r.range(-128, -105); out.nrm = 'r'; }
      else { out.R = RR - 60; out.y = r.chance(0.5) ? r.range(118, 128) : r.range(-128, -118); out.nrm = 'ir'; }
      out.a = r.range(0, TAU);
    };
    this.ringGroup.add(this._greebles(rng, 3200, place1, true));
    this.ring2Group.add(this._greebles(rng, 900, (r, out) => { const t = r.next(); if (t < 0.6) { out.R = RR2 + 78; out.y = r.range(-70, 70); out.nrm = 'r'; } else { out.R = r.range(RR2 - 50, RR2 + 50); out.y = r.chance(0.5) ? 92 : -92; out.nrm = out.y > 0 ? 'y' : 'ny'; } out.a = r.range(0, TAU); }));
    this.group.add(this._greebles(rng, 1300, (r, out) => {
      const t = r.next();
      if (t < 0.7) { out.y = r.range(-1250, 1250); if (out.y > 320 && out.y < 535) out.y += 260; out.R = profileRadius(sp, out.y) + 0.05; out.nrm = 'r'; }
      else { out.R = r.range(20, 120); out.y = r.chance(0.5) ? 285 : -285; out.nrm = out.y > 0 ? 'y' : 'ny'; }
      out.a = r.range(0, TAU);
    }));

    // window light fields (thousands of flickering strips; bright on the night side)
    const lit1 = []; for (let i = 0; i < 24; i++) lit1.push(derelict ? (rng.chance(0.18) ? 0.20 : 0.01) : (rng.chance(0.18) ? 0.12 : rng.range(0.55, 0.96)));
    const lf1 = this._wallLights(rng, RR - 60.3, [-92, -72, -52, -32, -12, 12, 32, 52, 72, 92], 440, 1 * -1, lit1, [6, 15], 1.8, derelict ? 3.5 : 7.5);
    const lfo = this._wallLights(rng, RR + 78.3, [-80, -60, -40, -20, 0, 20, 40, 60, 80].filter((y) => Math.abs(y - 62) > 6 && Math.abs(y + 62) > 6), 300, 1, lit1, [5, 12], 1.6, derelict ? 3 : 6.0);
    this._lights(lf1, this.ringGroup); this._lights(lfo, this.ringGroup);
    const lit2 = []; for (let i = 0; i < 16; i++) lit2.push(derelict ? 0.02 : rng.range(0.5, 0.95));
    this._lights(this._wallLights(rng, RR2 - 60.3, [-64, -40, -16, 16, 40, 64], 300, -1, lit2, [6, 14], 1.7, 6.0, 16, 0.2), this.ring2Group);
    this._lights(this._cylLights(rng, 131, -270, 270, 6, 120, [6, 16], 1.8, 5.5, derelict ? 0.04 : 0.55), this.group);
    this._lights(this._cylLights(rng, 77, 1010, 1260, 4, 70, [5, 12], 1.6, 5.0, derelict ? 0.04 : 0.5), this.group);
    this._lights(this._cylLights(rng, 77, -990, -710, 4, 70, [5, 12], 1.6, 5.0, derelict ? 0.04 : 0.5), this.group);
    if (derelict) this._derelictExtras(rng);
  }

  _derelictExtras(rng) {
    const g = new GB();
    for (let i = 0; i < 360; i++) {
      const a = rng.range(0, TAU), R = 1500 + rng.gauss() * 260;
      _q.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize();
      g.setM(_m.compose(_v.set(R * Math.cos(a), rng.gauss() * 160, R * Math.sin(a)), _q, _s.set(1, 1, 1)));
      const s = 2 + 26 * Math.pow(rng.next(), 3);
      g.box(0, 0, 0, s * rng.range(0.6, 2.4), s * rng.range(0.4, 1.2), s, [0.7, 0.66, 0.62], 0);
    }
    g.reset();
    // dangling broken truss ribs at the cut edges of ring 1
    for (const a0 of [0.08, 0.19, 0.53, 0.60, 0.80, 0.835]) for (let k = 0; k < 4; k++) {
      const a = a0 * TAU + rng.range(-0.01, 0.01);
      g.box(Math.cos(a) * (1500 + rng.range(-50, 70)), rng.range(-110, 110), Math.sin(a) * (1500 + rng.range(-50, 70)), rng.range(4, 12), rng.range(30, 120), rng.range(3, 8), [0.5, 0.45, 0.4], 0);
    }
    this._mesh(g.build(), this.hullMat, this.group);
    // sparks: short white-blue flashes at the broken edges + a few dying red emergency lights
    const n = 26, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), info = new Float32Array(n * 4), nrm = new Float32Array(n * 3);
    const edges = [0.08, 0.19, 0.53, 0.60, 0.80, 0.835];
    for (let i = 0; i < n; i++) {
      const a = edges[i % edges.length] * TAU, R = 1500 + rng.range(-60, 70);
      pos[i * 3] = Math.cos(a) * R; pos[i * 3 + 1] = rng.range(-120, 120); pos[i * 3 + 2] = Math.sin(a) * R;
      const spark = i < 18;
      const c = spark ? [8, 12, 18] : [10, 1.2, 0.3];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      info[i * 4] = spark ? 5 : 3; info[i * 4 + 1] = rng.next(); info[i * 4 + 2] = 0; info[i * 4 + 3] = spark ? 4 : 1;
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); gg.setAttribute('aInfo', new THREE.BufferAttribute(info, 4)); gg.setAttribute('aNrm', new THREE.BufferAttribute(nrm, 3));
    gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2400);
    this.ringGroup.add(new THREE.Points(gg, this.pointMat));
  }

  // ---- spire ----------------------------------------------------------------------------------------------------------------------------------
  _buildSpire(rng) {
    const derelict = false;
    const sp = [{ r: 0, y: -1500 }, { r: 96, y: -1500 }, { r: 96, y: -1440 }, { r: 44, y: -1400 }, { r: 44, y: -1000 }, { r: 130, y: -980 }, { r: 130, y: -700 }, { r: 60, y: -680 },
      { r: 60, y: 0 }, { r: 150, y: 20 }, { r: 150, y: 420 }, { r: 90, y: 440 }, { r: 90, y: 900 }, { r: 56, y: 940 }, { r: 56, y: 1500 }, { r: 20, y: 2200 }, { r: 3, y: 2640 }, { r: 0, y: 2640 }];
    const g = new GB(); revolve(g, sp, 72);
    const disks = [[-860, 330], [-330, 440], [230, 380], [700, 300]];
    const ge = new GB();
    for (const [y, R] of disks) {
      revolve(g, [{ r: 40, y: y - 34 }, { r: R * 0.8, y: y - 34 }, { r: R, y: y - 14 }, { r: R, y: y + 14 }, { r: R * 0.8, y: y + 34 }, { r: 40, y: y + 34 }], 120, { closed: true });
      emitRing(ge, R + 0.5, y + 22, 3, 2, [0.10, 0.85, 1.0].map((v) => v * 8), 1, 120); emitRing(ge, R + 0.5, y - 22, 3, 2, [1.0, 0.5, 0.12].map((v) => v * 7), 1, 120);
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.6; _q.setFromAxisAngle(Y, a); _m.compose(_v.set(0, -120 + k * 20, 0), _q, _s.set(1, 1, 1)); g.setM(_m);
      g.box(260, 0, 0, 440, 18, 18, [0.74, 0.76, 0.82], 0); g.box(480, 0, 0, 14, 42, 42, [0.55, 0.57, 0.63], 0); g.box(520, 0, 0, 64, 9, 48, [0.86, 0.84, 0.78], 0);
      const dir = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).normalize();
      this.dockPoints.push({ name: 'pylon' + k, pos: new THREE.Vector3(dir.x * 555, -120 + k * 20, dir.z * 555), dir, radius: 30 });
    }
    g.reset();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; g.box(Math.cos(a) * 46, 1740 + (k % 4) * 140, Math.sin(a) * 46, 3, 280, 3, [0.74, 0.76, 0.8], 0); }
    this.dockPoints.push({ name: 'base', pos: new THREE.Vector3(0, -1512, 0), dir: new THREE.Vector3(0, -1, 0), radius: 50 });
    this._mesh(g.build()); this._mesh(ge.build(), this.emitMat);
    // reactor glow + engines at the base
    const gx = new GB();
    revolve(gx, [{ r: 46, y: -1180, tone: [0.35, 0.85, 1.0].map((v) => v * 5), win: 3 }, { r: 46, y: -1020, tone: [0.35, 0.85, 1.0].map((v) => v * 5), win: 3 }], 36);
    this._mesh(gx.build(), this.emitMat);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; this._cone(this.plumeMat, 26, 10, 260, new THREE.Vector3(Math.cos(a) * 60, -1500, Math.sin(a) * 60), new THREE.Vector3(0, -1, 0)); }
    // wings
    for (const wy of [-420, 560]) for (const sgn of [-1, 1]) {
      const gg = new THREE.Group(); gg.position.set(sgn * 150, wy, 0); this.group.add(gg);
      const boom = new GB(); boom.box(sgn * 150, 0, 0, 300, 6, 6, [0.62, 0.64, 0.7], 0);
      for (let j = 0; j < 3; j++) { const cx = sgn * (190 + 175 * j); boom.box(cx, 0, 0, 170, 5, 5, [0.62, 0.64, 0.7], 0); const pg = new THREE.PlaneGeometry(170, 210, 3, 1); const pm = new THREE.Mesh(pg, this.panelMat); pm.position.set(cx, 0, 0); gg.add(pm); const uvA = pg.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 170 + j * 170, uvA.getY(i) * 210); }
      gg.add(new THREE.Mesh(boom.build(), this.hullMat));
      this.wings.push({ g: gg, sgn, tip: new THREE.Vector3(sgn * 700, 0, 0) });
    }
    this.group.add(this._greebles(rng, 3000, (r, out) => {
      const t = r.next();
      out.small = t < 0.55;
      if (t < 0.55) { out.y = r.range(-1400, 2100); out.R = profileRadius(sp, out.y) + 0.05; out.nrm = 'r'; }
      else { const d = disks[r.int(0, 3)]; out.y = d[0] + (r.chance(0.5) ? 14 : -34); out.R = r.range(60, d[1] * 0.95); out.nrm = out.y > d[0] ? 'y' : 'ny'; }
      out.a = r.range(0, TAU);
    }, true));
    for (const [y, R] of disks) {
      this._lights(this._cylLights(rng, R + 0.4, y - 10, y + 12, 3, Math.round(R * 1.3), [6, 14], 1.7, 6.0, 0.78), this.group);
    }
    this._lights(this._cylLights(rng, 131, -975, -705, 5, 90, [6, 16], 1.8, 5.5, 0.6), this.group);
    this._lights(this._cylLights(rng, 151, 25, 415, 6, 110, [6, 16], 1.8, 5.5, 0.6), this.group);
  }

  // ---- shared pieces -------------------------------------------------------------------------------------------------------------------------
  _cone(mat, r1, r0, len, pos, dir) {
    const g = new GB(); revolve(g, [{ r: r0, y: 0 }, { r: r1, y: len }], 24);
    const m = new THREE.Mesh(g.build(), mat);
    m.position.copy(pos); m.quaternion.setFromUnitVectors(Y, dir); m.renderOrder = 5;
    this.group.add(m); this.lod.cones.push(m);
    return m;
  }

  dockLights() {
    if (this.derelict) return;                       // dead station: no landing lights, no chase lights
    const lights = [];
    for (const dp of this.dockPoints) {
      const N = 36;
      for (let i = 0; i < N; i++) {
        const dist = 8 + i * 11;
        lights.push({ p: dp.pos.clone().addScaledVector(dp.dir, dist), ph: i / N, sp: 0.7, k: 0.9 });
        if (i % 3 === 0) {
          const side = _v.set(0, 1, 0).cross(dp.dir); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize();
          lights.push({ p: dp.pos.clone().addScaledVector(dp.dir, dist).addScaledVector(side, 12), ph: i / N, sp: 0.7, k: 0.5 }, { p: dp.pos.clone().addScaledVector(dp.dir, dist).addScaledVector(side, -12), ph: i / N, sp: 0.7, k: 0.5 });
        }
      }
      // landing-light cone (amber on arms, blue-white on the spindle ends) + pulsing beacons on the cradle
      const spindle = dp.name.startsWith('spindle') || dp.name === 'base';
      const cone = this._cone(spindle ? this.coneBlue : this.coneAmber, 74, 4, 330, dp.pos, dp.dir);
      cone.userData.dock = true;
    }
    const g = new GB(); g.box(0, 0, 0, 1.6, 1.6, 1.6, WHITE, 0);
    const geo = g.build();
    const ph = new Float32Array(lights.length * 3);
    lights.forEach((l, i) => { ph[i * 3] = l.ph; ph[i * 3 + 1] = l.sp; ph[i * 3 + 2] = l.k; });
    geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 3));
    const mesh = new THREE.InstancedMesh(geo, this.lightMat, lights.length);
    lights.forEach((l, i) => { _m.compose(l.p, _q.identity(), _s.set(1, 1, 1)); mesh.setMatrixAt(i, _m); });
    mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3200);
    this.group.add(mesh); this.lod.dockLights.push(mesh);
  }

  // ---- fleet: small ships (docked + flying) -> scale cues ------------------------------------------------------------------------------------
  _buildFleet(rng) {
    const derelict = this.derelict;
    const g = new GB();
    const hull = [0.9, 0.92, 0.96], dark = [0.28, 0.3, 0.34], acc = [1.1, 0.7, 0.35];
    g.box(0, 0, -2, 6, 3.6, 15, hull, 0); g.box(0, -0.2, 8.5, 3.6, 2.6, 8, hull, 0);            // fuselage + nose
    g.box(0, 2.2, -1, 3.4, 1.6, 7, dark, 0);                                                      // canopy hump
    g.box(0, -0.4, -4, 22, 0.7, 7, hull, 0); g.box(0, -0.4, -4.2, 24, 0.5, 2.2, acc, 0);         // wings + leading accent
    g.boxAt(-4.2, 2.8, -8, 0, 0.7, 5.5, 5, hull, 0); g.boxAt(4.2, 2.8, -8, 0, 0.7, 5.5, 5, hull, 0); // tail fins
    g.box(0, 0, -10.2, 5.5, 3.2, 3.2, dark, 0);                                                   // engine block
    const geo = g.build();
    const nFly = derelict ? 0 : 10;
    const nDock = derelict ? 1 : Math.min(5, this.dockPoints.length);
    const n = nFly + nDock;
    this.fleet = { mesh: null, fly: [], dock: [], n, nFly };
    if (n === 0) return;
    const mesh = new THREE.InstancedMesh(geo, this.hullMat, n); mesh.frustumCulled = false;
    this.group.add(mesh); this.lod.ships.push(mesh); this.fleet.mesh = mesh;
    for (let i = 0; i < n; i++) { const t = 0.85 + 0.3 * rng.next(); _col.setRGB(t, t, t * 1.04); if (rng.chance(0.3)) _col.setRGB(1.2, 0.8, 0.5); mesh.setColorAt(i, _col); }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // lights: per flying ship engine glow + 2 wingtip strobes; docked ships small amber lights
    const nPts = nFly * 3 + nDock * 2;
    this.fleet.pos = new Float32Array(nPts * 3); const col = new Float32Array(nPts * 3), info = new Float32Array(nPts * 4), nrm = new Float32Array(nPts * 3);
    let pi = 0;
    const R0 = this.modelRadius;
    for (let i = 0; i < nFly; i++) {
      const nv = _v.set(rng.range(-0.55, 0.55), 1, rng.range(-0.55, 0.55)).normalize().clone();
      const e1 = _v2.set(1, 0, 0).cross(nv).normalize().clone(), e2 = new THREE.Vector3().crossVectors(nv, e1).normalize();
      const inner = i < 4;
      const R = inner ? rng.range(R0 * 0.50, R0 * 0.72) : rng.range(R0 * 1.02, R0 * 1.5), sp = rng.range(30, 58) * (rng.chance(0.5) ? 1 : -1), ph = rng.range(0, TAU), sc = inner ? rng.range(2.0, 3.4) : rng.range(2.4, 6.5);
      this.fleet.fly.push({ nv, e1, e2, R, w: sp / R, ph, sc, pi });
      col.set([4, 11, 16], pi * 3); info.set([6.0 * sc, 0, 0, 3], pi * 4);            // engine glow
      col.set([14, 1.0, 0.8], (pi + 1) * 3); info.set([2.0 * sc, rng.next(), 0, 2], (pi + 1) * 4);   // port strobe (red)
      col.set([1.0, 12, 3], (pi + 2) * 3); info.set([2.0 * sc, rng.next(), 0, 2], (pi + 2) * 4);    // starboard strobe (green)
      pi += 3;
    }
    for (let i = 0; i < nDock; i++) {
      const dp = this.dockPoints[i % this.dockPoints.length];
      this.fleet.dock.push({ dp, i: nFly + i, pi });
      col.set(derelict ? [10, 1.2, 0.3] : [10, 5.5, 1.5], pi * 3); info.set([4.0, rng.next(), 0, 1], pi * 4);
      col.set([1.0, 8, 4], (pi + 1) * 3); info.set([3.4, rng.next(), 0, 1], (pi + 1) * 4);
      pi += 2;
    }
    const pg = new THREE.BufferGeometry();
    this.fleet.posAttr = new THREE.BufferAttribute(this.fleet.pos, 3); this.fleet.posAttr.setUsage(THREE.DynamicDrawUsage);
    pg.setAttribute('position', this.fleet.posAttr); pg.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); pg.setAttribute('aInfo', new THREE.BufferAttribute(info, 4)); pg.setAttribute('aNrm', new THREE.BufferAttribute(nrm, 3));
    pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R0 * 3);
    this.fleet.points = new THREE.Points(pg, this.pointMat); this.fleet.points.frustumCulled = false;
    this.group.add(this.fleet.points); this.lod.ships.push(this.fleet.points);
    this.fleet.r0 = R0;
  }

  _updateFleet(t) {
    const F = this.fleet; if (!F || !F.mesh) return;
    const P = F.pos;
    for (let i = 0; i < F.fly.length; i++) {
      const s = F.fly[i], a = s.ph + s.w * t, ca = Math.cos(a), sa = Math.sin(a);
      const px = (s.e1.x * ca + s.e2.x * sa) * s.R, py = (s.e1.y * ca + s.e2.y * sa) * s.R, pz = (s.e1.z * ca + s.e2.z * sa) * s.R;
      const dir = s.w > 0 ? 1 : -1;
      _v.set(-s.e1.x * sa + s.e2.x * ca, -s.e1.y * sa + s.e2.y * ca, -s.e1.z * sa + s.e2.z * ca).multiplyScalar(dir).normalize();      // forward (tangent)
      _v2.copy(s.nv);                                                                                                                       // up
      _v3.crossVectors(_v2, _v).normalize();                                                                                              // side = up x fwd
      _m.makeBasis(_v3, _v2, _v); _m.scale(_s.set(s.sc, s.sc, s.sc)); _m.setPosition(px, py, pz);
      F.mesh.setMatrixAt(i, _m);
      const k = s.pi * 3, L = 11 * s.sc;
      P[k] = px - _v.x * L; P[k + 1] = py - _v.y * L; P[k + 2] = pz - _v.z * L;
      P[k + 3] = px - _v3.x * 12 * s.sc - _v.x * 4 * s.sc; P[k + 4] = py - _v3.y * 12 * s.sc - _v.y * 4 * s.sc; P[k + 5] = pz - _v3.z * 12 * s.sc - _v.z * 4 * s.sc;
      P[k + 6] = px + _v3.x * 12 * s.sc - _v.x * 4 * s.sc; P[k + 7] = py + _v3.y * 12 * s.sc - _v.y * 4 * s.sc; P[k + 8] = pz + _v3.z * 12 * s.sc - _v.z * 4 * s.sc;
    }
    if (!F._docked) {
      F._docked = true;
      for (const d of F.dock) {
        const dp = d.dp; _v.copy(dp.dir).negate(); _v2.set(0, 1, 0); if (Math.abs(dp.dir.y) > 0.9) _v2.set(1, 0, 0);
        _v3.crossVectors(_v2, _v).normalize(); _v2.crossVectors(_v, _v3).normalize();
        _m.makeBasis(_v3, _v2, _v); _m.scale(_s.set(3.2, 3.2, 3.2));
        _m.setPosition(dp.pos.x + dp.dir.x * 46, dp.pos.y + dp.dir.y * 46, dp.pos.z + dp.dir.z * 46);
        F.mesh.setMatrixAt(d.i, _m);
        const k = d.pi * 3;
        P[k] = dp.pos.x + dp.dir.x * 46 + _v3.x * 36; P[k + 1] = dp.pos.y + dp.dir.y * 46 + _v3.y * 36; P[k + 2] = dp.pos.z + dp.dir.z * 46 + _v3.z * 36;
        P[k + 3] = dp.pos.x + dp.dir.x * 46 - _v3.x * 36; P[k + 4] = dp.pos.y + dp.dir.y * 46 - _v3.y * 36; P[k + 5] = dp.pos.z + dp.dir.z * 46 - _v3.z * 36;
      }
    }
    F.mesh.instanceMatrix.needsUpdate = true; F.posAttr.needsUpdate = true;
  }

  // ---- beacons (nav lights: ring rim, spindle ends, wing tips, dock cradles) -----------------------------------------------------------------
  _beaconPoints(list, parent) {
    const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), info = new Float32Array(n * 4), nrm = new Float32Array(n * 3);
    list.forEach((b, i) => { pos.set(b.p, i * 3); col.set(b.c, i * 3); info.set([b.size, b.ph, 0, b.mode], i * 4); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4)); g.setAttribute('aNrm', new THREE.BufferAttribute(nrm, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2800);
    const p = new THREE.Points(g, this.pointMat); p.frustumCulled = true; parent.add(p);
    return p;
  }

  _finishBeacons(rng) {
    const RED = [16, 1.4, 0.8], GRN = [1.2, 15, 3.5], WHT = [14, 13, 11], AMB = [16, 7, 1.4];
    const ring = [], root = [];
    if (this.kind !== 'spire') {
      for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; ring.push({ p: [1580 * Math.cos(a), 0, 1580 * Math.sin(a)], c: k % 3 === 0 ? RED : k % 3 === 1 ? GRN : WHT, ph: (k * 0.0417) % 1, size: 3.8, mode: 1 }); }
      for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + 0.13; ring.push({ p: [1472 * Math.cos(a), k % 2 ? 134 : -134, 1472 * Math.sin(a)], c: WHT, ph: (k / 12) % 1, size: 2.6, mode: 2 }); }
    }
    for (const dp of this.dockPoints) root.push({ p: [dp.pos.x + dp.dir.x * 14, dp.pos.y + dp.dir.y * 14, dp.pos.z + dp.dir.z * 14], c: dp.name.startsWith('spindle') || dp.name === 'base' ? WHT : AMB, ph: rng.next(), size: 7.0, mode: dp.name.startsWith('spindle') ? 2 : 1 });
    const top = this.kind === 'spire' ? 2650 : 1360;
    root.push({ p: [0, top, 0], c: RED, ph: 0, size: 5, mode: 1 }, { p: [0, -top, 0], c: RED, ph: 0.5, size: 5, mode: 1 });
    for (let k = 0; k < 16 && this.kind !== 'spire'; k++) { const a = (k / 16) * TAU; root.push({ p: [Math.cos(a) * 82, 1286 + (k % 3) * 20 + 90 + (k % 4) * 30, Math.sin(a) * 82], c: RED, ph: (k * 0.11) % 1, size: 2.2, mode: 1 }); }
    if (this.derelict) for (const l of ring.concat(root)) { l.c = [10, 1.6, 0.4]; l.mode = 1; l.ph = rng.next(); }
    if (ring.length) this._beaconPoints(ring, this.ringGroup);
    this._beaconPoints(root, this.group);
    // wing tip beacons ride the wing groups
    for (const w of this.wings) this._beaconPoints([{ p: [w.tip.x, w.tip.y, w.tip.z], c: w.sgn > 0 ? GRN : RED, ph: 0.25, size: 3.6, mode: 1 }], w.g);
    // reactor glow sprite
    this._beaconPoints([{ p: [0, this.kind === 'spire' ? -1100 : 425, 0], c: this.derelict ? [0.4, 0.2, 0.1] : [2.2, 6.0, 9.0], ph: 0, size: 150, mode: 3 }].concat(this.kind === 'spire' ? [] : [{ p: [0, -1360, 0], c: this.derelict ? [0.1, 0.1, 0.1] : [2.0, 5.0, 8.0], ph: 0.3, size: 110, mode: 3 }]), this.group);
  }

  // ---- engine integration ---------------------------------------------------------------------------------------------------------------
  attach(engine) { this.engine = engine; engine.scene.add(this.group); this._finishBeacons(this.rng); this.group.traverse((o) => { if (o.geometry && !o.isPoints && !o.isInstancedMesh && this.geos.indexOf(o.geometry) < 0) this.geos.push(o.geometry); }); return this; }
  setBounce(dirUniv, rgb) { this.bounceDir.copy(dirUniv).normalize(); this.bounceCol.set(rgb[0], rgb[1], rgb[2]); }
  /** universe position / outward direction of dock point i */
  dockPointUniv(i, outPos, outDir) {
    const dp = this.dockPoints[i];
    if (outPos) outPos.copy(dp.pos).multiplyScalar(this.scale).applyQuaternion(this.quat).add(this.centerUniv);
    if (outDir) outDir.copy(dp.dir).applyQuaternion(this.quat);
    return dp;
  }

  update(dt, engine) {
    if (this.bodyRef) { if (this.bodyRef.centerUniv) this.centerUniv.copy(this.bodyRef.centerUniv); if (this.bodyRef.quat) this.quat.copy(this.bodyRef.quat); }
  }

  sync(engine) {
    const g = this.group, t = engine.time + this.time0;
    if (!this._beac) { this._beac = true; if (!this.engine) { this.engine = engine; } }
    const rel = engine.rel(this.centerUniv, this._tmp);
    g.position.copy(rel); g.quaternion.copy(this.quat);
    const dm = rel.length() / this.scale;                 // distance in MODEL metres: LODs are independent of the station's world size
    const far = dm > 20000, L = this.lod;
    for (let i = 0; i < L.ringNear.length; i++) { L.ringNear[i].visible = !far; L.ringFar[i].visible = far; }
    for (let i = 0; i < L.greebles.length; i++) L.greebles[i].visible = dm < 9000;
    for (let i = 0; i < L.winQuads.length; i++) { L.winQuads[i].visible = dm < 2600; L.winPoints[i].visible = dm >= 1800 && dm < 140000; }
    for (let i = 0; i < L.dockLights.length; i++) L.dockLights[i].visible = dm < 12000;
    for (let i = 0; i < L.cones.length; i++) L.cones[i].visible = dm < 9000;
    for (let i = 0; i < L.ships.length; i++) L.ships[i].visible = dm < 40000;
    // rings spin (counter-rotating pair)
    this.ringGroup.rotation.y = -this.spin * t; this.ring2Group.rotation.y = this.spin * 1.35 * t;
    // lights / uniforms (own copies: the engine's shared view-space sun is computed after sync)
    const U = this.U;
    this._qq.copy(engine.camQuat).invert();
    U.uSunDirView.value.copy(engine.sunDirUniv).applyQuaternion(this._qq);
    U.uSunDirW.value.copy(engine.sunDirUniv);
    U.uSunColor.value.copy(engine.sunColor);
    U.uBounceDirView.value.copy(this.bounceDir).applyQuaternion(this._qq);
    U.uTime.value = t;
    U.uPx.value = Math.max(0.5, (engine.height * engine.pixelRatio) / 1080);
    // sun-tracking arrays: rotate about the boom axis X so the panel normal faces the star
    sunDirAt(engine, this.centerUniv, _v);
    this._qq.copy(this.quat).invert();
    _v.applyQuaternion(this._qq);
    const th = Math.atan2(-_v.y, _v.z);
    for (let i = 0; i < this.wings.length; i++) this.wings[i].g.rotation.x = th;
    if (dm < 40000) this._updateFleet(t);
  }

  dispose() {
    if (this._disposed) return; this._disposed = true;
    if (this.engine) this.engine.scene.remove(this.group);
    for (const g of this.geos) g.dispose();
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    for (const m of [this.hullMat, this.panelMat, this.emitMat, this.pointMat, this.winMat, this.lightMat, this.coneAmber, this.coneBlue, this.plumeMat]) m.dispose();
  }
}

export function buildStation(seed = 1, opts = {}) { return new Station(seed, opts.kind || 'ring', opts); }
