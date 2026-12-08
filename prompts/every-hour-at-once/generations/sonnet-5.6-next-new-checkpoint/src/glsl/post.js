// Screen-space reflections, rainbow and light shafts, bloom, tone map, anti-aliasing, downscale.
import { PRELUDE, WEDGE_DATA, PACK, NOISE } from './common.js';
import { VIEWPOS } from './deferred.js';

export const SSR_FS = PRELUDE + /* glsl */`
uniform sampler2D tColor;
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform sampler2D tAlbedo;
uniform sampler2D tEmissive;
uniform mat4 uView;
uniform mat4 uProjM;
uniform int uSteps;
uniform float uTime;
in vec2 vUv;
out vec4 o;
` + WEDGE_DATA + VIEWPOS + PACK + NOISE + /* glsl */`
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 project(vec3 v) { vec4 c = uProjM * vec4(v, 1.0); return c.xy / c.w * 0.5 + 0.5; }
void main() {
  vec4 base = texture(tColor, vUv);
  o = base;
  float d = texture(tDepth, vUv).r;
  if (d <= 0.0 || d > 5000.0) return;
  vec4 g1 = texture(tNormal, vUv);
  int id = int(g1.w + 0.5);
  int k = id % 32, mc = id / 32;
  float extra = texture(tEmissive, vUv).a;
  vec4 g0 = texture(tAlbedo, vUv);
  float rough = g0.a;
  bool water = mc == 1;
  bool wetg = mc == 5;
  if (!water && !wetg) return;
  vec3 Nw = octDecode(g1.xy);
  vec3 Pv = viewRay(vUv) * d;
  vec3 Nv = normalize(mat3(uView) * Nw);
  vec3 Vv = normalize(Pv);
  vec3 Rv = reflect(Vv, Nv);
  vec3 Rw = normalize(mat3(uCamWorld) * Rv);
  if (Rw.y < 0.005) { Rw.y = 0.005; Rv = normalize(mat3(uView) * Rw); }
  float NoV = max(dot(-Vv, Nv), 1e-3);
  float F;
  if (water) F = 0.022 + 0.978 * pow(1.0 - NoV, 5.0);
  else F = extra > 0.3 ? 0.03 + 0.97 * pow(1.0 - NoV, 5.0) : 0.025 * (1.0 - rough) + (max(1.0 - rough, 0.04) - 0.04) * pow(1.0 - NoV, 5.0);
  // only glossy ground mirrors the city; damp, rough paving just glistens
  if (wetg && extra <= 0.3) F *= 0.75 * (1.0 - smoothstep(0.26, 0.6, rough));
  if (F < 0.008) return;
  float jitter = ign(gl_FragCoord.xy);
  float t = 0.15 + d * 0.004;
  float step_ = 0.4 + d * 0.012;
  float tPrev = 0.0;
  bool hit = false;
  vec2 huv = vec2(0.0);
  for (int i = 0; i < 64; i++) {
    if (i >= uSteps) break;
    float tt = t + step_ * jitter;
    vec3 q = Pv + Rv * tt;
    if (q.z > -0.1) break;
    vec2 uv = project(q);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float sd = texture(tDepth, uv).r;
    float rayD = -q.z;
    if (sd > 0.0 && rayD > sd && rayD - sd < max(step_ * 2.2, 3.0 + sd * 0.03)) {
      float lo = tPrev, hi = tt;
      for (int j = 0; j < 5; j++) {
        float m = (lo + hi) * 0.5;
        vec3 qm = Pv + Rv * m;
        vec2 um = project(qm);
        float sm = texture(tDepth, um).r;
        if (sm > 0.0 && -qm.z > sm) hi = m; else lo = m;
      }
      huv = project(Pv + Rv * hi);
      hit = true;
      break;
    }
    tPrev = tt;
    t += step_;
    step_ *= 1.13;
  }
  vec3 env = skyTabSample(k, vec3(Rw.x, Rw.y, Rw.z));
  if (water) { // take away exactly the sky the lighting pass added, or the difference shows as dark specks
    vec3 R0 = reflect(normalize(mat3(uCamWorld) * Vv), Nw);
    vec3 Rr = normalize(mix(R0, Nw, rough * rough));
    float ruf = smoothstep(0.14, 0.46, rough);
    env = skyTabSample(k, vec3(Rr.x, max(abs(Rr.y), 0.015) + ruf * 0.3, Rr.z));
    F *= (1.0 - 0.42 * ruf) * mix(1.0, SAT(1.0 + R0.y * 1.5), 0.5);
  }
  vec3 refl = env;
  float conf = 0.0;
  if (hit) {
    vec2 e = abs(huv * 2.0 - 1.0);
    conf = (1.0 - smoothstep(0.82, 1.0, max(e.x, e.y)));
    // rough and rippled surfaces stretch reflections vertically: on wet paving a lamp becomes a soft
    // streak, never a sharp copy of its own shape
    float spread = water ? 0.0056 : 0.0044 + rough * 0.035;
    int taps = water ? 3 : 7;
    vec3 acc = vec3(0.0);
    float ws = 0.0;
    for (int j = -taps; j <= taps; j++) {
      float hs = water ? 0.00035 : 0.0011 + rough * 0.004;
      vec2 u2 = huv + vec2(float(j) * hs * (j % 2 == 0 ? 1.0 : -1.0) + (jitter - 0.5) * hs * 2.0, float(j) * spread * 0.55 + (jitter - 0.5) * spread * 0.55);
      if (texture(tDepth, u2).r <= 0.0) continue;
      float w = 1.0 - abs(float(j)) / (float(taps) + 1.5);
      acc += texture(tColor, u2).rgb * w; ws += w;
    }
    refl = ws > 0.0 ? acc / ws : env;
  } else {
    // missed rays: sample the sky actually on screen if the ray points into it
    vec3 far = Pv + Rv * 3000.0;
    if (far.z < -0.1) {
      vec2 uv = project(far);
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 && texture(tDepth, uv).r <= 0.0) { refl = texture(tColor, uv).rgb; conf = 1.0; }
    }
  }
  refl = min(refl, vec3(30.0));
  o = vec4(max(base.rgb + (refl - env) * F * conf, base.rgb * 0.35), 1.0);
}
`;

// rainbow against the retreating shower, and shafts of low sun
export const ATMOS_FS = PRELUDE + /* glsl */`
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec3 uAntiSun;
uniform float uBow;
uniform vec3 uBowCenter;   // world centre of the rain curtain
uniform float uBowRadius;
uniform vec2 uBowApex;
uniform vec2 uBowPlaneA;
uniform vec2 uBowPlaneB;
uniform vec2 uSunUV;
uniform vec3 uShaftCol;
uniform float uShaft;
uniform float uAspect;
in vec2 vUv;
out vec4 o;
` + VIEWPOS + /* glsl */`
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 spectrum(float x) { // 0 = violet (inside) .. 1 = red (outside)
  vec3 c = vec3(
    exp(-pow((x - 0.82) / 0.2, 2.0)) + 0.35 * exp(-pow((x - 0.02) / 0.12, 2.0)),
    exp(-pow((x - 0.52) / 0.2, 2.0)),
    exp(-pow((x - 0.22) / 0.2, 2.0)));
  return c;
}
void main() {
  vec3 col = texture(tColor, vUv).rgb;
  float d = texture(tDepth, vUv).r;
  if (uBow > 0.001) {
    vec3 vr = viewRay(vUv);
    vec3 rd = normalize(mat3(uCamWorld) * vr);
    float dist = d > 0.0 ? d * length(vr) : 1e6;
    // how much of this ray runs through the sunlit shower
    vec3 oc = uCamPos - uBowCenter;
    vec2 a = rd.xz, b = oc.xz;
    float A = dot(a, a), B = dot(a, b), C = dot(b, b) - uBowRadius * uBowRadius;
    float disc = B * B - A * C;
    if (disc > 0.0 && A > 1e-5) {
      float s = sqrt(disc);
      float t0 = max(0.0, (-B - s) / A), t1 = min((-B + s) / A, dist);
      if (rd.y < 0.0) t1 = min(t1, -uCamPos.y / rd.y);
      // only the shower in the 3 p.m. slice makes a bow: clip the ray to that wedge
      for (int s = 0; s < 2; s++) {
        vec2 m = s == 0 ? uBowPlaneA : uBowPlaneB;
        float f0 = dot(uCamPos.xz - uBowApex, m), fd = dot(rd.xz, m);
        if (abs(fd) < 1e-5) { if (f0 < 0.0) t1 = -1.0; }
        else { float tc = -f0 / fd; if (fd > 0.0) t0 = max(t0, tc); else t1 = min(t1, tc); }
      }
      float path = max(0.0, t1 - max(t0, 25.0));
      float amount = SAT(path / 420.0);
      float ang = degrees(acos(clamp(dot(rd, uAntiSun), -1.0, 1.0)));
      float p = (ang - 40.2) / 2.4;
      vec3 bow = vec3(0.0);
      if (p > -0.3 && p < 1.3) bow += spectrum(p) * smoothstep(-0.3, 0.1, p) * smoothstep(1.3, 0.95, p);
      float s2 = (53.6 - ang) / 3.4;
      if (s2 > -0.2 && s2 < 1.2) bow += spectrum(s2) * 0.32 * smoothstep(-0.2, 0.2, s2) * smoothstep(1.2, 0.8, s2);
      float inner = smoothstep(41.5, 37.0, ang) * 0.09;
      float dark = smoothstep(42.6, 44.0, ang) * smoothstep(51.0, 49.0, ang);
      col *= 1.0 - dark * 0.07 * uBow * amount;
      // strong against sky and far hills, faint over water and boats close by
      float behind = d > 0.0 ? mix(0.16, 0.62, smoothstep(350.0, 1700.0, dist)) : 1.0;
      col += (bow * 0.56 + inner * vec3(0.8, 0.85, 0.95)) * uBow * amount * behind * smoothstep(-0.14, -0.02, rd.y);
    }
  }
  if (uShaft > 0.001) {
    vec2 uv = vUv;
    vec2 delta = (uSunUV - uv) / 28.0;
    uv += delta * ign(gl_FragCoord.xy);
    float acc = 0.0, w = 1.0;
    for (int i = 0; i < 28; i++) {
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
        float sky = texture(tDepth, uv).r <= 0.0 ? 1.0 : 0.0;
        vec2 q = (uv - uSunUV) * vec2(uAspect, 1.0);
        acc += sky * exp(-dot(q, q) * 26.0) * w;
      }
      w *= 0.955;
      uv += delta;
    }
    col += uShaftCol * acc / 17.0 * uShaft;
  }
  o = vec4(col, 1.0);
}
`;

export const BLOOM_DOWN_FS = PRELUDE + /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uFirst;
in vec2 vUv;
out vec4 o;
vec3 s(vec2 off) { return texture(tSrc, vUv + off * uTexel).rgb; }
float karis(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * 0.25); }
void main() {
  vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2)), d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0));
  vec3 g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2)), j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
  vec3 r;
  if (uFirst > 0.5) {
    vec3 g0 = (a + b + d + e) * 0.25, g1 = (b + c + e + f) * 0.25, g2 = (d + e + g + h) * 0.25, g3 = (e + f + h + i) * 0.25, g4 = (j + k + l + m) * 0.25;
    float w0 = karis(g0) * 0.125, w1 = karis(g1) * 0.125, w2 = karis(g2) * 0.125, w3 = karis(g3) * 0.125, w4 = karis(g4) * 0.5;
    r = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
    // soft knee: only the genuinely bright blooms
    float br = max(r.r, max(r.g, r.b));
    float knee = clamp(br - 0.65, 0.0, 0.7);
    float contrib = max(br - 1.0, knee * knee / 2.8) / max(br, 1e-4);
    r *= contrib;
    r = min(r, vec3(40.0));
  } else {
    r = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  }
  o = vec4(r, 1.0);
}
`;

export const BLOOM_UP_FS = PRELUDE + /* glsl */`
uniform sampler2D tSrc;
uniform sampler2D tBase;
uniform vec2 uTexel;
uniform float uMix;
in vec2 vUv;
out vec4 o;
vec3 s(vec2 off) { return texture(tSrc, vUv + off * uTexel).rgb; }
void main() {
  vec3 r = s(vec2(0)) * 4.0 + (s(vec2(-1, 0)) + s(vec2(1, 0)) + s(vec2(0, -1)) + s(vec2(0, 1))) * 2.0 +
    s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1));
  r /= 16.0;
  o = vec4(texture(tBase, vUv).rgb + r * uMix, 1.0);
}
`;

export const TONEMAP_FS = PRELUDE + /* glsl */`
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform float uBloom;
uniform float uPop;
uniform float uFrame;
in vec2 vUv;
out vec4 o;
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

// AgX (minimal fit by B. Wrensch of T. Sobotka's transform), with a restrained "look"
vec3 agxCurve(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 v) {
  const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368, 1.15190312639708, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  v = inM * v;
  v = clamp(log2(max(v, vec3(1e-10))), -12.47393, 4.026069);
  v = (v + 12.47393) / (4.026069 + 12.47393);
  v = agxCurve(v);
  // look: a little more contrast and saturation than the flat base
  float luma = dot(v, vec3(0.2126, 0.7152, 0.0722));
  v = pow(max(v, vec3(0.0)), vec3(1.14));
  v = luma + (v - luma) * (1.2 + 0.2 * uPop);
  v = outM * v;
  return clamp(v, 0.0, 1.0);
}
void main() {
  vec2 c = vUv - 0.5;
  // a whisper of lens fringing toward the corners
  float ca = dot(c, c) * 0.0022;
  vec3 col;
  col.r = texture(tColor, vUv - c * ca).r;
  col.g = texture(tColor, vUv).g;
  col.b = texture(tColor, vUv + c * ca).b;
  col += texture(tBloom, vUv).rgb * uBloom;
  col *= 1.0 - 0.28 * smoothstep(0.35, 1.0, length(c * vec2(1.1, 0.95)) * 1.25);
  col = agx(col * (1.12 + 0.26 * uPop));
  o = vec4(col, dot(col, vec3(0.299, 0.587, 0.114)));
}
`;

export const FXAA_FS = PRELUDE + /* glsl */`
uniform sampler2D tColor;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 o;
void main() {
  vec4 m = texture(tColor, vUv);
  float lM = m.a;
  float lNW = textureOffset(tColor, vUv, ivec2(-1, 1)).a, lNE = textureOffset(tColor, vUv, ivec2(1, 1)).a;
  float lSW = textureOffset(tColor, vUv, ivec2(-1, -1)).a, lSE = textureOffset(tColor, vUv, ivec2(1, -1)).a;
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.03, lMax * 0.11)) { o = m; return; }
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
  dir = clamp(dir * rcp, -8.0, 8.0) * uTexel;
  vec3 a = 0.5 * (texture(tColor, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(tColor, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(tColor, vUv - dir * 0.5).rgb + texture(tColor, vUv + dir * 0.5).rgb);
  float lB = dot(b, vec3(0.299, 0.587, 0.114));
  o = vec4((lB < lMin || lB > lMax) ? a : b, lB);
}
`;

export const PRESENT_FS = PRELUDE + /* glsl */`
uniform sampler2D tColor;
uniform vec2 uTexel;     // of the source
uniform float uScale;    // source / destination
uniform float uFrame;
uniform float uGrain;
in vec2 vUv;
out vec4 o;
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  vec3 col;
  if (uScale > 1.05) {
    // four bilinear taps spread over the destination pixel's footprint
    vec2 o1 = uTexel * (uScale - 1.0) * 0.5;
    col = 0.25 * (texture(tColor, vUv + vec2(-o1.x, -o1.y)).rgb + texture(tColor, vUv + vec2(o1.x, -o1.y)).rgb +
      texture(tColor, vUv + vec2(-o1.x, o1.y)).rgb + texture(tColor, vUv + vec2(o1.x, o1.y)).rgb);
  } else col = texture(tColor, vUv).rgb;
  // a gentle unsharp mask to restore bite after filtering
  vec3 n = texture(tColor, vUv + vec2(uTexel.x * uScale, 0.0)).rgb + texture(tColor, vUv - vec2(uTexel.x * uScale, 0.0)).rgb +
    texture(tColor, vUv + vec2(0.0, uTexel.y * uScale)).rgb + texture(tColor, vUv - vec2(0.0, uTexel.y * uScale)).rgb;
  col = clamp(col + (col - n * 0.25) * 0.16, 0.0, 1.0);
  // fine film grain, seeded by the frame so the same moment always looks the same
  vec2 gp = gl_FragCoord.xy + vec2(h12(vec2(uFrame, 3.1)), h12(vec2(uFrame, 7.7))) * 1000.0;
  float g = h12(gp) + h12(gp + 17.0) - 1.0;
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col += g * uGrain * (1.0 - luma * 0.7) * smoothstep(0.0, 0.08, luma + 0.02);
  col += (h12(gl_FragCoord.xy * 1.7 + uFrame) - 0.5) / 255.0;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
