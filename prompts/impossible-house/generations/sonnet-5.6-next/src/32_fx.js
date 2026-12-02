// ---------------------------------------------------------------- foliage, water, spray, dust, sky
const FOLIAGE_VS = /* glsl */`
precision highp float;
attribute vec4 aLeaf;              // x: sway weight, y: phase, z: leaf-local 0..1, w: translucency
attribute vec3 color;
uniform float uTime, uSway;
varying vec3 vWP, vN, vCol, vView;
varying vec4 vLeaf;
varying vec2 vLocal;
void main(){
  mat4 mm = modelMatrix * instanceMatrix;
  vec4 wp = mm * vec4(position, 1.0);
  vec3 base = (mm * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float ph = aLeaf.y + base.x * 0.9 + base.z * 0.7;
  float w = 6.28318530718 / 40.0;
  vec3 sw = vec3(sin(uTime * w * 9.0 + ph) + 0.45 * sin(uTime * w * 17.0 + ph * 1.7),
                 0.35 * sin(uTime * w * 13.0 + ph * 2.3),
                 0.7 * sin(uTime * w * 11.0 + ph * 1.3));
  float flut = sin(uTime * w * 47.0 + ph * 5.0) * position.x * 0.9;
  wp.xyz += sw * aLeaf.x * uSway + vec3(0.0, flut * aLeaf.x * uSway * 0.8, 0.0);
  vWP = wp.xyz;
  vN = normalize(mat3(mm) * normal);
  vCol = color;
#ifdef USE_INSTANCING_COLOR
  vCol *= instanceColor;
#endif
  vLeaf = aLeaf; vLocal = position.xy;
  vec4 mv = viewMatrix * wp; vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;
const FOLIAGE_FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
${GLSL_PROBE}
${GLSL_SHAFT}
varying vec3 vWP, vN, vCol, vView;
varying vec4 vLeaf;
varying vec2 vLocal;
void main(){
  portalClip(vWP);
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  float rot = ign(gl_FragCoord.xy);
  float sh = uShadowPar.w > 0.5 ? sunShadow(vWP, uSunDir, rot) : 0.0;
  float vein = 1.0 - 0.18 * smoothstep(0.004, 0.0, abs(vLocal.x));
  vec3 alb = vCol * vein * (0.85 + 0.3 * nz(vWP.xz * 2.7 + vWP.y).a);
  vec3 gi = probeIrr(vWP, N);
  float ndl = dot(N, uSunDir);
  vec3 col = alb * (uSunCol * max(ndl, 0.0) * sh + gi * 0.95);
  col += alb * vec3(1.25, 1.3, 0.6) * uSunCol * max(-ndl, 0.0) * sh * vLeaf.w;
  vec3 V = normalize(cameraPosition - vWP);
  vec3 H = normalize(V + uSunDir);
  col += uSunCol * sh * pow(max(dot(N, H), 0.0), 24.0) * 0.035 * step(0.0, ndl);
  col = atmosphere(col, cameraPosition, vWP, ign(gl_FragCoord.xy + 17.0));
  gl_FragColor = vec4(col, length(vView));
}
`;
const FOLIAGE_DEPTH_VS = FOLIAGE_VS;

// Flowing / still water. aUv = (along, across) in metres.
const WATER_VS = /* glsl */`
attribute vec2 aUv;
#ifdef WARP
attribute vec3 aWarpFrom, aWarpTo;
attribute float aWarpW;
#endif
varying vec3 vWP, vView;
varying vec2 vUv;
void main(){
  vec3 p = position;
#ifdef WARP
  if (aWarpW > 0.0) {
    vec3 ray = normalize(aWarpTo - cameraPosition);
    float len = max(dot(aWarpFrom - cameraPosition, ray), 0.3);
    p += (cameraPosition + ray * len - aWarpFrom) * aWarpW;
  }
#endif
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWP = wp.xyz; vUv = aUv;
  vec4 mv = viewMatrix * wp; vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;
const WATER_FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
${GLSL_PROBE}
${GLSL_SHAFT}
uniform vec4 uWater;        // x: flow cycles per loop (0 = still), y: ripple strength, z: foam, w: opacity
uniform vec4 uRings[8];     // xz centre, z..: age 0..1, strength
uniform int uRingN;
varying vec3 vWP, vView;
varying vec2 vUv;
float waveH(vec2 u){
  float T = uTime / 40.0;
  if (uWater.x > 0.5) {
    float a = nz(vec2(u.x * 0.55 - T * uWater.x, u.y * 0.9)).r;
    float b = nz(vec2(u.x * 1.15 - T * uWater.x * 3.0, u.y * 2.1 + 0.4)).g;
    float c = nz(vec2(u.x * 2.9 - T * uWater.x * 7.0, u.y * 3.7)).b;
    return a * 0.55 + b * 0.30 + c * 0.15;
  }
  float a = nz(vWP.xz * 0.42 + vec2(T * 2.0, T)).r;
  float b = nz(vWP.xz * 0.93 + vec2(-T * 3.0, T * 2.0)).g;
  return a * 0.6 + b * 0.4;
}
void main(){
  portalClip(vWP);
  vec3 Ng = normalize(cross(dFdx(vWP), dFdy(vWP)));
  vec3 V = normalize(cameraPosition - vWP);
  if (dot(Ng, V) < 0.0) Ng = -Ng;
  float h = waveH(vUv) * uWater.y;
  float ring = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= uRingN) break;
    float d = length(vWP.xz - uRings[i].xy), age = uRings[i].z;
    float r = age * 0.55;
    ring += sin((d - r) * 70.0) * exp(-abs(d - r) * 16.0) * (1.0 - age) * uRings[i].w * step(d, r + 0.1);
  }
  h += ring * 0.006;
  vec3 dpx = dFdx(vWP), dpy = dFdy(vWP);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, Ng), r2 = cross(Ng, dpx);
  float det = dot(dpx, r1);
  vec3 N = normalize(abs(det) * Ng - sign(det) * (hx * r1 + hy * r2));
  float nv = max(dot(N, V), 0.02);
  float F = 0.025 + 0.975 * pow(1.0 - nv, 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  float sh = uShadowPar.w > 0.5 ? sunShadow(vWP, Ng, ign(gl_FragCoord.xy)) : 0.0;
  vec3 refl = mix(probeIrr(vWP + R * 0.4, R), skyBase(R), 0.55 + 0.35 * step(0.5, uSkyMode));
  vec3 H = normalize(V + uSunDir);
  float spec = pow(max(dot(N, H), 0.0), 420.0) * 26.0;
  vec3 deep = vec3(0.035, 0.155, 0.150) * (uSunCol * max(dot(Ng, uSunDir), 0.0) * sh * 0.65 + probeIrr(vWP, Ng));
  float alpha = clamp(uWater.w + F * 0.8, 0.0, 1.0);
  vec3 col = deep * (1.0 - F) + refl * F + uSunCol * spec * sh;
  if (uWater.z > 0.0) {
    float T = uTime / 40.0;
    float streak = nz(vec2(vUv.x * 0.7 - T * uWater.x * 2.0, vUv.y * 5.0)).a;
    float foam = smoothstep(0.68 - 0.12 * uWater.z, 0.86, streak * 0.7 + nz(vec2(vUv.x * 2.3 - T * uWater.x * 6.0, vUv.y * 4.0)).r * 0.42);
    vec3 fc = vec3(0.82, 0.88, 0.86) * (uSunCol * sh * 0.32 + probeIrr(vWP, Ng) * 0.9);
    col = mix(col, fc, foam * 0.75); alpha = max(alpha, foam * 0.85);
  }
  col += vec3(0.8, 0.9, 0.9) * max(ring, 0.0) * 0.12;
  col = atmosphere(col, cameraPosition, vWP, ign(gl_FragCoord.xy + 17.0));
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

// Falling sheet of water. aUv = (across 0..1, metres fallen)
const FALL_FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
${GLSL_PROBE}
uniform vec4 uWater;
varying vec3 vWP, vView;
varying vec2 vUv;
void main(){
  portalClip(vWP);
  float T = uTime / 40.0;
  float fall = sqrt(max(vUv.y, 0.0) + 0.12);
  float a = nz(vec2(vUv.x * 0.9, fall * 0.62 - T * 37.0)).r;
  float b = nz(vec2(vUv.x * 2.7 + 0.3, fall * 1.25 - T * 71.0)).g;
  float c = nz(vec2(vUv.x * 6.1, fall * 2.3 - T * 113.0)).b;
  float s = a * 0.45 + b * 0.35 + c * 0.2;
  float edge = smoothstep(0.0, 0.13, vUv.x + (b - 0.5) * 0.16) * smoothstep(1.0, 0.87, vUv.x + (a - 0.5) * 0.16);
  float white = smoothstep(0.40, 0.72, s + smoothstep(1.0, 4.2, vUv.y) * 0.12);
  float alpha = edge * mix(0.32, 0.94, white);
  float sh = uShadowPar.w > 0.5 ? sunShadowHard(vWP + uSunDir * 0.25) : 0.0;
  vec3 light = uSunCol * (0.16 + 0.22 * sh) + probeIrr(vWP, vec3(0.0, 1.0, 0.0)) * 0.85;
  vec3 col = mix(vec3(0.16, 0.40, 0.40), vec3(0.93, 0.96, 0.95), white) * light;
  col += uSunCol * sh * smoothstep(0.74, 0.86, c) * 0.5;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

// Ballistic droplets with a lifetime that divides the loop.
const SPRAY_VS = /* glsl */`
precision highp float;
attribute vec3 aVel;
attribute vec4 aSeed;     // x: phase, y: cycles per loop, z: size, w: alpha
uniform float uTime, uViewH, uGrav, uSoft;
uniform vec4 uClip;
uniform float uBoxOn;
uniform vec3 uBoxMin, uBoxMax;
varying float vA;
varying vec3 vWP, vView;
void main(){
  float life = 40.0 / aSeed.y;
  float age = fract(uTime / life + aSeed.x);
  float t = age * life;
  vec3 p = position + aVel * t + vec3(0.0, -0.5 * uGrav * t * t, 0.0);
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWP = wp.xyz;
  vec4 mv = viewMatrix * wp; vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
  float vs = length(viewMatrix[0].xyz);
  float px = aSeed.z * (1.0 + uSoft * age * 1.5) * vs * projectionMatrix[1][1] * uViewH * 0.5 / max(-mv.z, 0.05);
  gl_PointSize = clamp(px, 1.0, 220.0 * max(1.0, uViewH / 2160.0));
  vA = aSeed.w * sin(age * 3.14159) * min(1.0, px);
}
`;
const SPRAY_FS = /* glsl */`
${GLSL_COMMON}
${GLSL_PROBE}
uniform float uSoft;
varying float vA;
varying vec3 vWP, vView;
void main(){
  portalClip(vWP);
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  if (r > 1.0) discard;
  float fall = mix(1.0 - r * r, (1.0 - r) * (1.0 - r), uSoft);
  vec3 col = vec3(0.85, 0.9, 0.9) * (uSunCol * 0.28 + probeIrr(vWP, vec3(0.0,1.0,0.0)) * 0.9);
  float a = vA * fall;
  gl_FragColor = vec4(col * a, a);
}
`;

// Dust motes drifting inside the light shafts.
const DUST_VS = /* glsl */`
precision highp float;
${GLSL_MASK}
attribute vec4 aMote;      // x: shaft index, y: phase, z: size, w: cycles
uniform float uTime, uViewH;
uniform float uBoxOn;
uniform vec3 uBoxMin, uBoxMax;
varying float vA;
varying vec3 vWP, vView;
void main(){
  float w = 6.28318530718 / 40.0;
  float ph = aMote.y;
  vec3 q = position;                                   // shaft-local seed
  int i = int(aMote.x + 0.5);
  q.z = fract(q.z + uTime / 40.0 * aMote.w);           // slow fall along the beam, whole cycles
  q.x += 0.035 * sin(uTime * w * 3.0 + ph) + 0.014 * sin(uTime * w * 11.0 + ph * 2.0);
  q.y += 0.035 * sin(uTime * w * 2.0 + ph * 1.3) + 0.012 * sin(uTime * w * 13.0 + ph * 3.1);
  mat4 L2W = inverse(uShaftW2L[i]);
  vec4 wp = L2W * vec4(q, 1.0);
  vWP = wp.xyz;
  vec4 mv = viewMatrix * wp; vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
  float vs = length(viewMatrix[0].xyz);
  float px = aMote.z * vs * projectionMatrix[1][1] * uViewH * 0.5 / max(-mv.z, 0.05);
  float res = uViewH / 2160.0;
  gl_PointSize = clamp(px, 1.6 * max(res, 0.5), 9.0 * max(res, 0.5));
  float tw = 0.55 + 0.45 * sin(uTime * w * 23.0 + ph * 7.0);
  float nearFade = smoothstep(0.15, 0.7, -mv.z);
  vA = shaftMask(q, uShaftP[i]) * tw * min(1.0, px * px / (2.5 * res * res + 0.2)) * nearFade * smoothstep(0.0, 0.06, q.z) * smoothstep(1.0, 0.9, q.z);
}
`;
const DUST_FS = /* glsl */`
${GLSL_COMMON}
varying float vA;
varying vec3 vWP, vView;
void main(){
  portalClip(vWP);
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  if (r > 1.0 || vA < 0.004) discard;
  vec3 col = uSunCol * vec3(1.0, 0.9, 0.72) * vA * (1.0 - r) * 0.55;
  gl_FragColor = vec4(col, 0.0);
}
`;

const SKY_VS = /* glsl */`
varying vec2 vNdc;
void main(){ vNdc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }
`;
const SKY_FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHAFT}
varying vec2 vNdc;
uniform mat4 projectionMatrix;
void main(){
  mat4 P = projectionMatrix;
  vec3 dv = vec3(vNdc.x / P[0][0] + P[2][0] / P[0][0], vNdc.y / P[1][1] + P[2][1] / P[1][1], -1.0);
  vec3 d = normalize(transpose(mat3(viewMatrix)) * dv);
  vec3 col = skyFull(d);
  if (uShaftN > 0) {
    float t0 = entryT(cameraPosition, d);
    col += inscatter(cameraPosition, d, t0, 45.0, ign(gl_FragCoord.xy + 17.0));
  }
  gl_FragColor = vec4(col, 400.0);
}
`;
