// Pure deterministic noise, fBM, ridged noise, and shared GLSL caustic/ripple chunks
// for Zone 1: Coral Reef Canyon. Zero external dependencies.

export function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function noise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fz = fade(z - iz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fz) * 2 - 1;
}

export function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);
  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);
  const nx00 = lerp(n000, n100, fx);
  const nx10 = lerp(n010, n110, fx);
  const nx01 = lerp(n001, n101, fx);
  const nx11 = lerp(n011, n111, fx);
  return lerp(lerp(nx00, nx10, fy), lerp(nx01, nx11, fy), fz) * 2 - 1;
}

export function fbm2(x, z, octaves = 4, lacunarity = 2.04, gain = 0.5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, z * freq);
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / Math.max(1e-6, norm);
}

export function fbm3(x, y, z, octaves = 3, lacunarity = 2.05, gain = 0.5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / Math.max(1e-6, norm);
}

export function ridged2(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const v = 1 - Math.abs(noise2(x * freq, z * freq));
    sum += amp * v * v;
    norm += amp;
    freq *= 2.11;
    amp *= 0.48;
  }
  return sum / Math.max(1e-6, norm);
}

// Fast shared GLSL snippet for procedural underwater caustics, value noise & sand ripples.
// Designed to compile cleanly inside Three.js r180 WebGL2 / WebGL1 fragment shaders.
export const GLSL_REEF_COMMON = /* glsl */ `
float crHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float crNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = crHash21(i);
  float b = crHash21(i + vec2(1.0, 0.0));
  float c = crHash21(i + vec2(0.0, 1.0));
  float d = crHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float crFbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * crNoise2(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

// Fast hash22 for crisp cellular Voronoi caustic ridges
vec2 crHash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

// Smooth animated Voronoi edge distance -> razor-crisp sunlit caustic net veins!
float crVoronoiCaustic(vec2 p, float t) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 rnd = crHash22(n + g);
      vec2 pt = g + 0.5 + 0.42 * sin(t + 6.28318 * rnd) - f;
      float d = dot(pt, pt);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  // Distance to cell boundary: 0 right on the sparkling caustic filament!
  float edge = sqrt(max(d2, 0.0)) - sqrt(max(d1, 0.0));
  return smoothstep(0.26, 0.0, edge);
}

// Two-scale RGB-chromatically-shifted underwater caustic projection with triplanar blend (zero cliff stretching!)
vec3 crCaustics(vec3 worldPos, vec3 worldNormal, float t) {
  vec2 driftA = vec2(t * 0.22, -t * 0.16);
  vec2 driftB = vec2(-t * 0.17, t * 0.24);

  // Planar top-down sun projection for sand, shelves, and arch crests
  vec2 projTop = worldPos.xz * 0.13 + vec2(worldPos.y * 0.05, -worldPos.y * 0.04);
  float warp = (crNoise2(projTop * 0.65 + driftA * 0.35) - 0.5) * 0.92;
  float warp2 = (crNoise2(projTop * 1.15 - driftB * 0.45 + 7.3) - 0.5) * 0.55;
  vec2 pA = projTop + driftA + vec2(warp, -warp * 0.72);
  vec2 pB = projTop * 1.55 + driftB + vec2(-warp2, warp2 * 0.8);

  float rA = crVoronoiCaustic(pA + vec2(0.032, 0.0), t * 1.15);
  float gA = crVoronoiCaustic(pA, t * 1.15);
  float bA = crVoronoiCaustic(pA - vec2(0.032, 0.015), t * 1.15);
  float netB = crVoronoiCaustic(pB, t * 1.52 + 2.1);

  vec3 topWeb = vec3(rA, gA, bA) * 0.76 + vec3(netB * 0.72, netB * 0.96, netB * 1.12) * 0.50;
  float sparkle = pow(clamp(gA * netB, 0.0, 1.0), 0.75) * 1.25;
  topWeb += vec3(0.95, 1.05, 1.0) * sparkle;

  // Oblique wall projection using horizontal arc + vertical depth so steep canyon cliffs NEVER stretch!
  vec2 projSide = vec2((worldPos.x + worldPos.z) * 0.095, worldPos.y * 0.145);
  float sw = (crNoise2(projSide * 0.8 + driftA * 0.3) - 0.5) * 0.78;
  float sNet = crVoronoiCaustic(projSide + driftA * 0.7 + vec2(sw, -sw * 0.5), t * 1.25);
  vec3 sideWeb = vec3(sNet * 0.56, sNet * 0.95, sNet * 1.08) * 0.52;

  float upBlend = smoothstep(0.28, 0.78, abs(worldNormal.y));
  vec3 web = mix(sideWeb, topWeb, upBlend);

  float sunFace = smoothstep(-0.35, 0.55, worldNormal.y + worldNormal.x * 0.25);
  float depth = max(0.0, -worldPos.y);
  float depthFade = exp(-depth * 0.0102) * smoothstep(148.0, 48.0, depth);
  return clamp(web, 0.0, 2.0) * sunFace * depthFade;
}

// Crisp dual-scale wave-sculpted tropical calcareous sand ripples
vec2 crSandRipples(vec2 xz, float t) {
  float warp = crNoise2(xz * 0.14) * 2.2 + crNoise2(xz * 0.38 + 9.2) * 0.6;
  float ph1 = (xz.x * 1.75 + xz.y * 0.42) + warp + sin(t * 0.32) * 0.08;
  float ph2 = (xz.x * 0.85 - xz.y * 1.35) * 1.15 + warp * 0.75;
  float r1 = sin(ph1);
  float r2 = sin(ph2) * 0.32;
  float ridge = 0.5 + 0.5 * (r1 * 0.82 + r2 * 0.36);
  // Crisp sandy crest & deeper rippled trough
  float sharp = pow(clamp(ridge, 0.0, 1.0), 1.9);
  float deriv = cos(ph1) * 0.88 + cos(ph2) * 0.28;
  return vec2(sharp, deriv);
}
`;
