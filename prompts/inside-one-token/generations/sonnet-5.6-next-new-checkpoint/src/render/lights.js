// GLSL shared by surface lighting, reflections and the haze march: where the city's light
// comes from. Token shafts are analytic line lights (their strength is the residual stream
// itself); beams, neurons, spires and intake threads come from two irradiance volumes;
// the neuron forests add crisp pools of light from floor maps; words and the brightest
// neurons are point lights; above everything a faint pre-dawn sky.

export const SKY = /* glsl */`
uniform vec3 uSkyZenith, uSkyHorizon, uDawn;
uniform vec2 uDawnDir;
vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uSkyHorizon, uSkyZenith, pow(h, 0.42));
  float sunward = max(dot(normalize(d.xz + 1e-5), uDawnDir), 0.0);
  c += uDawn * (pow(sunward, 2.0) * 0.82 + 0.18) * exp(-h * 15.0) * 1.25;
  c += vec3(0.0035, 0.0105, 0.0185) * exp(-h * 4.5);                  // cool air above the glow
  // a thin brighter seam where the sun will come up
  c += uDawn * vec3(1.5, 0.95, 0.65) * pow(sunward, 5.0) * exp(-h * 38.0);
  c *= d.y < 0.0 ? mix(1.0, 0.3, smoothstep(0.0, 0.12, -d.y)) : 1.0;
  return c;
}
`;

export const SKY_DETAIL = /* glsl */`
vec3 skyFull(vec3 d) {
  vec3 c = skyBase(d);
  if (d.y > 0.004) {
    // thin high cloud, just catching the first light
    vec2 q = d.xz / (d.y + 0.12) * 1.35;
    float f = 0.0, a = 0.55;
    vec2 p = q * vec2(0.55, 1.7);
    for (int i = 0; i < 5; i++) { f += a * vnoise(p); p = mat2(1.7, 1.15, -1.15, 1.7) * p + 3.1; a *= 0.52; }
    float cloud = smoothstep(0.52, 0.86, f) * smoothstep(0.004, 0.1, d.y);
    float sunward = max(dot(normalize(d.xz + 1e-5), uDawnDir), 0.0);
    c = mix(c, c * 0.72 + uDawn * 0.42 * pow(sunward, 2.0) + vec3(0.002, 0.0025, 0.0035), cloud * 0.8);
    // a few last stars
    vec2 sp = vec2(atan(d.z, d.x) * 620.0, d.y * 900.0);
    vec2 cell = floor(sp);
    float r = hash12(cell);
    if (r > 0.9975) {
      vec2 o = hash22(cell + 7.0) - 0.5;
      float s = max(0.0, 1.0 - length(fract(sp) - 0.5 - o * 0.5) * 2.6);
      c += vec3(0.75, 0.82, 1.0) * s * s * (r - 0.9975) * 36.0 * smoothstep(0.1, 0.45, d.y) * (1.0 - cloud);
    }
  }
  return c;
}
`;

export const EMITTERS = /* glsl */`
uniform sampler2D uTowers, uTowerLight, uClusters;
uniform sampler3D uVolG, uVolF;
uniform vec3 uVolGMin, uVolGSize, uVolFMin, uVolFSize;
uniform float uTowerCount, uClusterCount, uTowerX0, uTowerDX, uShaftGain, uVolGain;

vec4 volSample(vec3 p) {
  vec3 g = (p - uVolGMin) / uVolGSize;
  vec4 v = vec4(0.0);
  if (all(greaterThan(g, vec3(0.0))) && all(lessThan(g, vec3(1.0)))) v = textureLod(uVolG, g, 0.0);
  vec3 f = (p - uVolFMin) / uVolFSize;
  if (all(greaterThan(f, vec3(0.0))) && all(lessThan(f, vec3(1.0)))) {
    vec3 e = min(f, 1.0 - f) * vec3(10.0, 14.0, 10.0);
    float w = clamp(min(e.x, min(e.y, e.z)), 0.0, 1.0);
    v = mix(v, textureLod(uVolF, f, 0.0), w);
  }
  return v * uVolGain;
}

// radiance per metre of the shaft j in 80 m segment s (0..15)
vec3 shaftSeg(int j, int s) { return texelFetch(uTowerLight, ivec2(s, j), 0).rgb; }
vec3 shaftSum(int j, int a, int b) {    // sum over segments a..b inclusive
  vec3 hi = texelFetch(uTowerLight, ivec2(16 + b, j), 0).rgb;
  vec3 lo = a > 0 ? texelFetch(uTowerLight, ivec2(15 + a, j), 0).rgb : vec3(0.0);
  return hi - lo;
}
int towerIndex(float x) {
  return int(clamp(floor((x - uTowerX0) / uTowerDX + 0.5), 0.0, uTowerCount - 1.0));
}

// irradiance (per unit radiant power per metre) from a vertical segment at 'axis'
float lineE(vec3 P, vec3 N, vec2 axis, float y1, float y2, float rMin) {
  vec2 rp = axis - P.xz;
  float rho2 = max(dot(rp, rp), rMin * rMin);
  float h1 = y1 - P.y, h2 = y2 - P.y;
  float r1 = sqrt(rho2 + h1 * h1), r2 = sqrt(rho2 + h2 * h2);
  float a = dot(N.xz, rp) / rho2 * (h2 / r2 - h1 / r1);
  float b = N.y * (1.0 / r1 - 1.0 / r2);
  return max(a + b, 0.0) * 0.0795775;
}

// how much of a shaft's 15 m wide bundle of light the four corner columns hide
float columnVis(vec3 P, vec4 tw) {
  float c = cos(tw.w), s = sin(tw.w);
  vec2 d = P.xz - tw.xy;
  vec2 q = vec2(c * d.x - s * d.y, s * d.x + c * d.y) / tw.z;
  float qq = dot(q, q);
  if (qq < 150.0 || qq > 90000.0) return 1.0;
  float occ = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 col = vec2((i & 1) == 0 ? -10.9 : 10.9, i < 2 ? -10.9 : 10.9);
    if (dot(q - col, q - col) < 3.4) continue;
    float u = clamp(dot(col, q) / qq, 0.0, 1.0);
    float h = length(col - q * u);
    float w = 6.5 * (1.0 - u) + 0.05;
    float ov = max(0.0, min(1.3, h + w) - max(-1.3, h - w));
    occ += ov / (2.0 * w) * step(0.03, u) * step(u, 0.995);
  }
  return 1.0 - min(occ, 0.92);
}
`;

export const BRDF = /* glsl */`
#define PI 3.14159265
float D_GGX(float NoH, float a) { float a2 = a * a; float d = NoH * NoH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float V_Smith(float NoV, float NoL, float a) { float k = a * 0.5; return 0.25 / ((NoV * (1.0 - k) + k) * (NoL * (1.0 - k) + k) + 1e-4); }
vec3 F_Schlick(vec3 F0, float u) { float f = pow(clamp(1.0 - u, 0.0, 1.0), 5.0); return F0 + (1.0 - F0) * f; }
vec3 envBRDF(vec3 F0, float rough, float NoV) {
  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a004 = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
  vec2 AB = vec2(-1.04, 1.04) * a004 + r.zw;
  return F0 * AB.x + AB.y;
}
`;

// a forest's neurons come up as the token reaches them (steady when exploring)
export const FIRE = /* glsl */`
uniform float uForestFire[8];
float forestFire(int layer, float time) {
  float d = time - uForestFire[layer];
  return 0.3 + 0.7 * smoothstep(-0.3, 0.15, d) + 1.1 * exp(-max(d, 0.0) * 2.0) * smoothstep(-0.12, 0.0, d);
}
`;
