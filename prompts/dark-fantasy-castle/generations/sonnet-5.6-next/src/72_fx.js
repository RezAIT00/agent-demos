// ---------------------------------------------------------------- effects: every particle is a pure function of time
const FX_HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
uniform float uTime; uniform vec4 uWind; uniform sampler2D uLinDepth; uniform vec2 uRes;
uniform vec3 uFogCol; uniform float uFogDensity; uniform vec3 uCamPos;
`;
const FX_FRAG_UTIL = /* glsl */`
float softFade(float viewZ, float range) {
  float z = texture(uLinDepth, gl_FragCoord.xy / uRes).r;
  return clamp((z - viewZ) / range, 0.0, 1.0);
}
float fogT(vec3 wp) {
  float d = length(wp - uCamPos);
  return exp(-d * (uFogDensity * 0.55 * exp(-clamp(wp.y, -30.0, 400.0) * 0.012)));
}
`;
const QUAD = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
function fxMaterial(vs, fs, uniforms, o = {}) {
  const additive = o.blend !== 'alpha';
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FX_HEAD + GLSL_COMMON + (o.interior ? GLSL_INTERIOR : '') + vs,
    fragmentShader: FX_HEAD + GLSL_COMMON + FX_FRAG_UTIL + 'layout(location = 0) out vec4 o;\n' + fs,
    uniforms: Object.assign({}, uniforms, o.interior ? { uInteriorCount: G.uInteriorCount, uIntA: G.uIntA, uIntB: G.uIntB, uIntC: G.uIntC } : {}),
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}
function seededAttr(count, size, seed) {
  const rng = new RNG(seed), a = new Float32Array(count * size);
  for (let i = 0; i < a.length; i++) a[i] = rng.next();
  return new THREE.InstancedBufferAttribute(a, size);
}

// ---------- flames ----------------------------------------------------------------
const FLAME_VS = /* glsl */`
in vec4 iPos; in vec4 iData; // iPos: xyz, size; iData: rgb tint, seed
out vec2 vUv; out vec3 vTint; out float vSeed; out vec3 vW; out float vZ; out float vSize;
void main() {
  vec3 c = iPos.xyz; float s = iPos.w;
  vec3 toCam = cameraPosition - c; toCam.y = 0.0; toCam = normalize(toCam + vec3(1e-4, 0.0, 0.0));
  vec3 right = vec3(toCam.z, 0.0, -toCam.x);
  float sway = sin(uTime * 5.1 + iData.w * 40.0) * 0.07 + sin(uTime * 11.7 + iData.w * 91.0) * 0.04;
  float h = position.y + 0.5;
  vec3 p = c + right * (position.x * s * 1.35 + (sway + uWind.x * uWind.z * 0.09) * h * h * s) + vec3(0.0, (h - 0.18) * s * 2.5, 0.0) + toCam * s * 0.25;
  p += vec3(0.0, 0.0, uWind.y * uWind.z * 0.09 * h * h * s);
  vUv = uv; vTint = iData.rgb; vSeed = iData.w; vW = p; vSize = s;
  vec4 mv = viewMatrix * vec4(p, 1.0); vZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FLAME_FS = /* glsl */`
in vec2 vUv; in vec3 vTint; in float vSeed; in vec3 vW; in float vZ; in float vSize;
uniform sampler3D uNoise3;
void main() {
  vec2 p = vUv - vec2(0.5, 0.0);
  float t = uTime * (1.5 + 0.6 / (0.3 + vSize)) + vSeed * 31.0;
  float n = texture(uNoise3, vec3(p.x * 0.95 + vSeed, p.y * 0.62 - t * 0.43, vSeed * 3.1)).a;
  float n2 = texture(uNoise3, vec3(p.x * 2.4, p.y * 1.6 - t * 1.02, vSeed * 7.7)).g;
  float y = vUv.y;
  p.x += (n - 0.5) * 0.46 * y + (n2 - 0.5) * 0.2 * y;
  float width = 0.34 * pow(max(1.0 - y, 0.0), 0.85) * smoothstep(0.0, 0.24, y + 0.03);
  float body = 1.0 - smoothstep(width * 0.35, width + 0.035, abs(p.x));
  float tongues = smoothstep(0.18, 0.62, n2 * 0.65 + n * 0.65 - y * 0.78);
  float f = body * mix(1.0, tongues * 1.5, smoothstep(0.18, 0.62, y)) * smoothstep(1.0, 0.72, y);
  float core = (1.0 - smoothstep(0.0, width * 0.72 + 0.005, abs(p.x))) * smoothstep(0.62, 0.1, y) * smoothstep(0.0, 0.16, y);
  vec3 col = mix(vec3(0.75, 0.10, 0.008), vec3(1.0, 0.43, 0.05), saturate(f * 1.35 - y * 0.35));
  col = mix(col, vec3(1.0, 0.82, 0.42), core);
  float k = f * 3.6 + core * 6.5;
  col *= vTint * k * softFade(vZ, max(vSize * 0.6, 0.1)) * fogT(vW);
  o = vec4(col, 0.0);
}`;
const HALO_VS = /* glsl */`
in vec4 iPos; in vec4 iData;
out vec2 vUv; out vec3 vCol; out vec3 vW; out float vZ; out float vR;
void main() {
  vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0);
  mv.xy += position.xy * iPos.w * 2.0;
  mv.z += iPos.w * 0.7;
  vUv = position.xy * 2.0; vCol = iData.rgb; vW = iPos.xyz; vZ = -mv.z; vR = iPos.w;
  gl_Position = projectionMatrix * mv;
}`;
const HALO_FS = /* glsl */`
in vec2 vUv; in vec3 vCol; in vec3 vW; in float vZ; in float vR;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float f = pow(1.0 - r, 2.6);
  o = vec4(vCol * f * softFade(vZ, vR * 0.9) * mix(0.35, 1.0, fogT(vW)) * smoothstep(0.4, 2.2, vZ), 0.0);
}`;

// ---------- embers and smoke --------------------------------------------------------
const EMBER_VS = /* glsl */`
in vec4 iOrigin; in vec4 iRand;
out float vLife; out vec3 vW; out float vZ; out vec2 vUv;
void main() {
  float sc = iOrigin.w;
  float life = mix(1.6, 4.2, iRand.x) * (0.8 + sc * 0.2);
  float age = fract(uTime / life + iRand.y);
  float t = age * life;
  vec3 p = iOrigin.xyz;
  float ang = iRand.z * TAU;
  float rad = sqrt(iRand.w) * 0.35 * sc;
  p.xz += vec2(cos(ang), sin(ang)) * (rad + t * 0.16 * iRand.x * sc);
  p.y += t * (0.7 + iRand.w * 1.3) * (0.7 + sc * 0.45);
  p.x += sin(t * 3.1 + iRand.x * 20.0) * 0.18 * age * sc + uWind.x * uWind.z * t * t * 0.16;
  p.z += cos(t * 2.4 + iRand.y * 20.0) * 0.18 * age * sc + uWind.y * uWind.z * t * t * 0.16;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float s = (0.012 + iRand.z * 0.02) * (0.6 + sc * 0.35) * (1.0 - age * 0.6);
  float tw = 0.55 + 0.45 * sin(t * 17.0 + iRand.x * 50.0);
  s = max(s, -mv.z * 0.0006);
  mv.xy += position.xy * s * 2.0 * vec2(1.0, 1.35);
  vLife = (1.0 - age) * tw * smoothstep(0.0, 0.08, age); vW = p; vZ = -mv.z; vUv = position.xy * 2.0;
  gl_Position = projectionMatrix * mv;
}`;
const EMBER_FS = /* glsl */`
in float vLife; in vec3 vW; in float vZ; in vec2 vUv;
void main() {
  float r = length(vUv); if (r > 1.0) discard;
  vec3 col = mix(vec3(0.9, 0.12, 0.01), vec3(1.0, 0.55, 0.12), vLife) * 7.0;
  o = vec4(col * vLife * (1.0 - r) * fogT(vW), 0.0);
}`;
const SMOKE_VS = /* glsl */`
in vec4 iOrigin; in vec4 iRand;
out float vA; out vec3 vW; out float vZ; out vec2 vUv; out float vSeed;
void main() {
  float sc = iOrigin.w;
  float life = mix(5.0, 9.0, iRand.x) * (0.7 + sc * 0.22);
  float age = fract(uTime / life + iRand.y);
  float t = age * life;
  vec3 p = iOrigin.xyz;
  p.y += 0.7 * sc + t * (0.75 + 0.35 * sc);
  p.x += sin(t * 0.8 + iRand.z * 20.0) * 0.35 * sc * age + uWind.x * uWind.z * t * t * 0.11;
  p.z += cos(t * 0.7 + iRand.w * 20.0) * 0.35 * sc * age + uWind.y * uWind.z * t * t * 0.11;
  float s = (0.25 + t * 0.2) * sc;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float rot = iRand.z * TAU + t * 0.2 * (iRand.w - 0.5);
  vec2 q = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * position.xy;
  mv.xy += q * s * 2.0;
  vA = smoothstep(0.0, 0.18, age) * (1.0 - age) * 0.3; vW = p; vZ = -mv.z; vUv = position.xy * 2.0; vSeed = iRand.x;
  gl_Position = projectionMatrix * mv;
}`;
const SMOKE_FS = /* glsl */`
in float vA; in vec3 vW; in float vZ; in vec2 vUv; in float vSeed;
uniform sampler3D uNoise3; uniform vec3 uSmokeCol;
void main() {
  float r = length(vUv); if (r > 1.0) discard;
  float n = texture(uNoise3, vec3(vUv * 0.42 + vSeed, uTime * 0.03 + vSeed * 3.0)).a;
  float a = vA * smoothstep(1.0, 0.15, r) * smoothstep(0.3, 0.7, n) * softFade(vZ, 1.5) * smoothstep(0.6, 3.5, vZ);
  vec3 col = uSmokeCol * (0.55 + 0.75 * n);
  col = mix(uFogCol, col, fogT(vW));
  o = vec4(col * a, a);
}`;

// ---------- weather that follows the camera -------------------------------------------
const WRAP = /* glsl */`
vec3 wrapBox(vec3 seed, vec3 drift, vec3 size, vec3 centre) {
  vec3 p = seed * size + drift;
  return centre + mod(p - centre + size * 0.5, size) - size * 0.5;
}`;
const ASH_VS = WRAP + /* glsl */`
in vec4 iRand;
uniform float uAmount;
out float vA; out vec3 vW; out float vZ; out vec2 vUv; out float vShade;
void main() {
  float t = uTime;
  vec3 drift = vec3(uWind.x * uWind.z * t * 1.7, -t * (0.35 + iRand.w * 0.45), uWind.y * uWind.z * t * 1.7);
  drift += vec3(sin(t * 0.7 + iRand.x * 40.0), sin(t * 0.9 + iRand.y * 40.0) * 0.5, cos(t * 0.6 + iRand.z * 40.0)) * 0.55;
  vec3 p = wrapBox(iRand.xyz, drift, vec3(48.0, 26.0, 48.0), uCamPos + vec3(0.0, 3.0, 0.0));
  float inside = interiorAt(p).w;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float s = 0.007 + pow(fract(iRand.w * 7.31), 3.0) * 0.03;
  float rot = t * (0.8 + iRand.x * 2.0) + iRand.y * TAU;
  vec2 q = position.xy * vec2(1.0, 0.35 + 0.65 * abs(sin(t * (1.0 + iRand.z * 2.0) + iRand.x * 9.0)));
  q = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * q;
  mv.xy += q * s * 2.0;
  vA = step(fract(iRand.w * 13.7), uAmount) * (1.0 - inside) * smoothstep(0.5, 2.2, -mv.z) * smoothstep(26.0, 17.0, length(p.xz - uCamPos.xz));
  vShade = fract(iRand.z * 3.7);
  vW = p; vZ = -mv.z; vUv = position.xy * 2.0;
  gl_Position = projectionMatrix * mv;
}`;
const ASH_FS = /* glsl */`
in float vA; in vec3 vW; in float vZ; in vec2 vUv; in float vShade;
uniform vec3 uAshCol; uniform float uGlowFrac;
void main() {
  float r = length(vUv);
  float a = vA * smoothstep(1.0, 0.45, r) * 0.78;
  if (a < 0.01) discard;
  vec3 col = uAshCol * (0.45 + vShade);
  if (vShade > 1.0 - uGlowFrac) col = vec3(2.2, 0.55, 0.08);
  o = vec4(col * a, a);
}`;
const RAIN_VS = WRAP + /* glsl */`
in vec4 iRand;
uniform float uAmount; uniform float uCover;
out float vA; out vec3 vW; out float vZ; out vec2 vUv;
void main() {
  float t = uTime;
  float speed = 19.0 + iRand.w * 7.0;
  vec3 vel = vec3(uWind.x * uWind.z * 4.2, -speed, uWind.y * uWind.z * 4.2);
  vec3 p = wrapBox(iRand.xyz, vel * t, vec3(44.0, 30.0, 44.0), uCamPos + vec3(0.0, 7.0, 0.0));
  float inside = interiorAt(p).w;
  vec3 axis = normalize(vel);
  vec3 toCam = normalize(cameraPosition - p);
  vec3 side = normalize(cross(axis, toCam));
  float len = 0.38 + iRand.w * 0.42;
  float dist = length(cameraPosition - p);
  float w = max(0.0042, dist * 0.00042);
  vec3 wp = p + axis * position.y * len + side * position.x * w * 2.0;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  vA = step(fract(iRand.w * 31.3), uAmount) * (1.0 - step(0.3, inside)) * smoothstep(0.7, 2.6, dist) * (0.35 + 0.65 * smoothstep(26.0, 8.0, dist));
  vW = wp; vZ = -mv.z; vUv = uv;
  gl_Position = projectionMatrix * mv;
}`;
const RAIN_FS = /* glsl */`
in float vA; in vec3 vW; in float vZ; in vec2 vUv;
uniform vec3 uRainCol;
void main() {
  float a = vA * (1.0 - abs(vUv.x - 0.5) * 2.0) * sin(vUv.y * PI) * 0.46;
  if (a < 0.004) discard;
  o = vec4(uRainCol * a, a * 0.55);
}`;
const SPLASH_VS = WRAP + /* glsl */`
in vec4 iRand;
uniform float uAmount; uniform float uGroundY;
out float vA; out vec3 vW; out float vZ; out vec2 vUv; out float vPh;
void main() {
  float rate = 2.2 + iRand.w * 1.6;
  float cyc = floor(uTime * rate + iRand.y);
  float ph = fract(uTime * rate + iRand.y);
  vec2 r = hash22(vec2(cyc * 0.173 + iRand.x * 91.0, iRand.z * 57.0));
  vec2 off = (r - 0.5) * 30.0;
  vec3 p = vec3(uCamPos.x + off.x, uGroundY + 0.03, uCamPos.z + off.y);
  float inside = interiorAt(p + vec3(0.0, 0.3, 0.0)).w;
  vec3 toCam = cameraPosition - p; toCam.y = 0.0; toCam = normalize(toCam + 1e-4);
  vec3 right = vec3(toCam.z, 0.0, -toCam.x);
  float s = 0.035 + ph * 0.085;
  vec3 wp = p + right * position.x * s * 2.0 + vec3(0.0, (position.y + 0.5) * s * 0.9 * (1.0 - ph * 0.5), 0.0);
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  vA = step(iRand.w, uAmount) * (1.0 - step(0.3, inside)) * (1.0 - ph) * smoothstep(17.0, 9.0, length(off));
  vW = wp; vZ = -mv.z; vUv = uv; vPh = ph;
  gl_Position = projectionMatrix * mv;
}`;
const SPLASH_FS = /* glsl */`
in float vA; in vec3 vW; in float vZ; in vec2 vUv; in float vPh;
uniform vec3 uRainCol;
void main() {
  vec2 p = vUv - vec2(0.5, 0.0);
  float crown = smoothstep(0.07, 0.0, abs(length(p * vec2(1.0, 1.6)) - 0.36 * (0.4 + vPh)));
  float drops = smoothstep(0.06, 0.0, length(p - vec2(sin(vPh * 9.0) * 0.18, 0.2 + vPh * 0.6)));
  float a = vA * (crown * 0.5 + drops) * 0.7;
  if (a < 0.004) discard;
  o = vec4(uRainCol * a * 1.2, a * 0.4);
}`;
const MOTE_VS = WRAP + /* glsl */`
in vec4 iRand;
out float vA; out vec3 vW; out float vZ; out vec2 vUv;
void main() {
  float t = uTime;
  vec3 drift = vec3(sin(t * 0.13 + iRand.x * 31.0), sin(t * 0.11 + iRand.y * 23.0) - t * 0.05, cos(t * 0.09 + iRand.z * 17.0)) * 0.7;
  vec3 p = wrapBox(iRand.xyz, drift, vec3(16.0, 10.0, 16.0), uCamPos);
  vec4 inr = interiorAt(p);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float s = max(0.004 + iRand.w * 0.006, -mv.z * 0.0007);
  mv.xy += position.xy * s * 2.0;
  float tw = 0.4 + 0.6 * sin(t * (0.5 + iRand.w) + iRand.x * 60.0);
  vA = inr.w * smoothstep(0.35, 0.05, inr.x) * max(tw, 0.0) * smoothstep(0.4, 1.4, -mv.z) * smoothstep(9.0, 4.0, length(p - uCamPos));
  vW = p; vZ = -mv.z; vUv = position.xy * 2.0;
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_FS = /* glsl */`
in float vA; in vec3 vW; in float vZ; in vec2 vUv;
uniform vec3 uMoteCol;
void main() {
  float r = length(vUv); if (r > 1.0 || vA < 0.01) discard;
  o = vec4(uMoteCol * vA * (1.0 - r) * (1.0 - r), 0.0);
}`;
const LEAF_FALL_VS = /* glsl */`
in vec4 iOrigin; in vec4 iRand;
out vec2 vUv; out vec3 vCol; out vec3 vW; out float vZ; out float vLit;
void main() {
  float life = 9.0 + iRand.x * 9.0;
  float age = fract(uTime / life + iRand.y);
  float t = age * life;
  float ang = iRand.z * TAU, rad = sqrt(iRand.w) * iOrigin.w;
  vec3 p = iOrigin.xyz + vec3(cos(ang) * rad, 0.0, sin(ang) * rad);
  float fall = (0.5 + iRand.x * 0.35);
  p.y = max(iOrigin.y + (iRand.y - 0.5) * 1.5 - t * fall, 0.03);
  float air = step(0.05, p.y);
  float tt = min(t, (iOrigin.y) / fall);
  p.x += (sin(tt * 1.5 + iRand.x * 30.0) * 0.8 + uWind.x * uWind.z * tt * 0.5);
  p.z += (cos(tt * 1.2 + iRand.y * 30.0) * 0.8 + uWind.y * uWind.z * tt * 0.5);
  float s = 0.06 + iRand.w * 0.07;
  float a1 = mix(iRand.z * TAU, tt * (2.0 + iRand.x * 3.0), air);
  float a2 = mix(0.0, sin(tt * 2.7 + iRand.w * 9.0) * 1.2, air);
  vec3 ax = vec3(cos(a1), sin(a2) * 0.6, sin(a1));
  vec3 az = normalize(vec3(-sin(a1), mix(0.02, 0.5 * cos(a2), air), cos(a1)));
  vec3 wp = p + normalize(ax) * position.x * s * 2.0 + az * position.y * s * 2.0;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  vUv = uv; vCol = mix(vec3(0.22, 0.085, 0.018), vec3(0.14, 0.11, 0.03), iRand.x); vW = wp; vZ = -mv.z;
  vLit = 0.55 + 0.45 * abs(sin(a1 * 1.3));
  gl_Position = projectionMatrix * mv;
}`;
const LEAF_FALL_FS = /* glsl */`
in vec2 vUv; in vec3 vCol; in vec3 vW; in float vZ; in float vLit;
uniform vec3 uLightAmt;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float shape = 0.78 + 0.2 * cos(atan(p.x, p.y) * 3.0) - length(p * vec2(1.35, 1.0));
  if (shape < 0.0) discard;
  vec3 col = vCol * uLightAmt * vLit;
  col = mix(uFogCol, col, fogT(vW));
  o = vec4(col, 1.0);
}`;

// ---------- water in the air --------------------------------------------------------------
const FALL_VS = /* glsl */`
in vec2 aFall; // x: across (-0.5..0.5), y: distance down the arc 0..1
uniform vec3 uTop; uniform vec3 uDrift; uniform float uDrop; uniform float uWidth; uniform float uLayer;
out vec2 vF; out vec3 vW; out float vZ;
void main() {
  float u = aFall.y;
  float fall = u * u * 0.82 + u * 0.18;
  vec3 p = uTop + uDrift * (u * (1.0 - u * 0.35)) + vec3(0.0, -uDrop * fall, 0.0);
  vec3 toCam = cameraPosition - p; toCam.y = 0.0; toCam = normalize(toCam + 1e-4);
  vec3 side = vec3(toCam.z, 0.0, -toCam.x);
  float spread = uWidth * (1.0 + u * 2.6 * (0.6 + uLayer));
  float wob = sin(u * 17.0 - uTime * 3.3 + uLayer * 7.0) * 0.35 * u + sin(u * 43.0 - uTime * 7.0) * 0.12 * u;
  p += side * (aFall.x * spread + wob * uWidth) + toCam * (uLayer - 0.5) * spread * 0.5;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vF = aFall; vW = p; vZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FALL_FS = /* glsl */`
in vec2 vF; in vec3 vW; in float vZ;
uniform sampler3D uNoise3; uniform float uDrop; uniform float uLayer; uniform float uStrength; uniform vec3 uWaterLit;
void main() {
  float u = vF.y;
  float s = uDrop * (u * u * 0.82 + u * 0.18);
  float flow = s * 0.05 - uTime * (1.15 + uLayer * 0.3);
  float n1 = texture(uNoise3, vec3(vF.x * 1.5 + uLayer, flow * 0.42, uLayer * 3.0)).a;
  float n2 = texture(uNoise3, vec3(vF.x * 5.5, flow * 1.15 + 0.3, uLayer)).g;
  float n3 = texture(uNoise3, vec3(vF.x * 13.0, flow * 2.4, 0.6)).b;
  float edge = smoothstep(0.5, 0.18, abs(vF.x) + (n1 - 0.5) * 0.35);
  float body = smoothstep(0.30 + u * 0.22, 0.78 + u * 0.14, n1 * 0.55 + n2 * 0.4 + n3 * 0.2);
  float a = edge * mix(0.75, body, smoothstep(0.0, 0.12, u)) * uStrength * (1.0 - smoothstep(0.72, 1.0, u)) * softFade(vZ, 0.7);
  if (a < 0.004) discard;
  vec3 col = uWaterLit * (0.55 + 0.8 * n2);
  col = mix(uFogCol, col, mix(1.0, fogT(vW), 0.8));
  a *= 0.85;
  o = vec4(col * a, a);
}`;
const MIST_VS = /* glsl */`
in vec4 iOrigin; in vec4 iRand;
out float vA; out vec3 vW; out float vZ; out vec2 vUv; out float vSeed;
void main() {
  float life = 7.0 + iRand.x * 8.0;
  float age = fract(uTime / life + iRand.y);
  vec3 p = iOrigin.xyz;
  float ang = iRand.z * TAU;
  p.xz += vec2(cos(ang), sin(ang)) * (age * 16.0 * iRand.w + 1.5) * iOrigin.w;
  p.y += age * 17.0 * iOrigin.w * (0.4 + iRand.x) - 3.0;
  p.x += uWind.x * uWind.z * age * 6.0; p.z += uWind.y * uWind.z * age * 6.0;
  float s = (2.5 + age * 13.0) * iOrigin.w;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xy += position.xy * s * 2.0;
  vA = smoothstep(0.0, 0.2, age) * (1.0 - age) * 0.42; vW = p; vZ = -mv.z; vUv = position.xy * 2.0; vSeed = iRand.x;
  gl_Position = projectionMatrix * mv;
}`;
const MIST_FS = /* glsl */`
in float vA; in vec3 vW; in float vZ; in vec2 vUv; in float vSeed;
uniform sampler3D uNoise3; uniform vec3 uWaterLit;
void main() {
  float r = length(vUv); if (r > 1.0) discard;
  float n = texture(uNoise3, vec3(vUv * 0.5 + vSeed * 3.0, uTime * 0.022)).a;
  float a = vA * smoothstep(1.0, 0.1, r) * smoothstep(0.28, 0.72, n) * softFade(vZ, 5.0) * smoothstep(2.0, 12.0, vZ);
  vec3 col = mix(uFogCol, uWaterLit * 0.62, fogT(vW) * 0.8);
  o = vec4(col * a, a);
}`;

// ---------- lightning --------------------------------------------------------------------
const BOLT_VS = /* glsl */`
in vec3 aDir; in vec2 aEdge; // x: side -1/1, y: width scale
uniform float uBoltWidth;
out float vSide; out float vW_; out vec3 vW; out float vZ;
void main() {
  vec3 p = position;
  vec3 toCam = normalize(cameraPosition - p);
  vec3 side = normalize(cross(aDir, toCam));
  float dist = length(cameraPosition - p);
  float w = uBoltWidth * aEdge.y * max(1.0, dist * 0.0042);
  p += side * aEdge.x * w * 3.2;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vSide = aEdge.x; vW_ = aEdge.y; vW = p; vZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const BOLT_FS = /* glsl */`
in float vSide; in float vW_; in vec3 vW; in float vZ;
uniform float uFlash;
void main() {
  float x = abs(vSide);
  float core = smoothstep(0.34, 0.12, x);
  float glow = pow(max(1.0 - x, 0.0), 3.0);
  vec3 col = vec3(0.86, 0.9, 1.0) * core * 38.0 + vec3(0.35, 0.45, 1.0) * glow * 5.0;
  o = vec4(col * uFlash * (0.35 + 0.65 * vW_) * mix(1.0, fogT(vW), 0.35), 0.0);
}`;
function boltGeometry(seed, from, to) {
  const rng = new RNG(seed * 7919 + 13);
  const segs = [];
  const jag = (a, b, spread, depth, width) => {
    if (depth === 0) { segs.push([a, b, width]); return; }
    const m = V3().lerpVectors(a, b, 0.5 + rng.jitter(0.08));
    m.x += rng.jitter(spread); m.z += rng.jitter(spread); m.y += rng.jitter(spread * 0.4);
    jag(a, m, spread * 0.56, depth - 1, width);
    jag(m, b, spread * 0.56, depth - 1, width);
    if (depth >= 3 && width > 0.3 && rng.chance(0.55)) {
      const end = V3().lerpVectors(m, b, rng.range(0.5, 1.2));
      end.x += rng.jitter(spread * 2.6); end.z += rng.jitter(spread * 2.6); end.y -= rng.range(0, spread);
      jag(m, end, spread * 0.62, depth - 2, width * 0.45);
    }
  };
  jag(from, to, from.distanceTo(to) * 0.15, 7, 1);
  const pos = [], dir = [], edge = [], idx = [];
  let v = 0;
  for (const [a, b, w] of segs) {
    const d = V3().subVectors(b, a).normalize();
    for (const [p, s] of [[a, -1], [a, 1], [b, 1], [b, -1]]) { pos.push(p.x, p.y, p.z); dir.push(d.x, d.y, d.z); edge.push(s, w); }
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 2));
  g.setIndex(idx);
  return g;
}

// lightning is a schedule, not a dice roll: the same time always gives the same sky
function strikeFlash(tau) {
  if (tau < 0 || tau > 1.1) return 0;
  const pulse = (at, k) => (tau < at ? 0 : Math.exp(-(tau - at) * k));
  return Math.min(1.25, pulse(0, 22) * 0.9 + pulse(0.09, 15) * 1.0 + pulse(0.23, 11) * 0.55 + pulse(0.46, 8) * 0.22);
}
function liveStrike(k) {
  const r = new RNG(k * 104729 + 7);
  const t = k * 6.4 + r.range(0.3, 5.2);
  const a = r.range(0, TAU), d = r.range(140, 1100);
  return { id: k + 1, t, pos: V3(Math.cos(a) * d + 8, r.range(-60, 30), Math.sin(a) * d - 60), seed: k + 1, strength: r.range(0.65, 1.0) };
}

// ---------- crows and bats -------------------------------------------------------------
function birdGeometry(bat) {
  const T = [];
  const add = (g, m, wing, tint) => T.push({ g, m, wing, tint });
  const black = bat ? [0.012, 0.01, 0.012] : [0.012, 0.012, 0.017];
  const body = new THREE.SphereGeometry(1, 9, 7);
  add(body, M(0, 0, -0.005, 0, 0.28, 0, 0.058, 0.058, bat ? 0.09 : 0.14), 0, black);
  add(body, M(0, 0.055, 0.115, 0, 0, 0, 0.042, 0.042, 0.05), 2, black);
  if (!bat) {
    add(new THREE.ConeGeometry(0.018, 0.085, 6), M(0, 0.052, 0.19, 0, PI / 2), 2, [0.035, 0.032, 0.028]);
    for (let k = -2; k <= 2; k++) add(extrudeXY([[-0.016, 0], [0.016, 0], [0.019, -0.185 + Math.abs(k) * 0.016], [0, -0.215 + Math.abs(k) * 0.022], [-0.019, -0.185 + Math.abs(k) * 0.016]], 0.006), M(k * 0.011, -0.012 - Math.abs(k) * 0.002, -0.11, -k * 0.155, PI / 2), 0, black);
    for (const s of [-1, 1]) add(cylinder(0.006, 0.075, 4), M(s * 0.025, -0.105, 0.0), 3, [0.03, 0.025, 0.02]);
  } else for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.014, 0.05, 4), M(s * 0.026, 0.105, 0.11), 2, black);
  // wings: strips along the span so they can bend at the wrist
  for (const s of [-1, 1]) {
    const pos = [], nrm = [], wing = [], idx = [];
    // a bat's wing is one scalloped membrane; a crow's is an arm of secondaries that ends in splayed primaries
    const N = bat ? 8 : 10, reach = bat ? 1 : 0.6;
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * reach;
      const lead = bat ? 0.07 - u * u * 0.05 : 0.075 - Math.pow(u, 2.2) * 0.095;
      const chord = bat ? (0.17 - u * 0.09) * (1 - 0.35 * Math.abs(Math.sin(u * PI * 3))) : 0.158 * (1 - u * 0.2) + (i % 2 ? 0.022 : 0);
      pos.push(s * (0.035 + u * 0.5), 0.012, lead, s * (0.035 + u * 0.5), 0.012, lead - chord);
      nrm.push(0, 1, 0, 0, 1, 0);
      wing.push(s * u, 1, s * u, 1);
      if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    }
    if (!bat) for (let k = 0; k < 6; k++) {
      const uRoot = 0.54 + k * 0.006, zRoot = 0.052 - k * 0.022;
      const uTip = 1.02 - Math.abs(k - 1) * 0.05, zTip = 0.03 - k * 0.047;
      const v0 = pos.length / 3;
      for (const [t, half] of [[0, 0.019], [0.62, 0.0135], [1, 0.0025]]) {
        const u = lerp(uRoot, uTip, t), z = lerp(zRoot, zTip, t);
        pos.push(s * (0.035 + u * 0.5), 0.012 - k * 0.0012, z + half, s * (0.035 + u * 0.5), 0.012 - k * 0.0012, z - half);
        nrm.push(0, 1, 0, 0, 1, 0);
        wing.push(s * u, 1, s * u, 1);
      }
      for (let j = 0; j < 2; j++) { const b = v0 + j * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setIndex(idx);
    g.userData.wing = wing;
    T.push({ g, m: null, wing: -1, tint: black });
  }
  const parts = T.map((p) => ({ g: p.g, m: p.m, tint: p.tint, layer: L.IRON }));
  const merged = mergeParts(parts);
  const aw = new Float32Array(merged.attributes.position.count * 2);
  let v = 0;
  for (const p of T) {
    const n = p.g.attributes.position.count;
    for (let i = 0; i < n; i++) {
      if (p.wing === -1) { aw[(v + i) * 2] = p.g.userData.wing[i * 2]; aw[(v + i) * 2 + 1] = 1; }
      else { aw[(v + i) * 2] = 0; aw[(v + i) * 2 + 1] = p.wing; }
    }
    v += n;
  }
  merged.setAttribute('aWing', new THREE.BufferAttribute(aw, 2));
  return merged;
}

class Flock {
  constructor(W, count, bat) {
    const g = birdGeometry(bat);
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAnim', this.anim);
    this.mesh = new THREE.InstancedMesh(g, wingMaterial(), count);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    W.scene.add(this.mesh);
    W.register(this.mesh, { maxCascade: 1, noPointShadow: true });
    this.count = count;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = V3();
  }
  set(i, p, yaw, pitch, roll, scale, phase, open, glide, peck) {
    this._e.set(pitch, yaw, roll, 'YXZ');
    this._q.setFromEuler(this._e);
    this._m.compose(p, this._q, this._s.set(scale, scale, scale));
    this.mesh.setMatrixAt(i, this._m);
    this.anim.setXYZW(i, phase, open, glide, peck);
  }
  commit(n = this.count) { this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.anim.needsUpdate = true; }
}

class CrowSim {
  constructor(W) {
    const rng = new RNG(1313);
    const perches = W.perches.slice();
    // keep a spread: the ward gets most of them
    for (let i = perches.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [perches[i], perches[j]] = [perches[j], perches[i]]; }
    const ward = perches.filter((p) => p.z > -12 && p.z < 90 && Math.abs(p.x) < 82);
    const other = perches.filter((p) => !ward.includes(p));
    this.crows = ward.slice(0, 70).concat(other.slice(0, 24)).map((p, i) => ({
      perch: p.clone(), yaw: rng.range(0, TAU), t0: -1e9, dur: rng.range(16, 27), seed: rng.next(), delay: 0,
      away: V3(1, 0, 0), side: rng.sign(), height: rng.range(9, 19), reach: rng.range(18, 38), index: i,
    }));
    this.flock = new Flock(W, this.crows.length, false);
    this._p = V3(); this._q = V3();
  }
  // send up every crow near 'from'; returns how many took wing
  startle(from, radius, t) {
    let n = 0;
    for (const c of this.crows) {
      if (t - c.t0 < c.dur + c.delay + 5) continue;
      const d = c.perch.distanceTo(from);
      if (d > radius) continue;
      c.t0 = t;
      c.delay = c.seed * 0.55 + d * 0.025;
      c.away.set(c.perch.x - from.x, 0, c.perch.z - from.z).normalize();
      c.away.x += (c.seed - 0.5) * 0.9; c.away.z += ((c.seed * 7.3) % 1 - 0.5) * 0.9;
      c.away.normalize();
      n++;
    }
    return n;
  }
  reset() { for (const c of this.crows) c.t0 = -1e9; }
  airborne(t) { return this.crows.filter((c) => t - c.t0 > c.delay && t - c.t0 < c.dur + c.delay).length; }
  path(c, tau, out) {
    const u = sat(tau / c.dur);
    const burst = 1 - Math.exp(-tau * 1.35);
    const back = 1 - smooth(0.72, 1, u);
    const out1 = c.reach * Math.sin(Math.min(u * 1.25, 1) * PI * 0.5) * back;
    const swing = Math.sin(u * TAU * 1.15) * c.reach * 0.55 * c.side * smooth(0.08, 0.3, u) * back;
    out.set(c.perch.x + c.away.x * out1 - c.away.z * swing, c.perch.y + c.height * burst * Math.pow(Math.sin(PI * Math.min(u * 0.92 + 0.06, 1)), 0.55) * smooth(1, 0.86, u), c.perch.z + c.away.z * out1 + c.away.x * swing);
    out.y += Math.sin(tau * 3.1 + c.seed * 9) * 0.35 * burst * back;
    return out;
  }
  update(t) {
    for (let i = 0; i < this.crows.length; i++) {
      const c = this.crows[i];
      const tau = t - c.t0 - c.delay;
      if (tau > 0 && tau < c.dur) {
        const p = this.path(c, tau, this._p);
        const q = this.path(c, tau + 0.12, this._q);
        const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
        const h = Math.hypot(dx, dz) || 1e-4;
        const yaw = Math.atan2(dx, dz);
        const pitch = clamp(-Math.atan2(dy, h), -0.9, 0.9);
        const u = tau / c.dur;
        const glide = smooth(0.3, 0.42, Math.sin(tau * 0.9 + c.seed * 20) * 0.5 + 0.5) * smooth(0.12, 0.25, u) * smooth(0.95, 0.85, u);
        const bank = Math.cos(u * TAU * 1.15) * 0.45 * c.side * smooth(0.1, 0.3, u) * smooth(1, 0.85, u);
        const open = smooth(0, 0.16, tau) * smooth(c.dur, c.dur - 0.35, tau);
        this.flock.set(i, p, yaw, pitch, bank, 1.12, tau * (17 + c.seed * 5) + c.seed * 9, open, glide, 0);
      } else {
        // perched: shifting, looking about, pecking at the ground
        const idle = Math.sin(t * 0.37 + c.seed * 40) + Math.sin(t * 0.91 + c.seed * 77);
        const peck = c.perch.y < 0.1 ? Math.max(0, Math.sin(t * 2.3 + c.seed * 60) - 0.55) * 2.0 * (idle > 0 ? 1 : 0) : 0;
        const turn = c.yaw + Math.floor(t * 0.31 + c.seed * 10) * 0.8 * (c.seed - 0.5);
        this._p.copy(c.perch); this._p.y += 0.115;
        this.flock.set(i, this._p, turn, 0, 0, 1.12, 0, 0, 0, peck);
      }
    }
    this.flock.commit();
  }
}

class BatSim {
  constructor(W) {
    const rng = new RNG(2727);
    const roosts = [[8, 75, -142, 36], [8, 150, -200, 22], [-34, 56, -6, 17], [-12, 24, -40, 30], [0, 22, 108, 24], [-108, 12, -70, 22], [40, 14, 40, 20]];
    this.bats = Array.from({ length: 90 }, (_, i) => {
      const r = roosts[i % roosts.length];
      return { c: V3(r[0], r[1], r[2]), R: r[3] * rng.range(0.4, 1.35), w: rng.range(0.28, 0.75) * rng.sign(), ph: rng.range(0, TAU), bob: rng.range(2, 9), seed: rng.next() };
    });
    this.flock = new Flock(W, this.bats.length, true);
    this._p = V3(); this._q = V3();
  }
  path(b, t, out) {
    const a = b.ph + t * b.w;
    const rr = b.R * (1 + 0.28 * Math.sin(t * 0.63 + b.seed * 30));
    return out.set(b.c.x + Math.cos(a) * rr + vnoise3(t * 1.1, b.seed * 31, 0) * 3.2, b.c.y + Math.sin(t * 0.9 + b.seed * 17) * b.bob + vnoise3(b.seed * 11, t * 1.4, 2) * 2.4, b.c.z + Math.sin(a) * rr + vnoise3(t * 1.2, 5, b.seed * 23) * 3.2);
  }
  update(t, night) {
    const n = Math.round(this.bats.length * sat((night - 0.35) * 1.8));
    for (let i = 0; i < n; i++) {
      const b = this.bats[i];
      const p = this.path(b, t, this._p), q = this.path(b, t + 0.1, this._q);
      const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
      this.flock.set(i, p, Math.atan2(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz) || 1e-4) * 0.6, -b.w * 0.5, 0.95, t * (24 + b.seed * 9) + b.seed * 40, 1, 0, 0);
    }
    this.flock.commit(n);
  }
}

// ---------------------------------------------------------------- the effects scene
class FX {
  constructor(W) {
    this.W = W;
    this.scene = new THREE.Scene();
    const common = {
      uTime: G.uTime, uWind: G.uWind, uLinDepth: U(null), uRes: U(new THREE.Vector2(1, 1)), uFogCol: U(rgb(0.1, 0.1, 0.1)), uFogDensity: U(0.001), uCamPos: U(V3()), uNoise3: G.uNoise3,
    };
    this.common = common;
    const add = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return m; };
    // flames + their halos share instance buffers
    const MAXF = 2200;
    this.MAXF = MAXF;
    const mkInst = (n) => { const g = QUAD(); const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', a); g.setAttribute('iData', b); g.instanceCount = 0; return g; };
    this.flameGeo = mkInst(MAXF);
    this.haloGeo = mkInst(700);
    add(this.flameGeo, fxMaterial(FLAME_VS, FLAME_FS, common), 6);
    add(this.haloGeo, fxMaterial(HALO_VS, HALO_FS, common), 5);
    // embers and smoke rise from fires that opt in
    const PER_E = Math.round(46 * Q.particles), PER_S = Math.round(14 * Q.particles);
    this.emberSources = W.lights.filter((l) => l.embers);
    const counts = (per) => this.emberSources.reduce((s, l) => s + (l.kind === 'beacon' ? per * 9 : per), 0);
    const mkRise = (per, seed) => {
      const n = counts(per);
      const g = QUAD();
      const o = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); o.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iOrigin', o); g.setAttribute('iRand', seededAttr(n, 4, seed)); g.instanceCount = n;
      return { g, o, per };
    };
    this.embers = mkRise(PER_E, 17);
    this.smoke = mkRise(PER_S, 18);
    this.smokeCol = U(rgb(0.04, 0.035, 0.032));
    add(this.smoke.g, fxMaterial(SMOKE_VS, SMOKE_FS, { ...common, uSmokeCol: this.smokeCol }, { blend: 'alpha' }), 2);
    add(this.embers.g, fxMaterial(EMBER_VS, EMBER_FS, common), 7);
    this.riseKey = '';
    // weather
    const field = (n, seed, vs, fs, uniforms, o, order) => { const g = QUAD(); g.setAttribute('iRand', seededAttr(n, 4, seed)); g.instanceCount = n; const m = add(g, fxMaterial(vs, fs, { ...common, ...uniforms }, o), order); m.userData.max = n; return m; };
    this.ashU = { uAmount: U(0.1), uAshCol: U(rgb(0.2, 0.18, 0.17)), uGlowFrac: U(0.03) };
    this.ash = field(Math.round(9000 * Q.particles), 21, ASH_VS, ASH_FS, this.ashU, { blend: 'alpha', interior: true }, 8);
    this.rainU = { uAmount: U(0), uRainCol: U(rgb(0.4, 0.45, 0.55)), uCover: U(1) };
    this.rain = field(Math.round(17000 * Q.particles), 22, RAIN_VS, RAIN_FS, this.rainU, { blend: 'alpha', interior: true }, 9);
    this.splashU = { uAmount: U(0), uRainCol: this.rainU.uRainCol, uGroundY: U(0) };
    this.splash = field(Math.round(2600 * Q.particles), 23, SPLASH_VS, SPLASH_FS, this.splashU, { blend: 'alpha', interior: true }, 4);
    this.moteU = { uMoteCol: U(rgb(0.5, 0.36, 0.2)) };
    this.motes = field(Math.round(2600 * Q.particles), 24, MOTE_VS, MOTE_FS, this.moteU, { interior: true }, 7);
    // falling leaves
    {
      const list = [];
      for (const e of W.leafEmitters) for (let i = 0; i < e.n * Q.particles; i++) list.push([e.p.x, e.p.y, e.p.z, e.r]);
      const g = QUAD();
      g.setAttribute('iOrigin', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
      g.setAttribute('iRand', seededAttr(list.length, 4, 25));
      g.instanceCount = list.length;
      this.leafLight = U(rgb(1, 0.8, 0.6));
      const m = add(g, fxMaterial(LEAF_FALL_VS, LEAF_FALL_FS, { ...common, uLightAmt: this.leafLight }, { blend: 'alpha' }), 1);
      m.material.blending = THREE.NoBlending;
      m.material.depthWrite = true;
    }
    // waterfalls and their spray
    this.waterLit = U(rgb(0.6, 0.62, 0.66));
    this.waterIn = U(rgb(0.05, 0.06, 0.075));
    const mistList = [];
    for (const w of W.waterfalls) {
      for (let layer = 0; layer < 3; layer++) {
        const NS = 120, NA = 10;
        const pos = [], af = [], idx = [];
        for (let j = 0; j <= NS; j++) for (let i = 0; i <= NA; i++) { pos.push(0, 0, 0); af.push(i / NA - 0.5, j / NS); }
        for (let j = 0; j < NS; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i; idx.push(a, a + NA + 1, a + 1, a + 1, a + NA + 1, a + NA + 2); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('aFall', new THREE.Float32BufferAttribute(af, 2));
        g.setIndex(idx);
        add(g, fxMaterial(FALL_VS, FALL_FS, { ...common, uTop: U(w.top.clone()), uDrift: U(w.drift.clone()), uDrop: U(w.top.y - w.bottom), uWidth: U(w.width * (0.8 + layer * 0.3)), uLayer: U(layer / 2), uStrength: U(w.strength * (1 - layer * 0.22)), uWaterLit: w.interior ? this.waterIn : this.waterLit }, { blend: 'alpha' }), 3);
      }
      if (w.mist) {
        // spray bursting where the fall meets the cloud, and some torn off along the way
        for (let i = 0; i < 130 * Q.particles; i++) mistList.push([w.top.x + w.drift.x * 0.65, w.top.y - (w.top.y - w.bottom) * 0.82, w.top.z, 1.15]);
        for (let i = 0; i < 40 * Q.particles; i++) { const u = 0.15 + (i % 10) * 0.07; mistList.push([w.top.x + w.drift.x * u * (1 - u * 0.35), w.top.y - (w.top.y - w.bottom) * (u * u * 0.82 + u * 0.18), w.top.z, 0.34]); }
      }
    }
    {
      const g = QUAD();
      g.setAttribute('iOrigin', new THREE.InstancedBufferAttribute(new Float32Array(mistList.flat()), 4));
      g.setAttribute('iRand', seededAttr(mistList.length, 4, 26));
      g.instanceCount = mistList.length;
      add(g, fxMaterial(MIST_VS, MIST_FS, { ...common, uWaterLit: this.waterLit }, { blend: 'alpha' }), 2);
    }
    // lightning bolt
    this.boltU = { uFlash: U(0), uBoltWidth: U(0.55) };
    this.bolt = add(new THREE.BufferGeometry(), fxMaterial(BOLT_VS, BOLT_FS, { ...common, ...this.boltU }), 10);
    this.bolt.visible = false;
    this.boltKey = null;
    this.crows = new CrowSim(W);
    this.bats = new BatSim(W);
  }

  // per-frame CPU side: flames, which fires emit, birds
  update(t, camera, env, o = {}) {
    const W = this.W, cp = camera.position;
    const FP = this.flameGeo.attributes.iPos, FD = this.flameGeo.attributes.iData;
    const HP = this.haloGeo.attributes.iPos, HD = this.haloGeo.attributes.iData;
    let n = 0, hn = 0;
    const v = V3();
    for (const l of W.lights) {
      if (!l.lit || l.power <= 0.01) continue;
      const dx = l.pos.x - cp.x, dy = l.pos.y - cp.y, dz = l.pos.z - cp.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const range = l.kind === 'beacon' ? 9000 : l.kind === 'candle' ? 150 : 520;
      if (d > range) continue;
      const k = LightSystem.flicker(l, t);
      const pw = sat(l.power);
      const put = (p, size, tint, seed) => {
        if (n >= this.MAXF) return;
        FP.setXYZW(n, p.x, p.y, p.z, size * (0.9 + k * 0.1) * Math.sqrt(pw));
        FD.setXYZW(n, tint[0], tint[1], tint[2], seed % 1);
        n++;
      };
      if (l.flames) {
        if (d < range) for (let i = 0; i < l.flames.length; i++) {
          const fl = l.flames[i];
          let p = fl.p;
          if (fl.local && l.flameGroup) p = v.copy(fl.p).applyMatrix4(l.flameGroup.matrixWorld);
          if (d > 60 && i % 2) continue;
          put(p, fl.size * (d > 60 ? 1.35 : 1), fl.tint || [1, 1, 1], l.seed * 0.131 + i * 0.377);
        }
      } else if (l.flame > 0.15) {
        const base = l.flameAt || l.shadowPos || l.pos;
        const at = l.kind === 'torch' ? v.set(l.pos.x, l.pos.y - 0.12, l.pos.z) : base;
        const cluster = l.kind === 'beacon' ? 15 : l.kind === 'brazier' ? 5 : 2;
        const spread = l.kind === 'beacon' ? 1.3 : l.kind === 'brazier' ? l.flame * 0.28 : 0.035;
        for (let i = 0; i < cluster; i++) {
          const a = i * 2.39996, r = Math.sqrt(i / cluster) * spread;
          const q = V3(at.x + Math.cos(a) * r, at.y + (l.kind === 'beacon' ? (1 - i / cluster) * 0.9 : 0), at.z + Math.sin(a) * r);
          const s = l.flame * (l.kind === 'beacon' ? 0.62 * (1.25 - (i / cluster) * 0.55) : l.kind === 'brazier' ? (i === 0 ? 0.72 : 0.46) : i === 0 ? 1.0 : 0.62);
          put(q, s, l.kind === 'beacon' ? [0.46, 0.4, 0.36] : [1, 1, 1], l.seed * 0.17 + i * 0.239);
        }
      } else if (l.flame > 0) put(l.pos, l.flame, [1, 1, 1], l.seed * 0.1);
      if (hn < 700 && l.kind !== 'window' && l.kind !== 'spirit' && d < range * 0.9) {
        const size = l.kind === 'beacon' ? 9 : l.kind === 'brazier' ? 1.7 : l.kind === 'torch' ? 0.85 : l.kind === 'lantern' ? 0.7 : 0.55;
        const gain = (l.kind === 'beacon' ? 0.17 : l.kind === 'candle' ? 0.07 : 0.14) * k * pw;
        HP.setXYZW(hn, l.pos.x, l.pos.y - (l.kind === 'torch' || l.kind === 'brazier' ? 0.2 : 0), l.pos.z, size);
        HD.setXYZW(hn, l.color[0] * gain, l.color[1] * gain, l.color[2] * gain, 0);
        hn++;
      }
    }
    this.flameGeo.instanceCount = n; this.haloGeo.instanceCount = hn;
    for (const a of [FP, FD, HP, HD]) a.needsUpdate = true;
    // fire emitters
    const key = this.emberSources.map((l) => (l.lit ? Math.round(l.power * 8) : 0)).join('');
    if (key !== this.riseKey) {
      this.riseKey = key;
      for (const sys of [this.embers, this.smoke]) {
        let k = 0;
        for (const l of this.emberSources) {
          const per = l.kind === 'beacon' ? sys.per * 9 : sys.per;
          const at = l.flameAt || l.pos;
          const sc = l.lit ? (l.kind === 'beacon' ? 3.4 * Math.sqrt(l.power) : l.flame * Math.sqrt(l.power)) : 0;
          for (let i = 0; i < per; i++, k++) sys.o.setXYZW(k, at.x, l.lit && l.power > 0.02 ? at.y : -9999, at.z, sc);
        }
        sys.o.needsUpdate = true;
      }
    }
    this.crows.update(t);
    this.bats.update(t, env.night);
    // birds cast new shadows each frame; static ones are cached elsewhere
  }

  setFlash(flash) {
    if (!flash || flash.amount <= 0.01 || !flash.pos) { this.bolt.visible = false; return; }
    if (this.boltKey !== flash.id) {
      this.boltKey = flash.id;
      this.bolt.geometry.dispose();
      const from = V3(flash.pos.x + ((flash.id * 73) % 120) - 60, 760, flash.pos.z + ((flash.id * 37) % 120) - 60);
      this.bolt.geometry = boltGeometry(flash.id, from, flash.pos);
    }
    this.bolt.visible = true;
    this.boltU.uFlash.value = flash.amount;
  }

  prepare(pipe, frame) {
    const c = this.common, env = frame.env;
    c.uLinDepth.value = pipe.targets.linDepth.texture;
    c.uRes.value.set(pipe.W, pipe.H);
    c.uFogCol.value.copy(env.fog); c.uFogDensity.value = env.fogDensity;
    c.uCamPos.value.copy(frame.camera.position);
    const amb = env.ambUp.clone().add(env.ambSide);
    const flashK = frame.flash ? frame.flash.amount : 0;
    this.ashU.uAmount.value = clamp(0.07 + env.ash * 0.93, 0, 1) * (1 - env.rain * 0.95);
    this.ashU.uAshCol.value.copy(amb).multiplyScalar(0.55).add(env.lightColor.clone().multiplyScalar(0.035)).add(rgb(0.012, 0.011, 0.011));
    this.ashU.uGlowFrac.value = 0.025 + env.ash * 0.03;
    this.rainU.uAmount.value = env.rain;
    this.rainU.uRainCol.value.copy(amb).multiplyScalar(0.85).add(env.horSun.clone().multiplyScalar(0.07)).add(rgb(0.015, 0.018, 0.024)).add(rgb(0.55, 0.65, 0.95).multiplyScalar(flashK * 0.8));
    this.splashU.uAmount.value = env.rain * 0.85;
    this.splashU.uGroundY.value = frame.groundY ?? 0;
    this.smokeCol.value.copy(amb).multiplyScalar(0.17).add(rgb(0.006, 0.005, 0.005));
    this.waterLit.value.copy(env.ambUp).multiplyScalar(1.35).add(env.lightColor.clone().multiplyScalar(0.16)).add(rgb(0.55, 0.65, 0.95).multiplyScalar(flashK * 0.6));
    this.leafLight.value.copy(amb).multiplyScalar(1.1).add(env.lightColor.clone().multiplyScalar(0.28));
  }
}
