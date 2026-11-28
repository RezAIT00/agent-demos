// B2 surface life - GLSL. All maths in VIEW space / anchor-local space (never world-space positions).
import { SHARED_GLSL } from '../../core/engine.js';

const INST_ATTR = /* glsl */ `
attribute vec4 iPos;    // xyz: anchor-local (planet axes) base position, w: scale
attribute vec4 iQuat;   // orientation (planet axes)
attribute vec4 iData;   // x seed, y hue 0..1, z gust phase, w tone 0..1
`;
const COMMON = /* glsl */ `
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 hueRot(vec3 c, float a) { float s = sin(a), co = cos(a); const vec3 k = vec3(0.57735027); return c * co + cross(k, c) * s + k * dot(k, c) * (1.0 - co); }
`;
const WIND = /* glsl */ `
uniform vec3 uWindAxis;
uniform vec2 uFade;
uniform float uSwayAmp;
uniform float uSwaySpeed;
uniform float uHue;
uniform float uGlowMul;
uniform float uPulse;
uniform float uExtent;
uniform vec4 uClear;     // xyz: landing-clearing centre (anchor-local), w: radius (0 = off)
uniform float uShrink;   // 1: props shrink as they fade out, 0: dither only
float clearK(vec3 p) { return uClear.w > 0.0 ? smoothstep(uClear.w * 0.55, uClear.w, distance(p, uClear.xyz)) : 1.0; }
bool outOfPass(float dc, float sc) {
  float pn = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0);
  float pf = projectionMatrix[3][2] / (projectionMatrix[2][2] + 1.0);
  float ext = sc * uExtent + 1.0;
  return dc - ext > pf || dc + ext < pn;
}
vec3 windVec(vec3 up, float sway, float sc) {
  vec3 wl = cross(uWindAxis, up);
  wl = wl / max(length(wl), 0.45);
  float t = uTime * uSwaySpeed;
  float g = 0.55 + 0.45 * sin(t + iData.z) + 0.25 * sin(t * 2.7 + iData.z * 1.9 + iData.x * 6.2831);
  return wl * (g * uSwayAmp * sway * sway * sc);
}
`;

export const SOLID_VS = /* glsl */ `
${SHARED_GLSL}
${INST_ATTR}
attribute vec3 aCol;
attribute vec3 aGlow;
attribute float aSway;
attribute float aBend;
uniform vec3 uToneA;
uniform vec3 uToneB;
uniform float uAo;
uniform vec4 uCrown;      // xyz crown centre (object space), w bend strength
uniform float uCrownMode; // 0 spherical, 1 cylindrical (conifers)
uniform float uLean;
uniform float uAspect;
${WIND}
varying vec3 vN;
varying vec3 vV;
varying vec3 vCol;
varying vec3 vGlow;
varying float vFade;
varying float vBend;
varying vec3 vObj;
varying float vSd;
${COMMON}
void main() {
  vec4 mvc = modelViewMatrix * vec4(iPos.xyz, 1.0);
  float dc = length(mvc.xyz);
  float f = 1.0 - smoothstep(uFade.x, uFade.y, dc);
  vFade = smoothstep(0.0, 0.3, f);
  float ck = clearK(iPos.xyz);
  float sc = iPos.w * mix(1.0, 0.55 + 0.45 * smoothstep(0.0, 0.6, f), uShrink) * ck;
  if (f <= 0.0 || ck <= 0.003 || outOfPass(dc, iPos.w)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 up = qrot(iQuat, vec3(0.0, 1.0, 0.0));
  // per-instance shape variation (width / height / lean) + crown-bent normals so foliage reads round instead of faceted
  float sd = fract(iData.x * 7.31);
  vec3 pos = position;
  vec3 n0 = normal;
  if (uAspect > 0.0) { pos.xz *= 1.0 + (sd - 0.5) * 2.0 * uAspect; pos.y *= 1.0 + (fract(iData.x * 3.77) - 0.5) * 0.9 * uAspect; }
  if (aBend > 0.0 && uCrown.w > 0.0) {
    vec3 nc = uCrownMode > 0.5 ? normalize(vec3(position.x, normal.y * max(length(position.xz), 0.5) * 1.15, position.z)) : normalize(position - uCrown.xyz);
    n0 = normalize(mix(normal, nc, clamp(aBend * uCrown.w, 0.0, 1.0)));
  }
  if (uLean > 0.0) { float la = iData.x * 6.2831; float lh = clamp(position.y / max(uExtent, 1.0), 0.0, 1.0); pos.xz += vec2(cos(la), sin(la)) * (uLean * (fract(iData.x * 5.3) - 0.3) * lh * lh * uExtent); }
  vec3 nrm = qrot(iQuat, n0);
  vec3 wp = qrot(iQuat, pos * sc) + windVec(up, aSway, sc) + iPos.xyz;
  wp += nrm * (sin(uTime * 7.0 + position.x * 5.0 + position.z * 4.0 + iData.x * 30.0) * 0.015 * aSway * sc * uSwayAmp);
  vec4 mv = modelViewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mv;
  vV = mv.xyz;
  vN = mat3(modelViewMatrix) * nrm;
  float hue = (iData.y - 0.5) * uHue;
  float ao = mix(1.0 - uAo, 1.0, smoothstep(0.0, uExtent * 0.5, position.y + 0.3));
  if (aBend > 0.0 && uCrown.w > 0.0) ao *= mix(1.0, mix(0.42, 1.12, smoothstep(-0.55, 0.85, n0.y)), clamp(aBend, 0.0, 1.0));
  vCol = hueRot(aCol, hue) * mix(uToneA, uToneB, iData.w) * ao * (0.88 + 0.24 * sd);
  vBend = aBend; vObj = position; vSd = sd;
  vGlow = hueRot(aGlow, hue) * uGlowMul * (1.0 + uPulse * sin(uTime * 1.6 + iData.x * 50.0));
}
`;

export function solidFS(atmosGLSL) {
  return /* glsl */ `
${SHARED_GLSL}
uniform vec3 uUpView;
uniform vec3 uAmbSky;
uniform vec3 uAmbGnd;
uniform float uSpec;
uniform float uGloss;
uniform float uTrans;
uniform float uRim;
uniform float uSnow;
uniform float uIrid;
uniform float uSpark;
uniform float uLeaf;
uniform float uLeafScale;
uniform float uBark;
${atmosGLSL}
varying vec3 vN;
varying vec3 vV;
varying vec3 vCol;
varying vec3 vGlow;
varying float vFade;
varying float vBend;
varying vec3 vObj;
varying float vSd;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn3(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  if (vFade < 0.999 && ign(gl_FragCoord.xy) > vFade) discard;
  vec3 N = normalize(vN);
  #ifdef DOUBLE
  if (!gl_FrontFacing) N = -N;
  #endif
  vec3 V = normalize(-vV);
  float leafNz = 0.5;
  if (uLeaf > 0.0 && vBend > 0.5) {   // foliage without triangles: noise-dissolved crown edge (fades out with distance so it never shimmers)
    float k = uLeaf * (1.0 - smoothstep(60.0, 210.0, length(vV)));
    leafNz = vn3(vObj * uLeafScale + vSd * 23.0);
    if (k > 0.01) {
      float edge = 1.0 - clamp(abs(dot(N, V)), 0.0, 1.0);
      if (leafNz < k * (0.08 + 0.85 * edge * edge)) discard;
    }
  }
  float ndl = dot(N, uSunDirView);
  vec3 sunC = uSunColor * asc_sunTransmittance(vV);
  float lam = max(ndl, 0.0);
  float hemi = dot(N, uUpView) * 0.5 + 0.5;
  vec3 amb = asc_skyAmbient(vV, N) + mix(uAmbGnd, uAmbSky, hemi);
  float tr = uTrans * pow(max(dot(-V, uSunDirView), 0.0), 1.5) * (1.0 - lam);
  vec3 alb = vCol;
  if (uLeaf > 0.0 && vBend > 0.5) alb *= 0.8 + 0.4 * leafNz;                       // needle / leaf clump shading
  if (uBark > 0.0 && vBend < 0.5 && vObj.y < 60.0) {                              // bark stripes + dark crevices, darker at the roots
    float st = vn3(vec3(atan(vObj.x, vObj.z) * 8.0, vObj.y * 0.45, 3.0 + vSd * 9.0));
    alb *= 1.0 - uBark * 0.72 * (1.0 - smoothstep(0.3, 0.7, st));
    alb *= mix(0.62, 1.0, smoothstep(0.0, 1.6, vObj.y));
  }
  float top = dot(N, uUpView);
  if (uSnow > 0.0) alb = mix(alb, vec3(0.78, 0.84, 0.92), uSnow * smoothstep(0.35, 0.8, top + (vCol.g - 0.05) * 0.0));
  vec3 col = alb * (sunC * lam + amb) + alb * vec3(1.1, 1.25, 0.55) * sunC * tr;
  vec3 H = normalize(uSunDirView + V);
  col += sunC * (pow(max(dot(N, H), 0.0), uGloss) * uSpec * step(0.0, ndl));
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += vGlow * (1.0 + uRim * fr);
  if (uIrid > 0.0) {   // fake thin-film refraction: prismatic fresnel edge
    float f2 = pow(1.0 - max(dot(N, V), 0.0), 2.0);
    vec3 rain = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + f2 * 1.3 + dot(N, uUpView) * 0.35));
    col += (vGlow * 0.5 + sunC * 0.04) * rain * f2 * uIrid * 2.5;
  }
  if (uSpark > 0.0) {  // per-facet glitter
    vec3 qf = floor(N * 9.0);
    float hh = fract(sin(dot(qf, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float tw = pow(max(sin(uTime * 3.0 + hh * 40.0), 0.0), 8.0);
    col += sunC * pow(max(dot(N, H), 0.0), 24.0) * tw * uSpark * 6.0 + vGlow * tw * uSpark * 0.7 * hh;
  }
  col = asc_aerial(col, vV);
  gl_FragColor = vec4(col, 1.0);
}
`;
}

export const HALO_VS = /* glsl */ `
${SHARED_GLSL}
${INST_ATTR}
attribute vec3 aCol;
attribute float aRad;
attribute float aSway;
${WIND}
varying vec2 vUv;
varying vec3 vCol;
varying vec3 vV;
varying float vGnd;
${COMMON}
void main() {
  vec4 mvc = modelViewMatrix * vec4(iPos.xyz, 1.0);
  float dc = length(mvc.xyz);
  float f = 1.0 - smoothstep(uFade.x, uFade.y, dc);
  float ck = clearK(iPos.xyz);
  float sc = iPos.w * mix(1.0, 0.55 + 0.45 * smoothstep(0.0, 0.6, f), uShrink) * ck;
  if (f <= 0.0 || ck <= 0.003 || outOfPass(dc, iPos.w)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vV = vec3(0.0); vCol = vec3(0.0); vGnd = 0.0; return; }
  vec3 up = qrot(iQuat, vec3(0.0, 1.0, 0.0));
  vec3 cen = qrot(iQuat, position * sc) + windVec(up, aSway, sc) + iPos.xyz;
  float r = abs(aRad) * sc;
  vec4 mv;
  if (aRad > 0.0) {
    mv = modelViewMatrix * vec4(cen, 1.0);
    mv.xy += uv * r;
  } else {
    vec3 ax = qrot(iQuat, vec3(1.0, 0.0, 0.0));
    vec3 az = qrot(iQuat, vec3(0.0, 0.0, 1.0));
    mv = modelViewMatrix * vec4(cen + (ax * uv.x + az * uv.y) * r + up * (0.22 + 0.012 * r), 1.0);
  }
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  vGnd = aRad < 0.0 ? 1.0 : 0.0;
  vV = mv.xyz;
  float hue = (iData.y - 0.5) * uHue;
  vCol = hueRot(aCol, hue) * uGlowMul * f * (1.0 + uPulse * sin(uTime * 1.6 + iData.x * 50.0));
}
`;

export function haloFS(atmosGLSL) {
  return /* glsl */ `
${SHARED_GLSL}
${atmosGLSL}
varying vec2 vUv;
varying vec3 vCol;
varying vec3 vV;
varying float vGnd;
void main() {
  float d = length(vUv);
  float ab = (0.65 * exp(-d * d * 7.0) + 0.35 / (1.0 + 14.0 * d * d)) * (1.0 - smoothstep(0.55, 1.0, d));
  float ag = pow(max(1.0 - d, 0.0), 2.2);
  float a = mix(ab, ag, vGnd);
  vec3 T = max(asc_aerial(vec3(1.0), vV) - asc_aerial(vec3(0.0), vV), 0.0);
  gl_FragColor = vec4(vCol * a * T, 1.0);
}
`;
}

// ---- ground particles (dust / pollen / snow / ash / spores): world-fixed wrapped box around the camera, in planet-local axes ---
export const PART_VS = /* glsl */ `
${SHARED_GLSL}
attribute vec4 aSeed;
uniform vec3 uBoxOff;      // camera position modulo box (planet axes), metres
uniform mat3 uToView;      // planet axes -> view axes
uniform vec3 uUpP;         // planet-up at camera, planet axes
uniform vec3 uFlowP;       // wind drift velocity, planet axes (m/s)
uniform vec3 uVelV;        // camera velocity in view space (m/s)
uniform float uBox;
uniform float uFall;       // m/s along -up (negative = rise)
uniform float uSize;
uniform float uStreak;
uniform float uTau;        // streak exposure seconds
uniform float uTwinkle;
uniform float uBand;       // >0: mist mode - particles hug the ground inside a band this tall (m)
uniform float uGroundAlt;  // camera height above ground (m)
varying vec2 vUv;
varying float vA;
varying float vHue;
void main() {
  vec3 s = aSeed.xyz;
  vec3 drift = uFlowP * uTime - uUpP * (uFall * uTime);
  vec3 sw = vec3(sin(uTime * 0.7 + aSeed.w * 40.0), sin(uTime * 0.53 + aSeed.w * 23.0), cos(uTime * 0.61 + aSeed.w * 31.0)) * 0.6;
  vec3 p = mod(s * uBox + drift + sw - uBoxOff, uBox) - 0.5 * uBox;
  if (uBand > 0.0) { float al = dot(p, uUpP); p += uUpP * ((-uGroundAlt + 0.5 + s.y * uBand) - al); }
  vec3 pv = uToView * p;
  float dist = length(pv);
  float sz = uSize * (0.5 + aSeed.w);
  vec3 sd = -uVelV * (uTau * uStreak) - uFlowP * 0.0;
  vec4 c0 = projectionMatrix * vec4(pv, 1.0);
  vec4 c1 = projectionMatrix * vec4(pv + sd, 1.0);
  float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 s0 = c0.xy / c0.w;
  vec2 d = (c1.xy / c1.w - s0);
  d.x *= aspect;
  float L = length(d);
  vec2 ax = L > 1e-6 ? d / L : vec2(1.0, 0.0);
  vec2 pp = vec2(-ax.y, ax.x);
  float r = sz * projectionMatrix[1][1] / max(c0.w, 1e-3);
  float u = mix(-r, L + r, position.x * 0.5 + 0.5);
  vec2 off = ax * u + pp * (position.y * r);
  off.x /= aspect;
  gl_Position = vec4((s0 + off) * c0.w, c0.z, c0.w);
  vUv = position.xy;
  float tw = 1.0 - uTwinkle + uTwinkle * (0.5 + 0.5 * sin(uTime * (2.0 + aSeed.w * 5.0) + aSeed.w * 80.0));
  float edge = 1.0 - smoothstep(0.38 * uBox, 0.5 * uBox, dist);
  vA = edge * tw * smoothstep(max(0.25, sz * 1.2), max(1.5, sz * 3.5), dist) * (c0.w > 0.0 ? 1.0 : 0.0);
  vHue = aSeed.w;
}
`;
export const PART_FS = /* glsl */ `
${SHARED_GLSL}
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uBoost;
varying vec2 vUv;
varying float vA;
varying float vHue;
void main() {
  float d = length(vUv);
  float a = (1.0 - smoothstep(0.2, 1.0, d)) * vA;
  gl_FragColor = vec4(mix(uColA, uColB, vHue) * a * uBoost, 1.0);
}
`;

// ---- directional ground shadows: one soft ellipse per prop, cast away from the sun on the tangent plane (multiply blended) ----
export const SHADOW_VS = /* glsl */ `
${SHARED_GLSL}
${INST_ATTR}
uniform vec3 uSunLocal;   // unit vector toward the star, planet axes
uniform vec2 uFade;
uniform float uShR;
uniform float uShH;
uniform float uShK;
uniform float uExtent;
uniform vec4 uClear;
varying vec2 vUv;
varying float vA;
${COMMON}
bool outOfPass(float dc, float ext) {
  float pn = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0);
  float pf = projectionMatrix[3][2] / (projectionMatrix[2][2] + 1.0);
  return dc - ext > pf || dc + ext < pn;
}
void main() {
  vec4 mvc = modelViewMatrix * vec4(iPos.xyz, 1.0);
  float dc = length(mvc.xyz);
  float f = 1.0 - smoothstep(uFade.x, uFade.y, dc);
  vec3 up = qrot(iQuat, vec3(0.0, 1.0, 0.0));
  float sinEl = dot(uSunLocal, up);
  float vis = smoothstep(0.02, 0.16, sinEl);
  float sc = iPos.w;
  float Hh = uShH * sc, Rr = uShR * sc;
  float L = min(Hh / max(sinEl / sqrt(max(1.0 - sinEl * sinEl, 1e-3)), 0.28), Hh * 2.4);
  float ck = uClear.w > 0.0 ? smoothstep(uClear.w * 0.55, uClear.w, distance(iPos.xyz, uClear.xyz)) : 1.0;
  if (f <= 0.0 || vis <= 0.0 || ck <= 0.003 || outOfPass(dc, L + Rr + 2.0)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vA = 0.0; return; }
  vec3 sh = uSunLocal - up * sinEl;
  sh = sh / max(length(sh), 1e-4);
  vec3 side = cross(up, sh);
  vec3 cen = iPos.xyz - sh * (0.45 * L);
  float ea = 0.5 * L + 0.8 * Rr, eb = Rr;
  vec3 p = cen + sh * (uv.x * ea) + side * (uv.y * eb) + up * (0.12 + 0.012 * L);
  gl_Position = projectionMatrix * (modelViewMatrix * vec4(p, 1.0));
  vUv = uv;
  vA = uShK * vis * f * ck;
}
`;
export const SHADOW_FS = /* glsl */ `
varying vec2 vUv;
varying float vA;
void main() {
  float d = length(vUv);
  float a = smoothstep(1.0, 0.1, d);
  a *= a;
  gl_FragColor = vec4(vec3(1.0 - vA * a), 1.0);
}
`;


// ---- thruster ground-effect dust: stateless particles (spawn time + velocity in the buffer, analytic motion on the GPU) --------------
export const DUST_VS = /* glsl */ `
${SHARED_GLSL}
attribute vec4 aO;    // xyz: origin (planet axes, relative to the dust anchor), w: spawn time
attribute vec4 aV;    // xyz: initial velocity (planet axes, m/s), w: life (s)
attribute vec4 aD;    // x seed, y size (m), z intensity, w hotness
uniform vec3 uAnchorView;
uniform mat3 uToView;
uniform vec3 uUpP;
uniform float uBuoy;
uniform float uDrag;
varying vec2 vUv;
varying float vA;
varying float vHot;
varying float vSeed;
varying vec3 vV;
varying float vFleck;
void main() {
  float age = uTime - aO.w;
  float life = aV.w;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vA = 0.0; vHot = 0.0; vSeed = 0.0; vV = vec3(0.0); vFleck = 0.0; return; }
  float k = max(uDrag, 0.05);
  vec3 vel = aV.xyz;
  vec3 disp = vel * ((1.0 - exp(-k * age)) / k) + uUpP * (0.5 * uBuoy * age * age);
  vec3 tang = normalize(cross(uUpP, vel + vec3(0.0013, 0.0021, 0.0034)));
  disp += tang * (sin(age * 2.3 + aD.x * 31.0) * 0.35 * age) + uUpP * (sin(age * 1.7 + aD.x * 17.0) * 0.12 * age);
  float t01 = age / life;
  bool fleck = aD.w < 0.0;
  float sz = aD.y * (fleck ? 1.0 + 0.25 * t01 : 1.0 + 3.2 * sqrt(t01));
  vec3 pv = uAnchorView + uToView * (aO.xyz + disp + uUpP * (sz * 0.62));   // puffs rest ON the ground instead of being sliced by it
  vec4 mv = vec4(pv, 1.0);
  mv.xy += position.xy * sz;
  gl_Position = projectionMatrix * mv;
  vUv = position.xy;
  vA = aD.z * smoothstep(0.0, 0.07, t01) * pow(1.0 - t01, 1.5) * smoothstep(0.2, 2.0, length(pv));
  vHot = abs(aD.w) * exp(-age * 2.6);
  vSeed = aD.x;
  vV = pv;
  vFleck = fleck ? 1.0 : 0.0;
}
`;
export const DUST_FS = /* glsl */ `
${SHARED_GLSL}
uniform vec3 uDustA;
uniform vec3 uDustB;
uniform vec3 uUpView;
uniform vec3 uAmbSky;
uniform float uOpacity;
varying vec2 vUv;
varying float vA;
varying float vHot;
varying float vSeed;
varying vec3 vV;
varying float vFleck;
void main() {
  float d = length(vUv);
  float ang = atan(vUv.y, vUv.x);
  float lump = 0.82 + 0.18 * sin(ang * 5.0 + vSeed * 40.0) * sin(ang * 3.0 + vSeed * 17.0);
  float a = 1.0 - smoothstep(0.2, lump, d);
  a *= a;
  a = mix(a, 1.0 - smoothstep(0.55, 1.0, d), vFleck);
  if (a < 0.004) discard;
  vec3 albedo = mix(uDustA, uDustB, fract(vSeed * 7.31));
  float lamb = 0.4 + 0.6 * clamp(dot(uUpView, uSunDirView) * 1.4 + 0.2, 0.0, 1.0);
  vec3 col = albedo * (uSunColor * lamb + uAmbSky * 1.6);
  col *= 0.72 + 0.28 * smoothstep(1.0, 0.15, d);
  float fs = pow(max(dot(normalize(vV), uSunDirView), 0.0), 5.0);                // forward scattering: dust glows when you look toward the sun
  col += albedo * uSunColor * fs * (1.1 - 0.5 * d);
  col += vec3(4.0, 1.7, 0.45) * vHot * (1.0 - d);
  col *= 1.0 + 2.6 * vFleck;
  gl_FragColor = vec4(col, a * vA * mix(uOpacity, 1.0, vFleck));
}
`;

// ---- landmark smoke / embers (stateless loop per particle, instanced per wreck) ---------------------------------------------------------
export const SMOKE_VS = /* glsl */ `
${SHARED_GLSL}
${INST_ATTR}
attribute vec4 aS;    // x seed, y phase, z size (m), w kind (0 smoke, 1 ember)
${WIND}
varying vec2 vUv;
varying float vPh;
varying float vSeed;
varying float vF;
varying vec3 vV;
${COMMON}
void main() {
  vec4 mvc = modelViewMatrix * vec4(iPos.xyz, 1.0);
  float dc = length(mvc.xyz);
  float f = 1.0 - smoothstep(uFade.x, uFade.y, dc);
  if (f <= 0.0 || outOfPass(dc, iPos.w * 6.0)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vPh = 1.0; vSeed = 0.0; vF = 0.0; vV = vec3(0.0); return; }
  bool ember = aS.w > 0.5;
  float period = ember ? 3.4 : 10.0;
  float ph = fract(uTime / period + aS.y);
  vec3 up = qrot(iQuat, vec3(0.0, 1.0, 0.0));
  vec3 wl = cross(uWindAxis, up);
  wl = wl / max(length(wl), 0.45);
  float sc = iPos.w;
  vec3 src = qrot(iQuat, vec3(sin(aS.x * 40.0) * 1.6 + 16.0, 3.4, cos(aS.x * 30.0) * 1.6) * sc);
  float rise = (ember ? 22.0 : 85.0) * sc;
  vec3 wp = iPos.xyz + src + up * (ph * rise) + wl * (ph * ph * (ember ? 12.0 : 46.0) * sc);
  wp += qrot(iQuat, vec3(sin(ph * 6.0 + aS.x * 20.0), 0.0, cos(ph * 5.0 + aS.x * 13.0)) * (ember ? 2.5 : 5.0) * ph * sc);
  vec4 mv = modelViewMatrix * vec4(wp, 1.0);
  float sz = aS.z * sc * (ember ? (1.0 - 0.6 * ph) : (1.0 + 6.0 * ph));
  mv.xy += position.xy * sz;
  gl_Position = projectionMatrix * mv;
  vUv = position.xy; vPh = ph; vSeed = aS.x; vF = f; vV = mv.xyz;
}
`;
export function smokeFS(atmosGLSL) {
  return /* glsl */ `
${SHARED_GLSL}
uniform vec3 uUpView;
uniform vec3 uAmbSky;
${atmosGLSL}
varying vec2 vUv;
varying float vPh;
varying float vSeed;
varying float vF;
varying vec3 vV;
void main() {
  float d = length(vUv);
  float ang = atan(vUv.y, vUv.x);
  float a = 1.0 - smoothstep(0.15, 0.8 + 0.2 * sin(ang * 4.0 + vSeed * 30.0), d);
  a *= a;
  if (a < 0.004) discard;
  vec3 sunC = uSunColor * asc_sunTransmittance(vV);
  vec3 col = vec3(0.045, 0.04, 0.038) * (sunC * (0.35 + 0.65 * max(dot(uUpView, uSunDirView), 0.0)) + uAmbSky * 2.0);
  col += vec3(2.6, 0.7, 0.12) * pow(max(1.0 - vPh * 2.2, 0.0), 2.0) * (1.0 - d);   // fire-lit base of the column
  col = asc_aerial(col, vV);
  gl_FragColor = vec4(col, a * vF * smoothstep(0.0, 0.08, vPh) * pow(1.0 - vPh, 1.1) * 0.62);
}
`;
}
export const EMBER_FS = /* glsl */ `
${SHARED_GLSL}
varying vec2 vUv;
varying float vPh;
varying float vSeed;
varying float vF;
void main() {
  float d = length(vUv);
  float a = (1.0 - smoothstep(0.1, 1.0, d));
  a *= a * (0.55 + 0.45 * sin(uTime * 14.0 + vSeed * 90.0));
  vec3 col = mix(vec3(9.0, 3.0, 0.5), vec3(3.0, 0.5, 0.1), vPh) * a;
  gl_FragColor = vec4(col * vF * (1.0 - vPh), 1.0);
}
`;
// light beam: reuses SOLID_VS (aGlow carries the vertical gradient); additive, soft edges, pulsing through uPulse
export const BEAM_FS = /* glsl */ `
${SHARED_GLSL}
varying vec3 vN;
varying vec3 vV;
varying vec3 vCol;
varying vec3 vGlow;
varying float vFade;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(-vV);
  float e = pow(clamp(abs(dot(N, V)), 0.0, 1.0), 1.4);
  gl_FragColor = vec4(vGlow * e * vFade, 1.0);
}
`;
