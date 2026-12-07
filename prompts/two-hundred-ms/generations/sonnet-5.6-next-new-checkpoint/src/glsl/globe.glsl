// The Earth from fourteen kilometres to fourteen thousand. Units kilometres, centre at the origin.
// x = cos(lat) sin(lon), y = sin(lat), z = cos(lat) cos(lon).
uniform sampler2D uWorld, uRegion, uCity;
uniform vec3 uSunDir;

const float RE = 6371.0;

vec2 latlon(vec3 n) { return vec2(asin(clamp(n.y, -1.0, 1.0)), atan(n.x, n.z)) * 180.0 / PI; }

float boxW(vec2 ll, vec4 b, float soft) {
  // b = lat0, lat1, lon0, lon1
  return smoothstep(b.x - soft, b.x + soft, ll.x) * (1.0 - smoothstep(b.y - soft, b.y + soft, ll.x)) * smoothstep(b.z - soft, b.z + soft, ll.y) * (1.0 - smoothstep(b.w - soft, b.w + soft, ll.y));
}

// land coverage and night lights at a point; km = size of a pixel on the ground
vec2 mapAt(vec3 n, vec2 ll, float km) {
  // give the hand-drawn coasts a fractal edge
  vec2 warp = vec2(fbm3(n * 140.0, 4) - 0.5, fbm3(n * 140.0 + 31.0, 4) - 0.5) * 0.55 + vec2(fbm3(n * 620.0, 3) - 0.5, fbm3(n * 620.0 + 7.0, 3) - 0.5) * 0.14;
  if (ll.x > 52.0) warp += (vec2(fbm3(n * 42.0, 5), fbm3(n * 42.0 + 9.0, 5)) - 0.5) * 3.4 * smoothstep(52.0, 66.0, ll.x);
  vec2 w = ll + warp;
  // a finer irregularity for the shores seen from close by
  vec2 fine = vec2(0.0);
  if (km < 1.8) {
    // gentle on the island itself, where the shore is built; wilder everywhere else
    float wild = 0.12 + 0.88 * smoothstep(0.06, 0.22, length((ll - vec2(40.76, -73.97)) * vec2(0.6, 1.0)));
    fine = (vec2(fbm3(n * 900.0, 4), fbm3(n * 900.0 + 13.0, 4)) - 0.5) * 0.034 * wild
         + (vec2(fbm3(n * 3600.0, 3), fbm3(n * 3600.0 + 5.0, 3)) - 0.5) * 0.0105 * (0.35 + 0.65 * wild)
         + (vec2(vnoise3(n * 16000.0), vnoise3(n * 16000.0 + 3.0)) - 0.5) * 0.0011;
  }
  vec2 lf = ll + fine;
  vec2 uvW = vec2((w.y + 145.0) / 190.0, (w.x + 25.0) / 105.0);
  float lodW = log2(max(km / 6.9, 1.0));
  vec2 m = textureLod(uWorld, uvW, lodW).rg;
  float land = smoothstep(0.35, 0.65, m.x);
  vec2 uvR = vec2((lf.y + 76.0) / 4.0, (lf.x - 39.4) / 2.6);
  if (uvR.x > 0.0 && uvR.x < 1.0 && uvR.y > 0.0 && uvR.y < 1.0) {
    vec2 e = min(uvR, 1.0 - uvR);
    float k = smoothstep(0.0, 0.08, min(e.x, e.y)) * (1.0 - smoothstep(1.5, 5.0, km));
    land = mix(land, textureLod(uRegion, uvR, log2(max(km / 0.19, 1.0))).r, k);
  }
  vec2 uvC = vec2((lf.y + 74.14) / 0.28, (lf.x - 40.62) / 0.28);
  if (uvC.x > 0.0 && uvC.x < 1.0 && uvC.y > 0.0 && uvC.y < 1.0) {
    vec2 e = min(uvC, 1.0 - uvC);
    float k = smoothstep(0.0, 0.1, min(e.x, e.y)) * (1.0 - smoothstep(0.15, 0.5, km));
    land = mix(land, textureLod(uCity, uvC, log2(max(km / 0.012, 1.0))).r, k);
  }
  return vec2(land, textureLod(uWorld, uvW, max(lodW - 0.5, 0.0)).g);
}

// kilometres east and north of lower midtown, turned to line up with the avenues
vec2 cityXY(vec2 ll) { return rot(0.506) * vec2((ll.y + 73.99) * 84.4, (ll.x - 40.73) * 111.0); }

float towerH(vec2 cell) {
  vec2 g = (cell + 0.5) * 0.11;
  float dense = exp(-dot(g - vec2(0.6, 3.1), g - vec2(0.6, 3.1)) / 1.3) + exp(-dot(g + vec2(2.5, 1.7), g + vec2(2.5, 1.7)) / 0.5);
  float h = hash12(cell + 17.0);
  return min(dense, 1.0) * h * h * h * 0.30 + h * 0.014;
}

float segKm(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }

// the river crossings, as thin decks
float bridges(vec2 ll, float km) {
  vec2 p = vec2((ll.y + 73.99) * 84.4, (ll.x - 40.73) * 111.0);
  float d = segKm(p, vec2(3.15, 13.5), vec2(2.1, 13.65));                        // far north-west
  d = min(d, segKm(p, vec2(-0.76, -2.45), vec2(-0.25, -2.92)));
  d = min(d, segKm(p, vec2(-0.25, -2.27), vec2(0.15, -2.9)));
  d = min(d, segKm(p, vec2(1.0, -1.67), vec2(1.98, -2.0)));
  d = min(d, segKm(p, vec2(2.45, 3.22), vec2(3.35, 2.72)));
  d = min(d, segKm(p, vec2(5.5, 5.66), vec2(6.2, 5.44)));
  d = min(d, segKm(p, vec2(-4.05, -13.6), vec2(-5.2, -13.76)));                  // the narrows
  float w = 0.018;
  return clamp((w + km * 0.5 - d) / max(km, 1e-3), 0.0, 1.0) * min(1.0, 2.0 * w / max(km, 1e-3)) * (1.0 - smoothstep(0.5, 1.6, km));
}

// piers and boat wakes on the water around the island
float waterDetail(vec2 ll, float km) {
  if (km > 0.4) return 0.0;
  vec2 g = cityXY(ll);
  float fade = 1.0 - smoothstep(0.15, 0.4, km);
  vec2 cell = floor(g / vec2(0.7, 1.1));
  vec3 h = hash32(cell + 5.0);
  if (h.z < 0.8) return 0.0;
  vec2 q = g - (cell + 0.2 + 0.6 * h.xy) * vec2(0.7, 1.1);
  q = rot((hash12(cell) - 0.5) * 1.2) * q;
  float len = 0.28 + 0.3 * h.x;
  float wake = smoothstep(0.012 + 0.04 * saturate(-q.y / len), 0.0, abs(q.x)) * step(q.y, 0.0) * saturate(1.0 + q.y / len);
  float hull = smoothstep(0.02, 0.008, length(q * vec2(2.2, 1.0)));
  return (wake * 0.45 + hull) * fade;
}

vec3 landColour(vec3 n, vec2 ll, float km) {
  float n1 = fbm3(n * 55.0, 5), n2 = fbm3(n * 230.0 + 3.0, 4);
  vec3 c = mix(vec3(0.052, 0.066, 0.030), vec3(0.125, 0.095, 0.048), smoothstep(0.35, 0.65, n1));
  c *= 0.75 + 0.55 * n2;
  // the dry west, the Spanish plateau, the Sahara, the Amazon
  c = mix(c, vec3(0.22, 0.14, 0.072) * (0.75 + 0.5 * n2), boxW(ll + vec2(0.0, (n1 - 0.5) * 8.0), vec4(24.0, 46.0, -118.0, -98.0), 4.0));
  c = mix(c, vec3(0.20, 0.135, 0.065) * (0.8 + 0.4 * n1), boxW(ll, vec4(36.5, 42.0, -7.0, -0.5), 2.0) * 0.65);
  c = mix(c, vec3(0.43, 0.27, 0.13) * (0.8 + 0.4 * n1) * (0.9 + 0.2 * n2), boxW(ll + vec2((n1 - 0.5) * 9.0, 0.0), vec4(16.0, 31.5, -17.0, 40.0), 2.5));
  c = mix(c, vec3(0.018, 0.050, 0.016) * (0.7 + 0.7 * n2), boxW(ll + vec2((n1 - 0.5) * 10.0), vec4(-20.0, 8.0, -80.0, -45.0), 4.0));
  // December snow: patchy over Canada, solid in the far north and on Greenland
  float snow = smoothstep(43.0, 62.0, ll.x + (n1 - 0.5) * 22.0 + (n2 - 0.5) * 8.0) * (1.0 - boxW(ll, vec4(40.0, 60.0, -12.0, 12.0), 4.0) * 0.9);
  snow = max(snow, boxW(ll, vec4(60.0, 85.0, -56.0, -18.0), 2.0));
  // mountain chains: Pyrenees, Cantabrians, Alps, Atlas, Rockies
  float ridge = 1.0 - abs(2.0 * fbm3(n * 420.0, 4) - 1.0);
  float mtn = max(boxW(ll, vec4(42.35, 43.0, -0.8, 2.3), 0.25), boxW(ll, vec4(42.85, 43.15, -7.0, -3.2), 0.2) * 0.6);
  mtn = max(mtn, boxW(ll, vec4(45.2, 47.2, 6.0, 13.5), 0.8));
  mtn = max(mtn, boxW(ll + vec2(-(ll.y + 4.0) * 0.45, 0.0), vec4(31.0, 33.0, -8.0, 4.0), 0.8));
  mtn = max(mtn, boxW(ll, vec4(32.0, 60.0, -122.0, -106.0), 5.0));
  c = mix(c, c * (0.45 + 1.1 * ridge * ridge), mtn);
  snow = max(snow, mtn * smoothstep(0.72, 0.95, ridge) * 0.85);
  // the folded Appalachians
  c *= 1.0 - 0.18 * boxW(ll, vec4(32.0, 45.0, -86.0, -73.0), 1.5) * smoothstep(0.55, 0.9, 1.0 - abs(2.0 * vnoise3(n * vec3(300.0, 700.0, 300.0)) - 1.0));
  c = mix(c, vec3(0.62, 0.66, 0.72) * (0.8 + 0.3 * n2), snow * (0.55 + 0.45 * smoothstep(0.3, 0.7, n2)));
  // farmland and woodland patchwork, river valleys
  if (km < 6.0) {
    vec3 q = n * 6371.0;
    float fade = 1.0 - smoothstep(2.0, 6.0, km);
    float f1 = vnoise3(q / 9.0), f2 = vnoise3(q / 3.1 + 7.0);
    c *= mix(1.0, 0.55 + 0.95 * f1 * (0.5 + f2), fade * (1.0 - snow));
    c = mix(c, vec3(0.20, 0.12, 0.055), fade * smoothstep(0.62, 0.8, f2) * 0.55 * (1.0 - snow));
    float river = 1.0 - abs(2.0 * fbm3(q / 70.0, 4) - 1.0);
    c = mix(c, vec3(0.012, 0.022, 0.040), smoothstep(1.0 - max(0.012, km * 0.012), 1.0, river) * fade * 0.8);
  }
  // streets and parkland while we are close enough to see the city
  if (km < 2.5) {
    float far = 1.0 - smoothstep(0.7, 2.5, km);
    vec2 g = cityXY(ll);
    float r0 = length((ll - vec2(40.73, -73.97)) * vec2(1.0, 0.76));
    float sprawl = vnoise(g / 6.0) * 0.6 + vnoise(g / 2.1) * 0.4;
    float urban = (1.0 - smoothstep(0.12, 0.75, r0 - 0.1 + (n2 - 0.5) * 0.3)) * smoothstep(0.12, 0.42, sprawl + 0.45 * (1.0 - smoothstep(0.05, 0.25, r0)));
    // neighbourhoods each have their own grid and their own roofs
    vec3 nb = worley2(g / 2.3);
    vec2 gg = rot((nb.z - 0.5) * 1.6 * smoothstep(0.1, 0.16, r0)) * g;
    float grid = max(smoothstep(0.33, 0.5, abs(fract(gg.x / 0.274) - 0.5)), smoothstep(0.30, 0.5, abs(fract(gg.y / 0.08) - 0.5)) * smoothstep(0.06, 0.02, km));
    float roof = hash12(floor(gg / vec2(0.137, 0.08)));
    vec3 town = mix(vec3(0.115, 0.108, 0.105), vec3(0.34, 0.30, 0.25), roof * roof) * (0.7 + 0.6 * vnoise(gg * 30.0));
    town = mix(town, vec3(0.23, 0.105, 0.065), step(0.78, hash12(floor(gg / vec2(0.137, 0.08)) + 9.0)) * 0.6);
    // street trees and back gardens, bare but for the evergreens
    town = mix(town, vec3(0.060, 0.062, 0.036) * (0.7 + 0.6 * vnoise(g * 9.0)), smoothstep(0.42, 0.7, vnoise(g / 0.23 + 21.0)) * smoothstep(0.07, 0.16, r0) * 0.8);
    town = mix(town, vec3(0.062, 0.072, 0.034), smoothstep(0.62, 0.78, vnoise(g / 0.55 + 3.0)) * smoothstep(0.08, 0.2, r0));
    town = mix(town, town * vec3(1.3, 1.25, 1.2), smoothstep(0.55, 0.8, vnoise(g / 1.3 + 11.0)));
    town = mix(town, vec3(0.055, 0.05, 0.058), grid * (1.0 - smoothstep(0.08, 0.5, km)) * 0.85);
    // low sun catching glass and metal
    town += vec3(1.6, 1.0, 0.5) * step(0.965, hash12(floor(gg / 0.09) + 3.0)) * smoothstep(0.9, 0.15, km) * 0.35;
    // towers stand up in the low sun and throw long shadows to the north-east
    if (km < 0.35) {
      vec2 sunG = rot(0.506) * vec2(-0.74, -0.67);
      float here = towerH(floor(g / 0.11));
      float shade = 0.0;
      for (int i = 1; i <= 6 + uZero; i++) {
        float d = 0.07 * float(i) + 0.02;
        vec2 s = g + sunG * d;
        float h = towerH(floor(s / 0.11));
        shade = max(shade, smoothstep(0.0, 0.015, h - here - d * 0.21) * step(abs(fract(s.x / 0.11) - 0.5), 0.34));
      }
      float f = 1.0 - smoothstep(0.1, 0.35, km);
      town = mix(town, town * vec3(1.7, 1.45, 1.1) + 0.05, smoothstep(0.05, 0.18, here) * f);
      town *= 1.0 - 0.62 * shade * f;
    }
    town *= 0.68 + 0.5 * vnoise(g / 3.4 + 31.0) + 0.22 * vnoise(g / 0.9 + 5.0);
    // parks, cemeteries and marsh
    town = mix(town, vec3(0.070, 0.058, 0.028) * (0.6 + 0.8 * vnoise(g * 6.0)), smoothstep(0.66, 0.74, vnoise(g / 2.7 + 57.0) * 0.7 + vnoise(g / 0.8) * 0.3) * smoothstep(0.07, 0.16, r0));
    c = mix(c, town, urban * far);
    // highways
    vec3 hw = worley2(g / 7.5 + vec2(fbm(g / 5.0, 3), fbm(g / 5.0 + 9.0, 3)) * 0.8);
    float road = (1.0 - smoothstep(0.0, max(0.02, km * 0.16), hw.y)) * far;
    c = mix(c, vec3(0.30, 0.22, 0.17), road * 0.55 * smoothstep(0.05, 0.2, urban + 0.15));
    // JFK, LaGuardia, Newark: pale aprons and long crossed runways
    for (int a = uZero; a < 3; a++) {
      vec2 at = a == 0 ? cityXY(vec2(40.645, -73.785)) : (a == 1 ? cityXY(vec2(40.775, -73.874)) : cityXY(vec2(40.690, -74.172)));
      vec2 d = g - at;
      float field = 1.0 - smoothstep(0.7, 1.0, length(d / (a == 0 ? vec2(2.8, 2.2) : vec2(1.4, 1.9))) + 0.25 * (vnoise(g * 1.7) - 0.5));
      if (field <= 0.0) continue;
      c = mix(c, vec3(0.115, 0.095, 0.058) * (0.8 + 0.4 * vnoise(g * 4.0)), field * far);
      float L = a == 0 ? 2.1 : 1.2;
      vec2 e = rot(float(a) * 0.9 + 0.3) * d;
      float rw = min(segKm(e, vec2(-L, 0.55 * L), vec2(0.7 * L, 0.55 * L)), min(segKm(e, vec2(-0.6 * L, -0.5 * L), vec2(L, -0.5 * L)), segKm(e, vec2(0.35 * L, -0.35 * L), vec2(0.8 * L, 0.45 * L))));
      c = mix(c, vec3(0.17, 0.158, 0.146), (1.0 - smoothstep(0.025, 0.025 + km, rw)) * min(1.0, 0.06 / max(km, 0.025)) * far);
      c = mix(c, vec3(0.22, 0.205, 0.19) * (0.6 + 0.8 * vnoise(g * 13.0)), (1.0 - smoothstep(0.15, 0.35, length(e * vec2(0.7, 1.4)) - 0.2 * vnoise(g * 5.0))) * 0.7 * far);
    }
    vec2 pk = g - vec2(0.05, 6.1);
    if (abs(pk.x - 0.45) < 0.42 && abs(pk.y) < 2.0) c = mix(c, vec3(0.085, 0.058, 0.026) * (0.55 + 0.9 * vnoise(g * 14.0)), far);
  }
  return c;
}

// cloud cover, with one winter low turning over the mid-Atlantic
float clouds(vec3 n, vec2 ll, float km) {
  vec3 eye = normalize(vec3(-0.3620, 0.7880, 0.4982));   // 52 N, 36 W
  float d = acos(clamp(dot(n, eye), -1.0, 1.0));
  float a = 2.6 * exp(-d * d * 18.0) + 0.5 * exp(-d * 4.0);
  vec3 p = n * cos(a) + cross(eye, n) * sin(a) + eye * dot(eye, n) * (1.0 - cos(a));
  vec3 w = vec3(fbm3(p * 4.0, 4), fbm3(p * 4.0 + 11.0, 4), fbm3(p * 4.0 + 23.0, 4)) - 0.5;
  float c = fbm3(p * vec3(7.0, 11.0, 7.0) + w * 2.4, 6);
  float fine = fbm3(p * 55.0 + w * 9.0, 5);
  float cover = smoothstep(0.50, 0.72, c + (fine - 0.5) * 0.42);
  cover = max(cover, exp(-d * d * 55.0) * smoothstep(0.3, 0.75, fine + 0.15));
  // its cold front trails away to the south-west
  float front = abs((ll.x - 42.0) - (ll.y + 40.0) * 0.8 + w.x * 22.0);
  cover = max(cover, smoothstep(4.5, 0.0, front) * boxW(ll, vec4(26.0, 52.0, -58.0, -28.0), 6.0) * smoothstep(0.32, 0.7, fine));
  // keep both ends of the route clear
  cover *= smoothstep(0.03, 0.16, distance(n, vec3(-0.7283, 0.6525, 0.2090)));
  cover *= smoothstep(0.02, 0.10, distance(n, vec3(-0.0373, 0.6858, 0.7268)));
  return cover * (km < 2.0 ? smoothstep(0.3, 2.0, km) : 1.0);
}

// scattered fair-weather cumulus a couple of kilometres up
float puffs(vec3 n, float km) {
  float w = smoothstep(0.018, 0.07, km) * (1.0 - smoothstep(0.7, 2.6, km));
  if (w <= 0.0) return 0.0;
  // turned off the noise lattice, torn by the wind and drawn out into streets
  const mat3 R = mat3(0.36, 0.48, -0.8, -0.8, 0.60, 0.0, 0.48, 0.64, 0.60);
  vec3 q = R * (n * 6371.0 / 11.0);
  float field = smoothstep(0.43, 0.68, fbm3(q / 8.0 + 3.0, 4));
  vec3 warp = vec3(fbm3(q * 0.6, 4), fbm3(q * 0.6 + 19.0, 4), fbm3(q * 0.6 + 41.0, 4)) - 0.5;
  vec3 s = q * vec3(1.1, 0.5, 1.1) + warp * 4.0;
  float b = fbm3(s, 5) + (fbm3(R * q * 5.0 + 5.0, 4) - 0.5) * 0.42 + (field - 0.6) * 0.12;
  float clear = smoothstep(0.003, 0.016, distance(n, vec3(-0.7283, 0.6525, 0.2090)));
  return smoothstep(0.52, 0.84, b) * smoothstep(0.0, 0.5, field) * w * clear * 0.92;
}

vec3 sunTint(float mu) {
  // reddened and weakened by the long path near the terminator
  return mix(vec3(1.0, 0.47, 0.12), vec3(1.0, 0.96, 0.86), smoothstep(0.0, 0.30, mu)) * smoothstep(-0.07, 0.1, mu);
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  vec3 col = vec3(0.0);
  float dist = 60000.0;
  vec2 hs = iSphere(ro, rd, vec3(0.0), RE);
  bool hit = hs.x < hs.y && hs.x > 0.0;
  float camAlt = length(ro) - RE;
  if (hit) {
    dist = hs.x;
    vec3 p = ro + rd * hs.x;
    vec3 n = normalize(p);
    vec2 ll = latlon(n);
    float mu = dot(n, uSunDir);
    float km = pxAt(hs.x) / max(dot(n, -rd), 0.18);
    vec2 m = mapAt(n, ll, km);
    vec3 sunE = sunTint(mu) * 3.3;
    float skyAmb = smoothstep(-0.2, 0.25, mu);
    // ocean, with the sun's glint broken up by wind
    float depthN = fbm3(n * 9.0, 4);
    vec3 sea = mix(vec3(0.004, 0.015, 0.038), vec3(0.006, 0.026, 0.056), depthN);
    sea = mix(sea, vec3(0.012, 0.060, 0.072), smoothstep(0.02, 0.4, m.x) * 0.7);
    vec3 H = normalize(uSunDir - rd);
    float rough = 0.13 + 0.09 * fbm3(n * 40.0, 4);
    float glint = D_GGX(saturate(dot(n, H)), rough) * 0.02 / max(dot(n, -rd) * 2.0, 0.4);
    vec3 ocean = sea * (sunE * max(mu, 0.0) + vec3(0.10, 0.16, 0.30) * skyAmb) + sunE * glint * saturate(mu * 4.0);
    if (ll.x > 56.0) {
      float ice = smoothstep(66.0, 76.0, ll.x + (fbm3(n * 60.0, 5) - 0.5) * 24.0);
      ice = max(ice, boxW(ll, vec4(55.0, 66.0, -95.0, -77.0), 3.0) * smoothstep(0.42, 0.6, fbm3(n * 90.0, 4)));
      ocean = mix(ocean, vec3(0.40, 0.46, 0.55) * (0.6 + 0.6 * fbm3(n * 260.0, 4)) * (sunE * max(mu, 0.0) / 2.2 + vec3(0.10, 0.15, 0.27) * skyAmb * 0.5 + vec3(0.010, 0.016, 0.032)), ice);
    }
    if (km < 1.6) {
      ocean *= 0.82 + 0.36 * fbm3(n * vec3(2200.0, 5200.0, 2200.0), 3);
      ocean += waterDetail(ll, km) * sunE * 0.05;
      float near_ny = 1.0 - smoothstep(0.1, 0.7, length((ll - vec2(40.62, -74.02)) * vec2(1.0, 0.76)));
      ocean = mix(ocean, ocean * vec3(1.25, 1.12, 0.8) + vec3(0.004, 0.008, 0.004), near_ny);
      vec2 w = cityXY(ll);
      float slick = fbm(w * vec2(0.55, 1.6) + 2.0 * vec2(fbm(w * 0.3, 3), fbm(w * 0.3 + 7.0, 3)), 4);
      ocean *= 0.7 + 0.62 * slick;
      float path_ = pow(saturate(dot(reflect(rd, n), uSunDir)), 9.0);
      ocean += sunE * path_ * (0.012 + 0.05 * smoothstep(0.52, 0.75, slick)) * (1.0 - smoothstep(0.6, 1.6, km));
    }
    vec3 land = vec3(0.0);
    if (m.x > 0.001) {
      vec3 lc = landColour(n, ll, km);
      land = lc * (sunE * max(mu, 0.0) / 1.7 + vec3(0.09, 0.12, 0.19) * skyAmb * 0.55 + vec3(0.030, 0.045, 0.085));
      land += vec3(0.0016, 0.0028, 0.0065);
    }
    col = mix(ocean + vec3(0.0006, 0.0013, 0.0036), land, m.x);
    if (km < 1.6) {
      float br = bridges(ll, km);
      col = mix(col, vec3(0.34, 0.24, 0.17) * (sunE * max(mu, 0.0) / 1.7 + 0.06), br);
    }
    // towns after dark
    float night = smoothstep(0.03, -0.10, mu);
    float spark = 0.55 + 0.9 * vnoise3(n * 1900.0) * smoothstep(60.0, 8.0, km) + 0.45 * vnoise3(n * 520.0);
    vec3 city = vec3(1.0, 0.60, 0.24) * pow(m.y, 1.15) * spark * 4.2 * night * smoothstep(0.1, 0.6, m.x + 0.15);

    // clouds, and the shadows they lay on the surface
    float cs = clouds(normalize(n * RE + uSunDir * 9.0), ll, km);
    col *= 1.0 - 0.42 * cs * saturate(mu * 3.0);
    float c = clouds(n, ll, km);
    vec3 lit = sunTint(mu + 0.035) * 2.6 * saturate(mu * 0.8 + 0.22) + vec3(0.09, 0.14, 0.26) * skyAmb + vec3(0.0075, 0.0105, 0.019);
    col = mix(col, vec3(0.72, 0.74, 0.78) * lit * (0.72 + 0.4 * fbm3(n * 190.0, 4)), c * 0.93);
    col += city * (1.0 - c * 0.82);

    float pk = km < 4.0 ? puffs(n, km) : 0.0;
    if (km < 4.0) {
      vec3 sh = normalize(n * RE + uSunDir * (1.8 / max(mu, 0.12)));
      col *= 1.0 - 0.5 * puffs(sh, km) * (1.0 - pk);
      float thick = puffs(normalize(n * RE + uSunDir * 0.7), km);
      vec3 pl = sunTint(mu + 0.05) * (1.5 - 0.9 * thick) + vec3(0.12, 0.18, 0.32) * skyAmb;
      col = mix(col, vec3(0.70, 0.72, 0.76) * pl, pk * 0.92);
    }

    // air between us and the ground
    float path = 1.0 / max(dot(n, -rd) + 0.12, 0.12);
    float altK = saturate(camAlt / 90.0);
    float f = (1.0 - exp(-path * 0.075)) * altK;
    vec3 air = vec3(0.17, 0.34, 0.78) * smoothstep(-0.12, 0.35, mu) + vec3(0.9, 0.34, 0.12) * exp(-pow((mu - 0.01) / 0.075, 2.0)) * 0.32;
    col = mix(col, air + vec3(0.006, 0.014, 0.036), f);
    // low-altitude haze, still golden over the city
    float lowHaze = (1.0 - exp(-hs.x / 420.0)) * (1.0 - altK);
    col = mix(col, vec3(0.38, 0.37, 0.40), lowHaze * 0.42);
  }
  // the thin blue limb
  float tc = max(-dot(ro, rd), 0.0);
  vec3 near_ = ro + rd * tc;
  float h = length(near_) - RE;
  if (!hit && h < 260.0) {
    vec3 n = normalize(near_);
    float mu = dot(n, uSunDir);
    float d = exp(-max(h, 0.0) / 52.0);
    vec3 air = vec3(0.20, 0.42, 1.0) * smoothstep(-0.14, 0.3, mu) + vec3(1.0, 0.36, 0.10) * exp(-pow((mu + 0.02) / 0.07, 2.0)) * 0.55;
    col += air * d * d * 1.15 + vec3(0.008, 0.017, 0.042) * d;
  }
  if (!hit) {
    // a sparse field of stars
    vec3 g = rd * 420.0;
    vec3 id = floor(g);
    vec3 s = hash33(id);
    if (s.x > 0.993) {
      float r = length(fract(g) - 0.5 - (s - 0.5) * 0.4);
      col += mix(vec3(0.8, 0.86, 1.0), vec3(1.0, 0.9, 0.75), s.y) * smoothstep(0.16, 0.02, r) * s.z * s.z * 0.35;
    }
    if (camAlt < 80.0) col = mix(vec3(0.62, 0.52, 0.50), vec3(0.08, 0.15, 0.33), saturate(dot(rd, normalize(ro)) * 3.0));
  }
  return vec4(col, dist);
}
