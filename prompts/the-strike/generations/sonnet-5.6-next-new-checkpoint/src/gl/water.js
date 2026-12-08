// Rain. Every drop is traced as an oblate "bun" of water (Pruppacher-Beard shape,
// Marshall-Palmer sizes, Gunn-Kinzer fall speeds): two refractions with a little
// dispersion, Fresnel reflection and total internal reflection, looking into a
// cube map captured around the camera.
import * as THREE from 'three';
import { HEAD } from './glsl.js';
import { dummyCamera } from './context.js';
import { Rand, v3, TAU, smoothstep } from '../util.js';

const LAMP_MAX = 48;
export const LAMBDA_MP = 4.1 * Math.pow(25, -0.21); // per mm, 25 mm/h
export const fallSpeed = (Dmm) => Math.max(0.5, 9.65 - 10.3 * Math.exp(-0.6 * Dmm)); // m/s
export const axisRatio = (Dmm) => Math.min(1, 1.030 - 0.062 * Dmm);

const COMMON_VERT = /* glsl */ `
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform vec2 uTan;
uniform vec2 uRes;
uniform float uFocus;
uniform float uAperture;
uniform float uShutterS;
flat out vec4 vC;
flat out vec3 vMove;
flat out vec3 vInfo;
flat out float vFade;
flat out vec3 vGlint;
float gFade = 1.0;
void emit(vec3 C, float D, vec3 vel) {
  vGlint = vec3(0.0);
  vec3 d = C - uCamPos;
  float z = dot(d, uCamFwd);
  // drops about to touch the lens dissolve, sooner once the focus has left them;
  // everything here fades, so that no drop ever blinks out
  float zmin = mix(0.028, 0.075, smoothstep(0.12, 3.0, uFocus));
  float fade = smoothstep(zmin, zmin * 1.35, z) * gFade;
  if (fade <= 0.0 || D <= 0.0) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); return; }
  float focal = uRes.y / (2.0 * uTan.y);
  float rpx = 0.5 * D * focal / z;
  float coc = 0.5 * uAperture * abs(z / max(uFocus, 0.05) - 1.0) * focal / z;
  vec3 mv = vel * uShutterS;
  vec2 mpx = vec2(dot(mv, uCamRight), dot(mv, uCamUp)) * focal / z;
  float mlen = length(mpx);
  float ext = rpx * 1.2 + coc + 1.0;
  fade *= 1.0 - smoothstep(uRes.y * 0.22, uRes.y * 0.3, ext);
  if (rpx + coc * 0.1 < 0.16 || fade <= 0.0) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); return; }
  vFade = fade;
  vec2 ndc = vec2(dot(d, uCamRight) / (z * uTan.x), dot(d, uCamUp) / (z * uTan.y));
  vec2 along = mlen > 0.01 ? mpx / mlen : vec2(0.0, 1.0);
  vec2 across = vec2(-along.y, along.x);
  vec2 off = along * position.y * (ext + mlen * 0.5) + across * position.x * ext;
  vC = vec4(C, D);
  vMove = mv;
  vInfo = vec3(rpx, coc, mlen);
  gl_Position = vec4(ndc + off / uRes * 2.0, 0.0, 1.0);
}
`;

// rain generated in world-anchored cells around the camera
const FIELD_VERT = /* glsl */ `precision highp float;
precision highp int;
precision highp sampler2D;
in vec3 position;
uniform vec4 uClear;
uniform float uCell;
uniform ivec3 uSpan;
uniform int uPer;
uniform float uDmin;
uniform float uMinR;
uniform float uMaxR;
uniform float uTimeS;
uniform sampler2D uRainTop;
uniform vec4 uRainBox;
uniform vec4 uLampP[${LAMP_MAX}];
uniform vec3 uLampC[${LAMP_MAX}];
uniform int uLampN;
` + COMMON_VERT + /* glsl */ `
vec3 hash3u(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) * (1.0 / 4294967296.0);
}
void main() {
  int id = gl_InstanceID;
  int cellIdx = id / uPer;
  int k = id - cellIdx * uPer;
  ivec3 o = ivec3(cellIdx % uSpan.x, (cellIdx / uSpan.x) % uSpan.y, cellIdx / (uSpan.x * uSpan.y));
  vec3 centre = uCamPos + uCamFwd * (uMaxR * 0.42);
  ivec3 cell = ivec3(floor(centre / uCell)) - uSpan / 2 + o;
  vec3 h = hash3u(uvec3(cell + 8192) * uvec3(73u, 179u, 283u) + uint(k) * 7919u);
  vec3 h2 = hash3u(uvec3(h * 65535.0) + uint(k) * 131u);
  // Marshall-Palmer sizes above the smallest drawn here
  float Dmm = min(5.5, uDmin - log(1.0 - h2.x * 0.9995) / ${LAMBDA_MP.toFixed(4)});
  float v = max(0.5, 9.65 - 10.3 * exp(-0.6 * Dmm));
  float wind = 0.85 + 0.5 * (h2.y - 0.5);
  vec3 p = (vec3(cell) + vec3(fract(h.x + uTimeS * wind / uCell), 0.0, h.z)) * uCell;
  p.y = (float(cell.y) + fract(h.y - uTimeS * v / uCell)) * uCell;
  float dist = distance(p, uCamPos);
  if (dist < uMinR || dist > uMaxR || p.y < 0.02 || distance(p, uClear.xyz) < uClear.w) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); return; }
  float roof = texture(uRainTop, (p.xz - uRainBox.xy) * uRainBox.zw).r;
  if (p.y < roof - 0.05) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); return; }
  // fade at both ends of the layer's shell, or drops would blink as the camera moves
  gFade = smoothstep(uMinR, uMinR * 1.5, dist) * (1.0 - smoothstep(uMaxR * 0.88, uMaxR, dist));
  emit(p, Dmm * 0.001, vec3(wind, -v, 0.0));
  // what the street lanterns put into the lens: a drop throws most of their light
  // onward, so rain between us and a lamp sparkles and the rest stays dim
  vec3 V = normalize(uCamPos - p);
  vec3 E = vec3(0.0);
  for (int i = 0; i < ${LAMP_MAX}; i++) {
    if (i >= uLampN) break;
    vec3 L = uLampP[i].xyz - p;
    float d2 = dot(L, L);
    if (d2 > 144.0) continue;
    float cs = max(0.0, -dot(L, V) / sqrt(max(d2, 1e-4)));
    float cs2 = cs * cs;
    float phase = 0.02 + 0.14 * cs2 + 4.0 * cs2 * cs2 * cs2 * cs2;
    E += uLampC[i] * phase / max(d2, 0.6) * (1.0 - smoothstep(64.0, 144.0, d2));
  }
  // no two drops catch it alike
  float c3 = h2.z * h2.z * h2.z;
  vGlint = E * (0.04 + 5.0 * c3 * c3);
}
`;

// individually placed drops: foreground heroes, splashes, drips, the fountain
const LIST_VERT = /* glsl */ `precision highp float;
in vec3 position;
in vec4 iP;
in vec4 iV;
` + COMMON_VERT + /* glsl */ `
void main() {
  emit(iP.xyz, iP.w, iV.xyz);
}
`;

const FRAG = HEAD + /* glsl */ `
flat in vec4 vC;
flat in vec3 vMove;
flat in vec3 vInfo;
flat in float vFade;
flat in vec3 vGlint;
uniform samplerCube uEnv;
uniform sampler2D uDepth;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform vec2 uTan;
uniform vec2 uRes;
uniform float uNear;
uniform float uFocus;
uniform float uAperture;
uniform float uSeed;
uniform float uQuality;
uniform float uRainGlow;
uniform float uGlint;
out vec4 o;

// near and far roots against an ellipsoid with radii r
vec2 ellipsoid(vec3 ro, vec3 rd, vec3 r) {
  vec3 q = ro / r, d = rd / r;
  float a = dot(d, d), b = dot(q, d), c = dot(q, q) - 1.0;
  float h = b * b - a * c;
  if (h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h);
  return vec2(-b - h, -b + h) / a;
}
// the bun: a domed top half over a flattened bottom half
bool hitDrop(vec3 ro, vec3 rd, float a, float bt, float bb, bool exit, out float t, out vec3 n) {
  vec2 top = ellipsoid(ro, rd, vec3(a, bt, a));
  vec2 bot = ellipsoid(ro, rd, vec3(a, bb, a));
  float tt = exit ? top.y : top.x;
  float tb = exit ? bot.y : bot.x;
  vec3 pt = ro + rd * tt, pb = ro + rd * tb;
  bool okT = top.x < 1e8 && pt.y >= 0.0;
  bool okB = bot.x < 1e8 && pb.y < 0.0;
  if (okT && (!okB || (exit ? tt > tb : tt < tb))) { t = tt; n = normalize(pt / vec3(a * a, bt * bt, a * a)); return true; }
  if (okB) { t = tb; n = normalize(pb / vec3(a * a, bb * bb, a * a)); return true; }
  return false;
}

vec3 envAt(vec3 d, float lod) { return textureLod(uEnv, d, lod).rgb; }

vec3 traceDrop(vec3 p, vec3 rd, vec3 n, float a, float bt, float bb, float lod) {
  float ci = clamp(-dot(rd, n), 0.0, 1.0);
  float F = 0.02 + 0.98 * pow(1.0 - ci, 5.0);
  vec3 col = envAt(reflect(rd, n), lod) * F;
  vec3 t1 = refract(rd, n, 1.0 / 1.333);
  float t;
  vec3 n2;
  if (!hitDrop(p + t1 * a * 0.001, t1, a, bt, bb, true, t, n2)) return col + envAt(rd, lod) * (1.0 - F);
  vec3 p2 = p + t1 * (t + a * 0.001);
  vec3 out1 = refract(t1, -n2, 1.3335);
  float F2 = 0.02 + 0.98 * pow(1.0 - clamp(dot(out1, n2), 0.0, 1.0), 5.0);
  if (dot(out1, out1) < 0.5) {
    // total internal reflection: one more bounce
    vec3 t2 = reflect(t1, -n2);
    vec3 n3;
    if (!hitDrop(p2 + t2 * a * 0.002, t2, a, bt, bb, true, t, n3)) return col;
    vec3 out2 = refract(t2, -n3, 1.3335);
    if (dot(out2, out2) < 0.5) out2 = reflect(t2, -n3);
    return col + envAt(out2, lod + 0.5) * (1.0 - F) * 0.85;
  }
  vec3 outR = refract(t1, -n2, 1.3305);
  vec3 outB = refract(t1, -n2, 1.3385);
  if (dot(outR, outR) < 0.5) outR = out1;
  if (dot(outB, outB) < 0.5) outB = out1;
  vec3 tr = vec3(envAt(outR, lod).r, envAt(out1, lod).g, envAt(outB, lod).b);
  // a faint caustic gathers light near the rim
  col += tr * (1.0 - F) * (1.0 - F2) * (1.0 + 0.25 * pow(1.0 - ci, 2.0));
  return col;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 nd = uv * 2.0 - 1.0;
  vec3 C = vC.xyz;
  float D = vC.w;
  float z = dot(C - uCamPos, uCamFwd);
  float sd = texture(uDepth, uv).r;
  if (sd > 0.0 && uNear / sd < z - D) discard;
  float rpx = vInfo.x, coc = vInfo.y, mpx = vInfo.z;
  float Dmm = D * 1000.0;
  float ar = min(1.0, 1.030 - 0.062 * Dmm);
  // equal-volume oblate drop
  float a = 0.5 * D * pow(ar, -1.0 / 3.0);
  float b = a * ar;
  float bt = b * 1.13, bb = b * 0.87;
  vec3 dir = uCamFwd + uCamRight * (nd.x * uTan.x) + uCamUp * (nd.y * uTan.y);

  float sharp = rpx / max(coc, 1e-4);
  float averaged = max(1.0 - smoothstep(1.9, 2.5, rpx), 1.0 - smoothstep(0.47, 0.66, sharp));
  averaged = max(averaged, smoothstep(3.0, 4.2, coc) * (1.0 - smoothstep(1.5, 1.95, sharp)) * smoothstep(3.5, 7.0, uFocus));
  vec4 mist = vec4(0.0);
  if (averaged > 0.0) {
    // too small (or too far out of focus) to resolve: its mean image, spread over
    // a smooth bokeh disc with the right coverage
    vec3 cd = C - uCamPos;
    float cz = dot(cd, uCamFwd);
    vec2 cn = vec2(dot(cd, uCamRight) / (cz * uTan.x), dot(cd, uCamUp) / (cz * uTan.y));
    vec2 dp = (nd - cn) * 0.5 * uRes;
    vec2 mv = vec2(dot(vMove, uCamRight), dot(vMove, uCamUp)) * (uRes.y / (2.0 * uTan.y)) / cz;
    float ml = length(mv);
    vec2 ax = ml > 0.01 ? mv / ml : vec2(0.0, 1.0);
    float al = max(0.0, abs(dot(dp, ax)) - ml * 0.5);
    float ac = dot(dp, vec2(-ax.y, ax.x));
    float rr = max(rpx + 0.55, coc + rpx * 0.5);
    float dd = sqrt(al * al + ac * ac);
    float soft = exp(-dd * dd / (rr * rr) * 1.6);
    float disc = (1.0 - smoothstep(rr - 1.2, rr + 0.8, dd)) * (0.8 + 0.45 * smoothstep(rr * 0.55, rr, dd));
    // a falling drop smears into a soft streak that thins at both ends; only a
    // still one keeps the crisp edge of a bokeh disc
    float streak = smoothstep(0.35, 1.5, ml / max(rr, 1.0));
    float fall = mix(soft, disc, smoothstep(2.0, 5.0, coc) * (1.0 - streak));
    float ends = 1.0 - smoothstep(0.15, 1.0, abs(dot(dp, ax)) / (ml * 0.5 + rr));
    fall *= mix(1.0, ends * 1.35, streak);
    float cover = min(0.9, rpx * rpx / (rr * rr) * (2.0 * rr) / (2.0 * rr + ml)) * fall;
    // with the focus far off, drops at the lens are only a faint veil
    cover *= 1.0 - 0.6 * smoothstep(5.0, 18.0, rr) * smoothstep(15.0, 60.0, uFocus);
    vec3 f = normalize(cd);
    // it gathers light from a wide cone ahead as well as from above and below
    vec3 mean = envAt(f, 4.0) * 0.55 + envAt(normalize(f + vec3(0.0, 0.55, 0.0)), 5.5) * 0.3 + envAt(vec3(f.x * 0.7, -f.y - 0.1, f.z * 0.7), 4.5) * 0.35;
    // lit rain should glitter, not snow: roll off the brightest
    mean /= 1.0 + max(mean.r, max(mean.g, mean.b)) * 0.45;
    mist = vec4(mean * cover * 0.38, cover * 0.2);
    vec3 glintL = vGlint / (1.0 + max(vGlint.r, max(vGlint.g, vGlint.b)) * 0.22);
    mist.rgb += glintL * cover * uGlint;
    // sub-pixel specks would read as stars against the storm
    mist *= 0.4 + 0.6 * smoothstep(0.35, 1.5, rpx);
    // on the dark hillside the falling rain catches a little of the town and sky:
    // faint streaks, brighter for the larger and nearer drops, fading at both ends
    if (uRainGlow > 0.0) {
      float along = clamp(1.0 - abs(dot(dp, ax)) / (ml * 0.5 + rr), 0.0, 1.0);
      float line = exp(-ac * ac / (rr * rr) * 2.2) * smoothstep(0.0, 0.7, along);
      // most streaks are barely there; a few catch the light
      float glint = 0.05 + 1.1 * pow(fract(D * 91733.0), 5.0);
      // gusts: curtains of heavier and lighter rain drift across the view
      float gust = 0.55 + 0.45 * sin(C.x * 1.9 + C.z * 1.1 + sin(C.z * 0.7) * 2.0);
      mist.rgb += vec3(0.82, 0.9, 1.22) * uRainGlow * line * smoothstep(0.25, 2.2, rpx) * glint * gust;
    }
  }
  if (averaged >= 1.0) { o = mist * vFade; return; }

  float focal = uRes.y / (2.0 * uTan.y);
  int K = int(clamp((6.0 + 14.0 * min(2.0, coc / max(rpx, 1.0)) + mpx * 0.4) * uQuality, 5.0, 40.0));
  float rot = hash12(gl_FragCoord.xy + uSeed * 7.7) * TAU;
  float tj = hash12(gl_FragCoord.yx * 1.31 + uSeed * 3.1);
  float degPerPx = 100.0 / max(2.0 * rpx, 1.0);
  float lod = clamp(log2(degPerPx / 0.18) - 1.7, 0.0, 5.0);
  vec3 sum = vec3(0.0);
  float hits = 0.0;
  for (int s = 0; s < 40; s++) {
    if (s >= K) break;
    float fs = (float(s) + 0.5) / float(K);
    float ang = rot + float(s) * 2.399963;
    vec2 lens = vec2(cos(ang), sin(ang)) * sqrt(fs) * 0.5 * uAperture;
    vec2 aa = (vec2(fract(fs * 7.0 + tj), fract(float(s) * 0.618034 + tj)) - 0.5) * 2.0 / uRes;
    vec3 pd = dir + uCamRight * (aa.x * uTan.x) + uCamUp * (aa.y * uTan.y);
    vec3 ro = uCamPos + uCamRight * lens.x + uCamUp * lens.y;
    vec3 focalPoint = uCamPos + pd * uFocus;
    vec3 rd = normalize(focalPoint - ro);
    float shutter = fract(float(s) * 0.754877 + tj) - 0.5;
    vec3 centre = C + vMove * shutter;
    // march the origin up to the drop so single precision stays exact
    vec3 rel = ro - centre;
    float t0 = max(0.0, -dot(rel, rd) - a * 4.0);
    rel += rd * t0;
    float t;
    vec3 n;
    if (!hitDrop(rel, rd, a, bt, bb, false, t, n) || t < 0.0) continue;
    sum += traceDrop(rel + rd * t, rd, n, a, bt, bb, lod);
    hits += 1.0;
  }
  if (hits == 0.0 && averaged <= 0.0) discard;
  float alpha = hits / float(K);
  o = mix(vec4(sum / float(K), alpha), mist, averaged) * vFade;
}
`;

// crowns thrown up where drops strike water and stone
const CROWN_VERT = /* glsl */ `precision highp float;
in vec3 position;
in vec4 iP;
in vec4 iK;
uniform mat4 uViewProj;
out vec3 vW;
out vec3 vN;
out float vA;
out float vRim;
out float vBig;
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
void main() {
  float u = position.x, v = position.y;
  float age = iK.x, size = iK.y, seed = iK.z;
  float th = u * 6.2831853;
  // an irregular crown: a short thin wall that breaks into uneven fingers
  float big = smoothstep(0.03, 0.09, size);
  vBig = big;
  float spikes = 9.0 + floor(h11(seed) * 9.0) + floor(big * 14.0);
  float wob = sin(th * 3.0 + seed * 2.1) * 0.9 + sin(th * 5.0 + seed * 5.7) * 0.6;
  float k = th * spikes / 6.2831853 + wob * 0.35 + h11(seed + 3.0);
  float finger = h11(floor(k) + seed * 13.0);
  // a big sheet ends in narrow, uneven ligaments rather than broad teeth
  float sp = pow(max(0.0, 1.0 - abs(fract(k) - 0.5) * mix(3.2, 5.0, smoothstep(0.03, 0.09, iK.y))), 1.6) * (0.35 + 0.9 * finger);
  float grow = sqrt(clamp(age, 0.0, 1.0));
  float R0 = size * (0.5 + 1.45 * grow);
  float H = size * mix(1.25, 0.8, big) * sin(3.14159 * clamp(age * 0.9 + 0.06, 0.0, 1.0));
  float r = R0 * (1.0 + 0.5 * v * v + 0.18 * sp * v * v + 0.05 * wob * v);
  float lift = 0.52 + 0.1 * wob;
  float y = H * (v < 0.75 ? v / 0.75 * lift : lift + (v - 0.75) / 0.25 * sp);
  vec3 p = iP.xyz + vec3(cos(th) * r, y, sin(th) * r);
  vW = p;
  vN = normalize(vec3(cos(th), -0.5 * v, sin(th)));
  vA = (1.0 - smoothstep(0.6, 1.0, age)) * (0.5 + 0.5 * v * v) * mix(1.0, 0.3, big);
  vRim = smoothstep(0.62, 0.78, v) * (1.0 - smoothstep(0.8, 1.0, v) * 0.6);
  gl_Position = uViewProj * vec4(p, 1.0);
}
`;
const CROWN_FRAG = HEAD + /* glsl */ `
in vec3 vW;
in vec3 vN;
in float vA;
in float vRim;
in float vBig;
uniform samplerCube uEnv;
uniform sampler2D uDepth;
uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform vec2 uRes;
uniform float uNear;
out vec4 o;
void main() {
  float sd = texture(uDepth, gl_FragCoord.xy / uRes).r;
  float z = dot(vW - uCamPos, uCamFwd);
  if (sd > 0.0 && uNear / sd < z - 0.012) discard;
  vec3 V = normalize(uCamPos - vW);
  vec3 N = normalize(vN);
  if (dot(N, V) < 0.0) N = -N;
  float F = 0.03 + 0.97 * pow(1.0 - abs(dot(N, V)), 3.0);
  // the sheet is thin and uneven: streaks run up it
  float streak = 0.55 + 0.45 * sin(atan(vW.z, vW.x) * 900.0 + vW.y * 260.0) * sin((vW.x + vW.z) * 410.0);
  vec3 col = textureLod(uEnv, reflect(-V, N), 1.0).rgb * F * 0.7;
  col += textureLod(uEnv, normalize(-V + N * 0.25 + vec3(0.0, 0.5, 0.0)), 3.0).rgb * (0.03 * streak + 0.2 * vRim * (1.0 - 0.6 * vBig));
  float a = clamp(F * 0.45 + 0.015, 0.0, 1.0) * vA;
  o = vec4(col * vA, a * 0.75);
}
`;

function premultiplied(m) {
  m.transparent = true;
  m.depthTest = false;
  m.depthWrite = false;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  return m;
}

function baseUniforms() {
  return {
    uViewProj: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, uCamRight: { value: new THREE.Vector3() },
    uCamUp: { value: new THREE.Vector3() }, uCamFwd: { value: new THREE.Vector3() }, uTan: { value: new THREE.Vector2() },
    uRes: { value: new THREE.Vector2() }, uNear: { value: 0.03 }, uFocus: { value: 5 }, uAperture: { value: 0.003 },
    uShutterS: { value: 0 }, uSeed: { value: 0 }, uQuality: { value: 1 }, uEnv: { value: null }, uDepth: { value: null }, uRainGlow: { value: 0 }, uGlint: { value: 2.3 },
  };
}

function quadGeo() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

function fieldLayer(shared, cell, span, per, dmin, minR, maxR) {
  const geo = quadGeo();
  geo.instanceCount = span[0] * span[1] * span[2] * per;
  const mat = premultiplied(new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FIELD_VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
    uniforms: {
      ...shared, uCell: { value: cell }, uSpan: { value: new THREE.Vector3(...span) }, uPer: { value: per }, uDmin: { value: dmin },
      uMinR: { value: minR }, uMaxR: { value: maxR },
    },
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

const LIST_MAX = 24000;
const CROWN_MAX = 2600;

export function makeWater({ rainTop, rainBox, clear = [0, -100, 0, 0], lamps = [] }) {
  // the lanterns out in the weather (not the floodlights or the lamp indoors)
  const open = lamps.filter((l) => l.kind !== 'flood' && l.kind !== 'cat' && l.kind !== 'bike').slice(0, LAMP_MAX);
  const lampP = Array.from({ length: LAMP_MAX }, (_, i) => new THREE.Vector4(...(open[i] ? open[i].p : [0, -100, 0]), 0));
  const lampC = Array.from({ length: LAMP_MAX }, (_, i) => new THREE.Vector3(...(open[i] ? open[i].color.map((c) => c * open[i].intensity) : [0, 0, 0])));
  const shared = { uLampP: { value: lampP }, uLampC: { value: lampC }, uLampN: { value: open.length }, ...baseUniforms(), uTimeS: { value: 0 }, uRainTop: { value: rainTop }, uRainBox: { value: rainBox }, uClear: { value: new THREE.Vector4(...clear) } };
  // expected count of drops per cubic metre above Dmin: N0/L * exp(-L Dmin)
  const density = (dmin) => (8000 / LAMBDA_MP) * Math.exp(-LAMBDA_MP * dmin);
  const near = fieldLayer(shared, 0.5, [14, 12, 14], Math.round(density(0.9) * 0.125), 0.9, 0.12, 3.4);
  const mid = fieldLayer(shared, 2.0, [14, 9, 14], Math.round(density(2.4) * 8), 2.4, 3.4, 14);

  const listGeo = quadGeo();
  const listData = new Float32Array(LIST_MAX * 8);
  const listIB = new THREE.InstancedInterleavedBuffer(listData, 8);
  listIB.setUsage(THREE.DynamicDrawUsage);
  listGeo.setAttribute('iP', new THREE.InterleavedBufferAttribute(listIB, 4, 0));
  listGeo.setAttribute('iV', new THREE.InterleavedBufferAttribute(listIB, 4, 4));
  const listMat = premultiplied(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: LIST_VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: shared }));
  const listMesh = new THREE.Mesh(listGeo, listMat);
  listMesh.frustumCulled = false;

  const crownGeo = new THREE.InstancedBufferGeometry();
  {
    const NU = 128, NV = 8;
    const pos = [], idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) pos.push(i / NU, j / NV, 0);
    for (let j = 0; j < NV; j++) {
      for (let i = 0; i < NU; i++) {
        const a = j * (NU + 1) + i;
        idx.push(a, a + 1, a + NU + 2, a, a + NU + 2, a + NU + 1);
      }
    }
    crownGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    crownGeo.setIndex(idx);
  }
  const crownData = new Float32Array(CROWN_MAX * 8);
  const crownIB = new THREE.InstancedInterleavedBuffer(crownData, 8);
  crownIB.setUsage(THREE.DynamicDrawUsage);
  crownGeo.setAttribute('iP', new THREE.InterleavedBufferAttribute(crownIB, 4, 0));
  crownGeo.setAttribute('iK', new THREE.InterleavedBufferAttribute(crownIB, 4, 4));
  const crownMat = premultiplied(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CROWN_VERT, fragmentShader: CROWN_FRAG, side: THREE.DoubleSide, uniforms: shared }));
  const crownMesh = new THREE.Mesh(crownGeo, crownMat);
  crownMesh.frustumCulled = false;

  return {
    shared, near, mid, listMesh, crownMesh,
    setList(n, data) {
      listData.set(data.subarray(0, n * 8));
      listIB.needsUpdate = true;
      listGeo.instanceCount = n;
    },
    setCrowns(n, data) {
      crownData.set(data.subarray(0, n * 8));
      crownIB.needsUpdate = true;
      crownGeo.instanceCount = n;
    },
    render(renderer, target, cam, { depth, env, width, height, focus, aperture, shutterS, timeS, seed, quality = 1, field = true, rainGlow = 0 }) {
      const u = shared;
      u.uViewProj.value.copy(cam.viewProj);
      u.uCamPos.value.set(...cam.pos);
      u.uCamRight.value.set(...cam.right);
      u.uCamUp.value.set(...cam.up);
      u.uCamFwd.value.set(...cam.fwd);
      u.uTan.value.set(...cam.tan);
      u.uRes.value.set(width, height);
      u.uNear.value = cam.near;
      u.uFocus.value = focus;
      u.uAperture.value = aperture;
      u.uShutterS.value = shutterS;
      u.uSeed.value = seed;
      u.uQuality.value = quality;
      u.uRainGlow.value = rainGlow;
      u.uEnv.value = env;
      u.uDepth.value = depth;
      u.uTimeS.value = timeS;
      renderer.setRenderTarget(target);
      if (crownGeo.instanceCount) renderer.render(crownMesh, dummyCamera);
      if (field) {
        renderer.render(mid, dummyCamera);
        renderer.render(near, dummyCamera);
      }
      if (listGeo.instanceCount) renderer.render(listMesh, dummyCamera);
    },
    LIST_MAX,
    CROWN_MAX,
  };
}

// ---------------------------------------------------------------------------
// Everything that is placed rather than falling anonymously.
export function makeSplashes(town, puddles, filmCam, tauOf) {
  const R = new Rand(99);
  const list = new Float32Array(LIST_MAX * 8);
  const crowns = new Float32Array(CROWN_MAX * 8);

  // foreground drops composed for the two lens shots, fixed in the world
  const heroes = [];
  const frameOf = (tref) => {
    const c = filmCam(tref);
    const f = v3.norm(v3.sub(c.look, c.pos));
    const r = v3.norm(v3.cross(f, [0, 1, 0]));
    const u = v3.cross(r, f);
    const tanY = Math.tan((c.vfov * Math.PI) / 360);
    const at = (sx, sy, z) => v3.add(c.pos, v3.add(v3.mul(f, z), v3.add(v3.mul(r, sx * tanY * (16 / 9) * z), v3.mul(u, sy * tanY * z))));
    return { at, tanY, tref: tauOf(tref) };
  };
  // hand-placed large drops [screen x, screen y, distance m, diameter mm],
  // then a scatter that keeps clear of them and of each other
  const compose = (tref, big, layers, seed) => {
    const F = frameOf(tref);
    const h = new Rand(seed);
    const placed = [];
    const add = (sx, sy, z, D) => {
      placed.push({ sx, sy, size: D / 1000 / z / (2 * F.tanY) });
      heroes.push({ p: F.at(sx, sy, z), D: D / 1000, tref: F.tref });
    };
    for (const b of big) add(...b);
    for (const [count, near, far, spreadX, spreadY, dmin, dmax] of layers) {
      let made = 0;
      for (let tries = 0; made < count && tries < count * 80; tries++) {
        const sx = h.range(-spreadX, spreadX), sy = h.range(-spreadY, spreadY);
        const z = near * Math.pow(far / near, h.f());
        const D = dmin + (dmax - dmin) * h.f() * h.f();
        const size = D / 1000 / z / (2 * F.tanY);
        if (placed.some((q) => Math.hypot((q.sx - sx) * 1.78, q.sy - sy) < (q.size + size) * 2.4)) continue;
        add(sx, sy, z, D);
        made++;
      }
    }
  };
  // the hook
  compose(0.0, [
    [0.43, -0.25, 0.039, 6.0], [-0.50, -0.08, 0.052, 5.9], [0.17, 0.12, 0.046, 6.0], [-0.13, -0.56, 0.07, 5.6],
    [0.25, 0.34, 0.085, 5.6], [-0.74, 0.56, 0.09, 5.2], [0.80, 0.18, 0.1, 5.6], [-0.27, 0.24, 0.17, 5.2],
    [0.70, -0.66, 0.085, 5.4], [-0.76, -0.55, 0.11, 5.4], [0.05, 0.70, 0.13, 5.0], [0.12, -0.28, 0.24, 5.2],
  ], [[40, 0.14, 0.4, 1.0, 0.98, 3.0, 5.4], [110, 0.4, 1.4, 1.05, 1.05, 2.4, 5.0]], 5);
  // the money shot: many drops, each holding the bolt; the largest hang beside
  // the channel's line of sight, where a lens shows it near its middle
  compose(41.35, [
    [-0.34, 0.30, 0.046, 6.0], [0.22, 0.46, 0.05, 6.0], [-0.12, -0.08, 0.058, 5.9], [0.38, 0.04, 0.052, 6.0],
    [-0.56, 0.62, 0.06, 5.8], [0.08, 0.78, 0.072, 5.6], [-0.50, -0.30, 0.055, 5.8], [0.62, 0.46, 0.066, 5.8],
    [0.72, -0.24, 0.058, 5.9], [0.18, -0.50, 0.07, 5.6], [-0.78, 0.08, 0.072, 5.6], [-0.22, -0.68, 0.08, 5.4],
    [0.46, -0.64, 0.085, 5.6], [-0.80, -0.62, 0.09, 5.4], [0.86, 0.72, 0.09, 5.4], [-0.84, 0.74, 0.1, 5.2],
  ], [[44, 0.1, 0.24, 1.0, 0.98, 3.6, 5.8], [150, 0.24, 1.2, 1.05, 1.05, 2.4, 5.2]], 9);

  // the child's splash: droplets thrown on parabolas from both boots
  const kid = town.child;
  // the landed boot (child-local, scaled by the child's height)
  const boots = [kid.toWorld([-0.078, 0.02, 0.07]), kid.toWorld([-0.07, 0.02, 0.0])];
  const spray = [];
  for (let i = 0; i < 1500; i++) {
    const b = boots[i % 2];
    const a = R.f() * TAU;
    const sheet = i < 800;
    const speed = sheet ? R.range(1.1, 1.9) : R.range(0.6, 2.7);
    const elev = sheet ? R.range(0.75, 1.1) : R.range(0.5, 1.4);
    spray.push({
      o: [b[0] + Math.cos(a) * 0.09, 0.02, b[2] + Math.sin(a) * 0.09],
      v: [Math.cos(a) * Math.cos(elev) * speed, Math.sin(elev) * speed, Math.sin(a) * Math.cos(elev) * speed],
      age: sheet ? R.range(0.05, 0.1) : R.range(0.04, 0.2),
      D: (sheet ? R.range(3.0, 6.5) : R.range(2.2, 9.0)) / 1000,
    });
  }

  const beads = [];
  {
    const h = new Rand(1213);
    for (let i = 0; i < boots.length; i++) {
      for (const [count, radius, low, high] of [[46, 0.205, 0.045, 0.115], [60, 0.31, 0.06, 0.16]]) {
        for (let k = 0; k < count; k++) {
          const a = ((k + h.range(-0.4, 0.4)) / count) * TAU, r = radius * h.range(0.9, 1.14);
          beads.push({ i, x: Math.cos(a) * r, y: h.range(low, high), z: Math.sin(a) * r, D: h.range(0.0035, 0.0085) });
        }
      }
    }
  }

  const impactCells = [];
  {
    const h = new Rand(71);
    // places where drops strike: street and square
    for (let z = -14; z < 66; z += 0.62) {
      for (let x = -19; x < 19; x += 0.62) {
        if (z > 15 && Math.abs(x) > 3.2) continue;
        impactCells.push([x + h.range(-0.3, 0.3), z + h.range(-0.3, 0.3), h.f(), h.f()]);
      }
    }
  }

  return function build(t, tau, camPos) {
    const s = tau * 1e-6;
    let n = 0, nc = 0;
    const push = (p, D, v) => {
      if (n >= LIST_MAX) return;
      list.set([p[0], p[1], p[2], D, v[0], v[1], v[2], 0], n * 8);
      n++;
    };
    const crown = (x, y, z, age, size, seed) => {
      if (nc >= CROWN_MAX) return;
      crowns.set([x, y, z, 0, age, size, seed, 0], nc * 8);
      nc++;
    };
    for (const h of heroes) {
      const v = fallSpeed(h.D * 1000);
      const y = h.p[1] - v * (tau - h.tref) * 1e-6;
      if (y < 0.02 || Math.abs(h.p[0] - camPos[0]) > 6 || Math.abs(h.p[2] - camPos[2]) > 6) continue;
      push([h.p[0], y, h.p[2]], h.D, [0, -v, 0]);
    }
    // the child's splash, thrown up just before the film starts
    if (Math.abs(camPos[2] - 46) < 40) {
      for (const q of spray) {
        const a = q.age + s;
        const y = q.o[1] + q.v[1] * a - 4.9 * a * a;
        if (y < 0.0) continue;
        push([q.o[0] + q.v[0] * a, y, q.o[2] + q.v[2] * a], q.D, [q.v[0], q.v[1] - 9.8 * a, q.v[2]]);
      }
      // beads pinching off the rims of the two sheets
      for (const b of beads) push([boots[b.i][0] + b.x, b.y, boots[b.i][2] + b.z], b.D, [0, 0.4, 0]);
      for (let i = 0; i < boots.length; i++) {
        crown(boots[i][0], 0.0, boots[i][2], 0.36 + s * 3.0, 0.1, 17 + i);
        crown(boots[i][0], 0.0, boots[i][2], 0.24 + s * 3.5, 0.17, 29 + i);
      }
    }
    // rain striking the ground: crowns, then thin Worthington jets with a bead on top
    const period = 0.19;
    for (let i = 0; i < impactCells.length; i++) {
      const c = impactCells[i];
      const dx = c[0] - camPos[0], dz = c[1] - camPos[2];
      if (dx * dx + dz * dz > 24 * 24) continue;
      const cyc = s / period + c[2];
      const k = Math.floor(cyc);
      const age = (cyc - k) * period;
      const jx = ((Math.sin((k + 1) * 12.9898 + i * 78.233) * 43758.5453) % 1) * 0.25;
      const jz = ((Math.sin((k + 1) * 39.346 + i * 11.135) * 24634.6345) % 1) * 0.25;
      const x = c[0] + jx, z = c[1] + jz;
      const size = 0.007 + c[3] * 0.007;
      if (age < 0.026) {
        crown(x, 0.0, z, age / 0.026, size, i + k * 7);
        for (let d = 0; d < 6; d++) {
          const a = (d / 6) * TAU + c[2] * 9;
          const rr = size * (0.8 + (age / 0.026) * 2.6);
          const y = size * 2.2 * Math.sin(Math.PI * Math.min(1, age / 0.03 + 0.08));
          push([x + Math.cos(a) * rr, y, z + Math.sin(a) * rr], 0.0016 + c[3] * 0.0012, [Math.cos(a) * 0.5, 0.2, Math.sin(a) * 0.5]);
        }
      } else if (age < 0.075 && c[3] > 0.45) {
        const u = (age - 0.026) / 0.049;
        const H = size * 5.2 * Math.sin(Math.PI * u);
        for (let d = 0; d < 6; d++) push([x, H * (d / 6), z], size * 0.32 * (1 - d * 0.07), [0, 0, 0]);
        push([x, H * 1.06, z], size * 0.55, [0, 0.2, 0]);
      }
    }
    // fountain: four ropes of water breaking into beads
    if (Math.hypot(camPos[0] + 7.6, camPos[2] - 1.6) < 70) {
      for (let k = 0; k < town.spouts.length; k++) {
        const sp = town.spouts[k];
        const g = 9.81;
        const vy = sp.v[1];
        const flight = (vy + Math.sqrt(vy * vy + 2 * g * (sp.p[1] - sp.floor))) / g;
        for (let j = 0; j < 150; j++) {
          let u = (j / 150 + s / flight) % 1;
          if (u < 0) u += 1;
          const a = u * flight;
          const wob = u * u * 0.025;
          push([
            sp.p[0] + sp.v[0] * a + Math.sin(j * 91.7) * wob,
            sp.p[1] + vy * a - 0.5 * g * a * a + Math.sin(j * 17.3) * wob,
            sp.p[2] + sp.v[2] * a + Math.sin(j * 53.1) * wob,
          ], 0.009 - u * 0.005, [sp.v[0], vy - g * a, sp.v[2]]);
        }
      }
    }
    // drips from eaves, awnings, signs and umbrella tips
    for (let i = 0; i < town.drips.length; i++) {
      const d = town.drips[i];
      const dx = d.p[0] - camPos[0], dz = d.p[2] - camPos[2];
      if (dx * dx + dz * dz > 30 * 30) continue;
      if (town.catWin && v3.dist(d.p, town.catWin.c) < 1.5) continue;
      const ph = (d.seed % 997) / 997;
      const per = 0.9 + ((d.seed % 131) / 131) * 1.4;
      let u = (s / per + ph) % 1;
      if (u < 0) u += 1;
      // far eaves keep only a few beads, or their even spacing reads as fairy lights
      const far = Math.hypot(dx, d.p[1] - camPos[1], dz);
      if (far > 9 && ph > Math.max(0, 1 - (far - 9) / 12)) continue;
      const fade = 1 - smoothstep(11, 22, far) * 0.55;
      // the bead swelling on the lip
      push([d.p[0], d.p[1], d.p[2]], (0.0022 + 0.0028 * u) * fade, [0, 0, 0]);
      const a = u * per;
      const y = d.p[1] - 0.012 - 4.9 * a * a;
      if (y > (d.floor || 0) && a < 1.0) push([d.p[0], y, d.p[2]], 0.0042 * fade, [0, -9.8 * a, 0]);
    }
    return { list, n, crowns, nc };
  };
}
