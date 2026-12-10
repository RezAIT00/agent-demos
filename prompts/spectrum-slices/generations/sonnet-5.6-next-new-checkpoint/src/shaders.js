// ───────────────────────── shared GLSL: sky, band light, shadows, materials ─────────────────────────
const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(1, 0.2, 0) },
  uKeyDir: { value: new THREE.Vector3(0, 0.2, 1) },
  uBandTex: { value: null },
  uAtlas: { value: null },
  uNoise: { value: null },
  uShadow0: { value: null }, uShadow1: { value: null }, uShadow2: { value: null },
  uShadowMat: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
  uShadowTexel: { value: new THREE.Vector3(0.1, 0.3, 1.2) },
  uEdgeAz: { value: new Float32Array(EDGE_AZ) },
  uLandKey: { value: [] },
  uLandFill: { value: [] },
  uCombineV: { value: 4860 },
  uSeed: { value: 0 },
  uHaze: { value: 1 / 60000 },
};
// per-land key light: x intensity, y share of white in the key, z skylight fill strength
const LAND_KEY = [
  [3.15, 0.31, 1.45], // red
  [3.5, 0.13, 1.05], // orange
  [3.1, 0.22, 1.05], // yellow
  [3.1, 0.46, 1.00], // green
  [3.1, 0.42, 1.05], // blue
  [1.65, 0.03, 0.95], // indigo: permanent twilight
  [3.2, 0.48, 1.05], // violet
];
const LAND_FILL = [
  [0.20, 0.34, 0.66], [0.24, 0.40, 0.70], [0.30, 0.46, 0.76], [0.28, 0.46, 0.66],
  [0.34, 0.54, 0.78], [0.12, 0.12, 0.52], [0.34, 0.36, 0.66],
];
U.uLandKey.value = LAND_KEY.map((k) => new THREE.Vector4(k[0], k[1], k[2], 0));
U.uLandFill.value = LAND_FILL.map((k) => new THREE.Vector3(...k));

const GLSL_COMMON = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2DShadow;
precision highp sampler3D;
#define PI 3.14159265359
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uKeyDir;
uniform sampler2D uBandTex;
uniform sampler2D uNoise;
uniform float uEdgeAz[8];
uniform vec4 uLandKey[7];
uniform vec3 uLandFill[7];
uniform float uSeed;
uniform float uHaze;

float sat(float x){ return clamp(x,0.0,1.0); }
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3=fract(p3*0.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }
vec4 noiseT(vec2 p){ return texture(uNoise,p); }
// layered sandstone: maroon, mauve, vermilion, ochre and cream beds stacked by height
vec3 sandstone(float y){
  float a = texture(uNoise, vec2(y * 0.0236, 0.41)).r, b = texture(uNoise, vec2(y * 0.071, 0.63)).g;
  float k = clamp((a - 0.5) * 2.9 + (b - 0.5) * 1.9 + 0.55, 0.0, 1.0) * 4.0;
  vec3 c = mix(vec3(0.17, 0.040, 0.040), vec3(0.28, 0.080, 0.170), smoothstep(0.25, 0.75, k));
  c = mix(c, vec3(0.50, 0.095, 0.022), smoothstep(1.15, 1.45, k));
  c = mix(c, vec3(0.70, 0.30, 0.045), smoothstep(2.2, 2.5, k));
  return mix(c, vec3(0.80, 0.58, 0.30), smoothstep(3.2, 3.5, k));
}

// deep morning sky above a sea of cloud
vec3 skyRadiance(vec3 d){
  float h = d.y;
  vec3 zen = vec3(0.004, 0.040, 0.30);
  vec3 mid = vec3(0.016, 0.17, 0.78);
  vec3 hor = vec3(0.24, 0.55, 1.02);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.11, h));
  c = mix(c, zen, smoothstep(0.1, 0.75, h));
  float s = max(dot(d, uSunDir), 0.0);
  vec2 dh = normalize(d.xz + vec2(1e-5)), sh = normalize(uSunDir.xz);
  float toward = max(dot(dh, sh), 0.0);
  float band = exp(-abs(h) * 13.0);
  c = mix(c, vec3(1.22, 0.74, 0.46), band * pow(toward, 4.0) * 0.75);
  c = mix(c, vec3(0.86, 0.56, 0.86), band * pow(1.0 - toward, 3.0) * 0.22);
  c += vec3(1.0, 0.60, 0.28) * pow(s, 7.0) * 0.30 + vec3(1.0, 0.80, 0.55) * pow(s, 90.0) * 0.9;
  if (h < 0.0) c = mix(c, vec3(0.50, 0.62, 0.84), sat(-h * 9.0));
  return c;
}

float azOf(vec3 p){ return atan(p.x, -p.z); }
// colour (rgb) and coverage (a) of the light leaving the prism, at world point p
vec4 bandAt(vec3 p){
  float r = max(length(p.xz), 1.0);
  float az = azOf(p);
  float u = az / ${LUT_AZ.toFixed(7)} * 0.5 + 0.5;
  float v = clamp(log(r / ${LUT_R0.toFixed(1)}) / ${Math.log(LUT_R1 / LUT_R0).toFixed(7)}, 0.0, 1.0);
  u = (clamp(u, 0.0, 1.0) * ${(LUT_W - 1).toFixed(1)} + 0.5) / ${LUT_W.toFixed(1)};
  v = (v * ${(LUT_H - 1).toFixed(1)} + 0.5) / ${LUT_H.toFixed(1)};
  vec4 c = textureLod(uBandTex, vec2(u, v), 0.0);
  if (abs(az) > ${LUT_AZ.toFixed(7)}) c.a = 0.0;
  return c;
}
void landParams(float az, out vec4 key, out vec3 fill){
  key = uLandKey[0]; fill = uLandFill[0];
  for (int i = 1; i < 7; i++) {
    float w = smoothstep(uEdgeAz[i] - 0.0047, uEdgeAz[i] + 0.0047, az);
    key = mix(key, uLandKey[i], w); fill = mix(fill, uLandFill[i], w);
  }
}
// the key light of a point: its own band of the spectrum
vec3 keyLight(vec3 p, out vec3 fill, out float amb){
  vec4 key; float az = azOf(p);
  landParams(az, key, fill);
  amb = key.z;
  vec4 b = bandAt(p);
  vec3 col = mix(b.rgb, vec3(1.0), key.y);
  return col * key.x * mix(0.35, 1.0, sat(b.a * 1.25));
}
`;

const GLSL_SHADOW = /* glsl */`
uniform sampler2DShadow uShadow0;
uniform sampler2DShadow uShadow1;
uniform sampler2DShadow uShadow2;
uniform mat4 uShadowMat[3];
uniform vec3 uShadowTexel;
const vec2 POIS[8] = vec2[8](vec2(-0.613,0.617),vec2(0.170,-0.040),vec2(-0.299,-0.742),vec2(0.690,0.457),
  vec2(0.457,-0.619),vec2(-0.804,-0.140),vec2(0.078,0.784),vec2(0.940,-0.119));
float pcf(sampler2DShadow m, vec3 c, float rad, mat2 R){
  float s = 0.0;
  for (int i = 0; i < 8; i++) s += texture(m, vec3(c.xy + R * POIS[i] * rad, c.z));
  return s / 8.0;
}
float shadowAt(vec3 wp, vec3 N, vec2 fc){
  float a = fract(ign(fc) + uSeed) * 6.2831853;
  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec3 p = wp + N * uShadowTexel.x * 1.6;
  vec3 c = (uShadowMat[0] * vec4(p, 1.0)).xyz;
  if (all(greaterThan(c.xy, vec2(0.02))) && all(lessThan(c.xy, vec2(0.98))) && c.z < 1.0)
    return pcf(uShadow0, vec3(c.xy, c.z - 0.00035), 1.8 / 2048.0, R);
  p = wp + N * uShadowTexel.y * 1.6;
  c = (uShadowMat[1] * vec4(p, 1.0)).xyz;
  if (all(greaterThan(c.xy, vec2(0.02))) && all(lessThan(c.xy, vec2(0.98))) && c.z < 1.0)
    return pcf(uShadow1, vec3(c.xy, c.z - 0.0006), 1.5 / 2048.0, R);
  p = wp + N * uShadowTexel.z * 1.6;
  c = (uShadowMat[2] * vec4(p, 1.0)).xyz;
  if (all(greaterThan(c.xy, vec2(0.0))) && all(lessThan(c.xy, vec2(1.0))) && c.z < 1.0)
    return pcf(uShadow2, vec3(c.xy, c.z - 0.001), 1.2 / 2048.0, R);
  return 1.0;
}
`;

const GLSL_LIGHT = /* glsl */`
struct Surf { vec3 albedo; vec3 N; float rough; float trans; float spec; float ao; vec3 emit; float wrap; };

vec3 shadeSurface(Surf s, vec3 wp, vec2 fc){
  vec3 V = normalize(cameraPosition - wp);
  vec3 fill; float amb;
  vec3 key = keyLight(wp, fill, amb);
  vec3 L = uKeyDir;
  float ndl = dot(s.N, L);
  float sh = shadowAt(wp, s.N, fc);
  float diffK = sat((ndl + s.wrap) / (1.0 + s.wrap));
  vec3 irr = key * diffK * sh;
  // skylight from above, white cloud bounce from below
  vec3 skyF = fill * (0.62 + 0.38 * s.N.y);
  skyF += vec3(0.34, 0.33, 0.40) * sat(0.5 - 0.5 * s.N.y) * 0.8;
  // light bounced off the lit ground, in the band's own colour
  skyF += key * 0.055 * (1.0 - 0.6 * sat(s.N.y));
  irr += skyF * amb * s.ao;
  vec3 col = s.albedo * irr;
  if (s.trans > 0.0) {
    float back = sat(-ndl) * 0.55 + pow(sat(dot(-V, L)), 3.0) * 0.9;
    col += s.albedo * (s.albedo + 0.25) * key * s.trans * back * mix(0.35, 1.0, sh);
  }
  float NoV = sat(abs(dot(s.N, V)) + 1e-3);
  if (s.spec > 0.0) {
    vec3 H = normalize(L + V);
    float a = max(s.rough * s.rough, 0.002);
    float NoH = sat(dot(s.N, H));
    float d = NoH * NoH * (a * a - 1.0) + 1.0;
    float D = a * a / (PI * d * d);
    float F = 0.04 + 0.96 * pow(1.0 - sat(dot(H, V)), 5.0);
    float NoL = sat(ndl);
    float k = a * 0.5;
    float G = NoL / (NoL * (1.0 - k) + k) * NoV / (NoV * (1.0 - k) + k);
    col += key * min(D * F * G / (4.0 * NoV + 1e-3), 6.0) * sh * s.spec;
    vec3 R = reflect(-V, s.N);
    float Fr = 0.04 + (max(1.0 - s.rough, 0.04) - 0.04) * pow(1.0 - NoV, 5.0);
    col += skyRadiance(normalize(vec3(R.x, abs(R.y), R.z))) * Fr * (1.0 - s.rough) * (1.0 - s.rough) * s.ao * s.spec;
  }
  return col + s.emit;
}
vec3 applyHaze(vec3 col, vec3 wp){
  vec3 d = wp - cameraPosition;
  float dist = length(d);
  float od = max(dist - 250.0, 0.0) * uHaze * (1.0 + 1.2 * exp(-max(wp.y, 0.0) / 60.0));
  float T = exp(-od);
  vec3 dir = d / dist;
  vec3 hz = skyRadiance(normalize(vec3(dir.x, 0.03, dir.z)));
  return col * T + hz * (1.0 - T);
}
vec3 bumpN(vec3 N, vec3 wp, float h){
  vec3 dx = dFdx(wp), dy = dFdy(wp);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  vec3 v = abs(det) * N - g;
  return dot(v, v) > 1e-24 ? normalize(v) : N;
}
float tri3(vec3 p, vec3 n, float s){
  vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
  return noiseT(p.zy * s).r * w.x + noiseT(p.xz * s).r * w.y + noiseT(p.xy * s).r * w.z;
}
`;

// ── the uber material used by every prop, plant, building and creature ──
const UBER_VERT = /* glsl */`
precision highp float;
in vec3 aColor;
in vec4 aData;
uniform float uTime;
uniform float uCombineV;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vColor;
out vec2 vUv;
flat out vec4 vData;
out vec3 vLocal;
flat out float vSeed;
void main(){
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix;
  #endif
  vec3 pos = position;
  #ifdef USE_INSTANCING
  {
    vec3 o = M[3].xyz;
    float r = length(o.xz);
    if (r > ${COMBINE.from.toFixed(1)} && r < uCombineV) {
      float cu = (atan(o.x, -o.z) - (${LANDS[YELLOW].azc.toFixed(8)})) * r;
      if (abs(cu - (${COMBINE.u.toFixed(2)})) < ${(COMBINE.width / 2).toFixed(2)}) pos.y *= 0.11;
    }
  }
  #endif
  vec4 wp = M * vec4(pos, 1.0);
  vSeed = fract(M[3].x * 0.1731 + M[3].z * 0.3117 + M[3].y * 0.0713);
  float sway = aData.w;
  if (sway > 0.0) {
    float ph = wp.x * 0.11 + wp.z * 0.13;
    wp.x += sway * (sin(uTime * 1.7 + ph) * 0.14 + sin(uTime * 3.3 + ph * 2.3) * 0.05);
    wp.z += sway * (cos(uTime * 1.35 + ph * 1.4) * 0.10);
  }
  vWorld = wp.xyz;
  vNormal = normalize(mat3(M) * normal);
  vColor = aColor;
  #ifdef USE_INSTANCING_COLOR
    vColor *= instanceColor;
  #endif
  vUv = uv;
  vData = aData;
  vLocal = position * length(M[0].xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const UBER_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
${GLSL_LIGHT}
uniform sampler2D uAtlas;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vColor;
in vec2 vUv;
flat in vec4 vData;
in vec3 vLocal;
flat in float vSeed;
out vec4 fragColor;
void main(){
  int mat = int(vData.x + 0.5);
  vec3 V = normalize(cameraPosition - vWorld);
  Surf s;
  s.albedo = vColor; s.rough = vData.y; s.trans = 0.0; s.spec = 1.0; s.ao = 1.0; s.emit = vec3(0.0); s.wrap = 0.0;
  vec3 N = normalize(vNormal + vec3(0.0, 1e-4, 0.0));
  vec2 fc = gl_FragCoord.xy;
  float dist = length(cameraPosition - vWorld);

  if (mat == ${M_FOLIAGE} || mat == ${M_FLOWER} || mat == ${M_CROWN}) {
    vec4 t = texture(uAtlas, vUv, -0.4);
    float thr = 0.5 + (fract(ign(fc) + uSeed * 7.13) - 0.5) * 0.35;
    if (t.a < thr) discard;
    s.albedo = vColor * t.rgb;
    s.trans = vData.z;
    s.wrap = 0.45;
    s.spec = (mat == ${M_FLOWER}) ? 0.15 : 0.35;
    // per-card normals are volumetric (set by the generator); never flip them
    s.ao = clamp(0.55 + 0.45 * vData.y, 0.4, 1.0);
    s.rough = 0.55;
    // cards seen edge-on fade out instead of showing as slivers
    vec3 fn = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (mat == ${M_FOLIAGE} && abs(dot(fn, V)) < 0.12 + 0.1 * fract(ign(fc.yx) + uSeed)) discard;
  } else {
    if (!gl_FrontFacing) N = -N;
    if (mat == ${M_BARK}) {
      float n = noiseT(vec2(vUv.x * 3.0, vLocal.y * 0.12)).r;
      s.albedo *= 0.65 + 0.7 * n;
      N = bumpN(N, vWorld, n * 0.12);
      s.rough = 0.9; s.spec = 0.2;
    } else if (mat == ${M_ROCK}) {
      float y = vWorld.y + 2.2 * (noiseT(vWorld.xz * 0.013).r - 0.5) * 2.0;
      float l1 = noiseT(vec2(y * 0.043, 0.31)).r, l2 = noiseT(vec2(y * 0.19, 0.77)).g;
      vec3 c = s.albedo * (0.62 + 0.85 * l1);
      c = mix(c, c * vec3(1.35, 1.05, 0.8), smoothstep(0.55, 0.75, l2));
      c = mix(c, c * vec3(0.55, 0.45, 0.5), smoothstep(0.35, 0.22, l2));
      float g = tri3(vWorld, N, 0.21), g2 = tri3(vWorld, N, 0.93), g3 = tri3(vWorld, N, 3.9);
      float l3 = noiseT(vec2(y * 0.73, 0.13)).r;
      c *= 0.66 + 0.68 * l3;
      c = mix(c, vec3(0.52, 0.34, 0.21), smoothstep(0.64, 0.74, noiseT(vec2(y * 0.115, 0.52)).r) * 0.7);
      float steep = smoothstep(0.85, 0.35, abs(N.y));
      float varnish = smoothstep(0.55, 0.78, noiseT(vec2((vWorld.x + vWorld.z) * 0.17, vWorld.y * 0.015)).r);
      c = mix(c, c * vec3(0.32, 0.24, 0.30), varnish * 0.85 * steep);
      float crack = smoothstep(0.045, 0.0, abs(noiseT(vec2((vWorld.x - vWorld.z) * 0.24 + g * 0.2, vWorld.y * 0.055)).g - 0.5));
      c *= 1.0 - 0.5 * crack * steep;
      c *= 0.62 + 0.42 * g + 0.28 * g2 + 0.2 * g3;
      if (azOf(vWorld) < uEdgeAz[1]) {
        // hoodoos and arches carry the same beds as the canyon walls
        c = sandstone(y) * (0.78 + 0.44 * l3);
        c = mix(c, c * vec3(0.45, 0.34, 0.42), varnish * 0.6 * steep);
        c *= (1.0 - 0.28 * crack * steep) * (0.70 + 0.36 * g + 0.2 * g2 + 0.12 * g3);
      }
      s.albedo = c;
      N = bumpN(N, vWorld, g * 0.9 + g2 * 0.26 + g3 * 0.045 + l3 * 0.16 - crack * 0.07);
      s.rough = 0.92; s.spec = 0.12;
    } else if (mat == ${M_STONE}) {
      float row = floor(vWorld.y / 0.55);
      float along = (vWorld.x * N.z - vWorld.z * N.x) / 1.1 + row * 0.5 + hash12(vec2(row, 3.0)) * 0.4;
      float mortar = max(smoothstep(0.42, 0.5, abs(fract(vWorld.y / 0.55) - 0.5)), smoothstep(0.455, 0.5, abs(fract(along) - 0.5)));
      if (abs(N.y) > 0.7) mortar = 0.0;
      float bl = hash12(vec2(floor(along), row));
      float g = tri3(vWorld, N, 0.35);
      s.albedo *= (0.78 + 0.34 * bl) * (0.75 + 0.5 * g);
      s.albedo = mix(s.albedo, s.albedo * 0.55, mortar * sat(1.4 - dist / 160.0));
      float moss = smoothstep(0.52, 0.72, tri3(vWorld + 31.0, N, 0.09)) * vData.z;
      s.albedo = mix(s.albedo, vec3(0.045, 0.11, 0.015) * (0.6 + g), moss);
      N = bumpN(N, vWorld, g * 0.16 - mortar * 0.05);
      s.rough = 0.88; s.spec = 0.15;
    } else if (mat == ${M_WOOD}) {
      float plank = fract(vLocal.y / 0.32);
      float n = noiseT(vec2((vLocal.x + vLocal.z) * 0.09, vLocal.y * 1.4)).r;
      s.albedo *= 0.72 + 0.55 * n;
      s.albedo *= 1.0 - 0.4 * smoothstep(0.42, 0.5, abs(plank - 0.5)) * sat(1.3 - dist / 120.0);
      s.rough = 0.72; s.spec = 0.35;
    } else if (mat == ${M_PLASTER}) {
      float g = tri3(vWorld, N, 0.55), g2 = tri3(vWorld, N, 0.12);
      s.albedo *= 0.82 + 0.18 * g + 0.2 * g2;
      // rain streaks, damp patches and a little grime near the ground
      float streak = noiseT(vec2((vWorld.x + vWorld.z) * 0.37, vWorld.y * 0.021)).r;
      float damp = smoothstep(0.55, 0.8, noiseT(vec2((vWorld.x - vWorld.z) * 0.071, vWorld.y * 0.09)).g);
      s.albedo *= (1.0 - 0.22 * smoothstep(0.55, 0.82, streak)) * (1.0 - 0.18 * damp);
      s.albedo *= 1.0 - 0.28 * smoothstep(1.6, 0.0, vLocal.y) * (0.4 + g);
      N = bumpN(N, vWorld, g * 0.03 + tri3(vWorld, N, 2.3) * 0.008);
      s.rough = 0.9; s.spec = 0.12;
    } else if (mat == ${M_ROOF}) {
      float row = vUv.y;
      row = vLocal.y * 3.1 + 0.35 * noiseT(vWorld.xz * 0.7).r;
      float col = (vWorld.x + vWorld.z) * 2.4 + floor(row) * 0.5;
      float shade = 0.72 + 0.28 * fract(row);
      float id = hash12(vec2(floor(col), floor(row)));
      s.albedo *= mix(1.0, shade * (0.75 + 0.5 * id), sat(1.5 - dist / 140.0)) * (0.85 + 0.3 * noiseT(vWorld.xz * 0.15).r);
      N = bumpN(N, vWorld, fract(row) * 0.05);
      s.rough = 0.62; s.spec = 0.45;
    } else if (mat == ${M_WINDOW}) {
      vec2 q = fract(vUv * vec2(2.0, 3.0));
      float frame = step(0.1, q.x) * step(q.x, 0.9) * step(0.08, q.y) * step(q.y, 0.92);
      float flick = 0.85 + 0.15 * noiseT(vWorld.xz * 0.9 + vWorld.y).r;
      s.emit = vec3(1.0, 0.55, 0.18) * vData.z * frame * flick;
      s.albedo = vec3(0.05, 0.06, 0.08) * (1.0 - frame) + vec3(0.02) * frame;
      s.rough = 0.12; s.spec = 1.0;
    } else if (mat == ${M_EMIT}) {
      s.emit = vColor * vData.z;
      s.albedo = vColor * 0.1;
      s.spec = 0.0;
    } else if (mat == ${M_FABRIC}) {
      float weave = noiseT(vUv * 9.0).a;
      s.albedo *= 0.93 + 0.12 * weave;
      s.trans = vData.z; s.rough = 0.55; s.spec = 0.5; s.wrap = 0.25;
    } else if (mat == ${M_SAIL}) {
      float seam = smoothstep(0.46, 0.5, abs(fract(vUv.y * 9.0) - 0.5));
      s.albedo *= 1.0 - 0.14 * seam;
      s.trans = vData.z; s.rough = 0.65; s.spec = 0.3; s.wrap = 0.3;
    } else if (mat == ${M_METAL}) {
      float g = noiseT(vWorld.xz * 0.8 + vWorld.y).r;
      s.albedo *= 0.88 + 0.22 * g;
      s.rough = vData.y; s.spec = 1.0 + vData.z * 2.0;
    } else if (mat == ${M_SNOW}) {
      float g = tri3(vWorld, N, 0.4);
      N = bumpN(N, vWorld, g * 0.2);
      s.rough = 0.4; s.wrap = 0.4;
    } else if (mat == ${M_SKIN}) {
      float g = tri3(vLocal, N, 0.22), g2 = tri3(vLocal, N, 1.1);
      s.albedo *= 0.72 + 0.42 * g + 0.22 * g2;
      N = bumpN(N, vWorld, (g2 * 0.04 + g * 0.05) * vData.z);
      s.spec = 1.0;
    } else if (mat == ${M_STRAW}) {
      float g = noiseT(vec2(vWorld.x * 2.0 + vWorld.z, vWorld.y * 6.0)).r;
      s.albedo *= 0.6 + 0.9 * g; s.rough = 0.8; s.spec = 0.2; s.wrap = 0.3;
    } else if (mat == ${M_GLASSDARK}) {
      s.albedo = vColor; s.rough = 0.06; s.spec = 1.6;
    } else if (mat == ${M_FACADE}) {
      // vUv is in metres: x around the tower, y up
      vec2 g = vec2(vUv.x / 1.9, vUv.y / 3.2);
      vec2 cell = floor(g), q = fract(g);
      float id = hash13(vec3(cell, floor(vSeed * 97.0)));
      float floorId = hash12(vec2(cell.y, floor(vSeed * 53.0)));
      float win = step(0.16, q.x) * step(q.x, 0.84) * step(0.22, q.y) * step(q.y, 0.8);
      float lit = step(0.52 - 0.3 * step(0.82, floorId), id);
      vec3 warm = mix(vec3(1.0, 0.33, 0.035), vec3(1.0, 0.62, 0.17), fract(id * 7.7));
      warm = mix(warm, vec3(0.30, 0.75, 1.0), step(0.91, fract(id * 3.3)));
      // whole floors washed in rose neon here and there
      warm = mix(warm, vec3(1.0, 0.07, 0.42), step(0.78, fract(floorId * 7.31 + vSeed * 3.7)));
      float aa = sat(1.6 - fwidth(g.x) * 2.4);
      float avgLit = 0.52 * 0.40;
      float e = mix(avgLit * 0.75, win * lit, aa);
      // close up: glazing bars, curtains and blinds, floor slabs, panel joints
      float near = sat(1.4 - fwidth(g.x) * 14.0);
      float bars = max(step(abs(q.x - 0.5), 0.018), step(abs(q.y - 0.62), 0.014));
      float blind = step(0.62, fract(id * 5.7)) * step(0.8 - 0.4 * fract(id * 23.0), q.y);
      float curtain = step(0.55, fract(id * 9.1)) * smoothstep(0.12, 0.0, min(q.x - 0.16, 0.84 - q.x) - 0.07 * fract(id * 31.0));
      float room = 1.0 + near * (smoothstep(0.55, 0.22, q.y) * -0.35 + 0.25 * smoothstep(0.35, 0.0, length((q - vec2(0.38, 0.74)) * vec2(1.0, 1.4))));
      float inside = mix(1.0, room * (1.0 - 0.85 * bars) * (1.0 - 0.5 * blind * step(0.5, fract(q.y * 26.0))) * (1.0 - 0.45 * curtain), near);
      s.emit = warm * e * (0.6 + 0.75 * fract(id * 13.1)) * vData.z * 0.9 * mix(1.0, inside, win);
      if (abs(N.y) > 0.5) s.emit = vec3(0.0);
      float slab = step(q.y, 0.07), joint = step(q.x, 0.025);
      float sill = step(abs(q.y - 0.2), 0.022) * step(0.12, q.x) * step(q.x, 0.88);
      s.albedo = vColor * (1.0 - 0.6 * win * aa) * (1.0 + near * (0.55 * slab + 0.9 * sill - 0.35 * joint))
        * (0.86 + 0.28 * noiseT(vec2(vUv.x * 0.043, vUv.y * 0.011 + vSeed)).r);
      s.rough = mix(0.55, 0.08, win * aa); s.spec = 1.2;
    } else {
      float g = tri3(vWorld, N, 0.6);
      s.albedo *= 0.88 + 0.24 * g;
      s.spec = 1.0 - s.rough;
    }
  }
  s.N = N;
  vec3 col = shadeSurface(s, vWorld, fc);
  col = applyHaze(col, vWorld);
  fragColor = vec4(col, dist);
}
`;

// depth-only material for the shadow cascades (alpha-tests foliage the same way)
const DEPTH_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uAtlas;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vColor;
in vec2 vUv;
flat in vec4 vData;
in vec3 vLocal;
flat in float vSeed;
out vec4 fragColor;
void main(){
  int mat = int(vData.x + 0.5);
  if (mat == ${M_FOLIAGE} || mat == ${M_FLOWER} || mat == ${M_CROWN}) {
    if (textureLod(uAtlas, vUv, 1.0).a < 0.45) discard;
  }
  fragColor = vec4(1.0);
}
`;

function makeUberMaterial() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: UBER_VERT,
    fragmentShader: UBER_FRAG,
    uniforms: U,
    side: THREE.DoubleSide,
  });
}
function makeDepthMaterial() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: UBER_VERT,
    fragmentShader: DEPTH_FRAG,
    uniforms: U,
    side: THREE.DoubleSide,
    colorWrite: false,
  });
}
