// Full-screen passes: ambient occlusion, deferred lighting, screen-space reflections,
// haze with light shafts, composite, temporal accumulation, bloom and the final grade.
import { FSQ_VERT, FOG, DEPTH, AGX } from './glsl.js';
import { SKY, SKY_DETAIL, EMITTERS, BRDF, FIRE } from './lights.js';
import { rawMaterial } from './surface.js';
import * as THREE from 'three';

const full = (fs, uniforms, extra = {}) =>
  rawMaterial(FSQ_VERT, fs, uniforms, { depthTest: false, depthWrite: false, ...extra });

// ================================================================ ambient occlusion (half res)
const AO_FRAG = /* glsl */`
uniform sampler2D tDepth, tNormal;
uniform mat4 uView;
uniform vec2 uSize;          // full-resolution size
uniform float uProjY, uFrame;
${DEPTH}
in vec2 vUv;
out vec4 outColor;
void main() {
  float d = texture(tDepth, vUv).r;
  if (isSky(d)) { outColor = vec4(1.0, 1e5, 0.0, 1.0); return; }
  vec3 P = viewPos(vUv, d);
  vec3 N = normalize(mat3(uView) * texture(tNormal, vUv).xyz);
  float z = -P.z;
  float rot = hash12(gl_FragCoord.xy + uFrame * 17.31) * 6.2831853;
  float jit = hash12(gl_FragCoord.yx * 1.7 + uFrame * 5.7);
  float occSmall = 0.0, occBig = 0.0;
  for (int i = 0; i < 14; i++) {
    bool big = i >= 7;
    float R = big ? 7.0 : 0.9;
    float k = (float(i % 7) + jit) / 7.0;
    float a = rot + float(i) * 2.39996;
    float rpx = clamp(R * uProjY / z, 3.0, big ? 260.0 : 120.0) * (0.15 + 0.85 * k);
    vec2 uv = vUv + vec2(cos(a), sin(a)) * rpx / uSize;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
    float sd = texture(tDepth, uv).r;
    if (isSky(sd)) continue;
    vec3 v = viewPos(uv, sd) - P;
    float vv = dot(v, v);
    float o = max(0.0, dot(v, N) - 0.004 * z - 0.02) / (vv + 0.05 * R * R);
    o *= 1.0 - smoothstep(R * R, R * R * 4.0, vv);
    if (big) occBig += o * R; else occSmall += o * R;
  }
  float ao = clamp(1.0 - occSmall * 0.11, 0.0, 1.0) * clamp(1.0 - occBig * 0.085, 0.0, 1.0);
  outColor = vec4(ao, z, 0.0, 1.0);
}
`;

// ================================================================ deferred lighting
const LIGHT_FRAG = /* glsl */`
uniform sampler2D tAlbedo, tNormal, tEmissive, tDepth, tAO;
uniform sampler2DArray uForestMaps;
uniform vec3 uCam;
uniform mat4 uViewInv, uViewProj, uView;
uniform vec4 uPL[NPL];
uniform vec3 uPLC[NPL];
uniform int uPLCount;
uniform vec2 uForestCentre;
uniform float uForestSize, uForestGain, uFrame, uSkyGain, uTime;
${FIRE}
${DEPTH}
${SKY}
${SKY_DETAIL}
${EMITTERS}
${BRDF}
in vec2 vUv;
out vec4 outColor;

// march a short way toward the light through the depth buffer: railings, grates, girders
float contactShadow(vec3 P, vec3 N, vec3 L, float viewZ, float jit) {
  float len = clamp(viewZ * 0.06, 0.6, 7.0);
  vec3 p = P + N * (0.02 + viewZ * 0.0006);
  float shade = 1.0;
  for (int i = 0; i < 14; i++) {
    float t = (float(i) + jit) / 14.0;
    vec3 q = p + L * (len * t * t + 0.03);
    vec4 c = uViewProj * vec4(q, 1.0);
    if (c.w <= 0.0) break;
    vec2 uv = c.xy / c.w * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float sd = texture(tDepth, uv).r;
    if (isSky(sd)) continue;
    float diff = c.w - viewDistZ(uv, sd);
    if (diff > 0.02 + viewZ * 0.0015 && diff < 0.35 + len * t * 0.5) { shade = smoothstep(0.55, 1.0, t); break; }
  }
  return shade;
}

void main() {
  float d = texture(tDepth, vUv).r;
  vec3 vp = viewPos(vUv, isSky(d) ? (uReversed > 0.5 ? 1e-7 : 0.9999999) : d);
  vec3 dirV = normalize(vp);
  vec3 dir = normalize(mat3(uViewInv) * dirV);
  if (isSky(d)) { outColor = vec4(skyFull(dir) * uSkyGain, 1.0); return; }

  vec3 P = (uViewInv * vec4(vp, 1.0)).xyz;
  float viewZ = -vp.z;
  vec4 ga = texture(tAlbedo, vUv), gn = texture(tNormal, vUv), ge = texture(tEmissive, vUv);
  vec3 albedo = ga.rgb * ga.rgb;
  float rough = ga.a, metal = gn.w;
  vec3 N = normalize(gn.xyz);
  vec3 V = -dir;
  float NoV = clamp(dot(N, V), 1e-3, 1.0);

  // bilateral fetch of the half-resolution occlusion
  vec2 hs = vec2(textureSize(tAO, 0));
  vec2 hp = vUv * hs - 0.5;
  vec2 base = floor(hp), f = hp - base;
  float aoSum = 0.0, wSum = 1e-4;
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    vec2 s = texelFetch(tAO, clamp(ivec2(base) + o, ivec2(0), ivec2(hs) - 1), 0).rg;
    float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y);
    w *= exp(-abs(s.g - viewZ) / (0.02 * viewZ + 0.05));
    aoSum += s.r * w; wSum += w;
  }
  float ao = (wSum > 2e-4 ? aoSum / wSum : 1.0) * ge.a;

  vec3 diffC = albedo * (1.0 - metal);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  float alpha = max(rough * rough, 0.025);
  float jit = hash12(gl_FragCoord.xy * 0.731 + uFrame * 11.13);
  vec3 Lo = ge.rgb;
  vec3 R = reflect(dir, N);
  bool mirrorLike = rough < 0.26;

  // ---- sky
  vec3 skyAmb = mix(vec3(0.16, 0.12, 0.10) * (uSkyHorizon + uDawn * 0.4), uSkyZenith * 1.7 + uSkyHorizon * 0.9, N.y * 0.5 + 0.5);
  Lo += (diffC + F0 * 0.35 * rough) * skyAmb * ao * 1.9 * uSkyGain;
  if (!mirrorLike) {
    vec3 Rr = normalize(mix(R, N, rough * rough));
    float horizonFade = clamp(1.0 + dot(Rr, N), 0.0, 1.0);
    vec3 env = skyBase(Rr) * uSkyGain * (Rr.y > 0.0 ? 1.0 : 0.35);
    env += (volSample(P + Rr * 9.0).rgb * 0.55 + volSample(P + Rr * 42.0).rgb * 0.45) * 0.35;
    Lo += envBRDF(F0, rough, NoV) * env * horizonFade * horizonFade * mix(1.0, ao, 0.8);
  }

  // ---- the first of the dawn: a faint, low, warm light from one side of the sky
  {
    vec3 Ld = normalize(vec3(uDawnDir.x, 0.14, uDawnDir.y));
    float wrap = clamp(dot(N, Ld) * 0.62 + 0.38, 0.0, 1.0);
    vec3 Ed = uDawn * 1.5 * uSkyGain * mix(1.0, ao, 0.6);
    Lo += diffC * Ed * wrap * wrap;
    float NoL = max(dot(N, Ld), 0.0);
    vec3 H = normalize(Ld + V);
    float a2 = max(alpha, 0.09);
    // (no glint on standing water: before sunrise there is no disc to reflect, only sky)
    if (!mirrorLike) Lo += F_Schlick(F0, max(dot(V, H), 0.0)) * D_GGX(max(dot(N, H), 0.0), a2) * V_Smith(NoV, NoL, a2) * NoL * Ed * 2.0;
  }

  // ---- the token shafts
  float shadow = 1.0;
  int n = int(uTowerCount);
  if (P.y > 100.0 && n > 0) {
    int i0 = towerIndex(P.x);
    {
      vec4 tw = texelFetch(uTowers, ivec2(i0, 0), 0);
      vec2 to = tw.xy - P.xz;
      float h = length(to);
      if (h > 9.0 && h < 160.0 && viewZ < 260.0) {
        vec3 L = normalize(vec3(to.x, (jit - 0.5) * 0.5 * h, to.y));
        if (dot(N, L) > 0.02) shadow = contactShadow(P, N, L, viewZ, jit);
      }
    }
    int s0 = int(clamp(floor((P.y - 120.0) / 80.0), 0.0, 15.0));
    for (int k = -2; k <= 2; k++) {
      int j = i0 + k;
      if (j < 0 || j >= n) continue;
      vec4 tw = texelFetch(uTowers, ivec2(j, 0), 0);
      float rMin = 9.5 * tw.z;
      vec3 E = vec3(0.0);
      for (int ds = -1; ds <= 1; ds++) {
        int s = s0 + ds;
        if (s < 0 || s > 15) continue;
        float y1 = 120.0 + 80.0 * float(s);
        E += shaftSeg(j, s) * lineE(P, N, tw.xy, y1, y1 + 80.0, rMin);
      }
      if (s0 >= 2) E += shaftSum(j, 0, s0 - 2) / float(s0 - 1) * lineE(P, N, tw.xy, 120.0, 120.0 + 80.0 * float(s0 - 1), rMin);
      if (s0 <= 13) E += shaftSum(j, s0 + 2, 15) / float(14 - s0) * lineE(P, N, tw.xy, 120.0 + 80.0 * float(s0 + 2), 1400.0, rMin);
      float vis = columnVis(P, tw);
      if (k == 0) vis *= shadow;
      Lo += diffC / PI * E * vis * uShaftGain * mix(1.0, ao, 0.55);
      if (k >= -1 && k <= 1) {
        // specular: the point on the shaft nearest the mirrored view ray
        vec3 w0 = P - vec3(tw.x, 0.0, tw.y);
        float b = R.y, den = max(1.0 - b * b, 0.02);
        float sy = clamp((w0.y - b * dot(w0, R)) / den, 122.0, 1398.0);
        vec3 Lp = vec3(tw.x, sy, tw.y) - P;
        float dist = length(Lp);
        vec3 L = Lp / dist;
        float NoL = dot(N, L);
        if (NoL > 0.0) {
          float a = max(alpha, 0.045);
          float ap = clamp(a + 7.0 * tw.z / (2.0 * dist), 0.0, 1.0);
          vec3 H = normalize(L + V);
          vec3 spec = D_GGX(max(dot(N, H), 0.0), ap) * V_Smith(NoV, NoL, a) * F_Schlick(F0, dot(V, H)) * (a / ap);
          vec3 irr = shaftSeg(j, int(clamp((sy - 120.0) / 80.0, 0.0, 15.999))) / (6.2831853 * max(length(Lp.xz), rMin));
          Lo += min(spec * irr * NoL, vec3(6.0)) * vis * uShaftGain * 0.8;
        }
      }
    }
  } else if (n > 0) {
    // the plain and the Lexicon see the whole avenue overhead, in clusters of eight towers
    for (int c = 0; c < int(uClusterCount); c++) {
      vec4 cl = texelFetch(uClusters, ivec2(c, 0), 0);
      vec3 lam = texelFetch(uClusters, ivec2(c, 1), 0).rgb;
      float E = lineE(P, N, cl.xy, 120.0, 1400.0, 70.0);
      Lo += diffC / PI * lam * E * uShaftGain * ao * 2.2;
      // seen from far out on the plain the avenue is one great wall of light: a long soft spill
      vec2 away = cl.xy - P.xz;
      Lo += diffC / PI * lam * max(N.y, 0.0) * uShaftGain * ao * 0.00042 / (1.0 + dot(away, away) / (520.0 * 520.0));
      vec3 L = normalize(vec3(cl.x, 420.0, cl.y) - P);
      float NoL = dot(N, L);
      if (NoL > 0.0 && !mirrorLike) {      // wet ground reflects the real thing instead
        float a = max(alpha, 0.06), ap = clamp(a + 0.12, 0.0, 1.0);
        vec3 H = normalize(L + V);
        vec3 spec = D_GGX(max(dot(N, H), 0.0), ap) * V_Smith(NoV, NoL, a) * F_Schlick(F0, dot(V, H)) * (a / ap);
        Lo += min(spec * lam * E * NoL, vec3(3.0)) * uShaftGain * 0.25;
      }
    }
  }

  // ---- beams, neurons, spires, intake threads: irradiance volumes
  {
    vec3 q = P + N * 3.2;
    vec4 v = volSample(q);
    const float e = 7.0;
    vec3 g = vec3(volSample(q + vec3(e, 0, 0)).a - volSample(q - vec3(e, 0, 0)).a,
                  volSample(q + vec3(0, e, 0)).a - volSample(q - vec3(0, e, 0)).a,
                  volSample(q + vec3(0, 0, e)).a - volSample(q - vec3(0, 0, e)).a);
    float gl = length(g);
    float coh = clamp(gl / (v.a + 1e-5) * 0.8, 0.0, 1.0);
    vec3 gd = gl > 1e-7 ? g / gl : N;
    float facing = mix(0.75, pow(clamp(dot(N, gd) * 0.5 + 0.5, 0.0, 1.0), 1.5) * 1.8, coh);
    vec3 irr = v.rgb * facing;
    Lo += diffC / PI * irr * mix(1.0, ao, 0.7);
    // a soft directional highlight from the same light
    vec3 H = normalize(gd + V);
    float NoL = max(dot(N, gd), 0.0);
    float a = max(alpha, 0.12);
    Lo += min(D_GGX(max(dot(N, H), 0.0), a) * V_Smith(NoV, NoL, a) * F_Schlick(F0, dot(V, H)) * v.rgb * NoL * coh * 0.8, vec3(4.0)) * ao;
  }

  // ---- pools of light on the neuron forest floors
  {
    float rel = P.y - 120.0;
    float layer = floor(rel / 160.0);
    float yy = rel - layer * 160.0 - 108.0;
    if (layer >= 0.0 && layer < 8.0 && yy > -0.8 && yy < 17.0) {
      vec2 uv = (P.xz - uForestCentre) / uForestSize + 0.5;
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
        float E = textureLod(uForestMaps, vec3(uv, layer), 0.0).r;
        float du = 3.0 / uForestSize;
        vec2 g = vec2(textureLod(uForestMaps, vec3(uv + vec2(du, 0.0), layer), 0.0).r - textureLod(uForestMaps, vec3(uv - vec2(du, 0.0), layer), 0.0).r,
                      textureLod(uForestMaps, vec3(uv + vec2(0.0, du), layer), 0.0).r - textureLod(uForestMaps, vec3(uv - vec2(0.0, du), layer), 0.0).r);
        vec2 gd = length(g) > 1e-6 ? normalize(g) : vec2(0.0);
        float lift = clamp((8.0 - yy) / 8.0, -1.0, 1.0);
        float facing = max(0.0, N.y * max(lift, 0.15) + dot(N.xz, gd) * 0.85 + 0.12);
        vec3 col = vec3(1.0, 0.70, 0.38) * E * facing * uForestGain * forestFire(int(layer), uTime);
        Lo += diffC / PI * col * ao;
        vec3 L = normalize(vec3(gd.x * 0.8, max(lift, 0.2), gd.y * 0.8));
        vec3 H = normalize(L + V);
        float a = max(alpha, 0.1);
        Lo += min(D_GGX(max(dot(N, H), 0.0), a) * V_Smith(NoV, max(dot(N, L), 0.0), a) * F_Schlick(F0, dot(V, H)) * col * max(dot(N, L), 0.0) * 0.35, vec3(3.0));
      }
    }
  }

  // ---- words of light, the brightest neurons, spire tips
  for (int i = 0; i < uPLCount; i++) {
    vec3 Lv = uPL[i].xyz - P;
    float d2 = dot(Lv, Lv), range = uPL[i].w;
    if (d2 > range * range) continue;
    float dist = sqrt(d2);
    vec3 L = Lv / dist;
    float NoL = max(dot(N, L), 0.0);
    if (NoL <= 0.0) continue;
    float x = dist / range;
    float win = clamp(1.0 - x * x * x * x, 0.0, 1.0);
    vec3 irr = uPLC[i] / max(d2, 6.0) * win * win;
    vec3 H = normalize(L + V);
    float a = max(alpha, 0.06), ap = clamp(a + 2.0 / (2.0 * dist), 0.0, 1.0);
    vec3 spec = D_GGX(max(dot(N, H), 0.0), ap) * V_Smith(NoV, NoL, a) * F_Schlick(F0, dot(V, H)) * (a * a) / (ap * ap);
    Lo += (diffC / PI * mix(1.0, ao, 0.5) + min(spec, vec3(8.0))) * irr * NoL;
  }

  outColor = vec4(Lo, 1.0);
}
`;

// ================================================================ screen-space reflections
const SSR_FRAG = /* glsl */`
uniform sampler2D tColor, tAlbedo, tNormal, tDepth;
uniform vec3 uCam;
uniform mat4 uViewInv, uViewProj, uView;
uniform float uFrame, uSkyGain;
${DEPTH}
${SKY}
${EMITTERS}
${BRDF}
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 base = texture(tColor, vUv).rgb;
  float d = texture(tDepth, vUv).r;
  vec4 ga = texture(tAlbedo, vUv);
  float rough = ga.a;
  if (isSky(d) || rough >= 0.26) { outColor = vec4(base, 1.0); return; }
  vec4 gn = texture(tNormal, vUv);
  vec3 vp = viewPos(vUv, d);
  vec3 P = (uViewInv * vec4(vp, 1.0)).xyz;
  vec3 N = normalize(gn.xyz);
  vec3 V = normalize(uCam - P);
  vec3 F0 = mix(vec3(0.04), ga.rgb * ga.rgb, gn.w);
  float NoV = clamp(dot(N, V), 1e-3, 1.0);
  // jittered microfacet: rougher floors smear their reflections
  float a = rough * rough;
  vec2 u = hash22(gl_FragCoord.xy + uFrame * vec2(7.13, 3.77));
  float phi = 6.2831853 * u.x, ct = sqrt((1.0 - u.y) / (1.0 + (a * a - 1.0) * u.y)), st = sqrt(1.0 - ct * ct);
  vec3 T = normalize(abs(N.y) < 0.9 ? cross(N, vec3(0, 1, 0)) : cross(N, vec3(1, 0, 0))), B = cross(N, T);
  vec3 H = normalize(T * cos(phi) * st + B * sin(phi) * st + N * ct);
  vec3 R = reflect(-V, H);
  if (dot(R, N) < 0.02) R = reflect(-V, N);

  vec3 hitColor = vec3(0.0);
  float hit = 0.0;
  float viewZ = -vp.z;
  vec3 start = P + N * (0.03 + viewZ * 0.001);
  float t = 0.0, stepLen = max(0.12, viewZ * 0.012), prevT = 0.0;
  float jit = hash12(gl_FragCoord.xy * 1.37 + uFrame * 2.3);
  for (int i = 0; i < 44; i++) {
    prevT = t;
    t += stepLen * (i == 0 ? 0.4 + jit : 1.0);
    stepLen *= 1.11;
    vec3 q = start + R * t;
    vec4 c = uViewProj * vec4(q, 1.0);
    if (c.w <= 0.1) break;
    vec2 uv = c.xy / c.w * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float sd = texture(tDepth, uv).r;
    if (isSky(sd)) continue;
    float diff = c.w - viewDistZ(uv, sd);
    if (diff > 0.0 && diff < stepLen * 2.0 + 0.4 + c.w * 0.004) {
      float lo = prevT, hi = t;
      for (int k = 0; k < 6; k++) {
        float mid = 0.5 * (lo + hi);
        vec4 cm = uViewProj * vec4(start + R * mid, 1.0);
        vec2 um = cm.xy / cm.w * 0.5 + 0.5;
        if (cm.w - viewDistZ(um, texture(tDepth, um).r) > 0.0) hi = mid; else lo = mid;
      }
      vec4 ch = uViewProj * vec4(start + R * hi, 1.0);
      vec2 uh = ch.xy / ch.w * 0.5 + 0.5;
      hitColor = min(textureLod(tColor, uh, 0.0).rgb, vec3(12.0));
      vec2 edge = smoothstep(vec2(0.0), vec2(0.08), uh) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - uh);
      hit = edge.x * edge.y;
      break;
    }
  }
  vec3 env = skyBase(R) * uSkyGain * (R.y > 0.0 ? 1.0 : 0.2);
  env += (volSample(P + R * 14.0).rgb * 0.5 + volSample(P + R * 60.0).rgb * 0.5) * 0.4;
  vec3 refl = mix(env, hitColor, hit);
  outColor = vec4(base + refl * envBRDF(F0, rough, NoV), 1.0);
}
`;

// ================================================================ haze and light shafts (half res)
const HAZE_FRAG = /* glsl */`
uniform sampler2D tDepth;
uniform vec3 uCam;
uniform mat4 uViewInv;
uniform vec4 uPL[NPL];
uniform vec3 uPLC[NPL];
uniform int uPLCount;
uniform float uFrame, uTime, uSkyGain, uHazeScatter;
${DEPTH}
${FOG}
${SKY}
${EMITTERS}
in vec2 vUv;
out vec4 outColor;
void main() {
  float d = texture(tDepth, vUv).r;
  vec3 vp = viewPos(vUv, isSky(d) ? (uReversed > 0.5 ? 1e-7 : 0.9999999) : d);
  vec3 dirV = normalize(vp);
  vec3 dir = normalize(mat3(uViewInv) * dirV);
  float dist = isSky(d) ? 7000.0 : length(vp);
  float end = min(dist, 4200.0);
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame * 0.618034);
  vec3 S = vec3(0.0);
  float T = 1.0, prev = 0.0;
  vec3 ambient = (uSkyZenith * 0.9 + uSkyHorizon * 0.7 + uDawn * 0.2) * uSkyGain;
  int n = int(uTowerCount);
  const int STEPS = 36;
  for (int i = 0; i < STEPS; i++) {
    float u = (float(i) + 1.0) / float(STEPS);
    float next = end * u * u;
    float ds = next - prev;
    float t = prev + ds * jit;
    vec3 p = uCam + dir * t;
    prev = next;
    // drifting banks of mist
    float bank = vnoise3(p * vec3(0.012, 0.028, 0.012) + vec3(uTime * 0.05, 0.0, uTime * 0.02));
    float dens = fogDensity(p.y) * (0.35 + 1.3 * bank * bank + 0.1);
    vec4 v = volSample(p);
    vec3 light = ambient + v.rgb * 0.16;
    if (n > 0) {
      int i0 = towerIndex(p.x);
      int seg = int(clamp((p.y - 120.0) / 80.0, 0.0, 15.999));
      float yFade = p.y < 120.0 ? exp((p.y - 120.0) / 90.0) : p.y > 1400.0 ? exp(-(p.y - 1400.0) / 90.0) : 1.0;
      for (int k = -1; k <= 1; k++) {
        int j = i0 + k;
        if (j < 0 || j >= n) continue;
        vec4 tw = texelFetch(uTowers, ivec2(j, 0), 0);
        vec2 to = tw.xy - p.xz;
        float rho = length(to);
        float vis = columnVis(p, tw);
        // the 24 mullions of the glass throw fine radial shadows into the haze
        float ang = atan(to.y, to.x) + tw.w;
        float mull = 1.0 - 0.22 * smoothstep(0.5, 1.0, cos(ang * 24.0)) * smoothstep(60.0, 13.0, rho);
        light += shaftSeg(j, seg) * (uShaftGain * 0.0795775 * 0.9 / max(rho, 10.0 * tw.z)) * vis * vis * mull * yFade;
      }
      for (int c = 0; c < int(uClusterCount); c++) {
        vec4 cl = texelFetch(uClusters, ivec2(c, 0), 0);
        float rho = length(cl.xy - p.xz);
        float w = smoothstep(50.0, 130.0, rho);
        light += texelFetch(uClusters, ivec2(c, 1), 0).rgb * (uShaftGain * 0.0795775 * 0.68 / max(rho, 60.0)) * w * yFade;
      }
    }
    for (int k = 0; k < uPLCount; k++) {
      vec3 Lv = uPL[k].xyz - p;
      float d2 = dot(Lv, Lv), range = uPL[k].w;
      if (d2 > range * range) continue;
      float x2 = d2 / (range * range);
      light += uPLC[k] / (d2 + 30.0) * (1.0 - x2) * (1.0 - x2) * 0.12;
    }
    float a = 1.0 - exp(-dens * ds);
    S += T * a * light * uHazeScatter;
    T *= 1.0 - a;
  }
  // beyond the march the sky takes over
  if (!isSky(d) && dist > end) {
    // the last of the plain dissolves into the horizon: no edge to the world
    float rest = transmittance(uCam, uCam + dir * dist) / max(transmittance(uCam, uCam + dir * end), 1e-4) * exp(-(dist - end) * 0.00016);
    rest *= 1.0 - smoothstep(16000.0, 46000.0, dist);
    // near ground takes the horizon's colour; the far rim takes exactly the sky behind it,
    // so the end of the paving cannot be found
    vec3 air = mix(skyBase(normalize(vec3(dir.x, max(dir.y, 0.004), dir.z))), skyBase(dir), smoothstep(9000.0, 44000.0, dist));
    S += T * (1.0 - rest) * air * uSkyGain;
    T *= rest;
  }
  outColor = vec4(S, T);
}
`;

const COMPOSE_FRAG = /* glsl */`
uniform sampler2D tColor, tHaze, tDepth;
${DEPTH}
in vec2 vUv;
out vec4 outColor;
void main() {
  float d = texture(tDepth, vUv).r;
  float z = isSky(d) ? 1e5 : viewDistZ(vUv, d);
  vec2 hs = vec2(textureSize(tHaze, 0));
  vec2 hp = vUv * hs - 0.5;
  vec2 base = floor(hp), f = hp - base;
  vec4 sum = vec4(0.0);
  float wSum = 0.0;
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    ivec2 t = clamp(ivec2(base) + o, ivec2(0), ivec2(hs) - 1);
    vec2 huv = (vec2(t) + 0.5) / hs;
    float hd = texture(tDepth, huv).r;
    float hz = isSky(hd) ? 1e5 : viewDistZ(huv, hd);
    float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y);
    w *= 1.0 / (1.0 + 40.0 * abs(hz - z) / z);
    w += 1e-5;
    sum += texelFetch(tHaze, t, 0) * w; wSum += w;
  }
  vec4 h = sum / wSum;
  vec3 c = texture(tColor, vUv).rgb;
  outColor = vec4(c * h.a + h.rgb, 1.0);
}
`;

// ================================================================ accumulate / temporal
const ADD_FRAG = /* glsl */`
uniform sampler2D tColor;
uniform float uWeight;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 c = texture(tColor, vUv).rgb;
  c = any(isnan(c)) || any(isinf(c)) ? vec3(0.0) : min(c, vec3(300.0));
  outColor = vec4(c * uWeight, uWeight);
}
`;

const TAA_FRAG = /* glsl */`
uniform sampler2D tColor, tHistory, tDepth;
uniform mat4 uViewInv, uPrevViewProj;
uniform float uBlend, uStill;
uniform vec2 uTexel;
${DEPTH}
in vec2 vUv;
out vec4 outColor;
vec3 compress(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 expand(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }
void main() {
  float d = texture(tDepth, vUv).r;
  vec3 vp = viewPos(vUv, isSky(d) ? (uReversed > 0.5 ? 1e-6 : 0.999999) : d);
  vec4 P = uViewInv * vec4(vp, 1.0);
  vec4 pc = uPrevViewProj * P;
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  vec3 cur = compress(texture(tColor, vUv).rgb);
  vec3 mn = cur, mx = cur;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 s = compress(texture(tColor, vUv + vec2(x, y) * uTexel).rgb);
    mn = min(mn, s); mx = max(mx, s);
  }
  float blend = uBlend;
  if (puv.x < 0.0 || puv.x > 1.0 || puv.y < 0.0 || puv.y > 1.0 || pc.w <= 0.0) blend = 1.0;
  vec3 raw = compress(texture(tHistory, puv).rgb);
  vec3 hist = uStill > 0.5 ? raw : clamp(raw, mn, mx);
  outColor = vec4(expand(mix(hist, cur, blend)), 1.0);
}
`;

// ================================================================ bloom
const DOWN_FRAG = /* glsl */`
uniform sampler2D tColor;
uniform vec2 uTexel;
uniform float uFirst;
in vec2 vUv;
out vec4 outColor;
vec3 s(vec2 o) { return texture(tColor, vUv + o * uTexel).rgb; }
float lumaW(vec3 c) { return uFirst > 0.5 ? 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.25) : 1.0; }
void main() {
  vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2)), d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0)),
       g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2)), j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
  vec3 g0 = (j + k + l + m) * 0.25, g1 = (a + b + d + e) * 0.25, g2 = (b + c + e + f) * 0.25, g3 = (d + e + g + h) * 0.25, g4 = (e + f + h + i) * 0.25;
  float w0 = 0.5 * lumaW(g0), w1 = 0.125 * lumaW(g1), w2 = 0.125 * lumaW(g2), w3 = 0.125 * lumaW(g3), w4 = 0.125 * lumaW(g4);
  outColor = vec4((g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4), 1.0);
}
`;

const UP_FRAG = /* glsl */`
uniform sampler2D tColor;
uniform vec2 uTexel;
uniform float uWeight;
in vec2 vUv;
out vec4 outColor;
vec3 s(vec2 o) { return texture(tColor, vUv + o * uTexel).rgb; }
void main() {
  vec3 c = s(vec2(0)) * 4.0 + (s(vec2(1, 0)) + s(vec2(-1, 0)) + s(vec2(0, 1)) + s(vec2(0, -1))) * 2.0
         + s(vec2(1, 1)) + s(vec2(-1, 1)) + s(vec2(1, -1)) + s(vec2(-1, -1));
  outColor = vec4(c / 16.0 * uWeight, 1.0);
}
`;

// ================================================================ final grade
const FINAL_FRAG = /* glsl */`
uniform sampler2D tColor, tBloom, tCaption;
uniform vec2 uTexel, uOutSize;
uniform float uExposure, uBloom, uGrain, uSeed, uCaptionOn, uFade, uSharpen;
${AGX}
in vec2 vUv;
out vec4 outColor;
vec3 grade(vec3 hdr) {
  vec3 c = agxEotf(agxLook(agx(hdr)));
  // gentle split tone: cool shadows, warm light
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += vec3(-0.006, -0.001, 0.010) * (1.0 - smoothstep(0.0, 0.45, l));
  c *= mix(vec3(1.0), vec3(1.025, 1.0, 0.965), smoothstep(0.35, 0.9, l));
  return clamp(c, 0.0, 1.0);
}
void main() {
  vec3 bloom = texture(tBloom, vUv).rgb;
  // downsample in display space: four taps over the footprint of one output pixel
  vec2 fp = 1.0 / uOutSize;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 o = (vec2(float(i & 1), float(i >> 1)) - 0.5) * 0.5 * fp;
    vec3 hdr = texture(tColor, vUv + o).rgb;
    sum += grade((hdr + bloom * uBloom) * uExposure);
  }
  vec3 c = sum * 0.25;
  // very mild unsharp mask to keep fine architecture crisp after the downsample
  vec3 around = (texture(tColor, vUv + vec2(fp.x, 0.0)).rgb + texture(tColor, vUv - vec2(fp.x, 0.0)).rgb
               + texture(tColor, vUv + vec2(0.0, fp.y)).rgb + texture(tColor, vUv - vec2(0.0, fp.y)).rgb) * 0.25;
  vec3 lowc = grade((around + bloom * uBloom) * uExposure);
  c = clamp(c + clamp(c - lowc, -0.08, 0.08) * uSharpen, 0.0, 1.0);
  // vignette
  vec2 q = vUv - 0.5;
  q.x *= uOutSize.x / uOutSize.y;
  c *= 1.0 - 0.26 * smoothstep(0.35, 1.15, length(q));
  c *= uFade;
  // film grain, fixed by output pixel and frame
  vec2 px = floor(vUv * uOutSize);
  float g1 = hash12(px + uSeed * vec2(37.17, 11.31)), g2 = hash12(px.yx + uSeed * vec2(5.77, 91.03) + 13.0);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c += (g1 + g2 - 1.0) * uGrain * (0.35 + 0.65 * (1.0 - smoothstep(0.1, 0.8, l)));
  if (uCaptionOn > 0.5) {
    vec4 cap = texture(tCaption, vec2(vUv.x, 1.0 - vUv.y));
    c = c * (1.0 - cap.a) + cap.rgb;       // premultiplied
  }
  outColor = vec4(c + (hash12(px + 0.5) - 0.5) / 255.0, 1.0);
}
`;

export function makePasses(shared, NPL) {
  const tex = () => ({ value: null });
  const common = {
    uProjInv: shared.uProjInv, uReversed: shared.uReversed,
  };
  const sky = { uSkyZenith: shared.uSkyZenith, uSkyHorizon: shared.uSkyHorizon, uDawn: shared.uDawn, uDawnDir: shared.uDawnDir, uSkyGain: shared.uSkyGain };
  const emit = {
    uTowers: shared.uTowers, uTowerLight: shared.uTowerLight, uClusters: shared.uClusters, uVolG: shared.uVolG, uVolF: shared.uVolF,
    uVolGMin: shared.uVolGMin, uVolGSize: shared.uVolGSize, uVolFMin: shared.uVolFMin, uVolFSize: shared.uVolFSize,
    uTowerCount: shared.uTowerCount, uClusterCount: shared.uClusterCount, uTowerX0: shared.uTowerX0, uTowerDX: shared.uTowerDX,
    uShaftGain: shared.uShaftGain, uVolGain: shared.uVolGain,
  };
  const points = { uPL: shared.uPL, uPLC: shared.uPLC, uPLCount: shared.uPLCount };
  const cam = { uCam: shared.uCam, uViewInv: shared.uViewInv, uViewProj: shared.uViewProj, uView: shared.uView, uFrame: shared.uFrame };

  return {
    ao: full(AO_FRAG, { ...common, tDepth: tex(), tNormal: tex(), uView: shared.uView, uSize: { value: new THREE.Vector2() },
      uProjY: { value: 1000 }, uFrame: shared.uFrame }),
    light: full(LIGHT_FRAG, { ...common, ...sky, ...emit, ...points, ...cam, tAlbedo: tex(), tNormal: tex(), tEmissive: tex(), tDepth: tex(), tAO: tex(),
      uForestMaps: shared.uForestMaps, uForestCentre: shared.uForestCentre, uForestSize: shared.uForestSize, uForestGain: shared.uForestGain,
      uForestFire: shared.uForestFire, uTime: shared.uTime },
    { defines: { NPL } }),
    ssr: full(SSR_FRAG, { ...common, ...sky, ...emit, ...cam, tColor: tex(), tAlbedo: tex(), tNormal: tex(), tDepth: tex() }),
    haze: full(HAZE_FRAG, { ...common, ...sky, ...emit, ...points, uCam: shared.uCam, uViewInv: shared.uViewInv, uFrame: shared.uFrame,
      uTime: shared.uTime, uFog: shared.uFog, uHazeScatter: shared.uHazeScatter, tDepth: tex() }, { defines: { NPL } }),
    compose: full(COMPOSE_FRAG, { ...common, tColor: tex(), tHaze: tex(), tDepth: tex() }),
    add: full(ADD_FRAG, { tColor: tex(), uWeight: { value: 1 } }, {
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }),
    taa: full(TAA_FRAG, { ...common, tColor: tex(), tHistory: tex(), tDepth: tex(), uViewInv: shared.uViewInv,
      uPrevViewProj: { value: new THREE.Matrix4() }, uBlend: { value: 0.1 }, uStill: { value: 0 }, uTexel: { value: new THREE.Vector2() } }),
    down: full(DOWN_FRAG, { tColor: tex(), uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } }),
    up: full(UP_FRAG, { tColor: tex(), uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } }, {
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }),
    final: full(FINAL_FRAG, { tColor: tex(), tBloom: tex(), tCaption: tex(), uTexel: { value: new THREE.Vector2() },
      uOutSize: { value: new THREE.Vector2() }, uExposure: { value: 1 }, uBloom: { value: 0.05 }, uGrain: { value: 0.022 },
      uSeed: { value: 0 }, uCaptionOn: { value: 0 }, uFade: { value: 1 }, uSharpen: { value: 0.45 } }),
  };
}
