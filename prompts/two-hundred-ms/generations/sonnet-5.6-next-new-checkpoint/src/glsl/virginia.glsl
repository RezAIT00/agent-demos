// Virginia, mid-afternoon in December. Units metres, +x east, -z north.
// z > 6000 ocean, then the beach and its hotels, suburbs, woods and fields, a river,
// and a data-centre campus around the origin. The four hundred kilometres between them are compressed.
uniform float uHead;      // z of our light on the buried route
uniform float uHeadGain;

const vec3 SUN = vec3(-0.752, 0.191, 0.631);
const vec3 SUNC = vec3(1.0, 0.60, 0.28) * 9.5;
const vec3 AMB = vec3(1.0, 0.50, 0.13);
const float CELL = 9.0;

// ---------------------------------------------------------------- layout
float routeX(float z) { return -40.0 + 150.0 * sin((z - 520.0) / 800.0) * smoothstep(520.0, 1100.0, z) + 40.0 * sin(z / 290.0) * smoothstep(900.0, 1400.0, z); }
float routeDist(vec2 p) {
  if (p.y > 520.0) return abs(p.x - routeX(p.y));
  vec2 a = vec2(-40.0, 520.0), b = vec2(-180.0, 188.0);
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * saturate(dot(pa, ba) / dot(ba, ba)));
}
float riverDist(vec2 p) { return abs(p.y - (2750.0 + 260.0 * sin(p.x / 830.0) + 90.0 * sin(p.x / 290.0 + 2.0))) - (120.0 + 50.0 * sin(p.x / 510.0)); }
bool inCampus(vec2 p) { return abs(p.x - 20.0) < 640.0 && abs(p.y) < 480.0; }
// the suburbs: streets that bend with the land, and tidal creeks reaching in between them
float streetDist(vec2 p) {
  vec2 w = p + vec2(34.0 * sin(p.y / 150.0 + 1.3 * sin(p.x / 270.0)), 26.0 * sin(p.x / 190.0 + 0.9 * sin(p.y / 310.0)));
  vec2 s = vec2(6.0, 4.0) * CELL;
  vec2 d = abs(mod(w + 0.5 * s, s) - 0.5 * s);
  return min(d.x, d.y);
}
float creekDist(vec2 p) {
  float a = abs(p.y - (5330.0 + 150.0 * sin(p.x / 270.0 + 0.6) + 55.0 * sin(p.x / 83.0))) - (17.0 + 11.0 * sin(p.x / 119.0));
  float b = abs(p.x - (330.0 + 90.0 * sin(p.y / 140.0) + 30.0 * sin(p.y / 47.0))) - 11.0 + max(0.0, p.y - 5330.0) * 0.12 + max(0.0, 4850.0 - p.y) * 0.1;
  float c = abs(p.x - (-420.0 + 70.0 * sin(p.y / 118.0 + 2.0) + 26.0 * sin(p.y / 41.0))) - 12.0 + max(0.0, 5200.0 - p.y) * 0.09 + max(0.0, p.y - 5640.0) * 0.12;
  return min(a, min(b, c));
}
float forestness(vec2 p) {
  float f = fbm(p / 260.0 + 11.0, 4);
  float near = smoothstep(480.0, 800.0, max(abs(p.y), abs(p.x - 20.0) - 160.0));
  return smoothstep(0.40, 0.52, f) * near;
}

// ---------------------------------------------------------------- sky and air
vec3 sky(vec3 rd) {
  float y = max(rd.y, 0.0);
  float sd = max(dot(rd, SUN), 0.0);
  vec3 c = mix(vec3(0.62, 0.66, 0.72), vec3(0.115, 0.235, 0.52), pow(y, 0.42));
  c += vec3(1.0, 0.56, 0.24) * pow(sd, 5.0) * 0.55 * (1.0 - y);
  c += vec3(0.9, 0.62, 0.4) * exp(-y * 14.0) * 0.18;
  c += SUNC * pow(sd, 1400.0) * 1.2;
  // high thin cloud
  if (rd.y > 0.012) {
    vec2 cp = rd.xz / (rd.y + 0.06);
    float cl = smoothstep(0.52, 0.85, fbm(cp * vec2(1.7, 0.55) + 3.0, 5));
    c = mix(c, vec3(1.0, 0.82, 0.66) * (0.55 + 0.8 * pow(sd, 3.0)), cl * 0.42 * smoothstep(0.012, 0.09, rd.y));
  }
  return c;
}
vec3 hazeCol(vec3 rd) {
  float sd = max(dot(rd, SUN), 0.0);
  return mix(vec3(0.46, 0.50, 0.60), vec3(1.05, 0.66, 0.38), pow(sd, 3.0));
}

// ---------------------------------------------------------------- campus solids
const float HALL_H = 17.0;
vec2 hallCentre(int i) { return vec2((i % 2 == 0) ? -180.0 : 150.0, -260.0 + 200.0 * float(i / 2)); }
const vec2 HALL_HALF = vec2(112.0, 46.0);

struct Hit { float t; vec3 n; float id; vec3 q; };

void hitBox(vec3 ro, vec3 ird, vec3 c, vec3 h, float id, inout Hit best) {
  vec2 r = iBox(ro, ird, c - h, c + h);
  if (r.x < r.y && r.x > 0.01 && r.x < best.t) {
    best.t = r.x;
    vec3 p = ro + (1.0 / ird) * r.x - c;
    vec3 a = abs(p) - h;
    best.n = a.x > a.y && a.x > a.z ? vec3(sign(p.x), 0.0, 0.0) : a.y > a.z ? vec3(0.0, sign(p.y), 0.0) : vec3(0.0, 0.0, sign(p.z));
    best.id = id;
    best.q = p;
  }
}
bool boxMiss(vec3 ro, vec3 ird, vec3 mn, vec3 mx, float tmax) { vec2 r = iBox(ro, ird, mn, mx); return r.x >= r.y || r.y < 0.0 || r.x > tmax; }

void hitCyl(vec3 ro, vec3 rd, vec3 base, float r, float h, float id, inout Hit best) {
  vec2 o = ro.xz - base.xz, d = rd.xz;
  float a = dot(d, d), b = dot(o, d), c = dot(o, o) - r * r;
  float disc = b * b - a * c;
  if (disc > 0.0) {
    float t = (-b - sqrt(disc)) / a;
    float y = ro.y + rd.y * t - base.y;
    if (t > 0.01 && t < best.t && y > 0.0 && y < h) { best.t = t; vec2 n = (o + d * t) / r; best.n = vec3(n.x, 0.0, n.y); best.id = id; best.q = vec3(n.x, y, n.y); }
  }
  float tc = (base.y + h - ro.y) / rd.y;
  if (tc > 0.01 && tc < best.t) {
    vec2 q = o + d * tc;
    if (dot(q, q) < r * r) { best.t = tc; best.n = vec3(0.0, 1.0, 0.0); best.id = id + 0.5; best.q = vec3(q.x / r, h, q.y / r); }
  }
}

// ids: 1 hall, 2 roof unit, 3 generator, 4 stack, 5 chiller, 6 cooling tower, 8 transformer, 9 insulator, 10 gatehouse
void traceCampus(vec3 ro, vec3 rd, vec3 ird, inout Hit best) {
  if (boxMiss(ro, ird, vec3(-640.0, 0.0, -480.0), vec3(660.0, 34.0, 480.0), best.t)) return;
  for (int i = uZero; i < 6; i++) {
    vec2 hc = hallCentre(i);
    vec3 c = vec3(hc.x, 0.0, hc.y);
    if (boxMiss(ro, ird, c + vec3(-HALL_HALF.x - 4.0, 0.0, -HALL_HALF.y - 26.0), c + vec3(HALL_HALF.x + 4.0, 24.0, HALL_HALF.y + 26.0), best.t)) continue;
    hitBox(ro, ird, c + vec3(0.0, HALL_H * 0.5, 0.0), vec3(HALL_HALF.x, HALL_H * 0.5, HALL_HALF.y), 1.0 + float(i) * 0.01, best);
    // office block at one end
    hitBox(ro, ird, c + vec3(HALL_HALF.x + 7.0, 5.0, 12.0), vec3(7.0, 5.0, 22.0), 10.0, best);
    // roof plant: six by four air handlers
    if (!boxMiss(ro, ird, c + vec3(-104.0, HALL_H, -40.0), c + vec3(104.0, HALL_H + 4.0, 40.0), best.t)) {
      for (int k = uZero; k < 28; k++) {
        vec3 u = c + vec3(-90.0 + 30.0 * float(k % 7), HALL_H + 1.4, -31.5 + 21.0 * float(k / 7));
        if (boxMiss(ro, ird, u - vec3(9.5, 1.4, 3.4), u + vec3(9.5, 2.1, 3.4), best.t)) continue;
        hitBox(ro, ird, u, vec3(9.0, 1.4, 3.0), 2.0, best);
        for (int f = uZero; f < 4; f++) hitCyl(ro, rd, u + vec3(-6.3 + 4.2 * float(f), 1.4, 0.0), 1.65, 0.55, 4.0, best);
      }
    }
    // a rank of diesel generators along the south side
    if (!boxMiss(ro, ird, c + vec3(-110.0, 0.0, HALL_HALF.y + 4.0), c + vec3(110.0, 11.0, HALL_HALF.y + 24.0), best.t)) {
      for (int k = uZero; k < 14; k++) {
        vec3 g = c + vec3(-97.5 + 15.0 * float(k), 2.2, HALL_HALF.y + 14.0);
        hitBox(ro, ird, g, vec3(2.4, 2.0, 7.0), 3.0, best);
        hitCyl(ro, rd, g + vec3(0.0, 2.0, 4.8), 0.55, 4.6, 4.0, best);
        hitBox(ro, ird, g + vec3(0.0, -1.9, 0.0), vec3(3.3, 0.3, 7.8), 8.5, best);
      }
    }
    // air-cooled chillers along the north side
    if (!boxMiss(ro, ird, c + vec3(-110.0, 0.0, -HALL_HALF.y - 22.0), c + vec3(110.0, 6.0, -HALL_HALF.y - 2.0), best.t)) {
      for (int k = uZero; k < 11; k++) {
        vec3 g = c + vec3(-95.0 + 19.0 * float(k), 2.0, -HALL_HALF.y - 13.0);
        hitBox(ro, ird, g, vec3(7.6, 1.5, 2.6), 5.0, best);
        for (int f = uZero; f < 5; f++) hitCyl(ro, rd, g + vec3(-5.8 + 2.9 * float(f), 1.5, 0.0), 1.25, 0.6, 4.0, best);
      }
    }
  }
  // evaporative cooling towers at the east end
  if (!boxMiss(ro, ird, vec3(330.0, 0.0, -330.0), vec3(366.0, 20.0, -150.0), best.t)) {
    for (int k = uZero; k < 8; k++) {
      vec3 c = vec3(348.0, 5.5, -318.0 + 22.0 * float(k));
      hitBox(ro, ird, c, vec3(9.0, 5.5, 9.5), 6.0, best);
      hitCyl(ro, rd, c + vec3(0.0, 5.5, 0.0), 6.4, 4.2, 6.2, best);
    }
  }
  // substation: power transformers behind their blast walls
  if (!boxMiss(ro, ird, vec3(355.0, 0.0, 70.0), vec3(590.0, 9.0, 320.0), best.t)) {
    for (int k = uZero; k < 33; k++) {
      vec3 c = vec3(372.0 + 20.0 * float(k % 11), 0.0, k < 11 ? 108.0 : k < 22 ? 180.0 : 280.0);
      if (boxMiss(ro, ird, c - vec3(2.2, 0.0, 4.5), c + vec3(2.2, 8.0, 4.5), best.t)) continue;
      for (int f = uZero; f < 3; f++) {
        vec3 b = c + vec3(0.0, 0.0, -3.2 + 3.2 * float(f));
        hitBox(ro, ird, b + vec3(0.0, 1.4, 0.0), vec3(0.28, 1.4, 0.28), 8.2, best);
        hitCyl(ro, rd, b + vec3(0.0, 2.8, 0.0), 0.34, 2.6, 9.0, best);
      }
      hitBox(ro, ird, c + vec3(1.4, 1.0, 0.0), vec3(0.8, 1.0, 1.2), 8.0, best);
    }
  }
  if (!boxMiss(ro, ird, vec3(330.0, 0.0, 60.0), vec3(600.0, 20.0, 330.0), best.t)) {
    for (int k = uZero; k < 6; k++) {
      vec3 c = vec3(390.0 + 70.0 * float(k % 3), 3.4, 130.0 + 100.0 * float(k / 3));
      hitBox(ro, ird, c, vec3(5.0, 3.2, 3.6), 8.0, best);
      hitBox(ro, ird, c + vec3(-9.5, 0.4, 0.0), vec3(0.4, 3.8, 6.5), 10.5, best);
      for (int f = uZero; f < 3; f++) {
        hitCyl(ro, rd, c + vec3(-3.0 + 3.0 * float(f), 3.2, -1.6), 0.35, 3.4, 9.0, best);
        hitBox(ro, ird, c + vec3(-3.4 + 3.4 * float(f), -0.2, 4.6), vec3(1.2, 2.4, 0.9), 8.2, best);
      }
    }
  }
  hitBox(ro, ird, vec3(-420.0, 3.5, 330.0), vec3(9.0, 3.5, 7.0), 10.0, best);
}

// ---------------------------------------------------------------- the oceanfront
void traceHotels(vec3 ro, vec3 rd, vec3 ird, inout Hit best) {
  if (boxMiss(ro, ird, vec3(-1500.0, 0.0, 5700.0), vec3(1500.0, 95.0, 5900.0), best.t)) return;
  // walk only the lots the ray crosses
  float x0 = -1500.0, w = 62.0;
  vec2 r = iBox(ro, ird, vec3(-1500.0, 0.0, 5700.0), vec3(1500.0, 95.0, 5900.0));
  float xa = ro.x + rd.x * max(r.x, 0.0), xb = ro.x + rd.x * min(r.y, best.t);
  int i0 = int(floor((min(xa, xb) - x0) / w)) - 1, i1 = int(floor((max(xa, xb) - x0) / w)) + 1;
  for (int i = i0; i <= i1 && i < i0 + 50; i++) {
    float fi = float(i);
    vec3 h = hash32(vec2(fi, 3.0));
    float cx = x0 + (fi + 0.5) * w + (h.x - 0.5) * 14.0;
    if (abs(cx - routeX(5850.0)) < 40.0) continue;
    float hh = 18.0 + 62.0 * h.y * h.y;
    float cz = 5835.0 - 40.0 * h.z;
    hitBox(ro, ird, vec3(cx, hh * 0.5, cz), vec3(17.0 + 6.0 * h.z, hh * 0.5, 15.0 + 8.0 * h.x), 20.0 + h.z, best);
    hitBox(ro, ird, vec3(cx + 4.0, hh + 2.0, cz), vec3(5.0, 2.0, 5.0), 21.5, best);
    hitBox(ro, ird, vec3(cx, 3.2, cz + 5.0), vec3(24.0 + 4.0 * h.y, 3.2, 20.0 + 6.0 * h.x), 20.0 + h.z, best);
    if (h.x > 0.45) hitBox(ro, ird, vec3(cx - 3.0, hh + 1.6, cz - 2.0), vec3(11.0 + 4.0 * h.z, 1.6, 10.0), 20.0 + h.z, best);
  }
}

void tracePier(vec3 ro, vec3 rd, vec3 ird, inout Hit best) {
  if (!boxMiss(ro, ird, vec3(48.0, -1.0, 5925.0), vec3(76.0, 16.0, 6140.0), best.t)) {
    hitBox(ro, ird, vec3(62.0, 4.6, 6026.0), vec3(3.4, 0.3, 100.0), 11.0, best);
    for (int s = uZero; s < 2; s++) {
      float x = s == 0 ? 58.8 : 65.2;
      hitBox(ro, ird, vec3(x, 6.0, 6026.0), vec3(0.09, 0.08, 100.0), 11.0, best);
      for (int k = uZero; k < 25; k++) hitCyl(ro, rd, vec3(x + (s == 0 ? 0.5 : -0.5), -1.0, 5934.0 + 8.0 * float(k)), 0.34, 5.6, 11.2, best);
    }
    hitBox(ro, ird, vec3(62.0, 6.9, 6118.0), vec3(5.5, 2.0, 7.0), 30.65, best);
  }
  for (int k = uZero; k < 4; k++) {
    vec3 c = vec3(-190.0 + 105.0 * float(k) + (k > 1 ? 40.0 : 0.0), 0.0, 5958.0);
    if (boxMiss(ro, ird, c - vec3(2.0, 0.0, 2.0), c + vec3(2.0, 5.0, 2.0), best.t)) continue;
    for (int f = uZero; f < 4; f++) hitBox(ro, ird, c + vec3(f % 2 == 0 ? -0.9 : 0.9, 1.2, f < 2 ? -0.9 : 0.9), vec3(0.09, 1.2, 0.09), 11.4, best);
    hitBox(ro, ird, c + vec3(0.0, 3.2, 0.0), vec3(1.2, 0.9, 1.2), 11.4, best);
    hitBox(ro, ird, c + vec3(0.0, 4.3, 0.0), vec3(1.5, 0.12, 1.5), 11.6, best);
  }
}

// ---------------------------------------------------------------- trees, houses, cars (grid walk)
// kind: 1 bare hardwood, 2 pine, 3 brown oak, 4 house, 5 car
int smallAt(vec2 cell, out vec3 c, out vec3 s, out vec3 h) {
  vec2 m = (cell + 0.5) * CELL;
  h = hash32(cell);
  vec3 g = hash32(cell + 71.0);
  c = vec3(0.0); s = vec3(0.0);
  float z = m.y;
  if (z > 5785.0) return 0;
  float rd_ = routeDist(m);
  if (z > 520.0 && rd_ < 20.0) {
    if (rd_ < 12.0 && h.x < 0.07 && z < 5600.0) {
      float side = m.x > routeX(z) ? 1.0 : -1.0;
      c = vec3(routeX(z) + side * 6.5, 0.9, z); s = vec3(1.0, 0.75, 2.3);
      return 5;
    }
    return 0;
  }
  if (rd_ < 9.0) return 0;
  if (riverDist(m) < 8.0) return 0;
  if (inCampus(m)) {
    // a car park by the gate, and a screen of pines inside the fence
    if (m.x < -330.0 && m.x > -520.0 && m.y > 150.0 && m.y < 280.0) {
      if (mod(cell.y, 2.0) < 0.5 || h.x > 0.62) return 0;
      c = vec3(m.x, 0.85, m.y + (h.y - 0.5)); s = vec3(1.0, 0.75, 2.25);
      return 5;
    }
    float edge = max(abs(m.x - 20.0) - 640.0, abs(m.y) - 480.0);
    if (edge > -14.0 && h.x < 0.8) { c = vec3(m.x + (h.y - 0.5) * 3.0, 4.6, m.y + (h.z - 0.5) * 3.0); s = vec3(2.6, 4.6, 2.6); return 2; }
    return 0;
  }
  if (z > 4700.0) {
    // suburbs: streets every six lots, houses between, street trees, parks and flat-roofed blocks
    float creek = creekDist(m);
    if (creek < 4.0) return 0;
    if (creek < 24.0) {
      // pines and oaks hold the banks
      if (h.x < 0.85) { c = vec3(m.x + (g.x - 0.5) * 3.0, 5.5, m.y + (g.y - 0.5) * 3.0); s = vec3(3.4, 4.2, 3.4); return g.z < 0.7 ? 2 : 3; }
      return 0;
    }
    if (streetDist(m) < 7.5) return 0;
    float district = vnoise(m / 190.0 + 17.0);
    if (district > 0.68) {
      if (h.x < 0.75) { c = vec3(m.x + (g.x - 0.5) * 3.0, 6.0, m.y + (g.y - 0.5) * 3.0); s = vec3(3.4, 4.6, 3.4); return g.z < 0.55 ? 2 : g.z < 0.8 ? 1 : 3; }
      return 0;
    }
    if (district < 0.3) {
      if (h.x < 0.6) { c = vec3(m.x, 0.0, m.y); s = vec3(4.45, 4.0 + 3.0 * h.z, 4.45); return 6; }
      return 0;
    }
    if (h.x < 0.34 + 0.3 * district) { c = vec3(m.x, 0.0, m.y); s = vec3(3.0 + h.y, 2.7 + 1.6 * step(0.7, h.z), 3.4 + 0.7 * g.x); return 4; }
    if (h.x < 0.88) { c = vec3(m.x + (g.x - 0.5) * 3.0, 5.0, m.y + (g.y - 0.5) * 3.0); s = vec3(3.0, 3.6, 3.0); return g.z < 0.6 ? 2 : g.z < 0.8 ? 1 : 3; }
    return 0;
  }
  float f = forestness(m);
  if (h.x > f * 0.97) return 0;
  int kind = vnoise(m / 120.0 + 4.0) > 0.55 ? 2 : (g.z < 0.84 ? 1 : 3);
  float tall = 9.0 + 8.0 * h.y;
  float wide = kind == 2 ? 2.4 + 1.4 * g.x : 3.2 + 1.8 * g.x;
  c = vec3(m.x + (g.x - 0.5) * 2.2, tall * (kind == 2 ? 0.55 : 0.66), m.y + (g.y - 0.5) * 2.2);
  s = vec3(wide, tall * (kind == 2 ? 0.47 : 0.36), wide);
  return kind;
}

bool hitSmall(int kind, vec3 c, vec3 s, vec3 h, vec3 ro, vec3 rd, vec3 ird, float tpx, inout Hit best) {
  if (kind == 6) {
    float tb = best.t;
    hitBox(ro, ird, c + vec3(0.0, s.y * 0.5, 0.0), vec3(s.x, s.y * 0.5, s.z), 31.0 + h.y * 0.9, best);
    return best.t < tb;
  }
  if (kind == 5) {
    float tb = best.t;
    hitBox(ro, ird, c, s, 40.0 + h.z, best);
    hitBox(ro, ird, c + vec3(0.0, s.y + 0.3, -0.2), vec3(s.x * 0.92, 0.32, s.z * 0.55), 41.0, best);
    return best.t < tb;
  }
  if (kind == 4) {
    // walls and a gable roof as one convex solid
    vec3 o = ro - c;
    float tn = 0.0, tf = best.t;
    vec3 nn = vec3(0.0, 1.0, 0.0);
    bool alongX = h.z < 0.5;
    vec3 hs = alongX ? vec3(s.z, s.y, s.x) : s;
    float rise = 0.62 * hs.x;
    for (int i = uZero; i < 7; i++) {
      vec3 n; float d;
      if (i < 2) { n = vec3(i == 0 ? 1.0 : -1.0, 0.0, 0.0); d = hs.x; }
      else if (i < 4) { n = vec3(0.0, 0.0, i == 2 ? 1.0 : -1.0); d = hs.z; }
      else if (i < 6) { n = normalize(vec3(i == 4 ? rise : -rise, hs.x, 0.0)); d = dot(n, vec3(0.0, hs.y + rise, 0.0)); }
      else { n = vec3(0.0, -1.0, 0.0); d = 0.0; }
      float denom = dot(n, rd), dist = d - dot(n, o);
      if (abs(denom) < 1e-6) { if (dist < 0.0) return false; continue; }
      float t = dist / denom;
      if (denom < 0.0) { if (t > tn) { tn = t; nn = n; } }
      else tf = min(tf, t);
      if (tn > tf) return false;
    }
    if (tn <= 0.01 || tn >= best.t) return false;
    best.t = tn; best.n = nn; best.id = 30.0 + h.y; best.q = o + rd * tn;
    return true;
  }
  // a tree crown: an ellipsoid with holes in it, pines narrowing to a point
  vec3 o = (ro - c) / s, d = rd / s;
  float a = dot(d, d), b = dot(o, d), cc = dot(o, o) - 1.0;
  float disc = b * b - a * cc;
  if (disc <= 0.0) return false;
  float sq = sqrt(disc);
  float porous = kind == 2 ? 0.30 : kind == 3 ? 0.40 : 0.50;
  float solid = saturate((tpx - 0.25) * 1.6);
  for (int k = uZero; k < 2; k++) {
    float t = (-b + (k == 0 ? -sq : sq) * (k == 0 ? 1.0 : 0.55)) / a;
    if (t <= 0.01 || t >= best.t) continue;
    vec3 q = o + d * t;
    if (kind == 2 && length(q.xz) > (1.0 - q.y) * 0.62 + 0.06) continue;
    vec3 wp = ro + rd * t;
    float n = vnoise3(wp * (kind == 1 ? 1.9 : 1.35)) * 0.65 + vnoise3(wp * 4.1) * 0.35;
    if (solid < 0.99 && n < porous * (1.0 - solid)) continue;
    best.t = t;
    best.n = normalize(q / s + (vec3(vnoise3(wp * 2.3), vnoise3(wp * 2.3 + 9.0), vnoise3(wp * 2.3 + 17.0)) - 0.5) * (1.4 / s.x) * (1.0 - solid * 0.7));
    best.id = 50.0 + float(kind) + h.y * 0.9;
    best.q = q;
    return true;
  }
  return false;
}

void traceSmall(vec3 ro, vec3 rd, vec3 ird, int maxSteps, inout Hit best) {
  // only the slab the little things live in
  float t0 = 0.0, t1 = best.t;
  if (rd.y < 0.0) { t0 = max(0.0, (18.0 - ro.y) / rd.y); t1 = min(t1, -ro.y / rd.y); }
  else { if (ro.y > 18.0) return; t1 = min(t1, (18.0 - ro.y) / rd.y); }
  if (t0 >= t1) return;
  vec2 o = ro.xz + rd.xz * t0;
  vec2 cell = floor(o / CELL);
  vec2 st = vec2(rd.x < 0.0 ? -1.0 : 1.0, rd.z < 0.0 ? -1.0 : 1.0);
  vec2 inv = 1.0 / max(abs(rd.xz), vec2(1e-5));
  vec2 tm = t0 + abs((cell + max(st, 0.0)) * CELL - o) * inv;
  vec2 td = CELL * inv;
  float px = 2.0 * uTanFov / uRes.y;
  float tEnter = t0;
  for (int i = uZero; i < maxSteps; i++) {
    vec3 c, s, h;
    int kind = smallAt(cell, c, s, h);
    if (kind != 0) { if (hitSmall(kind, c, s, h, ro, rd, ird, tEnter * px, best)) return; }
    if (tm.x < tm.y) { tEnter = tm.x; tm.x += td.x; cell.x += st.x; }
    else { tEnter = tm.y; tm.y += td.y; cell.y += st.y; }
    if (tEnter > t1) return;
  }
}

// ---------------------------------------------------------------- the ground
float seaH(vec2 p) {
  float t = uTime;
  float h = 0.35 * sin(p.y * 0.115 + p.x * 0.012 + t * 1.25 + 2.0 * vnoise(p * 0.01));
  h += 0.18 * sin(p.y * 0.23 - p.x * 0.07 + t * 1.8);
  h += 0.16 * vnoise(p * 0.23 + vec2(t * 0.35, t * 0.2)) + 0.07 * vnoise(p * 0.71 - vec2(t * 0.5)) + 0.025 * vnoise(p * 2.3 + vec2(t));
  return h;
}

void ground(vec2 p, float t, out vec3 alb, out vec3 n, out float rough, out vec3 F0, out vec3 emis) {
  n = vec3(0.0, 1.0, 0.0); rough = 0.9; F0 = vec3(0.03); emis = vec3(0.0);
  float px = t * 2.0 * uTanFov / uRes.y;
  float z = p.y;
  float shore = 6000.0 + 14.0 * sin(p.x / 190.0) + 5.0 * vnoise(vec2(p.x / 23.0, 3.0));
  if (z > shore) {
    // surf running up the sand
    float e = max(0.15, px);
    float h0 = seaH(p);
    n = normalize(vec3((h0 - seaH(p + vec2(e, 0.0))) / e, 1.0, (h0 - seaH(p + vec2(0.0, e))) / e));
    float d = z - shore;
    alb = mix(vec3(0.055, 0.075, 0.06), vec3(0.006, 0.02, 0.028), smoothstep(0.0, 130.0, d));
    rough = 0.09; F0 = vec3(0.022);
    float swell = d + 7.0 * vnoise(p * vec2(0.03, 0.06)) - uTime * 5.5;
    float breaker = smoothstep(0.55, 1.0, sin(swell * 0.16)) * smoothstep(150.0, 25.0, d);
    float lace = smoothstep(0.46, 0.7, fbm(p * 0.55 + vec2(0.0, uTime * 0.7), 4));
    float foam = saturate(breaker * (0.35 + 1.1 * lace) + smoothstep(9.0, 0.0, d) * (0.3 + lace));
    alb = mix(alb, vec3(0.75, 0.76, 0.76), foam);
    rough = mix(rough, 0.9, foam);
    n = normalize(mix(n, vec3(0.0, 1.0, 0.0), foam * 0.5));
    return;
  }
  if (z > 5925.0) {
    float wet = smoothstep(shore - 26.0 - 6.0 * sin(uTime * 0.9 + p.x * 0.04), shore - 4.0, z);
    alb = mix(vec3(0.56, 0.43, 0.27), vec3(0.19, 0.14, 0.095), wet) * (0.85 + 0.3 * vnoise(p * 1.7) + 0.12 * vnoise(p * 9.0));
    // footprints and tyre ruts in the dry sand
    vec2 e = vec2(0.12, 0.0);
    float s0 = fbm(p * 0.9, 4);
    n = normalize(vec3((s0 - fbm((p + e.xy) * 0.9, 4)) * 2.2, 1.0, (s0 - fbm((p + e.yx) * 0.9, 4)) * 2.2) * vec3(1.0 - wet, 1.0, 1.0 - wet));
    rough = mix(0.95, 0.06, wet); F0 = vec3(0.025);
    return;
  }
  if (z > 5912.0) {
    // boardwalk
    float plank = smoothstep(0.06, 0.12, abs(fract(p.x / 0.6) - 0.5));
    alb = vec3(0.33, 0.29, 0.25) * (0.75 + 0.5 * hash12(vec2(floor(p.x / 0.6), 2.0))) * mix(1.0, 0.8 + 0.2 * plank, saturate(1.0 - px * 3.0));
    if (z < 5915.5) alb = vec3(0.42, 0.4, 0.37);
    rough = 0.7;
    return;
  }
  float rd_ = routeDist(p);
  if (z > 5785.0) {
    // hotel forecourts: paving, drives, dune planting
    alb = vec3(0.2, 0.17, 0.13) * (0.8 + 0.4 * vnoise(p * 0.3));
    if (vnoise(p * 0.045 + 3.0) > 0.6) alb = vec3(0.12, 0.11, 0.055) * (0.6 + 0.8 * vnoise(p * 1.4));
    if (mod(p.x + 31.0, 62.0) < 9.0) alb = vec3(0.058);
    if (abs(z - 5795.0) < 8.0 || abs(z - 5880.0) < 6.0) { alb = vec3(0.055); if (abs(abs(z - 5880.0) - 0.0) < 0.15 + px * 0.4) alb = vec3(0.4, 0.3, 0.05); }
  } else if (inCampus(p)) {
    float g = vnoise(p * 0.07);
    alb = vec3(0.17, 0.125, 0.062) * (0.7 + 0.6 * g) * (0.85 + 0.3 * vnoise(p * 1.3));   // winter grass
    // aprons, roads and gravel
    for (int i = uZero; i < 6; i++) {
      vec2 q = abs(p - hallCentre(i)) - HALL_HALF - vec2(14.0, 30.0);
      if (max(q.x, q.y) < 0.0) {
        alb = vec3(0.25, 0.235, 0.21) * (0.86 + 0.28 * vnoise(p * 0.11)) * (0.94 + 0.12 * vnoise(p * 2.0));
        vec2 j = abs(fract(p / 6.0) - 0.5);
        alb *= 1.0 - 0.22 * smoothstep(0.485, 0.5, max(j.x, j.y)) * saturate(1.0 - px * 0.6);
        rough = 0.75;
      }
    }
    float road = min(min(abs(p.x - 300.0), abs(p.x + 320.0)), min(abs(p.y - 232.0), abs(p.y - 425.0)));
    if (road < 6.5) { alb = vec3(0.05, 0.049, 0.048) * (0.85 + 0.3 * vnoise(p * 0.8)); rough = 0.62; if (road < 0.12 + px * 0.4) alb = vec3(0.55, 0.4, 0.05); if (abs(road - 5.8) < 0.1 + px * 0.4) alb = vec3(0.6); }
    // substation gravel
    if (p.x > 350.0 && p.x < 590.0 && p.y > 80.0 && p.y < 300.0) { alb = vec3(0.19, 0.175, 0.155) * (0.7 + 0.6 * vnoise(p * 3.0)); rough = 0.95; vec2 pad = abs(mod(p - vec2(390.0, 130.0), vec2(70.0, 100.0)) - vec2(35.0, 50.0)); if (pad.x > 27.0 && pad.y > 43.0) alb = vec3(0.34, 0.31, 0.27); }
    // car park lines
    if (p.x < -330.0 && p.x > -520.0 && p.y > 150.0 && p.y < 280.0) {
      alb = vec3(0.058) * (0.8 + 0.4 * vnoise(p * 0.7));
      if (abs(fract(p.x / 9.0) - 0.5) > 0.5 - (0.09 + px) / 9.0 && mod(floor(p.y / 9.0), 2.0) > 0.5) alb = vec3(0.5);
    }
    // retention pond
    vec2 pd = (p - vec2(-455.0, -230.0)) / vec2(80.0, 130.0);
    float pr = dot(pd, pd) + 0.14 * vnoise(p * 0.03);
    if (pr < 1.0) { alb = vec3(0.01, 0.016, 0.018); rough = 0.04; F0 = vec3(0.022); n = normalize(vec3((vnoise(p * 0.6 + uTime * 0.4) - 0.5) * 0.04, 1.0, (vnoise(p * 0.6 + 7.0 - uTime * 0.3) - 0.5) * 0.04)); }
    else if (pr < 1.25) { alb = vec3(0.2, 0.17, 0.13) * (0.7 + 0.6 * vnoise(p * 1.1)); }
  } else if (riverDist(p) < 0.0) {
    alb = vec3(0.035, 0.032, 0.022); rough = 0.07; F0 = vec3(0.022);
    n = normalize(vec3((fbm(p * 0.05 + uTime * 0.05, 4) - 0.5) * 0.16, 1.0, (fbm(p * 0.05 + 9.0, 4) - 0.5) * 0.16));
    return;
  } else if (z > 4700.0 && z <= 5785.0) {
    float creek = creekDist(p), street = streetDist(p);
    alb = mix(vec3(0.14, 0.115, 0.06), vec3(0.07, 0.085, 0.035), vnoise(p * 0.09)) * (0.8 + 0.4 * vnoise(p * 1.1));
    if (street < 4.2 + px * 0.4) { alb = mix(alb, vec3(0.075, 0.072, 0.068), saturate((4.2 + px * 0.4 - street) / max(px, 0.5))); rough = 0.65; if (street < 0.1 + px * 0.3) alb = mix(alb, vec3(0.3, 0.24, 0.07), saturate(0.5 / max(px, 0.5))); }
    if (creek < 6.0) {
      // still water with a muddy, reeded margin; the road crosses it on its own deck
      float wet = smoothstep(1.0 + px, -1.0 - px, creek);
      alb = mix(vec3(0.12, 0.1, 0.055) * (0.7 + 0.6 * vnoise(p * 0.8)), vec3(0.016, 0.03, 0.036), wet);
      rough = mix(0.9, 0.07, wet); F0 = vec3(0.025);
      n = normalize(vec3((vnoise(p * 0.7 + uTime * 0.6) - 0.5) * 0.09 * wet, 1.0, (vnoise(p * 0.7 + 9.0 - uTime * 0.5) - 0.5) * 0.09 * wet));
    }
  } else {
    // fields in strips and woods floor
    vec2 fp = p + 60.0 * vec2(fbm(p / 400.0, 3), fbm(p / 400.0 + 5.0, 3));
    vec2 fc = floor(fp / vec2(210.0, 150.0));
    float ft = hash12(fc);
    vec3 field = ft < 0.3 ? vec3(0.29, 0.2, 0.09) : ft < 0.55 ? vec3(0.17, 0.11, 0.065) : ft < 0.78 ? vec3(0.105, 0.13, 0.04) : vec3(0.23, 0.16, 0.075);
    float ang = hash12(fc + 3.0) * 3.14159;
    float furrow = sin(dot(fp, vec2(cos(ang), sin(ang))) * 1.35);
    field *= (0.82 + 0.36 * vnoise(p * 0.03)) * (1.0 + 0.13 * furrow * saturate(1.0 - px * 0.8));
    vec2 hedge = abs(fract(fp / vec2(210.0, 150.0)) - 0.5) * vec2(210.0, 150.0);
    if (max(hedge.x - 100.0, hedge.y - 71.0) > 0.0) field = vec3(0.075, 0.05, 0.028);
    vec3 floorC = vec3(0.100, 0.072, 0.047) * (0.7 + 0.6 * vnoise(p * 0.8));
    alb = mix(field, floorC, forestness(p));
    // dull the far woods into one mass
    if (px > 3.0) alb = mix(alb, vec3(0.068, 0.058, 0.048), forestness(p) * saturate((px - 3.0) / 5.0));
    // farm ponds
    float pond = vnoise(p / 90.0 + 31.0) + 0.04 * vnoise(p / 11.0);
    if (pond > 0.925 && forestness(p) < 0.4) { alb = pond > 0.94 ? vec3(0.02, 0.025, 0.022) : vec3(0.11, 0.08, 0.05); rough = pond > 0.94 ? 0.06 : 0.8; }
  }
  // the highway the fibre follows
  if (z > 520.0 && z < 5915.0 && rd_ < 15.0) {
    alb = vec3(0.065, 0.062, 0.058) * (0.85 + 0.3 * vnoise(p * 0.5)); rough = 0.6;
    float lane = p.x - routeX(z);
    if (abs(abs(lane) - 1.2) < 0.18 + px * 0.5) alb = vec3(0.5, 0.36, 0.05);
    if (abs(abs(lane) - 12.4) < 0.18 + px * 0.5) alb = vec3(0.55);
    if (abs(abs(lane) - 6.8) < 0.15 + px * 0.5 && fract(z / 14.0) < 0.4) alb = vec3(0.55);
    if (abs(lane) < 1.0) alb = vec3(0.13, 0.1, 0.05);
  }
}

// ---------------------------------------------------------------- shading
vec3 facade(float id, vec3 p, vec3 q, inout vec3 n, inout float rough, inout vec3 F0, inout float metal, inout vec3 emis, float px) {
  int k = int(floor(id));
  vec3 alb = vec3(0.3);
  float detail = saturate(1.6 - px * 2.0);
  if (k == 1) {
    if (n.y > 0.5) {
      // white membrane roof, walkways, a parapet
      alb = vec3(0.5, 0.49, 0.47) * (0.85 + 0.2 * fbm(p.xz * 0.08, 4)) * (1.0 - 0.12 * smoothstep(0.55, 0.7, fbm(p.xz * 0.4, 3)));
      vec2 e = HALL_HALF - abs(q.xz);
      if (min(e.x, e.y) < 1.1) alb = vec3(0.16, 0.165, 0.17);
      if (abs(mod(q.x + 15.0, 30.0) - 15.0) < 0.7) alb *= 0.55;
      alb *= 1.0 - 0.2 * smoothstep(0.47, 0.5, abs(fract(p.z / 3.0) - 0.5)) * detail;
      rough = 0.6;
    } else {
      float u = abs(n.x) > 0.5 ? p.z : p.x;
      float y = p.y;
      int hi = int(floor((id - 1.0) * 100.0 + 0.5));
      alb = vec3(0.52, 0.5, 0.47) * (0.93 + 0.12 * hash12(vec2(floor(u / 3.0), floor(y / 8.5))));
      if (y < 2.2) alb = vec3(0.17, 0.17, 0.17);
      if (y > 14.4 && y < 15.6) alb = hi % 2 == 0 ? vec3(0.09, 0.12, 0.16) : vec3(0.19, 0.16, 0.13);
      alb *= 1.0 - 0.3 * smoothstep(0.46, 0.5, abs(fract(u / 3.0) - 0.5)) * detail;
      // tall louvred intakes
      if (mod(u + 8.0, 36.0) < 16.0 && y > 3.0 && y < 13.0) { float l = fract(y / 0.45); alb = vec3(0.13, 0.135, 0.14) * (0.35 + 1.3 * l * detail + 0.6 * (1.0 - detail)); n = normalize(n + vec3(0.0, (l - 0.5) * 1.2 * detail, 0.0)); metal = 0.4; }
      rough = 0.45;
    }
  } else if (k == 2) {
    alb = vec3(0.42, 0.43, 0.43);
    if (n.y > 0.5) alb *= 0.8;
    else { float u = abs(n.x) > 0.5 ? p.z : p.x; alb *= 0.65 + 0.45 * mix(1.0, step(0.35, fract(p.y / 0.28)), detail) - 0.25 * step(0.45, abs(fract(u / 4.5) - 0.5)); }
    rough = clamp(0.5 + px * 0.3, 0.5, 0.9); metal = 0.3; F0 = vec3(0.3);
  } else if (k == 3) {
    alb = vec3(0.34, 0.36, 0.33);
    if (n.y < 0.5) { float u = abs(n.x) > 0.5 ? p.z : p.x; if (abs(n.x) > 0.5 && q.z < -2.0) alb *= 0.35 + 0.9 * mix(0.6, step(0.4, fract(p.y / 0.22)), detail); alb *= 1.0 - 0.25 * smoothstep(0.45, 0.5, abs(fract(u / 2.3) - 0.5)) * detail; }
    rough = 0.38; metal = 0.3;
  } else if (k == 4) {
    alb = vec3(0.12, 0.12, 0.125); rough = clamp(0.45 + px * 0.6, 0.45, 0.95); metal = 0.35; F0 = vec3(0.25);
    if (fract(id) > 0.4) {
      // fan seen from above
      float r = length(q.xz), a = atan(q.z, q.x);
      float blade = smoothstep(0.1, 0.5, sin(a * 7.0 + uTime * 23.0 + r * 3.0));
      alb = r > 0.88 ? vec3(0.4) : r < 0.18 ? vec3(0.2) : vec3(0.012) + vec3(0.05) * blade;
      metal = 0.2;
    }
  } else if (k == 5) {
    alb = vec3(0.55, 0.55, 0.53);
    if (n.y < 0.5) { float u = abs(n.x) > 0.5 ? p.z : p.x; alb = mix(vec3(0.5), vec3(0.09, 0.1, 0.11) * (0.6 + 0.9 * mix(0.5, step(0.5, fract(u / 0.14)), detail)), step(p.y, 2.9) * step(0.8, p.y)); }
    rough = 0.4; metal = 0.25;
  } else if (k == 6) {
    alb = vec3(0.48, 0.45, 0.4) * (0.85 + 0.25 * vnoise3(p * 0.4));
    float w = id - 6.0;
    if (w > 0.1) { alb = vec3(0.4, 0.41, 0.42); if (w > 0.4) { float r = length(q.xz); alb = r > 0.9 ? vec3(0.4) : vec3(0.015) + vec3(0.07) * smoothstep(0.1, 0.5, sin(atan(q.z, q.x) * 8.0 + uTime * 11.0)); } }
    else if (n.y < 0.5 && p.y < 4.5) alb *= 0.3 + 0.9 * mix(0.6, step(0.3, fract(p.y / 0.4)), detail);
    alb *= 1.0 - 0.35 * smoothstep(9.0, 11.0, p.y) * smoothstep(0.4, 0.8, vnoise(vec2(p.x + p.z, 0.0) * 0.7));
    rough = 0.6;
  } else if (k == 8) {
    alb = fract(id) > 0.4 ? vec3(0.4, 0.37, 0.28) : fract(id) > 0.1 ? vec3(0.17, 0.2, 0.2) * (0.5 + mix(0.5, step(0.5, fract(p.x / 0.3)), detail)) : vec3(0.2, 0.25, 0.25);
    rough = 0.35; metal = 0.3;
  } else if (k == 9) {
    alb = vec3(0.16, 0.07, 0.045); rough = 0.12; F0 = vec3(0.05);
    alb *= 0.7 + 0.6 * mix(0.5, step(0.45, fract(q.y / 0.3)), detail);
  } else if (k == 10) {
    alb = vec3(0.36, 0.31, 0.26);
    if (fract(id) > 0.4) alb = vec3(0.36, 0.34, 0.31);
    else if (n.y < 0.5) {
      float u = abs(n.x) > 0.5 ? p.z : p.x;
      if (abs(fract(p.y / 3.3) - 0.55) < 0.28 && abs(fract(u / 2.1) - 0.5) < 0.42) { alb = vec3(0.012, 0.018, 0.025); rough = 0.04; F0 = vec3(0.08); }
    } else alb = vec3(0.2);
    rough = max(rough, 0.04);
  } else if (k == 11) {
    float w = fract(id);
    alb = w > 0.5 ? vec3(0.5, 0.08, 0.05) : w > 0.3 ? vec3(0.62, 0.6, 0.55) : w > 0.1 ? vec3(0.09, 0.062, 0.042) : vec3(0.27, 0.21, 0.15) * (0.7 + 0.6 * hash12(floor(vec2(p.z / 0.3, p.x))));
    rough = 0.75;
  } else if (k == 20 || k == 21) {
    float h = fract(id);
    alb = mix(vec3(0.62, 0.57, 0.5), vec3(0.45, 0.28, 0.2), step(0.7, h));
    if (h > 0.35 && h < 0.5) alb = vec3(0.7, 0.72, 0.72);
    if (n.y < 0.5 && k == 20) {
      float u = abs(n.x) > 0.5 ? p.z : p.x;
      float fl = fract(p.y / 3.2), bay = fract(u / 3.6), det = saturate(1.9 - px * 1.5);
      vec3 hs = hash32(floor(vec2(u / 3.6, p.y / 3.2)) + h * 41.0);
      vec3 wall = alb;
      vec3 pane = hs.x > 0.74 ? vec3(0.34, 0.28, 0.2) * (0.45 + hs.y) : vec3(0.016, 0.026, 0.036) * (0.6 + 0.9 * hs.z);
      if (p.y < 6.4) {
        // the ground floors: shopfronts under awnings
        alb = fract(p.y / 6.4) > 0.55 ? (hs.y > 0.6 ? vec3(0.05, 0.12, 0.16) : wall * 0.8) : vec3(0.02, 0.024, 0.028) + 0.05 * step(0.9, bay);
        rough = 0.3;
      } else if (n.z > 0.5) {
        // the ocean front: balcony over balcony, glass balustrades, deep shade under each slab
        vec3 c = pane * (fl > 0.7 ? 0.3 : 1.0);
        rough = 0.07; F0 = vec3(0.08);
        if (fl < 0.4) c = mix(vec3(0.085, 0.14, 0.15), c, 0.3);
        if (abs(fl - 0.41) < 0.028) { c = vec3(0.62); rough = 0.4; }
        if (fl < 0.12 || fl > 0.95) { c = wall * 1.18; rough = 0.55; F0 = vec3(0.04); }
        if (abs(bay - 0.5) > 0.462) { c = wall * (0.72 + 0.4 * step(0.5, bay)); rough = 0.55; F0 = vec3(0.04); }
        alb = mix(mix(pane * 0.7, wall, 0.46), c, det);
      } else {
        bool pn = abs(fl - 0.55) < 0.29 && abs(bay - 0.5) < 0.34;
        if (pn) { alb = pane; rough = 0.05; F0 = vec3(0.09); if (abs(bay - 0.5) < 0.015) alb = wall * 0.7; }
        else alb = wall * (fl < 0.1 ? 1.15 : (0.93 + 0.1 * hash12(floor(vec2(u / 7.2, p.y / 3.2)))));
        alb = mix(mix(wall, pane, 0.34), alb, det);
      }
      if (p.y > 6.4 && hs.x > 0.955 && fl > 0.12 && fl < 0.7) emis = vec3(1.0, 0.62, 0.3) * 0.45 * mix(0.3, 1.0, det);
    } else alb = vec3(0.3, 0.29, 0.28) * (0.85 + 0.3 * vnoise(p.xz * 0.5));
  } else if (k == 30) {
    float h = fract(id);
    if (n.y > 0.15) { alb = (h < 0.4 ? vec3(0.075, 0.07, 0.07) : h < 0.7 ? vec3(0.16, 0.085, 0.055) : vec3(0.1, 0.11, 0.13)) * (0.8 + 0.4 * hash12(floor(p.xz * 2.2))); rough = 0.7; }
    else {
      alb = h < 0.25 ? vec3(0.7, 0.68, 0.64) : h < 0.5 ? vec3(0.45, 0.2, 0.13) : h < 0.75 ? vec3(0.36, 0.42, 0.47) : vec3(0.55, 0.45, 0.3);
      float u = abs(n.x) > 0.5 ? q.z : q.x;
      if (abs(fract(q.y / 2.7) - 0.52) < 0.22 && abs(fract(u / 2.2) - 0.5) < 0.2) { alb = vec3(0.015, 0.02, 0.03); rough = 0.05; F0 = vec3(0.08); }
      rough = max(rough, 0.05);
    }
  } else if (k == 31) {
    float h = fract(id);
    if (n.y > 0.5) { alb = (h < 0.5 ? vec3(0.36, 0.34, 0.31) : vec3(0.13, 0.12, 0.115)) * (0.85 + 0.3 * vnoise(p.xz * 0.8)); }
    else {
      alb = h < 0.4 ? vec3(0.42, 0.22, 0.14) : h < 0.7 ? vec3(0.58, 0.52, 0.42) : vec3(0.36, 0.37, 0.38);
      float u = abs(n.x) > 0.5 ? p.z : p.x;
      if (abs(fract(p.y / 3.2) - 0.55) < 0.24 && abs(fract(u / 2.6) - 0.5) < 0.34) { alb = vec3(0.016, 0.022, 0.03); rough = 0.05; F0 = vec3(0.08); }
    }
    rough = max(rough, 0.05);
  } else if (k == 40) {
    float h = fract(id);
    vec3 paint = h < 0.22 ? vec3(0.6) : h < 0.4 ? vec3(0.025) : h < 0.55 ? vec3(0.28, 0.02, 0.015) : h < 0.7 ? vec3(0.03, 0.09, 0.22) : vec3(0.22, 0.23, 0.25);
    alb = paint; rough = 0.14; F0 = vec3(0.06);
  } else if (k == 41) {
    alb = vec3(0.012, 0.016, 0.022); rough = 0.03; F0 = vec3(0.09);
  } else if (k >= 50) {
    int kind = k - 50;
    float h = fract(id);
    alb = kind == 2 ? vec3(0.034, 0.056, 0.030) * (0.7 + h) : kind == 3 ? vec3(0.125, 0.074, 0.044) * (0.6 + h) : vec3(0.098, 0.087, 0.078) * (0.65 + 0.8 * h);
    alb *= 0.75 + 0.5 * vnoise3(p * 2.7);
    rough = 0.85; F0 = vec3(0.02);
  }
  return alb;
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  // Two passes through the same code, the eye ray and then the ray to the sun: the D3D compiler
  // inlines every trace at every call, and with one call each this shader compiles far faster.
  Hit hit;
  hit.t = 60000.0; hit.n = vec3(0.0, 1.0, 0.0); hit.id = -1.0; hit.q = vec3(0.0);
  if (rd.y < -1e-5) { float tg = -ro.y / rd.y; if (tg < hit.t) { hit.t = tg; hit.id = 0.0; } }
  float depth = 60000.0;
  vec3 p = vec3(0.0), sp = vec3(0.0);
  vec3 n = vec3(0.0, 1.0, 0.0);
  vec3 alb = vec3(0.0), F0 = vec3(0.035), emis = vec3(0.0);
  float rough = 0.8, metal = 0.0, px = 0.0, ndl = 0.0, sh = 1.0;
  bool tree = false;
  vec3 ird = 1.0 / rd;
  for (int pass = uZero; pass < 2; pass++) {
    bool eye = pass == 0;
    vec3 o = eye ? ro : sp, d = eye ? rd : SUN;
    vec3 inv = 1.0 / d;
    Hit h = hit;
    if (!eye) { h.t = 700.0; h.n = n; h.id = -1.0; h.q = vec3(0.0); }
    traceCampus(o, d, inv, h);
    if (eye || (h.id < 0.0 && p.z > 5300.0)) {
      traceHotels(o, d, inv, h);
      if (!eye || ro.z > 4500.0) tracePier(o, d, inv, h);
    }
    if (eye || (h.id < 0.0 && hit.t < 5000.0)) {
      if (!eye) h.t = 120.0;
      traceSmall(o, d, inv, eye ? 150 : 12, h);
    }
    if (!eye) { sh = h.id < 0.0 ? 1.0 : (h.id >= 50.0 ? 0.18 : 0.0); break; }

    hit = h;
    depth = hit.t;
    p = ro + rd * hit.t;
    if (hit.id < 0.0) break;
    n = hit.n;
    px = hit.t * 2.0 * uTanFov / uRes.y;
    if (hit.id == 0.0) ground(p.xz, hit.t, alb, n, rough, F0, emis);
    else alb = facade(hit.id, p, hit.q, n, rough, F0, metal, emis, px);
    if (metal > 0.0) F0 = mix(F0, alb, metal);
    ndl = dot(n, SUN);
    tree = hit.id >= 50.0;
    // long December shadows
    if (!(ndl > -0.2)) break;
    sp = p + (hit.id == 0.0 ? vec3(0.0, 0.03, 0.0) : n * (tree ? 0.8 : 0.06));
  }

  vec3 col;
  if (hit.id < 0.0) {
    col = sky(rd);
    // the Blue Ridge, low on the north-western horizon
    float az = atan(rd.x, -rd.z);
    float ridge = 0.006 + 0.021 * fbm(vec2(az * 7.0, 1.0), 4) * smoothstep(1.3, -0.4, az);
    if (rd.y < ridge && rd.z < 0.4) col = mix(hazeCol(rd) * vec3(0.55, 0.66, 0.85), col, 0.25 + 0.35 * smoothstep(ridge - 0.008, ridge, rd.y));
    return vec4(col, 60000.0);
  }
  float ao = hit.id == 0.0 ? mix(1.0, 0.55, tree ? 1.0 : 0.0) : (n.y > 0.5 ? 1.0 : 0.62 + 0.38 * saturate(p.y / 9.0));
  if (hit.id == 0.0 && !inCampus(p.xz) && p.z < 5600.0) ao *= 1.0 - 0.35 * forestness(p.xz);
  if (tree) ao = 0.45 + 0.55 * saturate(hit.q.y * 0.5 + 0.55);

  // broad cloud shadows lying across the country; the campus itself is in a clear patch
  float cloud = smoothstep(0.47, 0.66, fbm(p.xz / vec2(900.0, 620.0) + vec2(4.3, 9.1) + uTime * 0.006, 4)) * smoothstep(520.0, 1000.0, length(p.xz));
  sh *= 1.0 - 0.82 * cloud;
  vec3 V = -rd;
  col = brdf(n, V, SUN, alb, rough, F0, metal, SUNC * sh);
  // crowns pass a little light through from behind
  if (tree) col += alb * SUNC * 0.07 * sh * pow(saturate(dot(rd, SUN) * 0.5 + 0.5), 3.0) + alb * SUNC * 0.035 * sh * saturate(ndl * 0.5 + 0.5);
  vec3 skyAmb = mix(vec3(0.30, 0.24, 0.18), vec3(0.42, 0.56, 0.84), n.y * 0.5 + 0.5);
  col += alb * (1.0 - metal) * skyAmb * 0.78 * ao;
  vec3 R = reflect(rd, n);
  R.y = abs(R.y);
  col += envBRDF(F0, rough, saturate(dot(n, V))) * mix(sky(R), vec3(0.42, 0.45, 0.52), saturate(rough * 1.3)) * ao;
  // glitter on water
  if (rough < 0.12 && hit.id == 0.0) col += SUNC * sh * pow(max(dot(reflect(rd, n), SUN), 0.0), 220.0) * 0.5 * F_Schlick(saturate(dot(n, V)), F0).r * 12.0;
  col += emis;
  if (hit.id > 0.0) col = min(col, vec3(3.2));

  // the cable coming up out of the sea
  if (hit.id == 0.0 && p.z >= 5935.0 && p.z < 6190.0) {
    float d = abs(p.x - routeX(5900.0));
    float lw = max(0.3, px * 1.0);
    float behind = p.z - uHead;
    col += AMB * exp(-d * d / (lw * lw)) * (0.1 + (behind > 0.0 ? uHeadGain * 1.6 * exp(-behind / 90.0) : 0.0)) * (p.z > 6000.0 ? 0.55 : 1.0);
  }
  // our light, running up the trench beside the road
  if (hit.id == 0.0 && p.z < 5935.0) {
    float d = routeDist(p.xz) - (p.z > 520.0 ? 0.0 : 0.0);
    float behind = p.z - uHead;
    float lw = max(0.35, px * 1.1);
    float line = exp(-d * d / (lw * lw));
    col += AMB * line * 0.16;
    if (behind > 0.0) col += AMB * uHeadGain * (line * exp(-behind / 380.0) * 5.0 + exp(-d * d / (lw * lw * 40.0)) * exp(-behind / 120.0) * 0.5) * (0.4 + 0.6 * hash12(vec2(floor(behind / 14.0), 5.0)));
  }

  // aerial perspective, thicker near the ground
  float h = 0.5 * (ro.y + p.y);
  float fog = 1.0 - exp(-hit.t * 0.00005 * exp(-max(h, 0.0) / 900.0) - hit.t * 0.00001);
  col = mix(col, hazeCol(rd) * 0.85, fog);

  // vapour rolling off the cooling towers
  if (hit.t > 5.0) {
    vec2 hb = iBox(ro, ird, vec3(335.0, 18.0, -335.0), vec3(520.0, 75.0, -130.0));
    float a = max(hb.x, 0.0), b = min(hb.y, hit.t);
    if (b > a) {
      float st = (b - a) / 28.0;
      float jit = hash13(vec3(gl_FragCoord.xy, uJitter.x * 31.0 + uTime));
      float tr = 1.0;
      vec3 acc = vec3(0.0);
      for (int i = uZero; i < 28; i++) {
        vec3 q = ro + rd * (a + st * (float(i) + jit));
        float up = q.y - 20.0;
        float drift = up * 1.7;
        vec2 c = vec2(q.x - 348.0 - drift, mod(q.z + 318.0 + 11.0, 22.0) - 11.0);
        float cell = floor((q.z + 318.0 + 11.0) / 22.0);
        if (cell < 0.0 || cell > 7.0) continue;
        float wid = 5.0 + up * 0.35;
        float r = length(c) / wid;
        if (r > 1.5) continue;
        float nz = fbm3(vec3(q.x - uTime * 7.0, q.y - uTime * 5.0, q.z) * 0.12, 4);
        float dens = saturate((nz - 0.3 - 0.3 * r) * 4.0) * smoothstep(52.0, 15.0, up) * 0.17;
        float al = 1.0 - exp(-dens * st);
        acc += tr * al * (vec3(1.0, 0.74, 0.52) * (0.95 + 0.8 * saturate((0.6 - r) + up * 0.01)) + vec3(0.12, 0.17, 0.28));
        tr *= 1.0 - al;
      }
      col = col * tr + acc;
    }
  }
  return vec4(col, depth);
}
