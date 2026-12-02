// ---------------------------------------------------------------------------------------------
// GPU MATERIAL COMPILER: a fragment-shader "surface function" evaluates each spec's pattern
// family (periodically, so tiles are seamless) into colour, height, roughness, AO and emission.
// Each HD Lens renders those into its own texture arrays with its own output "style".
// ---------------------------------------------------------------------------------------------
const BAKE_COMMON = `
uniform vec3 uPal[4]; uniform vec4 uP; uniform float uSeed, uRough, uMetal, uEmit, uHeight, uDetail, uFamId, uTexel;
struct Surf { vec3 col; float h; float rough; float ao; float emis; float alpha; float tint; float metal; };
Surf S0(){ return Surf(uPal[1], 0.5, uRough, 1.0, 0.0, 1.0, 1.0, uMetal); }
float ph(vec2 i, float per){ return hash12(mod(i, per) + uSeed * 1.37 + per * 0.113); }
vec2 ph2(vec2 i, float per){ return hash22(mod(i, per) + uSeed * 2.11 + per * 0.217); }
float pn(vec2 uv, float per){ vec2 p = uv * per, i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(ph(i,per), ph(i+vec2(1,0),per), f.x), mix(ph(i+vec2(0,1),per), ph(i+vec2(1,1),per), f.x), f.y); }
float pfbm(vec2 uv, float per, int oct){ float s = 0.0, a = 0.5, n = 0.0; for (int o = 0 + uZero; o < oct; o++){ s += a * pn(uv, per); n += a; per *= 2.0; a *= 0.52; } return s / n; }
// anisotropic periodic noise (separate periods per axis)
float pn2(vec2 uv, vec2 per){ vec2 p = uv * per, i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = hash12(mod(i, per) + uSeed), b = hash12(mod(i+vec2(1,0), per) + uSeed), c = hash12(mod(i+vec2(0,1), per) + uSeed), d = hash12(mod(i+vec2(1,1), per) + uSeed);
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
// periodic voronoi: x = distance to nearest, y = distance to edge, z = cell random, w = cell random 2
vec4 pvor(vec2 uv, float per, float jitter){
  vec2 p = uv * per, i = floor(p), f = fract(p); float d1 = 9.0; vec2 mg, mr, id;
  for (int y = -1 + uZero; y <= 1; y++) for (int x = -1 + uZero; x <= 1; x++){ vec2 g = vec2(x,y); vec2 o = 0.5 + (ph2(i+g, per) - 0.5) * jitter; vec2 r = g + o - f; float d = dot(r,r); if (d < d1){ d1 = d; mr = r; mg = g; id = i+g; } }
  float de = 9.0;
  for (int y = -1 + uZero; y <= 1; y++) for (int x = -1 + uZero; x <= 1; x++){ vec2 g = mg + vec2(x,y); vec2 o = 0.5 + (ph2(i+g, per) - 0.5) * jitter; vec2 r = g + o - f; if (dot(mr-r, mr-r) > 0.0001) de = min(de, dot(0.5*(mr+r), normalize(r-mr))); }
  return vec4(sqrt(d1), de, ph(id, per), ph(id + 19.0, per));
}
vec3 pal3(float t){ t = sat(t); if (t < 0.5) return mix(uPal[0], uPal[1], t * 2.0); return mix(uPal[1], uPal[2], (t - 0.5) * 2.0); }
float sdBox(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = sat(dot(pa,ba) / max(dot(ba,ba), 1e-5)); return length(pa - ba * h); }
float fill(float d){ return 1.0 - smoothstep(-uTexel, uTexel, d); }
vec2 wrapd(vec2 d){ return d - floor(d + 0.5); }
`;

const BAKE_MINERAL = `
Surf surface(vec2 uv){
  Surf s = S0(); int fam = int(uFamId + 0.5);
  vec2 warp = vec2(pfbm(uv, 4.0, 3), pfbm(uv + 0.37, 4.0, 3)) - 0.5;
  float fine = (pn(uv, 64.0) - 0.5) * uDetail, grain = (pn(uv, 128.0) - 0.5) * uDetail;
  float big = pfbm(uv + warp * 0.25, 4.0, 5);
  if (fam == 0) { // speckle
    float per = 7.0 + uP.x;
    vec4 v = pvor(uv + warp * 0.05, per * 2.0, 1.0);
    float t = big * 0.9 + (v.z - 0.5) * 0.75 * (0.35 + uP.y);
    s.col = pal3(t); if (v.w > 0.9 - uP.y * 0.1) s.col = mix(s.col, uPal[3], 0.75 * smoothstep(0.35, 0.1, v.x));
    if (uP.z > 0.5) { float vein = 1.0 - smoothstep(0.0, 0.04, abs(pfbm(uv + warp * 0.5, 3.0, 4) - 0.5)); s.col = mix(s.col, uPal[0], vein * 0.65); }
    s.h = 0.5 + (big - 0.5) * 0.5 + fine * 0.2 - smoothstep(0.35, 0.5, v.x) * 0.08;
    s.col += fine * 0.09 + grain * 0.06;
  } else if (fam == 1) { // strata: layered rock with fractures
    float layers = uP.x;
    float yw = uv.y + (pfbm(uv, 3.0, 4) - 0.5) * (0.35 - uP.y * 0.2);
    float band = pn2(vec2(uv.x * 0.0, yw), vec2(1.0, layers * 2.0));
    float band2 = pn2(vec2(uv.x, yw), vec2(3.0, layers * 4.0));
    float rockiness = pfbm(uv + warp * 0.3, 5.0, 6);
    float t = mix(rockiness, band * 0.65 + band2 * 0.35, uP.y * 0.8 + uP.z * 0.15);
    s.col = pal3(t * 1.35 - 0.17);
    vec4 cr = pvor(uv + warp * 0.18, 3.0, 1.0);
    float crack = (1.0 - smoothstep(0.0, 0.035, cr.y)) * smoothstep(0.42, 0.62, pn(uv, 6.0));
    vec4 cr2 = pvor(uv + warp * 0.12 + 0.31, 7.0, 1.0);
    crack = max(crack, (1.0 - smoothstep(0.0, 0.05, cr2.y)) * smoothstep(0.62, 0.8, pn(uv + 0.5, 9.0)) * 0.6);
    s.col = mix(s.col, uPal[0] * 0.62, crack * 0.8);
    float speck = smoothstep(0.78, 0.92, pn(uv, 48.0)); s.col = mix(s.col, uPal[3], speck * 0.5 * uDetail);
    s.h = 0.52 + (rockiness - 0.5) * 0.75 + (band2 - 0.5) * 0.22 * uP.y - crack * 0.35 + fine * 0.14;
    s.col += fine * 0.07 + grain * 0.05;
    s.ao = 1.0 - crack * 0.5;
  } else if (fam == 2) { // cobble and gravel
    float per = uP.x;
    vec4 v = pvor(uv + warp * 0.09, per, 0.86);
    float stone = smoothstep(0.015, 0.11, v.y);
    float dome = sqrt(sat(v.y * 3.2));
    vec3 sc = pal3(v.z * 0.9 + (pfbm(uv, 12.0, 4) - 0.5) * 0.9 + 0.05);
    sc = mix(sc, uPal[3], smoothstep(0.72, 0.95, v.w) * 0.45);
    vec3 mortar = uPal[0] * 0.55 + grain * 0.1;
    s.col = mix(mortar, sc + fine * 0.11, stone);
    s.h = stone * (0.45 + dome * 0.45 + (v.w - 0.5) * 0.16 + (pfbm(uv, 16.0, 3) - 0.5) * 0.18);
    if (uP.y > 0.5) { float moss = smoothstep(0.5, 0.64, pfbm(uv + warp, 5.0, 5) + (1.0 - stone) * 0.16); s.col = mix(s.col, uPal[3] * (0.75 + pn(uv, 64.0) * 0.5), moss); s.h += moss * 0.07; }
    s.ao = 0.45 + 0.55 * smoothstep(0.0, 0.16, v.y);
    if (uEmit > 0.0) { float hot = 1.0 - stone; s.col = mix(sc * 0.55 + uPal[1] * 0.3, mix(uPal[3], uPal[0], pn(uv, 20.0)), hot); s.emis = hot; }
  } else if (fam == 3) { // bricks and roof tiles
    float rows = max(uP.x, 1.0), cols = max(uP.y, 1.0);
    vec2 g = vec2(uv.x * cols, uv.y * rows);
    float row = floor(g.y); g.x += mod(row, 2.0) * 0.5;
    vec2 cell = floor(g), f = fract(g);
    vec2 sz = vec2(1.0 / cols, 1.0 / rows);
    vec2 d = (min(f, 1.0 - f)) * sz;
    float edge = min(d.x, d.y) + (pfbm(uv, 18.0, 3) - 0.5) * 0.026;
    float brick = smoothstep(0.012, 0.03, edge);
    float cr = ph(mod(cell, vec2(cols, rows)), max(rows, cols));
    vec3 bc = pal3(cr * 0.75 + (pfbm(uv + warp * 0.2, 10.0, 4) - 0.5) * 0.85 + 0.14);
    s.col = mix(uPal[0] * 0.62, bc + fine * 0.1, brick);
    s.h = brick * (0.72 + (pfbm(uv, 12.0, 4) - 0.5) * 0.3 + smoothstep(0.012, 0.1, edge) * 0.18);
    s.ao = 0.55 + 0.45 * smoothstep(0.0, 0.05, edge);
    if (uP.z > 0.5) { float moss = smoothstep(0.52, 0.64, pfbm(uv + warp, 5.0, 5) + (1.0 - brick) * 0.14); s.col = mix(s.col, vec3(0.29, 0.43, 0.14) * (0.8 + pn(uv, 50.0) * 0.5), moss); }
    if (uP.w > 0.5) { vec4 v = pvor(uv + warp * 0.2, 4.0, 1.0); float c = (1.0 - smoothstep(0.0, 0.025, v.y)) * smoothstep(0.35, 0.65, pn(uv, 5.0)); s.col = mix(s.col, uPal[0] * 0.4, c); s.h -= c * 0.3; }
  } else if (fam == 8) { // dirt
    vec4 v = pvor(uv + warp * 0.1, 11.0, 1.0);
    vec4 v2 = pvor(uv + warp * 0.05 + 0.4, 23.0, 1.0);
    s.col = pal3(big * 1.4 - 0.2 + (v2.z - 0.5) * 0.35);
    float pebble = step(0.9, v.w) * smoothstep(0.03, 0.12, v.y);
    s.col = mix(s.col, mix(uPal[1], uPal[3], v.z * 0.7), pebble * 0.78);
    s.h = 0.4 + big * 0.25 + sqrt(sat(v2.y * 2.5)) * 0.14 + pebble * (0.14 + sqrt(sat(v.y * 3.0)) * 0.2) + fine * 0.18;
    s.col += fine * 0.12 + grain * 0.08;
    if (uP.x > 2.5) { vec4 n = pvor(uv + warp * 0.4, 8.0, 1.0); float needle = 1.0 - smoothstep(0.0, 0.06, abs(n.y - 0.1)); s.col = mix(s.col, uPal[3], needle * 0.5); }
    if (uP.x > 1.5 && uP.x < 2.5) { s.rough = 0.3 + 0.3 * big; s.col *= 0.92; }
    s.ao = 0.75 + 0.25 * smoothstep(0.0, 0.1, v2.y);
  } else if (fam == 9) { // sand with wind ripples
    float rip = sin((uv.y * 6.0 + (pfbm(uv, 3.0, 3) - 0.5) * 2.2 + uv.x) * 6.28318);
    s.col = pal3(0.45 + big * 0.4 + rip * 0.09);
    float g1 = pn(uv, 128.0), g2 = pn(uv + 0.5, 96.0);
    s.col = mix(s.col, uPal[3] * 1.06, smoothstep(0.72, 0.9, g1) * 0.6 * uDetail);
    s.col = mix(s.col, uPal[0] * 0.85, smoothstep(0.76, 0.92, g2) * 0.55 * uDetail);
    s.h = 0.5 + rip * 0.12 + (big - 0.5) * 0.18 + (g1 - 0.5) * 0.14 * uDetail;
  } else if (fam == 12) { // ore: rock matrix with crystals or metal lumps
    float rockiness = pfbm(uv + warp * 0.3, 5.0, 6);
    s.col = mix(uPal[0], uPal[1], sat(rockiness * 1.9 - 0.45)) + fine * 0.07;
    s.h = 0.45 + (rockiness - 0.5) * 0.6 + fine * 0.1;
    int shp = int(uP.x + 0.5);
    float per = shp == 4 ? 4.0 : 5.0;
    vec4 v = pvor(uv + warp * 0.07, per, 0.8);
    float present = step(0.48, v.w);
    float size = (shp == 0 ? 0.36 : shp == 4 ? 0.4 : 0.31) + (v.z - 0.5) * 0.12;
    float rr = v.x + (pfbm(uv, 20.0, 3) - 0.5) * (shp >= 2 ? 0.12 : 0.3);
    float ore = present * (1.0 - smoothstep(size - 0.03, size + 0.02, rr));
    float halo = present * (1.0 - smoothstep(size, size + 0.09, rr)) * (1.0 - ore);
    vec4 facet = pvor(uv + 0.21, 22.0, 1.0);
    vec3 oc = mix(uPal[2], uPal[3], smoothstep(0.35, 0.95, facet.z)) * (0.78 + facet.z * 0.4);
    if (shp == 0) oc = mix(uPal[2], uPal[3], step(0.86, facet.z));
    s.col = mix(s.col, uPal[0] * 0.55, halo * 0.75); s.col = mix(s.col, oc, ore);
    s.h += ore * (0.18 + facet.z * 0.16) - halo * 0.08;
    s.rough = mix(uRough, shp == 1 || shp == 2 ? 0.28 : shp == 0 ? 0.35 : 0.1, ore);
    s.metal = ore * (shp == 1 || shp == 2 ? 0.85 : 0.0);
    s.emis = ore * (uEmit > 0.0 ? 1.0 : 0.0);
    s.ao = 1.0 - halo * 0.35; s.tint = 1.0;
  } else if (fam == 13) { // faceted crystal
    vec4 v = pvor(uv + warp * 0.04, 4.0, 1.0);
    vec4 v2 = pvor(uv + 0.43, 7.0, 1.0);
    float facet = v.z * 0.65 + v2.z * 0.35;
    s.col = pal3(facet * 1.1 - 0.05);
    float edge = 1.0 - smoothstep(0.0, 0.04, v.y); float edge2 = 1.0 - smoothstep(0.0, 0.03, v2.y);
    s.col = mix(s.col, uPal[3], max(edge, edge2 * 0.5) * 0.7);
    float glint = smoothstep(0.86, 0.97, pn(uv, 32.0)); s.col += glint * 0.35 * uDetail;
    s.h = 0.4 + facet * 0.4 + (v.y) * 0.4 - edge * 0.1;
    s.emis = uEmit > 0.0 ? 0.45 + 0.55 * facet : 0.0;
    s.rough = uRough + pn(uv, 16.0) * 0.08;
  } else if (fam == 17) { // dressed tiles
    float nx = max(uP.x, 1.0), ny = max(uP.y, 1.0);
    vec2 g = uv * vec2(nx, ny), f = fract(g) - 0.5;
    float d = sdBox(f / vec2(nx, ny), 0.5 / vec2(nx, ny) - 0.012, 0.02 / max(nx, ny));
    float inner = sdBox(f / vec2(nx, ny), 0.5 / vec2(nx, ny) - 0.11 / max(nx, ny), 0.01);
    float rockiness = pfbm(uv + warp * 0.2, 7.0, 5);
    s.col = pal3(rockiness * 1.2 - 0.1 + ph(floor(g), 4.0) * 0.15) + fine * 0.08;
    float groove = (1.0 - smoothstep(0.0, 0.014, abs(inner))) ;
    s.col = mix(s.col, uPal[0] * 0.7, groove * 0.7); s.col = mix(uPal[0] * 0.5, s.col, fill(d));
    s.h = fill(d) * (0.6 + smoothstep(0.0, -0.05, d) * 0.2 - groove * 0.25 + (rockiness - 0.5) * 0.15);
    if (uP.z > 0.5) { vec2 q = abs(f / vec2(nx, ny)); float emb = 1.0 - smoothstep(0.012, 0.022, abs(q.x + q.y - 0.09 / max(nx, ny) * 2.0)); s.col = mix(s.col, uPal[3], emb); s.metal = emb; s.rough = mix(s.rough, 0.25, emb); }
    s.ao = 0.7 + 0.3 * fill(d + 0.01);
  } else if (fam == 18) { // snow
    s.col = mix(uPal[1], uPal[3], smoothstep(0.3, 0.75, big));
    s.col += (smoothstep(0.82, 0.98, pn(uv, 96.0))) * 0.12 * uDetail;
    s.h = 0.5 + (big - 0.5) * 0.4 + fine * 0.07; s.rough = 0.62 + pn(uv, 40.0) * 0.18;
  } else if (fam == 19) { // ice with frost and cracks
    vec4 v = pvor(uv + warp * 0.25, 3.0, 1.0);
    float crack = 1.0 - smoothstep(0.0, 0.018, v.y);
    float frost = smoothstep(0.5, 0.78, pfbm(uv + warp * 0.6, 6.0, 5));
    s.col = mix(uPal[0], uPal[2], sat(big * 1.5 - 0.2)); s.col = mix(s.col, uPal[3], max(crack * 0.65, frost * 0.55));
    s.h = 0.5 + frost * 0.12 - crack * 0.12; s.rough = 0.04 + frost * 0.5; s.alpha = 0.62 + frost * 0.25 + crack * 0.2 + uP.x * 0.4;
  } else if (fam == 23) { // plaster, adobe, terracotta
    float trowel = pfbm(uv + warp * 0.6, 5.0, 5);
    s.col = pal3(0.25 + trowel * 0.7 + fine * 0.2);
    float pit = smoothstep(0.76, 0.9, pn(uv, 44.0)) * uDetail; s.col = mix(s.col, uPal[0], pit * 0.5);
    s.h = 0.5 + (trowel - 0.5) * 0.35 - pit * 0.18 + grain * 0.1;
    if (uP.x < 0.5) { vec4 v = pvor(uv + warp * 0.3, 3.0, 1.0); float c = (1.0 - smoothstep(0.0, 0.012, v.y)) * smoothstep(0.55, 0.75, pn(uv, 4.0)); s.col = mix(s.col, uPal[0] * 0.75, c); s.h -= c * 0.18; }
  } else if (fam == 31) { // basalt columns / carved pillars
    float n = 4.0;
    float xw = uv.x * n + (pn(uv, 5.0) - 0.5) * (uP.x > 0.5 ? 0.0 : 0.35);
    float col = floor(xw), fx = fract(xw);
    float round = sqrt(sat(1.0 - pow(abs(fx - 0.5) * 2.0, 2.0)));
    float cr = ph(vec2(col, 0.0), n);
    float brk = 1.0 - smoothstep(0.0, 0.02, abs(fract(uv.y * (uP.x > 0.5 ? 1.0 : 2.0) + cr) - 0.5));
    s.col = pal3(cr * 0.5 + round * 0.4 + (pfbm(uv, 9.0, 4) - 0.5) * 0.8) + fine * 0.06;
    s.col = mix(s.col, uPal[0] * 0.5, max(1.0 - smoothstep(0.02, 0.09, min(fx, 1.0 - fx)), brk * 0.8));
    s.h = 0.25 + round * 0.55 - brk * 0.2 + (pfbm(uv, 14.0, 3) - 0.5) * 0.2; s.ao = 0.55 + round * 0.45;
  } else if (fam == 27) { // pale stone with starlit veins
    float rockiness = pfbm(uv + warp * 0.35, 4.0, 6);
    s.col = pal3(rockiness * 1.3 - 0.12) + fine * 0.05;
    float vein = 1.0 - smoothstep(0.0, 0.016, abs(pfbm(uv + warp * 0.8, 3.0, 4) - 0.52));
    s.col = mix(s.col, uPal[3], vein * 0.85); s.emis = vein * 0.18;
    s.h = 0.5 + (rockiness - 0.5) * 0.5 - vein * 0.1 + fine * 0.08;
  } else if (fam == 28) { // glass
    float d = sdBox(uv - 0.5, vec2(0.47), 0.02);
    float frame = smoothstep(-0.02, 0.0, d);
    float streak = smoothstep(0.05, 0.0, abs(uv.x + uv.y - 0.55)) * 0.7 + smoothstep(0.025, 0.0, abs(uv.x + uv.y - 0.7)) * 0.45;
    bool stained = uP.x > 0.5;
    s.col = mix(uPal[1], uPal[2], streak + frame * 0.5);
    if (stained) { vec4 v = pvor(uv, 3.0, 0.7); s.col *= 0.82 + v.z * 0.3; float lead = max(1.0 - smoothstep(0.0, 0.02, v.y), frame); s.col = mix(s.col, uPal[0] * 0.45, lead); s.alpha = mix(0.55, 0.95, lead); }
    else s.alpha = max(frame * 0.95, streak * 0.45);
    s.h = frame * 0.5 + 0.4 + pn(uv, 6.0) * 0.04; s.rough = 0.03;
  } else if (fam == 29) { // moss and soft growth
    vec4 v = pvor(uv + warp * 0.08, 16.0, 1.0);
    vec4 v2 = pvor(uv + warp * 0.04 + 0.2, 34.0, 1.0);
    float tuft = sqrt(sat(v.y * 3.0));
    s.col = pal3(big * 0.9 + (v2.z - 0.5) * 0.7 + tuft * 0.2 - 0.08);
    s.col = mix(s.col, uPal[3], step(0.9, v2.w) * 0.6);
    s.h = 0.3 + tuft * 0.4 + sqrt(sat(v2.y * 3.0)) * 0.2; s.ao = 0.65 + 0.35 * tuft;
    if (uEmit > 0.0) s.emis = 0.55 + v.z * 0.45;
  }
  return s;
}
`;

const BAKE_ORGANIC = `
// a pile of leaves: later leaves lie on top
Surf leafPile(vec2 uv, float shape, float count){
  Surf s = S0(); s.alpha = 0.0; s.h = 0.0; s.col = uPal[0];
  for (int i = 0 + uZero; i < 90; i++){
    if (float(i) >= count) break;
    float fi = float(i);
    vec2 c = hash22(vec2(fi * 7.31, uSeed + 3.0));
    float ang = hash12(vec2(fi, uSeed * 1.9)) * 6.28318;
    vec2 d = wrapd(uv - c);
    vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * d;
    float len = 0.115, wid = 0.062;
    if (shape > 1.5 && shape < 2.5) { len = 0.13; wid = 0.017; }       // needles
    else if (shape > 2.5 && shape < 3.5) { len = 0.075; wid = 0.036; } // small
    else if (shape > 3.5 && shape < 4.5) { len = 0.17; wid = 0.075; }  // broad
    else if (shape > 4.5) { len = 0.062; wid = 0.052; }                // blossom
    else if (shape > 0.5 && shape < 1.5) { len = 0.13; wid = 0.05; }
    float t = q.x / len;
    if (abs(t) > 1.0) continue;
    float prof = wid * (1.0 - t * t) * (1.0 - t * 0.35);
    if (shape > 4.5) prof = wid * sqrt(max(0.0, 1.0 - t * t)) * (0.8 + 0.2 * cos(atan(q.y, q.x) * 5.0));
    float e = abs(q.y) - prof;
    if (e > 0.0) continue;
    float layer = fi / count;
    float rnd = hash12(vec2(fi * 3.7, uSeed));
    float rib = 1.0 - smoothstep(0.0, 0.007, abs(q.y));
    float side = q.y > 0.0 ? 1.0 : 0.86;
    vec3 lc = pal3(layer * 0.75 + rnd * 0.55 - 0.12) * side;
    lc = mix(lc, uPal[3], rib * 0.45);
    if (shape > 4.5) { lc = mix(uPal[2], uPal[3], rnd) * (0.9 + 0.2 * layer); lc = mix(lc, vec3(0.85, 0.35, 0.5), smoothstep(0.35, 0.0, length(q) / len) * 0.8); }
    s.col = lc; s.alpha = 1.0; s.h = 0.25 + layer * 0.6 + (1.0 - abs(q.y) / max(prof, 0.001)) * 0.12;
    s.ao = 0.5 + 0.5 * layer;
  }
  return s;
}
Surf surface(vec2 uv){
  Surf s = S0(); int fam = int(uFamId + 0.5);
  vec2 warp = vec2(pfbm(uv, 4.0, 3), pfbm(uv + 0.37, 4.0, 3)) - 0.5;
  float fine = (pn(uv, 64.0) - 0.5) * uDetail, grain = (pn(uv, 128.0) - 0.5) * uDetail;
  if (fam == 4) { // planks with seams, nail heads and flowing grain
    float boards = max(uP.x, 1.0);
    float by = uv.y * boards, b = floor(by), fy = fract(by);
    float br = hash12(vec2(b, uSeed));
    float gx = uv.x + br * 3.1;
    float flow = (pn2(vec2(gx, uv.y), vec2(3.0, 8.0)) - 0.5) * 0.9;
    float knotD = length(wrapd(vec2(uv.x - br, (fy - 0.5) / boards)) * vec2(1.0, 2.4));
    float knot = smoothstep(0.1, 0.0, knotD) * step(0.5, hash12(vec2(b, uSeed + 5.0)));
    float rings = sin((fy * 3.2 + flow * 2.4 + knot * 3.0 + pn2(vec2(gx, uv.y), vec2(8.0, 32.0)) * 0.35) * 6.28318);
    float streak = pn2(vec2(gx, uv.y), vec2(6.0, 96.0)) - 0.5;
    s.col = mix(uPal[1], uPal[2], sat(0.55 + rings * 0.28 + streak * 0.8 * uDetail)) * (0.88 + br * 0.24);
    s.col = mix(s.col, uPal[0], knot * 0.75 + smoothstep(0.72, 1.0, rings) * 0.28);
    float seam = 1.0 - smoothstep(0.015, 0.05, min(fy, 1.0 - fy));
    float joint = fract(br * 1.7 + 0.21);
    float jd = abs(wrapd(vec2(uv.x - joint, 0.0)).x);
    float jseam = 1.0 - smoothstep(0.003, 0.009, jd);
    float dark = max(seam, jseam);
    s.col = mix(s.col, uPal[0] * 0.5, dark * 0.9);
    vec2 n1 = wrapd(vec2(uv.x - joint - 0.035, 0.0)) + vec2(0.0, (fy - 0.5) / boards);
    vec2 n2 = wrapd(vec2(uv.x - joint + 0.035, 0.0)) + vec2(0.0, (fy - 0.5) / boards);
    float nail = fill(min(length(n1), length(n2)) - 0.014);
    s.col = mix(s.col, vec3(0.16, 0.15, 0.15), nail);
    float nglint = fill(length(n1 + vec2(0.004, -0.004)) - 0.004); s.col += nglint * 0.25;
    s.h = 0.7 + rings * 0.035 + streak * 0.08 - dark * 0.45 + nail * 0.1 - knot * 0.05;
    s.metal = nail * 0.8; s.rough = mix(uRough, 0.35, nail);
    s.ao = 1.0 - dark * 0.45;
    s.col += grain * 0.05;
  } else if (fam == 5) { // bark
    int kind = int(uP.x + 0.5);
    vec2 w2 = uv + vec2((pfbm(uv, 5.0, 3) - 0.5) * 0.14, 0.0);
    if (kind == 1) { // birch: pale paper with dark lenticels
      s.col = mix(uPal[2], uPal[3], pfbm(uv, 6.0, 4)) + fine * 0.05;
      float dash = smoothstep(0.66, 0.74, pn2(uv + vec2(warp.x * 0.1, 0.0), vec2(5.0, 26.0))) ;
      float scar = smoothstep(0.7, 0.8, pfbm(uv + warp * 0.2, 4.0, 4));
      s.col = mix(s.col, uPal[0] * 0.35, max(dash, scar * 0.85));
      s.col = mix(s.col, uPal[1], smoothstep(0.6, 0.9, pn2(uv, vec2(2.0, 48.0))) * 0.35);
      s.h = 0.6 - dash * 0.15 - scar * 0.2 + (pn2(uv, vec2(3.0, 40.0)) - 0.5) * 0.12;
    } else {
      vec4 v = pvor(vec2(w2.x, w2.y * 0.33), 9.0, 0.9);
      float ridge = smoothstep(0.02, 0.22, v.y);
      float fib = pn2(w2, vec2(36.0, 5.0));
      s.col = pal3(ridge * 0.7 + fib * 0.4 - 0.12 + (v.z - 0.5) * 0.25) + fine * 0.1;
      if (kind == 2) { s.col = mix(s.col, uPal[3], smoothstep(0.6, 0.85, pn2(w2, vec2(48.0, 4.0))) * 0.4); }
      if (kind == 3) { s.col = mix(uPal[1], uPal[2], fib) + fine * 0.06; ridge = fib; }
      if (kind == 4) { vec4 th = pvor(uv + warp * 0.3, 7.0, 1.0); float thorn = smoothstep(0.17, 0.02, th.x) * step(0.6, th.w); s.col = mix(s.col, uPal[3], smoothstep(0.55, 0.75, pfbm(uv + warp, 5.0, 4))); s.col = mix(s.col, vec3(0.55, 0.42, 0.28), thorn); ridge += thorn * 0.5; }
      s.h = 0.2 + ridge * 0.62 + (fib - 0.5) * 0.18;
      s.ao = 0.5 + 0.5 * sat(ridge * 1.3);
    }
  } else if (fam == 6) { // end grain with growth rings
    vec2 d = uv - 0.5;
    float ang = atan(d.y, d.x);
    float r = length(d) + (pn(vec2(ang / 6.28318 + 0.5, 0.0), 7.0) - 0.5) * 0.05 + (pfbm(uv, 6.0, 3) - 0.5) * 0.035;
    float ring = sin(r * 120.0 + pn(uv, 5.0) * 3.0);
    s.col = mix(uPal[1], uPal[2], sat(0.55 + ring * 0.45)) + fine * 0.07;
    s.col = mix(s.col, uPal[0], smoothstep(0.75, 1.0, ring) * 0.55 + smoothstep(0.07, 0.0, r) * 0.6);
    float rays = smoothstep(0.75, 0.92, pn(vec2(ang / 6.28318 + 0.5, r * 0.3), 40.0)) * smoothstep(0.05, 0.2, r);
    s.col = mix(s.col, uPal[0] * 0.8, rays * 0.45);
    float sq = max(abs(d.x), abs(d.y));
    float barkM = smoothstep(0.425, 0.44, sq + (pn(uv, 22.0) - 0.5) * 0.02);
    s.col = mix(s.col, uPal[3] * (0.65 + pn(uv, 30.0) * 0.6), barkM);
    s.h = 0.55 + ring * 0.05 + barkM * (0.15 + (pn(uv, 26.0) - 0.5) * 0.4) - rays * 0.08;
  } else if (fam == 7) { // leaf cluster (cutout)
    s = leafPile(uv, uP.x, uP.x > 4.5 ? 80.0 : uP.x > 1.5 && uP.x < 2.5 ? 90.0 : 64.0);
  } else if (fam == 10) { // grass top: dense short blades seen from above
    float base = pfbm(uv + warp * 0.2, 5.0, 5);
    s.col = mix(uPal[0] * 0.78, uPal[1], base); s.h = 0.3 + base * 0.2;
    for (int i = 0 + uZero; i < 72; i++){
      float fi = float(i);
      vec2 c = hash22(vec2(fi * 5.17, uSeed + 11.0));
      float ang = hash12(vec2(fi, uSeed + 2.0)) * 6.28318;
      vec2 dir = vec2(cos(ang), sin(ang)) * (0.04 + hash12(vec2(fi, 3.0)) * 0.06);
      vec2 d = wrapd(uv - c);
      float t = sat(dot(d, dir) / dot(dir, dir));
      float dist = length(d - dir * t) - 0.011 * (1.0 - t * 0.8);
      if (dist < 0.0) { float rnd = hash12(vec2(fi * 2.3, 9.0)); s.col = mix(uPal[1], uPal[3], t * 0.7 + rnd * 0.35) * (0.82 + rnd * 0.28); s.h = 0.42 + t * 0.3 + fi / 72.0 * 0.2; }
    }
    s.col += fine * 0.08; s.ao = 0.65 + 0.35 * sat(s.h * 1.4 - 0.2); s.tint = 1.0;
  } else if (fam == 11) { // grass side: soil with grass (or snow) spilling over the lip
    vec4 v2 = pvor(uv + warp * 0.05 + 0.4, 21.0, 1.0);
    float big = pfbm(uv + warp * 0.2, 4.0, 5);
    vec3 soil = mix(uPal[0], uPal[1], sat(big * 1.5 - 0.25 + (v2.z - 0.5) * 0.5)) + fine * 0.12;
    vec4 peb = pvor(uv + 0.13, 13.0, 1.0); soil = mix(soil, uPal[1] * 1.22, step(0.9, peb.w) * smoothstep(0.03, 0.12, peb.y) * 0.8);
    s.col = soil; s.h = 0.35 + big * 0.2 + sqrt(sat(v2.y * 2.5)) * 0.15 + fine * 0.14; s.tint = 0.0;
    float lip = 0.8 - pn2(uv, vec2(11.0, 1.0)) * 0.17 - pn2(uv, vec2(29.0, 1.0)) * 0.1;
    float blade = pn2(vec2(uv.x + (uv.y - 0.8) * 0.12, uv.y), vec2(46.0, 2.0));
    float cover = step(lip - (blade - 0.5) * 0.14, uv.y);
    if (cover > 0.5) { s.col = mix(uPal[2] * 0.82, uPal[3], sat((uv.y - lip) * 3.4 + (blade - 0.5) * 1.1)) + fine * 0.07; s.h = 0.72 + (blade - 0.5) * 0.3; s.tint = uP.x > 0.5 ? 1.0 : 0.0; }
    else if (uv.y > lip - 0.09) { s.col *= 0.68; }
  } else if (fam == 14) { // woven fabric / wool
    vec2 g = uv * 16.0;
    vec2 f = fract(g) - 0.5;
    float over = mod(floor(g.x) + floor(g.y), 2.0);
    float warpT = cos(f.x * 3.14159) * (over > 0.5 ? 1.0 : 0.45), weftT = cos(f.y * 3.14159) * (over > 0.5 ? 0.45 : 1.0);
    float thread = max(warpT, weftT);
    float fuzz = pn(uv + warp * 0.05, 90.0);
    s.col = pal3(0.2 + thread * 0.55 + (fuzz - 0.5) * 0.6 + (pfbm(uv, 4.0, 4) - 0.5) * 0.5);
    s.h = 0.35 + thread * 0.4 + (fuzz - 0.5) * 0.2; s.ao = 0.75 + thread * 0.25;
  } else if (fam == 15) { // forged metal blocks
    float brushed = pn2(uv, vec2(2.0, 90.0)) - 0.5;
    float d = sdBox(uv - 0.5, vec2(0.485), 0.05);
    float inner = sdBox(uv - 0.5, vec2(0.38), 0.03);
    s.col = mix(uPal[1], uPal[2], sat(0.5 + brushed * 1.2 + (pfbm(uv, 4.0, 4) - 0.5)));
    float bevel = smoothstep(-0.07, 0.0, d);
    float groove = 1.0 - smoothstep(0.0, 0.012, abs(inner));
    vec2 q = abs(uv - 0.5) - 0.42; float rivet = fill(length(q) - 0.028);
    s.col = mix(s.col, uPal[0], groove * 0.7 + bevel * 0.25); s.col = mix(s.col, uPal[3], rivet * 0.8);
    s.h = 0.65 - bevel * 0.35 - groove * 0.2 + rivet * 0.25 * sqrt(sat(1.0 - length(q) / 0.028)) + brushed * 0.03;
    s.rough = uRough + brushed * 0.12 + pn(uv, 12.0) * 0.1; s.metal = 1.0;
    if (uP.x > 1.5) { float vein = 1.0 - smoothstep(0.0, 0.02, abs(pfbm(uv + warp, 3.0, 4) - 0.5)); s.col = mix(s.col, vec3(1.0, 0.45, 0.1), vein); s.emis = vein * 0.8; }
    else if (uP.x > 0.5) { vec4 v = pvor(uv, 5.0, 1.0); s.col = mix(s.col, mix(vec3(0.75, 0.55, 1.0), vec3(0.5, 1.0, 0.9), v.z), 0.4); s.emis = 0.2 + 0.3 * v.z; s.rough = 0.12; }
  } else if (fam == 16) { // water: gentle ripple height (shaders animate it)
    float w = pfbm(uv + warp * 0.5, 4.0, 5);
    s.col = mix(uPal[1], uPal[2], w); s.h = w; s.rough = 0.02; s.alpha = 0.7;
  } else if (fam == 30) { // lava: cooling crust over bright melt
    vec4 v = pvor(uv + warp * 0.45, 4.0, 1.0);
    float heat = pfbm(uv + warp * 0.7, 3.0, 5);
    float crust = smoothstep(0.05, 0.2, v.y + (heat - 0.5) * 0.25);
    vec3 melt = mix(uPal[1], uPal[3], sat((1.0 - v.y * 4.0) * 0.8 + (heat - 0.5) * 1.5));
    s.col = mix(melt, mix(uPal[0], uPal[1], heat * 0.55), crust * 0.85);
    s.emis = 1.0 - crust * 0.62; s.h = 0.3 + crust * 0.4 + heat * 0.2;
  } else if (fam == 22) { // thatch: layered straw
    s.col = uPal[0] * 0.7; s.h = 0.15;
    for (int i = 0 + uZero; i < 80; i++){
      float fi = float(i);
      vec2 c = hash22(vec2(fi * 3.91, uSeed + 4.0));
      float a = -1.5708 + (hash12(vec2(fi, uSeed)) - 0.5) * 0.55;
      vec2 dir = vec2(cos(a), sin(a)) * 0.3;
      vec2 d = wrapd(uv - c);
      float t = sat(dot(d, dir) / dot(dir, dir));
      float dist = length(d - dir * t);
      if (dist < 0.0105) { float rnd = hash12(vec2(fi, 6.0)); s.col = pal3(rnd * 0.9 + (1.0 - t) * 0.25) * (0.8 + 0.3 * (1.0 - dist / 0.0105)); s.h = 0.3 + fi / 80.0 * 0.5 + (1.0 - dist / 0.0105) * 0.15; }
    }
    float band = 1.0 - smoothstep(0.0, 0.07, abs(fract(uv.y * 2.0) - 0.04));
    s.col *= 1.0 - band * 0.4; s.h -= band * 0.2; s.ao = 0.6 + 0.4 * s.h;
  } else if (fam == 24) { // coral: knobbly colonies with polyp holes
    vec4 v = pvor(uv + warp * 0.12, 7.0, 1.0);
    vec4 p = pvor(uv + warp * 0.05, 22.0, 0.8);
    float knob = sqrt(sat(v.y * 2.6));
    float hole = smoothstep(0.26, 0.12, p.x);
    s.col = pal3(knob * 0.65 + v.z * 0.4 - 0.05) + fine * 0.07;
    s.col = mix(s.col, uPal[0] * 0.55, hole * 0.8); s.col = mix(s.col, uPal[3], smoothstep(0.3, 0.38, p.x) * smoothstep(0.46, 0.38, p.x) * 0.5);
    s.h = 0.2 + knob * 0.65 - hole * 0.2; s.ao = 0.5 + knob * 0.5;
  } else if (fam == 25) { // mushroom caps
    float big = pfbm(uv + warp * 0.3, 4.0, 5);
    float streak = pn2(uv + warp * 0.1, vec2(30.0, 6.0));
    s.col = pal3(big * 0.85 + streak * 0.25 - 0.05) + fine * 0.05; s.h = 0.5 + (big - 0.5) * 0.25;
    if (uP.x > 0.5) { vec4 v = pvor(uv, 4.0, 0.75); float spot = smoothstep(0.24, 0.2, v.x + (pn(uv, 20.0) - 0.5) * 0.09) * step(0.3, v.w); s.col = mix(s.col, uPal[3], spot); s.h += spot * 0.18; if (uP.x > 1.5) s.emis = spot; }
    if (uEmit > 0.0 && uP.x < 1.5) s.emis = 0.3 + big * 0.3;
  } else if (fam == 26) { // portal swirl
    vec2 w2 = uv + warp * 0.55;
    float a = pfbm(w2, 3.0, 5), b = pfbm(w2 + vec2(a), 4.0, 5);
    float swirl = sin(b * 22.0) * 0.5 + 0.5;
    s.col = pal3(b * 1.5 - 0.3); s.col = mix(s.col, uPal[3], pow(swirl, 4.0) * 0.8);
    s.emis = 0.6 + swirl * 0.4; s.alpha = 0.6 + swirl * 0.35; s.h = b;
  }
  return s;
}
`;

const BAKE_PLANT = `
Surf gS;
void put(float d, vec3 c, float h){ float a = fill(d); if (a > 0.0) { gS.col = mix(gS.col, c, max(a, 1.0 - gS.alpha)); gS.alpha = max(gS.alpha, a); gS.h = mix(gS.h, h, a); } }
// tapered curved blade from base to tip
void blade(vec2 uv, vec2 base, float height, float bend, float w, vec3 c0, vec3 c1, float depth){
  float t = (uv.y - base.y) / height; if (t < 0.0 || t > 1.0) return;
  float cx = base.x + bend * t * t;
  float wid = w * (1.0 - t * t * 0.92) + 0.002;
  float d = abs(uv.x - cx) - wid;
  float rib = 1.0 - sat(abs(uv.x - cx) / max(wid, 0.001));
  put(d, mix(c0, c1, t) * (0.85 + rib * 0.25) * (uv.x > cx ? 0.92 : 1.05), depth + rib * 0.1);
}
void stroke(vec2 uv, vec2 a, vec2 b, float w, vec3 c, float h){ put(sdSeg(uv, a, b) - w, c, h); }
void leafAt(vec2 uv, vec2 c, float ang, float len, float wid, vec3 col, float h){
  vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * (uv - c); float t = q.x / len; if (abs(t) > 1.0) return;
  float prof = wid * (1.0 - t * t); float rib = 1.0 - smoothstep(0.0, 0.006, abs(q.y));
  put(abs(q.y) - prof, mix(col * (q.y > 0.0 ? 1.08 : 0.88), uPal[3], rib * 0.35), h);
}
void disc(vec2 uv, vec2 c, float r, vec3 col, float h){ float d = length(uv - c) - r; put(d, col * (0.85 + 0.3 * sat(1.0 - length(uv - c - vec2(-r, r) * 0.4) / r)), h + sat(-d / r) * 0.2); }
Surf surface(vec2 uv){
  gS = S0(); gS.alpha = 0.0; gS.h = 0.0; gS.col = uPal[1];
  int type = int(uP.x + 0.5); float v = uP.y;
  vec3 A = uPal[0], B = uPal[1], C = uPal[2], D = uPal[3];
  #define H(i) hash12(vec2(float(i) * 7.13, uSeed + 1.7))
  #define H2(i) hash12(vec2(float(i) * 3.71, uSeed + 8.3))
  if (type == 0 || type == 9) { // tall grass / seagrass
    int n = type == 0 ? 34 : 16;
    for (int i = 0 + uZero; i < 34; i++){ if (i >= n) break; float h = 0.38 + H(i) * (type == 0 ? 0.55 : 0.5); blade(uv, vec2(0.1 + H2(i) * 0.8, 0.0), h, (H(i + 40) - 0.5) * 0.45, type == 0 ? 0.022 : 0.028, A, mix(B, i % 5 == 0 ? D : C, H(i + 9)), 0.2 + float(i) / 60.0); }
  } else if (type == 1) { // fern
    for (int f = 0 + uZero; f < 7; f++){
      float side = (float(f) - 3.0) / 3.0; vec2 tip = vec2(0.5 + side * 0.44, 0.9 - abs(side) * 0.42);
      vec2 prev = vec2(0.5, 0.02);
      for (int k = 1 + uZero; k <= 8; k++){ float t = float(k) / 8.0; vec2 p = mix(mix(vec2(0.5, 0.02), vec2(0.5 + side * 0.15, 0.75 - abs(side) * 0.15), t), mix(vec2(0.5 + side * 0.15, 0.75 - abs(side) * 0.15), tip, t), t);
        stroke(uv, prev, p, 0.006, A, 0.4);
        vec2 dir = normalize(p - prev); float ang = atan(dir.y, dir.x);
        leafAt(uv, p + vec2(-dir.y, dir.x) * 0.035 * (1.0 - t), -(ang + 1.0), 0.065 * (1.0 - t * 0.65), 0.016, mix(B, C, t), 0.35 + t * 0.2);
        leafAt(uv, p - vec2(-dir.y, dir.x) * 0.035 * (1.0 - t), -(ang - 1.0), 0.065 * (1.0 - t * 0.65), 0.016, mix(B, C, t * 0.8), 0.3 + t * 0.2);
        prev = p; } }
  } else if (type == 2) { // dry bush / thorn vine
    stroke(uv, vec2(0.5, 0.0), vec2(0.5, 0.22), 0.026, A, 0.5);
    for (int i = 0 + uZero; i < 22; i++){ vec2 a = i < 5 ? vec2(0.5, 0.18) : vec2(0.5 + (H(i - 5) - 0.5) * 0.5, 0.3 + H2(i - 5) * 0.3); vec2 b = a + vec2((H(i) - 0.5) * 0.5, 0.12 + H2(i) * 0.3); stroke(uv, a, b, i < 5 ? 0.016 : 0.008, mix(B, C, H(i + 3)), 0.35 + H(i) * 0.3); if (v > 0.5) disc(uv, b, 0.022, D, 0.6); }
  } else if (type == 3) { // flowers
    blade(uv, vec2(0.5, 0.0), 0.56, 0.02, 0.018, vec3(0.2, 0.34, 0.1), vec3(0.32, 0.52, 0.18), 0.3);
    leafAt(uv, vec2(0.39, 0.18), 0.55, 0.14, 0.04, vec3(0.27, 0.46, 0.14), 0.35); leafAt(uv, vec2(0.62, 0.24), -0.6, 0.14, 0.038, vec3(0.31, 0.52, 0.17), 0.36);
    int shp = int(v + 0.5);
    vec2 c = vec2(0.52, 0.64);
    if (shp == 0 || shp == 5) { int n = shp == 0 ? 12 : 6; for (int i = 0 + uZero; i < 12; i++){ if (i >= n) break; float a = float(i) / float(n) * 6.28318 + H(1); leafAt(uv, c + vec2(cos(a), sin(a) * 0.82) * (shp == 0 ? 0.1 : 0.12), -a, shp == 0 ? 0.11 : 0.15, shp == 0 ? 0.033 : 0.056, mix(B, C, H(i)), 0.5 + H2(i) * 0.1); } disc(uv, c, shp == 0 ? 0.062 : 0.035, D, 0.7); if (shp == 5) for (int i = 0 + uZero; i < 6; i++) disc(uv, c + vec2(H(i) - 0.5, H2(i) - 0.3) * 0.12, 0.012, D, 0.8); }
    else if (shp == 1) { for (int i = 0 + uZero; i < 5; i++){ float x = (float(i) - 2.0) * 0.045; leafAt(uv, c + vec2(x, 0.04), -1.5708 + x * 2.2, 0.15, 0.052 - abs(x) * 0.15, mix(B, C, H(i)) * (1.0 - abs(x) * 1.2), 0.5 + (0.1 - abs(x))); } }
    else if (shp == 2) { for (int i = 0 + uZero; i < 5; i++){ vec2 p = vec2(0.3 + H(i) * 0.42, 0.45 + float(i) * 0.09); stroke(uv, vec2(0.5, p.y - 0.06), p + vec2(0.0, 0.05), 0.006, vec3(0.3, 0.48, 0.16), 0.35); vec2 q = uv - p; float d = max(length(q * vec2(1.25, 1.0)) - 0.07, -(q.y + 0.025)); put(d, mix(B, C, sat(q.x * 8.0 + 0.5)), 0.6); put(max(length(q - vec2(0.0, -0.03)) - 0.022, -d), D, 0.62); } }
    else if (shp == 3) { for (int i = 0 + uZero; i < 46; i++){ float t = float(i) / 46.0; vec2 p = vec2(0.52 + (H(i) - 0.5) * 0.2 * (1.0 - t * 0.8), 0.44 + t * 0.48); disc(uv, p, 0.033 * (1.0 - t * 0.5), mix(B, i % 3 == 0 ? D : C, H2(i)), 0.4 + H(i) * 0.3); } }
    else if (shp == 4) { for (int i = 0 + uZero; i < 60; i++){ float a = H(i) * 6.28318, r = sqrt(H2(i)) * 0.17; disc(uv, c + vec2(cos(a), sin(a)) * r, 0.03, mix(B, i % 4 == 0 ? D : C, H(i + 60)), 0.45 + (0.17 - r) * 2.0); } }
    else { for (int k = 0 + uZero; k < 3; k++){ vec2 p = k == 0 ? vec2(0.38, 0.55) : k == 1 ? vec2(0.62, 0.66) : vec2(0.52, 0.44); stroke(uv, vec2(0.5, 0.1), p, 0.007, vec3(0.28, 0.46, 0.15), 0.3); for (int i = 0 + uZero; i < 5; i++){ float a = float(i) / 5.0 * 6.28318 + 0.4; leafAt(uv, p + vec2(cos(a), sin(a)) * 0.05, -a, 0.065, 0.033, i == 0 ? C : B, 0.55); } disc(uv, p, 0.024, D, 0.7); } }
  } else if (type == 4) { // mushrooms
    float stem = sdBox(uv - vec2(0.5, 0.2), vec2(0.075 + 0.025 * sat(0.25 - uv.y) * 4.0, 0.2), 0.05);
    put(stem, A * (0.85 + 0.3 * sat((uv.x - 0.42) * 5.0)), 0.4);
    vec2 q = uv - vec2(0.5, 0.4); float cap = max(length(q * vec2(1.0, 1.5)) - 0.27, -q.y);
    put(cap, mix(B, C, sat(q.y * 5.0 + (0.5 - q.x - 0.4))), 0.65);
    put(max(sdBox(uv - vec2(0.5, 0.39), vec2(0.26, 0.016), 0.012), -1.0), A * 0.78, 0.5);
    if (v > 0.5) for (int i = 0 + uZero; i < 9; i++){ vec2 p = vec2(0.5 + (H(i) - 0.5) * 0.4, 0.43 + H2(i) * 0.11); if (length((p - vec2(0.5, 0.4)) * vec2(1.0, 1.5)) < 0.23) disc(uv, p, 0.022 + H(i + 7) * 0.012, D, 0.75); }
    if (v > 1.5) gS.emis = fill(cap);
  } else if (type == 5) { // saplings
    stroke(uv, vec2(0.5, 0.0), vec2(0.5, 0.55), 0.022, A, 0.4); stroke(uv, vec2(0.5, 0.3), vec2(0.34, 0.5), 0.012, A, 0.4); stroke(uv, vec2(0.5, 0.36), vec2(0.68, 0.55), 0.012, A, 0.4);
    for (int i = 0 + uZero; i < 40; i++){ float a = H(i) * 6.28318, r = sqrt(H2(i)); vec2 p = vec2(0.5, 0.64) + vec2(cos(a) * 0.3, sin(a) * 0.27) * r; leafAt(uv, p, H(i + 50) * 6.28, v > 4.5 ? 0.055 : 0.09, v > 4.5 ? 0.05 : 0.036, mix(B, D, H(i + 90)), 0.45 + H2(i) * 0.4); }
  } else if (type == 6) { // crops
    int crop = int(v + 0.5); float st = uP.z;
    float height = 0.2 + st * 0.22;
    if (crop == 0) { for (int i = 0 + uZero; i < 16; i++){ float x = 0.08 + H(i) * 0.84, h = height * (0.8 + H2(i) * 0.3), bend = (H(i + 3) - 0.5) * 0.16; vec3 stalk = st > 2.5 ? vec3(0.72, 0.6, 0.22) : mix(A, B, 0.6); blade(uv, vec2(x, 0.0), h, bend, 0.012, stalk * 0.75, stalk, 0.3 + H(i) * 0.3);
        if (st > 1.5) for (int k = 0 + uZero; k < 6; k++){ float t = float(k) / 6.0; vec2 p = vec2(x + bend, h) + vec2(((k & 1) == 0 ? -1.0 : 1.0) * 0.018, t * 0.12 - 0.02); leafAt(uv, p, 1.2 * ((k & 1) == 0 ? 1.0 : -1.0) + 1.57, 0.035, 0.015, st > 2.5 ? mix(D, C, H(i + k)) : C, 0.7); } } }
    else if (crop == 4) { for (int i = 0 + uZero; i < 52; i++){ float a = H(i) * 6.28318, r = sqrt(H2(i)); vec2 p = vec2(0.5, height * 0.52) + vec2(cos(a) * (0.2 + st * 0.07), sin(a) * height * 0.46) * r; leafAt(uv, p, H(i + 5) * 6.28, 0.075, 0.035, mix(A, C, H(i + 11)), 0.3 + H(i) * 0.4); }
      if (st > 1.5) for (int i = 0 + uZero; i < 12; i++){ vec2 p = vec2(0.28 + H(i + 30) * 0.44, 0.15 + H2(i + 30) * height * 0.7); disc(uv, p, 0.03, st > 2.5 ? D : vec3(0.75, 0.8, 0.5), 0.8); } }
    else { for (int i = 0 + uZero; i < 6; i++){ float x = 0.14 + float(i) * 0.145 + (H(i) - 0.5) * 0.06, h = height * (0.65 + H2(i) * 0.35);
        for (int k = 0 + uZero; k < 4; k++){ float bend = (float(k) - 1.5) * 0.1 + (H(i * 4 + k) - 0.5) * 0.08; blade(uv, vec2(x, 0.02), h * (0.7 + H2(i * 4 + k) * 0.3), bend, crop == 1 ? 0.013 : 0.026, crop == 3 && k < 2 ? vec3(0.62, 0.14, 0.26) : A, mix(B, C, H(k + i)), 0.4 + float(k) * 0.08); }
        if (st > 2.5) { if (crop == 1) put(sdSeg(uv, vec2(x, 0.1), vec2(x, 0.0)) - 0.028 * sat(uv.y * 12.0), D, 0.9); else disc(uv, vec2(x, 0.045), crop == 3 ? 0.05 : 0.042, D, 0.9); } } }
  } else if (type == 7) { // reeds
    for (int i = 0 + uZero; i < 5; i++){ float x = 0.14 + float(i) * 0.18 + (H(i) - 0.5) * 0.05; float d = abs(uv.x - x) - 0.026; vec3 c = mix(B, C, sat((uv.x - x) * 25.0 + 0.5)); float node = 1.0 - smoothstep(0.004, 0.012, abs(fract(uv.y * 3.0 + H2(i)) - 0.5) / 3.0); put(d, mix(c, D, node * 0.8), 0.5); leafAt(uv, vec2(x + (i % 2 == 0 ? 0.06 : -0.06), 0.3 + H(i + 4) * 0.5), i % 2 == 0 ? -0.9 : -2.2, 0.12, 0.02, C, 0.4); }
  } else if (type == 17) { // bamboo
    float d = abs(uv.x - 0.5) - 0.075; float node = 1.0 - smoothstep(0.006, 0.018, abs(fract(uv.y * 2.5) - 0.5) / 2.5);
    put(d, mix(B, C, sat((0.55 - uv.x) * 6.0 + 0.5)) * (1.0 + node * 0.25) * (1.0 - smoothstep(0.03, 0.075, abs(uv.x - 0.47)) * 0.25), 0.7);
    for (int i = 0 + uZero; i < 8; i++){ vec2 p = vec2(0.5 + ((i & 1) == 0 ? -0.22 : 0.23), 0.1 + float(i) * 0.11); leafAt(uv, p, (i & 1) == 0 ? 2.6 : 0.5, 0.18, 0.026, mix(B, D, H(i) * 0.6), 0.4); }
  } else if (type == 8) { // kelp
    float cx = 0.5 + sin(uv.y * 6.28318) * 0.09;
    put(abs(uv.x - cx) - 0.032, B, 0.5);
    for (int i = 0 + uZero; i < 12; i++){ float y = float(i) / 12.0 + 0.03; float side = (i & 1) == 0 ? 1.0 : -1.0; vec2 p = vec2(0.5 + sin(y * 6.28318) * 0.09 + side * 0.15, y + 0.05); leafAt(uv, p, side > 0.0 ? -0.55 : -2.6, 0.18, 0.045 + H(i) * 0.012, mix(A, C, H2(i)), 0.4 + H(i) * 0.2); }
  } else if (type == 10 || type == 11) { // vines and lichen
    if (type == 10) { for (int k = 0 + uZero; k < 5; k++){ float x = 0.1 + float(k) * 0.2; float wob = x + sin(uv.y * 12.566 + float(k) * 2.0) * 0.05; put(abs(uv.x - wob) - 0.008, A, 0.3); for (int i = 0 + uZero; i < 9; i++){ float y = (float(i) + H(k * 9 + i)) / 9.0; vec2 p = vec2(x + sin(y * 12.566 + float(k) * 2.0) * 0.05 + (H2(k * 9 + i) - 0.5) * 0.14, y); vec2 q = vec2(uv.x, uv.y); leafAt(q, p, H(i + k) * 6.28, 0.065, 0.034, mix(B, D, H2(i + k)), 0.5); } } }
    else { for (int i = 0 + uZero; i < 60; i++){ vec2 p = vec2(H(i), H2(i)) * 0.9 + 0.05; if (pfbm(p, 3.0, 3) < 0.5) continue; disc(uv, p, 0.02 + H(i + 70) * 0.035, mix(B, D, H2(i + 70)), 0.4); } gS.emis = gS.alpha; }
  } else if (type == 12) { // coral fan
    for (int i = 0 + uZero; i < 11; i++){ float a = 0.3 + float(i) / 10.0 * 2.54; vec2 p = vec2(0.5, 0.02); float len = 0.55 + H(i) * 0.35; for (int k = 1 + uZero; k <= 5; k++){ float t = float(k) / 5.0; vec2 q = vec2(0.5, 0.02) + vec2(cos(a + sin(t * 5.0 + float(i)) * 0.12) * 0.55, sin(a) * 0.95) * len * t; stroke(uv, p, q, 0.022 * (1.0 - t * 0.6), mix(B, D, t * t), 0.4 + t * 0.2); if (k > 1) stroke(uv, p, p + vec2((H(i * 5 + k) - 0.5) * 0.18, 0.08), 0.008, C, 0.5); p = q; } }
  } else if (type == 13) { // torch sprite: stick, collar and flame
    float stick = sdBox(uv - vec2(0.5, 0.3), vec2(0.045, 0.3), 0.012);
    put(stick, mix(A, B, pn2(uv, vec2(40.0, 6.0))) * (uv.x > 0.5 ? 0.8 : 1.1), 0.5);
    put(sdBox(uv - vec2(0.5, 0.585), vec2(0.062, 0.035), 0.01), A * 0.55, 0.6);
    if (v < 1.5) { vec2 q = uv - vec2(0.5, 0.69); float flame = length(q * vec2(1.35, q.y > 0.0 ? 0.78 : 1.3)) - 0.095 + (pn(uv, 18.0) - 0.5) * 0.03; float core = length(q * vec2(1.7, 1.25) + vec2(0.0, 0.03)) - 0.052; put(flame, C, 0.8); put(core, D, 0.9); gS.emis = fill(flame); }
    else put(sdBox(uv - vec2(0.5, 0.655), vec2(0.046, 0.045), 0.02), C, 0.7);
  } else if (type == 14) { // fire
    float n = pfbm(vec2(uv.x, uv.y * 0.7), 6.0, 5), n2 = pn(uv, 12.0);
    float h = 0.45 + pn2(vec2(uv.x, 0.0), vec2(6.0, 1.0)) * 0.4 + (n - 0.5) * 0.7;
    float t = uv.y / max(h, 0.05);
    float a = smoothstep(1.02, 0.82, t) * smoothstep(0.0, 0.05, min(uv.x, 1.0 - uv.x) + 0.03);
    gS.col = t < 0.3 ? mix(D, C, t / 0.3) : t < 0.65 ? mix(C, B, (t - 0.3) / 0.35) : mix(B, A, sat((t - 0.65) / 0.35));
    gS.col *= 0.85 + n2 * 0.4; gS.alpha = a; gS.emis = a; gS.h = 0.5;
  } else if (type == 15) { // cobweb
    for (int i = 0 + uZero; i < 8; i++){ float a = float(i) * 0.7854 + 0.2; stroke(uv, vec2(0.5), vec2(0.5) + vec2(cos(a), sin(a)) * 0.52, 0.004, C, 0.5); }
    for (int k = 1 + uZero; k <= 4; k++) for (int i = 0 + uZero; i < 8; i++){ float a = float(i) * 0.7854 + 0.2, b = a + 0.7854; float r = float(k) * 0.11; stroke(uv, vec2(0.5) + vec2(cos(a), sin(a)) * r, vec2(0.5) + vec2(cos(b), sin(b)) * r, 0.0033, B, 0.4); }
  } else if (type == 16) { // bush
    for (int i = 0 + uZero; i < 70; i++){ vec2 p = vec2(H(i), H2(i)); leafAt(uv, p, H(i + 5) * 6.28, 0.1, 0.05, mix(A, D, H(i + 11)), 0.2 + float(i) / 90.0); }
  } else if (type == 18) { // lily pad seen from above
    vec2 q = uv - 0.5; float ang = atan(q.y, q.x); float notch = smoothstep(0.34, 0.18, abs(ang - 0.4));
    float d = length(q) - 0.43 * (1.0 - notch * 0.75); float vein = 1.0 - smoothstep(0.0, 0.05, abs(fract(ang * 2.2) - 0.5) * length(q) * 2.0);
    put(d, mix(B, C, vein * 0.6 + pn(uv, 8.0) * 0.3) * (1.0 - smoothstep(-0.06, 0.0, d) * 0.3), 0.4);
    for (int i = 0 + uZero; i < 8; i++){ float a = float(i) * 0.785; leafAt(uv, vec2(0.34, 0.36) + vec2(cos(a), sin(a)) * 0.055, -a, 0.065, 0.025, D, 0.7); } disc(uv, vec2(0.34, 0.36), 0.025, vec3(1.0, 0.85, 0.3), 0.8);
  } else if (type == 19) { // crystal cluster
    for (int i = 0 + uZero; i < 7; i++){ float x = 0.5 + (float(i) - 3.0) * 0.11 + (H(i) - 0.5) * 0.05, h = 0.7 - abs(float(i) - 3.0) * 0.13 + H2(i) * 0.15, lean = (float(i) - 3.0) * 0.055, w = 0.065 - abs(float(i) - 3.0) * 0.006;
      float t = uv.y / h; if (t > 1.0 || t < 0.0) continue; float cx = x + lean * t; float wid = w * min(1.0, (1.0 - t) * 4.0);
      float d = abs(uv.x - cx) - wid; float facet = uv.x < cx - wid * 0.25 ? 1.0 : uv.x > cx + wid * 0.35 ? 0.35 : 0.65;
      put(d, mix(A, D, facet * 0.75 + t * 0.25), 0.3 + facet * 0.4); }
    gS.emis = gS.alpha * 0.8; gS.rough = 0.08;
  } else if (type == 20) { // stalagmite
    float w = 0.34 * pow(1.0 - uv.y, 0.85) + 0.015 + (pn2(vec2(0.0, uv.y), vec2(1.0, 14.0)) - 0.5) * 0.07;
    float d = abs(uv.x - 0.5) - w; put(d, mix(A, D, sat((0.5 - uv.x) / max(w, 0.01) * 0.5 + 0.5) * 0.8 + (pn2(uv, vec2(5.0, 22.0)) - 0.5) * 0.4), sqrt(sat(1.0 - pow((uv.x - 0.5) / max(w, 0.01), 2.0))));
  } else if (type == 22) { // glowing hanging vines
    for (int i = 0 + uZero; i < 7; i++){ float x = 0.12 + float(i) * 0.128; float len = 0.4 + H(i) * 0.6; if (uv.y > 1.0 - len) put(abs(uv.x - x - sin(uv.y * 11.0 + float(i)) * 0.025) - 0.009, mix(C, B, H2(i)), 0.4);
      vec2 tip = vec2(x + sin((1.0 - len) * 11.0 + float(i)) * 0.025, 1.0 - len); if (H2(i + 3) > 0.35) { disc(uv, tip, 0.035, D, 0.8); if (length(uv - tip) < 0.035) gS.emis = 1.0; }
      for (int k = 0 + uZero; k < 4; k++){ float y = 1.0 - len * float(k + 1) / 5.0; leafAt(uv, vec2(x + ((k & 1) == 0 ? 0.04 : -0.04), y), (k & 1) == 0 ? 0.5 : 2.6, 0.05, 0.02, B, 0.45); } }
  } else if (type == 23) { // sparkdust: scattered grains of conductive powder
    for (int i = 0 + uZero; i < 90; i++){ vec2 p = vec2(H(i), H2(i)); disc(vec2(0.5) + wrapd(uv - p), vec2(0.5), 0.022 + H(i + 100) * 0.034, i % 9 == 0 ? D : mix(A, C, H2(i + 100)), 0.4); }
  } else if (type == 24) { // rails
    int kind = int(v + 0.5);
    if (kind == 1) { vec2 q = vec2(1.0, 0.0) - uv; float r = length(q), a = atan(q.y, -q.x);
      for (int i = 0 + uZero; i < 4; i++){ float aa = 0.25 + float(i) * 0.37; vec2 dir = vec2(-cos(aa), sin(aa)); stroke(uv, vec2(1.0, 0.0) - dir * vec2(1.0, 1.0) * 0.1, vec2(1.0, 0.0) - vec2(-cos(aa), -sin(aa)) * 0.0 + vec2(-cos(aa), sin(aa)) * 0.92, 0.04, B * (0.8 + pn(uv, 30.0) * 0.4), 0.35); }
      for (int k = 0 + uZero; k < 2; k++){ float d = abs(r - (k == 0 ? 0.25 : 0.75)) - 0.038; put(d, mix(C, D, sat(1.0 - abs(d + 0.02) * 40.0)), 0.8); } }
    else { for (int i = 0 + uZero; i < 4; i++){ float y = 0.125 + float(i) * 0.25; put(sdBox(uv - vec2(0.5, y), vec2(0.39, 0.058), 0.012), mix(A, B, pn2(uv, vec2(7.0, 50.0))) , 0.35); }
      for (int k = 0 + uZero; k < 2; k++){ float x = k == 0 ? 0.24 : 0.76; float d = abs(uv.x - x) - 0.04; put(d, mix(C, D, sat(1.0 - abs(uv.x - x + 0.008) * 55.0)), 0.8); }
      if (kind >= 2) { put(abs(uv.x - 0.5) - 0.03, kind == 3 ? vec3(0.25, 1.0, 0.92) : vec3(0.45, 0.16, 0.1), 0.5); if (kind == 3) gS.emis = fill(abs(uv.x - 0.5) - 0.03); } }
    gS.metal = gS.h > 0.7 ? 0.9 : 0.0;
  } else if (type == 25) { // ladder
    for (int k = 0 + uZero; k < 2; k++){ float x = k == 0 ? 0.17 : 0.83; put(abs(uv.x - x) - 0.06, mix(A, C, pn2(uv, vec2(36.0, 4.0))) * (uv.x > x ? 0.78 : 1.08), 0.7); }
    for (int i = 0 + uZero; i < 4; i++){ float y = 0.14 + float(i) * 0.25; put(sdBox(uv - vec2(0.5, y), vec2(0.42, 0.042), 0.02), mix(B, D, pn2(uv, vec2(5.0, 60.0))) * (uv.y > y ? 1.08 : 0.8), 0.9); }
  } else if (type == 26) { // crop stem
    blade(uv, vec2(0.5, 0.0), 0.72, 0.12, 0.028, A, B, 0.5);
    for (int i = 0 + uZero; i < 6; i++) leafAt(uv, vec2(0.5 + ((i & 1) == 0 ? -0.15 : 0.17), 0.2 + float(i) * 0.1), (i & 1) == 0 ? 2.5 : 0.6, 0.13, 0.055, mix(B, C, H(i)), 0.4);
  }
  gS.rough = min(gS.rough, 0.85);
  return gS;
}
`;

const BAKE_DEVICE = `
Surf gS;
float wnoise(vec2 uv){ return pn2(uv, vec2(5.0, 40.0)); }
void wood(vec2 uv, float boards){
  float by = uv.y * boards, b = floor(by), fy = fract(by); float br = hash12(vec2(b, uSeed));
  float rings = sin((fy * 3.0 + (pn2(uv + br, vec2(3.0, 8.0)) - 0.5) * 2.0) * 6.28318);
  gS.col = mix(uPal[1], uPal[2], sat(0.5 + rings * 0.3 + (wnoise(uv + br) - 0.5) * 0.8)) * (0.9 + br * 0.2);
  float seam = 1.0 - smoothstep(0.02, 0.07, min(fy, 1.0 - fy)); gS.col = mix(gS.col, uPal[0] * 0.55, seam);
  gS.h = 0.55 + rings * 0.03 - seam * 0.25;
}
void stonework(vec2 uv){ float n = pfbm(uv, 6.0, 5); gS.col = mix(uPal[0], uPal[2], sat(n * 1.7 - 0.35)) + (pn(uv, 64.0) - 0.5) * 0.09; gS.h = 0.45 + (n - 0.5) * 0.45; }
void layer(float d, vec3 c, float h){ float a = fill(d); gS.col = mix(gS.col, c * (0.92 + pn(vUvG, 48.0) * 0.16), a); gS.h = mix(gS.h, h, a); }
void flat2(float d, vec3 c, float h){ float a = fill(d); gS.col = mix(gS.col, c, a); gS.h = mix(gS.h, h, a); }
void frameB(vec2 uv, float w, vec3 c, float h){ float d = -sdBox(uv - 0.5, vec2(0.5 - w), 0.02); layer(d, c, h); }
void glow(float d, vec3 c, float e){ float a = fill(d); gS.col = mix(gS.col, c, a); gS.emis = max(gS.emis, a * e); }
void glyph(vec2 uv, vec2 c, float s, float seed, vec3 col, float e){
  vec2 prev = c + (hash22(vec2(seed, 1.0)) - 0.5) * s;
  for (int i = 0 + uZero; i < 4; i++){ vec2 p = c + (floor(hash22(vec2(seed, float(i) + 2.0)) * 3.0) - 1.0) * s * 0.5; glow(sdSeg(uv, prev, p) - s * 0.07, col, e); prev = p; }
}
Surf surface(vec2 uv){
  vUvG = uv; gS = S0(); gS.h = 0.5;
  int id = int(uP.x + 0.5); vec2 p = uv - 0.5;
  vec3 A = uPal[0], B = uPal[1], C = uPal[2], D = uPal[3];
  if (id <= 3 || id == 4 || id == 5) {
    if (id == 4 || id == 5) { vec2 g = vec2(uv.x * 2.0 + mod(floor(uv.y * 4.0), 2.0) * 0.5, uv.y * 4.0); vec2 f = fract(g); stonework(uv); gS.col = mix(A, mix(B, C, hash12(mod(floor(g), 4.0))), smoothstep(0.03, 0.08, min(min(f.x, 1.0 - f.x) * 0.5, min(f.y, 1.0 - f.y) * 0.25) * 2.0)); }
    else stonework(uv);
    frameB(uv, 0.07, C, 0.72);
    if (id == 3) { layer(abs(sdBox(p, vec2(0.24), 0.06)) - 0.03, A, 0.3); layer(sdBox(p, vec2(0.14), 0.04), B, 0.65); }
    if (id == 2) { layer(abs(uv.y - 0.5) - 0.025, A, 0.25); }
    if (id == 0 || id == 1 || id == 4 || id == 5) {
      float mouth = sdBox(uv - vec2(0.5, 0.29), vec2(0.3, 0.19), 0.09);
      layer(mouth - 0.045, C, 0.8); flat2(mouth, vec3(0.06, 0.04, 0.035), 0.1);
      layer(sdBox(uv - vec2(0.5, 0.73), vec2(0.28, 0.07), 0.02), A, 0.35);
      if (id == 1 || id == 5) { float n = pfbm(uv * vec2(1.0, 0.8), 9.0, 4); float fl = uv.y - (0.12 + 0.3 * n * (1.0 - abs(p.x) * 1.8)); float inside = fill(mouth); float a = inside * sat(-fl * 14.0); gS.col = mix(gS.col, mix(vec3(1.0, 0.85, 0.35), vec3(0.95, 0.28, 0.04), sat((uv.y - 0.12) * 4.0)), a); gS.emis = a; }
      else for (int i = 0 + uZero; i < 4; i++) flat2(max(abs(uv.x - 0.32 - float(i) * 0.12) - 0.018, mouth), vec3(0.28, 0.28, 0.3), 0.4);
    }
  } else if (id == 6) { wood(uv, 4.0); frameB(uv, 0.08, A * 1.15, 0.75); for (int i = 0 + uZero; i <= 3; i++){ float k = 0.18 + float(i) * 0.213; flat2(max(abs(uv.x - k) - 0.012, sdBox(p, vec2(0.33), 0.0)), A * 0.55, 0.3); flat2(max(abs(uv.y - k) - 0.012, sdBox(p, vec2(0.33), 0.0)), A * 0.55, 0.3); } }
  else if (id == 7) { wood(uv, 4.0); layer(sdBox(uv - vec2(0.5, 0.88), vec2(0.5, 0.09), 0.01), A, 0.8);
    layer(sdSeg(uv, vec2(0.2, 0.18), vec2(0.2, 0.62)) - 0.028, D, 0.8); layer(sdBox(uv - vec2(0.25, 0.64), vec2(0.12, 0.065), 0.015), vec3(0.62, 0.64, 0.68), 0.85);
    layer(sdSeg(uv, vec2(0.52, 0.2), vec2(0.82, 0.62)) - 0.028, D, 0.8); layer(sdBox(uv - vec2(0.74, 0.62), vec2(0.15, 0.055), 0.012), vec3(0.55, 0.57, 0.62), 0.85); }
  else if (id >= 8 && id <= 10) { wood(uv, 4.0); frameB(uv, 0.075, A, 0.72); layer(abs(uv.y - 0.66) - 0.022, A * 0.7, 0.25);
    for (int k = 0 + uZero; k < 2; k++) layer(sdBox(uv - vec2(k == 0 ? 0.17 : 0.83, 0.5), vec2(0.045, 0.43), 0.01), vec3(0.22, 0.22, 0.25), 0.82);
    if (id == 8) { layer(sdBox(uv - vec2(0.5, 0.63), vec2(0.075, 0.1), 0.02), D, 0.95); flat2(sdBox(uv - vec2(0.5, 0.605), vec2(0.016, 0.035), 0.006), vec3(0.1, 0.07, 0.02), 0.7); gS.metal = fill(sdBox(uv - vec2(0.5, 0.63), vec2(0.075, 0.1), 0.02)); } }
  else if (id == 11) { wood(uv, 5.0); layer(abs(length(p) - 0.43) - 0.035, vec3(0.24, 0.24, 0.28), 0.8); layer(abs(length(p) - 0.2) - 0.012, A, 0.35); }
  else if (id == 12) { float x = uv.x * 8.0; gS.col = mix(B, C, wnoise(uv.yx)) * (0.75 + 0.35 * sqrt(sat(1.0 - pow(fract(x) * 2.0 - 1.0, 2.0)))); gS.h = 0.4 + sqrt(sat(1.0 - pow(fract(x) * 2.0 - 1.0, 2.0))) * 0.3; for (int k = 0 + uZero; k < 2; k++) layer(abs(uv.y - (k == 0 ? 0.16 : 0.84)) - 0.05, vec3(0.28, 0.28, 0.32), 0.8); }
  else if (id == 13) { wood(uv, 4.0); for (int row = 0 + uZero; row < 2; row++){ float y0 = row == 0 ? 0.07 : 0.57; flat2(sdBox(uv - vec2(0.5, y0 + 0.19), vec2(0.46, 0.19), 0.01), vec3(0.1, 0.06, 0.03), 0.15); float x = 0.06; for (int i = 0 + uZero; i < 12; i++){ float fi = float(i + row * 12); float w = 0.045 + hash11(fi + uSeed) * 0.045, h = 0.24 + hash11(fi * 3.1) * 0.12; if (x + w > 0.95) break; float pick = hash11(fi * 7.7); vec3 c = pick < 0.25 ? B : pick < 0.5 ? C : pick < 0.7 ? D : pick < 0.85 ? vec3(0.24, 0.46, 0.2) : vec3(0.42, 0.24, 0.54); float d = sdBox(uv - vec2(x + w * 0.5, y0 + h * 0.5), vec2(w * 0.46, h * 0.5), 0.008); layer(d, c * (0.75 + 0.4 * sat((uv.x - x) / w)), 0.6 + hash11(fi) * 0.25); flat2(max(d, abs(uv.y - y0 - h * 0.75) - 0.012), vec3(0.85, 0.72, 0.35), 0.75); x += w + (hash11(fi * 9.3) < 0.18 ? 0.04 : 0.004); } } }
  else if (id == 14) { float n = pfbm(uv, 7.0, 5); gS.col = mix(B, C, n) + (pn2(uv, vec2(3.0, 80.0)) - 0.5) * 0.08; gS.h = 0.5 + (n - 0.5) * 0.2; frameB(uv, 0.08, D, 0.62); for (int i = 0 + uZero; i < 6; i++) layer(sdSeg(uv, hash22(vec2(float(i), uSeed)), hash22(vec2(float(i), uSeed)) + vec2(0.14, 0.03)) - 0.004, D, 0.45); gS.metal = 0.8; }
  else if (id == 15 || id == 16) { float n = pfbm(uv, 5.0, 5); gS.col = mix(A, C, n); gS.h = 0.45 + n * 0.2; if (id == 15) { frameB(uv, 0.07, vec3(0.8, 0.62, 0.2), 0.75); glow(abs(length(p) - 0.33) - 0.012, D, 1.0); glow(abs(length(p) - 0.24) - 0.006, D, 0.8); for (int i = 0 + uZero; i < 6; i++){ float a = float(i) * 1.0472; glyph(uv, vec2(0.5) + vec2(cos(a), sin(a)) * 0.33, 0.085, float(i) + 3.0, D, 1.0); } glyph(uv, vec2(0.5), 0.24, 11.0, D, 1.0); } else { layer(abs(uv.y - 0.82) - 0.03, vec3(0.8, 0.62, 0.2), 0.75); for (int i = 0 + uZero; i < 5; i++) glyph(uv, vec2(0.12 + float(i) * 0.19, 0.42), 0.12, float(i) + 20.0, i % 2 == 0 ? D * 0.7 + vec3(0.0, 0.6, 0.55) * 0.5 : C, 0.55); } }
  else if (id == 17) { stonework(uv); for (int k = 0 + uZero; k < 2; k++){ vec2 c = vec2(k == 0 ? 0.28 : 0.72, 0.52); float d = min(length(uv - c) - 0.17, sdBox(uv - c - vec2(0.0, 0.2), vec2(0.035, 0.1), 0.01)); layer(d - 0.02, vec3(0.75, 0.82, 0.85), 0.7); glow(max(length(uv - c) - 0.15, uv.y - c.y - 0.01), k == 0 ? D : vec3(0.95, 0.35, 0.75), 0.9); } layer(abs(uv.y - 0.2) - 0.05, vec3(0.42, 0.28, 0.14), 0.72); }
  else if (id == 18) { wood(uv, 4.0); flat2(sdBox(p, vec2(0.38), 0.02), vec3(0.08, 0.05, 0.03), 0.2); for (int i = 0 + uZero; i < 15; i++){ float x = 0.15 + float(i) * 0.05; flat2(max(abs(uv.x - x) - 0.008, sdBox(p, vec2(0.37), 0.0)), C, 0.45); } layer(sdBox(uv - vec2(0.5, 0.29), vec2(0.36, 0.17), 0.02), D, 0.62); layer(abs(uv.y - 0.26) - 0.035, vec3(0.9, 0.72, 0.25), 0.66); layer(sdBox(uv - vec2(0.5, 0.52), vec2(0.43, 0.035), 0.01), A * 1.2, 0.85); }
  else if (id == 19) { stonework(uv); layer(sdBox(p, vec2(0.37), 0.03), C, 0.68); layer(sdSeg(uv, vec2(0.24, 0.24), vec2(0.7, 0.7)) - 0.032, D, 0.85); layer(sdBox(uv - vec2(0.72, 0.72), vec2(0.1, 0.06), 0.02), vec3(0.42, 0.44, 0.48), 0.9); layer(abs(length(uv - vec2(0.68, 0.3)) - 0.09) - 0.012, A, 0.55); }
  else if (id == 20) { wood(uv, 4.0); layer(sdBox(p, vec2(0.4), 0.02), B, 0.66); gS.col = mix(gS.col, C, fill(sdBox(p, vec2(0.38), 0.02)) * smoothstep(0.5, 0.56, pfbm(uv, 4.0, 5))); gS.col = mix(gS.col, D, fill(sdBox(p, vec2(0.38), 0.02)) * smoothstep(0.56, 0.62, pfbm(uv + 0.4, 5.0, 5))); for (int i = 0 + uZero; i < 9; i++){ float t = float(i) / 9.0; flat2(length(uv - vec2(0.18 + t * 0.62, 0.28 + sin(t * 4.0) * 0.12 + t * 0.3)) - 0.014, vec3(0.5, 0.1, 0.06), 0.7); } glyph(uv, vec2(0.74, 0.74), 0.13, 5.0, vec3(0.6, 0.1, 0.05), 0.0); }
  else if (id == 21) { wood(uv, 3.0); layer(sdBox(p - vec2(0.0, 0.04), vec2(0.4, 0.28), 0.03), C, 0.75); layer(abs(uv.x - 0.5) - 0.012, vec3(0.6, 0.5, 0.35), 0.55); for (int i = 0 + uZero; i < 8; i++){ float y = 0.34 + float(i) * 0.058; for (int k = 0 + uZero; k < 2; k++) flat2(sdBox(uv - vec2(k == 0 ? 0.3 : 0.7, y), vec2(0.15 * (0.7 + hash11(float(i * 2 + k)) * 0.3), 0.008), 0.004), vec3(0.35, 0.28, 0.2), 0.76); } layer(sdBox(uv - vec2(0.5, 0.15), vec2(0.44, 0.04), 0.01), D, 0.85); }
  else if (id == 22) { wood(uv, 4.0); layer(sdBox(uv - vec2(0.5, 0.55), vec2(0.42, 0.05), 0.01), D, 0.8); for (int i = 0 + uZero; i < 17; i++) layer(sdSeg(uv, vec2(0.1 + float(i) * 0.05, 0.5), vec2(0.125 + float(i) * 0.05, 0.44)) - 0.008, D * 0.85, 0.75); layer(sdBox(uv - vec2(0.16, 0.66), vec2(0.1, 0.08), 0.03), vec3(0.45, 0.24, 0.12), 0.85); }
  else if (id == 23) { wood(uv, 4.0); layer(sdSeg(uv, vec2(0.25, 0.75), vec2(0.7, 0.28)) - 0.022, D, 0.8); layer(sdSeg(uv, vec2(0.75, 0.75), vec2(0.3, 0.28)) - 0.022, D, 0.8); for (int k = 0 + uZero; k < 2; k++) layer(abs(length(uv - vec2(k == 0 ? 0.27 : 0.73, 0.23)) - 0.075) - 0.025, vec3(0.45, 0.26, 0.14), 0.8); for (int i = 0 + uZero; i < 14; i++) layer(length(uv - vec2(0.38 + hash11(float(i)) * 0.26, 0.12 + hash11(float(i) * 3.0) * 0.1)) - 0.055, C, 0.9); }
  else if (id == 24) { wood(uv, 4.0); layer(abs(uv.y - 0.78) - 0.03, A, 0.75); for (int i = 0 + uZero; i < 5; i++){ float x = 0.14 + float(i) * 0.18; layer(sdSeg(uv, vec2(x, 0.76), vec2(x, 0.62)) - 0.008, vec3(0.5, 0.42, 0.25), 0.6); for (int k = 0 + uZero; k < 14; k++){ vec2 q = vec2(x + (hash11(float(i * 20 + k)) - 0.5) * 0.13, 0.62 - hash11(float(i * 20 + k) + 3.0) * 0.36); layer(length((uv - q) * vec2(1.4, 1.0)) - 0.035, i % 2 == 0 ? C : D, 0.7); } } }
  else if (id == 25) { wood(uv, 4.0); frameB(uv, 0.09, B, 0.7); float inside = fill(sdBox(p, vec2(0.38), 0.03)); vec4 v = pvor(uv, 9.0, 1.0); gS.col = mix(gS.col, mix(vec3(0.16, 0.1, 0.05), v.z > 0.75 ? D : vec3(0.35, 0.24, 0.1), v.z), inside); gS.h = mix(gS.h, 0.3 + sqrt(sat(v.y * 2.0)) * 0.2, inside); }
  else if (id == 26) { wood(uv, 5.0); frameB(uv, 0.08, A * 1.1, 0.78); for (int i = 0 + uZero; i < 4; i++){ vec2 c = vec2((i & 1) == 0 ? 0.31 : 0.69, i < 2 ? 0.68 : 0.32) + (hash22(vec2(float(i), 3.0)) - 0.5) * 0.08; float d = sdBox(uv - c, vec2(0.13, 0.15), 0.008); layer(d, C * (0.92 + hash11(float(i)) * 0.14), 0.7); for (int k = 0 + uZero; k < 5; k++) flat2(sdBox(uv - c - vec2(0.0, 0.07 - float(k) * 0.045), vec2(0.095 * (0.6 + 0.4 * hash11(float(i * 5 + k))), 0.007), 0.003), vec3(0.3, 0.24, 0.18), 0.71); flat2(length(uv - c - vec2(0.0, 0.13)) - 0.022, D, 0.85); } }
  else if (id == 27 || id == 28) { vec4 v = pvor(uv, 4.0, 0.7); gS.col = mix(B, C, v.z) * (0.85 + 0.25 * sat(v.y * 5.0)); gS.col = mix(A, gS.col, smoothstep(0.0, 0.04, v.y)); gS.h = 0.5 + v.y; layer(abs(sdBox(p, vec2(0.28), 0.1)) - 0.035, A, 0.4); glow(sdBox(p, vec2(0.24), 0.09), id == 28 ? mix(D, vec3(1.0), sat(1.0 - length(p) * 3.0)) : mix(D, C, sat(length(p) * 4.0)), id == 28 ? 1.0 : 0.0); frameB(uv, 0.06, A, 0.7); gS.rough = 0.25; }
  else if (id == 29 || id == 32) { wood(uv, 4.0); frameB(uv, 0.09, D, 0.72); for (int i = 0 + uZero; i < 4; i++) layer(length(abs(p) - 0.39) - 0.028, vec3(0.2, 0.2, 0.22), 0.85); layer(length(p) - 0.14, C, 0.7); if (id == 32) { float blob = length(p) - 0.27 + (pfbm(uv, 8.0, 3) - 0.5) * 0.14; flat2(blob, D * (0.85 + pn(uv, 20.0) * 0.3), 0.78); gS.rough = mix(0.9, 0.18, fill(blob)); } }
  else if (id == 30) { stonework(uv); layer(sdBox(uv - vec2(0.5, 0.87), vec2(0.5, 0.13), 0.01), C, 0.75); layer(abs(uv.y - 0.74) - 0.014, D, 0.3); layer(sdBox(uv - vec2(0.5, 0.36), vec2(0.085, 0.38), 0.02), vec3(0.62, 0.64, 0.68), 0.8); }
  else if (id == 31) { stonework(uv); frameB(uv, 0.1, C, 0.7); layer(sdBox(p, vec2(0.18), 0.03), D, 0.4); layer(sdBox(p, vec2(0.07), 0.02), vec3(0.62, 0.64, 0.68), 0.8); }
  else if (id == 33) { stonework(uv); frameB(uv, 0.07, C, 0.7); layer(length(p) - 0.25, C, 0.72); flat2(length(p) - 0.18, vec3(0.045), 0.1); }
  else if (id == 34) { float n = pfbm(uv, 7.0, 4); gS.col = mix(B, C, n); gS.h = 0.5; frameB(uv, 0.13, C, 0.8); flat2(sdBox(p, vec2(0.32), 0.06), D, 0.08); gS.metal = 0.75; }
  else if (id == 35) { wood(uv, 5.0); frameB(uv, 0.09, A, 0.75); layer(min(length((uv - vec2(0.4, 0.34)) * vec2(1.0, 1.3)) - 0.12, min(sdSeg(uv, vec2(0.5, 0.35), vec2(0.5, 0.76)) - 0.022, sdSeg(uv, vec2(0.5, 0.76), vec2(0.69, 0.62)) - 0.035)), D, 0.85); }
  else if (id == 36) { gS.col = B; gS.h = 0.5; frameB(uv, 0.07, A, 0.7); for (int i = 0 + uZero; i < 4; i++){ float y = 0.2 + float(i) * 0.2; layer(sdBox(uv - vec2(0.5, y), vec2(0.39, 0.075), 0.015), mix(C, D, sat(1.0 - length(uv - vec2(0.3, 0.8)) * 1.6)), 0.65); } layer(abs(uv.x - 0.5) - 0.015, A, 0.6); gS.rough = 0.15; }
  else if (id == 37 || id == 38) { if (id == 37) { float x = uv.x * 7.0; float rnd = sqrt(sat(1.0 - pow(fract(x) * 2.0 - 1.0, 2.0))); gS.col = mix(B, C, wnoise(uv.yx)) * (0.7 + 0.4 * rnd); gS.h = 0.4 + rnd * 0.3; layer(abs(uv.y - 0.5) - 0.17, D, 0.75); for (int k = 0 + uZero; k < 2; k++) layer(abs(uv.y - (k == 0 ? 0.1 : 0.9)) - 0.035, vec3(0.2, 0.2, 0.23), 0.82); layer(min(length(uv - vec2(0.5, 0.54)) - 0.085, sdBox(uv - vec2(0.5, 0.43), vec2(0.05, 0.035), 0.01)), vec3(0.14, 0.06, 0.03), 0.77); for (int k = 0 + uZero; k < 2; k++) flat2(length(uv - vec2(k == 0 ? 0.465 : 0.535, 0.55)) - 0.022, D, 0.77); } else { wood(uv, 5.0); layer(abs(length(p) - 0.43) - 0.04, vec3(0.2, 0.2, 0.23), 0.8); layer(length(p) - 0.09, D, 0.65); layer(sdSeg(uv, vec2(0.5), vec2(0.74, 0.76)) - 0.016, vec3(0.8, 0.72, 0.5), 0.85); glow(length(uv - vec2(0.75, 0.77)) - 0.035, vec3(1.0, 0.6, 0.15), 1.0); } }
  else if (id == 39) { gS.alpha = 0.0; gS.col = B; vec2 g = abs(fract(uv * 4.0) - 0.5); float bars = min(0.5 - g.x, 0.5 - g.y) - 0.09; float frame = -sdBox(p, vec2(0.43), 0.02); float a = max(fill(bars), fill(frame)); gS.col = mix(B, C, pn(uv, 30.0)); gS.alpha = a; gS.h = a * 0.7; vec4 v = pvor(uv, 6.0, 1.0); float dots = smoothstep(0.16, 0.08, v.x) * step(0.7, v.w); if (dots > 0.4) { gS.col = D; gS.alpha = 1.0; gS.emis = 1.0; } gS.metal = 0.6; }
  else if (id == 40) { float n = pfbm(uv, 6.0, 5); gS.col = mix(A, C, n); gS.h = 0.45 + n * 0.2; layer(sdBox(p, vec2(0.38), 0.05), B, 0.62); for (int r = 0 + uZero; r < 4; r++) for (int k = 0 + uZero; k < 4; k++) glyph(uv, vec2(0.25 + float(k) * 0.167, 0.74 - float(r) * 0.16), 0.1, float(r * 4 + k) + 31.0, D, 0.65); }
  else if (id >= 41 && id <= 42 || id >= 69 && id <= 71) {
    if (id == 42) { gS.col = vec3(0.15, 0.1, 0.06); float glass = sdBox(p, vec2(0.3, 0.34), 0.06); glow(glass, mix(D, C, sat(length(p * vec2(1.4, 1.0)) * 2.4)), 1.0); layer(abs(uv.x - 0.5) - 0.025, B, 0.8); layer(abs(uv.y - 0.5) - 0.02, B, 0.8); frameB(uv, 0.17, B, 0.7); gS.alpha = 1.0; }
    else { vec4 v = pvor(uv, 3.0, 0.8); gS.col = mix(A, mix(B, C, v.z), smoothstep(0.0, 0.05, v.y)); gS.h = 0.5 + v.y * 0.5; layer(abs(length(p) - 0.31) - 0.05, C, 0.8); flat2(length(p) - 0.27, vec3(0.06, 0.06, 0.09), 0.2); if (id >= 69) { glow(length(p) - 0.15 + (pn(uv, 14.0) - 0.5) * 0.04, mix(vec3(1.0), D, sat(length(p) * 7.0)), 1.0); } for (int i = 0 + uZero; i < 8; i++){ float a = float(i) * 0.785; glyph(uv, vec2(0.5) + vec2(cos(a), sin(a)) * 0.42, 0.06, float(i) + 60.0, D, id >= 69 ? 0.8 : 0.25); } } }
  else if (id == 43) { float a = atan(p.y, p.x) / 6.28318 + 0.5, r = length(p); vec3 hue = 0.62 + 0.38 * cos(6.28318 * (a + r + vec3(0.0, 0.33, 0.67))); vec4 v = pvor(uv, 4.0, 0.8); gS.col = mix(hue, vec3(1.0), sat(1.0 - r * 2.4) + (1.0 - smoothstep(0.0, 0.04, v.y)) * 0.6); gS.emis = 1.0; gS.h = v.y + 0.4; gS.rough = 0.03; }
  else if (id == 44) { vec4 v = pvor(uv, 5.0, 0.9); gS.col = mix(A, B, v.z); gS.h = 0.4 + v.y; float d = abs(p.x) * 1.1 + abs(p.y) - 0.38; layer(d - 0.04, A * 1.4, 0.75); vec4 f = pvor(uv, 7.0, 1.0); glow(d, mix(C, D, f.z), 0.5 + f.z * 0.5); glow(d + 0.24, vec3(1.0), 1.0); }
  else if (id == 45) { vec2 g = fract(uv * 3.0) - 0.5; gS.col = mix(C, D, sat(1.0 - length(g) * 2.0)); gS.emis = 0.55 + 0.45 * sat(1.0 - length(g) * 1.8); layer(-sdBox(g / 3.0, vec2(0.142), 0.03), A, 0.8); gS.h = 0.6; }
  else if (id >= 46 && id <= 48) { float seg = fract(uv.x * 4.0 + 0.5) - 0.5; float rnd = sqrt(sat(1.0 - pow(seg * 1.9, 2.0))); gS.col = mix(A, C, rnd) + (pfbm(uv, 10.0, 4) - 0.5) * 0.18; gS.h = 0.3 + rnd * 0.55; if (id == 48) { float r = length(p); gS.col = mix(A, C, sqrt(sat(1.0 - pow(fract(atan(p.y, p.x) * 1.27) * 2.0 - 1.0, 2.0)))) ; layer(length(p) - 0.1, D, 0.9); } if (id == 46) { float eyes = min(sdSeg(uv, vec2(0.24, 0.66), vec2(0.36, 0.66)) - 0.06, sdSeg(uv, vec2(0.64, 0.66), vec2(0.76, 0.66)) - 0.06); float mouth = max(length((p - vec2(0.0, -0.06)) * vec2(1.0, 1.7)) - 0.31, p.y + 0.12 + sin(uv.x * 34.0) * 0.03); float d = min(eyes, mouth); layer(d - 0.035, A * 0.4, 0.2); glow(d, mix(D, vec3(1.0, 0.65, 0.2), pn(uv, 6.0)), 1.0); } }
  else if (id == 49) { float stripe = smoothstep(0.35, 0.75, pn2(uv + vec2((pfbm(uv, 7.0, 3) - 0.5) * 0.18, 0.0), vec2(6.0, 1.0))); gS.col = mix(A, C, stripe) + (pn(uv, 40.0) - 0.5) * 0.12; gS.col = mix(gS.col, D, smoothstep(0.72, 0.85, pn(uv, 22.0)) * 0.6); gS.h = 0.5 + stripe * 0.1; }
  else if (id == 50 || id == 51) { gS.col = A; gS.h = 0.2; for (int i = 0 + uZero; i < 70; i++){ float fi = float(i); vec2 c = hash22(vec2(fi * 3.9, uSeed)); float a = id == 50 ? 1.5708 + (hash11(fi) - 0.5) * 0.3 : atan(c.y - 0.5, c.x - 0.5) + 1.5708 + (hash11(fi) - 0.5) * 0.4; vec2 dir = vec2(cos(a), sin(a)) * 0.22; vec2 d = wrapd(uv - c); float t = sat(dot(d, dir) / dot(dir, dir)); float dist = length(d - dir * t); if (dist < 0.012) { gS.col = mix(B, id == 51 ? D : C, hash11(fi * 5.0)) * (0.8 + 0.3 * (1.0 - dist / 0.012)); gS.h = 0.3 + fi / 140.0; } } if (id == 50) for (int k = 0 + uZero; k < 2; k++) layer(abs(uv.y - (k == 0 ? 0.26 : 0.74)) - 0.045, D, 0.85); }
  else if (id == 52 || id == 53) { wood(uv.yx, 4.0); frameB(uv, 0.08, C, 0.72); layer(abs(uv.y - (id == 52 ? 0.2 : 0.82)) - 0.055, D, 0.82); if (id == 52) layer(length(uv - vec2(0.82, 0.9)) - 0.05, vec3(0.85, 0.7, 0.25), 0.95); else { float win = sdBox(uv - vec2(0.5, 0.45), vec2(0.28, 0.2), 0.06); layer(win - 0.04, A, 0.8); float bars = min(abs(uv.x - 0.5), abs(uv.y - 0.45)) - 0.022; if (win < 0.0 && bars > 0.0) gS.alpha = 0.0; } layer(abs(uv.y - (id == 52 ? 0.8 : 0.1)) - 0.035, D, 0.8); }
  else if (id == 54) { wood(uv, 4.0); frameB(uv, 0.1, C, 0.75); layer(abs(abs(p.x) - 0.2) - 0.02, D, 0.8); for (int i = 0 + uZero; i < 4; i++){ vec2 c = vec2((i & 1) == 0 ? 0.31 : 0.69, i < 2 ? 0.31 : 0.69); float d = sdBox(uv - c, vec2(0.1), 0.03); if (d < 0.0) gS.alpha = 0.0; layer(abs(d) - 0.02, A, 0.75); } }
  else if (id >= 55 && id <= 57) { float weave = pn(uv, 80.0) - 0.5, fold = pfbm(uv * vec2(1.0, 0.6), 5.0, 4); gS.col = mix(B, C, fold) + weave * 0.07; gS.h = 0.45 + (fold - 0.5) * 0.5;
    if (id == 55) layer(abs(uv.y - 0.16) - 0.045, D, 0.66); if (id == 56) { float pil = sdBox(uv - vec2(0.5, 0.7), vec2(0.36, 0.2), 0.12); layer(pil, D * (0.9 + sat(-pil * 5.0) * 0.12), 0.6 + sat(-pil * 3.0) * 0.35); layer(abs(uv.y - 0.38) - 0.025, D * 0.9, 0.6); }
    if (id == 57) { gS.col = uv.y > 0.55 ? mix(C, B, fold) + weave * 0.07 : mix(A, B, wnoise(uv)); layer(abs(uv.y - 0.55) - 0.03, D, 0.75); } }
  else if (id == 58) { wood(uv, 3.0); frameB(uv, 0.06, A * 1.2, 0.72); for (int i = 0 + uZero; i < 4; i++) for (int k = 0 + uZero; k < 9; k++){ if (hash11(float(i * 9 + k) + 2.0) < 0.2) continue; glyph(uv, vec2(0.15 + float(k) * 0.087, 0.74 - float(i) * 0.16), 0.055, float(i * 9 + k), A * 0.35, 0.0); } }
  else if (id == 59) { vec4 v = pvor(vec2(uv.x * 0.4, uv.y), 7.0, 1.0); gS.col = mix(A, B, v.z) * (0.7 + 0.5 * sat(v.y * 4.0)); gS.h = 0.3 + v.y; float ember = smoothstep(0.56, 0.72, pfbm(uv, 7.0, 4)); gS.col = mix(gS.col, mix(C, D, pn(uv, 20.0)), ember); gS.emis = ember; }
  else if (id == 60) { float brushed = pn2(uv, vec2(60.0, 2.0)); gS.col = mix(B, C, brushed * 0.5 + sat(1.0 - abs(uv.x - 0.32) * 3.0) * 0.7); gS.col = mix(gS.col, D, smoothstep(0.08, 0.0, abs(uv.x - 0.3))); layer(abs(uv.y - 0.2) - 0.04, A, 0.65); layer(abs(uv.y - 0.82) - 0.02, A, 0.6); gS.metal = 1.0; gS.h = 0.5; }
  else if (id == 61 || id == 62) { if (id == 61) { float x = fract(uv.x * 4.0 + 0.5) - 0.5; float rnd = sqrt(sat(1.0 - pow(x * 1.9, 2.0))); gS.col = mix(A, C, rnd) + (pn(uv, 30.0) - 0.5) * 0.09; gS.h = 0.3 + rnd * 0.5; vec2 s = vec2(x / 4.0, fract(uv.y * 5.0) / 5.0 - 0.1); for (int i = 0 + uZero; i < 5; i++){ float a = float(i) * 1.26; flat2(sdSeg(s, vec2(0.0), vec2(cos(a), sin(a)) * 0.045) - 0.004, D, 0.95); } } else { float r = length(p); gS.col = mix(C, B, sat(r * 2.5)); gS.h = 0.6 - r * 0.3; for (int i = 0 + uZero; i < 12; i++){ float a = float(i) * 0.524; flat2(sdSeg(uv, vec2(0.5) + vec2(cos(a), sin(a)) * 0.12, vec2(0.5) + vec2(cos(a), sin(a)) * 0.42) - 0.008, A, 0.4); } layer(length(p) - 0.09, D, 0.75); } }
  else if (id == 63 || id == 64) { vec4 v = pvor(uv, 18.0, 1.0); float furrow = cos(uv.y * 25.1327); gS.col = mix(A, C, sat(pfbm(uv, 8.0, 4) * 0.8 + v.z * 0.35 + furrow * 0.18 - 0.1)); gS.h = 0.45 + furrow * 0.25 + sqrt(sat(v.y * 2.0)) * 0.12; if (id == 64) gS.rough = 0.4 + furrow * 0.25; }
  else if (id == 65) { vec4 v = pvor(uv, 13.0, 1.0); gS.col = mix(B, C, pfbm(uv, 6.0, 4)) + (pn(uv, 80.0) - 0.5) * 0.1; float peb = step(0.74, v.w) * smoothstep(0.03, 0.1, v.y); gS.col = mix(gS.col, mix(A, D, v.z), peb); gS.h = 0.45 + peb * 0.2; }
  else if (id == 66) { vec4 v = pvor(uv + (pfbm(uv, 4.0, 3) - 0.5) * 0.2, 6.0, 1.0); gS.col = mix(A, mix(B, C, v.z), smoothstep(0.0, 0.09, v.y)); gS.h = sqrt(sat(v.y * 2.4)); for (int i = 0 + uZero; i < 6; i++){ vec2 c = hash22(vec2(float(i), 9.0)); layer(sdSeg(uv, c, c + (hash22(vec2(float(i), 4.0)) - 0.5) * 0.3) - 0.014, D, 0.8); } }
  else if (id == 67 || id == 68) { vec4 v = pvor(uv, 3.0, 0.8); gS.col = mix(A, mix(B, C, v.z), smoothstep(0.0, 0.05, v.y)); gS.h = 0.45 + v.y * 0.6; if (id == 67) { float d = abs(p.x) + abs(p.y) * 0.75 - 0.27; layer(d - 0.07, C, 0.8); if (uP.y > 0.5) glow(d, mix(vec3(1.0), C, sat(length(p) * 3.0)), 1.0); else layer(d, D, 0.35); } else { for (int i = 0 + uZero; i < 3; i++) glyph(uv, vec2(0.5, 0.22 + float(i) * 0.28), 0.18, float(i) + 71.0, D, 0.45); layer(abs(abs(p.x) - 0.33) - 0.025, A, 0.3); } }
  else if (id == 73) { stonework(uv); gS.col = mix(gS.col, B, 0.6); }
  else if (id == 74) { if (uP.y > 0.5) { gS.alpha = 0.0; gS.col = B; float d = min(-sdBox(p, vec2(0.38), 0.0), min(abs(p.x - p.y), abs(p.x + p.y)) * 0.707 - 0.04); float a = fill(-(-d)) ; a = max(fill(-sdBox(p, vec2(0.4), 0.0)), fill(min(abs(p.x - p.y), abs(p.x + p.y)) * 0.707 - 0.035)); gS.alpha = a; gS.col = mix(B, C, wnoise(uv)); gS.h = a * 0.6; } else { float tw = sin((uv.y * 5.0 + uv.x * 3.0) * 6.28318); gS.col = mix(A, C, sat(0.55 + tw * 0.45)) + (pn(uv, 70.0) - 0.5) * 0.1; gS.h = 0.45 + tw * 0.3; } }
  else if (id == 75) { stonework(uv * 1.0); gS.col = mix(D, gS.col, 0.35); for (int i = 0 + uZero; i < 5; i++){ float y = 0.1 + float(i) * 0.2; layer(min(sdSeg(uv, vec2(0.12, y), vec2(0.88, y + 0.03)) - 0.035, min(length(uv - vec2(0.12, y)) - 0.06, length(uv - vec2(0.88, y + 0.03)) - 0.06)), mix(B, C, hash11(float(i))), 0.8); } }
  else if (id == 76) { vec2 g = uv * vec2(8.0, 9.2376); g.x += mod(floor(g.y), 2.0) * 0.5; vec2 f = fract(g) - 0.5; float d = max(abs(f.x), abs(f.x) * 0.5 + abs(f.y) * 0.866) - 0.4; gS.col = mix(C, D, fill(d) * sat(0.4 - length(f))); gS.col = mix(A, gS.col, fill(d - 0.05)); gS.h = 0.6 - fill(d) * 0.3; gS.rough = 0.3; }
  else if (id == 77) { wood(uv, 3.0); layer(sdBox(uv - vec2(0.5, 0.13), vec2(0.24, 0.05), 0.04), D, 0.2); for (int k = 0 + uZero; k < 2; k++) layer(abs(uv.y - (k == 0 ? 0.33 : 0.67)) - 0.02, A * 0.7, 0.3); }
  else if (id == 79 || id == 80) { stonework(uv); frameB(uv, 0.06, C, 0.65); glow(sdSeg(uv, vec2(0.5, 0.18), vec2(0.5, 0.82)) - 0.035, id == 80 ? D : C, id == 80 ? 1.0 : 0.0); glow(min(sdSeg(uv, vec2(0.33, 0.62), vec2(0.5, 0.82)), sdSeg(uv, vec2(0.67, 0.62), vec2(0.5, 0.82))) - 0.032, id == 80 ? D : C, id == 80 ? 1.0 : 0.0); }
  else stonework(uv);
  return gS;
}
`;

// first pass: evaluate the surface exactly once into three intermediate targets
const BAKE_MAIN = `
in vec2 vUv;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
void main(){
  vec2 uv = fract(vUv);
  Surf s = surface(uv);
  o0 = vec4(s.col, s.alpha);
  o1 = vec4(s.h, s.rough, s.ao, s.emis);
  o2 = vec4(s.tint, s.metal, 0.0, 1.0);
}
`;

// second pass: output styles, each mapping the surface description to one texture of a Lens
const BAKE_STYLE = `
out vec4 outColor;
uniform sampler2D s0, s1, s2;
uniform float uStyle, uCut, uTexel, uHeight, uFamId, uSeed;
uniform vec3 uPal[4];
struct Surf { vec3 col; float h; float rough; float ao; float emis; float alpha; float tint; float metal; };
Surf at(vec2 uv){ vec4 a = textureLod(s0, uv, 0.0), b = textureLod(s1, uv, 0.0), c = textureLod(s2, uv, 0.0); return Surf(a.rgb, b.x, b.y, b.z, b.w, a.a, c.x, c.y); }
float ph(vec2 i, float per){ return hash12(mod(i, per) + uSeed * 1.37 + per * 0.113); }
float pn(vec2 uv, float per){ vec2 p = uv * per, i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(ph(i,per), ph(i+vec2(1,0),per), f.x), mix(ph(i+vec2(0,1),per), ph(i+vec2(1,1),per), f.x), f.y); }
float pfbm(vec2 uv, float per, int oct){ float s = 0.0, a = 0.5, n = 0.0; for (int o = uZero; o < oct; o++){ s += a * pn(uv, per); n += a; per *= 2.0; a *= 0.52; } return s / n; }
vec2 wrapd(vec2 d){ return d - floor(d + 0.5); }
vec3 sat3(vec3 c, float s){ return mix(vec3(luma(c)), c, s); }
float clayH(vec2 q){
  float h = at(q).h * 0.3 + pfbm(q, 3.0, 4) * 0.55;
  for (int f = uZero; f < 3; f++){
    vec2 c = hash22(vec2(float(f), uSeed + 21.0)); vec2 d = wrapd(q - c);
    float r = length(d * vec2(1.0, 1.3)) + (pn(q, 7.0) - 0.5) * 0.05;
    float mask = smoothstep(0.22, 0.1, r);
    h += sin(r * 210.0 + pn(q, 9.0) * 4.0) * 0.022 * mask;
  }
  return h;
}
void main(){
  vec2 uv = gl_FragCoord.xy * uTexel;
  Surf s = at(uv);
  int style = int(uStyle + 0.5);
  bool opaqueTile = uCut < 0.5;
  float a = opaqueTile ? s.tint : s.alpha;
  float e = uTexel * 1.5;
  Surf sx = at(fract(uv + vec2(e, 0.0))), sy = at(fract(uv + vec2(0.0, e)));
  if (style == 0) { outColor = vec4(sat(s.col), a); }
  else if (style == 1) { // tangent-space normal + height
    vec3 n = normalize(vec3((s.h - sx.h) * uHeight * 0.075 / e, (s.h - sy.h) * uHeight * 0.075 / e, 1.0));
    outColor = vec4(n * 0.5 + 0.5, sat(s.h));
  } else if (style == 2) { outColor = vec4(sat(s.ao), sat(s.rough), sat(s.metal), sat(s.emis)); }
  else if (style == 10) { // anime: flat painterly cels with broad brush shapes
    vec3 c = s.col;
    float l = luma(c), base = luma(uPal[1]);
    float q = floor((l - base) * 9.0 + 0.5) / 9.0;
    c = mix(c, c * ((base + q) / max(l, 0.04)), 0.7);
    float brush = step(0.57, pfbm(uv + vec2(pfbm(uv, 4.0, 3) * 0.3, 0.0), 5.0, 3));
    c = sat3(c, 1.28) * (1.0 + brush * 0.075);
    outColor = vec4(sat(c * 1.04), a);
  } else if (style == 11) { // clay albedo: saturated modelling clay, softly mottled
    float mott = pfbm(uv, 3.0, 4);
    vec3 c = mix(s.col, uPal[1], 0.34);
    c = sat3(c, 1.18) * (0.93 + mott * 0.16);
    float swirl = smoothstep(0.46, 0.54, pfbm(uv + pfbm(uv, 3.0, 3) * 0.5, 4.0, 3));
    c = mix(c, c * 1.07 + 0.02, swirl * 0.5);
    outColor = vec4(sat(c), a);
  } else if (style == 12) { // clay normal: sculpted relief, tool marks and fingerprints
    float h0 = clayH(uv), hx = clayH(fract(uv + vec2(e, 0.0))), hy = clayH(fract(uv + vec2(0.0, e)));
    vec3 n = normalize(vec3((h0 - hx) * 0.1 / e, (h0 - hy) * 0.1 / e, 1.0));
    outColor = vec4(n * 0.5 + 0.5, sat(h0));
  } else if (style == 13) { // watercolour: pale pigment washes
    vec3 c = mix(s.col, uPal[1], 0.3);
    c = mix(sat3(c, 0.9), vec3(0.96, 0.93, 0.86), 0.12);
    float bloom = pfbm(uv + pfbm(uv, 3.0, 4) * 0.6, 3.0, 4);
    c *= 0.88 + bloom * 0.27;
    float edge = 1.0 - smoothstep(0.0, 0.05, abs(bloom - 0.52));
    c *= 1.0 - edge * 0.14;
    outColor = vec4(sat(c), a);
  } else if (style == 14) { // woodblock: a few flat inks chosen by tone, with carved feature lines
    float l = luma(s.col), base = luma(uPal[1]);
    float band = l > base + 0.055 ? 1.0 : l < base - 0.065 ? -1.0 : 0.0;
    vec3 c = uPal[1];
    if (band > 0.0) c = mix(uPal[1], uPal[2], 0.85); if (band < 0.0) c = mix(uPal[1], uPal[0], 0.8);
    if (distance(s.col, uPal[3]) < 0.2) c = uPal[3];
    float line = smoothstep(0.1, 0.2, abs(sx.h - s.h) + abs(sy.h - s.h));
    outColor = vec4(c * (1.0 - line * 0.55), a);
  } else if (style == 15) { // blueprint: r = feature linework, g = tone, b = emissive marks
    float line = smoothstep(0.07, 0.15, abs(sx.h - s.h) + abs(sy.h - s.h) + (abs(luma(sx.col) - luma(s.col)) + abs(luma(sy.col) - luma(s.col))) * 0.5);
    if (!opaqueTile) line = max(line, step(0.5, s.alpha) * (1.0 - step(0.5, min(sx.alpha, sy.alpha))));
    outColor = vec4(line, sat(luma(s.col)), sat(s.emis), opaqueTile ? 1.0 : s.alpha);
  } else if (style == 16) { // papercraft: flat printed card with soft offset-print dots
    vec3 c = mix(s.col, uPal[1], 0.5);
    float l = luma(s.col) - luma(uPal[1]);
    c = mix(c, l > 0.04 ? uPal[2] : l < -0.05 ? uPal[0] : uPal[1], 0.35);
    c = mix(sat3(c, 1.05), vec3(0.97, 0.95, 0.9), 0.1);
    vec2 g = fract(uv * 32.0 + vec2(0.5 * mod(floor(uv.y * 32.0), 2.0), 0.0)) - 0.5;
    float dots = smoothstep(0.3, 0.22, length(g));
    c *= 1.0 - dots * 0.035;
    outColor = vec4(sat(c), a);
  } else { // neon: r = interior circuit lines, g = glow points, b = material tone
    float line = smoothstep(0.1, 0.24, abs(sx.h - s.h) + abs(sy.h - s.h));
    float pts = s.emis;
    if (distance(s.col, uPal[3]) < 0.16 || distance(s.col, uPal[2]) < 0.07) pts = max(pts, int(uFamId + 0.5) == 12 ? 1.0 : 0.0);
    outColor = vec4(line, pts, sat(luma(s.col)), opaqueTile ? 1.0 : s.alpha);
  }
}
`;

const HDTEX = (() => {
  let mats = null, compiled = null;
  const groupOf = (fam) => {
    const F = PH.FAM;
    if (fam === F.plant) return 2;
    if (fam === F.device) return 3;
    return [F.planks, F.bark, F.rings, F.leaves, F.grasstop, F.grassside, F.fabric, F.metal, F.water, F.lava, F.thatch, F.coral, F.capskin, F.portal].includes(fam) ? 1 : 0;
  };
  function makeMats() {
    if (mats) return mats;
    // the device painter is split in two so the D3D compiler can build both halves in parallel
    const cut = BAKE_DEVICE.indexOf('else if (id == 40)'), first = BAKE_DEVICE.indexOf('if (id <= 3');
    const devA = BAKE_DEVICE.slice(0, cut) + 'else stonework(uv);\n  return gS;\n}\n';
    const devB = BAKE_DEVICE.slice(0, first) + BAKE_DEVICE.slice(cut + 5);
    const heads = [BAKE_MINERAL, BAKE_ORGANIC, BAKE_PLANT, 'vec2 vUvG;\n' + devA, 'vec2 vUvG;\n' + devB];
    const uniforms = {
      uPal: uni([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]), uP: uni(new THREE.Vector4()), uSeed: uni(1), uRough: uni(0.8), uMetal: uni(0), uEmit: uni(0),
      uHeight: uni(0.5), uDetail: uni(1), uFamId: uni(0), uTexel: uni(1 / 256), uStyle: uni(0), uCut: uni(0), s0: uni(null), s1: uni(null), s2: uni(null),
    };
    const opts = { depthTest: false, depthWrite: false, blending: THREE.NoBlending };
    mats = {
      uniforms,
      list: heads.map(h => rawMat(FS_VERT, BAKE_COMMON + h + BAKE_MAIN, uniforms, opts)),
      style: rawMat(FS_VERT, BAKE_STYLE, uniforms, opts),
    };
    return mats;
  }
  async function compileOne(i) {
    const m = makeMats(), scene = new THREE.Scene(), mesh = new THREE.Mesh(GFX.tri, i < 5 ? m.list[i] : m.style); mesh.frustumCulled = false; scene.add(mesh);
    await GFX.r.compileAsync(scene, GFX.fsCam);
  }
  function compile() { return compiled || (compiled = Promise.all([0, 1, 2, 3, 4, 5].map(compileOne))); }
  const yieldFrame = () => new Promise(res => setTimeout(res, 0));
  // render every spec into texture arrays: outputs = [{style, detail}] -> one array target each
  async function bake(size, outputs, progress) {
    await compile();
    const m = makeMats(), u = m.uniforms, r = GFX.r, n = PH.SPECS.length, gl = GFX.gl;
    const inter = new THREE.WebGLRenderTarget(size, size, { count: 3, depthBuffer: false, type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    for (const t of inter.textures) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    const result = outputs.map(() => {
      const rt = new THREE.WebGLArrayRenderTarget(size, size, n, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat });
      rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping;
      rt.texture.generateMipmaps = true;
      rt.texture.minFilter = THREE.LinearMipmapLinearFilter; rt.texture.magFilter = THREE.LinearFilter;
      rt.texture.anisotropy = Math.min(8, GFX.aniso);
      r.initRenderTarget(rt);
      rt.texture.generateMipmaps = false; // mips are built once, after every layer is rendered
      return rt;
    });
    const details = [...new Set(outputs.map(o => o.detail === undefined ? 1 : o.detail))];
    let t0 = performance.now(), done = 0;
    for (let i = 0; i < n; i++) {
      const s = PH.SPECS[i];
      for (let k = 0; k < 4; k++) { const c = PH.hexRGB(s.pal[k]); u.uPal.value[k].set(c[0] / 255, c[1] / 255, c[2] / 255); }
      u.uP.value.set(s.p[0] || 0, s.p[1] || 0, s.p[2] || 0, s.p[3] || 0);
      u.uSeed.value = (PH.hashStr(s.name) % 997) / 31 + 1; u.uRough.value = s.rough; u.uMetal.value = s.metal; u.uEmit.value = s.emit;
      u.uHeight.value = s.height; u.uFamId.value = s.fam; u.uTexel.value = 1 / size;
      u.uCut.value = s.cut || s.trans > 0 ? 1 : 0;
      for (const det of details) {
        u.uDetail.value = det;
        u.s0.value = u.s1.value = u.s2.value = null;
        let g = groupOf(s.fam); if (g === 3 && s.p[0] >= 40) g = 4;
        GFX.pass(m.list[g], inter);
        u.s0.value = inter.textures[0]; u.s1.value = inter.textures[1]; u.s2.value = inter.textures[2];
        for (let k = 0; k < outputs.length; k++) {
          if ((outputs[k].detail === undefined ? 1 : outputs[k].detail) !== det) continue;
          u.uStyle.value = outputs[k].style;
          GFX.fsMesh.material = m.style;
          r.setRenderTarget(result[k], i);
          r.render(GFX.fsScene, GFX.fsCam);
        }
      }
      done++;
      if (performance.now() - t0 > 30) { gl.flush(); if (progress) progress(done / n); await yieldFrame(); if (HDTEX.gate) await HDTEX.gate(); t0 = performance.now(); }
    }
    r.setRenderTarget(null);
    if (HDTEX.gate) await HDTEX.gate();
    for (const rt of result) {
      const handle = r.properties.get(rt.texture).__webglTexture;
      r.state.bindTexture(gl.TEXTURE_2D_ARRAY, handle);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      r.state.unbindTexture();
    }
    inter.dispose();
    if (progress) progress(1);
    return result;
  }
  return { bake, compile, compileOne, gate: null };
})();
