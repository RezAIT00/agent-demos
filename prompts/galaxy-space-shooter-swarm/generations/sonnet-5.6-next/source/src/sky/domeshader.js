// D2 sky shaders. One procedural sky function (Milky Way + Great Rift, Hubble nebulae, galaxies) used three ways:
//   DOME_FS  - live per-pixel (fallback while the cubemap bakes / Node-less debugging, ~1.5 ms @1080p)
//   BAKE_FS  - renders ONE tile of ONE cube face (see skybake.js); runs async over a few frames, once per skySeed
//   CUBE_FS  - runtime: a single cubemap fetch (~0.05 ms)
import { NOISE_GLSL } from './glsl.js';

const UNIFORMS = /* glsl */ `
uniform vec3 uGalN, uGalC, uGalY;
uniform float uBandW, uBandI, uDustK, uNebI;
uniform vec3 uBandWarm, uBandCool, uNebA, uNebB, uNebC, uNebOff;
uniform vec4 uNebBlob[3];
uniform vec4 uGx[6];
uniform vec4 uGxC[6];
uniform vec4 uGxO[6];
uniform int uGxN;
`;

const FUNCS = /* glsl */ `
vec3 sk_ramp(float t) {
  vec3 c = mix(uNebA * 0.20, uNebA, smoothstep(0.0, 0.40, t));
  c = mix(c, uNebB, smoothstep(0.26, 0.64, t));
  c = mix(c, uNebC, smoothstep(0.50, 0.84, t) * 0.9);
  c = mix(c, vec3(1.0, 0.64, 0.24), smoothstep(0.74, 0.97, t) * 0.85);   // hot gold cores (Hubble palette contrast)
  c = mix(c, vec3(1.0, 0.92, 0.80), smoothstep(0.96, 1.0, t) * 0.25);
  return c;
}

vec4 sk_nebula(vec3 d) {
  float blob = 0.0;
  for (int i = 0; i < 3; i++) {
    vec4 bl = uNebBlob[i];
    blob = max(blob, smoothstep(cos(bl.w), 1.0, dot(d, bl.xyz)));
  }
  if (blob < 0.004) return vec4(0.0);
  vec3 q = d * 1.9 + uNebOff;
  vec3 w = vec3(sk_fbm(q + vec3(3.1, 1.7, 9.2), 3), sk_fbm(q + vec3(8.3, 2.8, 4.1), 3), sk_fbm(q + vec3(1.9, 6.6, 2.3), 3));
  vec3 p = q * 1.9 + (w - 0.5) * 1.7;
  float f1 = sk_fbm(p, 6);
  float r1 = 1.0 - abs(2.0 * sk_fbm(p * 2.7 + 7.7, 4) - 1.0);
  float r2 = 1.0 - abs(2.0 * sk_fbm(p * 6.1 + 2.1, 3) - 1.0);
  float wisp = pow(r1, 3.0) * 0.75 + pow(r2, 4.0) * 0.5;
  float g = sk_fbm(p * 0.9 - 4.1 + (w - 0.5) * 1.2, 5);
  float shape = f1 * (0.55 + 0.75 * blob) - (1.0 - blob) * 0.22;
  float t = smoothstep(0.30, 0.86, shape);
  float det = sk_fbm(p * 9.0 + 3.3, 3);
  float lum = pow(t, 2.1) * 1.05 * (0.55 + 0.9 * r1) * (0.7 + 0.6 * det) + wisp * t * 0.95 + 0.10 * t;
  vec3 em = sk_ramp(clamp(t * 0.80 + wisp * 0.30 + (det - 0.5) * 0.12, 0.0, 1.0)) * lum;
  float bm = smoothstep(0.04, 0.45, blob);
  float dust = smoothstep(0.53, 0.69, g) * bm;
  float rim = (smoothstep(0.46, 0.55, g) - smoothstep(0.55, 0.70, g)) * t * bm;
  em += (uNebC * 0.5 + vec3(1.0, 0.62, 0.28) * 0.6) * rim * 1.3;
  em *= 1.0 - 0.85 * dust;
  return vec4(em, clamp(dust * 0.85 * (0.30 + t), 0.0, 0.9));
}

vec3 sk_galaxies(vec3 d) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    if (i >= uGxN) break;
    vec4 g = uGx[i];
    float c = dot(d, g.xyz);
    if (c < cos(min(g.w * 4.0, 1.5))) continue;
    vec3 hlp = abs(g.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 e1 = normalize(cross(g.xyz, hlp));
    vec3 e2 = cross(g.xyz, e1);
    vec4 gc = uGxC[i];
    vec4 go = uGxO[i];
    vec2 u = vec2(dot(d, e1), dot(d, e2)) / g.w;
    float ca = cos(go.x), sa = sin(go.x);
    u = vec2(ca * u.x + sa * u.y, -sa * u.x + ca * u.y);
    u.y /= go.y;
    float r = length(u);
    float a = atan(u.y, u.x);
    float disk = exp(-r * 3.4);
    float bulge = exp(-r * r * 20.0) * 2.2;
    float arms = 0.5 + 0.5 * cos(2.0 * (a - go.w * log(r + 0.08)));
    float prof = disk * (1.0 - go.z + go.z * arms) + bulge;
    acc += gc.rgb * gc.w * prof * (1.0 - smoothstep(2.5, 4.0, r));
  }
  return acc;
}

vec3 sk_sky(vec3 d) {
  float sb = dot(d, uGalN);
  float lon = atan(dot(d, uGalY), dot(d, uGalC));
  float b = asin(clamp(sb, -1.0, 1.0));
  float bulge = exp(-lon * lon * 0.8);
  float w = uBandW * (1.0 + 0.85 * bulge) * 1.05;
  float wob = (sk_fbm(vec3(lon * 1.1, 4.0, uNebOff.x), 3) - 0.5) * 0.9 * w;
  float bb = b - wob;
  float band = exp(-(bb * bb) / (2.0 * w * w));
  float broad = exp(-(bb * bb) / (2.0 * w * w * 4.0));
  float patchN = sk_fbm(d * 2.4 + uNebOff * 0.5, 4);
  float cl = sk_fbm(d * 11.0 + 3.0, 5);
  float clouds = smoothstep(0.18, 0.88, cl);
  float grain = sk_fbm(d * 64.0 + 9.0, 4);
  float core = exp(-lon * lon * 1.9) * exp(-bb * bb / (2.0 * w * w * 0.5));
  float lum = band * (0.45 + 0.85 * patchN) * (0.45 + 0.8 * clouds) * (0.6 + 0.8 * grain) + 0.10 * broad * (0.5 + patchN) + 1.4 * core * (0.5 + clouds) * (0.65 + 0.7 * grain);
  float rw = w * 0.30;
  float rc = (sk_fbm(vec3(lon * 2.2, 1.0, uNebOff.y), 4) - 0.5) * w * 0.8;
  float rift = exp(-((bb - rc) * (bb - rc)) / (2.0 * rw * rw)) * (0.45 + 0.7 * sk_fbm(vec3(lon * 4.0, bb * 14.0, 2.0), 3));
  float mott = smoothstep(0.52, 0.72, sk_fbm(d * 7.0 + uNebOff, 5)) * exp(-bb * bb / (2.0 * w * w * 1.2));
  float dust = clamp(rift * 0.95 * uDustK + mott * 0.55 * uDustK, 0.0, 0.85);
  vec3 bandCol = mix(uBandCool, uBandWarm, clamp(bulge * 0.12 + core * 1.3, 0.0, 1.0));
  lum = pow(max(lum, 0.0), 1.3) * 1.5;
  vec3 mw = bandCol * lum * uBandI * (1.0 - dust);
  float kn = smoothstep(0.62, 0.86, sk_fbm(d * 9.0 + uNebOff * 0.3, 4)) * band;
  mw += vec3(0.9, 0.22, 0.34) * kn * 0.030 * (1.0 - dust);
  vec4 neb = sk_nebula(d);
  vec3 col = mw * (1.0 - neb.a) + neb.rgb * uNebI;
  col += sk_galaxies(d) * (1.0 - neb.a * 0.8);
  col += vec3(0.0007, 0.0009, 0.0015) * (0.6 + 0.8 * sk_noise(d * 5.0));
  return col;
}
`;

export const DOME_VS = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export const DOME_FS = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform float uGain;
${UNIFORMS}
${NOISE_GLSL}
${FUNCS}
void main() { gl_FragColor = vec4(sk_sky(normalize(vDir)) * uGain, 1.0); }`;

// ---- bake: one tile of one cube face. Cube-face direction convention = OpenGL spec table (sc/tc/ma), v = framebuffer y (up). ------------------
export const BAKE_VS = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const BAKE_FS = /* glsl */ `
precision highp float;
uniform float uSize;
uniform int uFace;
${UNIFORMS}
${NOISE_GLSL}
${FUNCS}
vec3 sk_faceDir(int f, vec2 uv) {
  if (f == 0) return vec3(1.0, -uv.y, -uv.x);
  if (f == 1) return vec3(-1.0, -uv.y, uv.x);
  if (f == 2) return vec3(uv.x, 1.0, uv.y);
  if (f == 3) return vec3(uv.x, -1.0, -uv.y);
  if (f == 4) return vec3(uv.x, -uv.y, 1.0);
  return vec3(-uv.x, -uv.y, -1.0);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  gl_FragColor = vec4(sk_sky(normalize(sk_faceDir(uFace, uv))), 1.0);
}`;

// faint stars splatted into a cube face (same face convention). sigma is scaled so the PSF keeps a constant ANGULAR size across the face.
export const BAKESTAR_VS = /* glsl */ `
attribute vec3 aColor;
attribute float aMag;
uniform int uFace;
uniform float uSize, uSigmaA;
varying vec3 vCol;
varying float vB;
varying float vSig;
void main() {
  vec3 d = position;
  float ma, sc, tc;
  if (uFace == 0) { ma = d.x; sc = -d.z; tc = -d.y; }
  else if (uFace == 1) { ma = -d.x; sc = d.z; tc = -d.y; }
  else if (uFace == 2) { ma = d.y; sc = d.x; tc = d.z; }
  else if (uFace == 3) { ma = -d.y; sc = d.x; tc = -d.z; }
  else if (uFace == 4) { ma = d.z; sc = d.x; tc = -d.y; }
  else { ma = -d.z; sc = -d.x; tc = -d.y; }
  vec2 uv = vec2(sc, tc) / max(ma, 1e-6);
  if (ma <= 0.0 || abs(uv.x) > 1.0 || abs(uv.y) > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  float k = (1.0 + dot(uv, uv)) / pow((1.0 + uv.x * uv.x) * (1.0 + uv.y * uv.y), 0.25);
  float sig = max(0.72, uSigmaA * uSize * 0.5 * k);
  vCol = aColor; vB = aMag; vSig = sig;
  gl_Position = vec4(uv, 0.0, 1.0);
  gl_PointSize = ceil(sig * 7.0) + 1.0;
}`;
export const BAKESTAR_FS = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vB;
varying float vSig;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * (ceil(vSig * 7.0) + 1.0);
  float core = exp(-dot(q, q) / (2.0 * vSig * vSig));
  gl_FragColor = vec4(vCol * vB * core, 1.0);
}`;

export const CUBE_FS = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform samplerCube tSky;
uniform float uGain;
void main() { gl_FragColor = vec4(textureCube(tSky, vDir).rgb * uGain, 1.0); }`;
