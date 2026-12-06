// All water: surfaces with refraction, depth tint, screen-space reflection, foam, surf
// and boat wakes; aquarium cross-sections on the cut faces; and falling sheets.
import * as THREE from 'three';
import { LIB } from './glsl.js';
import { G, uniforms } from './uniforms.js';
import { R_OUTER, HALF_ANGLE, rotY } from '../config.js';
import { sat, lerp, smooth } from '../lib/math.js';

export const KINDS = {
  sea: { absorb: [0.30, 0.068, 0.046], scatter: [0.006, 0.088, 0.112], amp: 0.82, scale: 1.0, swell: 0.7, foam: 1.0, mirror: 0.0 },
  north: { absorb: [0.34, 0.125, 0.098], scatter: [0.014, 0.052, 0.066], amp: 1.2, scale: 1.0, swell: 1.0, foam: 1.25, mirror: 0.0 },
  harbour: { absorb: [0.34, 0.092, 0.075], scatter: [0.007, 0.068, 0.088], amp: 0.72, scale: 1.25, swell: 0.0, foam: 0.5, mirror: 0.02 },
  river: { absorb: [0.45, 0.58, 0.95], scatter: [0.118, 0.074, 0.027], amp: 0.42, scale: 1.5, swell: 0, foam: 0.3, mirror: 0.03 },
  // silt-heavy and opaque within a hand's depth
  mara: { absorb: [2.1, 2.7, 4.2], scatter: [0.105, 0.062, 0.024], amp: 0.5, scale: 1.6, swell: 0, foam: 0.04, mirror: 0.06 },
  nile: { absorb: [0.55, 0.28, 0.40], scatter: [0.020, 0.072, 0.062], amp: 0.40, scale: 1.4, swell: 0, foam: 0.08, mirror: 0.05 },
  green: { absorb: [0.65, 0.17, 0.27], scatter: [0.016, 0.092, 0.056], amp: 0.7, scale: 1.4, swell: 0, foam: 0.5, mirror: 0.02 },
  clear: { absorb: [0.30, 0.115, 0.105], scatter: [0.007, 0.052, 0.054], amp: 0.17, scale: 1.8, swell: 0, foam: 0.45, mirror: 0.12 },
  paddy: { absorb: [0.55, 0.50, 0.80], scatter: [0.040, 0.044, 0.017], amp: 0.028, scale: 2.6, swell: 0, foam: 0.0, mirror: 0.40 },
  pool: { absorb: [0.34, 0.15, 0.17], scatter: [0.008, 0.044, 0.042], amp: 0.035, scale: 2.2, swell: 0, foam: 0.0, mirror: 0.34 },
  mirror: { absorb: [1.7, 1.05, 0.95], scatter: [0.004, 0.019, 0.019], amp: 0.011, scale: 2.4, swell: 0, foam: 0.0, mirror: 0.46 },
  onsen: { absorb: [1.5, 0.95, 0.85], scatter: [0.13, 0.25, 0.25], amp: 0.20, scale: 3.2, swell: 0, foam: 0.25, mirror: 0.05 },
  glacier: { absorb: [0.70, 0.24, 0.17], scatter: [0.060, 0.190, 0.230], amp: 0.22, scale: 1.6, swell: 0, foam: 0.5, mirror: 0.08 },
};

const MAX_BOATS = 24;
const boatA = Array.from({ length: MAX_BOATS }, () => new THREE.Vector4());
const boatB = Array.from({ length: MAX_BOATS }, () => new THREE.Vector4());
const boatN = { value: 0 };

const SCREEN = /* glsl */ `
uniform sampler2D uScene;      // rgb + raw depth
uniform mat4 uProj;
uniform mat4 uInvProj;
uniform vec2 uRes;
uniform float uReversed;
float viewDist(vec2 uv, float d){
  float z = uReversed > 0.5 ? d : d*2.0-1.0;
  vec4 p = uInvProj*vec4(uv*2.0-1.0, z, 1.0);
  return -p.z/p.w;
}
float ownDist(vec3 P){ return -(viewMatrix*vec4(P, 1.0)).z; }
`;

const SURF_VERT = /* glsl */ `
uniform float uTime;
uniform float uSwell;
uniform sampler2D uNoise;
attribute vec4 aW;           // flow (disc x, z), distance from shore, foam bias
varying vec3 vW;
varying vec4 vWat;
varying vec2 vSwellG;
varying float vCrest;
void main(){
  vec3 p = position;
  vSwellG = vec2(0.0);
  vCrest = 0.0;
  if (uSwell > 0.0) {
    float sd = aW.z;
    float n = texture(uNoise, p.xz*0.0031).r;
    // rolling surf that steepens near the beach
    float ph = sd*0.165 + uTime*1.18 + n*5.5;
    float c = pow(0.5 + 0.5*sin(ph), 5.0);
    float amp = uSwell*smoothstep(130.0, 34.0, sd)*smoothstep(1.0, 17.0, sd)*(0.65 + 0.7*texture(uNoise, p.xz*0.011 + vec2(0.0, uTime*0.004)).g);
    p.y += c*amp*1.9;
    vCrest = c*smoothstep(62.0, 24.0, sd)*smoothstep(-2.0, 6.0, sd);
    // swash running up the sand
    p.y += max(0.0, sin(uTime*1.18 + n*5.5 + 1.2))*0.30*smoothstep(16.0, 0.0, abs(sd))*min(uSwell, 1.0);
    // long ocean swell
    float k1 = dot(p.xz, vec2(0.121, 0.071)) + uTime*0.92, k2 = dot(p.xz, vec2(-0.058, 0.205)) + uTime*1.31;
    float off = smoothstep(20.0, 90.0, sd);
    p.y += (sin(k1)*0.28 + sin(k2)*0.14)*uSwell*off;
    vSwellG = (vec2(0.121, 0.071)*cos(k1)*0.28 + vec2(-0.058, 0.205)*cos(k2)*0.14)*uSwell*off;
  }
  vec4 w = modelMatrix*vec4(p, 1.0);
  vW = w.xyz;
  vWat = aW;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;

const SURF_FRAG = /* glsl */ `
precision highp float;
${LIB}
${SCREEN}
uniform vec3 uAbsorb;
uniform vec3 uScatter;
uniform float uAmp;
uniform float uScale;
uniform float uFoam;
uniform float uMirror;
uniform vec4 uBoatA[${MAX_BOATS}];    // disc x, z, heading x, z
uniform vec4 uBoatB[${MAX_BOATS}];    // speed, half length, half width, water level
uniform int uBoatN;
varying vec3 vW;
varying vec4 vWat;
varying vec2 vSwellG;
varying float vCrest;

vec2 grad(vec2 p){
  const float e = 1.0/384.0;
  float c = nz(p);
  return vec2(nz(p + vec2(e, 0.0)) - c, nz(p + vec2(0.0, e)) - c)/e;
}
vec2 waves(vec2 p, float t, float px){
  vec2 g = grad(p*0.027*uScale + vec2(0.9, 0.4)*t*0.011)*0.060;
  g += grad(p*0.079*uScale + vec2(-0.5, 0.8)*t*0.029)*0.050;
  g += grad(p*0.216*uScale + vec2(0.3, -0.9)*t*0.066)*0.032*(1.0 - smoothstep(0.6, 2.4, px));
  g += grad(p*0.61*uScale + vec2(-0.8, -0.2)*t*0.13)*0.016*(1.0 - smoothstep(0.15, 0.7, px));
  return g;
}

void main(){
  vec3 D = discFromWorld(vW);
  vec2 p = D.xz;
  vec3 toCam = cameraPosition - vW;
  float dist = length(toCam);
  vec3 V = toCam/dist;
  float px = max(length(fwidth(p)), 0.001);

  // surface slope: flowing water uses two cross-fading phases
  vec2 flow = vWat.xy;
  float sp = length(flow);
  vec2 g;
  if (sp > 0.05) {
    float T = 3.2;
    float a = fract(uTime/T), b = fract(uTime/T + 0.5);
    float wa = 1.0 - abs(1.0 - 2.0*a), wb = 1.0 - wa;
    g = waves(p - flow*(a*T), uTime*0.35, px)*wa + waves(p - flow*(b*T) + 17.3, uTime*0.35, px)*wb;
    g *= 1.0 + min(sp*0.22, 1.2);
  } else g = waves(p, uTime, px);
  g *= uAmp;
  g += vSwellG;

  float foam = 0.0;
  // boat wakes and hull ripples
  for (int i = 0; i < ${MAX_BOATS}; i++) {
    if (i >= uBoatN) break;
    vec4 a = uBoatA[i], b = uBoatB[i];
    if (abs(vW.y - b.w) > 2.5) continue;
    vec2 rel = p - a.xy;
    float u = -dot(rel, a.zw);
    float v = dot(rel, vec2(-a.w, a.z));
    float spd = b.x, L = b.y, W = b.z;
    float reach = spd*15.0 + L*2.0;
    if (u < -L*1.5 || u > reach || abs(v) > W*2.0 + 3.0 + max(u + L, 0.0)*0.42) continue;
    float back = u - L*0.7;
    float fade = exp(-max(back, 0.0)/(spd*3.6 + 3.0))*smoothstep(reach, reach*0.6, u);
    float moving = smoothstep(0.1, 0.9, spd);
    float churn = nz(p*0.23 + vec2(uTime*0.031, 0.0))*0.6 + nz2(p*0.81 - vec2(0.0, uTime*0.07))*0.4;
    float trail = smoothstep(W*(1.15 + max(back, 0.0)*0.035), W*0.25, abs(v))*smoothstep(-L*0.3, L*0.3, back)*fade*moving;
    float armD = abs(abs(v) - (W*0.75 + max(u + L*0.8, 0.0)*0.31));
    float arm = smoothstep(0.55 + max(u, 0.0)*0.032, 0.0, armD)*step(-L*0.8, u)*fade*moving*exp(-max(back, 0.0)/(spd*2.0 + 2.0));
    foam += trail*smoothstep(0.38, 0.62, churn)*1.2 + arm*smoothstep(0.34, 0.6, churn)*0.55;
    float wedgeW = W + max(u + L*0.6, 0.0)*0.34;
    float inside = smoothstep(wedgeW + 1.0, wedgeW - 0.5, abs(v))*smoothstep(-L*0.8, 0.0, u);
    float ph = u*(3.4/(spd*0.35 + 1.0)) - abs(v)*1.3;
    g += (a.zw*cos(ph)*0.10 + vec2(-a.w, a.z)*sign(v)*cos(ph*1.7)*0.07)*inside*fade*moving;
    // rings lapping round the hull, even at rest
    vec2 e = vec2(u/(L*1.02), v/(W*1.08));
    float er = length(e);
    float ring = (er - 1.0)*min(L, W*2.5);
    if (ring > -0.3 && ring < 3.0) {
      float r = sin(ring*7.0 - uTime*5.0)*exp(-max(ring, 0.0)*1.1);
      g += normalize(rel + 1e-4)*r*0.11;
      foam += smoothstep(0.55, 0.0, abs(ring))*(0.25 + 0.5*moving)*smoothstep(0.35, 0.65, churn);
    }
  }

  float flatten = 1.0/(1.0 + dist*0.0016);
  vec3 N = normalize(vec3(-g.x*(0.35 + 0.65*flatten), 1.0, -g.y*(0.35 + 0.65*flatten)));
  if (!gl_FrontFacing) {
    // seen from below: a dim mirror of the deep outside the bright window overhead
    vec2 uvB = gl_FragCoord.xy/uRes;
    float win = smoothstep(0.58, 0.76, abs(V.y) + (g.x + g.y)*0.45);
    vec3 irr0 = skyIrradiance(vec3(0.0, 1.0, 0.0));
    float ripple = pow(clamp(0.45 + (g.x - g.y)*6.0, 0.0, 1.0), 3.0);
    vec3 mirrorC = uScatter*(irr0*1.25 + uSunColor*0.3)*(0.75 + 1.7*ripple);
    vec3 above = texture(uScene, uvB + g*0.09).rgb*0.8 + uScatter*0.5;
    gl_FragColor = vec4(applyFog(mix(mirrorC, above, win), vW), 1.0);
    return;
  }

  vec2 uv = gl_FragCoord.xy/uRes;
  float fragD = ownDist(vW);
  vec4 here = texture(uScene, uv);
  float bgD0 = viewDist(uv, here.a);
  float ratio0 = max(bgD0/max(fragD, 0.01), 1.0);
  float vdepth = max((ratio0 - 1.0)*(cameraPosition.y - vW.y), 0.0);   // vertical water depth

  vec2 uvR = uv + N.xz*0.045*clamp(vdepth*0.35, 0.0, 1.0)/(1.0 + dist*0.01);
  vec4 bgS = texture(uScene, uvR);
  float bgD = viewDist(uvR, bgS.a);
  if (bgD < fragD) { bgS = here; bgD = bgD0; }
  vec3 bg = bgS.rgb;
  float ratio = max(bgD/max(fragD, 0.01), 1.0);
  float path = min((ratio - 1.0)*dist, 120.0);
  float depthR = max((ratio - 1.0)*(cameraPosition.y - vW.y), 0.0);

  float sh = sunShadow(vW, vec3(0.0, 1.0, 0.0));
  vec3 irr = skyIrradiance(vec3(0.0, 1.0, 0.0));
  vec3 T = exp(-uAbsorb*(path*0.55 + depthR*0.75));
  vec3 inscat = uScatter*(irr*1.25 + uSunColor*(0.24 + 0.1*max(dot(-V, uSunDir), 0.0))*(0.35 + 0.65*sh));
  vec3 refr = bg*T + inscat*(1.0 - exp(-(path*0.22 + depthR*0.5)));
  // dappled light on a shallow bed
  if (depthR < 6.0 && px < 0.35 && uMirror < 0.45) {
    vec3 bgW = cameraPosition + (vW - cameraPosition)*ratio;
    float c1 = nz(bgW.xz*0.062 + vec2(uTime*0.019, 0.0)), c2 = nz(bgW.xz*0.081 - vec2(0.0, uTime*0.023));
    refr += bg*T*uSunColor*pow(max(1.0 - abs(c1 - c2)*5.0, 0.0), 6.0)*0.55*sh*smoothstep(0.05, 0.5, depthR)*smoothstep(6.0, 1.5, depthR);
  }

  // reflection: march the scene copy, fall back to the sky
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 skyR = skyColor(normalize(vec3(R.x, R.y*0.96 + 0.015, R.z)));
  vec3 refl = skyR;
  {
    mat4 VP = uProj*viewMatrix;
    float t = 0.35 + dist*0.004, step_ = 0.5 + dist*0.012;
    float prevT = 0.0;
    float jit = ign(gl_FragCoord.xy);
    t += step_*jit;
    for (int i = 0; i < 26; i++) {
      vec3 q = vW + R*t;
      vec4 c = VP*vec4(q, 1.0);
      if (c.w <= 0.0) break;
      vec2 s = c.xy/c.w*0.5 + 0.5;
      if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) break;
      float d = texture(uScene, s).a;
      float sceneD = viewDist(s, d);
      if (c.w > sceneD && (uReversed > 0.5 ? d > 0.0 : d < 1.0)) {
        if (c.w - sceneD < step_*1.8 + 2.0 + t*0.12) {
          float a = prevT, b = t;
          for (int k = 0; k < 4; k++) {
            float m = 0.5*(a + b);
            vec4 cm = VP*vec4(vW + R*m, 1.0);
            vec2 sm = cm.xy/cm.w*0.5 + 0.5;
            if (cm.w > viewDist(sm, texture(uScene, sm).a)) b = m; else a = m;
            s = sm;
          }
          vec2 edge = smoothstep(vec2(0.0), vec2(0.08, 0.06), s)*smoothstep(vec2(1.0), vec2(0.92, 0.94), s);
          refl = mix(skyR, texture(uScene, s).rgb, edge.x*edge.y);
          break;
        }
      }
      prevT = t;
      t += step_;
      step_ *= 1.19;
    }
  }

  float NoV = clamp(dot(N, V), 0.0, 1.0);
  float F = 0.022 + 0.978*pow(1.0 - NoV, 5.0);
  F = mix(F, 1.0, uMirror);
  vec3 col = mix(refr, refl, F);
  // sun glitter
  vec3 H = normalize(uSunDir + V);
  float a2 = 0.0009 + min(px*0.012, 0.03);
  float NoH = max(dot(N, H), 0.0);
  float Dg = a2*a2/(PI*pow(NoH*NoH*(a2*a2 - 1.0) + 1.0, 2.0) + 1e-9);
  col += uSunColor*min(Dg*0.022, 14.0)*sh;

  // foam: shorelines, surf crests, rapids
  if (uFoam > 0.0) {
    float n1 = nz(p*0.145 + vec2(uTime*0.012, -uTime*0.009)), n2 = nz2(p*0.52 - vec2(uTime*0.041, 0.0));
    float lace = n1*0.55 + n2*0.45;
    float shore = smoothstep(0.55, 0.02, vdepth + (lace - 0.5)*0.5);
    float band = smoothstep(1.6, 0.35, vdepth)*step(0.5, fract(vdepth*1.7 - uTime*0.45 + n1*1.3))*0.45*smoothstep(0.6, 0.95, uFoam);
    foam += (shore*smoothstep(0.30, 0.62, lace + shore*0.2) + band*smoothstep(0.45, 0.62, lace))*uFoam;
    foam += vCrest*smoothstep(0.18, 0.42, vCrest*lace*1.4)*1.3*uFoam;
    // water churning where it flows fast (rapids, falls)
    // two overlapping phases, so the froth never shears into stripes as time runs on
    float fa = fract(uTime/2.6), fb = fract(uTime/2.6 + 0.5), fw = 1.0 - abs(2.0*fa - 1.0);
    vec2 pa = p - flow*(fa*2.6), pb = p - flow*(fb*2.6) + 7.3;
    float froth = (nz(pa*0.062)*0.68 + nz2(pa*0.37)*0.32)*fw + (nz(pb*0.062)*0.68 + nz2(pb*0.37)*0.32)*(1.0 - fw);
    froth = 0.5 + (froth - 0.5)/sqrt(fw*fw + (1.0 - fw)*(1.0 - fw));      // keep the contrast through the fade
    foam += vWat.w*smoothstep(0.90 - vWat.w*0.36, 1.04 - vWat.w*0.26, froth)*0.85;
  }
  foam = clamp(foam, 0.0, 1.0);
  if (foam > 0.0) {
    vec3 fc = vec3(0.72, 0.74, 0.74)*(irr*1.1 + uSunColor*max(uSunDir.y, 0.0)*sh*1.5);
    fc *= 0.85 + 0.3*nz2(p*1.9 + uTime*0.03);
    col = mix(col, fc, foam*0.94);
  }
  // meet the bank softly
  col = mix(bg, col, smoothstep(0.0, 0.09, vdepth) + step(0.09, foam)*0.6);
  col += vec3(0.004)*lampLight(vW, vec3(0.0, 1.0, 0.0)) + lampLight(vW, vec3(0.0, 1.0, 0.0))*0.12*(0.3 + F);
  gl_FragColor = vec4(applyFog(col, vW), 1.0);
}
`;

// ---- cross sections --------------------------------------------------------
const WALL_VERT = /* glsl */ `
attribute vec3 aWall;       // along-face metres, water level, bed height
varying vec3 vW;
varying vec3 vWall;
void main(){
  vec4 w = modelMatrix*vec4(position, 1.0);
  vW = w.xyz; vWall = aWall;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;

const wallFrag = (pass) => /* glsl */ `
precision highp float;
${LIB}
${SCREEN}
uniform vec3 uAbsorb;
uniform vec3 uScatter;
varying vec3 vW;
varying vec3 vWall;
float specks(vec2 q, float t, float cell){
  vec2 p = q/cell + vec2(t*0.11, -t*0.05)/cell;
  vec2 i = floor(p), f = fract(p) - 0.5;
  vec2 h = hash22(i);
  vec2 o = (h - 0.5)*0.7 + 0.08*vec2(sin(t + h.x*9.0), cos(t*0.8 + h.y*7.0));
  float r = 0.018 + 0.03*h.x*h.x;
  float px = fwidth(p.x);
  return smoothstep(r + px, r - px*0.5, length(f - o))*step(0.45, h.y)*(1.0 - smoothstep(0.03, 0.12, px));
}
void main(){
  float level = vWall.y;
  float depth = level - vW.y;
  if (depth < -0.12) discard;
  vec2 uv = gl_FragCoord.xy/uRes;
  float fragD = ownDist(vW);
  float bgD = viewDist(uv, texture(uScene, uv).a);
  vec3 toP = vW - cameraPosition;
  float len = length(toP);
  vec3 rd = toP/len;
  float ratio = max(bgD/max(fragD, 0.01), 1.0);
  float path = (ratio - 1.0)*len;
  if (rd.y > 0.0) path = min(path, max(depth, 0.0)/rd.y);
  path = min(path, 55.0);
  float midDepth = clamp(depth - rd.y*path*0.5, 0.0, 80.0);
  ${pass === 'mul' ? `
  vec3 T = exp(-uAbsorb*(0.9 + path*0.42 + midDepth*0.30));
  gl_FragColor = vec4(mix(T, vec3(1.0), smoothstep(0.0, -0.1, depth)), 1.0);
  ` : `
  float scat = 1.0 - exp(-(path*0.07 + 0.10));
  vec3 light = skyIrradiance(vec3(0.0, 1.0, 0.0))*1.25 + uSunColor*0.42;
  vec3 col = uScatter*light*scat*exp(-midDepth*0.045)*1.35;
  // slanting shafts of light from the rippled surface
  float s = vWall.x;
  float k = s + depth*0.38;
  float a = nz(vec2(k*0.031 + uTime*0.0065, 0.31)), b = nz2(vec2(k*0.083 - uTime*0.011, 0.73));
  float shaft = pow(smoothstep(0.42, 0.85, a*0.6 + b*0.5), 2.0)*exp(-depth*0.075)*smoothstep(0.2, 2.5, depth);
  col += uScatter*uSunColor*shaft*1.8;
  // drifting motes
  vec2 q = vec2(s, vW.y);
  float m = specks(q, uTime*0.6, 0.55) + specks(q + 13.7, uTime*0.45, 1.3)*1.3;
  col += vec3(0.20, 0.36, 0.38)*m*exp(-depth*0.045);
  // caustic net on whatever lies beyond
  vec3 bgW = cameraPosition + toP*ratio;
  float bd = level - bgW.y;
  if (bd > 0.0 && ratio > 1.0005 && len*(ratio - 1.0) < 60.0) {
    float c1 = nz(bgW.xz*0.047 + vec2(uTime*0.017, bgW.y*0.03)), c2 = nz(bgW.xz*0.061 - vec2(bgW.y*0.02, uTime*0.021));
    col += vec3(0.10, 0.30, 0.30)*pow(max(1.0 - abs(c1 - c2)*5.5, 0.0), 7.0)*exp(-bd*0.055);
  }
  // the bright meniscus where the surface is cut
  float line = smoothstep(0.22, 0.0, abs(depth - 0.03 + sin(s*1.7 + uTime*2.4)*0.03));
  col += vec3(0.55, 0.78, 0.80)*line*0.9;
  col += vec3(0.05, 0.12, 0.13)*smoothstep(2.2, 0.0, depth);
  gl_FragColor = vec4(applyFog(col, vW)*1.0 - applyFog(vec3(0.0), vW)*0.75, 1.0);
  `}
}
`;

// ---- falling water ---------------------------------------------------------
const FALL_VERT = /* glsl */ `
attribute vec4 aFall;     // across metres, seconds since the lip, edge fade, seed
varying vec3 vW;
varying vec4 vFall;
uniform float uTime;
uniform sampler2D uNoise;
void main(){
  vec3 p = position;
  float t = aFall.y;
  vec2 n = texture(uNoise, vec2(aFall.x*0.043 + aFall.w, t*0.31 - uTime*0.33)).rg - 0.5;
  p.x += n.x*min(t*1.5, 7.0);
  p.z += n.y*min(t*1.5, 7.0);
  vec4 w = modelMatrix*vec4(p, 1.0);
  vW = w.xyz; vFall = aFall;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;

const FALL_FRAG = /* glsl */ `
precision highp float;
${LIB}
uniform float uDuration;
uniform float uDensity;
varying vec3 vW;
varying vec4 vFall;
void main(){
  float s = vFall.x, t = vFall.y;
  float k = t - uTime;                      // material coordinate: falls with the water
  float stretch = 0.55 + t*0.22;
  float a = texture(uNoise, vec2(s*0.115 + vFall.w, k*0.10/stretch)).r;
  float b = texture(uNoise, vec2(s*0.40 + 0.3, k*0.30/stretch)).g;
  float c = texture(uNoise, vec2(s*1.35, k*0.78/stretch)).b;
  float frac_ = t/uDuration;
  float breakup = smoothstep(0.0, 0.55, frac_);
  float streak = a*0.5 + b*0.35 + c*0.15;
  float alpha = smoothstep(0.30 + breakup*0.16, 0.72 + breakup*0.12, streak + (1.0 - breakup)*0.24);
  alpha = max(alpha, (1.0 - smoothstep(0.0, 0.10, frac_))*0.72);
  alpha *= vFall.z*(1.0 - smoothstep(0.55, 1.0, frac_))*uDensity;
  if (alpha < 0.004) discard;
  vec3 V = normalize(cameraPosition - vW);
  float back = pow(max(dot(-V, uSunDir), 0.0), 4.0);
  vec3 irr = skyIrradiance(vec3(0.0, 1.0, 0.0));
  float foamy = smoothstep(0.02, 0.16, frac_ + (b - 0.5)*0.12);
  vec3 col = mix(vec3(0.06, 0.20, 0.22), vec3(0.78, 0.82, 0.85), max(foamy, smoothstep(0.55, 0.75, c)));
  float sh = sunShadow(vW, V);
  col *= irr*1.05 + uSunColor*(0.30 + back*1.2)*(0.35 + 0.65*sh);
  col += coreLight(vW, V)*0.4;
  gl_FragColor = vec4(applyFog(col, vW), alpha);
}
`;

// ---------------------------------------------------------------------------
export class WaterSystem {
  constructor(world) {
    this.world = world;
    this.bodies = Array.from({ length: 8 }, () => []);
    this.surfaces = [];
    this.boats = [];
    this.mats = new Map();
    this.fallsList = [];
    this.group = [];
    G.uBoatN = boatN;
  }

  material(kind) {
    let m = this.mats.get(kind);
    if (m) return m;
    const K = KINDS[kind];
    m = new THREE.ShaderMaterial({
      vertexShader: SURF_VERT,
      fragmentShader: SURF_FRAG,
      uniforms: uniforms({
        uAbsorb: { value: new THREE.Vector3(...K.absorb) }, uScatter: { value: new THREE.Vector3(...K.scatter) },
        uAmp: { value: K.amp }, uScale: { value: K.scale }, uSwell: { value: K.swell }, uFoam: { value: K.foam }, uMirror: { value: K.mirror },
        uBoatA: { value: boatA }, uBoatB: { value: boatB }, uBoatN: boatN,
        uScene: G.uScene, uProj: G.uProj, uInvProj: G.uInvProj, uRes: G.uRes, uReversed: G.uReversed,
      }),
      side: THREE.DoubleSide,
    });
    this.mats.set(kind, m);
    return m;
  }

  // flow vector from wedge-local to disc space
  discDir(w, fx, fz) {
    const c = Math.cos(rotY(w)), s = Math.sin(rotY(w));
    return [c * fx + s * fz, -s * fx + c * fz];
  }

  addSurface(w, kind, pos, aw, idx) {
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 4));
    g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    g.boundingSphere.radius += 6;
    const m = new THREE.Mesh(g, this.material(kind));
    m.layers.set(10);
    m.renderOrder = 1;
    m.name = 'water-' + kind;
    this.world.wedges[w].group.add(m);
    return m;
  }

  clampToWedge(x, z) {
    const lim = Math.max(0, x) * Math.tan(HALF_ANGLE);
    if (z > lim) z = lim;
    if (z < -lim) z = -lim;
    const r = Math.hypot(x, z);
    if (r > R_OUTER - 0.05) { x *= (R_OUTER - 0.05) / r; z *= (R_OUTER - 0.05) / r; }
    return [x, z];
  }

  // broad body of water described by a predicate
  area(w, kind, { x0, x1, z0, z1, step = 5, level, inside, flow = null, shore = null, foam = null, section = true }) {
    const lv = typeof level === 'function' ? level : () => level;
    this.bodies[w].push({ kind, section, at: (x, z) => (x >= x0 && x <= x1 && z >= z0 && z <= z1 && inside(x, z) ? lv(x, z) : null) });
    const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step);
    const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    const flags = new Uint8Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = x0 + i * dx, z = z0 + j * dz;
        const [cx, cz] = this.clampToWedge(x, z);
        flags[j * (nx + 1) + i] = inside(cx, cz) ? 1 : 0;
      }
    }
    const remap = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    const pos = [], aw = [], idx = [];
    const vert = (i, j) => {
      const k = j * (nx + 1) + i;
      if (remap[k] >= 0) return remap[k];
      const [x, z] = this.clampToWedge(x0 + i * dx, z0 + j * dz);
      pos.push(x, lv(x, z), z);
      const f = flow ? flow(x, z) : [0, 0];
      const d = this.discDir(w, f[0], f[1]);
      aw.push(d[0], d[1], shore ? shore(x, z) : 200, foam ? foam(x, z) : 0);
      return (remap[k] = pos.length / 3 - 1);
    };
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * (nx + 1) + i;
        if (!(flags[k] || flags[k + 1] || flags[k + nx + 1] || flags[k + nx + 2])) continue;
        // skip cells wholly outside the wedge
        const mx = x0 + (i + 0.5) * dx, mz = z0 + (j + 0.5) * dz;
        if (Math.abs(mz) > mx * Math.tan(HALF_ANGLE) + step || Math.hypot(mx, mz) > R_OUTER + step) continue;
        const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
        idx.push(a, d, c, a, c, b);
      }
    }
    return this.addSurface(w, kind, pos, aw, idx);
  }

  // ribbon following a river Line (points carry level and width)
  river(w, kind, line, { widen = 1.3, speed = 1.6, from = 0, to = null, step = 3, foam = null, lift = 0, section = true, flowSign = 1 } = {}) {
    const end = to ?? line.length;
    this.bodies[w].push({
      kind, section,
      at: (x, z) => { const n = line.near(x, z); return n.d < n.w * 0.5 + 1.5 && n.s >= from && n.s <= end ? n.y + lift : null; },
    });
    const n = Math.max(2, Math.ceil((end - from) / step));
    const across = 10;
    const pos = [], aw = [], idx = [];
    const o = {};
    for (let i = 0; i <= n; i++) {
      const s = from + ((end - from) * i) / n;
      line.at(s, o);
      const half = o.w * 0.5 * widen;
      const f = foam ? foam(s, o) : 0;
      for (let k = 0; k <= across; k++) {
        const v = (k / across) * 2 - 1;
        const [x, z] = this.clampToWedge(o.x - o.tz * v * half, o.z + o.tx * v * half);
        pos.push(x, o.y + lift, z);
        const sp = speed * (1 - 0.55 * v * v) * flowSign * (1 + f * 1.8);
        const d = this.discDir(w, o.tx * sp, o.tz * sp);
        aw.push(d[0], d[1], 200, f);
      }
    }
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < across; k++) {
        const a = i * (across + 1) + k, b = a + 1, c = a + across + 1, d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    return this.addSurface(w, kind, pos, aw, idx);
  }

  // small pond or pool outlined by a polygon [[x, z], ...] (convex)
  pond(w, kind, pts, level, { section = false } = {}) {
    this.bodies[w].push({
      kind, section,
      at: (x, z) => {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[j];
          if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
        }
        return inside ? level : null;
      },
    });
    let cx = 0, cz = 0;
    for (const [x, z] of pts) { cx += x / pts.length; cz += z / pts.length; }
    const pos = [cx, level, cz], aw = [0, 0, 200, 0], idx = [];
    for (const [x, z] of pts) { pos.push(x, level, z); aw.push(0, 0, 200, 0); }
    for (let i = 0; i < pts.length; i++) idx.push(0, 1 + ((i + 1) % pts.length), 1 + i);
    return this.addSurface(w, kind, pos, aw, idx);
  }

  levelAt(w, x, z) {
    let best = null, body = null;
    for (const b of this.bodies[w]) {
      const l = b.at(x, z);
      if (l !== null && (best === null || l > best)) { best = l; body = b; }
    }
    return body ? { level: best, body } : null;
  }

  // a falling sheet: lip = [[x, y, z], ...] across the top, out = horizontal direction of the throw
  fall(w, lip, out, { drop = 60, speed = 4, density = 1, rows = 46, edge = 0.12, spread = 0.0 } = {}) {
    const g0 = 9.8;
    const duration = (-0 + Math.sqrt(2 * g0 * drop)) / g0;
    // resample the lip
    const acc = [0];
    for (let i = 1; i < lip.length; i++) acc.push(acc[i - 1] + Math.hypot(lip[i][0] - lip[i - 1][0], lip[i][2] - lip[i - 1][2]));
    const width = acc[acc.length - 1];
    const cols = Math.max(4, Math.ceil(width / 1.6));
    const pos = [], af = [], idx = [];
    let seg = 0;
    const cx = (lip[0][0] + lip[lip.length - 1][0]) / 2, cz = (lip[0][2] + lip[lip.length - 1][2]) / 2;
    for (let i = 0; i <= cols; i++) {
      const s = (width * i) / cols;
      while (seg < lip.length - 2 && acc[seg + 1] < s) seg++;
      const f = (s - acc[seg]) / Math.max(1e-6, acc[seg + 1] - acc[seg]);
      const x = lerp(lip[seg][0], lip[seg + 1][0], f), y = lerp(lip[seg][1], lip[seg + 1][1], f), z = lerp(lip[seg][2], lip[seg + 1][2], f);
      const u = i / cols;
      const fade = sat(Math.min(u, 1 - u) / edge);
      for (let j = 0; j <= rows; j++) {
        const k = j / rows;
        const t = duration * k;
        const sp = 1 + spread * k;
        const d = speed * t;
        pos.push(cx + (x - cx) * sp + out[0] * d, y - 0.5 * g0 * t * t, cz + (z - cz) * sp + out[1] * d);
        af.push(s, t, fade, (w * 0.137 + lip[0][0] * 0.0011) % 1);
      }
    }
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const a = i * (rows + 1) + j, b = a + rows + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aFall', new THREE.Float32BufferAttribute(af, 4));
    g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    g.boundingSphere.radius += 10;
    const mat = new THREE.ShaderMaterial({
      vertexShader: FALL_VERT, fragmentShader: FALL_FRAG,
      uniforms: uniforms({ uDuration: { value: duration }, uDensity: { value: density } }),
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(g, mat);
    m.layers.set(10);
    m.renderOrder = 4;
    m.name = 'fall';
    this.world.wedges[w].group.add(m);
    this.fallsList.push({ w, lip, out, drop, speed, width, duration });
    return m;
  }

  boat(w, pose, halfLen, halfWid) {
    this.boats.push({ w, pose, halfLen, halfWid });
  }

  // after terrain, countries and disc faces exist: cross-sections and rim cascades
  buildEdges() {
    const world = this.world;
    const terrain = world.terrain;
    for (let w = 0; w < 8; w++) {
      if (!this.bodies[w].length) continue;
      const defs = world.wedges[w].faces;
      for (const def of defs) {
        if (def.key === 'T') continue;
        const { from, to, pointAt, normal } = def;
        const step = def.key === 'R' ? 3 : 2;
        const n = Math.ceil((to - from) / step);
        let run = [];
        const flush = () => {
          if (run.length > 1) {
            if (def.key === 'R') this.rimFall(w, run, def);
            else this.section(w, run, def);
          }
          run = [];
        };
        for (let i = 0; i <= n; i++) {
          const s = from + ((to - from) * i) / n;
          const [x, z] = pointAt(s);
          const [nx, nz] = normal(s);
          const hit = this.levelAt(w, x - nx * 2.4, z - nz * 2.4);
          const bed = terrain.height(w, x, z);
          if (hit && hit.body.section && hit.level > bed + 0.12) {
            if (run.length && (run[0].kind !== hit.body.kind || Math.abs(run[run.length - 1].level - hit.level) > 3)) flush();
            run.push({ s, x, z, nx, nz, level: hit.level, bed, kind: hit.body.kind });
          } else flush();
        }
        flush();
      }
    }
  }

  section(w, run, def) {
    const pos = [], aw = [], idx = [];
    const rows = 14;
    for (const q of run) {
      for (let j = 0; j <= rows; j++) {
        const y = lerp(q.bed - 0.3, q.level + 0.14, j / rows);
        pos.push(q.x + q.nx * 0.06, y, q.z + q.nz * 0.06);
        aw.push(q.s, q.level, q.bed);
      }
    }
    for (let i = 0; i < run.length - 1; i++) {
      for (let j = 0; j < rows; j++) {
        const a = i * (rows + 1) + j, b = a + rows + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aWall', new THREE.Float32BufferAttribute(aw, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const K = KINDS[run[0].kind];
    const u = () => uniforms({
      uAbsorb: { value: new THREE.Vector3(...K.absorb).multiplyScalar(0.62) }, uScatter: { value: new THREE.Vector3(...K.scatter) },
      uScene: G.uScene, uProj: G.uProj, uInvProj: G.uInvProj, uRes: G.uRes, uReversed: G.uReversed,
    });
    const mul = new THREE.ShaderMaterial({
      vertexShader: WALL_VERT, fragmentShader: wallFrag('mul'), uniforms: u(), side: THREE.DoubleSide, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const add = new THREE.ShaderMaterial({
      vertexShader: WALL_VERT, fragmentShader: wallFrag('add'), uniforms: u(), side: THREE.DoubleSide, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    for (const [mat, order] of [[mul, 2], [add, 3]]) {
      const m = new THREE.Mesh(g, mat);
      m.layers.set(10);
      m.renderOrder = order;
      m.name = 'section';
      this.world.wedges[w].group.add(m);
    }
  }

  rimFall(w, run, def) {
    // split long ocean edges so each piece throws straight outward
    const PIECE = 26;
    for (let i0 = 0; i0 < run.length - 1; i0 += PIECE) {
      const part = run.slice(i0, i0 + PIECE + 1);
      if (part.length < 2) continue;
      const mid = part[part.length >> 1];
      const lip = part.map((q) => [q.x + q.nx * 0.2, q.level - 0.02, q.z + q.nz * 0.2]);
      const edge = (i0 === 0 || i0 + PIECE + 1 >= run.length) ? 0.08 : 0.01;
      this.fall(w, lip, [mid.nx, mid.nz], { drop: 540, speed: 5.5, density: 0.9, rows: 52, edge });
    }
    this.rimRuns = this.rimRuns || [];
    this.rimRuns.push({ w, run });
  }

  // refresh the wake sources nearest to the camera
  update(t, camera, offset) {
    if (!this.boats.length) { boatN.value = 0; return; }
    const list = [];
    for (const b of this.boats) {
      const p = b.pose(t);
      const ctx = this.world.ctx[b.w];
      const X = ctx.X(p.x, p.z), Z = ctx.Z(p.x, p.z);
      const d = Math.hypot(camera.position.x - X - ctx.dir.x * offset, camera.position.z - Z - ctx.dir.z * offset);
      list.push({ d, X, Z, p, b });
    }
    list.sort((a, b) => a.d - b.d);
    const n = Math.min(MAX_BOATS, list.length);
    for (let i = 0; i < n; i++) {
      const { X, Z, p, b } = list[i];
      const dir = this.discDir(b.w, p.hx, p.hz);
      boatA[i].set(X, Z, dir[0], dir[1]);
      boatB[i].set(p.speed, b.halfLen, b.halfWid, p.y);
    }
    boatN.value = n;
  }
}
