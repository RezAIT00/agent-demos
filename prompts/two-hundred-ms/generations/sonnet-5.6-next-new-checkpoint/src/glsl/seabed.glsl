// The floor of the Atlantic, units metres. The cable runs along -z; s = -z is distance along the film's path:
// continental slope (s 0..27), abyssal plain (s 30..68), Mid-Atlantic Ridge and its rift (s 70..115).
// Distances between the zones are compressed: the film cannot show three thousand kilometres of mud.
uniform float uHead;       // s position of our light on the cable
uniform float uHeadGain;
uniform vec3 uLamp;        // lamp position
uniform vec3 uLampDir;
uniform float uLampPow;
uniform vec3 uFish;        // grenadier position
uniform vec3 uWhale;       // whale centre
uniform float uSwim;
uniform float uLow;        // 1 while still down at the cable we just cut open
uniform float uFill;       // second lamp, high and off to one side
uniform float uUp;         // looking up at the whale

const vec3 AMB = vec3(1.0, 0.50, 0.13);
const float REPEATER_S = 50.0;
const vec3 FILL = vec3(-0.5185, 0.8231, 0.2305);

float baseY(float s) {
  float e = (s - 101.0) / 6.5;
  return -14.0 * smoothstep(0.0, 31.0, s) + 11.0 * smoothstep(68.0, 92.0, s) - 4.2 * exp(-e * e);
}
float cableX(float s) { return (0.32 * sin(s * 0.07) + 0.17 * sin(s * 0.23 + 1.0) - 0.17 * sin(1.0)) * smoothstep(0.1, 2.5, s); }

float ridged(vec2 p) {
  float a = 0.0, w = 0.55;
  for (int i = uZero; i < 4; i++) {
    float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
    a += n * n * w;
    p = p * 2.07 + vec2(3.1, 1.7);
    w *= 0.48;
  }
  return a;
}

// lobes of pillow basalt: overlapping rounded mounds
float pillows(vec2 p) {
  float h = 0.0;
  for (int k = uZero; k < 2; k++) {
    float sc = k == 0 ? 1.0 : 2.3;
    vec2 q = p * sc / 1.5 + float(k) * 17.3;
    vec2 i = floor(q), f = fract(q);
    float best = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec3 r = hash32(i + g);
      vec2 d = g + 0.15 + 0.7 * r.xy - f;
      float ang = r.z * 6.28;
      d = vec2(cos(ang) * d.x + sin(ang) * d.y, (-sin(ang) * d.x + cos(ang) * d.y) * 1.7);
      float rad = 0.55 + 0.5 * r.x;
      float v = 1.0 - dot(d, d) / (rad * rad);
      if (v > 0.0) best = max(best, sqrt(v) * (0.35 + 0.65 * r.y));
    }
    h += best * (k == 0 ? 0.62 : 0.24);
  }
  return h;
}

// where the lens sits right down on the sediment: at the start and on its way back into the cable
float nearness(float s, float d) { return max(1.0 - smoothstep(0.35, 1.6, abs(s)), smoothstep(98.0, 101.0, s) * (1.0 - smoothstep(0.3, 1.2, d))); }

// manganese nodules: lumpy, half buried, never two alike
float nodule(vec2 p) {
  vec2 g = p / 0.27 + 0.35 * vec2(vnoise(p * 1.9), vnoise(p * 1.9 + 7.0));
  vec3 r = hash32(floor(g) + 11.0);
  if (r.z < 0.8) return 0.0;
  float rad = 0.07 + 0.19 * fract(r.z * 37.0);
  vec2 q = fract(g) - 0.3 - 0.4 * r.xy;
  q *= vec2(1.0, 1.0 + 0.6 * fract(r.x * 13.0));
  float v = 1.0 - dot(q, q) / (rad * rad) + 0.9 * (vnoise(p * 31.0) - 0.5);
  return v > 0.0 ? sqrt(v) * rad * 0.115 * (0.7 + 0.6 * vnoise(p * 55.0)) : 0.0;
}

// stones weathered out of the slope and dropped from old ice: angular, half buried
float stones(vec2 p) {
  vec2 g = p / 0.8 + 0.3 * vec2(vnoise(p * 1.1), vnoise(p * 1.1 + 5.0));
  vec3 r = hash32(floor(g) + 23.0);
  if (r.z < 0.52) return 0.0;
  float f = fract(r.z * 17.0);
  float rad = 0.045 + 0.2 * f * f;
  vec2 q = fract(g) - 0.3 - 0.4 * r.xy;
  float ang = r.x * 40.0;
  q = vec2(cos(ang) * q.x + sin(ang) * q.y, (cos(ang) * q.y - sin(ang) * q.x) * (1.2 + 0.7 * r.y));
  float v = 1.0 - dot(q, q) / (rad * rad) + 0.8 * (vnoise(p * 10.0) - 0.5) + 0.4 * (vnoise(p * 27.0) - 0.5);
  return v > 0.0 ? sqrt(min(v, 1.0)) * rad * (0.3 + 0.35 * r.y) : 0.0;
}

// the mounds that worms and shrimp push up, each with its mouth
float burrows(vec2 p) {
  vec2 g = p / 0.55 + 11.0;
  vec3 r = hash32(floor(g) + 41.0);
  if (r.z < 0.58) return 0.0;
  float rr = length(fract(g) - 0.3 - 0.4 * r.xy) * 0.55;
  return (0.018 + 0.03 * fract(r.z * 13.0)) * exp(-rr * rr / 0.0045) - 0.045 * smoothstep(0.024, 0.008, rr);
}

// a brittle star lying on the mud: a small disc and five restless arms. Returns coverage.
float brittleStar(vec2 p) {
  vec2 g = p / 1.15 + 3.0;
  vec3 r = hash32(floor(g) + 77.0);
  if (r.z < 0.55) return 0.0;
  vec2 q = (fract(g) - 0.25 - 0.5 * r.xy) * 1.15;
  float rr = length(q), size = 0.075 + 0.07 * fract(r.z * 29.0);
  if (rr > size) return 0.0;
  float a = atan(q.y, q.x) + r.x * 6.3 + 0.55 * sin(rr * 55.0 + r.y * 20.0) * smoothstep(0.015, 0.07, rr);
  float arm = abs(sin(a * 2.5)) / 2.5 * rr;                       // metres from the nearest arm
  float w = 0.0058 * (1.0 - rr / size) + 0.0012;
  return max(smoothstep(w, w * 0.5, arm), smoothstep(0.019, 0.015, rr));
}

float ground(vec2 p, int lod) {
  float s = -p.y;
  float d = abs(p.x - cableX(s));
  float corr = smoothstep(0.25, 4.0, d);
  float h = baseY(s);
  float slopeW = 1.0 - smoothstep(23.0, 34.0, s);
  float ridgeW = smoothstep(66.0, 80.0, s);
  float abyssW = max(0.0, 1.0 - slopeW - ridgeW);
  if (slopeW > 0.0) h += slopeW * (corr * (ridged(p * vec2(0.11, 0.045)) * 5.5 - 2.6) + 0.55 * fbm(p * 0.45, 4) * smoothstep(0.1, 1.5, d) + 0.05 * vnoise(p * 3.0) * smoothstep(0.2, 1.5, abs(s)));
  if (abyssW > 0.0) {
    h += abyssW * (corr * (fbm(p * 0.07 + 5.0, 4) * 1.7 - 0.8) + 0.025 * sin(p.x * 5.5 + vnoise(p * 0.7) * 6.0) * smoothstep(0.15, 0.8, d) + 0.035 * fbm(p * 2.2, 3));
    if (lod > 0 && d > 0.2) { float nd = nodule(p); if (nd > 0.0) h += abyssW * nd; }
  }
  if (ridgeW > 0.0) {
    float er = (s - 102.5) / 7.0;
    float floorW = exp(-er * er) * (1.0 - smoothstep(3.5, 7.0, d));
    h += ridgeW * (corr * (ridged(p * 0.06 + 9.0) * 8.0 - 3.0) * (1.0 - 0.85 * floorW) + 1.25 * pillows(p * 1.15) * (0.25 + 0.75 * smoothstep(0.15, 1.6, d)) * (1.0 - 0.55 * floorW));
    if (lod > 0) h += ridgeW * 0.07 * ridged(p * 1.9);
  }
  if (ridgeW < 1.0 && lod >= 0) {
    // clear of the cable, which was laid and has settled
    float open = smoothstep(0.16, 0.55, d) * smoothstep(0.4, 1.8, abs(s));
    if (open > 0.0) {
      h += open * (1.0 - ridgeW) * burrows(p);
      if (slopeW > 0.0) h += open * slopeW * (stones(p) + 0.45 * stones(p * 2.7 + 13.0));
    }
  }
  if (s > 97.0) h = mix(h, baseY(s), smoothstep(97.0, 100.0, s) * (1.0 - smoothstep(0.08, 0.9, d)));
  float nearW = nearness(s, d);
  if (nearW > 0.0) h += nearW * (s > 50.0 ? 0.03 * fbm(p * 9.0, 3) - 0.015 : 0.0);
  if (nearW > 0.0) h += nearW * (fbm(p * 60.0, 4) * 0.005 + 0.0005 * vnoise(p * 450.0) - 0.0015 + (lod > 0 ? 0.00012 * vnoise(p * 2100.0) : 0.0));
  if (lod > 0) h += (0.012 * vnoise(p * 11.0) + 0.002 * fbm(p * 47.0, 2)) * (1.0 - nearW);
  return h;
}

// the axis of the cable: 12 mm above the floor, but straight and level where we first meet it
// g is the floor height under the cable at s
float cableY(float s, float g) {
  float y = mix(g + 0.012, 0.012, 1.0 - smoothstep(0.35, 1.6, abs(s)));
  // the repeater is far thicker than the cable: it lies on the floor and the cable climbs into both ends
  y += 0.16 * (1.0 - smoothstep(1.3, 3.2, abs(s - REPEATER_S)));
  return mix(y, baseY(s) + 0.012, smoothstep(97.0, 100.0, s));
}
vec3 gRep;            // middle of the repeater
vec3 gHead;           // our light
vec3 gVent[3];        // foot of each chimney

// ---------------------------------------------------------------- objects
float sdRepeater(vec3 p) {
  vec3 q = p - gRep;
  float r = length(q.xy);
  float body = max(r - 0.17, abs(q.z) - 0.62);
  float flange = max(r - 0.2, abs(abs(q.z) - 0.5) - 0.035);
  float cone = max(r - mix(0.17, 0.03, saturate((abs(q.z) - 0.62) / 0.75)), abs(abs(q.z) - 1.0) - 0.38);
  // bend limiter collars
  cone -= 0.008 * smoothstep(-0.35, 0.35, sin(abs(q.z) / 0.09 * TAU)) * smoothstep(0.68, 0.76, abs(q.z));
  cone *= 0.8;
  float d = min(min(body, flange), cone) - 0.006;
  // a window cut into the housing to show the amplifier
  float cut = max(abs(q.z) - 0.34, max(-q.x - 1.0, 0.02 - q.x * 0.55 - q.y * 0.83));
  d = max(d, -max(cut, r - 0.3));
  return d;
}
float sdAmp(vec3 p) {
  vec3 q = p - gRep;
  // coil of erbium-doped fibre on a drum, wound along the axis
  float r = length(q.xy);
  float drum = max(r - 0.095, abs(q.z) - 0.33);
  float a = atan(q.y, q.x);
  float turn = (fract(q.z / 0.016 - a / TAU) - 0.5) * 0.016;
  float coil = max(length(vec2(r - 0.108, turn)) - 0.0032, abs(q.z) - 0.2);
  return min(drum, coil);
}

float sdTri2(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 p0 = v0 - e0 * saturate(dot(v0, e0) / dot(e0, e0)), p1 = v1 - e1 * saturate(dot(v1, e1) / dot(e1, e1)), p2 = v2 - e2 * saturate(dot(v2, e2) / dot(e2, e2));
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(p0, p0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(p1, p1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(p2, p2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
// a grenadier: heavy head, very large eyes, a body thinning to a whip. It swims toward +x.
vec3 fishSpace(vec3 p) {
  vec3 q = (p - uFish) / 1.35;
  float u = max(-q.x, 0.0);
  q.z -= sin(u * 7.0 - uSwim * 4.2) * 0.075 * smoothstep(0.05, 0.65, u);
  q.y += 0.03 * u * u;
  return q;
}
float sdFish(vec3 p) {
  vec3 q = fishSpace(p);
  float thin = max(0.0018, length(p - uRo) * 0.0006);
  float head = sdEllipsoid(q - vec3(0.012, 0.008, 0.0), vec3(0.122, 0.09, 0.064));
  float snout = sdTaper(q, vec3(0.06, 0.022, 0.0), vec3(0.182, 0.016, 0.0), 0.052, 0.012);
  float d = smin(head, snout, 0.035);
  float body = sdTaper(q, vec3(-0.03, 0.006, 0.0), vec3(-0.3, 0.0, 0.0), 0.08, 0.04);
  float tail = sdTaper(q, vec3(-0.3, 0.0, 0.0), vec3(-0.76, -0.012, 0.0), 0.04, 0.0035);
  d = smin(d, min(body, tail), 0.05);
  d = max(d, -max(sdRRect(vec2(q.x - 0.122, q.y + 0.034 - (q.x - 0.12) * 0.2), vec2(0.058, 0.0035), 0.003), abs(q.z) - 0.07));
  d = min(d, sdSphere(vec3(q.x - 0.068, q.y - 0.028, abs(q.z) - 0.04), 0.03));
  d = min(d, sdCapsule(q, vec3(0.108, -0.048, 0.0), vec3(0.1, -0.096, 0.0), 0.0025));
  // tall first dorsal, then a long low fringe above and below that runs out with the tail
  float fins = sdTri2(q.xy, vec2(-0.015, 0.07), vec2(-0.115, 0.06), vec2(-0.12, 0.215));
  float rr = mix(0.078, 0.004, saturate((-q.x - 0.03) / 0.73));
  float fringe = max(abs(q.y + 0.03 * 0.0) - rr - 0.034 * saturate(1.0 - (-q.x - 0.15) / 0.75), max(q.x + 0.15, -0.77 - q.x));
  fins = min(fins, fringe);
  d = min(d, max(fins, abs(q.z) - thin));
  vec3 f = vec3(q.x, q.y, abs(q.z) - 0.062 - max(-0.02 - q.x, 0.0) * 0.45);
  float pec = max(sdTri2(f.xy, vec2(-0.02, 0.012), vec2(-0.025, -0.022), vec2(-0.14, -0.04)), abs(f.z) - thin);
  return min(d, pec) * 1.35;
}

float sdWhale(vec3 p) {
  vec3 q = p - uWhale;
  // sperm whale, 16 m, heading +x: a great square head and a thin tail stock
  float beat = sin(uSwim * 1.3) * smoothstep(0.0, -7.0, q.x) * 0.6;
  q.y -= beat;
  float head = sdRBox(q - vec3(4.6, 0.15, 0.0), vec3(3.3, 1.25, 0.95), 0.9);
  float body = sdTaper(q, vec3(2.0, 0.0, 0.0), vec3(-2.6, 0.0, 0.0), 1.65, 1.25);
  float tail = sdTaper(q, vec3(-2.4, 0.0, 0.0), vec3(-7.4, 0.2, 0.0), 1.3, 0.22);
  float d = smin(smin(head, body, 1.2), tail, 0.8);
  float jaw = sdTaper(q, vec3(2.6, -1.15, 0.0), vec3(6.6, -1.35, 0.0), 0.36, 0.1);
  d = smin(d, jaw, 0.15);
  vec3 f = q - vec3(-7.9, 0.25, 0.0);
  float fluke = max(abs(f.y) - 0.09, max(abs(f.z) - 2.1 + (f.x + 0.2) * 1.4, abs(f.x + abs(f.z) * 0.35) - 0.5 + abs(f.z) * 0.12));
  vec3 fl = vec3(q.x - 1.5, q.y + 1.15, abs(q.z) - 1.05);
  fl.yz = vec2(0.82 * fl.y - 0.57 * fl.z, 0.57 * fl.y + 0.82 * fl.z);
  fl.x += fl.z * 0.55;
  float flip = sdEllipsoid(fl - vec3(0.0, 0.0, 0.5), vec3(0.55, 0.13, 0.85));
  return min(smin(d, flip, 0.25), fluke);
}

// hydrothermal chimneys down in the rift, and their plumes
const vec4 VENTS[3] = vec4[3](vec4(-2.5, 99.5, 2.7, 0.36), vec4(2.2, 103.0, 3.3, 0.42), vec4(-3.1, 108.0, 2.2, 0.28));
float sdVent(vec3 p, int i) {
  vec4 v = VENTS[i];
  vec3 q = p - gVent[i];
  float u = saturate(q.y / v.z);
  float r = v.w * (1.25 - 0.8 * u) * (0.8 + 0.5 * vnoise3(q * 4.0 + float(i) * 7.0) + 0.18 * vnoise3(q * 13.0));
  return max(length(q.xz) - r, abs(q.y - v.z * 0.5) - v.z * 0.5) * 0.65;
}
// one entry point, so the compiler builds each shape only once
float objD(int id, vec3 p) {
  if (id == 2) return sdRepeater(p);
  if (id == 3) return sdAmp(p);
  if (id == 4) return sdFish(p);
  if (id == 5) return sdWhale(p);
  return sdVent(p, id - 6);
}
vec3 water(vec3 rd) {
  vec3 c = mix(vec3(0.0002, 0.0008, 0.0015), vec3(0.0006, 0.0027, 0.0052), saturate(rd.y + 0.35));
  if (uLow > 0.0) c = mix(c, mix(vec3(0.0009, 0.0026, 0.004), vec3(0.004, 0.012, 0.019), saturate(rd.y * 0.8 + 0.3)), uLow);
  // the last of the light, as the eye would imagine it, so the whale has something to pass across
  if (uUp > 0.0) c += vec3(0.0025, 0.017, 0.036) * uUp * smoothstep(0.0, 0.85, rd.y) * (0.65 + 0.7 * vnoise(rd.xz * 2.6 / (rd.y + 0.35)));
  return c;
}

vec3 lampE(vec3 p, out vec3 L, float t) {
  vec3 d = uLamp - p; float r = length(d); L = d / r;
  float cone = smoothstep(0.42, 0.93, dot(-L, uLampDir));
  float spill = 0.06;
  vec3 absorb = exp(-(r + t) * vec3(0.16, 0.045, 0.032));
  return vec3(1.0, 0.96, 0.9) * uLampPow * (cone + spill) * absorb / (r * r + 1.2);
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  // One loop puts every question to the floor and to the objects: where things stand, the march, the
  // normals and the shadow. The D3D compiler inlines ground() at each call, and ground() is large:
  // with one call site this shader compiles in a fraction of the time.
  float t = 0.01, m = -1.0;
  float tmax = 75.0;
  vec2 bRep, bFish, bWhale, bVent;
  bool useVent = false;
  int mask = 0;
  int N = uLive == 1 ? 110 : 190;
  vec3 nHit = vec3(0.0), nAcc = vec3(0.0);
  float cyHit = 0.0, shHit = 1.0;
  float d = 1e5, mm = 0.0, sst = 0.12;
  float h0 = 0.0, h1 = 0.0;
  int phase = 0, k = 0, steps = 0;
  for (int it = uZero; it < 2 * N + 40; it++) {
    vec3 pm = ro + rd * t;
    float s = -pm.z;
    float dx = pm.x - cableX(s);
    // 1. the floor
    vec2 q = pm.xz;
    int lod = 0;
    float sSet = 0.0, xSet = 0.0, e = max(0.00035, t * 0.0012);
    if (phase == 0) {
      sSet = k == 0 ? REPEATER_S : k == 1 ? uHead : VENTS[k - 2].y;
      xSet = cableX(sSet) + (k >= 2 ? VENTS[k - 2].x : 0.0);
      q = vec2(xSet, -sSet);
    } else if (phase == 1) lod = t < 12.0 ? 1 : 0;
    else if (phase == 2) q = vec2(cableX(s), pm.z);
    else if (phase == 3) { q = pm.xz + vec2(k == 1 ? e : 0.0, k == 2 ? e : 0.0); lod = 1; }
    else if (phase == 4) q = vec2(cableX(s), pm.z);
    else if (phase == 5) q = (pm + FILL * sst).xz;
    float gy = 0.0;
    if (phase != 6) gy = ground(q, lod);

    bool probeObjects = false;
    if (phase == 0) {
      if (k == 0) gRep = vec3(xSet, cableY(sSet, gy), -sSet);
      else if (k == 1) gHead = vec3(xSet, cableY(sSet, gy), -sSet);
      else gVent[k - 2] = vec3(xSet, gy - 0.4, -sSet);
      k++;
      if (k == 5) {
        // everything stands somewhere now: which shapes can this ray meet at all?
        bRep = iSphere(ro, rd, gRep, 1.6);
        bFish = iSphere(ro, rd, uFish + vec3(-0.4, 0.0, 0.0), 0.8);
        bWhale = iSphere(ro, rd, uWhale, 10.0);
        bVent = iSphere(ro, rd, vec3(cableX(103.5), baseY(103.5) + 2.0, -103.5), 7.5);
        useVent = bVent.x < bVent.y && bVent.y > 0.0 && uSwim > 30.5;
        if (bRep.x < bRep.y && bRep.y > 0.0) mask |= (1 << 2) | (1 << 3);
        if (bFish.x < bFish.y && bFish.y > 0.0) mask |= 1 << 4;
        if (bWhale.x < bWhale.y && bWhale.y > 0.0) mask |= 1 << 5;
        if (useVent) mask |= 7 << 6;
        phase = 1;
      }
    } else if (phase == 1) {
      float dg = pm.y - gy;
      d = dg * (dg > 1.0 ? 0.55 : 0.4);
      mm = 0.0;
      if (abs(dx) < 0.6) phase = 2;
      else { d = min(d, abs(dx) - 0.5); probeObjects = true; }
    } else if (phase == 2) {
      float dc = length(vec2(dx, pm.y - cableY(s, gy))) - max(0.0095, t * 0.00045);
      if (dc < d) { d = dc; mm = 1.0; }
      probeObjects = true;
    } else if (phase == 3) {
      if (k == 0) h0 = gy;
      else if (k == 1) h1 = gy;
      k++;
      if (k == 3) {
        nHit = normalize(vec3(h0 - h1, e, h0 - gy));
        if (uFill > 0.0) { phase = 5; k = 0; }
        else break;
      }
    } else if (phase == 4) {
      cyHit = cableY(s, gy);
      break;
    } else if (phase == 5) {
      float h = (pm + FILL * sst).y - gy;
      shHit = min(shHit, saturate(0.35 + 4.0 * h / sst));
      sst += max(0.16, h * 0.7);
      k++;
      if (shHit < 0.02 || sst > 8.0 || k >= 14) break;
    }

    // 2. the objects: during the march, and for the normal of whichever one was hit
    vec3 ev = 2.0 * vec3(float(((k + 3) >> 1) & 1), float((k >> 1) & 1), float(k & 1)) - 1.0;
    vec3 op = pm;
    int ask = probeObjects ? mask : 0;
    float od = d;
    if (phase == 6) {
      int id = int(m);
      float oe = id == 5 ? 0.03 : id >= 6 ? 0.01 : max(0.0012, t * 0.0004);
      op = pm + ev * oe;
      ask = 1 << id;
      od = 1e5;
    }
    if (ask != 0) for (int j = uZero + 2; j < 9; j++) {
      if ((ask & (1 << j)) == 0) continue;
      float a2 = objD(j, op);
      if (a2 < od) { od = a2; if (probeObjects) mm = float(j); }
    }
    if (phase == 6) {
      nAcc += ev * od;
      k++;
      if (k == 4) { nHit = normalize(nAcc); break; }
    } else if (probeObjects) {
      d = od;
      if (d < 0.0006 + t * 0.0005) {
        m = mm;
        k = 0;
        phase = m == 0.0 ? 3 : m == 1.0 ? 4 : 6;
      } else {
        t += max(d, 0.0015 + t * 0.0016);
        steps++;
        if (t > tmax || steps >= N) break;
        phase = 1;
      }
    }
  }

  vec3 col = water(rd);
  float depth = tmax;
  if (m >= 0.0) {
    vec3 p = ro + rd * t;
    depth = t;
    vec3 n;
    vec3 alb = vec3(0.1), F0 = vec3(0.03); float rough = 0.8, metal = 0.0;
    vec3 emis = vec3(0.0);
    float ao = 1.0;
    if (m == 0.0) {
      n = nHit;
      ao = saturate(0.42 + 0.6 * n.y);
      float s = -p.z;
      float ridgeW = smoothstep(68.0, 79.0, s);
      float slopeW = 1.0 - smoothstep(23.0, 34.0, s);
      float g = fbm(p.xz * 0.8, 5);
      float fine = vnoise(p.xz * 17.0);
      // pale ooze on the plain, brown mud and rock on the slope, black glassy basalt on the ridge
      vec3 ooze = mix(vec3(0.20, 0.17, 0.125), vec3(0.34, 0.29, 0.22), g) * (0.8 + 0.4 * fine);
      float trail = smoothstep(0.05, 0.0, abs(fbm(p.xz * 0.9 + 3.0, 3) - 0.5) - 0.008);
      ooze *= 1.0 - 0.35 * trail * step(0.5, vnoise(p.xz * 0.2));
      float nd = abs(p.x - cableX(s)) > 0.2 ? nodule(p.xz) : 0.0;
      if (nd > 0.0) ooze = mix(ooze, vec3(0.07, 0.052, 0.04) * (0.5 + 1.3 * vnoise(p.xz * 90.0)), smoothstep(0.0, 0.006, nd));
      // paler halo of scoured sediment, and shell grit
      ooze *= 1.0 + 0.5 * smoothstep(0.86, 0.95, vnoise(p.xz * 130.0));
      ooze *= 0.82 + 0.36 * vnoise(p.xz * 240.0);
      vec3 mud = mix(vec3(0.12, 0.095, 0.065), vec3(0.2, 0.17, 0.12), g) * (0.8 + 0.4 * fine);
      vec3 rock = vec3(0.078, 0.064, 0.05) * (0.6 + 0.9 * ridged(vec2(p.x + p.y * 2.0, p.z) * 1.3));
      mud = mix(rock, mud, smoothstep(0.72, 0.92, n.y));
      vec3 basalt = vec3(0.026, 0.024, 0.025) * (0.6 + 0.9 * vnoise(p.xz * 6.0));
      mud *= 0.8 + 0.4 * vnoise(p.xz * 240.0);
      float crack = smoothstep(0.62, 0.75, ridged(p.xz * 2.6));
      basalt *= 1.0 - 0.5 * crack;
      float dust = smoothstep(0.9, 0.99, n.y) * smoothstep(0.35, 0.65, fbm(p.xz * 0.5 + 7.0, 4));
      basalt = mix(basalt, ooze * 0.55, dust);
      // sulphide staining down in the rift
      float rift = exp(-pow((s - 101.0) / 5.0, 2.0));
      basalt = mix(basalt, vec3(0.28, 0.13, 0.03), rift * smoothstep(0.55, 0.78, fbm(p.xz * 1.1, 5)) * 0.8);
      // drifts of darker and paler sediment streaked down the slope
      mud *= 0.72 + 0.6 * smoothstep(0.25, 0.75, fbm(p.xz * vec2(0.9, 0.28) + 11.0, 4));
      if (slopeW > 0.0) {
        // clotted mud and gravel: dark lumps that still read when the floor streaks past
        float clot = smoothstep(0.4, 0.62, fbm(p.xz * 3.3 + 19.0, 4)) * smoothstep(0.03, 0.12, abs(p.x - cableX(s)));
        mud *= 1.0 - 0.58 * slopeW * clot;
        float grit = smoothstep(0.7, 0.8, vnoise(p.xz * 13.0 + 3.0)) * slopeW;
        mud = mix(mud, vec3(0.035, 0.03, 0.026), grit * 0.85);
        n = normalize(n + (vec3(vnoise(p.xz * 7.0), 0.5, vnoise(p.xz * 7.0 + 5.0)) - 0.5) * 0.55 * slopeW);
      }
      if (slopeW > 0.0) {
        float stone = max(stones(p.xz), stones(p.xz * 2.7 + 13.0));
        // dark rock, with sediment settled on whatever faces up
        vec3 sc = vec3(0.055, 0.047, 0.04) * (0.45 + 1.2 * ridged(p.xz * 11.0));
        sc = mix(sc, mud * 1.05, smoothstep(0.84, 0.97, n.y) * smoothstep(0.35, 0.7, vnoise(p.xz * 23.0)));
        mud = mix(mud, sc, smoothstep(0.0, 0.012, stone) * smoothstep(0.12, 0.4, abs(p.x - cableX(s))));
      }
      alb = mix(mix(ooze, mud, slopeW), basalt, ridgeW);
      if (ridgeW < 1.0) {
        // dark burrow mouths, and the life that grazes here
        float bur = burrows(p.xz);
        alb *= 1.0 - 0.7 * smoothstep(-0.004, -0.022, bur) * (1.0 - ridgeW);
        float star = brittleStar(p.xz) * step(0.2, abs(p.x - cableX(s))) * (1.0 - ridgeW) * step(0.6, abs(s));
        alb = mix(alb, vec3(0.42, 0.19, 0.11) * (0.6 + 0.8 * vnoise(p.xz * 170.0)), star);
      }
      rough = mix(0.85, mix(0.46, 0.85, dust), ridgeW);
      F0 = vec3(mix(0.025, 0.04, ridgeW));
      n = normalize(n + (vec3(vnoise(p.xz * 31.0), 0.5, vnoise(p.xz * 31.0 + 5.0)) - 0.5) * mix(0.28, 0.4, ridgeW) * saturate(1.6 - t * 0.17));
      if (slopeW > 0.0) {
        // current ripples, in patches
        float ph = dot(p.xz, vec2(0.93, 0.36)) * 41.0 + 8.0 * vnoise(p.xz * 1.6);
        float patchW = smoothstep(0.42, 0.68, vnoise(p.xz * 0.45 + 21.0)) * slopeW * saturate(1.7 - t * 0.19) * smoothstep(0.1, 0.4, abs(p.x - cableX(s)));
        n = normalize(n + vec3(0.93, 0.0, 0.36) * cos(ph) * 0.3 * patchW);
        n = normalize(n + (vec3(vnoise(p.xz * 110.0), 0.5, vnoise(p.xz * 110.0 + 9.0)) - 0.5) * 0.3 * slopeW * saturate(1.4 - t * 0.3));
      }
      // the same pale sediment the cable lay in a moment ago
      float nearW = nearness(s, abs(p.x - cableX(s)));
      ao = mix(ao, 0.85, nearW);
      // pillow lobes shade the creases between them
      if (ridgeW > 0.0) ao *= mix(1.0, 0.3 + 0.85 * saturate(pillows(p.xz * 1.15) * 1.5), ridgeW);
      if (nearW > 0.0) {
        float g2 = fbm(p.xz * 900.0, 5);
        vec3 o2 = mix(vec3(0.13, 0.11, 0.085), vec3(0.26, 0.22, 0.17), g2) * (0.75 + 0.5 * vnoise(p.xz * 7000.0));
        float tr = smoothstep(0.06, 0.0, abs(fbm(p.xz * 70.0 + 7.0, 3) - 0.5) * 2.0 - 0.02);
        alb = mix(alb, o2 * (1.0 - 0.4 * tr) * (s > 50.0 ? 0.5 : 1.0), nearW);
        n = normalize(n + (vec3(vnoise(p.xz * 5000.0), 0.5, vnoise(p.xz * 5000.0 + 3.0)) - 0.5) * 0.35 * nearW);
      }
    } else {
      if (m == 1.0) {
        float s = -p.z;
        // the jacket is round: its normal needs no extra floor lookups
        float cx = cableX(s);
        float cy = cyHit;
        n = normalize(vec3(p.x - cx, p.y - cy, 0.0));
        alb = vec3(0.009, 0.0095, 0.0105) * (0.8 + 0.5 * vnoise3(p * 3000.0)); rough = mix(0.28, 0.38, uLow); F0 = vec3(0.045);
        n = normalize(n + (vec3(vnoise3(p * 1700.0), vnoise3(p * 1700.0 + 3.0), vnoise3(p * 1700.0 + 9.0)) - 0.5) * 0.12 * saturate(1.5 - t * 2.0));
        // silt that has settled along the top of the jacket
        if (s > 60.0) {
          float silt = smoothstep(0.55, 0.75, fbm(vec2(p.x * 900.0, s * 260.0), 4)) * smoothstep(0.55, 0.95, n.y) + smoothstep(0.78, 0.84, vnoise(vec2(p.x * 2600.0, s * 2600.0))) * step(0.2, n.y);
          alb = mix(alb, vec3(0.2, 0.17, 0.13), saturate(silt)); rough = mix(rough, 0.85, saturate(silt));
        }
      } else {
        n = nHit;
      }
      if (m == 2.0) {
        // beryllium copper, dulled by years in cold water, between two moulded bend limiters
        vec3 q = p - gRep;
        float tarnish = fbm3(p * 7.0, 4);
        F0 = mix(vec3(0.46, 0.31, 0.18), vec3(0.17, 0.165, 0.13), smoothstep(0.4, 0.66, tarnish)) * (0.8 + 0.4 * vnoise3(p * 55.0));
        metal = 1.0; rough = 0.36 + 0.3 * tarnish; alb = vec3(0.0);
        // turning marks, a circle of bolts on each end flange, fine scratches
        n = normalize(n + vec3(0.0, 0.0, 1.0) * (vnoise(vec2(q.z * 700.0, 3.0)) - 0.5) * 0.14 * saturate(1.5 - t * 0.2));
        float bolt = length(vec2((fract(atan(q.y, q.x) / TAU * 16.0) - 0.5) * 0.078, abs(q.z) - 0.5));
        float onFlange = step(abs(abs(q.z) - 0.5), 0.04);
        F0 *= 1.0 - onFlange * (0.75 * smoothstep(0.024, 0.017, bolt) - 0.6 * smoothstep(0.012, 0.007, bolt));
        F0 *= 1.0 - 0.7 * smoothstep(0.006, 0.0, abs(abs(q.z) - 0.37));
        float boot = smoothstep(0.65, 0.68, abs(q.z));
        F0 = mix(F0, vec3(0.045), boot); metal *= 1.0 - boot; alb = vec3(0.018, 0.019, 0.021) * boot; rough = mix(rough, 0.46, boot);
        // sediment has settled on whatever faces up, and a little life has taken hold
        float silt = saturate(smoothstep(0.55, 0.95, n.y) * smoothstep(0.3, 0.68, fbm3(p * 13.0, 4)) + smoothstep(0.76, 0.86, vnoise3(p * 38.0)));
        alb = mix(alb, vec3(0.2, 0.17, 0.125) * (0.8 + 0.4 * vnoise3(p * 90.0)), silt);
        F0 = mix(F0, vec3(0.03), silt); metal *= 1.0 - silt; rough = mix(rough, 0.88, silt);
      } else if (m == 3.0) {
        vec3 q = p - gRep;
        float r = length(q.xy);
        if (r > 0.1) {
          alb = vec3(0.4, 0.3, 0.1); rough = 0.2; F0 = vec3(0.05);
          // erbium ions glow as they hand their energy to the passing light
          float boost = exp(-pow((uHead - REPEATER_S - 6.0) / 10.0, 2.0)) * uHeadGain;
          emis = vec3(0.16, 1.0, 0.36) * (0.28 + 1.6 * boost) * (0.55 + 0.45 * sin(q.z * 130.0 + uTime * 5.0));
        } else { F0 = vec3(0.7, 0.7, 0.72); metal = 1.0; rough = 0.3; }
      } else if (m == 4.0) {
        vec3 q = fishSpace(p);
        vec2 sc = vec2(q.x * 95.0, (q.y + abs(q.z) * 0.6) * 120.0);
        sc.x += 0.5 * mod(floor(sc.y), 2.0);
        float scale = smoothstep(0.55, 0.25, length(fract(sc) - vec2(0.62, 0.5)));
        alb = mix(vec3(0.045, 0.033, 0.03), vec3(0.115, 0.09, 0.082), scale) * (0.55 + 0.9 * vnoise3(q * 26.0));
        alb *= 0.6 + 0.8 * smoothstep(0.3, 0.72, fbm3(q * vec3(11.0, 17.0, 17.0), 4));
        alb = mix(alb, vec3(0.022, 0.017, 0.024), smoothstep(0.015, 0.072, q.y) * 0.75);
        alb = mix(alb, vec3(0.03, 0.028, 0.04), smoothstep(-0.02, -0.06, q.y) * 0.7);
        // the lateral line, curving down from the gill to the tail
        alb *= 1.0 - 0.5 * smoothstep(0.0028, 0.0008, abs(q.y - 0.018 - 0.022 * smoothstep(-0.25, 0.02, q.x))) * step(q.x, -0.04);
        F0 = vec3(0.03 + 0.045 * scale) * vec3(0.9, 0.95, 1.1); rough = 0.46;
        n = normalize(n + (vec3(vnoise3(q * 150.0), vnoise3(q * 150.0 + 5.0), vnoise3(q * 150.0 + 11.0)) - 0.5) * 0.35);
        bool fin = abs(q.z) < 0.004 && (q.y > 0.075 || q.x < -0.16);
        if (fin) { float ray = smoothstep(0.3, 0.7, fract((q.x + q.y * 0.45) * 130.0)); alb = vec3(0.045, 0.032, 0.038) * (0.5 + ray); rough = 0.3; F0 = vec3(0.04); }
        // the gill cover
        alb *= 1.0 - 0.45 * smoothstep(0.004, 0.0, abs(length(vec2(q.x - 0.055, q.y * 1.1)) - 0.095)) * step(q.x, 0.0);
        float eye = length(vec2(q.x - 0.068, q.y - 0.028));
        if (eye < 0.03 && abs(q.z) > 0.045) { alb = vec3(0.002); F0 = vec3(0.09); rough = 0.04; emis = vec3(0.05, 0.12, 0.09) * smoothstep(0.012, 0.0, length(vec2(q.x - 0.06, q.y - 0.02))) * 0.5; if (eye > 0.021) { alb = vec3(0.1, 0.11, 0.09); F0 = vec3(0.35, 0.42, 0.36); rough = 0.25; } }
      } else if (m >= 6.0) {
        float st = fbm3(p * vec3(5.0, 2.0, 5.0), 4);
        alb = mix(vec3(0.03, 0.025, 0.022), vec3(0.34, 0.17, 0.05), smoothstep(0.45, 0.7, st));
        alb = mix(alb, vec3(0.4, 0.38, 0.32), smoothstep(0.68, 0.85, vnoise3(p * 8.0)));
        rough = 0.75;
      } else if (m == 5.0) {
        alb = vec3(0.05, 0.055, 0.065) * (0.7 + 0.6 * fbm3(p * 1.7, 4)); rough = 0.5;
        // nothing but the faint light of disturbed plankton traces its outline
        float rim = pow(1.0 - saturate(dot(n, -rd)), 3.5);
        float flick = smoothstep(0.35, 0.8, fbm3(p * 2.6 + vec3(-uTime * 1.4, 0.0, 0.0), 4));
        emis = vec3(0.06, 0.38, 0.55) * rim * (0.045 + 0.22 * flick);
        emis += vec3(0.02, 0.06, 0.1) * saturate(n.y) * 0.06;
        // a pale lower jaw and belly
        vec3 wq = p - uWhale;
        alb = mix(alb, vec3(0.2, 0.21, 0.23), smoothstep(-0.9, -1.35, wq.y) * smoothstep(1.0, 3.5, wq.x));
        // skin corrugated along the flanks behind the head; the head scarred by the squid it eats
        float flank = smoothstep(2.8, 0.8, wq.x) * smoothstep(-5.5, -3.0, wq.x);
        vec3 wp3 = p * vec3(1.1, 6.5, 6.5);
        n = normalize(n + (vec3(vnoise3(wp3), vnoise3(wp3 + 9.0), vnoise3(wp3 + 17.0)) - 0.5) * (0.18 + 0.75 * flank));
        float scar = smoothstep(0.03, 0.006, abs(vnoise3(p * vec3(1.3, 3.8, 3.8)) - 0.5)) * smoothstep(2.6, 4.6, wq.x) * smoothstep(0.45, 0.65, vnoise3(p * 0.8));
        alb = mix(alb, vec3(0.27, 0.29, 0.32), scar * 0.8);
        // the eye, low and far back, and the long line of the mouth
        alb *= 1.0 - 0.85 * smoothstep(0.17, 0.11, length(vec2(wq.x - 2.45, wq.y + 0.62)));
        alb *= 1.0 - 0.7 * smoothstep(0.07, 0.02, abs(wq.y + 0.98 + 0.02 * (wq.x - 2.0))) * smoothstep(2.0, 2.8, wq.x) * smoothstep(6.9, 6.2, wq.x);
        // what little falls from far above models its back and the side toward us
        emis += alb * (vec3(0.035, 0.12, 0.22) * pow(saturate(dot(n, normalize(vec3(0.3, 0.45, 0.84))) * 0.65 + 0.35), 2.5) + vec3(0.03, 0.1, 0.2) * saturate(n.y)) * uUp * 0.45;
      }
    }
    vec3 V = -rd;
    vec3 L;
    vec3 E = lampE(p, L, t);
    if (uLow > 0.0) {
      // the key light of the cutaway, carried over so the cut is invisible
      vec3 kp = uRo + vec3(-0.009, 0.014, 0.005) - p; float kd = length(kp); float fall = pow(max(uFocus, 0.006) * 1.2, 2.0);
      E = mix(E, vec3(0.0), uLow);
      col = vec3(0.0);
      col += uLow * brdf(n, V, kp / kd, alb, rough, F0, metal, vec3(1.0, 0.9, 0.78) * 4.2 * fall / (kd * kd + fall * 0.35));
      col += uLow * brdf(n, V, normalize(vec3(0.75, 0.35, -0.55)), alb, rough, F0, metal, vec3(0.25, 0.55, 0.9) * 1.6);
      col += uLow * brdf(n, V, normalize(vec3(-0.3, 0.8, 0.5)), alb, rough, F0, metal, vec3(0.5, 0.65, 0.8) * 0.9);
      col += uLow * alb * vec3(0.012, 0.03, 0.045);
      vec3 R = reflect(rd, n);
      col += uLow * envBRDF(F0, rough, saturate(dot(n, V))) * (water(R) * 5.0 + vec3(0.9, 0.85, 0.75) * 1.3 * pow(max(dot(R, normalize(vec3(-0.4, 0.75, 0.5))), 0.0), 12.0) + vec3(0.2, 0.4, 0.6) * pow(max(dot(R, normalize(vec3(0.8, 0.2, 0.4))), 0.0), 8.0));
      col += brdf(n, V, L, alb, rough, F0, metal, E) * ao;
    } else col = brdf(n, V, L, alb, rough, F0, metal, E) * ao;
    if (uFill > 0.0) {
      col += brdf(n, V, FILL, alb, rough, F0, metal, vec3(0.32, 0.64, 0.86) * uFill * shHit) * (0.5 + 0.5 * ao);
    }
    col += envBRDF(F0, rough, saturate(dot(n, V))) * (water(reflect(rd, n)) * 6.0 * (1.0 - uLow) + E * 0.04) * ao;
    // light bounced back up off the pale floor onto the undersides of things
    if (m >= 2.0 && m < 4.0) col += (alb + F0 * 0.35) * vec3(0.17, 0.2, 0.17) * E * saturate(0.55 - n.y * 0.6) * 0.35;
    col += alb * vec3(0.002, 0.008, 0.014) * ao;
    // our light on its way, lighting the floor around it
    vec3 hl = gHead + vec3(0.0, 0.12, 0.0) - p; float hd = length(hl); hl /= hd;
    col += brdf(n, V, hl, alb, rough, F0, metal, AMB * 5.0 * uHeadGain / (hd * hd + 0.3));
    if (m == 1.0) {
      float behind = uHead - (-p.z);
      if (behind > 0.0) {
        float lit = (0.35 + 0.65 * hash12(vec2(floor(behind / 0.28), 9.0))) * 5.0;
        // on the way back down into it the light stays inside the jacket: only a seam of it shows
        // along the crown, broken up by silt, over black polyethylene with its extrusion lines
        float close_ = smoothstep(1.5, 0.12, t) * step(32.4, uTime);
        if (close_ > 0.0) {
          float seam = pow(saturate(n.y), 40.0) * 1.5 + pow(saturate(n.y), 5.0) * 0.07;
          float ridge = 0.65 + 0.7 * vnoise(vec2(atan(p.x - cableX(-p.z), max(n.y, 0.05)) * 46.0, p.z * 3.0));
          float grain = smoothstep(0.25, 0.6, vnoise(vec2(p.x * 2600.0, p.z * 420.0)));
          float run = 0.45 + 0.9 * vnoise(vec2(behind / 0.045, 3.0));
          lit = mix(lit, seam * ridge * (0.55 + 0.6 * grain) * run * 3.4, close_);
        }
        emis += AMB * uHeadGain * exp(-behind / 7.0) * lit;
      }
      emis += AMB * 0.018 * smoothstep(0.3, 1.0, n.y) * (1.0 - uLow);
    }
    col += emis;
    // distance: the lamp is swallowed by the water
    float fog = 1.0 - exp(-max(t - uLow * uFocus * 1.1, 0.0) * mix(-p.z > 70.0 ? 0.034 : 0.045, 1.0 / (uFocus * 5.0), uLow));
    col = mix(col, water(rd), fog);
  }

  // lamp light scattered back by the water itself
  {
    float acc = 0.0;
    float tEnd = min(depth, 16.0);
    float jit = hash13(vec3(gl_FragCoord.xy, uJitter.x * 29.0 + uTime));
    for (int i = uZero; i < 8; i++) {
      float tt = tEnd * (float(i) + jit) / 8.0;
      vec3 p = ro + rd * tt;
      vec3 L;
      vec3 E = lampE(p, L, tt);
      acc += E.g * tEnd / 8.0;
    }
    col += vec3(0.18, 0.55, 0.78) * acc * 0.00022;
    // black smoke boiling out of the chimneys
    if (useVent) {
      float trans = 1.0;
      vec3 smoke = vec3(0.0);
      for (int k = uZero; k < 3; k++) {
        vec3 top = gVent[k] + vec3(0.0, VENTS[k].z, 0.0);
        vec2 hb = iSphere(ro, rd, top + vec3(0.0, 1.9, 0.0), 2.2);
        float a = max(hb.x, 0.0), b = min(hb.y, depth);
        if (b <= a) continue;
        float st = (b - a) / 20.0;
        for (int i = uZero; i < 20; i++) {
          vec3 q = ro + rd * (a + st * (float(i) + jit)) - top;
          float h = q.y;
          if (h < -0.05 || h > 4.0) continue;
          float wid = 0.12 + h * 0.3;
          vec2 sway = vec2(sin(h * 1.7 - uSwim * 2.0), cos(h * 1.3 - uSwim * 1.7)) * h * 0.12;
          float r = length(q.xz - sway) / wid;
          if (r > 1.6) continue;
          float nz = fbm3(vec3(q.x, h - uSwim * 1.5, q.z) * 3.2 + float(k) * 5.0, 4);
          float dens = saturate((nz - 0.34 - 0.28 * r) * 5.0) * smoothstep(4.0, 2.0, h) * 3.2;
          if (dens <= 0.0) continue;
          vec3 L;
          vec3 E = lampE(q + top, L, a);
          vec3 sc = vec3(0.012, 0.016, 0.019) * E * 0.5 + vec3(0.0012, 0.004, 0.0065) * (0.4 + h * 0.25) * (0.5 + uFill);
          float al = 1.0 - exp(-dens * st);
          smoke += trans * al * sc;
          trans *= 1.0 - al;
        }
      }
      col = col * trans + smoke;
    }
    // glow around our light as it passes
    vec3 hv = gHead - ro;
    float tc = clamp(dot(hv, rd), 0.0, depth);
    float dd = length(rd * tc - hv);
    col += AMB * uHeadGain * 0.055 / (dd * dd * 3.0 + 0.4) * exp(-tc * 0.04);
  }
  return vec4(col, depth);
}
