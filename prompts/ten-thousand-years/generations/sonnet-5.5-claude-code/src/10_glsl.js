// ------------------------------------------------------------------ tiling noise texture (seeded)
function makeNoiseTexture(size = 512) {
  const data = new Uint8Array(size * size * 4);
  const channels = [
    { base: 8, oct: 5, seed: 11 },
    { base: 8, oct: 5, seed: 23 },
    { base: 16, oct: 4, seed: 37 },
    { base: 32, oct: 3, seed: 53 },
  ];
  channels.forEach((ch, c) => {
    const acc = new Float32Array(size * size);
    let amp = 0.5, norm = 0, n = ch.base;
    for (let o = 0; o < ch.oct; o++) {
      const rnd = makeRng(ch.seed * 100 + o);
      const lat = new Float32Array(n * n);
      for (let i = 0; i < lat.length; i++) lat[i] = rnd();
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * n, yi = Math.floor(fy), v = fy - yi, sv = v * v * (3 - 2 * v);
        const y0 = (yi % n) * n, y1 = ((yi + 1) % n) * n;
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * n, xi = Math.floor(fx), u = fx - xi, su = u * u * (3 - 2 * u);
          const x0 = xi % n, x1 = (xi + 1) % n;
          const a = lat[y0 + x0] + (lat[y0 + x1] - lat[y0 + x0]) * su;
          const b = lat[y1 + x0] + (lat[y1 + x1] - lat[y1 + x0]) * su;
          acc[y * size + x] += (a + (b - a) * sv) * amp;
        }
      }
      norm += amp; amp *= 0.55; n *= 2;
    }
    for (let i = 0; i < size * size; i++) {
      // stretch contrast a little so thresholds are usable
      const v = (acc[i] / norm - 0.5) * 1.45 + 0.5;
      data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(v * 255)));
    }
  });
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// ------------------------------------------------------------------ shared uniforms
const G = {
  uTime: { value: 0 },
  uSunDir: { value: SUN_DIR.clone() },
  uSunCol: { value: V3(5.4, 3.15, 1.45) },
  uSkyAmb: { value: V3(0.50, 0.58, 0.88) },
  uGndAmb: { value: V3(0.34, 0.23, 0.15) },
  uNoise: { value: null },
  uShadow0: { value: null },
  uShadow1: { value: null },
  uShadowMat0: { value: new THREE.Matrix4() },
  uShadowMat1: { value: new THREE.Matrix4() },
  uSmog: { value: 0 },
  uSmogCol: { value: V3(0.40, 0.27, 0.19) },
  uFogDensity: { value: 0.00072 },
  uClipY: { value: -1000 },
  uSeason: { value: new THREE.Vector4(0, 0, 0, 0) },
  uCamPos: { value: V3() },
  uLit: { value: 0 },
  uRuin: { value: 0 },
  uEnv: { value: null },
  uEnvCenter: { value: V3(-8, 24, -262) },
  uUseEnv: { value: 0 },
  uDepth: { value: null },
  uRes: { value: new THREE.Vector2(OUT_W, OUT_H) },
  uNearFar: { value: new THREE.Vector2(2, 16000) },
  uPx: { value: 0.0005 }, // world size of one output pixel at distance 1
};

const GLSL_COMMON = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2DShadow;

uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyAmb;
uniform vec3 uGndAmb;
uniform sampler2D uNoise;
uniform float uSmog;
uniform vec3 uSmogCol;
uniform float uFogDensity;
uniform float uClipY;
uniform vec4 uSeason;
uniform vec3 uCamPos;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec4 nz(vec2 uv) { return texture(uNoise, uv); }
// cheap 3d noise from the 2d texture
float noise3(vec3 p) {
  float a = texture(uNoise, p.xy * 0.031 + p.z * vec2(0.0172, 0.0113)).b;
  float b = texture(uNoise, p.zy * 0.027 + p.x * vec2(0.0091, 0.0147) + 0.37).a;
  return 0.5 * (a + b);
}

vec3 hazeColor(vec3 d) {
  vec2 sx = normalize(uSunDir.xz);
  float az = max(dot(normalize(d.xz + vec2(1e-5)), sx), 0.0);
  float a3 = az * az * az;
  vec3 col = mix(vec3(0.40, 0.47, 0.72), vec3(1.30, 0.72, 0.34), a3 * a3);
  col = mix(col, vec3(0.82, 0.56, 0.50), a3 * (1.0 - a3) * 1.6);
  col = mix(col, uSmogCol * (0.75 + 1.1 * a3), uSmog * 0.7);
  return col;
}
float hazeAmount(vec3 ro, vec3 p) {
  vec3 dv = p - ro;
  float dist = length(dv);
  float H = 55.0;
  float y0 = max(ro.y, 0.0) / H, y1 = max(p.y, 0.0) / H;
  float integ = abs(y1 - y0) < 0.01 ? exp(-y0) : (exp(-y0) - exp(-y1)) / (y1 - y0);
  float low = uFogDensity * (1.0 + 1.3 * uSmog) * max(dist - 60.0, 0.0) * integ;
  float far = 0.00014 * max(dist - 300.0, 0.0);
  return 1.0 - exp(-(low + far));
}
vec3 applyHaze(vec3 col, vec3 p) {
  vec3 d = normalize(p - uCamPos);
  return mix(col, hazeColor(d), hazeAmount(uCamPos, p));
}

vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.0);
  vec2 sx = normalize(uSunDir.xz);
  float az = max(dot(normalize(d.xz + vec2(1e-5)), sx), 0.0);
  float a2 = az * az, a4 = a2 * a2;
  vec3 hor = mix(vec3(0.66, 0.52, 0.64), vec3(1.55, 0.86, 0.38), a4);
  hor = mix(hor, vec3(1.08, 0.66, 0.50), a2 * (1.0 - a2) * 2.0);
  vec3 mid = mix(vec3(0.30, 0.42, 0.74), vec3(0.92, 0.66, 0.50), a4);
  vec3 zen = vec3(0.075, 0.155, 0.40);
  vec3 col = mix(hor, mid, smoothstep(0.0, 0.115, h));
  col = mix(col, zen, smoothstep(0.085, 0.55, h));
  float s = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(s, 14.0) * 0.065 + pow(s, 110.0) * 0.22 + pow(s, 1400.0) * 1.1);
  col += uSunCol * 5.0 * smoothstep(0.99984, 0.99993, s);
  col = mix(col, uSmogCol * (0.9 + 0.9 * a2), uSmog * 0.7 * (1.0 - smoothstep(0.0, 0.3, h)));
  return col;
}

float cloudField(vec2 uv) {
  return texture(uNoise, uv * 0.55).r * 0.62
       + texture(uNoise, uv * 1.7 + vec2(0.13, 0.57)).g * 0.27
       + texture(uNoise, uv * 5.1 + vec2(0.71, 0.29)).b * 0.11;
}
vec3 skyWithClouds(vec3 d) {
  vec3 col = skyBase(d);
  float h = d.y;
  if (h < -0.02) return col;
  vec2 sx = normalize(uSunDir.xz);
  float azc = max(dot(normalize(d.xz + vec2(1e-5)), sx), 0.0);
  float a2 = azc * azc;
  float s = max(dot(d, uSunDir), 0.0);
  float az = atan(d.x, -d.z);
  float vy = 1.0 / (max(h, 0.0) + 0.09);
  // cumulus streaming left to right, fast
  vec2 uv = vec2(az * vy * 0.17 - uTime * 0.085, vy * 0.23);
  float warp = texture(uNoise, uv * 0.8 + vec2(uTime * 0.012, 0.0)).g - 0.5;
  uv += vec2(warp * 0.12, warp * 0.07);
  float n = cloudField(uv);
  float cov = smoothstep(0.505, 0.66, n);
  float n2 = cloudField(uv + vec2(-0.045, 0.05));
  float lit = sat((n - n2) * 5.5 + 0.42);
  vec3 dark = mix(vec3(0.30, 0.25, 0.40), vec3(0.66, 0.36, 0.30), a2);
  vec3 bright = mix(vec3(1.15, 0.80, 0.70), vec3(2.35, 1.40, 0.68), a2);
  vec3 cc = mix(dark, bright, lit);
  cc += uSunCol * pow(s, 10.0) * (1.0 - cov) * 0.35;
  cc = mix(cc, uSmogCol * 1.2, uSmog * 0.65);
  float fade = smoothstep(0.004, 0.05, h);
  col = mix(col, cc, cov * fade * 0.93);
  // high thin streaks
  vec2 uc = vec2(az * vy * 0.07 - uTime * 0.034, vy * 0.62 + az * 0.35);
  float c2 = texture(uNoise, uc * vec2(0.5, 1.3)).g * 0.65 + texture(uNoise, uc * vec2(1.4, 4.0)).b * 0.35;
  float ci = smoothstep(0.54, 0.8, c2) * smoothstep(0.03, 0.11, h) * (1.0 - cov);
  col = mix(col, mix(vec3(1.05, 0.74, 0.74), vec3(1.9, 1.15, 0.6), a2), ci * 0.55 * (1.0 - uSmog * 0.8));
  return col;
}
`;

// lighting (only for surface shaders)
const GLSL_LIGHT = /* glsl */`
uniform highp sampler2DShadow uShadow0;
uniform highp sampler2DShadow uShadow1;
uniform mat4 uShadowMat0;
uniform mat4 uShadowMat1;

float cloudCover(vec2 xz) {
  vec2 q = vec2(dot(xz, vec2(0.80, 0.60)), dot(xz, vec2(-0.60, 0.80)));
  vec2 uv = q * vec2(1.0 / 760.0, 1.0 / 520.0) + vec2(-uTime * 0.058, uTime * 0.011);
  float n = textureLod(uNoise, uv * 0.6, 1.0).r * 0.72 + textureLod(uNoise, uv * 1.9 + vec2(0.31, 0.77), 1.0).g * 0.28;
  return smoothstep(0.50, 0.64, n);
}
float pcf(highp sampler2DShadow map, vec3 c, float texel) {
  float s = texture(map, c) * 0.28;
  s += texture(map, vec3(c.xy + vec2(-1.2, -0.5) * texel, c.z)) * 0.18;
  s += texture(map, vec3(c.xy + vec2(1.2, 0.5) * texel, c.z)) * 0.18;
  s += texture(map, vec3(c.xy + vec2(0.5, -1.2) * texel, c.z)) * 0.18;
  s += texture(map, vec3(c.xy + vec2(-0.5, 1.2) * texel, c.z)) * 0.18;
  return s;
}
float sunShadow(vec3 wp, vec3 n) {
  vec3 a = (uShadowMat0 * vec4(wp + n * 0.35 + uSunDir * 0.5, 1.0)).xyz;
  if (a.x > 0.002 && a.x < 0.998 && a.y > 0.002 && a.y < 0.998 && a.z < 1.0)
    return pcf(uShadow0, a, 1.1 / 4096.0);
  vec3 b = (uShadowMat1 * vec4(wp + n * 2.0 + uSunDir * 2.5, 1.0)).xyz;
  if (b.x > 0.002 && b.x < 0.998 && b.y > 0.002 && b.y < 0.998 && b.z < 1.0)
    return pcf(uShadow1, b, 1.1 / 4096.0);
  return 1.0;
}
vec3 hemiAmbient(vec3 n) {
  vec3 amb = mix(uGndAmb, uSkyAmb, sat(n.y * 0.5 + 0.5));
  vec2 sx = normalize(uSunDir.xz);
  amb += uSunCol * 0.035 * max(dot(n.xz, sx), 0.0);
  return amb * (1.0 - 0.18 * uSmog);
}
vec3 litSurface(vec3 albedo, vec3 n, vec3 wp, vec3 v, float rough, float spec, float ao, float trans, float wrap, float shadow) {
  float cl = cloudCover(wp.xz);
  float vis = shadow * (1.0 - 0.72 * cl) * (1.0 - 0.28 * uSmog);
  float ndl = sat((dot(n, uSunDir) + wrap) / (1.0 + wrap));
  vec3 col = albedo * (uSunCol * ndl * vis + hemiAmbient(n) * ao * (1.0 - 0.25 * cl));
  float back = max(dot(-v, uSunDir), 0.0);
  float ndv = sat(dot(n, v));
  float rim = pow(1.0 - ndv, 3.0) * smoothstep(0.25, 0.95, back) * sat(dot(n, uSunDir) * 0.6 + 0.55);
  col += uSunCol * rim * vis * 0.20 * (albedo * 1.6 + 0.07);
  col += albedo * uSunCol * back * back * back * trans * vis * 0.55;
  if (spec > 0.0) {
    vec3 hh = normalize(v + uSunDir);
    float ndh = max(dot(n, hh), 0.0);
    float m = max(rough * rough, 0.01); float m2 = m * m;
    float d = ndh * ndh * (m2 - 1.0) + 1.0;
    float D = m2 / (3.14159 * d * d + 1e-6);
    float F = 0.04 + 0.96 * pow(1.0 - max(dot(v, hh), 0.0), 5.0);
    col += uSunCol * min(D * F, 8.0) * spec * sat(dot(n, uSunDir) * 4.0) * vis * 0.3;
  }
  return col;
}
`;

// transparent effects are drawn after the atmosphere pass and test depth by hand
const GLSL_DEPTH = /* glsl */`
uniform sampler2D uDepth;
uniform vec2 uRes;
uniform vec2 uNearFar;
float linearZ(float d) {
  float n = uNearFar.x, f = uNearFar.y;
  return (2.0 * n * f) / (f + n - (d * 2.0 - 1.0) * (f - n));
}
float softDepth(float range) {
  float scene = linearZ(texture(uDepth, gl_FragCoord.xy / uRes).r);
  return clamp((scene - linearZ(gl_FragCoord.z)) / range + 0.35, 0.0, 1.0);
}
`;

// Every scene material writes a bounded, non-negative colour: one stray multisample (a varying
// extrapolated past a sliver triangle) would otherwise survive the resolve as a square speck.
function shaderMat(opts) {
  const fragmentShader = opts.fragmentShader.replace(/void\s+main\s*\(\s*\)/, 'void mainBody()')
    + `
void main(){ mainBody(); gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 60.0); }`;
  const m = new THREE.ShaderMaterial({ ...opts, fragmentShader });
  return m;
}
