// ---------------------------------------------------------------- G-buffer materials
const G = {
  uTexA: U(null), uTexB: U(null), uNoise3: U(null),
  uLayer: U(LAYERS.map((l) => new THREE.Vector4(l.tile, l.pom ? l.depth : 0, l.porosity, l.moss))),
  uTime: U(0), uWetness: U(0), uPuddle: U(0), uRain: U(0), uAsh: U(0),
  uWind: U(new THREE.Vector4(1, 0, 1, 0)), // dir.x, dir.z, strength, gust phase
  uInteriorCount: U(0),
  uIntA: U(Array.from({ length: MAX_INTERIORS }, () => new THREE.Vector4())),
  uIntB: U(Array.from({ length: MAX_INTERIORS }, () => new THREE.Vector4())),
  uIntC: U(Array.from({ length: MAX_INTERIORS }, () => new THREE.Vector4())),
  uGlassSun: U(new THREE.Color(4, 2, 1)), uGlassSky: U(new THREE.Color(0.4, 0.5, 0.7)), uGlassInner: U(new THREE.Color(0.5, 0.25, 0.08)),
};
const withG = (extra = {}) => Object.assign({}, G, extra);

const GBUF_OUT = /* glsl */`
layout(location = 0) out vec4 gAlbedo;
layout(location = 1) out vec4 gNormal;
layout(location = 2) out vec4 gEmit;
void writeG(vec3 albedo, float metal, vec3 N, float rough, vec3 emit, float ao, float flag) {
  gAlbedo = vec4(sqrt(saturate(albedo)), saturate(metal));
  gNormal = vec4(N, clamp(rough, 0.02, 1.0));
  gEmit = vec4(emit, clamp(ao, 0.0, 0.99) + flag * 2.0);
}
`;

// ---------- vertex stage shared by all passes ------------------------------------
const VS_HEAD = /* glsl */`
precision highp float; precision highp int;
precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray;
out vec3 vWPos; out vec3 vWNrm; out vec2 vUv2;
uniform float uTime; uniform vec4 uWind;
mat4 modelWorld() {
  #ifdef USE_INSTANCING
    return modelMatrix * instanceMatrix;
  #else
    return modelMatrix;
  #endif
}
vec3 worldNormalFrom(mat4 m, vec3 n) {
  mat3 m3 = mat3(m);
  vec3 s2 = vec3(dot(m3[0], m3[0]), dot(m3[1], m3[1]), dot(m3[2], m3[2]));
  return normalize(m3 * (n / max(s2, vec3(1e-8))));
}
`;

const VS_SURFACE = VS_HEAD + /* glsl */`
in vec2 aMat;
out vec3 vTPos; out vec3 vTNrm; out vec3 vTint; flat out int vLayer; out float vAO;
#ifdef OBJECT_SPACE
flat out mat3 vObjBasis;
#endif
#ifdef SWAY_HANG
attribute vec3 aSway; // pivot-relative amplitude, phase, length
#endif
void main() {
  mat4 mw = modelWorld();
  vec3 pos = position, nrm = normal;
  vec4 wp = mw * vec4(pos, 1.0);
  vec3 wn = worldNormalFrom(mw, nrm);
  #ifdef OBJECT_SPACE
    mat3 m3 = mat3(mw);
    vec3 sc = vec3(length(m3[0]), length(m3[1]), length(m3[2]));
    vTPos = pos * sc; vTNrm = normalize(nrm / sc);
    vObjBasis = mat3(m3[0] / sc.x, m3[1] / sc.y, m3[2] / sc.z);
  #else
    vTPos = wp.xyz; vTNrm = wn;
  #endif
  vec3 tint = vec3(1.0);
  #ifdef USE_COLOR
    tint *= color;
  #endif
  #ifdef USE_INSTANCING_COLOR
    tint *= instanceColor;
  #endif
  vTint = tint; vLayer = int(aMat.x + 0.5); vAO = aMat.y;
  vWPos = wp.xyz; vWNrm = wn; vUv2 = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FS_SURFACE = GLSL_COMMON + GBUF_OUT + GLSL_INTERIOR + /* glsl */`
in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in vec3 vTPos; in vec3 vTNrm; in vec3 vTint; flat in int vLayer; in float vAO;
#ifdef OBJECT_SPACE
flat in mat3 vObjBasis;
#endif
uniform sampler2DArray uTexA; uniform sampler2DArray uTexB; uniform sampler3D uNoise3;
uniform vec4 uLayer[16];
uniform float uTime, uWetness, uPuddle, uRain, uAsh;
uniform float uHighlight; uniform float uDissolve; uniform vec3 uEmissive;

vec2 rippleGrad(vec2 p, float t) {
  vec2 g = vec2(0.0);
  vec2 base = floor(p);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = base + vec2(i, j);
    vec2 h = hash22(c);
    float ph = fract(t * (0.85 + h.x * 0.5) + h.y);
    vec2 d = p - (c + 0.2 + h * 0.6);
    float r = length(d) + 1e-4;
    float x = r - ph * 1.15;
    float env = (1.0 - ph) * (1.0 - ph) * smoothstep(0.14, 0.0, abs(x));
    g += d / r * cos(x * 38.0) * env;
  }
  return g;
}

void main() {
  int layer = vLayer;
  vec4 lp = uLayer[layer];
  float tile = lp.x;
  vec3 gn = normalize(vTNrm);
  if (!gl_FrontFacing) gn = -gn;
  vec3 an = abs(gn);
  vec3 w = pow(an, vec3(10.0)); w /= (w.x + w.y + w.z);
  w = max(w - 0.02, 0.0); w /= (w.x + w.y + w.z);
  vec3 sg = vec3(gn.x < 0.0 ? -1.0 : 1.0, gn.y < 0.0 ? -1.0 : 1.0, gn.z < 0.0 ? -1.0 : 1.0);
  vec3 P = vTPos / tile;
  vec3 dPx = dFdx(vTPos) / tile, dPy = dFdy(vTPos) / tile;
  float dist = length(cameraPosition - vWPos);

  vec2 uvX = vec2(-P.z * sg.x, P.y), uvY = vec2(P.x, -P.z * sg.y), uvZ = vec2(P.x * sg.z, P.y);
  vec2 gxX = vec2(-dPx.z * sg.x, dPx.y), gyX = vec2(-dPy.z * sg.x, dPy.y);
  vec2 gxY = vec2(dPx.x, -dPx.z * sg.y), gyY = vec2(dPy.x, -dPy.z * sg.y);
  vec2 gxZ = vec2(dPx.x * sg.z, dPx.y), gyZ = vec2(dPy.x * sg.z, dPy.y);

  #ifndef OBJECT_SPACE
  // parallax occlusion mapping on the dominant projection, close to the camera only
  if (lp.y > 0.0 && dist < 22.0) {
    vec3 V = normalize(cameraPosition - vWPos);
    int axis = (an.x > an.y && an.x > an.z) ? 0 : (an.y > an.z ? 1 : 2);
    vec3 T = axis == 0 ? vec3(0, 0, -sg.x) : (axis == 1 ? vec3(1, 0, 0) : vec3(sg.z, 0, 0));
    vec3 B = axis == 1 ? vec3(0, 0, -sg.y) : vec3(0, 1, 0);
    vec3 N0 = axis == 0 ? vec3(sg.x, 0, 0) : (axis == 1 ? vec3(0, sg.y, 0) : vec3(0, 0, sg.z));
    vec3 vt = vec3(dot(V, T), dot(V, B), max(dot(V, N0), 0.06));
    float amt = lp.y / tile * (1.0 - smoothstep(13.0, 22.0, dist)) * smoothstep(0.7, 0.9, dot(gn, N0));
    if (amt > 1e-5) {
      vec2 uv0 = axis == 0 ? uvX : (axis == 1 ? uvY : uvZ);
      vec2 gx = axis == 0 ? gxX : (axis == 1 ? gxY : gxZ), gy = axis == 0 ? gyX : (axis == 1 ? gyY : gyZ);
      float steps = floor(mix(22.0, 8.0, saturate(vt.z)));
      vec2 duv = vt.xy / max(vt.z, 0.22) * amt / steps;
      vec2 uvc = uv0; float cur = 0.0;
      float hd = 1.0 - textureGrad(uTexA, vec3(uvc, layer), gx, gy).a, prev = hd;
      for (int i = 0; i < 22; i++) {
        if (cur >= hd) break;
        prev = hd; uvc -= duv; cur += 1.0 / steps;
        hd = 1.0 - textureGrad(uTexA, vec3(uvc, layer), gx, gy).a;
      }
      float after = hd - cur, before = prev - cur + 1.0 / steps;
      float t = saturate(after / (after - before - 1e-5));
      uvc += duv * t;
      vec2 off = uvc - uv0;
      if (axis == 0) uvX += off; else if (axis == 1) uvY += off; else uvZ += off;
    }
  }
  #endif

  vec4 alb = vec4(0.0); float rough = 0.0, metal = 0.0; vec3 nrm = vec3(0.0);
  #define SAMPLE_PLANE(UVc, GX, GY, WW, TT, BB, NN) { \
    vec4 a = textureGrad(uTexA, vec3(UVc, layer), GX, GY); \
    vec4 b = textureGrad(uTexB, vec3(UVc, layer), GX, GY); \
    vec2 nxy = b.xy * 2.0 - 1.0; float nz = sqrt(saturate(1.0 - dot(nxy, nxy))); \
    vec3 pr = vec3(dot(gn, TT), dot(gn, BB), dot(gn, NN)); \
    vec3 tsn = vec3(nxy + pr.xy, nz * pr.z); \
    nrm += normalize((TT) * tsn.x + (BB) * tsn.y + (NN) * tsn.z) * WW; \
    alb += a * WW; rough += b.z * WW; metal += b.w * WW; }
  if (w.x > 0.0) SAMPLE_PLANE(uvX, gxX, gyX, w.x, vec3(0, 0, -sg.x), vec3(0, 1, 0), vec3(sg.x, 0, 0))
  if (w.y > 0.0) SAMPLE_PLANE(uvY, gxY, gyY, w.y, vec3(1, 0, 0), vec3(0, 0, -sg.y), vec3(0, sg.y, 0))
  if (w.z > 0.0) SAMPLE_PLANE(uvZ, gxZ, gyZ, w.z, vec3(sg.z, 0, 0), vec3(0, 1, 0), vec3(0, 0, sg.z))
  nrm = normalize(nrm);

  // close-range micro relief so surfaces stay crisp at arm's length
  float micro = 1.0 - smoothstep(3.0, 9.0, dist);
  if (micro > 0.0) {
    vec3 q = vTPos * 5.3;
    float e = 0.06;
    float n0 = texture(uNoise3, q * 0.17).a;
    vec3 gnz = vec3(texture(uNoise3, (q + vec3(e, 0, 0)) * 0.17).a - n0,
                    texture(uNoise3, (q + vec3(0, e, 0)) * 0.17).a - n0,
                    texture(uNoise3, (q + vec3(0, 0, e)) * 0.17).a - n0) / e;
    nrm = normalize(nrm - (gnz - nrm * dot(gnz, nrm)) * 0.55 * micro);
    alb.rgb *= 1.0 + (n0 - 0.5) * 0.28 * micro;
  }

  float height = alb.a;
  vec3 N = nrm;
  #ifdef OBJECT_SPACE
    N = normalize(vObjBasis * nrm);
  #endif
  vec3 col = alb.rgb * vTint;

  // ---- world-space variation: breaks tiling, adds age
  vec4 mac = texture(uNoise3, vTPos * 0.0196);
  vec4 mac2 = texture(uNoise3, vTPos * 0.071 + 0.31);
  float stoneish = (layer == 6 || layer == 7 || layer == 8) ? 0.35 : 1.0;
  col *= 1.0 + ((mac.a - 0.5) * 0.85 + (mac2.a - 0.5) * 0.35) * stoneish;
  col *= mix(vec3(1.0), vec3(1.09, 1.0, 0.88), saturate((mac.g - 0.45) * 2.4) * stoneish);
  vec3 geoW = normalize(vWNrm); if (!gl_FrontFacing) geoW = -geoW;
  float vertical = 1.0 - smoothstep(0.35, 0.75, abs(geoW.y));
  if (stoneish > 0.5 && vertical > 0.0) {
    float st = texture(uNoise3, vec3((vTPos.x + vTPos.z) * 0.083, vTPos.y * 0.0072, (vTPos.x - vTPos.z) * 0.083)).a;
    float st2 = texture(uNoise3, vec3((vTPos.x + vTPos.z) * 0.31, vTPos.y * 0.02, (vTPos.x - vTPos.z) * 0.31)).a;
    col *= 1.0 - vertical * (smoothstep(0.52, 0.72, st) * 0.40 + smoothstep(0.55, 0.78, st2) * 0.18);
  }

  vec4 inr = interiorAt(vWPos + geoW * 0.15);
  float exposed = inr.x;

  // ---- moss and grime in crevices and on upward faces
  float mossN = texture(uNoise3, vTPos * 0.113 + 0.77).a;
  float mossN2 = texture(uNoise3, vTPos * 0.47).g;
  float up = smoothstep(0.42, 0.92, N.y);
  float damp = saturate(1.0 - (vWPos.y - 0.2) / 3.2) * step(-1.0, vWPos.y);
  float mossAmt = lp.w * saturate((up * 0.75 + damp * 0.55 + (1.0 - height) * 0.45) * smoothstep(0.47, 0.66, mossN + (mossN2 - 0.5) * 0.35) - 0.12) * (0.25 + 0.75 * exposed) * 1.5;
  mossAmt = saturate(mossAmt);
  vec3 mossCol = mix(vec3(0.030, 0.046, 0.012), vec3(0.092, 0.088, 0.026), mossN2) * (0.6 + 0.8 * texture(uNoise3, vTPos * 2.3).b);
  col = mix(col, mossCol, mossAmt);
  rough = mix(rough, 0.97, mossAmt); metal *= 1.0 - mossAmt;
  // dirt gathering at the foot of walls
  col *= 1.0 - 0.32 * damp * vertical * smoothstep(0.35, 0.65, mac2.a);
  // broad drifts of soil and dead growth across paving, so no floor ever reads as tiled
  if ((layer == 2 || layer == 3 || layer == 12) && up > 0.5) {
    float p0 = texture(uNoise3, vec3(vTPos.xz * 0.0113, 0.19)).a, p1 = texture(uNoise3, vec3(vTPos.xz * 0.047, 0.71)).a;
    float soil = smoothstep(0.50, 0.66, p0 * 0.62 + p1 * 0.38 + (1.0 - height) * 0.2 - 0.08) * (0.3 + 0.7 * exposed);
    vec3 soilCol = mix(vec3(0.058, 0.045, 0.030), vec3(0.075, 0.072, 0.030), smoothstep(0.45, 0.7, mac2.g)) * (0.7 + 0.6 * texture(uNoise3, vTPos * 1.9).a);
    col = mix(col, soilCol, soil * (layer == 12 ? 0.42 : 0.74) * smoothstep(0.85, 0.35, height) * (1.0 - smoothstep(90.0, 320.0, dist) * 0.6));
    rough = mix(rough, 0.97, soil * 0.6);
    col *= 0.9 + 0.2 * texture(uNoise3, vec3(vTPos.xz * 0.0057, 0.43)).a;
  }

  // ---- drifted ash
  if (uAsh > 0.001) {
    float a = uAsh * exposed * smoothstep(0.55, 0.9, N.y) * smoothstep(0.30, 0.72, mac2.a + (1.0 - height) * 0.22);
    col = mix(col, vec3(0.155, 0.147, 0.140) * (0.8 + 0.4 * mossN2), a);
    rough = mix(rough, 0.95, a); metal *= 1.0 - a;
  }

  // ---- rain: darkening, gloss, puddles with ripples
  float flag = 0.0;
  float wet = uWetness * smoothstep(0.35, 0.9, exposed) * (1.0 - smoothstep(640.0, 1200.0, length(vWPos.xz)));
  if (wet > 0.001) {
    col *= mix(1.0, 0.52, wet * lp.z * (1.0 - metal));
    rough = mix(rough, max(0.10, rough * 0.42), wet * (0.65 + 0.35 * up));
    float flatness = smoothstep(0.93, 0.985, geoW.y);
    if (flatness > 0.0 && layer != 4) {
      float pn = texture(uNoise3, vec3(vWPos.xz * 0.043, 0.3)).a * 0.72 + texture(uNoise3, vec3(vWPos.xz * 0.19, 0.7)).a * 0.28;
      float thr = 0.675 - uPuddle * 0.158 + smoothstep(40.0, 190.0, dist) * 0.085;
      float pud = smoothstep(thr, thr + 0.035, pn + (0.55 - height) * 0.12) * flatness * smoothstep(0.3, 0.8, wet);
      if (pud > 0.0) {
        vec3 pN = vec3(0.0, 1.0, 0.0);
        if (uRain > 0.01 && dist < 45.0) {
          vec2 rg = rippleGrad(vWPos.xz * 3.1, uTime) + rippleGrad(vWPos.xz * 4.7 + 13.0, uTime * 1.13) * 0.6;
          pN = normalize(vec3(-rg.x * 0.35 * uRain, 1.0, -rg.y * 0.35 * uRain));
        }
        N = normalize(mix(N, pN, pud));
        rough = mix(rough, 0.035 + smoothstep(30.0, 220.0, dist) * 0.24, pud);
        col *= mix(1.0, 0.45, pud);
        metal *= 1.0 - pud;
      }
    }
    // droplets disturbing wet stone
    if (uRain > 0.01 && geoW.y > 0.7 && dist < 18.0) {
      vec2 rg = rippleGrad(vWPos.xz * 7.0, uTime * 1.7);
      N = normalize(N + vec3(rg.x, 0.0, rg.y) * 0.09 * uRain * smoothstep(18.0, 8.0, dist));
    }
  }

  vec3 emit = uEmissive;
  #ifdef DISSOLVE
    if (uDissolve > 0.0) {
      float dn = texture(uNoise3, vWPos * 0.21).a * 0.7 + texture(uNoise3, vWPos * 0.9).g * 0.3;
      float edge = dn - uDissolve * 1.15 + 0.08;
      if (edge < 0.0) discard;
      emit += vec3(0.35, 0.85, 1.0) * 5.0 * smoothstep(0.07, 0.0, edge) * step(0.001, uDissolve);
    }
  #endif
  if (uHighlight > 0.0) {
    vec3 V = normalize(cameraPosition - vWPos);
    float fr = pow(1.0 - abs(dot(V, N)), 2.0);
    emit += vec3(1.0, 0.62, 0.22) * uHighlight * (0.055 + fr * 0.75);
  }
  writeG(col, metal, N, rough, emit, vAO * mix(1.0, 0.8, 1.0 - height), flag);
}
`;

// ---------- depth-only variants ---------------------------------------------------
const FS_DEPTH = /* glsl */`
precision highp float;
layout(location = 0) out vec4 o;
void main() { o = vec4(1.0); }
`;
const FS_POINT = /* glsl */`
precision highp float;
in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2;
uniform vec3 uLightPos; uniform float uLightRadius;
layout(location = 0) out vec4 o;
void main() { o = vec4(length(vWPos - uLightPos) / uLightRadius, 0.0, 0.0, 1.0); }
`;
const SHADOW_U = { uLightPos: U(new THREE.Vector3()), uLightRadius: U(10) };

// Build {main, depth, point} materials that share one vertex program.
function materialSet({ vs, fs, uniforms = {}, defines = {}, side = THREE.DoubleSide, alphaFS = null, vertexColors = true }) {
  const u = withG(Object.assign({ uHighlight: U(0), uDissolve: U(0), uEmissive: U(new THREE.Color(0, 0, 0)) }, uniforms));
  const mk = (f, extraU) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: f, defines: Object.assign({}, defines),
    uniforms: extraU ? Object.assign({}, u, extraU) : u, side, vertexColors,
  });
  const main = mk(fs);
  const depthFS = alphaFS ? alphaFS(false) : FS_DEPTH;
  const pointFS = alphaFS ? alphaFS(true) : FS_POINT;
  const depth = mk(depthFS);
  const point = mk(pointFS, SHADOW_U);
  main.userData.depth = depth; main.userData.point = point;
  return main;
}

let _surfaceShared = null;
function surfaceMaterial(opts = {}) {
  const defines = {};
  if (opts.objectSpace) defines.OBJECT_SPACE = '';
  if (opts.dissolve) defines.DISSOLVE = '';
  const m = materialSet({ vs: VS_SURFACE, fs: FS_SURFACE, defines, side: opts.side ?? THREE.DoubleSide });
  return m;
}
function sharedSurface() { return _surfaceShared || (_surfaceShared = surfaceMaterial()); }

// ---------- cloth: banners and tapestries -----------------------------------------
const CLOTH_VS = VS_HEAD + /* glsl */`
attribute vec4 aCloth; // x: free-ness (0 pinned..1), y: phase, z: amplitude, w: design id
out float vDesign; out float vFree; out vec3 vTint;
vec3 clothOffset(vec3 base, vec3 n, float f, float ph, float amp) {
  float t = uTime;
  float gust = 0.65 + 0.35 * sin(t * 0.47 + ph * 1.7) * sin(t * 0.23 + ph);
  float s = uWind.z * gust;
  float a = sin(base.y * 1.9 + t * 4.1 + ph) * 0.45 + sin((base.x + base.z) * 2.7 - t * 5.3 + ph * 2.0) * 0.3 + sin(base.y * 4.8 + (base.x + base.z) * 1.3 + t * 7.9) * 0.14;
  vec3 wind = vec3(uWind.x, 0.0, uWind.y);
  return n * a * amp * f * (0.35 + s * 0.55) + wind * f * f * amp * s * (0.9 + 0.35 * sin(t * 1.7 + ph)) + vec3(0.0, f * f * amp * s * 0.35, 0.0);
}
void main() {
  mat4 mw = modelWorld();
  vec4 wp = mw * vec4(position, 1.0);
  vec3 wn = worldNormalFrom(mw, normal);
  float f = aCloth.x, ph = aCloth.y + wp.x * 0.11 + wp.z * 0.13, amp = aCloth.z;
  vec3 o = clothOffset(wp.xyz, wn, f, ph, amp);
  vec3 t1 = normalize(abs(wn.y) > 0.9 ? cross(wn, vec3(1, 0, 0)) : cross(wn, vec3(0, 1, 0)));
  vec3 t2 = cross(wn, t1);
  vec3 o1 = clothOffset(wp.xyz + t1 * 0.12, wn, f, ph, amp), o2 = clothOffset(wp.xyz + t2 * 0.12, wn, f, ph, amp);
  vec3 dn = normalize(cross(t1 * 0.12 + o1 - o, t2 * 0.12 + o2 - o));
  if (dot(dn, wn) < 0.0) dn = -dn;
  wp.xyz += o;
  vWPos = wp.xyz; vWNrm = dn; vUv2 = uv; vDesign = aCloth.w; vFree = f;
  vec3 tint = vec3(1.0);
  #ifdef USE_COLOR
    tint *= color;
  #endif
  vTint = tint;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const CLOTH_ALPHA = /* glsl */`
float tatter(vec2 uv, float design) {
  // returns < 0 where the cloth has rotted away
  float seed = design * 13.7;
  float edge = 1.0 - uv.y; // 0 at the hem
  float jag = vnoise(vec2(uv.x * 9.0 + seed, 1.0)) * 0.13 + vnoise(vec2(uv.x * 31.0 + seed, 4.0)) * 0.07;
  float tail = abs(fract(uv.x * 2.0) - 0.5) * 0.22;
  float a = edge - jag - tail * step(design, 3.5);
  float hole = vnoise(uv * vec2(6.0, 11.0) + seed) * 0.7 + vnoise(uv * vec2(19.0, 29.0) + seed) * 0.3;
  a = min(a, (0.80 - hole * (0.55 + uv.y * 0.55)) );
  float side = min(uv.x, 1.0 - uv.x) - vnoise(vec2(uv.y * 23.0 + seed, 2.0)) * 0.05 * uv.y;
  return min(a, side + 0.004);
}
`;
const CLOTH_FS = GLSL_COMMON + GBUF_OUT + CLOTH_ALPHA + /* glsl */`
in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in float vDesign; in float vFree; in vec3 vTint;
uniform sampler3D uNoise3; uniform float uWetness; uniform float uHighlight;
// the sigil of Vaelmorrow: a guttering flame inside a broken ring
float sigil(vec2 p) {
  float r = length(p);
  float ring = abs(r - 0.78) - 0.065;
  float a = atan(p.x, p.y);
  ring = max(ring, -(abs(a - 0.62) - 0.2));
  ring = max(ring, -(abs(a + 2.35) - 0.16));
  vec2 q = p - vec2(0.0, -0.12);
  float w = 0.30 * (1.0 - smoothstep(-0.1, 0.72, q.y)) ;
  q.x -= sin(q.y * 5.2) * 0.10 * smoothstep(-0.1, 0.6, q.y);
  float flame = q.y < -0.05 ? length(q - vec2(0.0, -0.05)) - 0.29 : abs(q.x) - w;
  flame = max(flame, q.y - 0.68);
  float inner = length((q - vec2(0.02, -0.08)) * vec2(1.6, 1.0)) - 0.14;
  flame = max(flame, -inner);
  float tines = max(abs(abs(p.x) - 0.52 + p.y * 0.12) - 0.04, abs(p.y + 0.05) - 0.34);
  return min(min(ring, flame), tines);
}
void main() {
  float t = tatter(vUv2, vDesign);
  if (t < 0.0) discard;
  vec3 N = normalize(vWNrm); if (!gl_FrontFacing) N = -N;
  int d = int(vDesign + 0.5) % 4;
  vec3 field = d == 0 ? vec3(0.16, 0.018, 0.014) : (d == 1 ? vec3(0.022, 0.026, 0.05) : (d == 2 ? vec3(0.075, 0.060, 0.045) : vec3(0.10, 0.02, 0.035)));
  vec3 trim = vec3(0.34, 0.22, 0.065);
  vec2 sp = (vUv2 - vec2(0.5, 0.66)) * vec2(2.9, 5.2);
  float s = sigil(sp);
  vec3 col = field;
  float aa = fwidth(s) + 0.002;
  col = mix(col, trim, 1.0 - smoothstep(-aa, aa, s));
  float border = min(vUv2.x, 1.0 - vUv2.x);
  col = mix(col, trim * 0.8, step(0.065, border) * step(border, 0.1));
  col = mix(col, trim * 0.7, step(0.945, vUv2.y) * step(vUv2.y, 0.97));
  float chev = abs(vUv2.y - 0.30 - abs(vUv2.x - 0.5) * 0.28);
  col = mix(col, trim * 0.65, step(chev, 0.012));
  // weave, fading, grime
  float weave = (sin(vUv2.x * 520.0) * sin(vUv2.y * 1100.0)) * 0.5 + 0.5;
  col *= 0.86 + 0.28 * weave * smoothstep(14.0, 3.0, length(cameraPosition - vWPos));
  vec4 n = texture(uNoise3, vec3(vUv2 * vec2(1.1, 2.4), vDesign * 0.37));
  col = mix(col, vec3(0.11, 0.095, 0.075), smoothstep(0.45, 0.78, n.a) * 0.55);
  col *= 0.65 + 0.55 * texture(uNoise3, vec3(vUv2 * vec2(5.0, 1.3), 0.5)).a;
  col *= mix(1.0, 0.55, smoothstep(0.55, 1.0, 1.0 - vUv2.y));
  col *= smoothstep(0.0, 0.05, t) * 0.55 + 0.45;
  col *= vTint * mix(1.0, 0.6, uWetness);
  vec3 emit = vec3(1.0, 0.62, 0.22) * uHighlight * 0.1;
  writeG(col, 0.0, N, mix(0.88, 0.5, uWetness), emit, 0.95, 2.0);
}
`;
function clothMaterial() {
  const alpha = (isPoint) => GLSL_COMMON + CLOTH_ALPHA + /* glsl */`
    in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in float vDesign; in float vFree; in vec3 vTint;
    uniform vec3 uLightPos; uniform float uLightRadius;
    layout(location = 0) out vec4 o;
    void main() { if (tatter(vUv2, vDesign) < 0.0) discard; o = ${isPoint ? 'vec4(length(vWPos - uLightPos) / uLightRadius)' : 'vec4(1.0)'}; }`;
  return materialSet({ vs: CLOTH_VS, fs: CLOTH_FS, alphaFS: alpha });
}

// ---------- foliage: ivy, dead leaves, grass tufts ---------------------------------
const LEAF_VS = VS_HEAD + /* glsl */`
out vec3 vTint; out float vSeed;
void main() {
  mat4 mw = modelWorld();
  vec4 wp = mw * vec4(position, 1.0);
  vec3 origin = vec3(mw[3]);
  float seed = fract(sin(dot(origin, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float flex = clamp(position.y + 0.5, 0.0, 1.0);
  float s = uWind.z;
  float flutter = sin(uTime * (2.4 + seed * 2.0) + seed * 40.0 + origin.x * 0.7) * 0.5 + sin(uTime * 6.1 + seed * 90.0) * 0.18;
  wp.xyz += (vec3(uWind.x, 0.15, uWind.y) * flutter * 0.05 + vec3(uWind.x, 0.0, uWind.y) * 0.03) * flex * s;
  vWPos = wp.xyz; vWNrm = worldNormalFrom(mw, normal); vUv2 = uv; vSeed = seed;
  vec3 tint = vec3(1.0);
  #ifdef USE_COLOR
    tint *= color;
  #endif
  #ifdef USE_INSTANCING_COLOR
    tint *= instanceColor;
  #endif
  vTint = tint;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const LEAF_ALPHA = /* glsl */`
float leafShape(vec2 uv) {
  #ifdef GRASS
    float x = uv.x * 5.0; float k = floor(x); float f = fract(x) - 0.5;
    float h = 0.45 + 0.55 * fract(sin(k * 91.7) * 413.3);
    float lean = (fract(sin(k * 17.3) * 311.1) - 0.5) * uv.y * uv.y * 1.4;
    return (0.20 * (1.0 - uv.y / h)) - abs(f - lean);
  #else
    vec2 p = uv * 2.0 - 1.0;
    float a = atan(p.x, p.y + 0.25);
    float r = length(p - vec2(0.0, -0.1));
    float lobe = 0.66 + 0.24 * cos(a * 3.0) + 0.07 * cos(a * 9.0);
    return lobe - r;
  #endif
}
`;
const LEAF_FS = GLSL_COMMON + GBUF_OUT + LEAF_ALPHA + GLSL_INTERIOR + /* glsl */`
in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in vec3 vTint; in float vSeed;
uniform float uWetness; uniform float uAsh;
void main() {
  float s = leafShape(vUv2);
  if (s < 0.0) discard;
  vec3 N = normalize(vWNrm); if (!gl_FrontFacing) N = -N;
  vec3 col = vTint * (0.7 + 0.6 * vSeed);
  vec2 p = vUv2 * 2.0 - 1.0;
  #ifndef GRASS
    float vein = smoothstep(0.035, 0.0, abs(p.x + sin(p.y * 4.0) * 0.03)) + smoothstep(0.03, 0.0, abs(abs(p.x) - (p.y + 0.35) * 0.7)) * step(-0.4, p.y);
    col *= 1.0 + vein * 0.5;
    col *= 0.75 + 0.35 * smoothstep(0.0, 0.3, s);
  #else
    col *= 0.45 + 0.75 * vUv2.y;
  #endif
  col = mix(col, vec3(0.15, 0.145, 0.14), uAsh * 0.35 * saturate(N.y));
  col *= mix(1.0, 0.65, uWetness);
  writeG(col, 0.0, N, mix(0.75, 0.35, uWetness), vec3(0.0), 0.85, 2.0);
}
`;
function foliageMaterial(grass = false) {
  const defines = grass ? { GRASS: '' } : {};
  const alpha = (isPoint) => GLSL_COMMON + LEAF_ALPHA + /* glsl */`
    in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in vec3 vTint; in float vSeed;
    uniform vec3 uLightPos; uniform float uLightRadius;
    layout(location = 0) out vec4 o;
    void main() { if (leafShape(vUv2) < 0.0) discard; o = ${isPoint ? 'vec4(length(vWPos - uLightPos) / uLightRadius)' : 'vec4(1.0)'}; }`;
  return materialSet({ vs: LEAF_VS, fs: LEAF_FS, alphaFS: alpha, defines });
}

// ---------- stained glass ----------------------------------------------------------
// The same pattern function colours both the panes and the light they throw.
const GLSL_GLASS = /* glsl */`
vec3 glassPal(float h) {
  if (h < 0.24) return vec3(0.72, 0.035, 0.022);
  if (h < 0.42) return vec3(0.93, 0.40, 0.030);
  if (h < 0.62) return vec3(0.030, 0.10, 0.66);
  if (h < 0.74) return vec3(0.025, 0.38, 0.15);
  if (h < 0.84) return vec3(0.30, 0.035, 0.40);
  return vec3(0.92, 0.70, 0.30);
}
float cellH(vec2 c) { return fract(sin(dot(c, vec2(41.3, 289.1))) * 45758.5453); }
// q in units of the window radius. returns colour, 'lead' = 1 on glass, 0 on stone/lead
vec3 glassRose(vec2 q, out float open) {
  float r = length(q), a = atan(q.y, q.x);
  open = r < 1.0 ? 1.0 : 0.0;
  float line = 1.0;
  vec3 col;
  if (r < 0.2) {
    float flame = smoothstep(0.02, 0.0, length(vec2(q.x * 1.8 + sin(q.y * 22.0) * 0.03, q.y + 0.02)) - 0.12 + max(q.y, 0.0) * 0.55);
    col = mix(vec3(0.62, 0.03, 0.02), vec3(1.0, 0.72, 0.22), flame);
    line *= smoothstep(0.004, 0.012, abs(r - 0.185));
  } else if (r < 0.62) {
    float n = 12.0; float s = a / TAU * n; float k = floor(s); float f = fract(s) - 0.5;
    float t = (r - 0.2) / 0.42;
    float petal = abs(f) - 0.44 * sqrt(max(1.0 - pow(abs(t - 0.45) * 1.75, 2.0), 0.0));
    vec2 pane = vec2(floor(t * 5.0), floor((f + 0.5) * 3.0));
    float h = cellH(pane + vec2(mod(k, 2.0) * 7.0, 3.0));
    col = petal < 0.0 ? (mod(k, 2.0) < 0.5 ? mix(vec3(0.03, 0.09, 0.62), vec3(0.28, 0.04, 0.45), h) : mix(vec3(0.7, 0.03, 0.02), vec3(0.95, 0.35, 0.03), h)) : glassPal(cellH(pane + 19.0)) * 0.55;
    line *= smoothstep(0.012, 0.03, abs(petal) * r * 2.0);
    line *= smoothstep(0.03, 0.09, abs(fract(t * 5.0 + 0.5) - 0.5) + (petal < 0.0 ? 0.0 : 1.0));
    line *= smoothstep(0.008, 0.02, abs(f) * r * TAU / n);
  } else if (r < 0.90) {
    float n = 24.0; float s = a / TAU * n + 0.5; float k = floor(s); float f = fract(s) - 0.5;
    vec2 c = vec2(f * r * TAU / n, r - 0.76);
    float d = length(c) - 0.088;
    float h = cellH(vec2(k, 5.0));
    col = d < 0.0 ? glassPal(h) : glassPal(cellH(vec2(floor(s * 2.0), floor(r * 24.0)))) * 0.45;
    if (length(c) < 0.034) col = vec3(0.95, 0.74, 0.30);
    line *= smoothstep(0.004, 0.012, abs(d));
    line *= smoothstep(0.004, 0.010, abs(length(c) - 0.036));
  } else {
    float s = a / TAU * 64.0;
    col = glassPal(cellH(vec2(floor(s), 2.0))) * 0.8;
    line *= smoothstep(0.05, 0.14, abs(fract(s + 0.5) - 0.5));
  }
  line *= smoothstep(0.006, 0.016, abs(r - 0.62)) * smoothstep(0.006, 0.016, abs(r - 0.90));
  open *= line;
  return col * (0.8 + 0.4 * cellH(floor(q * 23.0)));
}
// uv: x in [0,1] across the light, y in [0,1] bottom to spring+apex; aspect = height/width
vec3 glassLancet(vec2 uv, float aspect, float seed, out float open) {
  vec2 m = vec2(uv.x, uv.y * aspect);
  float lights = 2.0;
  float lx = fract(uv.x * lights), lk = floor(uv.x * lights);
  vec2 d = vec2((lx - 0.5) / lights, m.y);
  vec2 dia = vec2(d.x * 13.0 + m.y * 7.5, d.x * 13.0 - m.y * 7.5);
  vec2 id = floor(dia);
  float lead = smoothstep(0.03, 0.09, min(abs(fract(dia.x) - 0.5) * -1.0 + 0.5, abs(fract(dia.y) - 0.5) * -1.0 + 0.5));
  float h = cellH(id * 0.37 + seed + lk * 9.0);
  vec3 col = glassPal(h) * 0.75;
  // medallions
  float row = floor(m.y / 0.95);
  vec2 mc = vec2(lx - 0.5, (fract(m.y / 0.95) - 0.5) * 0.95 * lights);
  float md = length(mc * vec2(1.0, 0.85)) - 0.34;
  if (md < 0.0) {
    float ra = atan(mc.y, mc.x);
    vec2 seg = vec2(floor(ra / TAU * 8.0), floor(length(mc) * 9.0));
    col = glassPal(fract(cellH(vec2(row, lk + seed)) + seg.y * 0.31 + mod(seg.x, 2.0) * 0.07));
    lead = smoothstep(0.012, 0.03, abs(md)) * smoothstep(0.03, 0.08, abs(fract(ra / TAU * 8.0 + 0.5) - 0.5));
  } else lead *= smoothstep(0.012, 0.035, md);
  float border = min(lx, 1.0 - lx);
  if (border < 0.1) { col = glassPal(cellH(vec2(floor(m.y * 9.0), lk + seed + 3.0))); lead = smoothstep(0.012, 0.03, abs(border - 0.095)) * smoothstep(0.03, 0.1, abs(fract(m.y * 9.0 + 0.5) - 0.5)); }
  lead *= smoothstep(0.006, 0.018, border / lights);
  lead *= smoothstep(0.010, 0.026, 0.475 - abs(fract(m.y / 0.95) - 0.5) * 0.95); // saddle bars
  open = lead;
  return col;
}
`;
const GLASS_VS = VS_HEAD + /* glsl */`
attribute vec4 aGlass; // x: type (0 rose, 1 lancet, 2 plain leaded), y: aspect, z: seed, w: brokenness
out vec4 vGlass;
void main() {
  mat4 mw = modelWorld();
  vec4 wp = mw * vec4(position, 1.0);
  vWPos = wp.xyz; vWNrm = worldNormalFrom(mw, normal); vUv2 = uv; vGlass = aGlass;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const GLASS_FS = GLSL_COMMON + GBUF_OUT + GLSL_GLASS + /* glsl */`
in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in vec4 vGlass;
uniform sampler3D uNoise3; uniform vec3 uGlassSun, uGlassSky, uGlassInner;
void main() {
  float open = 1.0; vec3 col;
  int type = int(vGlass.x + 0.5);
  if (type == 0) col = glassRose(vUv2 * 2.0 - 1.0, open);
  else if (type == 1) col = glassLancet(vUv2, vGlass.y, vGlass.z, open);
  else {
    vec2 m = vec2(vUv2.x, vUv2.y * vGlass.y) * 7.0;
    vec2 dia = vec2(m.x + m.y, m.x - m.y);
    open = smoothstep(0.04, 0.1, min(0.5 - abs(fract(dia.x) - 0.5), 0.5 - abs(fract(dia.y) - 0.5)));
    col = mix(vec3(0.42, 0.40, 0.28), vec3(0.20, 0.30, 0.27), cellH(floor(dia) + vGlass.z));
  }
  // smashed panes leave holes
  float brk = texture(uNoise3, vec3(vUv2 * vec2(1.7, 2.9), vGlass.z * 0.13)).a + texture(uNoise3, vec3(vUv2 * vec2(7.0, 11.0), vGlass.z * 0.31)).g * 0.25;
  if (brk > 1.06 - vGlass.w * 0.42) discard;
  vec3 N = normalize(vWNrm);
  vec3 V = normalize(cameraPosition - vWPos);
  bool inside = dot(V, N) < 0.0;
  if (inside) N = -N;
  float grime = texture(uNoise3, vec3(vUv2 * 3.1, 0.2)).a;
  vec3 emit;
  vec3 alb = vec3(0.012);
  if (inside) {
    emit = col * (uGlassSun * (type == 2 ? 0.5 : 1.0) + uGlassSky) * (0.55 + 0.9 * grime) * open;
  } else {
    // from outside: dark glass with a faint candle glow behind it
    emit = col * uGlassInner * (0.25 + 0.75 * grime) * open;
    alb = col * 0.05 + 0.008;
  }
  writeG(mix(vec3(0.025), alb, open), 0.0, N, mix(0.8, 0.14, open), emit, 1.0, 0.0);
}
`;
function glassMaterial() { return materialSet({ vs: GLASS_VS, fs: GLASS_FS, vertexColors: false }); }

// ---------- glowing things: lit windows, coals, eyes -------------------------------
const GLOW_FS = GLSL_COMMON + GBUF_OUT + /* glsl */`
in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in vec3 vTPos; in vec3 vTNrm; in vec3 vTint; flat in int vLayer; in float vAO;
uniform sampler3D uNoise3; uniform float uTime; uniform vec3 uEmissive; uniform float uFlicker; uniform float uHighlight;
void main() {
  vec3 N = normalize(vWNrm); if (!gl_FrontFacing) N = -N;
  float n = texture(uNoise3, vWPos * 0.9 + vec3(0.0, -uTime * 0.05 * uFlicker, 0.0)).a;
  float f = 1.0 + uFlicker * (texture(uNoise3, vec3(vWPos.xz * 0.6, uTime * 0.19)).a - 0.5) * 1.8;
  vec3 e = uEmissive * vTint * (0.35 + 1.3 * n * n) * max(f, 0.0);
  writeG(vec3(0.01), 0.0, N, 0.9, e + vec3(1.0, 0.62, 0.22) * uHighlight * 0.2, 1.0, 0.0);
}
`;
function glowMaterial(r, g, b, flicker = 0.4) {
  return materialSet({ vs: VS_SURFACE, fs: GLOW_FS, uniforms: { uFlicker: U(flicker), uEmissive: U(new THREE.Color(r, g, b)) } });
}

// ---------- water ------------------------------------------------------------------
const WATER_FS = GLSL_COMMON + GBUF_OUT + GLSL_INTERIOR + /* glsl */`
in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in vec3 vTPos; in vec3 vTNrm; in vec3 vTint; flat in int vLayer; in float vAO;
uniform sampler3D uNoise3; uniform float uTime, uRain; uniform vec2 uFlow; uniform float uChop;
float wh(vec2 p) {
  return texture(uNoise3, vec3(p * 0.062 + uFlow * uTime * 0.062, uTime * 0.016)).a
       + texture(uNoise3, vec3(p * 0.17 - uFlow.yx * uTime * 0.1, uTime * 0.027 + 0.4)).a * 0.45
       + texture(uNoise3, vec3(p * 0.53 + uFlow * uTime * 0.3, uTime * 0.05 + 0.7)).a * 0.16;
}
void main() {
  vec2 p = vWPos.xz; float e = 0.07;
  float h0 = wh(p);
  vec2 g = vec2(wh(p + vec2(e, 0)) - h0, wh(p + vec2(0, e)) - h0) / e;
  vec3 N = normalize(vec3(-g.x * uChop, 1.0, -g.y * uChop));
  float dist = length(cameraPosition - vWPos);
  vec3 col = vec3(0.006, 0.011, 0.010);
  float foam = smoothstep(0.86, 1.05, h0) * length(uFlow);
  col += vec3(0.18, 0.2, 0.2) * foam * 0.5;
  writeG(col, 0.0, N, 0.045 + foam * 0.4, vec3(0.0), 1.0, 1.0);
}
`;
function waterMaterial(flowX = 0, flowZ = 0, chop = 0.05) {
  return materialSet({ vs: VS_SURFACE, fs: WATER_FS, uniforms: { uFlow: U(new THREE.Vector2(flowX, flowZ)), uChop: U(chop) } });
}

// ---------- winged creatures (crows and bats) ---------------------------------------
const WING_VS = VS_HEAD + /* glsl */`
attribute vec2 aWing;   // x: signed distance along the wing (-1..1), y: 0 body, 1 wing, 2 head
attribute vec4 aAnim;   // per instance: flap phase, flap amount (0 folded..1), glide, peck
out vec3 vTint;
void main() {
  vec3 p = position; vec3 n = normal;
  if (aWing.y > 0.5 && aWing.y < 1.5) {
    float s = sign(aWing.x), u = abs(aWing.x);
    float open = aAnim.y;
    // folded wings hug the flanks and point back along the tail
    vec3 folded = vec3(s * (0.055 + 0.02 * (1.0 - u)), p.y * 0.4 + 0.015 - u * 0.04, p.z * 0.55 - u * 0.19);
    float flap = sin(aAnim.x) * (1.0 - aAnim.z) + 0.22 * aAnim.z;
    float ang = flap * 0.95 * open;
    float ang2 = sin(aAnim.x - 0.9) * 0.55 * (1.0 - aAnim.z) * open;
    float inner = min(u, 0.5), outer = max(u - 0.5, 0.0);
    vec3 spread = vec3(s * (inner * cos(ang) + outer * cos(ang + ang2)) * 0.62, p.y + (inner * sin(ang) + outer * sin(ang + ang2)) * 0.62, p.z - outer * outer * 0.1);
    p = mix(folded, spread, smoothstep(0.0, 1.0, open));
    n = normalize(vec3(-s * sin(ang) * open + s * (1.0 - open), cos(ang) * open + 0.2, 0.0));
  } else if (aWing.y > 2.5) {
    // legs: drawn up into the belly while the wings are open
    p = mix(p, vec3(p.x * 0.4, -0.025, p.z - 0.03), smoothstep(0.0, 0.35, aAnim.y));
  } else if (aWing.y > 1.5) {
    float a = aAnim.w * 0.9;
    vec2 pv = vec2(0.045, 0.10);
    vec2 d = p.yz - pv;
    p.yz = pv + vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a));
  }
  mat4 mw = modelWorld();
  vec4 wp = mw * vec4(p, 1.0);
  vWPos = wp.xyz; vWNrm = worldNormalFrom(mw, n); vUv2 = uv;
  vec3 tint = vec3(1.0);
  #ifdef USE_COLOR
    tint *= color;
  #endif
  vTint = tint;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const WING_FS = GLSL_COMMON + GBUF_OUT + /* glsl */`
in vec3 vWPos; in vec3 vWNrm; in vec2 vUv2; in vec3 vTint;
uniform float uWetness;
void main() {
  vec3 N = normalize(vWNrm); if (!gl_FrontFacing) N = -N;
  writeG(vTint, 0.0, N, mix(0.55, 0.3, uWetness), vec3(0.0), 0.9, 0.0);
}
`;
function wingMaterial() { return materialSet({ vs: WING_VS, fs: WING_FS }); }
