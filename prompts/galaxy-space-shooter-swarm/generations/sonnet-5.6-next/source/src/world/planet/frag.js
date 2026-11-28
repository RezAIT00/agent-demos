// ASCENDANT WP-B - terrain fragment shader body (assembled by material.js: precision + SHARED_GLSL + ATMOS_GLSL + this).
// Everything type-specific is driven by the per-vertex accent field `aux` (band-limited on the CPU, anti-aliased here with fwidth), plus
// fine procedural detail whose octaves fade out by pixel footprint (no shimmer from orbit).
export const FRAG_BODY = /* glsl */ `
uniform vec3 uOffA;         // chunk origin mod 4096 (planet-local metres) - tiling anchor for fragment detail
uniform mat3 uL2V;          // planet-local -> view rotation
uniform float uSea;         // sea level, metres above planet radius (-1e9: none)
uniform float uAmp;         // terrain amplitude (m)
uniform float uPix;         // metres per pixel per metre of distance
uniform float uType;        // 0 terran 1 ocean 2 desert 3 ice 4 lava 5 jungle 6 crystal 7 toxic 8 barren
uniform float uWaterMode;   // 1: shade water here (no WP-C ocean present)
uniform float uDebug;       // dev: 1 normal, 2 N.L, 3 albedo, 4 climate, 5 slope, 6 detail
uniform vec3 uGrass, uSavanna, uForest, uSand, uRock, uRock2, uTundra, uSnow, uShore, uSeabed, uWater, uDeep, uAcc, uAccEm;
varying vec3 vViewPos;
varying vec3 vNormV;
varying vec3 vUpV;
varying vec4 vEnv;
varying vec3 vLocal;
varying vec3 vPL;           // planet-local metres (WP-C3 city lights)
uniform float uCity;        // night-side city lights strength (0 = uninhabited)

float hash13(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// periodic 3D value noise with analytic derivative (xyz = d/dx). per = lattice period.
vec4 vnoise(vec3 x, float per) {
  vec3 p = floor(x); vec3 w = x - p;
  vec3 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
  vec3 du = 30.0 * w * w * (w * (w - 2.0) + 1.0);
  vec3 q = mod(p, per), q1 = mod(p + 1.0, per);
  float a = hash13(q), b = hash13(vec3(q1.x, q.y, q.z)), c = hash13(vec3(q.x, q1.y, q.z)), d = hash13(vec3(q1.x, q1.y, q.z));
  float e = hash13(vec3(q.x, q.y, q1.z)), f = hash13(vec3(q1.x, q.y, q1.z)), g = hash13(vec3(q.x, q1.y, q1.z)), h = hash13(q1);
  float k0 = a, k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
  float v = k0 + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
  vec3 dv = du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y);
  return vec4(v, dv);
}
float fadeSc(float sc, float pixM) { return smoothstep(0.7, 3.0, sc / max(pixM, 1e-5)); }
// 6-octave detail: fbm 0..1 and dimensionless slope gradient (local frame). Octaves fade out below pixel size -> alias-free at any range.
float detail(vec3 pl, float pixM, out vec3 g, out float cav) {
  float sum = 0.0, wsum = 0.0; g = vec3(0.0); cav = 0.0;
  float sc = 32.0, amp = 1.0;
  for (int i = 0; i < 5; i++) {   // 32 / 8 / 2 / 0.5 / 0.125 m (the 3 cm octave is invisible outside a few metres)
    float per = 4096.0 / sc;
    float fade = fadeSc(sc, pixM);
    if (fade <= 0.001) break; // octaves only get finer: everything after this is sub-pixel
    vec4 n = vnoise(pl / sc + vec3(float(i) * 17.31, float(i) * 5.17, float(i) * 9.73), per);
    sum += (n.x - 0.5) * amp * fade; g += n.yzw * amp * fade * 0.5;
    if (sc < 3.0) cav += (n.x - 0.5) * fade * (sc < 0.6 ? 1.0 : 0.6);
    wsum += amp * 0.5;
    sc *= 0.25; amp *= 0.80;
  }
  return clamp(0.5 + sum / max(wsum, 1e-4) * 1.15, 0.0, 1.0);
}
// two non-aligned (rotated) mid-scale octaves from planet-local coordinates (40 m / 12 m): breaks up the axis-aligned lattice of the tiled fine layers
float detailR(vec3 p, float pixM, out vec3 g) {
  const mat3 R1 = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  const mat3 R2 = mat3(0.64, -0.48, 0.60, 0.60, 0.80, 0.0, -0.48, 0.36, 0.80);
  float s = 0.0; g = vec3(0.0);
  float f1 = fadeSc(40.0, pixM);
  if (f1 > 0.001) { vec4 n = vnoise(R1 * p / 40.0 + vec3(1.3, 7.1, 3.9), 1.0e6); s += (n.x - 0.5) * f1; g += (n.yzw * R1) * f1 * 0.35; }
  float f2 = fadeSc(12.0, pixM);
  if (f2 > 0.001) { vec4 n = vnoise(R2 * p / 12.0 + vec3(4.4, 2.2, 8.8), 1.0e6); s += (n.x - 0.5) * f2 * 0.7; g += (n.yzw * R2) * f2 * 0.30; }
  return s;
}
// 0..1 patch field at 512 m / 128 m scales (albedo only), alias-free via pixel fade
float macroPatch(vec3 pl, float pixM) {
  float a = vnoise(pl / 512.0 + vec3(3.7, 1.1, 8.9), 8.0).x, b = vnoise(pl / 128.0 + vec3(9.1, 4.3, 2.2), 32.0).x;
  float fa = fadeSc(512.0, pixM), fb = fadeSc(128.0, pixM);
  return clamp(0.5 + (a - 0.5) * 1.5 * fa + (b - 0.5) * 0.9 * fb, 0.0, 1.0);
}
vec3 skyFallback(vec3 rd, vec3 up, vec3 sun) { // tiny fallback sky used for water reflection when no atmosphere is bound
  float h = clamp(dot(rd, up), 0.0, 1.0);
  return mix(vec3(0.20, 0.30, 0.45), vec3(0.04, 0.09, 0.22), pow(h, 0.5)) * 0.35;
}

void main() {
  vec3 Ng = normalize(vNormV);
  vec3 Up = normalize(vUpV);
  float dist = length(vViewPos);
  vec3 V = -vViewPos / dist;
  vec3 L = normalize(uSunDirView);
  float temp = vEnv.x, hum = vEnv.y, aux = vEnv.z, hAbs = vEnv.w;
  bool hasSea = uSea > -1.0e8;
  float hs = hasSea ? hAbs - uSea : hAbs;
  float pixM = dist * uPix;
  vec3 pl = vLocal + uOffA;
  float aa = fwidth(aux) * 1.5 + 0.012;
  bool netType = (uType > 2.5 && uType < 4.5) || (uType > 5.5 && uType < 6.5);   // ice, lava, crystal: aux = fissure/vein network

  // relief exaggeration for far views so mountain ranges read from orbit; fades to true normals up close
  float ex = 1.0 + 4.2 * smoothstep(4.0e3, 6.0e5, dist);
  vec3 tilt = Ng - Up * dot(Ng, Up);
  vec3 N = normalize(Up * dot(Ng, Up) + tilt * ex);
  float slope = 1.0 - dot(N, Up);
  vec3 Ngem = N;

  vec3 gd; float cav; float dn = detail(pl, pixM, gd, cav);
  // km-scale drift fields (planet-local metres, non-tiling; faded by pixel footprint like all noise) + two rotated mid-scale octaves
  float m0 = 0.5, m1 = 0.5, m2 = 0.5;   // each lookup is skipped entirely when its scale is sub-pixel (orbit / far terrain pays nothing)
  { float q = fadeSc(3200.0, pixM); if (q > 0.001) m0 = mix(0.5, vnoise(vPL / 3200.0 + vec3(1.7, 8.3, 4.1), 1.0e6).x, q); }
  { float q = fadeSc(900.0, pixM); if (q > 0.001) m1 = mix(0.5, vnoise(vPL / 900.0 + vec3(5.3, 2.2, 9.9), 1.0e6).x, q); }
  { float q = fadeSc(240.0, pixM); if (q > 0.001) m2 = mix(0.5, vnoise(vPL / 240.0 + vec3(9.1, 6.4, 1.3), 1.0e6).x, q); }
  float drift = (m0 - 0.5) * 0.95 + (m1 - 0.5) * 0.62 + (m2 - 0.5) * 0.36;
  // (rotated mid-scale octaves removed: planet-local float32 coordinates gave chunk-border seams)
  slope += (dn - 0.5) * 0.10;
  float rockMask = smoothstep(0.075, 0.20, slope);
  if (uType > 5.5 && uType < 6.5) { // crystal: flat, faceted surfaces on slopes
    vec3 Nf = normalize(cross(dFdx(vViewPos), dFdy(vViewPos)));
    if (dot(Nf, Ng) < 0.0) Nf = -Nf;
    N = normalize(mix(N, Nf, 0.55 + 0.35 * rockMask));
    Ngem = N;
  }
  vec3 gv = uL2V * gd;
  vec3 Np = normalize(N - (gv - dot(gv, N) * N) * ((uType > 5.5 && uType < 6.5) ? 0.25 : 0.7));

  // ---- ground colour: climate warped by km-scale drift -> meadow / forest floor / dry grass / sand / dirt / rock / snow ------------------
  float mp = clamp(0.5 + (m1 - 0.5) * 1.1 + (m2 - 0.5) * 0.9, 0.0, 1.0);
  float wetW = netType ? hum : clamp(hum + (aux - 0.5) * 0.30 + (mp - 0.5) * 0.18 + drift * 0.34, 0.0, 1.0);
  float tmpW = temp + drift * 0.05;
  vec3 cMeadow = uGrass * vec3(1.20, 1.10, 0.82);
  vec3 cFloor = uForest * vec3(1.35, 1.05, 0.80);
  vec3 col = mix(uSavanna, cMeadow, smoothstep(0.30, 0.58, wetW));
  float woody = smoothstep(0.50, 0.78, wetW) * smoothstep(0.26, 0.48, tmpW);
  col = mix(col, cFloor, woody * (0.5 + 0.5 * smoothstep(0.30, 0.70, m1 + (dn - 0.5) * 0.3)));
  col = mix(col, uSand, 1.0 - smoothstep(0.12, 0.34, wetW + 0.25 * (tmpW - 0.5)));
  col = mix(col, uTundra, 1.0 - smoothstep(0.22, 0.36, tmpW));
  col *= 0.60 + 0.80 * dn;
  col *= mix(vec3(0.86, 0.98, 1.07), vec3(1.11, 1.05, 0.84), smoothstep(0.25, 0.75, 0.5 + drift * 0.8 + (aux - 0.5) * 0.4));   // km-scale warm / cool colour drift
  col *= 0.80 + 0.40 * smoothstep(0.12, 0.88, 0.5 + drift * 0.95);   // km-scale light / dark drift (reads in dim light too)
  if (uType < 2.5 || (uType > 4.5 && uType < 5.5)) { // climate-band hue: cool boreal blue-green, warm tropical emerald/yellow
    col *= mix(vec3(0.80, 0.98, 1.12), vec3(1.10, 1.06, 0.82), smoothstep(0.28, 0.82, tmpW));
    col = mix(col, col * vec3(0.78, 1.18, 0.88), smoothstep(0.55, 0.9, tmpW) * smoothstep(0.55, 0.85, hum) * 0.7); // lush tropics
  }
  // bare soil / dirt patches (dry-ish ground, patchy at ~40 m and ~250 m)
  float knobV = 0.5; { float q = fadeSc(22.0, pixM); if (q > 0.001) knobV = mix(0.5, vnoise(vPL / 22.0 + vec3(2.9, 1.3, 6.1), 1.0e6).x, q); }
  float dirtN = knobV * 0.6 + m2 * 0.4;
  float dirt = smoothstep(0.64, 0.80, dirtN + (0.5 - wetW) * 0.35 + (dn - 0.5) * 0.18);
  vec3 cDirt = mix(uSand, uRock, 0.55) * vec3(0.72, 0.62, 0.50);
  // rock: noise-warped slope threshold + bare outcrop knobs on gentle ground (denser high up)
  float rs = 0.062 + 0.05 * (m1 - 0.5) + 0.03 * (0.5 - dn);
  float rockM = smoothstep(rs, rs + 0.13, slope + drift * 0.02);
  float knobN = knobV * 0.65 + dn * 0.35;
  float knob = smoothstep(0.78, 0.90, knobN + clamp(hs / uAmp, 0.0, 1.0) * 0.14) * smoothstep(0.012, 0.06, slope);
  rockM = max(rockM, knob);
  col = mix(col, cDirt * (0.75 + 0.5 * dn), dirt * (1.0 - rockM) * (1.0 - woody * 0.55) * 0.62);
  // strata: thin beds + big formations, dark seams between beds, moss on damp gentle rock
  float hw = hAbs + (dn - 0.5) * 6.0 + drift * 14.0;
  float st1 = 0.5 + 0.5 * sin(hw * 0.42 + 1.3), st2 = 0.5 + 0.5 * sin(hw * 0.085 + 2.1);
  float bed = (uType > 1.5 && uType < 2.5) ? mix(st1, st2, 0.5) : smoothstep(0.30, 0.70, st1 * 0.45 + st2 * 0.55);
  vec3 rockCol = mix(uRock, uRock2, bed) * (0.60 + 0.80 * dn);
  rockCol = mix(rockCol, uRock * 0.5, smoothstep(0.90, 1.0, st1) * 0.55);
  float moss = smoothstep(0.55, 0.85, wetW) * (1.0 - smoothstep(0.18, 0.40, slope)) * smoothstep(0.20, 0.40, tmpW);
  rockCol = mix(rockCol, uGrass * 0.55 * (0.8 + 0.4 * dn), moss * 0.55);
  col = mix(col, rockCol, rockM);
  // crevice darkening + pebbles: fine-octave cavities go dark, steep micro-slopes expose rock/soil (close range only; fades with pixel footprint)
  col *= 1.0 - 0.55 * smoothstep(0.02, 0.30, -cav);
  float micro = smoothstep(1.05, 1.6, length(gd)) * (1.0 - smoothstep(0.5, 6.0, pixM * 40.0));
  col = mix(col, rockCol * (0.8 + 0.5 * dn), micro * 0.55);
  // snow: warped line, sticks to gentle ground; glacier-blue where deep inside the cold zone on flat high ground
  float snowM0 = 1.0 - smoothstep(0.185 + drift * 0.02, 0.215 + drift * 0.02 + (dn - 0.5) * 0.05, tmpW);
  float snowM = snowM0 * (1.0 - smoothstep(0.17, 0.46 + 0.10 * (m2 - 0.5), slope));
  if (uType > 7.5 || (uType > 3.5 && uType < 4.5)) snowM = 0.0;
  float glacier = snowM * (1.0 - smoothstep(0.02, 0.10, tmpW)) * (1.0 - smoothstep(0.03, 0.12, slope));
  col = mix(col, mix(uSnow * (0.88 + 0.22 * dn), vec3(0.66, 0.80, 0.95) * (0.88 + 0.26 * dn), glacier * 0.38), snowM);
  rockM = rockM * (1.0 - snowM);

  if (uType > 7.5) col *= mix(1.0, 0.42, 1.0 - smoothstep(-0.22, 0.04, hs / uAmp)) * (0.85 + 0.3 * aux); // dark maria in basins
  vec3 emis = vec3(0.0);
  float gloss = 0.0;
  float aaw = aa + 0.06;

  // ---- type specifics ---------------------------------------------------------------------------------------------------
  if (uType > 3.5 && uType < 4.5) { // LAVA: basalt crust, glowing fissure network (aux) + hot cores / calderas
    float fis = smoothstep(0.66 - aa, 0.66 + aaw + 0.07, aux);
    float core = smoothstep(0.80 - aa, 0.80 + aaw, aux);
    float f3 = fadeSc(2.0, pixM), f2 = fadeSc(16.0, pixM);
    vec4 c3 = vnoise(pl / 2.0 + 1.7, 2048.0), c2 = vnoise(pl / 16.0 + 9.7, 256.0);
    float crackFine = f3 * smoothstep(0.80, 0.97, 1.0 - abs(c3.x * 2.0 - 1.0)) + f2 * smoothstep(0.84, 0.99, 1.0 - abs(c2.x * 2.0 - 1.0));
    float heat = clamp(fis * 0.75 + core * 1.0 + crackFine * 0.7 * (0.35 + fis), 0.0, 1.5);
    float night = 0.65 + 0.35 * dn;
    emis = uAccEm * heat * night * (0.7 + 0.6 * smoothstep(0.7, 1.0, aux));
    col = mix(col, uAcc, clamp(fis, 0.0, 1.0) * 0.5);
    gloss = 0.12;
  } else if (uType > 5.5 && uType < 6.5) { // CRYSTAL: faceted glassy rock, glowing veins
    float vein = smoothstep(0.855 - aa, 0.855 + aaw, aux);
    float f1 = fadeSc(4.0, pixM);
    vec4 v2 = vnoise(pl / 4.0 + 2.1, 1024.0);
    float spark = f1 * smoothstep(0.86, 1.0, v2.x);
    emis = uAccEm * (vein * (0.45 + 0.4 * dn) * 0.85 + spark * 0.30);
    col = mix(col, uAcc * 0.45, rockMask * 0.25 + vein * 0.35);
    gloss = 0.55;
  } else if (uType > 6.5 && uType < 7.5) { // TOXIC: glowing acid pools + sulphur crust
    float pool = smoothstep(0.58 - aa, 0.58 + aaw + 0.04, aux) * (1.0 - rockMask);
    col = mix(col, uAcc * 0.5, pool * 0.55);
    emis = uAccEm * pool * (0.25 + 0.3 * dn);
    gloss = 0.25 * pool;
  } else if (uType > 4.5 && uType < 5.5) { // JUNGLE: bioluminescent undergrowth patches
    float glowp = smoothstep(0.64 - aa, 0.64 + aaw + 0.05, aux) * smoothstep(0.45, 0.75, hum) * (1.0 - rockMask);
    float f1 = fadeSc(4.0, pixM);
    vec4 b1 = vnoise(pl / 4.0 + 1.3, 1024.0);
    float dots = f1 * smoothstep(0.78, 0.95, b1.x);
    emis = uAccEm * (glowp * 0.22 + glowp * dots * 0.55);
    col = mix(col, uForest * 1.6, glowp * 0.3);
  } else if (uType > 2.5 && uType < 3.5) { // ICE: glossy sheets, deep blue cracks (aux network)
    float crack = smoothstep(0.84 - aa, 0.84 + aaw, aux);
    col = mix(col, vec3(0.015, 0.09, 0.20), crack * 0.85 * (1.0 - snowM));
    gloss = 0.55 * (1.0 - snowM * 0.7);
    emis = uAccEm * crack * 0.10;
  } else if (uType > 1.5 && uType < 2.5) { // DESERT: dune ripples, salt-flat patches
    float f2 = fadeSc(2.0, pixM);
    vec4 r1 = vnoise(pl / 2.0 + 2.2, 2048.0);
    col *= 1.0 + f2 * 0.10 * sin(r1.x * 12.0 + dn * 5.0);
    col = mix(col, uAcc, smoothstep(0.80, 0.93, aux) * (1.0 - rockMask) * 0.9);
  }

  // ---- shore wetness / sea ---------------------------------------------------------------------------------------------------
  float depth = hasSea ? uSea - hAbs : -1.0;
  float shoreBand = hasSea ? (1.0 - smoothstep(0.0, 6.0 + 20.0 * dn, hs)) * (1.0 - rockMask) : 0.0;
  if (uType < 2.5 || uType > 5.5) col = mix(col, uShore * (0.8 + 0.4 * dn), shoreBand * step(-0.5, depth));
  col = mix(col, col * 0.55, (1.0 - smoothstep(-0.2, 2.0, hs)) * step(0.0, hs)); // wet sand darkening
  // wet ground near water: darker, deeper colour + a little gloss (marsh / lake shores)
  float wetB = hasSea ? (1.0 - smoothstep(1.0, 26.0 + 40.0 * m2, hs)) * step(0.0, hs) * (1.0 - rockM) : 0.0;
  col = mix(col, col * vec3(0.56, 0.64, 0.52), wetB * 0.55);
  gloss = max(gloss, wetB * 0.38 + snowM * 0.22);

  float ndl = dot(N, L);
  // cheap ambient occlusion: steep faces see less sky; fine cavities and macro hollows are darker
  float ao = clamp((0.62 + 0.75 * dn) * mix(1.0, 0.66, smoothstep(0.10, 0.50, slope)) * (0.86 + 0.28 * smoothstep(0.30, 0.70, m2)), 0.30, 1.0);
  float lit = smoothstep(-0.06, 0.20, ndl) * max(dot(Np, L), 0.0) * mix(0.72, 1.0, ao);
  vec3 sunC = uSunColor * asc_sunTransmittance(vViewPos) * asc_cloudShadow(vViewPos);   // WP-C: cloud shadows (1.0 when there is no cloud layer)
  vec3 amb = (asc_skyAmbient(vViewPos, Np) + vec3(0.004, 0.005, 0.007)) * ao;
  vec3 radiance = col * (sunC * lit + amb);
  // grass sheen from above: silky grazing reflection + sun back-scatter hot-spot (terran / ocean / jungle ground cover)
  float grassOn = (uType < 1.5 || (uType > 4.5 && uType < 5.5)) ? 1.0 : 0.0;
  float grassM = grassOn * (1.0 - rockM) * (1.0 - dirt) * smoothstep(0.30, 0.55, wetW) * (1.0 - snowM);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0), back = pow(max(dot(V, L), 0.0), 5.0);
  radiance += sunC * (fres * 0.025 + back * 0.03) * grassM * (0.6 + 0.8 * dn) * smoothstep(0.0, 0.25, dot(N, L));

  if (gloss > 0.0) {
    vec3 H = normalize(L + V);
    float sp = pow(max(dot(((uType > 5.5 && uType < 6.5) ? Ngem : Np), H), 0.0), (uType > 5.5 && uType < 6.5) ? 220.0 : 120.0) * gloss * 0.9 * smoothstep(-0.05, 0.2, ndl);
    radiance += sunC * sp;
  }

  // seabed under WP-C's (nearly clear) ocean shell (waterMode 0): smooth sandy-to-dark bed seen through spectral absorption - turquoise shallows
  // -> deep blue by depth (asc_waterTint, driven by desc.ocean color/deep/clarity). The shell adds reflection / glint / waves / whitecaps.
  if (hasSea && depth > 0.0 && uWaterMode < 0.5) {
    float shallowF = (1.0 - smoothstep(0.0, 40.0, depth)) * (1.0 - rockMask);                          // sand shows through the shallows
    vec3 bedAlb = mix(uSeabed * (0.75 + 0.5 * dn), uShore * (0.85 + 0.3 * dn), shallowF);
    vec3 bedLit = bedAlb * (sunC * max(dot(Up, L), 0.0) * 0.85 + amb);                                  // smooth: no lumpy relief leaks through the water
    radiance = asc_waterTint(bedLit, depth, vViewPos, Up, uWater, uDeep, sunC, amb, L);
    emis = vec3(0.0);
  }
  // shoreline foam (WP-C asc_shoreFoam): swash bands in the shallows + thin residue on the wet sand just above the waterline
  if (hasSea && uWaterMode < 0.5 && hs > -3.2 && hs < 1.0) {
    vec3 gF; float cF; float wdF = detail(pl * 2.0 + vec3(uTime * 0.6, 0.0, uTime * 0.4), pixM * 2.0, gF, cF);
    float fm = asc_shoreFoam(hs, wdF, uTime);
    vec3 foamCol = vec3(0.92, 0.96, 1.0) * (sunC * 0.32 * max(dot(Up, L), 0.0) + amb * 3.2);
    radiance = mix(radiance, foamCol, fm * 0.85);
  }

  // sea surface
  if (hasSea && depth > -0.25 && uWaterMode > 0.5) {
    float wm = smoothstep(-0.25, 0.25, depth + (dn - 0.5) * 0.5);
    float nearW = 1.0 - smoothstep(2000.0, 60000.0, dist);
    vec3 gW; float cavW; float wd = detail(pl * 2.0 + vec3(uTime * 0.6, 0.0, uTime * 0.4), pixM * 2.0, gW, cavW);
    vec3 gWv = uL2V * gW;
    vec3 Nw = normalize(Up - (gWv - dot(gWv, Up) * Up) * 0.07 * nearW * nearW);
    float cv = clamp(dot(Nw, V), 0.0, 1.0);
    float F = 0.02 + 0.98 * pow(1.0 - cv, 5.0);
    vec3 refl = reflect(-V, Nw);
    vec3 sky = asc_skyAmbient(vViewPos, refl) * 2.5 + skyFallback(refl, Up, L);
    float ab = 1.0 - exp(-max(depth, 0.0) / 14.0);
    float ab2 = 1.0 - exp(-max(depth, 0.0) / 220.0);
    vec3 bed = col * (sunC * lit + amb) * exp(-max(depth, 0.0) * vec3(0.30, 0.09, 0.05));
    vec3 body = mix(uWater, uDeep, ab2 * 0.8) * (sunC * (0.75 * max(dot(Up, L) * 0.85 + 0.15, 0.0)) + amb * 3.0 + vec3(0.004));
    vec3 under = mix(bed, body, ab);
    vec3 H = normalize(L + V);
    float nH = max(dot(Nw, H), 0.0);
    float glint = (408.0 / 25.13) * pow(nH, 400.0) + (68.0 / 25.13) * pow(nH, 60.0) * 0.3;
    vec3 w = under * (1.0 - F) + sky * F + sunC * glint * F * smoothstep(0.0, 0.1, dot(Up, L));
    float foam = (1.0 - smoothstep(0.0, 2.2, depth)) * smoothstep(0.35, 0.8, wd + 0.25 * sin(depth * 2.5 - uTime * 1.4));
    w = mix(w, vec3(0.9) * (sunC * 0.3 * max(dot(Up, L), 0.0) + amb * 4.0), foam * 0.7);
    if (uType > 3.5 && uType < 4.5) { // lava sea
      float melt = smoothstep(0.58 - aa, 0.58 + aaw + 0.10, aux);
      vec4 s1 = vnoise(pl / 64.0 + uTime * 0.01, 64.0), s2 = vnoise(pl / 8.0 + 3.0, 512.0);
      float f1 = fadeSc(64.0, pixM), f2 = fadeSc(8.0, pixM);
      float plates = mix(0.5, s1.x, f1) * 0.6 + mix(0.5, s2.x, f2) * 0.4;
      float glowM = clamp(melt * 0.9 + (1.0 - smoothstep(0.22, 0.78, plates)) * 0.30 * f1, 0.0, 1.0);
      vec3 crustC = vec3(0.025, 0.014, 0.011) * (sunC * lit + amb);
      w = mix(crustC, uAccEm * (0.28 + 0.55 * plates + 0.35 * melt), glowM);
    } else if (uType > 2.5 && uType < 3.5) { // frozen sea
      w = mix(vec3(0.5, 0.65, 0.8) * (sunC * lit + amb * 3.0), w, 0.25);
    }
    radiance = mix(radiance, w, wm);
    emis *= (1.0 - wm);
  }

  radiance += emis;
  // ---- night-side city lights (WP-C3): warm HDR settlements on lowland / coasts / valleys; inhabited worlds only (uCity), dark side only (zero cost by day) ----
  if (uCity > 0.01 && hs > 0.8 && (uType < 2.5 || (uType > 4.5 && uType < 5.5))) {
    float nightC = 1.0 - smoothstep(-0.02, 0.12, dot(Up, L));
    if (nightC > 0.01) {
      float lowL = 1.0 - smoothstep(80.0, 1100.0, hs);
      float coastL = 0.45 + 0.55 * exp(-hs / 260.0);
      float flatL = 1.0 - smoothstep(0.035, 0.16, slope);
      float habit = smoothstep(0.22, 0.50, hum) * smoothstep(0.18, 0.42, temp) * (1.0 - smoothstep(0.82, 0.95, temp));
      float region = smoothstep(0.50, 0.70, vnoise(vPL / 110000.0 + 11.3, 2048.0).x);
      float town = smoothstep(0.60, 0.84, vnoise(vPL / 11000.0 + 3.1, 4096.0).x);
      float net = 1.0 - smoothstep(0.0, 0.03, abs(vnoise(vPL / 16000.0 + 5.7, 4096.0).x - 0.5));
      float village = smoothstep(0.80, 0.95, vnoise(vPL / 2600.0 + 9.2, 4096.0).x);
      float dotsL = fadeSc(380.0, pixM) * smoothstep(0.72, 0.92, vnoise(vPL / 380.0 + 1.9, 8192.0).x);
      // granular, not blobby: a built-up area is a cloud of small lights (grain noise at ~0.9 km / 0.3 km), with a few bright cores
      float grain = smoothstep(0.38, 0.80, vnoise(vPL / 900.0 + 6.1, 8192.0).x) * (0.55 + 0.45 * smoothstep(0.3, 0.9, vnoise(vPL / 310.0 + 2.2, 8192.0).x));
      float amount = region * habit * flatL * lowL * coastL * (town * (0.18 + 0.82 * grain) + net * 0.30 * grain + village * 0.22 + dotsL * (0.5 * town + 0.2));
      vec3 warm = mix(vec3(1.0, 0.56, 0.20), vec3(1.0, 0.82, 0.55), smoothstep(0.55, 1.0, town * grain));
      radiance += warm * (3.4 * amount * uCity * nightC);
    }
  }
  radiance = asc_aerial(radiance, vViewPos);
  if (uDebug > 0.5) {
    if (uDebug < 1.5) radiance = Np * 0.5 + 0.5;
    else if (uDebug < 2.5) radiance = vec3(ndl * 0.5 + 0.5, lit, 0.0);
    else if (uDebug < 3.5) radiance = col;
    else if (uDebug < 4.5) radiance = vec3(temp, hum, aux);
    else if (uDebug < 5.5) radiance = vec3(slope * 2.0);
    else if (uDebug < 6.5) radiance = vec3(dn);
    else if (uDebug < 7.5) radiance = col * uSunColor * max(ndl, 0.0);
    else if (uDebug < 8.5) radiance = vec3(hs / uAmp * 0.5 + 0.5);
    else if (uDebug < 9.5) radiance = vec3(fadeSc(32.0, pixM), fadeSc(2.0, pixM), fadeSc(0.125, pixM) * 0.5 + 0.5 * clamp(log2(max(pixM, 1e-4)) * 0.1 + 0.8, 0.0, 1.0));
    else if (uDebug < 10.5) radiance = vec3(vnoise(pl / 2.0 + 3.3, 2048.0).x);
    else if (uDebug < 11.5) radiance = vec3(vnoise(pl / 0.5 + 3.3, 8192.0).x);
    else radiance = vec3(length(gd) * 0.5);
  }
  gl_FragColor = vec4(radiance, 1.0);
}
`;
