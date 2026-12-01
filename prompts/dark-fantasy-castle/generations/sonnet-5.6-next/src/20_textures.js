// ---------------------------------------------------------------- procedural PBR texture baking (GPU)
// Every surface texture is painted by the shader below at start-up into two texture
// arrays:  A = albedo.rgb (sRGB) + height,  B = normal.xy + roughness + metalness.
const L = Object.freeze({
  ASHLAR: 0, BLOCKS: 1, COBBLE: 2, FLAG: 3, SLATE: 4, ROCK: 5, WOOD: 6, IRON: 7,
  GOLD: 8, BONE: 9, PLASTER: 10, MARBLE: 11, GROUND: 12, BARK: 13, STATUE: 14, DRESSED: 15,
});
const LAYER_COUNT = 16;
// tile = world metres covered by one texture tile, depth = relief depth in metres
const LAYERS = [
  { tile: 4.0, depth: 0.050, porosity: 1.0, moss: 1.0, pom: 1 },
  { tile: 6.4, depth: 0.080, porosity: 1.0, moss: 0.9, pom: 1 },
  { tile: 3.2, depth: 0.060, porosity: 0.9, moss: 0.8, pom: 1 },
  { tile: 4.4, depth: 0.028, porosity: 0.8, moss: 0.5, pom: 1 },
  { tile: 2.6, depth: 0.035, porosity: 0.5, moss: 0.55, pom: 0 },
  { tile: 15.0, depth: 0.70, porosity: 0.8, moss: 0.85, pom: 0 },
  { tile: 1.8, depth: 0.012, porosity: 0.9, moss: 0.5, pom: 0 },
  { tile: 1.5, depth: 0.004, porosity: 0.15, moss: 0.1, pom: 0 },
  { tile: 0.9, depth: 0.004, porosity: 0.05, moss: 0.0, pom: 0 },
  { tile: 0.8, depth: 0.004, porosity: 0.6, moss: 0.2, pom: 0 },
  { tile: 3.0, depth: 0.020, porosity: 1.0, moss: 0.6, pom: 1 },
  { tile: 3.2, depth: 0.003, porosity: 0.25, moss: 0.15, pom: 0 },
  { tile: 4.2, depth: 0.060, porosity: 1.0, moss: 0.9, pom: 0 },
  { tile: 1.3, depth: 0.045, porosity: 0.8, moss: 0.7, pom: 0 },
  { tile: 3.0, depth: 0.014, porosity: 0.8, moss: 0.75, pom: 0 },
  { tile: 2.4, depth: 0.012, porosity: 0.8, moss: 0.6, pom: 0 },
];

const BAKE_COMMON = /* glsl */`
in vec2 vUv;
// periodic noise: p in lattice units, wraps every 'per'
float pnoise(vec2 p, vec2 per, float seed) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  float v00 = hash12(a + seed), v10 = hash12(vec2(b.x, a.y) + seed);
  float v01 = hash12(vec2(a.x, b.y) + seed), v11 = hash12(b + seed);
  return mix(mix(v00, v10, f.x), mix(v01, v11, f.x), f.y);
}
float pfbm(vec2 uv, vec2 freq, int oct, float seed) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 7; i++) {
    if (i >= oct) break;
    s += a * pnoise(uv * freq, freq, seed + float(i) * 13.7); n += a; a *= 0.52; freq *= 2.0;
  }
  return s / n;
}
float pridge(vec2 uv, vec2 freq, int oct, float seed) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    float v = 1.0 - abs(pnoise(uv * freq, freq, seed + float(i) * 7.3) * 2.0 - 1.0);
    s += a * v * v; n += a; a *= 0.5; freq *= 2.0;
  }
  return s / n;
}
// periodic voronoi: x = F1, y = F2, z = cell hash, w = second hash
vec4 pvoro(vec2 uv, vec2 freq, float jit, float seed) {
  vec2 p = uv * freq, i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), c = mod(i + g, freq);
    vec2 o = 0.5 + (hash22(c + seed) - 0.5) * jit;
    vec2 r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = c; } else if (d < d2) d2 = d;
  }
  return vec4(sqrt(d1), sqrt(d2), hash12(id + seed + 3.1), hash12(id + seed + 9.7));
}
float pcrack(vec2 uv, vec2 freq, float seed, float width) {
  vec2 w = vec2(pfbm(uv, freq * 2.0, 3, seed + 4.0), pfbm(uv, freq * 2.0, 3, seed + 8.0)) - 0.5;
  vec4 v = pvoro(uv + w / freq * 0.9, freq, 1.0, seed);
  return 1.0 - smoothstep(0.0, width, v.y - v.x);
}
// courses of dressed blocks. returns distance (m) to the nearest joint, block id and local coords
struct Blk { float edge; float id; float id2; vec2 local; };
Blk courses(vec2 uv, float tileM, float rows, float minN, float maxN, float seed) {
  float ry = uv.y * rows; float row = mod(floor(ry), rows);
  float rs = hash12(vec2(row, seed));
  float n = floor(minN + rs * (maxN - minN + 0.99));
  float off = hash12(vec2(row, seed + 5.0));
  float u = fract(uv.x + off) * n;
  float k = floor(u);
  float b0 = k + (hash12(vec2(mod(k, n), row + seed * 3.0)) - 0.5) * 0.55;
  if (u < b0) k -= 1.0;
  float b1n = k + 1.0 + (hash12(vec2(mod(k + 1.0, n), row + seed * 3.0)) - 0.5) * 0.55;
  if (u >= b1n) k += 1.0;
  b0 = k + (hash12(vec2(mod(k, n), row + seed * 3.0)) - 0.5) * 0.55;
  float b1 = k + 1.0 + (hash12(vec2(mod(k + 1.0, n), row + seed * 3.0)) - 0.5) * 0.55;
  float wm = (b1 - b0) / n * tileM, hm = tileM / rows;
  float lx = (u - b0) / (b1 - b0), ly = fract(ry);
  float dx = min(lx, 1.0 - lx) * wm, dy = min(ly, 1.0 - ly) * hm;
  Blk r;
  // slightly rounded arrises where two joints meet
  float rr = 0.03;
  vec2 q = max(vec2(rr) - vec2(dx, dy), 0.0);
  r.edge = (dx < rr && dy < rr) ? rr - length(q) : min(dx, dy);
  r.id = hash12(vec2(mod(k, n) + row * 17.0, seed + 1.0));
  r.id2 = hash12(vec2(mod(k, n) + row * 31.0, seed + 2.0));
  r.local = vec2(lx, ly);
  return r;
}
struct Surf { vec3 col; float h; float rough; float metal; };
`;

// one function per layer; selected by #define LAYER
const BAKE_SURF = /* glsl */`
vec3 pick3(float t, vec3 a, vec3 b, vec3 c) { return t < 0.45 ? a : (t < 0.75 ? b : c); }

Surf masonry(vec2 uv, float tileM, float rows, float mn, float mx, float seed, float mortarW, float rough) {
  vec2 wuv = uv + (vec2(pfbm(uv, vec2(24.0), 3, seed + 20.0), pfbm(uv, vec2(24.0), 3, seed + 31.0)) - 0.5) * 0.012 * (4.0 / tileM);
  Blk b = courses(wuv, tileM, rows, mn, mx, seed);
  float chip = pfbm(uv, vec2(40.0), 4, seed + 2.0);
  float chipBig = smoothstep(0.62, 0.78, pfbm(uv, vec2(14.0), 4, seed + 6.0));
  float e = b.edge - (chip - 0.5) * 0.034 - chipBig * 0.030;
  float face = smoothstep(mortarW, mortarW + 0.012, e);
  float bevel = smoothstep(mortarW, mortarW + 0.055, e);
  float grain = pfbm(uv, vec2(96.0), 4, seed + 11.0);
  float mid = pfbm(uv, vec2(18.0), 4, seed + 13.0);
  float pit = smoothstep(0.26, 0.12, pvoro(uv, vec2(72.0), 1.0, seed + 41.0).x) * smoothstep(0.60, 0.74, pfbm(uv, vec2(11.0), 3, seed + 5.0)) * 0.6;
  float crack = pcrack(uv, vec2(5.0), seed + 50.0, 0.028) * smoothstep(0.52, 0.7, pfbm(uv, vec2(6.0), 3, seed + 61.0));
  float tilt = (b.local.x - 0.5) * (b.id2 - 0.5) * 0.18 + (b.local.y - 0.5) * (b.id - 0.5) * 0.14;
  float hFace = 0.62 + bevel * 0.14 + (b.id - 0.5) * 0.20 + tilt + (mid - 0.5) * 0.28 + (grain - 0.5) * 0.10 - pit * 0.14 - crack * 0.22;
  float hMort = 0.24 + (pfbm(uv, vec2(80.0), 3, seed + 71.0) - 0.5) * 0.18;
  float h = mix(hMort, hFace, face);
  vec3 base = pick3(b.id2, vec3(0.150, 0.146, 0.141), vec3(0.164, 0.150, 0.134), vec3(0.122, 0.122, 0.125));
  base *= 0.88 + 0.24 * b.id;
  base *= 0.76 + 0.48 * mid;
  base *= 0.82 + 0.36 * pfbm(uv, vec2(7.0), 4, seed + 17.0);
  base *= 0.88 + 0.24 * grain;
  // mineral flecks
  float fleck = pvoro(uv, vec2(220.0), 1.0, seed + 3.0).z;
  base = mix(base, vec3(0.34, 0.31, 0.27), step(0.93, fleck) * 0.35);
  base = mix(base, vec3(0.05, 0.05, 0.055), step(fleck, 0.05) * 0.5);
  base = mix(base, base * vec3(1.5, 1.42, 1.28), (1.0 - bevel) * face * 0.45); // worn arrises catch light
  vec3 mortar = vec3(0.135, 0.122, 0.103) * (0.7 + 0.6 * pfbm(uv, vec2(48.0), 3, seed + 15.0));
  vec3 col = mix(mortar, base, face);
  col *= 1.0 - crack * 0.55 - pit * 0.25;
  // water streaks and soot
  float streak = smoothstep(0.50, 0.85, pfbm(uv, vec2(26.0, 3.0), 4, seed + 90.0));
  col *= 1.0 - streak * 0.36;
  float soot = smoothstep(0.56, 0.80, pfbm(uv, vec2(4.0), 5, seed + 95.0));
  col = mix(col, vec3(0.028, 0.026, 0.025), soot * 0.55);
  // lichen
  vec4 lv = pvoro(uv + (vec2(grain, mid) - 0.5) * 0.02, vec2(22.0), 1.0, seed + 99.0);
  float lich = step(0.80, lv.z) * smoothstep(0.42, 0.18, lv.x + (grain - 0.5) * 0.5) * smoothstep(0.45, 0.65, pfbm(uv, vec2(3.0), 3, seed + 101.0));
  col = mix(col, mix(vec3(0.30, 0.29, 0.20), vec3(0.13, 0.17, 0.09), lv.w), lich * 0.75);
  Surf s; s.col = col; s.h = h; s.rough = rough + (grain - 0.5) * 0.15 - (1.0 - bevel) * face * 0.06; s.metal = 0.0;
  return s;
}

Surf surf(vec2 uv) {
#if LAYER == 0
  return masonry(uv, 4.0, 8.0, 3.0, 5.0, 1.0, 0.010, 0.88);
#elif LAYER == 1
  return masonry(uv, 6.4, 8.0, 3.0, 5.0, 37.0, 0.014, 0.9);
#elif LAYER == 2
  vec2 w = vec2(pfbm(uv, vec2(20.0), 3, 3.0), pfbm(uv, vec2(20.0), 3, 9.0)) - 0.5;
  vec4 v = pvoro(uv + w * 0.018, vec2(15.0), 0.82, 5.0);
  float gap = v.y - v.x;
  float stone = smoothstep(0.035, 0.12, gap + (pfbm(uv, vec2(60.0), 3, 1.0) - 0.5) * 0.08);
  float dome = smoothstep(0.0, 0.55, gap);
  float grain = pfbm(uv, vec2(90.0), 4, 2.0);
  float dirt = pfbm(uv, vec2(7.0), 5, 4.0);
  vec3 sc = mix(vec3(0.13, 0.125, 0.12), vec3(0.205, 0.18, 0.15), v.z) * (0.72 + 0.56 * v.w) * (0.8 + 0.4 * grain);
  sc = mix(sc, sc * 1.5, smoothstep(0.35, 0.6, gap) * 0.35);
  vec3 dc = mix(vec3(0.052, 0.040, 0.027), vec3(0.095, 0.075, 0.048), pfbm(uv, vec2(48.0), 3, 6.0));
  dc = mix(dc, vec3(0.045, 0.062, 0.022), smoothstep(0.55, 0.75, dirt));
  Surf s;
  s.h = mix(0.18 + grain * 0.14, 0.46 + dome * 0.38 + (v.w - 0.5) * 0.18 + (grain - 0.5) * 0.12, stone);
  s.col = mix(dc, sc, stone) * (1.0 - smoothstep(0.58, 0.8, dirt) * 0.14);
  s.rough = mix(0.97, 0.74 + (grain - 0.5) * 0.2, stone); s.metal = 0.0; return s;
#elif LAYER == 3
  vec2 wuv = uv + (vec2(pfbm(uv, vec2(16.0), 3, 3.0), pfbm(uv, vec2(16.0), 3, 9.0)) - 0.5) * 0.007;
  Blk b = courses(wuv, 4.4, 5.0, 3.0, 4.0, 11.0);
  float grain = pfbm(uv, vec2(96.0), 4, 2.0), mid = pfbm(uv, vec2(11.0), 5, 7.0);
  float e = b.edge - (pfbm(uv, vec2(36.0), 4, 8.0) - 0.5) * 0.03;
  float face = smoothstep(0.006, 0.016, e);
  float crack = pcrack(uv, vec2(4.0), 23.0, 0.02) * smoothstep(0.5, 0.68, pfbm(uv, vec2(5.0), 3, 24.0));
  vec3 base = pick3(b.id2, vec3(0.152, 0.145, 0.134), vec3(0.178, 0.155, 0.128), vec3(0.108, 0.106, 0.108)) * (0.82 + 0.38 * b.id) * (0.76 + 0.48 * mid) * (0.9 + 0.2 * grain);
  vec3 col = mix(vec3(0.055, 0.047, 0.036), base, face) * (1.0 - crack * 0.6);
  col *= 1.0 - 0.35 * smoothstep(0.55, 0.8, pfbm(uv, vec2(5.0), 5, 31.0));
  Surf s; s.col = col;
  s.h = mix(0.25, 0.66 + (b.id - 0.5) * 0.12 + (mid - 0.5) * 0.18 + (grain - 0.5) * 0.06 - crack * 0.25 + smoothstep(0.0, 0.05, e) * 0.08, face);
  s.rough = 0.66 + (mid - 0.5) * 0.35 + (1.0 - face) * 0.25; s.metal = 0.0; return s;
#elif LAYER == 4
  float rows = 11.0, cols = 9.0;
  float ry = uv.y * rows; float row = floor(ry);
  float u = uv.x * cols + mod(row, 2.0) * 0.5 + (hash12(vec2(mod(row, rows), 3.0)) - 0.5) * 0.25;
  float k = mod(floor(u), cols); vec2 lp = vec2(fract(u), fract(ry));
  float id = hash12(vec2(k, mod(row, rows))), id2 = hash12(vec2(k + 11.0, mod(row, rows)));
  float grain = pfbm(uv, vec2(80.0, 40.0), 4, 2.0);
  float ragged = (pfbm(uv, vec2(60.0), 3, 5.0) - 0.5) * 0.14 + (id - 0.5) * 0.16;
  float lip = smoothstep(0.02, 0.09, lp.y + ragged);
  float sideGap = smoothstep(0.012, 0.04, min(lp.x, 1.0 - lp.x) + (grain - 0.5) * 0.03);
  vec3 col = mix(vec3(0.052, 0.062, 0.078), vec3(0.098, 0.092, 0.092), id2) * (0.7 + 0.6 * id) * (0.8 + 0.4 * grain);
  col = mix(col, vec3(0.13, 0.10, 0.075), step(0.9, id) * 0.5);
  float mossy = smoothstep(0.58, 0.76, pfbm(uv, vec2(7.0), 5, 12.0));
  col = mix(col, vec3(0.055, 0.075, 0.028), mossy * 0.55);
  col *= 0.55 + 0.45 * lip * sideGap;
  Surf s; s.col = col;
  s.h = (0.85 - lp.y * 0.55) * lip * mix(0.55, 1.0, sideGap) + (grain - 0.5) * 0.12 + (id - 0.5) * 0.14 + 0.1;
  s.rough = 0.55 + grain * 0.28 + mossy * 0.25; s.metal = 0.0; return s;
#elif LAYER == 5
  vec2 w = vec2(pfbm(uv, vec2(4.0), 4, 3.0), pfbm(uv, vec2(4.0), 4, 9.0)) - 0.5;
  vec2 q = uv + w * 0.12;
  float big = pfbm(q, vec2(3.0, 4.0), 6, 1.0);
  float ridg = pridge(q, vec2(7.0, 3.0), 5, 2.0);           // vertical jointing
  float strata = pridge(q + vec2(0.0, big * 0.08), vec2(2.0, 13.0), 3, 5.0);
  float fr = pcrack(q, vec2(5.0, 3.0), 6.0, 0.06);
  float fr2 = pcrack(q, vec2(13.0, 9.0), 16.0, 0.05);
  float grain = pfbm(uv, vec2(120.0), 4, 4.0);
  float speck = pvoro(uv, vec2(260.0), 1.0, 8.0).z;
  vec3 col = mix(vec3(0.095, 0.092, 0.090), vec3(0.205, 0.185, 0.162), smoothstep(0.3, 0.72, big));
  col = mix(col, vec3(0.235, 0.175, 0.13), smoothstep(0.62, 0.8, pfbm(q, vec2(5.0), 4, 33.0)) * 0.55);
  col *= 0.75 + 0.5 * grain;
  col = mix(col, vec3(0.4, 0.37, 0.33), step(0.94, speck) * 0.4);
  col = mix(col, vec3(0.03), step(speck, 0.07) * 0.6);
  col *= 1.0 - fr * 0.55 - fr2 * 0.3;
  col *= 0.8 + 0.3 * ridg;
  col *= 1.0 - 0.3 * smoothstep(0.5, 0.8, pfbm(uv, vec2(22.0, 3.0), 4, 51.0));
  Surf s; s.col = col;
  s.h = clamp(big * 0.55 + ridg * 0.32 + strata * 0.2 - fr * 0.2 - fr2 * 0.08 + (grain - 0.5) * 0.05 - 0.05, 0.0, 1.0);
  s.rough = 0.82 + (grain - 0.5) * 0.2; s.metal = 0.0; return s;
#elif LAYER == 6
  float n = 8.0; float u = uv.x * n; float k = mod(floor(u), n); float lx = fract(u);
  float id = hash12(vec2(k, 7.0)), id2 = hash12(vec2(k, 19.0));
  float warp = pfbm(vec2(uv.x, uv.y), vec2(8.0, 3.0), 3, k + 2.0) - 0.5;
  vec4 kn = pvoro(uv, vec2(8.0, 3.0), 0.8, 13.0);
  float knot = step(0.78, kn.z) * smoothstep(0.30, 0.04, kn.x);
  float grain = pfbm(uv + vec2(warp * 0.05 + knot * 0.03, id), vec2(112.0, 6.0), 4, 1.0);
  float rings = abs(fract((lx + warp * 2.2 + knot) * 5.0 + grain * 1.4) - 0.5) * 2.0;
  float fine = pfbm(uv, vec2(300.0, 24.0), 3, 5.0);
  float joint = smoothstep(0.015, 0.05, min(lx, 1.0 - lx) + (fine - 0.5) * 0.03);
  float endj = fract(uv.y * 1.0 + id2); float endGap = smoothstep(0.004, 0.012, min(endj, 1.0 - endj));
  float split = pcrack(uv, vec2(24.0, 3.0), 4.0, 0.05) * smoothstep(0.5, 0.65, pfbm(uv, vec2(5.0), 3, 8.0));
  vec3 col = mix(vec3(0.085, 0.060, 0.040), vec3(0.175, 0.125, 0.078), id) * (0.65 + 0.5 * rings) * (0.7 + 0.6 * fine);
  col = mix(col, vec3(0.16, 0.148, 0.130) * (0.7 + 0.6 * fine), smoothstep(0.42, 0.7, pfbm(uv, vec2(6.0), 5, 21.0)));  // silvered weathering
  col = mix(col, vec3(0.035, 0.022, 0.014), knot);
  col *= 1.0 - split * 0.65;
  col *= 0.25 + 0.75 * joint * endGap;
  // nail heads
  vec2 np = vec2(lx - 0.5, (fract(uv.y * 2.0 + id2 + 0.04) - 0.04) * 4.0);
  float nail = smoothstep(0.075, 0.055, length(np));
  col = mix(col, vec3(0.055, 0.035, 0.025), nail);
  Surf s; s.col = col;
  s.h = (0.55 + rings * 0.18 + fine * 0.14 + (id - 0.5) * 0.15 - split * 0.35 + nail * 0.3) * joint * endGap;
  s.rough = 0.82 - nail * 0.35 + (fine - 0.5) * 0.2; s.metal = nail * 0.7; return s;
#elif LAYER == 7
  float big = pfbm(uv, vec2(5.0), 6, 1.0), mid = pfbm(uv, vec2(24.0), 4, 2.0), fine = pfbm(uv, vec2(120.0), 3, 3.0);
  float rust = smoothstep(0.46, 0.62, big + (mid - 0.5) * 0.35);
  vec4 pv = pvoro(uv, vec2(60.0), 1.0, 6.0);
  float pit = smoothstep(0.3, 0.1, pv.x) * step(0.6, pv.z) * rust;
  float scratch = smoothstep(0.80, 0.9, pfbm(vec2(uv.x + uv.y, uv.y), vec2(90.0, 6.0), 3, 9.0));
  vec3 iron = vec3(0.105, 0.100, 0.098) * (0.75 + 0.5 * fine) + scratch * 0.09;
  vec3 rc = mix(vec3(0.085, 0.035, 0.016), vec3(0.23, 0.098, 0.030), mid) * (0.65 + 0.7 * fine);
  rc = mix(rc, vec3(0.35, 0.19, 0.07), step(0.75, pfbm(uv, vec2(56.0), 3, 15.0)) * 0.5);
  Surf s; s.col = mix(iron, rc, rust) * (1.0 - pit * 0.4);
  s.h = 0.5 + rust * (mid - 0.4) * 0.6 - pit * 0.3 + (fine - 0.5) * 0.12;
  s.rough = mix(0.40 + fine * 0.18 - scratch * 0.12, 0.88, rust); s.metal = 1.0 - rust * 0.85; return s;
#elif LAYER == 8
  float big = pfbm(uv, vec2(4.0), 6, 1.0), fine = pfbm(uv, vec2(100.0), 3, 3.0);
  vec4 dim = pvoro(uv, vec2(18.0), 1.0, 2.0);
  float dent = smoothstep(0.0, 0.6, dim.x);
  float tarn = smoothstep(0.47, 0.68, big + (fine - 0.5) * 0.3 + (1.0 - dent) * 0.05);
  vec3 gold = vec3(0.62, 0.44, 0.15) * (0.8 + 0.4 * fine);
  vec3 tc = mix(vec3(0.10, 0.065, 0.025), vec3(0.055, 0.075, 0.042), pfbm(uv, vec2(12.0), 4, 7.0));
  Surf s; s.col = mix(gold, tc, tarn);
  s.h = 0.4 + dent * 0.35 + (fine - 0.5) * 0.1 - tarn * 0.05;
  s.rough = mix(0.30 + fine * 0.12, 0.7, tarn); s.metal = 1.0 - tarn * 0.45; return s;
#elif LAYER == 9
  float big = pfbm(uv, vec2(4.0), 5, 1.0), fine = pfbm(uv, vec2(90.0), 4, 3.0);
  float pore = smoothstep(0.28, 0.12, pvoro(uv, vec2(70.0), 1.0, 5.0).x);
  float cr = pcrack(uv, vec2(7.0, 3.0), 9.0, 0.018);
  vec3 col = mix(vec3(0.46, 0.39, 0.27), vec3(0.21, 0.14, 0.075), smoothstep(0.4, 0.72, big)) * (0.82 + 0.36 * fine);
  Surf s; s.col = col * (1.0 - cr * 0.5 - pore * 0.3);
  s.h = 0.6 + (fine - 0.5) * 0.2 - cr * 0.3 - pore * 0.18; s.rough = 0.62 + big * 0.2; s.metal = 0.0; return s;
#elif LAYER == 10
  float big = pfbm(uv, vec2(3.0), 6, 1.0), fine = pfbm(uv, vec2(70.0), 4, 3.0), mid = pfbm(uv, vec2(12.0), 4, 4.0);
  float fall = smoothstep(0.575, 0.60, big + (mid - 0.5) * 0.22);
  vec3 pc = mix(vec3(0.30, 0.265, 0.205), vec3(0.185, 0.155, 0.115), pfbm(uv, vec2(5.0), 4, 8.0)) * (0.85 + 0.3 * fine);
  pc *= 1.0 - 0.4 * smoothstep(0.48, 0.78, pfbm(uv, vec2(20.0, 3.0), 4, 12.0));
  float cr = pcrack(uv, vec2(6.0), 29.0, 0.016) * smoothstep(0.45, 0.62, mid);
  Surf under = masonry(uv, 3.0, 12.0, 6.0, 9.0, 53.0, 0.012, 0.9);
  Surf s;
  s.col = mix(pc * (1.0 - cr * 0.6), under.col * vec3(1.15, 0.9, 0.75), fall);
  s.h = mix(0.82 + (fine - 0.5) * 0.1 - cr * 0.3, under.h * 0.5, fall);
  s.rough = 0.93; s.metal = 0.0; return s;
#elif LAYER == 11
  vec2 w = vec2(pfbm(uv, vec2(3.0), 6, 3.0), pfbm(uv, vec2(3.0), 6, 9.0)) - 0.5;
  vec2 q = uv + w * 0.35;
  float v1 = 1.0 - abs(pfbm(q, vec2(5.0), 5, 1.0) * 2.0 - 1.0);
  float v2 = 1.0 - abs(pfbm(q, vec2(13.0), 4, 5.0) * 2.0 - 1.0);
  float vein = pow(v1, 18.0) + pow(v2, 26.0) * 0.55;
  float cloudy = pfbm(q, vec2(4.0), 5, 11.0), fine = pfbm(uv, vec2(90.0), 3, 7.0);
  vec3 col = mix(vec3(0.30, 0.285, 0.265), vec3(0.47, 0.445, 0.40), cloudy) * (0.92 + 0.16 * fine);
  col = mix(col, vec3(0.085, 0.082, 0.09), saturate(vein));
  col = mix(col, vec3(0.28, 0.19, 0.10), smoothstep(0.55, 0.75, pfbm(uv, vec2(6.0), 4, 17.0)) * 0.4);
  Surf s; s.col = col; s.h = 0.6 - saturate(vein) * 0.12 + (fine - 0.5) * 0.06;
  s.rough = 0.22 + smoothstep(0.45, 0.7, pfbm(uv, vec2(5.0), 5, 23.0)) * 0.45; s.metal = 0.0; return s;
#elif LAYER == 12
  float big = pfbm(uv, vec2(4.0), 6, 1.0), fine = pfbm(uv, vec2(130.0), 4, 3.0), mid = pfbm(uv, vec2(24.0), 4, 4.0);
  vec4 p1 = pvoro(uv, vec2(44.0), 1.0, 5.0), p2 = pvoro(uv, vec2(110.0), 1.0, 15.0);
  float peb = step(0.66, p1.z) * smoothstep(0.42, 0.28, p1.x);
  float peb2 = step(0.6, p2.z) * smoothstep(0.42, 0.25, p2.x);
  vec3 soil = mix(vec3(0.058, 0.045, 0.031), vec3(0.118, 0.094, 0.062), mid) * (0.7 + 0.6 * fine);
  float grass = smoothstep(0.52, 0.68, big) * smoothstep(0.45, 0.62, pfbm(uv, vec2(150.0, 40.0), 3, 21.0));
  soil = mix(soil, vec3(0.145, 0.122, 0.055) * (0.6 + 0.8 * fine), grass);
  vec3 pcol = mix(vec3(0.11, 0.105, 0.10), vec3(0.24, 0.21, 0.17), p1.w);
  vec3 col = mix(soil, pcol, peb); col = mix(col, vec3(0.17, 0.155, 0.13) * (0.6 + 0.8 * p2.w), peb2 * 0.8);
  col = mix(col, vec3(0.19, 0.185, 0.18), smoothstep(0.66, 0.82, pfbm(uv, vec2(8.0), 5, 41.0)) * 0.45); // old ash
  Surf s; s.col = col; s.h = 0.35 + mid * 0.2 + (fine - 0.5) * 0.18 + peb * (0.35 * (1.0 - p1.x * 2.0) + 0.12) + peb2 * 0.14 + grass * 0.1;
  s.rough = 0.95 - peb * 0.2; s.metal = 0.0; return s;
#elif LAYER == 13
  vec2 w = vec2(pfbm(uv, vec2(8.0), 4, 3.0), pfbm(uv, vec2(8.0), 4, 9.0)) - 0.5;
  vec4 v = pvoro(uv + w * vec2(0.09, 0.05), vec2(11.0, 3.0), 0.9, 5.0);
  float fur = smoothstep(0.02, 0.28, v.y - v.x);
  float fine = pfbm(uv, vec2(120.0, 40.0), 4, 2.0), mid = pfbm(uv, vec2(30.0, 12.0), 4, 12.0);
  vec3 col = mix(vec3(0.022, 0.017, 0.013), mix(vec3(0.105, 0.087, 0.068), vec3(0.17, 0.152, 0.13), mid), fur) * (0.7 + 0.6 * fine);
  Surf s; s.col = col; s.h = fur * 0.65 + mid * 0.22 + (fine - 0.5) * 0.14; s.rough = 0.95; s.metal = 0.0; return s;
#elif LAYER == 14
  float big = pfbm(uv, vec2(4.0), 6, 1.0), fine = pfbm(uv, vec2(110.0), 4, 3.0), mid = pfbm(uv, vec2(16.0), 5, 4.0);
  float pit = smoothstep(0.3, 0.12, pvoro(uv, vec2(52.0), 1.0, 5.0).x) * smoothstep(0.42, 0.6, pfbm(uv, vec2(7.0), 3, 15.0));
  float cr = pcrack(uv, vec2(3.0), 33.0, 0.016) * smoothstep(0.48, 0.64, pfbm(uv, vec2(5.0), 3, 18.0));
  vec3 col = mix(vec3(0.205, 0.192, 0.170), vec3(0.115, 0.112, 0.108), smoothstep(0.35, 0.68, big)) * (0.84 + 0.32 * fine) * (0.82 + 0.36 * mid);
  col *= 1.0 - 0.45 * smoothstep(0.46, 0.78, pfbm(uv, vec2(30.0, 3.0), 5, 42.0));
  vec4 lv = pvoro(uv + (vec2(fine, mid) - 0.5) * 0.035, vec2(14.0), 1.0, 99.0);
  float lich = step(0.68, lv.z) * smoothstep(0.46, 0.2, lv.x + (fine - 0.5) * 0.45);
  col = mix(col, lv.w < 0.5 ? vec3(0.34, 0.33, 0.25) : (lv.w < 0.8 ? vec3(0.28, 0.17, 0.06) : vec3(0.10, 0.135, 0.075)), lich * 0.7);
  Surf s; s.col = col * (1.0 - cr * 0.55 - pit * 0.3); s.h = 0.55 + (mid - 0.5) * 0.35 + (fine - 0.5) * 0.12 - pit * 0.2 - cr * 0.3 + lich * 0.05;
  s.rough = 0.78 + lich * 0.15; s.metal = 0.0; return s;
#else
  float big = pfbm(uv, vec2(4.0), 6, 1.0), fine = pfbm(uv, vec2(110.0), 4, 3.0), mid = pfbm(uv, vec2(20.0), 5, 4.0);
  float row = floor(uv.y * 4.0);
  float jy = abs(fract(uv.y * 4.0 + 0.5) - 0.5) * 2.4 / 4.0;
  float jx = abs(fract(uv.x * 2.0 + hash11(mod(row, 4.0)) + 0.5) - 0.5) * 2.4 / 2.0;
  float joint = smoothstep(0.002, 0.007, min(jy, jx) + (fine - 0.5) * 0.004);
  float tool = abs(fract((uv.x * 3.0 + uv.y * 5.0) * 16.0 + pfbm(uv, vec2(14.0), 3, 6.0) * 1.6) - 0.5) * 2.0;
  float pit = smoothstep(0.28, 0.12, pvoro(uv, vec2(60.0), 1.0, 25.0).x) * smoothstep(0.48, 0.66, mid);
  vec3 col = mix(vec3(0.188, 0.176, 0.158), vec3(0.138, 0.134, 0.130), smoothstep(0.34, 0.68, big)) * (0.86 + 0.28 * fine) * (0.84 + 0.32 * mid);
  col *= 1.0 - 0.38 * smoothstep(0.48, 0.80, pfbm(uv, vec2(24.0, 3.0), 5, 63.0));
  col = mix(col, vec3(0.032, 0.030, 0.029), smoothstep(0.58, 0.82, pfbm(uv, vec2(5.0), 5, 73.0)) * 0.5);
  Surf s; s.col = col * (1.0 - pit * 0.3) * (0.45 + 0.55 * joint);
  s.h = (0.62 + (mid - 0.5) * 0.22 + (tool - 0.5) * 0.08 + (fine - 0.5) * 0.1 - pit * 0.18) * mix(0.55, 1.0, joint);
  s.rough = 0.80 + (fine - 0.5) * 0.15; s.metal = 0.0; return s;
#endif
}
`;

const BAKE_PASS1 = BAKE_COMMON + BAKE_SURF + /* glsl */`
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
  Surf s = surf(vUv);
  o0 = vec4(max(s.col, 0.0), clamp(s.h, 0.0, 1.0));
  o1 = vec4(clamp(s.rough, 0.04, 1.0), clamp(s.metal, 0.0, 1.0), 0.0, 1.0);
}`;

const BAKE_PASSA = /* glsl */`
in vec2 vUv; uniform sampler2D uT0; uniform float uTexel;
layout(location = 0) out vec4 o;
void main() {
  vec4 c = texture(uT0, vUv);
  // cavity darkening: compare against a ring of neighbours
  float avg = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) / 12.0 * TAU + 0.4;
    float r = (i % 2 == 0) ? 5.0 : 13.0;
    avg += texture(uT0, vUv + vec2(cos(a), sin(a)) * r * uTexel).a;
  }
  avg /= 12.0;
  float cav = clamp(1.0 - max(avg - c.a, 0.0) * 1.9, 0.38, 1.0);
  float edge = clamp(max(c.a - avg, 0.0) * 0.9, 0.0, 0.25);
  o = vec4(c.rgb * cav * (1.0 + edge), c.a);
}`;

const BAKE_PASSB = /* glsl */`
in vec2 vUv; uniform sampler2D uT0; uniform sampler2D uT1; uniform float uTexel; uniform float uSlope;
layout(location = 0) out vec4 o;
float H(vec2 d) { return texture(uT0, vUv + d * uTexel).a; }
void main() {
  float gx = (H(vec2(1, -1)) + 2.0 * H(vec2(1, 0)) + H(vec2(1, 1))) - (H(vec2(-1, -1)) + 2.0 * H(vec2(-1, 0)) + H(vec2(-1, 1)));
  float gy = (H(vec2(-1, 1)) + 2.0 * H(vec2(0, 1)) + H(vec2(1, 1))) - (H(vec2(-1, -1)) + 2.0 * H(vec2(0, -1)) + H(vec2(1, -1)));
  vec3 n = normalize(vec3(-gx * uSlope / 8.0, -gy * uSlope / 8.0, 1.0));
  vec4 m = texture(uT1, vUv);
  o = vec4(n.xy * 0.5 + 0.5, m.r, m.g);
}`;

function bakeTextures(renderer, size, onProgress) {
  const mk = (srgb) => {
    const rt = new THREE.WebGLArrayRenderTarget(size, size, LAYER_COUNT, { depthBuffer: false });
    const t = rt.texture;
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    t.generateMipmaps = false;
    return rt;
  };
  const arrA = mk(true), arrB = mk(false);
  const tmp = new THREE.WebGLRenderTarget(size, size, {
    count: 2, depthBuffer: false, type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
  });
  const passA = fsMaterial(BAKE_PASSA, { uT0: U(tmp.textures[0]), uTexel: U(1 / size) });
  const passB = fsMaterial(BAKE_PASSB, { uT0: U(tmp.textures[0]), uT1: U(tmp.textures[1]), uTexel: U(1 / size), uSlope: U(1) });
  for (let i = 0; i < LAYER_COUNT; i++) {
    const m = fsMaterial(BAKE_PASS1, {}, { defines: { LAYER: i } });
    fsPass(renderer, m, tmp);
    fsPass(renderer, passA, arrA, i);
    // slope = relief depth expressed in texels
    passB.uniforms.uSlope.value = LAYERS[i].depth / (LAYERS[i].tile / size);
    // clamp extreme relief so mip-mapped normals stay well behaved
    passB.uniforms.uSlope.value = Math.min(passB.uniforms.uSlope.value, 26 * size / 1024);
    if (i === LAYER_COUNT - 1) arrB.texture.generateMipmaps = true;
    fsPass(renderer, passB, arrB, i);
    m.dispose();
    if (onProgress) onProgress((i + 1) / LAYER_COUNT);
  }
  // build the mip chains once, after every layer is in place
  const gl = renderer.getContext();
  for (const rt of [arrA, arrB]) {
    const glTex = renderer.properties.get(rt.texture).__webglTexture;
    renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, glTex);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    renderer.state.unbindTexture();
  }
  renderer.setRenderTarget(null);
  tmp.dispose();
  return { albedo: arrA.texture, normal: arrB.texture, targets: [arrA, arrB] };
}

// tileable 3D noise: r = perlin-worley, g = worley mid, b = worley fine, a = value fbm
function bakeNoise3D(renderer, size = 96) {
  const rt = new THREE.WebGL3DRenderTarget(size, size, size, { depthBuffer: false });
  const t = rt.texture;
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const mat = fsMaterial(/* glsl */`
    in vec2 vUv; uniform float uZ; layout(location = 0) out vec4 o;
    vec3 grad(vec3 c, float per) { vec3 h = hash33(mod(c, per) + 17.0) * 2.0 - 1.0; return normalize(h + 1e-4); }
    float perlin(vec3 p, float per) {
      vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      float r = mix(mix(mix(dot(grad(i, per), f), dot(grad(i + vec3(1,0,0), per), f - vec3(1,0,0)), u.x),
        mix(dot(grad(i + vec3(0,1,0), per), f - vec3(0,1,0)), dot(grad(i + vec3(1,1,0), per), f - vec3(1,1,0)), u.x), u.y),
        mix(mix(dot(grad(i + vec3(0,0,1), per), f - vec3(0,0,1)), dot(grad(i + vec3(1,0,1), per), f - vec3(1,0,1)), u.x),
        mix(dot(grad(i + vec3(0,1,1), per), f - vec3(0,1,1)), dot(grad(i + vec3(1,1,1), per), f - vec3(1,1,1)), u.x), u.y), u.z);
      return r;
    }
    float worley(vec3 p, float per) {
      vec3 i = floor(p), f = fract(p); float d = 1.0;
      for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(x, y, z); vec3 o = hash33(mod(i + g, per) + 5.0);
        vec3 r = g + o - f; d = min(d, dot(r, r));
      }
      return 1.0 - sqrt(d);
    }
    void main() {
      vec3 p = vec3(vUv, uZ);
      float pf = 0.0, a = 0.55, fr = 4.0;
      for (int i = 0; i < 4; i++) { pf += a * perlin(p * fr, fr); a *= 0.52; fr *= 2.0; }
      pf = saturate(pf * 0.85 + 0.5);
      float w1 = worley(p * 4.0, 4.0) * 0.625 + worley(p * 8.0, 8.0) * 0.25 + worley(p * 16.0, 16.0) * 0.125;
      float w2 = worley(p * 8.0, 8.0) * 0.625 + worley(p * 16.0, 16.0) * 0.25 + worley(p * 32.0, 32.0) * 0.125;
      float w3 = worley(p * 16.0, 16.0) * 0.65 + worley(p * 32.0, 32.0) * 0.35;
      float pw = saturate((pf - (w1 - 1.0)) / (1.0 - (w1 - 1.0)));
      float vf = 0.0; a = 0.5; fr = 3.0;
      for (int i = 0; i < 5; i++) { vf += a * (perlin(p * fr + 0.37, fr) * 0.7 + 0.5); a *= 0.5; fr *= 2.0; }
      o = vec4(pw, w2, w3, saturate(vf / 0.969));
    }`, { uZ: U(0) });
  for (let z = 0; z < size; z++) {
    mat.uniforms.uZ.value = (z + 0.5) / size;
    fsPass(renderer, mat, rt, z);
  }
  renderer.setRenderTarget(null);
  mat.dispose();
  return rt.texture;
}
