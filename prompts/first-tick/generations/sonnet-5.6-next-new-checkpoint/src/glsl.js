// ---- glsl.js : shaders.  Every finish has its own surface model. -------------

export const COMMON_NOISE = /* glsl */`
uint pcg(uint v){ uint s = v*747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float h21(ivec2 p){ return float(pcg(uint(p.x) * 1597334677u ^ pcg(uint(p.y)))) / 4294967295.0; }
float h11(int p){ return float(pcg(uint(p) * 2654435761u)) / 4294967295.0; }
float vn1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(h11(int(i)), h11(int(i)+1), f); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); ivec2 k = ivec2(i);
  return mix(mix(h21(k), h21(k+ivec2(1,0)), f.x), mix(h21(k+ivec2(0,1)), h21(k+ivec2(1,1)), f.x), f.y); }
`;

// vertex deformation shared by the colour and depth passes
export const DEFORM = /* glsl */`
#ifdef HAIRSPRING
in float sparam;
uniform float uTheta;
uniform float uTurns;
#endif
#ifdef CLICKFLEX
in float flexw;
uniform vec2 uFlex;
#endif
void deform(inout vec3 p, inout vec3 n){
#ifdef HAIRSPRING
  float free = min(1.0, sparam / 0.88);
  float rot = uTheta * (1.0 - free);
  float breathe = sin(3.14159265 * min(1.0, sparam / 0.9));
  float scale = 1.0 + (1.0 / (1.0 + uTheta / (6.2831853 * uTurns)) - 1.0) * breathe * breathe;
  float c = cos(rot), s = sin(rot);
  p.xy = mat2(c, s, -s, c) * p.xy * scale;
  n.xy = mat2(c, s, -s, c) * n.xy;
#endif
#ifdef CLICKFLEX
  p.xy += uFlex * flexw;
#endif
}
`;

export const VERT = /* glsl */`
in float surf;
out vec3 vWorld;
out vec3 vNormalW;
out vec3 vLocal;
out vec3 vNormalL;
out float vSurf;
${DEFORM}
void main(){
  vec3 p = position, n = normal;
  deform(p, n);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  vNormalW = mat3(modelMatrix) * n;
  vLocal = position;
  vNormalL = normal;
  vSurf = surf;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const FRAG = /* glsl */`
precision highp float;
precision highp sampler2D;
layout(location = 0) out vec4 outColor;

in vec3 vWorld;
in vec3 vNormalW;
in vec3 vLocal;
in vec3 vNormalL;
in float vSurf;

uniform mat4 modelMatrix;
uniform vec3 uColor;       // F0 for metals, albedo for dielectrics
uniform int uKind;         // 0 metal, 1 ruby, 2 dielectric, 3 blued steel
uniform int uFin;
uniform float uRough;
uniform float uGrainDir;
uniform float uSample;     // sample index within the frame
uniform float uFrame;

uniform sampler2D uEnv;
uniform mat3 uEnvRot;
uniform float uEnvInt;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform sampler2D uShadowMap;
uniform mat4 uShadowMatrix;
uniform sampler2D uAOMap;
uniform mat4 uAOMatrix;
uniform vec3 uAODir;
uniform float uShadowTexel;
uniform float uFill;

#include <cube_uv_reflection_fragment>
${COMMON_NOISE}

vec3 env(vec3 d, float r){ return textureCubeUV(uEnv, uEnvRot * d, r).rgb * uEnvInt; }

// random numbers for this pixel and sample
uvec4 gRng;
float rnd(){ gRng.x = pcg(gRng.x + 0x9E3779B9u); return float(gRng.x) / 4294967295.0; }
float gauss(){ float a = rnd(), b = rnd(); return sqrt(-2.0*log(max(a,1e-6))) * cos(6.2831853*b); }

struct Surf {
  vec2 tilt;     // slope in local tangent plane
  vec2 aniso;    // unit direction ACROSS the grooves
  float sigA;    // slope spread across the grooves
  float sigI;    // isotropic slope spread
  float rough;
  float tone;    // multiplies reflectance
};

// width of a pixel in surface units, used to fade sub-pixel texture
float gPix;
vec3 gAcross = vec3(0.0);
float fadeTo(float freq){ return clamp(1.5 - gPix * freq * 2.0, 0.0, 1.0); }

void toolMarks(inout Surf s, vec2 p){
  // sparse faint hairline scratches left by assembly
  vec2 cell = floor(p / 1.7);
  float a = h21(ivec2(cell) + 31) * 3.14159;
  vec2 d = vec2(cos(a), sin(a));
  vec2 q = p - (cell + 0.5) * 1.7;
  float across = dot(q, vec2(-d.y, d.x)) - (h21(ivec2(cell) + 77) - 0.5) * 0.9;
  float along = dot(q, d);
  float len = 0.18 + 0.5 * h21(ivec2(cell) + 5);
  float w = max(0.0035, gPix * 0.7);
  float line = (1.0 - smoothstep(w*0.4, w, abs(across))) * (1.0 - smoothstep(len*0.6, len, abs(along)));
  line *= step(0.55, h21(ivec2(cell) + 11)) * min(1.0, 0.0035 / w + 0.25);
  s.tilt += vec2(-d.y, d.x) * line * 0.16 * sign(across);
  s.rough += line * 0.05;
}

Surf finishSurface(vec3 P, vec3 NL, int surf){
  Surf s = Surf(vec2(0.0), vec2(1.0, 0.0), 0.0, 0.006, uRough, 1.0);
  vec2 p = P.xy;
  if (surf == 1) {                       // anglage: hand-polished bevel
    s.rough = 0.045; s.sigI = 0.014;
    s.tilt = (vec2(vn2(p*9.0), vn2(p*9.0+7.3)) - 0.5) * 0.025;
    return s;
  }
  if (surf == 2 && uFin != 5) {          // walls: brushed along the contour
    s.rough = 0.12; s.sigA = 0.14; s.sigI = 0.02;
    s.aniso = vec2(0.0, 1.0);
    float g = vn1(P.z * 95.0) - 0.5;
    s.tilt = vec2(0.0, g * 0.10 * fadeTo(95.0));
    s.tone = 0.95 + 0.1 * vn1(P.z * 41.0);
    return s;
  }
  if (surf == 3) {                       // frosted floors of sinks
    s.rough = 0.36; s.sigI = 0.10; s.tone = 0.82;
    s.tilt = (vec2(vn2(p*38.0), vn2(p*38.0+17.0)) - 0.5) * 0.5 * fadeTo(38.0);
    return s;
  }
  if (surf == 4) {                       // engraved leaf: bright burin cuts
    s.rough = 0.07; s.sigI = 0.02;
    float g = vn1((p.x * 0.8 + p.y * 0.6) * 55.0) - 0.5;
    s.tilt = vec2(0.8, 0.6) * g * 0.06 * fadeTo(55.0);
    return s;
  }
  if (uFin == 1) {                       // PERLAGE : overlapping grained spots
    const float DX = 0.74, DY = 0.66, R = 0.53;
    float row0 = floor(p.y / DY);
    float best = -1e9; vec2 c = vec2(0.0); float found = 0.0; float seed = 0.0;
    for (int j = -1; j <= 1; j++) {
      float row = row0 + float(j);
      float off = mod(row, 2.0) * 0.5 * DX;
      float col0 = floor((p.x - off) / DX);
      for (int i = -1; i <= 1; i++) {
        float col = col0 + float(i);
        vec2 jit = (vec2(h21(ivec2(int(col), int(row))), h21(ivec2(int(col)+57, int(row)+13))) - 0.5) * 0.025;
        vec2 cc = vec2((col + 0.5) * DX + off, (row + 0.5) * DY) + jit;
        if (distance(p, cc) < R) {
          float order = -row * 1000.0 + col;     // laid in rows by the peg
          if (order > best) { best = order; c = cc; found = 1.0; seed = h21(ivec2(int(col)+3, int(row)+91)); }
        }
      }
    }
    vec2 q = p - c;
    float r = length(q);
    vec2 rd = r > 1e-4 ? q / r : vec2(1.0, 0.0);
    float a = atan(q.y, q.x);
    // concentric but never perfectly round: wobble is continuous all the way round
    float wob = 0.20 * sin(2.0 * a + seed * 40.0) + 0.09 * sin(5.0 * a + seed * 71.0);   // whole periods: no seam
    // dense abrasive scratches: every ring starts and fades at its own angle
    float arc1 = (vn1(r * 112.0 + seed * 31.0 + wob * 3.0) - 0.5) * (0.75 + 0.7 * sin(2.0 * a + 13.0 * vn1(r * 38.0 + seed * 9.0)));
    float arc2 = (vn1(r * 74.0 + seed * 11.0 + wob * 2.0) - 0.5) * (0.75 + 0.7 * sin(3.0 * a + 17.0 * vn1(r * 27.0 + seed * 4.0)));
    float g = 0.55 * (vn1(r * 50.0 + seed * 20.0 + wob) - 0.5) + 0.75 * arc1 * fadeTo(100.0) + 0.6 * arc2;
    s.aniso = rd; s.sigA = 0.12; s.sigI = 0.02; s.rough = 0.13;
    s.tilt = rd * (g * 0.30 * fadeTo(55.0) + (r / R) * 0.10);
    float rim = smoothstep(R - 0.050, R - 0.006, r);
    s.tilt -= rd * rim * 0.22;
    // each spot is turned: its two sheen lobes face a different way
    float sheen = cos(2.0 * (a - 0.7 - seed * 1.2));
    s.tone = 0.84 + 0.14 * sheen * smoothstep(0.03, 0.22, r) + 0.10 * vn2(q * 14.0 + seed * 9.0) - rim * 0.18 + g * 0.22 * fadeTo(55.0);
    if (found < 0.5) { s.sigA = 0.05; s.tilt = vec2(0.0); }
    toolMarks(s, p);
    return s;
  }
  if (uFin == 2) {                       // COTES DE GENEVE
    const float W = 1.34;
    vec2 t = vec2(cos(0.62), sin(0.62)), n = vec2(-t.y, t.x);
    float u = dot(p, t), v = dot(p, n) / W;
    float f = fract(v) - 0.5;
    float k = floor(v);
    float vv = f * W;
    // crescent grooves left by the rotating wheel, edge on the stripe
    float arc = u - 0.52 * vv * vv + 0.22 * vv + h11(int(k) + 400) * 3.0;
    float g = (vn1(arc * 44.0) - 0.5) + 0.6 * (vn1(arc * 103.0) - 0.5);
    vec2 across = normalize(t + n * (-1.04 * vv + 0.22));
    s.aniso = across; s.sigA = 0.10; s.sigI = 0.02; s.rough = 0.13;
    s.tilt = n * (f * 0.23 + 0.012) + across * g * 0.19 * fadeTo(60.0);
    float edge = smoothstep(0.470, 0.5, abs(f));
    s.tilt -= n * sign(f) * edge * 0.20;
    s.tone = 0.90 - edge * 0.30 + g * 0.14 * fadeTo(60.0) + 0.20 * f * f - 0.20 * f;
    toolMarks(s, p);
    return s;
  }
  if (uFin == 3) {                       // circular graining
    float r = length(p);
    vec2 rd = r > 1e-4 ? p / r : vec2(1.0, 0.0);
    float g = (vn1(r * 46.0) - 0.5) + 0.5 * (vn1(r * 119.0) - 0.5);
    float a = atan(p.y, p.x);
    g *= 0.75 + 0.5 * vn2(rd * 6.0 + r * 22.0);
    s.aniso = rd; s.sigA = 0.14; s.sigI = 0.018; s.rough = 0.11;
    s.tilt = rd * g * 0.14 * fadeTo(55.0);
    s.tone = 1.0 + g * 0.08;
    toolMarks(s, p);
    return s;
  }
  if (uFin == 4 || uFin == 8) {          // sunray (ratchet / crown) and dial
    float r = length(p);
    float a = atan(p.y, p.x);
    vec2 rd = r > 1e-4 ? p / r : vec2(1.0, 0.0);
    vec2 td = vec2(-rd.y, rd.x);
    float fine = uFin == 8 ? 330.0 : 85.0;
    float g = (vn1(a * fine) - 0.5) + 0.45 * (vn1(a * fine * 2.7) - 0.5);
    float seen = clamp(1.5 - gPix * fine * 1.4 / max(r, 0.5), 0.0, 1.0);
    s.aniso = td; s.sigA = uFin == 8 ? 0.17 : 0.20; s.sigI = uFin == 8 ? 0.06 : 0.015; s.rough = uFin == 8 ? 0.20 : 0.11;
    s.tilt = td * g * (uFin == 8 ? 0.13 : 0.26) * seen;
    s.tone = 1.0 + g * (uFin == 8 ? 0.035 : 0.34) * seen;
    // radial grooves light up where they lie square to the half vector
    vec3 hl = normalize(uKeyDir + normalize(cameraPosition - vWorld)) * mat3(modelMatrix);
    float flare = abs(dot(rd, normalize(vec2(-hl.y, hl.x) + 1e-5)));
    float amount = uFin == 8 ? 0.16 : 1.0;
    s.tone *= 1.0 + amount * (0.62 * pow(flare, 7.0) - 0.30 * (1.0 - flare * flare) + 0.05);
    return s;
  }
  if (uFin == 5) {                       // black (mirror) polish
    s.rough = 0.025; s.sigI = 0.0045;
    s.tilt = (vec2(vn2(p*3.1), vn2(p*3.1+4.7)) - 0.5) * 0.008;
#ifndef HAIRSPRING
    // blued screw heads are very slightly domed, so reflections travel over them
    if (uKind == 3 && surf == 0 && dot(p, p) < 1.8) s.tilt -= p * 0.20;
#endif
    if (surf == 4) s.sigI = 0.02;
    return s;
  }
  if (uFin == 6) {                       // straight graining
    vec2 d = vec2(cos(uGrainDir), sin(uGrainDir)), n = vec2(-d.y, d.x);
    float v = dot(p, n) + P.z * 0.7;
    float g = (vn1(v * 52.0) - 0.5) + 0.5 * (vn1(v * 137.0 + dot(p,d) * 0.7) - 0.5);
    s.aniso = n; s.sigA = 0.13; s.sigI = 0.02; s.rough = 0.13;
    s.tilt = n * g * 0.14 * fadeTo(60.0);
    s.tone = 1.0 + g * 0.09;
    toolMarks(s, p);
    return s;
  }
  if (uFin == 7) {                       // frosted / matte
    s.rough = 0.45; s.sigI = 0.1; s.tone = 0.9;
    s.tilt = (vec2(vn2(p*30.0), vn2(p*30.0+11.0)) - 0.5) * 0.4 * fadeTo(30.0);
    return s;
  }
  if (uFin == 12) {                      // fine satin (engraved bridge face)
    s.rough = 0.16; s.sigI = 0.075;
    s.tilt = (vec2(vn2(p*52.0), vn2(p*52.0+3.0)) - 0.5) * 0.22 * fadeTo(52.0);
    return s;
  }
  return s;
}

float shadowAt(sampler2D map, mat4 m, vec3 wp, float bias){
  vec4 c = m * vec4(wp, 1.0);
  vec3 q = c.xyz / c.w * 0.5 + 0.5;
  if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0 || q.z >= 1.0) return 1.0;
  vec2 j = vec2(rnd() - 0.5, rnd() - 0.5) * uShadowTexel;
  float s = 0.0;
  s += step(q.z - bias, texture(map, q.xy + j).r);
  s += step(q.z - bias, texture(map, q.xy + j + vec2(uShadowTexel * 0.8, 0.0)).r);
  s += step(q.z - bias, texture(map, q.xy + j + vec2(0.0, uShadowTexel * 0.8)).r);
  s += step(q.z - bias, texture(map, q.xy + j + vec2(uShadowTexel * 0.8)).r);
  return s * 0.25;
}

float D_GGX(float nh, float a){ float a2 = a*a; float d = nh*nh*(a2-1.0)+1.0; return a2 / (3.14159265*d*d); }

// leather: irregular raised scales with creases between them
void leatherSurface(vec2 p, out vec2 tilt, out float crease){
  vec2 q = p * vec2(0.75, 0.62);
  q += vec2(vn2(q * 1.7), vn2(q * 1.7 + 5.0)) * 0.42;
  vec2 i = floor(q);
  float d1 = 9.0, d2 = 9.0; vec2 v1 = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(float(x), float(y));
    vec2 o = c + 0.15 + 0.7 * vec2(h21(ivec2(c)), h21(ivec2(c) + 19));
    vec2 v = q - o; float d = dot(v, v);
    if (d < d1) { d2 = d1; d1 = d; v1 = v; } else if (d < d2) d2 = d;
  }
  float e = sqrt(d2) - sqrt(d1);
  crease = 1.0 - smoothstep(0.02, 0.17, e);
  tilt = v1 * 0.55 * (1.0 - crease) + normalize(v1 + 1e-4) * crease * 0.5;
  tilt += (vec2(vn2(p * 11.0), vn2(p * 11.0 + 3.0)) - 0.5) * 0.25;
}

void main(){
  gRng = uvec4(pcg(uint(gl_FragCoord.x) + pcg(uint(gl_FragCoord.y) + pcg(uint(uSample) + 131u * pcg(uint(uFrame))))), 0u, 0u, 0u);
  int surf = int(vSurf + 0.5);
  gPix = length(fwidth(vLocal)) * 0.75;
  mat3 M = mat3(modelMatrix);
  vec3 Ng = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float nv0 = dot(Ng, V);
  if (nv0 < -0.30) Ng = -Ng;
  else if (nv0 < 0.0) Ng = normalize(Ng - V * nv0 * 1.02);

  vec3 N = Ng;
  Surf s = Surf(vec2(0.0), vec2(1.0,0.0), 0.0, 0.0, uRough, 1.0);
  float crease = 0.0;
  if (uKind == 0 || uKind == 3) {
    s = finishSurface(vLocal, vNormalL, surf);
    // micro-imperfection: nothing is perfectly flat
    s.tilt += (vec2(vn2(vLocal.xy * 1.3 + vLocal.z), vn2(vLocal.yx * 1.3 + 9.0)) - 0.5) * 0.012;
    vec2 slope = s.tilt + vec2(gauss(), gauss()) * s.sigI * 0.7;
    // tangent frame of the local surface
    vec3 nl = normalize(vNormalL);
    vec3 t1, t2;
    if (abs(nl.z) > 0.7) { t1 = normalize(vec3(1.0, 0.0, 0.0) - nl * nl.x); t2 = normalize(cross(nl, t1)) * sign(nl.z); t1 = t1; }
    else { t2 = vec3(0.0, 0.0, 1.0); t2 = normalize(t2 - nl * nl.z); t1 = normalize(cross(t2, nl)); slope = vec2(slope.x * 0.35, slope.x * 0.25 + slope.y); }
    vec3 dN = M * (t1 * slope.x + t2 * slope.y);
    N = normalize(Ng - dN);
    // direction in the world of the spread across the grooves
    vec2 an = abs(nl.z) > 0.7 ? s.aniso : vec2(s.aniso.x * 0.35, s.aniso.x * 0.25 + s.aniso.y);
    gAcross = M * (t1 * an.x + t2 * an.y) * s.sigA;
  } else if (uKind == 2 && uFin == 9) {
    vec2 tl; leatherSurface(vLocal.xy, tl, crease);
    N = normalize(Ng - vec3(tl, 0.0) * 0.7);
  } else if (uKind == 2) {
    N = normalize(Ng - (vec3(vn2(vLocal.xy*7.0), vn2(vLocal.yz*7.0), vn2(vLocal.zx*7.0)) - 0.5) * 0.18);
  }
  float ndv = max(dot(N, V), 0.02);
  vec3 R = reflect(-V, N);
  float below = dot(R, Ng);
  if (below < 0.05) R = normalize(R + Ng * (0.05 - below) * 1.6);

  // direct light with its own jittered shadow map; hemisphere visibility for AO
  float ndlG = dot(Ng, uKeyDir);
  vec3 wp = vWorld + Ng * 0.012;
  float sh = ndlG > -0.02 ? shadowAt(uShadowMap, uShadowMatrix, wp, 0.0005) : 0.0;
  float vis = shadowAt(uAOMap, uAOMatrix, vWorld + Ng * 0.03 + uAODir * 0.01, 0.0006);
  float aoW = clamp(dot(Ng, uAODir) * 2.5 + 0.35, 0.0, 1.0);
  float ao = mix(1.0, vis, aoW * 0.92);
  float specOcc = mix(1.0, ao, 0.72);

  vec3 col = vec3(0.0);
  float ndl = max(dot(N, uKeyDir), 0.0);
  vec3 H = normalize(uKeyDir + V);
  float ndh = max(dot(N, H), 0.0), vdh = max(dot(V, H), 0.0);

  if (uKind == 0 || uKind == 3) {
    vec3 F0 = uColor * s.tone;
    if (uKind == 3) {
      // tempered oxide film: cornflower blue turning violet at a slant
      float k = smoothstep(0.25, 0.95, 1.0 - ndv);
      F0 = mix(uColor, uColor * vec3(2.4, 0.75, 0.82), k) * s.tone;
    }
    vec3 F = F0 + (max(vec3(0.9), F0) - F0) * pow(1.0 - ndv, 5.0) * (uKind == 3 ? 0.35 : 1.0);
    float rough = clamp(s.rough, 0.02, 0.9);
    float a = max(rough * rough, 0.015) + 0.012;
    vec3 Fk = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
    float aniso = dot(gAcross, gAcross);
    int taps = aniso > 1e-4 ? 5 : 1;
    float jit = rnd() - 0.5;
    vec3 e = vec3(0.0); float spec = 0.0;
    for (int k = 0; k < taps; k++) {
      // stratified quantiles of a normal distribution
      float q = taps == 1 ? 0.0 : (float(k) - 2.0 + jit) * 0.62;
      vec3 Nk = normalize(N - gAcross * q);
      vec3 Rk = reflect(-V, Nk);
      float bl = dot(Rk, Ng);
      if (bl < 0.05) Rk = normalize(Rk + Ng * (0.05 - bl) * 1.6);
      float w = taps == 1 ? 1.0 : exp(-0.5 * q * q);
      e += env(Rk, rough) * w;
      spec += min(D_GGX(max(dot(Nk, H), 0.0), a) * 0.25 / max(ndv * 0.7 + 0.3, 0.05), 40.0) * w;
    }
    float wsum = 0.0;
    for (int k = 0; k < taps; k++) { float q = taps == 1 ? 0.0 : (float(k) - 2.0 + jit) * 0.62; wsum += taps == 1 ? 1.0 : exp(-0.5 * q * q); }
    e /= wsum;
    if (uFin == 5 && uKind == 0 && uColor.b > uColor.r) {
      float lum = dot(e, vec3(0.3, 0.6, 0.1));
      // flats go properly black between sources; bevels keep a little more
      float hard = 1.7 * lum * lum / (lum * lum + 0.62);
      e *= mix(1.0, hard, surf == 0 ? 0.92 : 0.6);
    }
    col = e * F * specOcc;
    col += uKeyColor * sh * ndl * Fk * spec / wsum;
    // faint multiple-scatter fill so brushed surfaces do not die to black
    col += F0 * env(N, 1.0) * rough * 0.35 * ao;
    col += F0 * uFill * ao;
#ifdef HAIRSPRING
    // light scattering between the coils keeps each turn legible from the side
    col += F0 * (env(vec3(0.0, 0.0, 1.0), 1.0) * 0.30 + env(normalize(vec3(Ng.xy, 0.9)), 0.35) * 0.18) * (0.45 + 0.55 * abs(normalize(vNormalL).z));
#endif
  } else if (uKind == 1) {
    // ruby: surface reflection plus light returned from inside the stone
    vec3 rubyC = uColor;
    // every polished face has a slight crown, so its reflection grades across it
    vec3 Nr = normalize(Ng + vec3(vLocal.xy * 0.34, 0.0));
    float F = 0.077 + 0.92 * pow(1.0 - ndv, 5.0);
    vec3 e = env(reflect(-V, Nr), 0.03);
    // only the real sources show in a stone; the dim room must not veil its colour
    float lum = dot(e, vec3(0.3, 0.6, 0.1));
    col = e * (lum * lum / (lum * lum + 1.1)) * F * specOcc * 1.7;
    vec3 T = refract(-V, Nr, 1.0 / 1.77);
    // domed underside: smooth concentric light inside, as in a turned stone
    vec3 back = normalize(Ng + vec3(vLocal.xy * 1.5, 0.0));
    vec3 R2 = reflect(T, back);
    vec3 inner = env(normalize(R2 + Ng * 0.15), 0.22) * 1.05 + env(Ng, 1.0) * 0.5;
    float depthTint = (0.45 + 0.75 * pow(1.0 - ndv, 1.3)) * (vSurf > 0.5 && vSurf < 1.5 ? 1.45 : 0.72);
    col += rubyC * inner * (1.0 - F) * depthTint * ao;
    col += rubyC * uKeyColor * sh * (0.08 + 0.30 * pow(max(dot(-uKeyDir, T), 0.0) + 0.3, 2.0)) * (vSurf > 0.5 && vSurf < 1.5 ? 1.2 : 0.7);
    col += uKeyColor * sh * ndl * min(D_GGX(max(dot(Nr, H), 0.0), 0.012) * 0.25, 60.0) * 0.077;
  } else {
    float rough = uRough;
    vec3 alb = uColor;
    if (uFin == 9) { alb *= 1.0 - crease * 0.55; alb *= 0.85 + 0.3 * vn2(vLocal.xy * 0.8); rough = mix(rough, 0.75, crease); }
    if (uFin == 10) { float g = vn1((vLocal.x + vn2(vLocal.xy*0.7)*0.5) * 9.0); alb *= 0.75 + 0.5 * g; }
    if (uFin == 7) { alb *= 0.8 + 0.4 * vn2(vLocal.xy * 3.0) * vn2(vLocal.xy * 0.37); }
    vec3 irr = env(N, 1.0);
    col = alb * (irr * ao * 1.6 + uKeyColor * sh * ndl * 0.32);
    float F = 0.04 + 0.96 * pow(1.0 - ndv, 5.0) * (1.0 - rough);
    col += env(R, rough) * F * specOcc * 0.7;
    col += uKeyColor * sh * ndl * min(D_GGX(ndh, rough*rough + 0.01) * 0.25, 10.0) * 0.04;
  }
  if (surf == 6) col *= 0.045;   // bottom of a narrow bore: almost no light gets down
  outColor = vec4(col, 1.0);
}
`;

export const DEPTH_VERT = /* glsl */`
${DEFORM}
void main(){
  vec3 p = position, n = vec3(0.0, 0.0, 1.0);
  deform(p, n);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;
export const DEPTH_FRAG = /* glsl */`
precision highp float;
layout(location = 0) out vec4 outColor;
void main(){ outColor = vec4(1.0); }
`;

// transparent media: oil droplets and the sapphire crystal
export const GLASS_FRAG = /* glsl */`
precision highp float;
layout(location = 0) out vec4 outColor;
in vec3 vWorld;
in vec3 vNormalW;
in vec3 vLocal;
in float vSurf;
uniform sampler2D uEnv;
uniform mat3 uEnvRot;
uniform float uEnvInt;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform float uF0;
uniform float uAbsorb;
uniform vec3 uTint;
uniform float uRim;
uniform float uBody;
#include <cube_uv_reflection_fragment>
vec3 env(vec3 d, float r){ return textureCubeUV(uEnv, uEnvRot * d, r).rgb * uEnvInt; }
void main(){
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  if (dot(N, V) < 0.0) N = -N;
  float ndv = max(dot(N, V), 0.0);
  float F = uF0 + (1.0 - uF0) * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N);
  vec3 col = env(R, 0.0) * F * uTint;
  vec3 H = normalize(uKeyDir + V);
  col += uKeyColor * pow(max(dot(N, H), 0.0), uBody > 0.0 ? 220.0 : 600.0) * uF0 * (uBody > 0.0 ? 34.0 : 14.0);
  float a = uAbsorb + uRim * pow(1.0 - ndv, 3.0);
  if (uBody > 0.0) {
    // the steep edge of a droplet bends light away: a fine dark meniscus line
    float edge = smoothstep(0.10, 0.50, 1.0 - normalize(vNormalW).z);
    a = max(a, edge * 0.55);
  }
  // a liquid lens gathers light from behind: a warm crescent opposite the key
  vec3 L2 = normalize(vec3(-uKeyDir.xy, uKeyDir.z * 0.35));
  col += uBody * uTint * uKeyColor * pow(max(dot(N, L2), 0.0), 8.0);
  outColor = vec4(col, a);
}
`;

export const MOTE_VERT = /* glsl */`
in float msize;
in float mbright;
uniform float uPixScale;
out float vB;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = msize * uPixScale / max(-mv.z, 0.1);
  gl_PointSize = max(px, 1.5);
  vB = mbright * min(1.0, px * px / 2.25);
}
`;
export const MOTE_FRAG = /* glsl */`
precision highp float;
layout(location = 0) out vec4 outColor;
uniform vec3 uKeyColor;
in float vB;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  outColor = vec4(uKeyColor * vB * (1.0 - d), 0.0);
}
`;

export const QUAD_VERT = /* glsl */`
out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
export const ACCUM_FRAG = /* glsl */`
precision highp float;
layout(location = 0) out vec4 outColor;
uniform sampler2D uTex;
uniform float uWeight;
in vec2 vUv;
void main(){
  vec3 c = texture(uTex, vUv).rgb;
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  c = min(c, vec3(60.0));
  outColor = vec4(c * uWeight, uWeight);
}
`;
export const BRIGHT_FRAG = /* glsl */`
precision highp float;
layout(location = 0) out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThresh;
in vec2 vUv;
void main(){
  vec3 s = vec3(0.0);
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    vec3 c = texture(uTex, vUv + (vec2(float(x), float(y)) - 0.5) * uTexel * 1.5).rgb;
    float l = max(c.r, max(c.g, c.b));
    s += c * max(l - uThresh, 0.0) / max(l, 1e-4);
  }
  outColor = vec4(min(s * 0.25, vec3(12.0)), 1.0);
}
`;
export const DOWN_FRAG = /* glsl */`
precision highp float;
layout(location = 0) out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
in vec2 vUv;
void main(){
  vec3 s = texture(uTex, vUv).rgb * 4.0;
  s += texture(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  s += texture(uTex, vUv + uTexel * vec2( 1.0, -1.0)).rgb;
  s += texture(uTex, vUv + uTexel * vec2(-1.0,  1.0)).rgb;
  s += texture(uTex, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  outColor = vec4(s / 8.0, 1.0);
}
`;
export const COMPOSITE_FRAG = /* glsl */`
precision highp float;
layout(location = 0) out vec4 outColor;
uniform sampler2D uTex, uB1, uB2, uB3, uB4;
uniform float uExposure, uBloom, uFade, uFrame, uVignette, uGrain;
uniform vec2 uRes;
in vec2 vUv;
${COMMON_NOISE}
// ACES filmic (fitted RRT + ODT)
vec3 aces(vec3 v){
  const mat3 inM = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 outM = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  v = inM * v;
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return clamp(outM * (a / b), 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  vec3 c = texture(uTex, vUv).rgb;
  vec3 bloom = texture(uB1, vUv).rgb * 0.45 + texture(uB2, vUv).rgb * 0.30 + texture(uB3, vUv).rgb * 0.17 + texture(uB4, vUv).rgb * 0.08;
  c += bloom * uBloom;
  vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float r2 = dot(q, q) / (0.25 + 0.25 * (uRes.x / uRes.y) * (uRes.x / uRes.y));
  c *= 1.0 - uVignette * r2 * r2 - uVignette * 0.35 * r2;
  c *= uExposure;
  c = aces(c);
  c = toSRGB(c);
  // very fine grain, sized for the 1080p delivery (2x2 capture pixels)
  ivec2 g = ivec2(floor(vUv * uRes / max(1.0, floor(uRes.y / 1080.0 + 0.5))));
  float n = h21(g + ivec2(int(uFrame) * 197, int(uFrame) * 113)) + h21(g.yx + ivec2(int(uFrame) * 71 + 5, int(uFrame) * 29)) - 1.0;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c += n * uGrain * (0.35 + 0.65 * (1.0 - abs(lum * 2.0 - 1.0)));
  c += (h21(ivec2(gl_FragCoord.xy) + ivec2(int(uFrame) * 13)) - 0.5) / 255.0;
  c *= uFade;
  outColor = vec4(c, 1.0);
}
`;
