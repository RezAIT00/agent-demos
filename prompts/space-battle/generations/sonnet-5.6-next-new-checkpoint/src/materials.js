// ---------------------------------------------------------------------------
// materials.js — G-buffer "uber" materials. All surface detail (panel lines,
// chipped paint, scratches, frost, scorch, nacre growth rings, bioluminescent
// veins, hazard banding, alien glyphs) is procedural in ship space.
// Outputs: gA albedo+metal, gB normal+rough, gC emissive+film, gD z/ao/cc/class
// ---------------------------------------------------------------------------
const GLOBAL_U = {
  uTime: { value: 0 },
  uNoise3: { value: null },
  uPixAng: { value: 0.001 },
  uDebugBack: { value: 0 },
};

const GLSL_SHIP_VERT = /* glsl */ `
in vec4 aData;
in vec4 aTile;
#ifdef INSTDATA
in vec4 aInst;
#endif
uniform float uRecoilX, uRecoilAmp, uUnfold, uTime, uBreath;
out vec3 vLocal, vLocalN, vWorld, vWorldN;
out vec4 vData, vTile, vInst;
flat out float vMat;
out float vViewZ;
void main() {
  vec3 pos = position;
  vec3 nrm = normal;
  vInst = vec4(0.0);
  #ifdef USE_INSTANCING
    pos = (instanceMatrix * vec4(pos, 1.0)).xyz;
    nrm = normalize(mat3(instanceMatrix) * nrm);
  #endif
  #ifdef INSTDATA
    vInst = aInst;
  #endif
  // recoil wave running down the hull after the mass driver fires
  if (uRecoilAmp > 0.0) {
    float d = (pos.x - uRecoilX) / 110.0;
    pos.x -= uRecoilAmp * exp(-d * d);
    pos.y += uRecoilAmp * 0.22 * exp(-d * d) * sin(d * 5.0);
  }
  #ifdef VEYL
    float flex = aData.w;
    if (flex > 0.0) {
      // wing-fins unfold on arrival, then breathe slowly
      float fold = 1.0 - uUnfold;
      pos.z *= 1.0 - fold * 0.78 * flex;
      pos.y += fold * flex * abs(position.z) * 0.55;
      pos.y += sin(uTime * 0.9 + position.x * 0.012 + abs(position.z) * 0.015) * flex * flex * uBreath;
    }
  #endif
  vLocal = pos;
  vLocalN = normalize(nrm);
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorld = wp.xyz;
  vWorldN = normalize(mat3(modelMatrix) * vLocalN);
  vData = aData;
  vMat = aData.x;
  vTile = aTile;
  vec4 vp = viewMatrix * wp;
  vViewZ = -vp.z;
  gl_Position = projectionMatrix * vp;
}`;

const GLSL_GBUF_OUT = /* glsl */ `
layout(location = 0) out vec4 gA;
layout(location = 1) out vec4 gB;
layout(location = 2) out vec4 gC;
layout(location = 3) out vec4 gD;
`;

const GLSL_SURF_COMMON = /* glsl */ `
in vec3 vLocal, vLocalN, vWorld, vWorldN;
in vec4 vData, vTile, vInst;
flat in float vMat;
in float vViewZ;

// anti-aliased line coverage: distance d (m) to a line of half-width w
float lineAA(float d, float w, float foot) {
  float aa = max(foot, 1e-4);
  return clamp((w - d) / aa + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / aa);
}
// detail weight for features of size s given pixel footprint
float fw(float s, float foot) { return smoothstep(s * 0.9, s * 0.25, foot); }

vec3 bumpNormal(vec3 N, vec3 P, float h) {
  vec3 dpx = dFdx(P), dpy = dFdy(P);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * N - grad);
}
`;

// ---------------------------- Kharr (forged) --------------------------------
const KHARR_FRAG = /* glsl */ `
${GLSL_COMMON}
${GLSL_NOISE_TEX}
${GLSL_GBUF_OUT}
${GLSL_SURF_COMMON}
uniform float uDetail, uSeed, uThrust, uRadT, uTime, uHeat, uActivity, uDebugBack;
uniform vec3 uSunLocal;
uniform vec4 uScar[8];
uniform float uScarT[8];
uniform vec4 uCut; // x: front position, y: start x, z: speed (m/s), w: start time
uniform vec3 uHeatDir; // ship-space direction of travel during re-entry

// random alien glyph built from strokes on a 3x4 lattice
float glyph(vec2 uv, float seed, float foot) {
  float d = 1e3;
  for (int k = 0; k < 6; k++) {
    vec4 r = hash41(seed + float(k) * 13.7);
    vec2 a = vec2(floor(r.x * 3.0) * 0.4 + 0.1, floor(r.y * 4.0) * 0.27 + 0.09);
    vec2 b = a;
    if (r.z < 0.5) b.x = floor(r.w * 3.0) * 0.4 + 0.1; else b.y = floor(r.w * 4.0) * 0.27 + 0.09;
    if (r.z > 0.82) b = a + vec2(0.4 * sign(0.5 - a.x), 0.27 * sign(0.5 - a.y));
    vec2 pa = uv - a, ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    d = min(d, length(pa - ba * h));
  }
  return lineAA(d, 0.045, foot);
}

void main() {
  int mat = int(vMat + 0.5);
  float scorch = vData.y;
  float tseed = vData.z + uSeed;
  vec3 N = normalize(vWorldN);
  if (!gl_FrontFacing) N = -N;
  vec3 L = vLocal;
  vec3 Ln = normalize(vLocalN);
  float D = uDetail;
  float foot = max(length(fwidth(L)), 1e-3) * 0.75;

  // box-projected 2D coordinates in ship space
  vec3 an = abs(Ln);
  vec2 q = an.x > an.y && an.x > an.z ? L.zy : (an.y > an.z ? L.xz : L.xy);

  vec3 albedo = vec3(0.1);
  float metal = 0.65, rough = 0.46, ao = 1.0, cc = 0.0, film = 0.0;
  vec3 emis = vec3(0.0);
  float height = 0.0;

  float nLo = n3(L / (73.0 * D) + tseed * 0.01);
  float nMid = n3(L / (11.0 * D) + 0.3);
  float nHi = n3(L / (2.1 * D) + 0.7);
  float nFine = n3(L / (0.47 * D) + 0.13);

  if (mat == 0) { albedo = vec3(0.106, 0.108, 0.112); metal = 0.55; rough = 0.44; }
  else if (mat == 1) { albedo = vec3(0.072, 0.072, 0.075); metal = 0.55; rough = 0.5; }
  else if (mat == 2) { albedo = vec3(0.142, 0.100, 0.066); metal = 0.74; rough = 0.41; }
  else if (mat == 6) { albedo = vec3(0.24, 0.225, 0.21); metal = 1.0; rough = 0.46; }
  else if (mat == 7) { albedo = vec3(0.012); metal = 0.2; rough = 0.6; }

  // per-plate tonal variation
  float tv = hash11(tseed * 91.7);
  if (mat <= 2) {
    albedo *= 0.92 + 0.16 * tv;
    if (tv > 0.975) albedo = albedo * 1.3 + 0.006;
    rough += (hash11(tseed * 37.3) - 0.5) * 0.12;
    // what reads from kilometres away: broad repaints, bronze refits and long
    // dark strakes, so the hull is never an even mosaic
    float zoneA = n3(L / (330.0 * D) + 0.17), zoneB = n3(L / (118.0 * D) + 0.61);
    albedo *= mix(0.62, 1.22, smoothstep(0.36, 0.64, zoneA));
    albedo = mix(albedo, albedo * vec3(1.42, 0.98, 0.66), smoothstep(0.56, 0.68, zoneB));
    albedo *= 1.0 - 0.42 * smoothstep(0.62, 0.72, n3(L / (57.0 * D) + 0.29));
    if (D > 0.5 && an.y < max(an.x, an.z)) {
      float strake = lineAA(abs(fract(L.y / 47.0 + 0.31) - 0.5) * 47.0, 2.2, foot);
      albedo *= 1.0 - strake * 0.55;
      ao *= 1.0 - strake * 0.35;
    }
  }

  // ---- sub-panel lines (two scales) ----
  bool hull = mat <= 5 || mat == 6;
  if (hull) {
    float S = 5.5 * D;
    float row = floor(q.y / S);
    float off = hash11(row * 17.0 + 3.0) * S * 3.0;
    float wcell = S * (1.2 + floor(hash11(row * 7.0) * 3.0) * 0.6);
    float cx = floor((q.x + off) / wcell);
    float dx = min(fract((q.x + off) / wcell), 1.0 - fract((q.x + off) / wcell)) * wcell;
    float dy = min(fract(q.y / S), 1.0 - fract(q.y / S)) * S;
    float seam = lineAA(min(dx, dy), 0.055 * D, foot);
    float cellR = hash13(vec3(cx, row, tseed));
    albedo *= 1.0 + (cellR - 0.5) * 0.18 * fw(S * 0.5, foot);
    rough += (cellR - 0.5) * 0.1;
    albedo *= 1.0 - seam * 0.65;
    ao *= 1.0 - seam * 0.4;
    height -= seam * 0.05 * D;
    height += (cellR - 0.5) * 0.05 * D * fw(S * 0.4, foot) * step(0.08 * D, min(dx, dy));
    // rivet rows along seams
    float rv = fw(0.35 * D, foot);
    if (rv > 0.0) {
      vec2 rp = vec2(fract(q.x / (0.62 * D)) - 0.5, (dy - 0.28 * D) / (0.62 * D));
      float dot_ = smoothstep(0.17, 0.09, length(rp)) * rv * step(0.35, cellR);
      height += dot_ * 0.025 * D;
      albedo *= 1.0 + dot_ * 0.4;
    }
    // small access hatches
    float S2 = 2.3 * D;
    vec2 hc = floor(q / S2);
    float hr = hash13(vec3(hc, tseed + 5.0));
    if (hr > 0.9) {
      vec2 f = (fract(q / S2) - 0.5) * S2;
      vec2 sz = vec2(0.32, 0.22 + 0.2 * fract(hr * 77.0)) * S2;
      vec2 dd = abs(f) - sz;
      float box = max(dd.x, dd.y);
      float rim = lineAA(abs(box), 0.05 * D, foot);
      albedo *= 1.0 - rim * 0.55;
      height -= rim * 0.035 * D;
      if (box < 0.0) { height += 0.025 * D * fw(S2 * 0.3, foot); albedo *= 0.88 + fract(hr * 31.0) * 0.3; }
    }
  }

  // ---- special plate types ----
  if (mat == 3) {
    float diag = fract((q.x + q.y) / (4.2 * D));
    float stripe = smoothstep(0.5 - foot / (4.2 * D), 0.5 + foot / (4.2 * D), abs(diag * 2.0 - 1.0));
    albedo = mix(vec3(0.27, 0.17, 0.035), vec3(0.022), stripe);
    metal = 0.15; rough = 0.55;
  } else if (mat == 4) {
    albedo = vec3(0.075, 0.062, 0.058); metal = 0.4; rough = 0.5;
    vec2 cell = vec2(3.6, 5.0) * D;
    vec2 gc = floor(vTile.xy / cell);
    vec2 guv = fract(vTile.xy / cell);
    float inside = step(0.8 * D, min(vTile.x, vTile.z - vTile.x)) * step(0.8 * D, min(vTile.y, vTile.w - vTile.y));
    if (gc.y == floor(vTile.w / cell.y * 0.5)) {
      float g = glyph(guv * vec2(1.25, 1.15) - vec2(0.12, 0.07), hash13(vec3(gc, tseed)) * 200.0, foot / cell.x) * inside;
      vec3 paint = hash11(tseed * 3.0) > 0.5 ? vec3(0.50, 0.46, 0.38) : vec3(0.36, 0.055, 0.03);
      albedo = mix(albedo, paint, g * (0.65 + 0.35 * nHi));
      metal = mix(metal, 0.0, g);
    }
    float bar = lineAA(abs(vTile.y - vTile.w * 0.16), 0.35 * D, foot) * inside;
    albedo = mix(albedo, vec3(0.36, 0.055, 0.03), bar);
  } else if (mat == 5) {
    albedo = vec3(0.06, 0.062, 0.065); metal = 0.8; rough = 0.4;
    float sl = abs(fract(q.x / (0.9 * D)) - 0.5) * 0.9 * D;
    float slot = lineAA(sl, 0.2 * D, foot) * step(0.9 * D, min(vTile.x, vTile.z - vTile.x)) * step(0.9 * D, min(vTile.y, vTile.w - vTile.y));
    albedo *= 1.0 - slot * 0.85;
    ao *= 1.0 - slot * 0.6;
    height -= slot * 0.18 * D;
  } else if (mat == 6) {
    float ring = lineAA(abs(fract(vTile.x / (3.1 * D)) - 0.5) * 3.1 * D, 0.2 * D, foot);
    albedo *= 0.6 + 0.5 * nMid;
    height += ring * 0.1 * D;
  }

  // ---- weathering ----
  if (mat <= 6) {
    // grime and vertical streaks
    float grime = smoothstep(0.45, 0.75, nLo) * 0.5 + smoothstep(0.55, 0.8, nMid) * 0.25;
    float streak = smoothstep(0.56, 0.8, n3(vec3(q.x / (2.4 * D), q.y / (31.0 * D), tseed)));
    albedo *= 1.0 - grime * 0.55 - streak * 0.28 * fw(1.5 * D, foot);
    rough += grime * 0.18 + streak * 0.08;
    // chipped paint along plate edges, exposing bare metal
    float edge = min(min(vTile.x, vTile.z - vTile.x), min(vTile.y, vTile.w - vTile.y));
    float chipN = n3(L / (1.3 * D) + 0.51);
    float chipN2 = n3(L / (0.33 * D) + 0.21);
    float chip = smoothstep(0.0, 0.12, (0.62 - edge / (1.15 * D)) * 0.5 + (chipN - 0.5) * 1.9 + (chipN2 - 0.5) * 0.9 - 0.28);
    chip *= fw(0.9 * D, foot) * step(edge, 3.0 * D) * smoothstep(0.42, 0.62, n3(L / (7.0 * D) + 0.83));
    // isolated flakes
    float flake = smoothstep(0.76, 0.8, chipN * 0.65 + chipN2 * 0.35 + (nLo - 0.5) * 0.3) * fw(0.5 * D, foot);
    chip = max(chip, flake);
    albedo = mix(albedo, vec3(0.42, 0.39, 0.36), chip);
    metal = mix(metal, 1.0, chip);
    rough = mix(rough, 0.3, chip);
    // scratches
    float sc = n3(vec3(q.x / (9.0 * D), (q.y + q.x * 0.18) / (0.28 * D), tseed * 0.7));
    float scratch = smoothstep(0.74, 0.8, sc) * fw(0.25 * D, foot) * smoothstep(0.4, 0.65, nMid);
    albedo = mix(albedo, albedo * 2.4 + 0.05, scratch * 0.6);
    rough -= scratch * 0.2;
    // micrometeorite pitting
    float pf = fw(0.3 * D, foot);
    if (pf > 0.0) {
      vec4 pn = n34(L / (3.4 * D));
      float pit = smoothstep(0.16, 0.08, pn.g) * pf;
      albedo *= 1.0 - pit * 0.6;
      height -= pit * 0.09 * D;
    }
    // surface grain
    height += (nFine - 0.5) * 0.012 * D * fw(0.2 * D, foot) + (nHi - 0.5) * 0.03 * D * fw(1.0 * D, foot);
    albedo *= 1.0 + (nHi - 0.5) * 0.22 * fw(1.0 * D, foot) + (nFine - 0.5) * 0.14 * fw(0.2 * D, foot);
    // carbon scoring around weapon ports
    if (scorch > 0.0) {
      float s = sat(scorch * (0.4 + 1.6 * smoothstep(0.25, 0.75, n3(L / (4.0 * D) + 0.9))));
      albedo = mix(albedo, vec3(0.008, 0.007, 0.006), s * 0.92);
      rough = mix(rough, 0.8, s);
      metal *= 1.0 - s * 0.7;
    }
    // frost collects on faces turned away from the star
    float shade = smoothstep(0.05, -0.45, dot(Ln, uSunLocal));
    if (shade > 0.0) {
      float fr = smoothstep(0.52, 0.78, n3(L / (14.0 * D) + 0.4) * 0.6 + n3(L / (1.9 * D)) * 0.4) * shade;
      fr = max(fr, shade * smoothstep(0.5 * D, 0.0, edge) * 0.5 * nHi);
      albedo = mix(albedo, vec3(0.46, 0.52, 0.60), fr * 0.62);
      rough = mix(rough, 0.34 + 0.4 * nFine, fr);
      metal *= 1.0 - fr * 0.6;
    }
  }

  // ---- functional materials ----
  if (mat == 8) { // electromagnetic coil
    float wind = abs(fract(vTile.x / (2.6 * D)) - 0.5);
    albedo = vec3(0.36, 0.17, 0.085) * (0.7 + 0.6 * smoothstep(0.1, 0.4, wind)); metal = 1.0; rough = 0.34;
    height += smoothstep(0.35, 0.15, wind) * 0.35 * D * fw(2.0 * D, foot);
    float g = vInst.z;
    if (g > 0.0) {
      float T = mix(1500.0, 9500.0, sat(pow(g, 1.6) * 0.8));
      float pat = 0.35 + 1.1 * smoothstep(0.2, 0.45, wind) + (nHi - 0.5);
      emis += blackbody(T) * pow(g, 1.9) * 17.0 * max(pat, 0.1);
      albedo *= 1.0 - sat(g) * 0.7;
    }
  } else if (mat == 9) { // drive nozzle interior
    albedo = vec3(0.02); metal = 0.7; rough = 0.45;
    float rad = sat(vTile.y);
    // cooling rings ribbed down the bell, a hot throat seen through them
    float core = vData.w;
    float ribs = 0.3 + 0.7 * smoothstep(0.15, 0.35, abs(fract(L.x / (5.2 * D)) - 0.5));
    // a throat seen down the bell: dim at the wall, a searing pinpoint core, boiling in between
    float k = sat(core * 2.0 - 1.0);
    float boil = smoothstep(0.32, 0.68, n3(L / (2.6 * D) + vec3(uTime * 11.0, 0.0, 0.0)));
    float disc = 0.08 + (0.5 + 1.6 * boil) * k * k + 22.0 * pow(k, 7.0);
    vec3 nc = mix(vec3(0.11, 0.27, 1.0), vec3(0.75, 0.86, 1.0), sat(k * k * k + uThrust - 0.6));
    float turb = 0.55 + 0.9 * n3(L / (9.0 * D) + uTime * 3.0);
    emis += nc * uThrust * (core > 0.5 ? disc : (0.45 + 0.7 * ribs * ribs) * (0.35 + 1.3 * boil)) * turb;
    emis += thermalEmit(1200.0 + 900.0 * uThrust) * 0.8;
  } else if (mat == 10) { // radiator fin
    albedo = vec3(0.028, 0.026, 0.025); metal = 0.7; rough = 0.38;
    float tube = abs(fract(L.x / (7.0 * D)) - 0.5);
    float rib = lineAA(abs(fract(L.z / (31.0 * D)) - 0.5) * 31.0 * D, 0.8 * D, foot);
    height += smoothstep(0.3, 0.12, tube) * 0.4 * D * fw(5.0 * D, foot);
    float rootness = sat(1.0 - vTile.y / max(vTile.w, 1.0));
    float T = uRadT * (0.64 + 0.5 * rootness * rootness) * (0.9 + 0.2 * n3(L / (47.0 * D) + uTime * 0.07));
    float pipe = mix(0.5, 0.25 + 0.95 * smoothstep(0.32, 0.1, tube), fw(4.0 * D, foot));
    // framed coolant panels: dark spars and rim, each panel running at its own heat
    float uu = vTile.x / max(vTile.z, 1.0) * 7.0;
    float spar = lineAA(abs(fract(uu + 0.5) - 0.5) * vTile.z / 7.0, 2.2, foot);
    float edge = min(min(vTile.x, vTile.z - vTile.x), min(vTile.y, vTile.w - vTile.y));
    float rim = 1.0 - smoothstep(2.2, 3.2 + foot, edge);
    float pane = 0.62 + 0.62 * hash11(floor(uu) + uSeed * 7.0);
    float header = lineAA(abs(fract(vTile.y / max(vTile.w, 1.0) * 3.0 + 0.5) - 0.5) * vTile.w / 3.0, 1.4, foot);
    float tubes = lineAA(abs(fract(vTile.x / 5.5) - 0.5) * 5.5, 0.7, foot) * 0.45;
    float frame = max(max(max(spar, rim), header * 0.8), tubes);
    emis += thermalEmit(T * (0.94 + 0.09 * pane)) * 12.0 * pipe * pane * (1.0 - rib * 0.85) * (1.0 - frame * 0.93);
    albedo *= 1.0 - rib * 0.4;
    albedo = mix(albedo, vec3(0.11, 0.095, 0.085), frame);
    height += frame * 0.5;
  } else if (mat == 11) { // dark armoured glass
    albedo = vec3(0.012, 0.004, 0.003); metal = 0.1; rough = 0.04; cc = 1.0;
    rough += smoothstep(0.7, 0.8, n3(vec3(q.x / (3.0 * D), q.y / (0.2 * D), 0.0))) * 0.12;
  } else if (mat == 12) { // red-lit bridge window with hulking silhouettes
    albedo = vec3(0.006); metal = 0.0; rough = 0.08; cc = 1.0;
    float u = vTile.x / max(vTile.w, 1e-3), v = vTile.y / max(vTile.w, 1e-3);
    float mul = smoothstep(0.045, 0.07, abs(fract(u / 1.15) - 0.5) - 0.0) ;
    float sil = 0.0;
    float cu = floor(u / 1.7);
    if (hash11(cu + tseed) > 0.55) {
      vec2 p = vec2(fract(u / 1.7) * 1.7 - 0.85 + (hash11(cu * 3.0) - 0.5) * 0.5, v);
      float head = length((p - vec2(0.0, 0.56)) * vec2(1.0, 1.15)) - 0.13;
      float sh = length(max(abs(p - vec2(0.0, 0.18)) - vec2(0.28, 0.17), 0.0)) - 0.13;
      sil = smoothstep(0.02, -0.02, min(head, sh));
    }
    float lightv = 0.5 + 0.8 * smoothstep(0.1, 0.9, v) + 0.6 * step(0.82, n3(vec3(u * 3.1, v * 5.0, uTime * 0.4)));
    emis += vec3(1.0, 0.12, 0.045) * 1.7 * lightv * (1.0 - sil * 0.93) * (0.35 + 0.65 * mul);
  } else if (mat == 13) { // interior decks laid open by the cut
    albedo = vec3(0.05, 0.045, 0.04); metal = 0.6; rough = 0.6;
    vec2 g = abs(fract(q / (6.0 * D)) - 0.5) * 6.0 * D;
    albedo *= 1.0 - lineAA(min(g.x, g.y), 0.2 * D, foot) * 0.6;
    albedo *= 0.6 + nMid;
    // torn edges stay incandescent after the cut passes
    if (scorch > 0.0 && uCut.z > 0.0) {
      float age = uTime - (uCut.w + (uCut.y - L.x) / uCut.z);
      if (age > 0.0) {
        float torn = smoothstep(0.35, 0.72, n3(L / 11.0 + 0.3) * 0.7 + n3(L / 2.7) * 0.5 + (scorch - 0.8) * 0.5);
        float T = 950.0 + 2300.0 * exp(-age / 3.5) * (0.7 + 0.6 * n3(L / 7.0 + uTime * 0.3));
        emis += thermalEmit(T) * scorch * (torn * 10.0 + 0.4);
        albedo *= 0.4;
      }
    }
    vec2 lc = floor(q / (9.0 * D));
    float lr = hash13(vec3(lc, 3.0));
    if (lr > 0.72) {
      vec2 f = abs(fract(q / (9.0 * D)) - 0.5);
      float flick = step(0.45, n3(vec3(lc * 0.17, uTime * 2.3)));
      emis += vec3(1.0, 0.75, 0.45) * step(max(f.x * 0.5, f.y), 0.06) * 6.0 * flick;
    }
  } else if (mat == 14) { // launch-bay work lighting
    albedo = vec3(0.11, 0.1, 0.09); metal = 0.45; rough = 0.55;
    float strip = lineAA(abs(fract(vTile.x / 9.0) - 0.5) * 9.0, 0.22, foot) * step(0.6, min(vTile.y, vTile.w - vTile.y));
    emis += vec3(1.0, 0.62, 0.30) * strip * 9.0;
    vec2 g = abs(fract(q / 3.0) - 0.5) * 3.0;
    albedo *= 1.0 - lineAA(min(g.x, g.y), 0.08, foot) * 0.6;
  }

  // ---- battle damage: gouges that glow and cool ----
  for (int i = 0; i < 8; i++) {
    float r = uScar[i].w;
    if (r <= 0.0) continue;
    float age = uTime - uScarT[i];
    if (age < 0.0) continue;
    float d = length(L - uScar[i].xyz) / r;
    if (d > 2.2) continue;
    float wob = n3(L / (r * 0.7) + 0.2) - 0.5;
    float dd = d + wob * 1.1;
    float charv = smoothstep(1.7, 0.5, dd);
    albedo = mix(albedo, vec3(0.006), charv);
    rough = mix(rough, 0.85, charv);
    float cracks = smoothstep(0.1, 0.02, abs(n3(L / (r * 0.35)) - 0.5));
    float hot = smoothstep(0.85, 0.25, dd) * (0.25 + cracks) + cracks * smoothstep(1.35, 0.7, dd) * 0.5;
    float T = 900.0 + 2500.0 * exp(-age / 2.2) * (0.6 + n3(L / (r * 0.4) + uTime * 0.2) * 0.8);
    emis += thermalEmit(T) * hot * 9.0;
    height -= charv * r * 0.06;
  }
  // re-entry heating of the faces that lead the fall
  if (uHeat > 0.0) {
    float lead = sat(dot(Ln, uHeatDir) * 0.8 + 0.35);
    float patch_ = smoothstep(0.38, 0.72, n3(L / 41.0 - uHeatDir * uTime * 0.9) * 0.65 + n3(L / 9.0 - uHeatDir * uTime * 3.0) * 0.45);
    emis += thermalEmit(1150.0 + 1500.0 * patch_ * lead) * uHeat * lead * lead * (0.25 + patch_) * 5.0;
    albedo *= 1.0 - 0.6 * uHeat * lead;
  }
  // the lance cut: a molten trench that follows the beam from bow to stern
  if (uCut.z > 0.0 && uTime > uCut.w && L.x > uCut.x - 8.0) {
    float tp = uCut.w + (uCut.y - L.x) / uCut.z;
    float age = uTime - tp;
    if (age > -0.03) {
      float yc = vData.w;
      float dist = abs(L.y - (8.0 * sin(L.x * 0.011) + 5.0 * sin(L.x * 0.037 + 1.7)));
      float wob = (n3(L / 29.0) - 0.5) * 34.0 + (n3(L / 7.5) - 0.5) * 13.0 + (n3(L / 2.3) - 0.5) * 4.5;
      float dd = dist + wob;
      // a thin ragged lip stays white hot; behind it the plating slumps into crust and bright veins
      float lip = smoothstep(7.0, 1.0, dd);
      float melt = smoothstep(27.0, 5.0, dd);
      float halo = smoothstep(64.0, 12.0, dd);
      albedo = mix(albedo, vec3(0.004), halo * 0.88);
      rough = mix(rough, 0.8, halo);
      float cool = exp(-max(age, 0.0) / 1.5);
      float vein = smoothstep(0.075, 0.0, abs(n3(L * vec3(0.075, 0.21, 0.075) + 3.1) - 0.5));
      float open_ = smoothstep(0.47, 0.66, n3(L / 5.0 + 7.0) * 0.55 + n3(L / 19.0 + 1.3) * 0.55);
      float T = 1050.0 + 3100.0 * cool * (0.4 + 1.2 * n3(L / 11.0 + uTime * 0.45));
      emis += thermalEmit(T) * (lip * (5.0 + 11.0 * open_) + melt * (1.0 - lip) * (vein * 6.0 + open_ * 2.4) * (0.3 + 0.7 * cool));
      emis += thermalEmit(1450.0) * halo * (1.0 - melt) * smoothstep(0.68, 0.8, n3(L / 4.0 + 5.0)) * 2.2;
      height -= melt * (1.0 - open_) * 1.4;
    }
  }

  if (height != 0.0) N = bumpNormal(N, vWorld, height);
  // specular anti-aliasing: where plates and greebles fall below a pixel, their glints widen instead of sparkling
  {
    vec3 dnx = dFdx(N), dny = dFdy(N);
    float nv = min(0.5 * (dot(dnx, dnx) + dot(dny, dny)), 0.22);
    rough = sqrt(rough * rough + nv * 1.8);
    rough = max(rough, smoothstep(0.08, 0.9, length(fwidth(vWorld))) * 0.66);
  }
  gA = vec4(albedo, sat(metal));
  gB = vec4(N, clamp(rough, 0.03, 1.0));
  gC = vec4(emis, film);
  gD = vec4(vViewZ, ao, cc, 1.0);
  if (uDebugBack > 0.5 && !gl_FrontFacing) { gA = vec4(0.0); gC = vec4(3.0, 0.0, 3.0, 0.0); }
}`;

// ------------------------------ Veyl (grown) ---------------------------------
const VEYL_FRAG = /* glsl */ `
${GLSL_COMMON}
${GLSL_NOISE_TEX}
${GLSL_GBUF_OUT}
${GLSL_SURF_COMMON}
uniform float uDetail, uSeed, uTime, uActivity, uHit, uHero, uThrust, uDebugBack;
uniform vec3 uSunLocal;
uniform vec4 uScar[8];
uniform float uScarT[8];

// branching bioluminescent veins: ridges of warped noise
float veins(vec3 p, float foot, float D, out float flow) {
  vec3 w = vec3(n3(p * 0.37), n3(p * 0.37 + 0.31), n3(p * 0.37 + 0.67)) - 0.5;
  vec3 q = p + w * 1.35;
  float a = abs(texture(uNoise3, q * 0.42).a - 0.5);
  float b = abs(texture(uNoise3, q * 1.07 + 0.5).a - 0.5);
  flow = n3(p * 0.9 + 0.2);
  float f = foot / (D * 40.0);
  float main_ = smoothstep(0.016 + f, 0.002, a);
  float fine = smoothstep(0.011 + f * 2.0, 0.001, b) * smoothstep(0.1, 0.02, a);
  return main_ + fine * 0.55;
}

void main() {
  int mat = int(vMat + 0.5);
  float s = vData.y;   // growth coordinate
  float t = vData.z;   // around coordinate
  vec3 N = normalize(vWorldN);
  if (!gl_FrontFacing) N = -N;
  vec3 L = vLocal;
  vec3 Ln = normalize(vLocalN);
  float D = uDetail;
  float foot = max(length(fwidth(L)), 1e-3) * 0.75;
  vec3 V = -normalize(vWorld);

  vec3 albedo = vec3(0.01);
  float metal = 0.0, rough = 0.12, ao = 1.0, cc = 1.0, film = 0.0;
  vec3 emis = vec3(0.0);
  float height = 0.0;

  float nA = n3(L / (91.0 * D) + uSeed * 0.07);
  float nB = n3(L / (19.0 * D) + 0.43);
  float nC = n3(L / (3.7 * D) + 0.17);
  float nD = n3(L / (0.8 * D) + 0.71);

  // growth rings: irregularly spaced ridges across the growth coordinate
  float small = step(uDetail, 0.1);   // fighter-sized hulls are polished smoother
  float gs = s * 1.0 + ((nB - 0.5) * 0.8 + (nA - 0.5) * 2.2) * mix(1.0, 0.28, small);
  float ringPhase = gs * 1.0;
  float rid = hash11(floor(ringPhase) + uSeed * 3.1);
  float rf = fract(ringPhase);
  float ringFw = fwidth(ringPhase);
  float ringVis = smoothstep(0.7, 0.2, ringFw);
  float ridge = (smoothstep(0.0, 0.7, rf) - smoothstep(0.86, 1.0, rf)) * ringVis;
  float micro = (abs(fract(ringPhase * 7.0 + nC) - 0.5) * 2.0) * smoothstep(0.12, 0.03, ringFw);

  if (mat == 20 || mat == 21 || mat == 25) {
    // nacre over obsidian glass
    // vData.x interpolates smoothly even though the branch id is flat, so zones never saw-tooth
    float nacre = smoothstep(0.40, 0.60, nA * 0.55 + nB * 0.3 + rid * 0.3 + (mat == 25 ? 0.0 : mix(-0.20, 0.27, sat(vData.x - 20.0))));
    vec3 obs = vec3(0.007, 0.007, 0.011);
    vec3 pearl = mix(vec3(0.27, 0.255, 0.28), vec3(0.60, 0.565, 0.52), smoothstep(0.35, 0.75, nB * 0.55 + rid * 0.45));
    if (mat == 25) pearl *= 0.55;
    albedo = mix(obs, pearl, nacre);
    metal = mix(0.0, 0.48, nacre);
    rough = mix(0.075, 0.23, nacre) + (nD - 0.5) * 0.08 * (1.0 - 0.8 * small) + (1.0 - rid) * 0.05 * (1.0 - 0.6 * small);
    if (uHero > 0.5) { albedo *= mix(1.0, 0.62, nacre); }
    // interference film: thickness drifts with growth, so colour bands follow the rings
    float swirl = n3(L / (67.0 * D) + nB * 0.55 + 0.9);
    float thick = mix(230.0 + 420.0 * swirl + 90.0 * rid + 25.0 * (nC - 0.5) + 30.0 * micro,
                      308.0 + 66.0 * swirl + 14.0 * rid + 6.0 * micro + (uHero > 0.5 ? -48.0 : 0.0), small);
    film = thick / 1000.0 + (nacre < 0.5 ? 2.0 : 0.0); // +2 marks the weak obsidian film
    albedo *= 1.0 - 0.45 * smoothstep(0.88, 0.99, rf) * ringVis;
    ao *= 0.78 + 0.22 * smoothstep(0.0, 0.35, rf);
    height += (ridge * 0.55 * D + micro * 0.07 * D + (nC - 0.5) * 0.09 * D * fw(2.5 * D, foot) + (nD - 0.5) * 0.008 * D * fw(0.6 * D, foot)) * mix(1.0, 0.16, small);
    // obsidian micro-scratches and chips
    float scr = smoothstep(0.76, 0.82, n3(vec3(L.x / (6.0 * D), (L.y + L.z) / (0.22 * D), L.z / (5.0 * D)))) * fw(0.3 * D, foot);
    rough += scr * 0.16;
    // frost-dust in the grooves on the shaded side
    float shade = smoothstep(0.0, -0.5, dot(Ln, uSunLocal));
    albedo = mix(albedo, vec3(0.2, 0.24, 0.3), shade * smoothstep(0.62, 0.8, nC) * 0.35 * (1.0 - 0.85 * small));

    // veins
    float flow;
    float vscale = uHero > 0.5 ? 1.9 : 1.0;
    float v = veins(L * vec3(0.5, 1.0, 1.0) / (82.0 * D) * vscale + uSeed, foot * 0.6, D, flow);
    float region = smoothstep(0.46, 0.68, n3(L / (230.0 * D) + 0.77 + uSeed * 0.13));
    float halo = 0.0;
    if (uHero > 0.5) {
      // the hero Glaive: chevron veins in deep violet, unmistakable at any distance
      float wob = (n3(L / 1.9 + 0.31) - 0.5) * 0.75 + (n3(L / 0.55) - 0.5) * 0.16;
      float chev = abs(fract((L.x + abs(L.z) * 0.9 - pow(abs(L.z) / 5.0, 2.0) + wob) / 2.35) - 0.5) * 2.35;
      float taper = smoothstep(0.5, 1.4, abs(L.z)) * (1.0 - 0.75 * smoothstep(3.5, 9.0, abs(L.z)));
      float c = lineAA(chev, 0.030 * taper, foot) * step(0.01, taper);
      float sd = abs(abs(L.z) - 0.95 - 0.12 * sin(L.x * 1.4) - wob * 0.25);
      float aft = 1.0 - smoothstep(2.0, 4.0, L.x);
      float spine = lineAA(sd, 0.014, foot) * aft;
      // light bleeding up through the nacre around each vein
      halo = exp(-chev / 0.085) * taper * 0.085 + exp(-sd / 0.06) * aft * 0.06;
      v = max(v * 0.22, max(c, spine));
      region = max(region, 0.85);
    }
    float rate = 0.7 + uActivity * 3.0;
    float phase = uTime * rate - s * 0.09 - flow * 2.4 + uSeed;
    float beat = 0.28 + 0.72 * pow(0.5 + 0.5 * sin(phase * 6.2831853), 3.0);
    vec3 vc = mix(vec3(0.04, 0.78, 1.0), vec3(0.45, 0.16, 1.0), smoothstep(0.38, 0.66, nA));
    if (uHero > 0.5) vc = vec3(0.36, 0.05, 1.0);
    float vein = v * region;
    emis += vc * (vein + halo) * beat * (0.9 + 2.6 * uActivity + 5.0 * uHit) * (uHero > 0.5 ? 1.5 : 1.0);
    albedo = mix(albedo, vc * 0.08, sat(vein) * 0.8);
    rough = mix(rough, 0.18, sat(vein));
    height -= sat(v) * 0.12 * D * fw(1.5 * D, foot) * (1.0 - 0.75 * small);
  } else if (mat == 23) { // crystal spines
    float tip = vData.z;
    albedo = vec3(0.012, 0.018, 0.034); metal = 0.1; rough = 0.025 + nD * 0.02;
    film = 2.0 + (330.0 + 380.0 * nB) / 1000.0;
    float stri = abs(fract(vTile.x / (2.3 * D) + nC * 2.0) - 0.5);
    height += smoothstep(0.25, 0.0, stri) * 0.05 * D * fw(1.0 * D, foot);
    float core = pow(sat(dot(N, V)), 1.5);
    float pulse_ = 0.65 + 0.35 * sin(uTime * (1.4 + uActivity * 6.0) + L.x * 0.02 + L.y * 0.03);
    // internal fractures seen at a second, parallax depth
    vec3 deep = L - normalize(vLocalN) * 7.0 * D + vec3(dot(V, N)) * 3.0 * D;
    float plane1 = smoothstep(0.035, 0.0, abs(n3(deep * vec3(0.9, 2.1, 2.1) / (26.0 * D)) - 0.5));
    float plane2 = smoothstep(0.06, 0.0, abs(n3(deep * vec3(2.3, 0.8, 1.7) / (19.0 * D) + 0.4) - 0.52));
    float inner = smoothstep(0.50, 0.78, n3(L / (31.0 * D) + vec3(0.0, uTime * 0.05, 0.0)));
    vec3 hue = mix(vec3(0.08, 0.5, 0.95), vec3(0.4, 0.17, 0.95), nA);
    emis += hue * (0.015 + 0.28 * inner * core + (plane1 * 0.34 + plane2 * 0.12) * (0.3 + inner) + 0.9 * tip * tip * tip + 2.4 * uActivity * (0.2 + tip)) * pulse_;
  } else if (mat == 24) { // translucent hull panel over lit interior chambers
    albedo = vec3(0.012, 0.016, 0.022); rough = 0.09; film = 2.0 + 0.34;
    // interior mapping: chambers on two parallax layers behind the shell
    vec3 T1 = normalize(dFdx(vLocal)), T2 = normalize(dFdy(vLocal));
    vec3 wT1 = normalize(dFdx(vWorld)), wT2 = normalize(dFdy(vWorld));
    vec3 inward = -(T1 * dot(V, wT1) + T2 * dot(V, wT2)) / max(dot(V, N), 0.25);
    vec3 acc = vec3(0.0);
    for (int k = 0; k < 3; k++) {
      float depth = (6.0 + float(k) * 11.0) * D;
      vec3 p = L + inward * depth - Ln * depth;
      float w = n3(p / (47.0 * D) + float(k) * 0.37);
      float wall = smoothstep(0.30, 0.16, n34(p / (62.0 * D) + 0.2).g);
      float room = smoothstep(0.48, 0.62, w);
      float flr = lineAA(abs(fract(p.y / (13.0 * D)) - 0.5) * 13.0 * D, 1.1 * D, foot);
      float col = lineAA(abs(fract(p.x / (21.0 * D)) - 0.5) * 21.0 * D, 1.4 * D, foot);
      vec3 hue = mix(vec3(0.08, 0.55, 0.78), vec3(0.95, 0.55, 0.22), smoothstep(0.55, 0.68, n3(p / (88.0 * D))));
      acc += hue * room * (1.0 - flr * 0.85) * (1.0 - col * 0.6) * (1.0 - wall * 0.7) / (1.0 + float(k) * 0.9);
    }
    vec2 cellN = n34(L / (105.0 * D) + 0.5).gg;
    float frame = smoothstep(0.30, 0.40, 1.0 - cellN.x);
    frame *= smoothstep(0.05, 0.12, n34(L / (38.0 * D) + 0.15).g);
    emis += acc * 1.25 * (0.06 + 0.94 * frame) * (0.85 + 0.15 * sin(uTime * 0.8 + s));
    albedo = mix(vec3(0.2, 0.18, 0.17), albedo, frame);
    height += ridge * 0.4 * D;
  } else if (mat == 26) { // the Veyl: tall, faintly luminous, seen only in silhouette
    albedo = vec3(0.004, 0.006, 0.009); rough = 0.55; cc = 0.25;
    float rim = pow(1.0 - sat(dot(N, V)), 3.0);
    float faint = n3(L / 0.045 + vec3(0.0, uTime * 0.11, 0.0));
    emis += vec3(0.22, 0.62, 0.9) * rim * 0.24 + vec3(0.1, 0.3, 0.45) * 0.01 * smoothstep(0.55, 0.8, faint);
    if (small > 0.5) { // key light from the glyph HUD ahead, violet kick from the side
      vec3 d1 = vec3(2.25, 0.9, -0.05) - L, d2 = vec3(1.6, 0.8, -0.55) - L;
      float k1 = pow(sat(dot(Ln, normalize(d1))), 2.0) / (1.0 + dot(d1, d1) * 1.2);
      float k2 = pow(sat(dot(Ln, normalize(d2)) * 0.8 + 0.2), 2.0) / (1.0 + dot(d2, d2) * 2.0);
      emis += vec3(0.05, 0.45, 0.65) * k1 * 0.22 + vec3(0.3, 0.1, 0.7) * k2 * 0.09;
    }
  } else if (mat == 29) { // cockpit liner: black glass traced with faint instrument light
    albedo = vec3(0.003, 0.003, 0.0045); metal = 1.0; rough = 0.75; cc = 0.0; ao = 0.2;
    vec2 q = L.xz - vec2(2.35, 0.0);
    float r = length(q), a = atan(q.y, q.x);
    float ringsT = lineAA(abs(fract(r * 6.0) - 0.5) / 6.0, 0.0022, foot) * step(0.3, hash11(floor(r * 6.0)));
    float spokes = lineAA(abs(fract(a * 5.0 + hash11(floor(r * 6.0)) * 7.0) - 0.5) * r / 5.0, 0.002, foot) * step(0.6, hash11(floor(r * 6.0) + 3.0));
    float run = 0.5 + 0.5 * sin(uTime * 2.4 - r * 7.0);
    emis += vec3(0.05, 0.5, 0.75) * (ringsT * step(0.45, n3(vec3(a * 0.7, r * 3.0, 0.2))) + spokes) * (0.05 + 0.12 * run);
    vec3 d1 = vec3(2.2, 0.8, 0.0) - L;
    emis += vec3(0.04, 0.35, 0.55) * 0.012 / (0.25 + dot(d1, d1));
  } else if (mat == 27) { // lance emitter core
    albedo = vec3(0.02); rough = 0.1;
    emis += vec3(0.45, 0.8, 1.0) * (1.2 + 26.0 * uActivity) * (0.7 + 0.6 * n3(L / (5.0 * D) + uTime));
  }

  for (int i = 0; i < 8; i++) {
    float r = uScar[i].w;
    if (r <= 0.0) continue;
    float age = uTime - uScarT[i];
    if (age < 0.0) continue;
    float d = length(L - uScar[i].xyz) / r;
    if (d > 2.4) continue;
    float wob = n3(L / (r * 0.6) + 0.2) - 0.5;
    float dd = d + wob * 1.3;
    float charv = smoothstep(1.8, 0.55, dd);
    albedo = mix(albedo, vec3(0.012, 0.010, 0.010), charv);
    film *= 1.0 - step(0.5, charv);
    rough = mix(rough, 0.75, charv);
    metal *= 1.0 - charv;
    float cracks = smoothstep(0.085, 0.015, abs(n3(L / (r * 0.33)) - 0.5));
    float hot = smoothstep(0.55, 0.1, dd) * (0.08 + cracks) + cracks * smoothstep(1.15, 0.6, dd) * 0.3;
    float T = 900.0 + 2400.0 * exp(-age / 2.6) * (0.6 + n3(L / (r * 0.4) + uTime * 0.15) * 0.8);
    emis += thermalEmit(T) * hot * 5.5 + vec3(0.2, 0.5, 1.0) * cracks * smoothstep(1.2, 0.4, dd) * exp(-age / 1.2) * 2.0;
    height -= charv * r * 0.08;
  }

  if (height != 0.0) N = bumpNormal(N, vWorld, height);
  // specular anti-aliasing: where plates and greebles fall below a pixel, their glints widen instead of sparkling
  {
    vec3 dnx = dFdx(N), dny = dFdy(N);
    float nv = min(0.5 * (dot(dnx, dnx) + dot(dny, dny)), 0.22);
    rough = sqrt(rough * rough + nv * 0.5);
    rough = max(rough, smoothstep(0.4, 4.0, length(fwidth(vWorld))) * 0.3);
  }
  gA = vec4(albedo, sat(metal));
  gB = vec4(N, clamp(rough, 0.03, 1.0));
  gC = vec4(emis, film);
  gD = vec4(vViewZ, ao, cc, 2.0);
  if (uDebugBack > 0.5 && !gl_FrontFacing) { gA = vec4(0.0); gC = vec4(3.0, 0.0, 3.0, 0.0); }
}`;

// ------------------------------- ice rock ------------------------------------
const ROCK_FRAG = /* glsl */ `
${GLSL_COMMON}
${GLSL_NOISE_TEX}
${GLSL_GBUF_OUT}
${GLSL_SURF_COMMON}
uniform float uDetail;
void main() {
  vec3 N = normalize(vWorldN);
  vec3 L = vLocal;
  float seed = vInst.x;
  float scale = max(vInst.y, 0.3);
  vec3 p = L / scale * 1.0 + seed * 7.13;
  float foot = max(length(fwidth(vWorld)), 1e-3) * 0.75;
  float nA = n3(p * 0.21);
  float nB = n3(p * 0.9 + 0.4);
  float nC = n3(p * 2.6 + 0.2);
  float nD = n3(p * 11.0);
  // compacted water ice under patchy fine frost, a thin tholin-red dust veneer
  vec3 ice = mix(vec3(0.27, 0.30, 0.35), vec3(0.52, 0.52, 0.51), smoothstep(0.32, 0.68, nB));
  vec3 dirt = mix(vec3(0.115, 0.092, 0.074), vec3(0.285, 0.232, 0.180), nC);
  float dusty = hash11(floor(seed * 13.0) + 0.37);   // some blocks are far dirtier than others
  float d = smoothstep(0.36, 0.7, nA * 0.7 + nB * 0.3 + (dusty - 0.5) * 0.45) * (0.42 + 0.58 * dusty);
  vec3 albedo = mix(ice, dirt, d);
  albedo *= 0.86 + 0.28 * nC;
  albedo *= mix(vec3(1.06, 0.97, 0.85), vec3(0.93, 0.99, 1.07), hash11(floor(seed * 29.0) + 1.7)) * mix(0.62, 1.12, hash11(floor(seed * 17.0) + 4.1));
  // fracture sheets: flat clear faces separated by sharp steps
  float sheet = n3(p * vec3(1.5, 2.3, 1.1) + 3.3);
  float fresh = smoothstep(0.52, 0.58, sheet) * (1.0 - d * 0.8);
  albedo = mix(albedo, vec3(0.36, 0.53, 0.76), fresh * 0.65);
  float rough = mix(mix(0.68, 0.92, d), 0.16, fresh) + (nD - 0.5) * 0.08 * (1.0 - fresh);
  // granular regolith: pits and grains that survive close passes
  float grain = n3(p * 31.0 + 2.2);
  albedo *= 1.0 + (grain - 0.5) * 0.5 * fw(0.03 * scale, foot);
  float pit = smoothstep(0.62, 0.78, n3(p * 6.3 + 9.0));
  albedo *= 1.0 - 0.32 * pit;
  float h = (nB - 0.5) * 0.075 * scale + (nC - 0.5) * 0.011 * scale * fw(0.3 * scale, foot) * (1.0 - fresh)
          + (nD - 0.5) * 0.0022 * scale * fw(0.07 * scale, foot) + fresh * 0.012 * scale;
  float crack = smoothstep(0.011, 0.0, abs(n3(p * 1.1 + 0.8) - 0.5)) * fw(0.1 * scale, foot) * smoothstep(0.54, 0.7, n3(p * 0.47 + 5.1));
  albedo = mix(albedo, albedo * vec3(0.5, 0.62, 0.8), crack * 0.5);
  h -= crack * 0.012 * scale + pit * 0.006 * scale * fw(0.12 * scale, foot);
  h += (grain - 0.5) * 0.0009 * scale * fw(0.03 * scale, foot);
  N = bumpNormal(N, vWorld, h);
  // light that enters the ice and leaves through thin edges when backlit
  vec3 V = -normalize(vWorld);
  vec3 sunW = vec3(0.9142, 0.3347, 0.2228);
  float back = pow(sat(dot(-V, sunW)), 3.0);
  float edge = pow(1.0 - sat(abs(dot(normalize(vWorldN), V))), 2.0);
  vec3 sss = vec3(0.30, 0.52, 0.85) * (back * (edge * 0.55 + fresh * 0.12) + crack * 0.02) * (1.0 - d);
  // light scattered between ring particles keeps the night faces readable
  sss += albedo * mix(vec3(0.020, 0.024, 0.034), vec3(0.075, 0.055, 0.038), sat(dot(N, vec3(0.02, -0.15, -0.99)) * 0.6 + 0.4)) * 0.75;
  gA = vec4(albedo, 0.0);
  gB = vec4(N, clamp(rough, 0.04, 1.0));
  gC = vec4(sss, 0.0);
  gD = vec4(vViewZ, 0.9, fresh * 0.6, 3.0);
}`;

// ------------------- emissive instanced lights (windows, strobes) ------------
const LAMP_VERT = /* glsl */ `
in vec4 aData;
in vec4 aTile;
in vec4 aInst;    // rgb colour, w = blink phase (0 = steady, >0 = strobe period)
uniform float uTime, uRecoilX, uRecoilAmp, uPixAng, uMinPx;
out vec3 vCol;
out float vViewZ;
out vec2 vT;
out vec3 vWorldN;
void main() {
  vec3 pos = (instanceMatrix * vec4(position, 1.0)).xyz;
  vec3 centre = instanceMatrix[3].xyz;
  vec3 col = aInst.rgb;
  if (aInst.w > 0.0) {
    float ph = fract(uTime / aInst.w + hash(centre.x * 0.013 + centre.z * 0.07));
    col *= (step(ph, 0.06) + step(abs(ph - 0.14), 0.025)) * 1.0 + 0.015;
  }
  // keep sub-pixel lamps from shimmering: grow to a minimum size and dim to match
  vec4 wc = modelMatrix * vec4(centre, 1.0);
  float dist = length(wc.xyz);
  float size = length(instanceMatrix[0].xyz);
  float minSize = dist * uPixAng * uMinPx;
  float grow = max(1.0, minSize / max(size, 1e-3));
  pos = centre + (pos - centre) * grow;
  col /= pow(grow, 1.6);
  if (uRecoilAmp > 0.0) {
    float d = (pos.x - uRecoilX) / 110.0;
    pos.x -= uRecoilAmp * exp(-d * d);
  }
  vCol = col;
  vT = aTile.xy / max(aTile.zw, vec2(1e-3));
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vec4 vp = viewMatrix * wp;
  vViewZ = -vp.z;
  vWorldN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * vp;
}`;
const LAMP_FRAG = /* glsl */ `
precision highp float;
${GLSL_GBUF_OUT}
in vec3 vCol;
in float vViewZ;
in vec2 vT;
in vec3 vWorldN;
void main() {
  gA = vec4(0.01, 0.01, 0.012, 0.0);
  gB = vec4(normalize(vWorldN), 0.2);
  gC = vec4(vCol, 0.0);
  gD = vec4(vViewZ, 1.0, 0.0, 5.0);
}`;

function makeShipUniforms(extra = {}) {
  const scar = [];
  for (let i = 0; i < 8; i++) scar.push(new THREE.Vector4(0, 0, 0, 0));
  return Object.assign({
    uTime: GLOBAL_U.uTime, uNoise3: GLOBAL_U.uNoise3, uDebugBack: GLOBAL_U.uDebugBack,
    uDetail: { value: 1 }, uSeed: { value: 0 }, uThrust: { value: 0 }, uRadT: { value: 900 },
    uHeat: { value: 0 }, uHeatDir: { value: V3(1, 0, 0) }, uActivity: { value: 0 }, uHit: { value: 0 }, uHero: { value: 0 },
    uSunLocal: { value: V3(1, 0, 0) }, uScar: { value: scar }, uScarT: { value: new Array(8).fill(0) },
    uCut: { value: new THREE.Vector4(0, 0, 0, 0) }, uRecoilX: { value: 0 }, uRecoilAmp: { value: 0 },
    uUnfold: { value: 1 }, uBreath: { value: 2.0 },
  }, extra);
}

// kind: 'kharr' | 'veyl' | 'rock'
function makeShipMaterial(kind, uniforms, defines = {}) {
  const d = Object.assign({}, defines);
  if (kind === 'veyl') d.VEYL = 1;
  const frag = kind === 'veyl' ? VEYL_FRAG : kind === 'rock' ? ROCK_FRAG : KHARR_FRAG;
  const m = makeMaterial({
    vertexShader: GLSL_SHIP_VERT, fragmentShader: frag, uniforms, defines: d,
    side: THREE.DoubleSide,
  });
  m.depthFunc = THREE.GreaterEqualDepth;
  m.userData.kind = kind;
  const depth = makeMaterial({
    vertexShader: GLSL_SHIP_VERT, fragmentShader: 'precision highp float; layout(location=0) out vec4 o; void main(){ o = vec4(0.0); }',
    uniforms, defines: d, side: THREE.DoubleSide,
  });
  depth.depthFunc = THREE.LessEqualDepth;
  depth.colorWrite = false;
  m.userData.depth = depth;
  return m;
}

function makeLampMaterial(uniforms) {
  const m = makeMaterial({
    vertexShader: 'float hash(float p){ return fract(sin(p * 127.1) * 43758.5453); }\n' + LAMP_VERT,
    fragmentShader: LAMP_FRAG,
    uniforms: Object.assign({ uTime: GLOBAL_U.uTime, uRecoilX: uniforms.uRecoilX, uRecoilAmp: uniforms.uRecoilAmp, uPixAng: GLOBAL_U.uPixAng, uMinPx: { value: 1.1 } }),
  });
  m.depthFunc = THREE.GreaterEqualDepth;
  m.userData.lamp = true;
  return m;
}

// Instanced mesh with an extra per-instance vec4 attribute "aInst".
function instanced(geometry, material, matrices, inst) {
  const g = geometry.clone();
  const n = matrices.length;
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 4), 4);
  for (let i = 0; i < n; i++) if (inst && inst[i]) attr.array.set(inst[i], i * 4);
  g.setAttribute('aInst', attr);
  const mesh = new THREE.InstancedMesh(g, material, Math.max(1, n));
  mesh.count = n;
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, matrices[i]);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.userData.instAttr = attr;
  return mesh;
}
