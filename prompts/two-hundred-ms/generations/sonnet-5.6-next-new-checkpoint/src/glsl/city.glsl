// A wet December night in a Basque river town. Units metres, +x runs from the balcony toward the mast.
uniform float uFront;       // radius of the leading 3.5 GHz wavefront (m)
uniform float uWaveGain;
uniform float uCutaway;     // 0 radome closed, 1 drawn clear so the array shows
uniform vec3 uPhone;
uniform float uNear;        // 1 while the lens is near the balcony
uniform sampler2D tData;    // row 1: the ciphertext record
uniform sampler2D tCount;   // the like count, lettered

const float CELL = 16.0;
const vec2 GRID0 = vec2(-16.0, -8.0);
const vec2 MASTXZ = vec2(292.0, -70.0);
const vec3 MASTF = vec3(-0.9724, 0.0, 0.2332);   // main panel faces the phone
const float RIVER_HW = 27.0;
const float LAMBDA = 0.0857;
const vec3 LAMP = vec3(1.0, 0.63, 0.33);
const vec3 WAVE = vec3(1.0, 0.56, 0.18);

float riverX(float z) { return 152.0 + 20.0 * sin(z * 0.011 + 0.8); }

float symbolAmp(float n) {
  int i = int(mod(n, 220.0));
  float b = floor(texelFetch(tData, ivec2(i, 1), 0).r * 255.0 + 0.5);
  return 0.3 + 0.7 * mod(b, 16.0) / 15.0;
}

// ---------------------------------------------------------------- the town plan
struct Bld { vec2 lo, hi; float h, rh; int style; vec3 seed; bool ok; };

Bld building(vec2 id) {
  Bld b;
  vec2 lo = GRID0 + id * CELL;
  vec2 mn = vec2(mod(id.x, 3.0) < 0.5 ? 3.6 : 0.12, mod(id.y, 2.0) < 0.5 ? 2.8 : 0.12);
  vec2 mx = vec2(mod(id.x, 3.0) > 1.5 ? 3.6 : 0.12, mod(id.y, 2.0) > 0.5 ? 2.8 : 0.12);
  b.lo = lo + mn; b.hi = lo + CELL - mx;
  b.seed = hash32(id + 41.7);
  b.h = 11.5 + 9.0 * b.seed.x + (b.seed.y > 0.93 ? 8.0 : 0.0);
  b.rh = b.seed.z > 0.22 ? 2.0 + 1.6 * b.seed.y : 0.0;
  b.style = int(hash12(id + 9.0) * 5.0);
  vec2 c = lo + 0.5 * CELL;
  b.ok = abs(c.x - riverX(c.y)) > RIVER_HW + 9.0;
  // open view in front of the balcony, and a clear corridor under the lens
  if (id.x > 0.5 && id.x < 3.5 && abs(id.y) < 1.5) b.h = min(b.h, 8.5 + 2.0 * b.seed.x);
  if (abs(id.x - 1.0) < 0.5 && abs(id.y) < 0.5) b.ok = false;
  float along = clamp(c.x / 292.0, 0.0, 1.0);
  if (abs(c.y - along * -70.0) < 22.0 && c.x > 40.0 && c.x < 300.0) b.h = min(b.h, 20.0);
  if (abs(id.x) < 0.5 && abs(id.y) < 0.5) { b.lo = vec2(-15.5, -7.8); b.hi = vec2(-0.9, 7.8); b.h = 19.2; b.rh = 2.6; b.style = 1; b.ok = true; }
  if (abs(id.x - 19.0) < 0.5 && abs(id.y + 4.0) < 0.5) { b.lo = vec2(284.5, -78.0); b.hi = vec2(299.5, -62.0); b.h = 24.0; b.rh = 0.0; b.ok = true; }
  return b;
}

struct Hit { float t; vec3 n; int m; vec2 id; vec3 q; };

void boxH(inout Hit h, vec3 ro, vec3 inv, vec3 mn, vec3 mx, int m) {
  vec2 a = iBox(ro, inv, mn, mx);
  if (a.x < a.y && a.x > 0.0 && a.x < h.t) { h.t = a.x; h.n = boxNormal(ro + a.x / inv, mn, mx); h.m = m; h.q = ro + a.x / inv - 0.5 * (mn + mx); }
}

// pitched roof: a prism with its ridge along the longer side
void roofH(inout Hit h, vec3 ro, vec3 rd, Bld b) {
  vec2 c = 0.5 * (b.lo + b.hi), e = 0.5 * (b.hi - b.lo) + vec2(0.25);
  bool alongX = e.x >= e.y;
  float half_ = alongX ? e.y : e.x;
  vec3 nA = normalize(alongX ? vec3(0.0, half_, b.rh) : vec3(b.rh, half_, 0.0));
  vec3 nB = normalize(alongX ? vec3(0.0, half_, -b.rh) : vec3(-b.rh, half_, 0.0));
  vec3 ridge = vec3(c.x, b.h + b.rh, c.y);
  vec3 N[5] = vec3[5](nA, nB, alongX ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), alongX ? vec3(-1.0, 0.0, 0.0) : vec3(0.0, 0.0, -1.0), vec3(0.0, -1.0, 0.0));
  float D[5] = float[5](dot(nA, ridge), dot(nB, ridge), (alongX ? c.x + e.x : c.y + e.y), (alongX ? -(c.x - e.x) : -(c.y - e.y)), -b.h);
  float t0 = -1e9, t1 = 1e9; int ent = -1;
  for (int i = uZero; i < 5; i++) {
    float den = dot(N[i], rd), dist = D[i] - dot(N[i], ro);
    if (abs(den) < 1e-6) { if (dist < 0.0) return; continue; }
    float t = dist / den;
    if (den < 0.0) { if (t > t0) { t0 = t; ent = i; } } else t1 = min(t1, t);
  }
  if (t0 < t1 && t0 > 0.0 && t0 < h.t && ent >= 0) { h.t = t0; h.n = N[ent]; h.m = ent < 2 ? 2 : 1; h.q = ro + rd * t0; }
}

void cylH(inout Hit h, vec3 ro, vec3 rd, vec2 c, float r, float y0, float y1, int m) {
  vec2 a = iCylY(ro, rd, c, r);
  if (a.x < a.y && a.x > 0.0 && a.x < h.t) {
    vec3 p = ro + rd * a.x;
    if (p.y > y0 && p.y < y1) { h.t = a.x; h.n = normalize(vec3(p.x - c.x, 0.0, p.z - c.y)); h.m = m; h.q = p; }
  }
}

// ---------------------------------------------------------------- the mast on its roof
void mastH(inout Hit h, vec3 ro, vec3 rd) {
  vec2 bs = iSphere(ro, rd, vec3(MASTXZ.x, 28.8, MASTXZ.y), 6.2);
  if (!(bs.x < bs.y && bs.y > 0.0 && bs.x < h.t)) return;
  cylH(h, ro, rd, MASTXZ, 0.085, 24.0, 33.0, 8);
  for (int k = uZero; k < 3; k++) {
    float a = float(k) * 2.0944;
    vec3 f = vec3(MASTF.x * cos(a) - MASTF.z * sin(a), 0.0, MASTF.x * sin(a) + MASTF.z * cos(a));
    vec3 r = vec3(f.z, 0.0, -f.x);
    vec3 c = vec3(MASTXZ.x, 31.2, MASTXZ.y) + f * 0.36;
    vec3 q = ro - c;
    vec3 lo_ = vec3(dot(q, r), q.y, dot(q, f)), ld = vec3(dot(rd, r), rd.y, dot(rd, f));
    vec3 inv = 1.0 / (ld + vec3(1e-7) * step(abs(ld), vec3(1e-7)));
    Hit l = h;
    boxH(l, lo_, inv, vec3(-0.232, -0.41, -0.09), vec3(0.232, 0.41, 0.09), k == 0 ? 6 : 7);
    boxH(l, lo_, inv, vec3(-0.18, -0.9, -0.2), vec3(0.18, -0.47, -0.02), 9);   // radio unit
    boxH(l, lo_, inv, vec3(-0.03, -0.35, -0.29), vec3(0.03, -0.28, -0.09), 8); // brackets
    boxH(l, lo_, inv, vec3(-0.03, 0.28, -0.29), vec3(0.03, 0.35, -0.09), 8);
    if (l.t < h.t) { h = l; h.n = l.n.x * r + l.n.y * vec3(0.0, 1.0, 0.0) + l.n.z * f; h.id = vec2(float(k), 0.0); }
  }
  vec3 inv0 = 1.0 / (rd + vec3(1e-7) * step(abs(rd), vec3(1e-7)));
  boxH(h, ro, inv0, vec3(293.1, 24.0, -71.9), vec3(294.1, 25.55, -70.9), 9);    // cabinets
  boxH(h, ro, inv0, vec3(293.1, 24.0, -70.6), vec3(294.1, 25.3, -69.8), 9);
  boxH(h, ro, inv0, vec3(291.7, 24.0, -70.3), vec3(292.3, 24.12, -69.7), 8);    // base plate
  boxH(h, ro, inv0, vec3(291.85, 24.02, -69.9), vec3(293.2, 24.09, -69.76), 8); // cable tray
  cylH(h, ro, rd, MASTXZ + vec2(-0.02, 0.11), 0.014, 24.0, 30.4, 10);          // fibre
  cylH(h, ro, rd, MASTXZ + vec2(0.07, 0.085), 0.019, 24.0, 30.4, 11);          // power
  // a band clamp every half metre, with a tie round each lead
  for (int k = uZero; k < 36; k++) {            // one call site: the compiler builds the shape once
    int w = k % 3;
    float y = 24.35 + 0.5 * float(k / 3) + (w == 0 ? 0.0 : 0.006);
    vec2 c = MASTXZ + (w == 0 ? vec2(0.0) : (w == 1 ? vec2(-0.02, 0.11) : vec2(0.07, 0.085)));
    cylH(h, ro, rd, c, w == 0 ? 0.094 : (w == 1 ? 0.0175 : 0.0225), y, y + (w == 0 ? 0.032 : 0.018), w == 0 ? 8 : 11);
  }
}

// ---------------------------------------------------------------- ray through the town
Hit trace(vec3 ro, vec3 rd, float tmax, bool detail) {
  Hit h; h.t = tmax; h.m = -1; h.n = vec3(0.0, 1.0, 0.0); h.id = vec2(0.0); h.q = vec3(0.0);
  vec3 sd = rd + vec3(1e-7) * step(abs(rd), vec3(1e-7));
  vec3 inv = 1.0 / sd;

  // ground, quays and river
  if (rd.y < 0.0) {
    float t = -ro.y / rd.y;
    if (t > 0.0 && t < h.t) {
      vec3 p = ro + rd * t;
      if (abs(p.x - riverX(p.z)) < RIVER_HW) {
        float t2 = (-5.0 - ro.y) / rd.y;
        vec3 p2 = ro + rd * t2;
        if (abs(p2.x - riverX(p2.z)) < RIVER_HW) { h.t = t2; h.m = 4; h.n = vec3(0.0, 1.0, 0.0); }
        else {
          float edge = riverX(p2.z) + (p2.x > riverX(p2.z) ? RIVER_HW : -RIVER_HW);
          float tw = clamp((edge - ro.x) * inv.x, t, t2);
          h.t = tw; h.m = 5; h.n = vec3(rd.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0);
        }
      } else { h.t = t; h.m = 3; h.n = vec3(0.0, 1.0, 0.0); }
    }
  }
  // two river bridges
  for (int i = uZero; i < 2; i++) {
    float zb = i == 0 ? -118.0 : 24.0;
    float xc = riverX(zb);
    boxH(h, ro, inv, vec3(xc - 33.0, -0.9, zb - 4.5), vec3(xc + 33.0, 0.25, zb + 4.5), 12);
    boxH(h, ro, inv, vec3(xc - 13.0, -5.0, zb - 3.8), vec3(xc - 10.5, -0.9, zb + 3.8), 12);
    boxH(h, ro, inv, vec3(xc + 10.5, -5.0, zb - 3.8), vec3(xc + 13.0, -0.9, zb + 3.8), 12);
    // arch ribs
    for (int s = uZero; s < 2; s++) {
      float zr = zb + (s == 0 ? -4.4 : 4.4);
      float tp = (zr - ro.z) * inv.z;
      if (tp > 0.0 && tp < h.t) {
        vec3 p = ro + rd * tp;
        float u = (p.x - xc) / 30.0;
        if (abs(u) < 1.0) {
          float ya = 9.0 * (1.0 - u * u);
          float hang = abs(fract(p.x / 4.0) - 0.5) * 4.0;
          if (abs(p.y - ya - 0.25) < 0.28 || (p.y < ya && p.y > 0.2 && hang > 1.955)) { h.t = tp; h.m = 13; h.n = vec3(0.0, 0.0, rd.z > 0.0 ? -1.0 : 1.0); h.q = p; }
        }
      }
    }
  }
  if (detail) mastH(h, ro, rd);

  // buildings: march the block grid
  float tTop = rd.y < 0.0 ? max((34.0 - ro.y) * inv.y, 0.0) : 0.0;
  float tEnd = rd.y > 0.0 ? min((34.0 - ro.y) * inv.y, h.t) : h.t;
  if (tTop < tEnd) {
    vec3 p0 = ro + rd * (tTop + 0.001);
    vec2 id = floor((p0.xz - GRID0) / CELL);
    vec2 stp = sign(sd.xz);
    vec2 tdelta = abs(CELL * inv.xz);
    vec2 tnext = (GRID0 + (id + step(vec2(0.0), sd.xz)) * CELL - ro.xz) * inv.xz;
    int N = detail ? (uLive == 1 ? 34 : 52) : (uLive == 1 ? 12 : 22);
    for (int i = uZero; i < N; i++) {
      Bld b = building(id);
      float entry = max(min(tnext.x - tdelta.x, tnext.y - tdelta.y), 0.0);
      if (b.ok) {
        Hit l = h;
        boxH(l, ro, inv, vec3(b.lo.x, -0.5, b.lo.y), vec3(b.hi.x, b.h, b.hi.y), 1);
        if (b.rh > 0.0) roofH(l, ro, rd, b);
        else if (detail) {
          // parapet and rooftop plant
          vec3 s2 = hash32(id + 77.0);
          vec2 c = mix(b.lo + 3.0, b.hi - 3.0, s2.xy);
          boxH(l, ro, inv, vec3(c.x - 1.3, b.h, c.y - 0.9), vec3(c.x + 1.3, b.h + 1.1 + s2.z, c.y + 0.9), 14);
        }
        if (detail && entry < 150.0) {
          for (int k = uZero; k < 3; k++) {
            vec3 s2 = hash32(id * 3.0 + float(k) * 7.31);
            vec2 c = mix(b.lo + 1.2, b.hi - 1.2, s2.xy);
            float top = b.h + b.rh * 0.75 + 0.9 + s2.z * 0.9;
            if (k < 2) {
              boxH(l, ro, inv, vec3(c.x - 0.36, b.h, c.y - 0.5), vec3(c.x + 0.36, top, c.y + 0.5), 15);
              boxH(l, ro, inv, vec3(c.x - 0.43, top, c.y - 0.57), vec3(c.x + 0.43, top + 0.09, c.y + 0.57), 14);
              cylH(l, ro, rd, c + vec2(0.0, 0.22), 0.11, top, top + 0.42, 14);
            } else if (s2.z > 0.4) {
              // satellite dish on a short pole
              vec3 dc = vec3(c.x, top + 0.2, c.y);
              vec3 nd = normalize(vec3(-0.25, 0.55, 0.8));
              float den = dot(rd, nd);
              float t = dot(dc - ro, nd) / (abs(den) > 1e-5 ? den : 1e-5);
              if (t > 0.0 && t < l.t && length(ro + rd * t - dc) < 0.42) { l.t = t; l.n = den < 0.0 ? nd : -nd; l.m = 16; l.q = ro + rd * t - dc; }
              cylH(l, ro, rd, c, 0.03, b.h, top + 0.2, 8);
            } else {
              cylH(l, ro, rd, c, 0.025, b.h, top + 2.2, 8);
              for (int y = uZero; y < 3; y++) boxH(l, ro, inv, vec3(c.x - 0.45, top + 1.2 + float(y) * 0.38, c.y - 0.015), vec3(c.x + 0.45, top + 1.23 + float(y) * 0.38, c.y + 0.015), 8);
            }
          }
        }
        if (l.t < h.t) { h = l; h.id = id; }
      }
      float te = min(tnext.x, tnext.y);
      if (te > min(h.t, tEnd)) break;
      if (tnext.x < tnext.y) { id.x += stp.x; tnext.x += tdelta.x; } else { id.y += stp.y; tnext.y += tdelta.y; }
    }
  }
  return h;
}

// ---------------------------------------------------------------- light
vec3 lampAt(vec3 p, vec3 n, vec3 lp) {
  vec3 L = lp - p; float d2 = dot(L, L);
  L /= sqrt(d2);
  float down = smoothstep(-0.1, 0.5, L.y);
  return LAMP * max(dot(n, L) * 0.85 + 0.15, 0.0) * 105.0 * down / (d2 + 9.0);
}
vec3 streetLight(vec3 p, vec3 n) {
  float sx = GRID0.x + floor((p.x - GRID0.x) / (3.0 * CELL) + 0.5) * 3.0 * CELL;
  float sz = GRID0.y + floor((p.z - GRID0.y) / (2.0 * CELL) + 0.5) * 2.0 * CELL;
  float lz = floor(p.z / 17.0) * 17.0, lx = floor(p.x / 17.0) * 17.0;
  return lampAt(p, n, vec3(sx, 6.8, lz)) + lampAt(p, n, vec3(sx, 6.8, lz + 17.0))
       + lampAt(p, n, vec3(lx, 6.8, sz)) + lampAt(p, n, vec3(lx + 17.0, 6.8, sz));
}

vec3 skyColor(vec3 rd) {
  float up = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.022, 0.022, 0.033), vec3(0.0035, 0.0072, 0.019), pow(saturate(up * 2.2), 0.6));
  // low cloud, lit from underneath by the town
  vec2 cp = rd.xz / (up + 0.09);
  float cl = fbm(cp * 0.9 + vec2(3.0, uTime * 0.004), 6);
  float cl2 = fbm(cp * 2.7 + 11.0, 5);
  float d = smoothstep(0.35, 0.78, cl * 0.75 + cl2 * 0.35);
  vec3 lit = mix(vec3(0.046, 0.034, 0.038), vec3(0.011, 0.016, 0.034), saturate(up * 2.6));
  c = mix(c, lit * (0.65 + 0.7 * cl2), d * smoothstep(-0.02, 0.12, rd.y));
  c += vec3(0.058, 0.036, 0.026) * exp(-up * 16.0);
  return c;
}

// distant hills ringing the town
vec3 backdrop(vec3 ro, vec3 rd) {
  vec3 sky = skyColor(rd);
  float az = atan(rd.z, rd.x);
  float el = rd.y / max(length(rd.xz), 1e-4);
  float ridge = 0.028 + 0.05 * fbm(vec2(az * 3.1, 1.7), 5) + 0.014 * vnoise(vec2(az * 23.0, 4.0));
  if (el < ridge) {
    float depth = (ridge - el);
    vec3 c = vec3(0.0042, 0.0052, 0.0075) * (0.6 + 0.8 * fbm(vec2(az * 90.0, el * 300.0), 3));
    // houses climbing the slopes
    vec2 g = vec2(az * 520.0, el * 520.0);
    vec2 id = floor(g);
    vec3 s = hash32(id + 11.0);
    float dens = smoothstep(0.012, 0.045, depth) * 0.8 + smoothstep(0.55, 0.75, vnoise(vec2(az * 11.0, el * 40.0))) * 0.35;
    if (s.z < dens * 0.3) {
      vec2 f = fract(g) - 0.5 - (s.xy - 0.5) * 0.5;
      c += (s.x > 0.8 ? vec3(0.65, 0.8, 1.0) : LAMP) * 0.55 * exp(-dot(f, f) * 28.0) * (0.35 + s.y);
    }
    return mix(c, sky, 0.28 + 0.25 * exp(-depth * 60.0));
  }
  return sky;
}

// interior mapping: a lit room seen through its window
vec3 room(vec2 uv, vec3 d, vec2 lo, vec2 hi, vec3 seed) {
  float depth = 3.6;
  float tu = ((d.x > 0.0 ? hi.x : lo.x) - uv.x) / (abs(d.x) > 1e-5 ? d.x : 1e-5);
  float tv = ((d.y > 0.0 ? hi.y : lo.y) - uv.y) / (abs(d.y) > 1e-5 ? d.y : 1e-5);
  float tw = depth / max(d.z, 1e-4);
  float t = min(tw, min(tu, tv));
  vec3 p = vec3(uv, 0.0) + d * t;
  vec2 c = 0.5 * (lo + hi);
  vec3 wall = seed.x < 0.34 ? vec3(0.62, 0.42, 0.26) : (seed.x < 0.67 ? vec3(0.55, 0.5, 0.42) : vec3(0.34, 0.4, 0.36));
  vec3 lampP = vec3(c.x + (seed.y - 0.5) * 1.6, hi.y - 0.45, depth * 0.55);
  vec3 lampC = seed.z < 0.72 ? vec3(1.0, 0.64, 0.33) : (seed.z < 0.9 ? vec3(1.0, 0.86, 0.68) : vec3(0.35, 0.5, 0.9) * 0.45);
  vec3 col = wall;
  if (t == tv && d.y > 0.0) col = vec3(0.7, 0.66, 0.6);
  else if (t == tv) col = vec3(0.16, 0.09, 0.05) * (0.7 + 0.6 * step(0.5, fract(p.z * 4.0)));
  else if (t == tw) {
    // furniture and pictures against the back wall
    float sofa = sdRRect(vec2(p.x - c.x - (seed.x - 0.5), p.y - lo.y - 0.42), vec2(0.8, 0.42), 0.12);
    float shelf = sdRRect(vec2(p.x - c.x + (seed.y - 0.5) * 2.2, p.y - lo.y - 1.0), vec2(0.34, 1.0), 0.02);
    float pic = sdRRect(vec2(p.x - c.x - (seed.z - 0.5), p.y - lo.y - 1.75), vec2(0.34, 0.24), 0.01);
    if (shelf < 0.0) col = vec3(0.14, 0.08, 0.045) + vec3(0.22, 0.14, 0.08) * step(0.6, hash12(floor(vec2(p.x * 17.0, p.y * 4.0)))) * step(0.25, fract(p.y * 4.0));
    if (pic < 0.0) col = 0.25 + 0.3 * hash33(vec3(seed * 40.0));
    if (sofa < 0.0) col = seed.y > 0.5 ? vec3(0.06, 0.08, 0.12) : vec3(0.16, 0.05, 0.03);
  }
  float r = length(p - lampP);
  float li = 2.1 / (0.55 + r * r * 0.55);
  vec3 out_ = col * lampC * li;
  // the lamp shade itself
  float ls = length(cross(lampP - vec3(uv, 0.0), normalize(d)));
  out_ += lampC * 3.0 * smoothstep(0.17, 0.08, ls);
  return out_;
}

struct Surf { vec3 col; vec3 F0; float refl; vec3 n; float rough; };

Surf shade(Hit h, vec3 ro, vec3 rd, bool detail) {
  Surf s;
  vec3 p = ro + rd * h.t;
  vec3 n = h.n;
  float foot = pxAt(h.t);
  vec3 alb = vec3(0.1); float rough = 0.7; vec3 emis = vec3(0.0); vec3 F0 = vec3(0.035);
  float wet = 1.0;
  s.refl = 0.0; s.rough = 0.4;
  float ao = 1.0;
  if (h.m == 1 || h.m == 2 || h.m == 14 || h.m == 15) {
    Bld b = building(h.id);
    int st = b.style;
    vec3 base = st == 0 ? vec3(0.30, 0.20, 0.11) : (st == 1 ? vec3(0.46, 0.43, 0.37) : (st == 2 ? vec3(0.25, 0.095, 0.055) : (st == 3 ? vec3(0.20, 0.21, 0.22) : vec3(0.38, 0.29, 0.20))));
    if (h.m == 1 && abs(n.y) < 0.5) {
      bool xf = abs(n.x) > 0.5;
      vec3 ua = xf ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
      float u = dot(p, ua);
      float sw = 2.25 + 0.3 * b.seed.x, fh = 3.1;
      vec2 cell = vec2(floor(u / sw), floor(p.y / fh));
      vec2 f = vec2(u - cell.x * sw, p.y - cell.y * fh);
      float grime = fbm(vec2(u * 0.7, p.y * 0.22), 4);
      float streak = vnoise(vec2(u * 9.0, p.y * 0.35));
      alb = base * (0.62 + 0.6 * grime) * (0.85 + 0.25 * streak);
      alb *= 1.0 - 0.35 * smoothstep(0.09, 0.0, abs(f.y - 0.06));           // string course
      float ledge = smoothstep(0.1, 0.05, abs(f.y - 0.17));
      alb = mix(alb, base * 1.5 + 0.05, ledge * 0.8);
      rough = 0.55;
      bool ground = cell.y < 0.5;
      vec2 wlo = ground ? vec2(0.2, 0.25) : vec2(0.55, 0.62), whi = ground ? vec2(sw - 0.2, 2.45) : vec2(sw - 0.55, 2.55);
      bool gallery = st == 1 && !ground && cell.y < floor(b.h / fh) - 0.5;
      if (gallery) { wlo = vec2(0.08, 0.5); whi = vec2(sw - 0.08, 2.78); alb = vec3(0.5, 0.49, 0.45) * (0.8 + 0.3 * grime); }
      vec3 seed = hash32(cell + h.id * 17.0 + (xf ? 5.0 : 0.0) + n.x * 3.0 + n.z * 7.0);
      bool inside = f.x > wlo.x && f.x < whi.x && f.y > wlo.y && f.y < whi.y && p.y < b.h - 0.45;
      // the tapper's own doorway, open and warm
      bool door = abs(h.id.x) < 0.5 && abs(h.id.y) < 0.5 && xf && n.x > 0.0 && p.z > -0.95 && p.z < 0.85 && p.y > 12.92 && p.y < 15.35;
      if (door) { inside = true; wlo = vec2(-0.95 - cell.x * sw, 12.92 - cell.y * fh); whi = vec2(0.85 - cell.x * sw, 15.35 - cell.y * fh); seed = vec3(0.1, 0.62, 0.3); }
      float lit = step(seed.x, ground ? 0.55 : 0.37);
      if (door) lit = 1.0;
      if (inside) {
        vec2 q = f - wlo, sz = whi - wlo;
        float frameW = gallery ? 0.045 : 0.065;
        float mull = gallery ? min(abs(fract(q.x / 0.52) - 0.5) * 0.52, abs(q.y - sz.y * 0.68)) : min(abs(q.x - sz.x * 0.5), abs(q.y - sz.y * 0.7));
        if (gallery) mull = min(0.26 - abs(fract(q.x / 0.52) - 0.5) * 0.52, abs(q.y - sz.y * 0.68));
        float edge = min(min(q.x, sz.x - q.x), min(q.y, sz.y - q.y));
        bool frame_ = edge < frameW || mull < frameW * 0.55;
        if (door) frame_ = edge < 0.075 || abs(q.x - sz.x * 0.5) < 0.04 || abs(fract(q.y / 0.56) - 0.5) > 0.472;
        vec3 d = vec3(dot(rd, ua), rd.y, -dot(rd, n));
        vec3 inner = vec3(0.004, 0.006, 0.01) + skyColor(reflect(rd, n)) * 0.15;
        if (lit > 0.5) {
          vec2 rlo = door ? wlo - vec2(0.9, 0.0) : vec2(0.05, 0.05), rhi = door ? whi + vec2(0.9, 0.35) : vec2(sw - 0.05, fh - 0.1);
          inner = room(f, d, rlo, rhi, seed);
          if (!door && seed.y > 0.55) {
            // curtains, drawn part way
            float open_ = (seed.z * 0.4 + 0.12) * sz.x;
            float c = step(min(q.x, sz.x - q.x), open_);
            vec3 cur = (seed.z > 0.5 ? vec3(0.55, 0.28, 0.12) : vec3(0.5, 0.45, 0.36)) * (0.6 + 0.4 * sin(q.x * 38.0)) * 0.9;
            inner = mix(inner, cur, c * 0.92);
          }
          inner *= door ? 0.42 : 1.15;
          if (door) inner = mix(inner, vec3(0.5, 0.3, 0.16) * (0.55 + 0.45 * sin(q.x * 44.0)) * 0.5, step(min(q.x, sz.x - q.x), 0.34) * 0.9);
        }
        float fres = 0.03 + 0.8 * pow(1.0 - saturate(dot(n, -rd)), 5.0);
        if (door) fres = 0.0;
        if (frame_) { alb = (gallery || b.seed.y > 0.4) ? vec3(0.55, 0.54, 0.5) : vec3(0.035, 0.03, 0.028); rough = 0.35; }
        else { alb = vec3(0.0); emis = inner * (1.0 - fres); s.refl = door ? 0.0 : fres + 0.03; s.rough = 0.02; F0 = vec3(0.04); }
      } else if (!ground && st != 1 && b.seed.z > 0.5 && f.y < 1.5 && f.x > 0.35 && f.x < sw - 0.35 && f.y > 0.42) {
        // iron balcony rail in front of the window
        float bar = step(0.4, abs(fract(f.x / 0.13) - 0.5)) + step(1.42, f.y);
        if (bar > 0.0) { alb = vec3(0.012); rough = 0.28; F0 = vec3(0.3); }
      }
      ao = 0.45 + 0.55 * smoothstep(0.0, 7.0, p.y);
      ao *= 0.7 + 0.3 * smoothstep(0.0, 0.5, b.h - p.y);
      wet = 0.45;
    } else if (h.m == 2) {
      // terracotta tile, glossy with rain
      bool alongX = (b.hi.x - b.lo.x) >= (b.hi.y - b.lo.y);
      float u = alongX ? p.x : p.z;
      float sl = (b.h + b.rh - p.y) / max(sqrt(1.0 - n.y * n.y), 0.15);
      float row = floor(sl / 0.34), colu = floor(u / 0.23 + 0.5 * mod(row, 2.0));
      vec3 th = hash32(vec2(colu, row) + h.id * 13.0);
      float res = smoothstep(0.16, 0.045, foot);
      vec3 tile = mix(vec3(0.20, 0.062, 0.030), vec3(0.33, 0.12, 0.05), th.x);
      if (th.y > 0.9) tile = vec3(0.12, 0.07, 0.05);
      if (b.style == 3) tile = vec3(0.06, 0.065, 0.075) * (0.8 + 0.5 * th.x);
      float moss = smoothstep(0.55, 0.8, fbm(p.xz * 0.7, 4));
      alb = mix(tile, vec3(0.045, 0.05, 0.025), moss * 0.55) * (0.75 + 0.4 * fbm(p.xz * 3.0, 3));
      float fu = fract(u / 0.23 + 0.5 * mod(row, 2.0)) - 0.5;
      float fs = fract(sl / 0.34);
      vec3 ua = alongX ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
      n = normalize(n + ua * sin(fu * TAU) * 0.55 * res + vec3(0.0, 1.0, 0.0) * (fs > 0.86 ? 0.5 : 0.0) * res);
      alb *= mix(1.0, (0.55 + 0.45 * smoothstep(0.0, 0.18, fs)) * (0.75 + 0.25 * cos(fu * TAU)), res);
      rough = 0.2 + 0.2 * moss;
      s.refl = 0.11 * (1.0 - moss); s.rough = 0.16;
      if (sl < 0.14) { alb = tile * 1.2; }
    } else if (h.m == 15) {
      alb = vec3(0.30, 0.17, 0.10) * (0.6 + 0.8 * vnoise(vec2((p.x + p.z) * 5.0, p.y * 11.0)));
      float course = step(0.1, abs(fract(p.y / 0.075) - 0.5));
      alb *= 0.6 + 0.4 * course;
    } else if (h.m == 14) {
      alb = vec3(0.12, 0.12, 0.125) * (0.7 + 0.6 * vnoise(p.xz * 4.0)); rough = 0.35; F0 = vec3(0.1);
    } else {
      // flat roof: gravel and standing water
      float pud = smoothstep(0.52, 0.64, fbm(p.xz * 0.33 + h.id, 4));
      alb = mix(vec3(0.075, 0.072, 0.068) * (0.5 + 1.0 * vnoise(p.xz * 22.0)), vec3(0.02), pud);
      rough = mix(0.65, 0.05, pud);
      s.refl = 0.02 + 0.3 * pud; s.rough = mix(0.3, 0.01, pud);
      float seam = smoothstep(0.035 + foot, 0.0, abs(fract(p.x / 1.05) - 0.5) * 1.05 - 0.5 + 0.03);
      alb = mix(alb, vec3(0.012), seam * 0.6);
      vec2 e = min(p.xz - b.lo, b.hi - p.xz);
      if (min(e.x, e.y) < 0.35) { alb = base * 0.8; s.refl = 0.02; rough = 0.4; }
    }
  } else if (h.m == 3) {
    float sx = abs(fract((p.x - GRID0.x) / (3.0 * CELL) + 0.5) - 0.5) * 3.0 * CELL;
    float sz = abs(fract((p.z - GRID0.y) / (2.0 * CELL) + 0.5) - 0.5) * 2.0 * CELL;
    bool road = sx < 2.4 || sz < 1.9;
    if (road) {
      alb = vec3(0.022, 0.022, 0.024) * (0.6 + 0.8 * vnoise(p.xz * 14.0));
      float dash = (sx < 0.07 && fract(p.z / 4.0) < 0.5) || (sz < 0.07 && fract(p.x / 4.0) < 0.5) ? 1.0 : 0.0;
      alb = mix(alb, vec3(0.35), dash * 0.7);
    } else {
      vec2 g = p.xz / 0.45;
      float joint = step(0.46, max(abs(fract(g.x) - 0.5), abs(fract(g.y) - 0.5)));
      alb = vec3(0.075, 0.07, 0.065) * (0.7 + 0.5 * hash12(floor(g))) * (1.0 - 0.5 * joint);
    }
    float pud = smoothstep(0.46, 0.66, fbm(p.xz * 0.35, 5));
    rough = mix(0.28, 0.04, pud); alb *= 1.0 - 0.5 * pud;
    s.refl = 0.05 + 0.35 * pud; s.rough = mix(0.14, 0.015, pud);
  } else if (h.m == 4) {
    // the river: black water, small chop, rain rings
    vec2 q = p.xz;
    vec2 g = vec2(0.0);
    g += noised(q * 0.45 + vec2(uTime * 0.2, uTime * 0.31)).yz * 0.020;
    g += noised(q * 1.7 - vec2(uTime * 0.7, 0.0)).yz * 0.014;
    for (int k = uZero; k < 2; k++) {
      vec2 gq = q * 1.4 + float(k) * 7.3;
      vec2 id = floor(gq);
      float ph = fract(uTime * 1.3 + hash12(id));
      vec2 c = fract(gq) - 0.2 - 0.6 * hash22(id + 3.0);
      float r = length(c);
      g += c / max(r, 1e-3) * sin((r - ph * 0.55) * 42.0) * exp(-abs(r - ph * 0.55) * 20.0) * (1.0 - ph) * 0.09;
    }
    n = normalize(vec3(g.x, 1.0, g.y));
    alb = vec3(0.002, 0.004, 0.005); rough = 0.05; s.refl = 0.02 + 0.98 * pow(1.0 - saturate(dot(n, -rd)), 5.0) + 0.08; s.rough = 0.012;
  } else if (h.m == 5 || h.m == 12) {
    alb = vec3(0.14, 0.12, 0.1) * (0.6 + 0.6 * fbm(vec2(p.x + p.z, p.y) * 1.3, 4));
    float course = step(0.06, abs(fract(p.y / 0.42) - 0.5));
    alb *= 0.55 + 0.45 * course;
    rough = 0.45;
    if (h.m == 12 && n.y > 0.5) { alb = vec3(0.03); rough = 0.12; s.refl = 0.12; s.rough = 0.05; }
    if (h.m == 12 && abs(n.z) > 0.5 && p.y > -0.1) emis = LAMP * 0.25 * step(0.4, abs(fract(p.x / 3.0) - 0.5));
  } else if (h.m == 13) {
    alb = vec3(0.55, 0.56, 0.58); rough = 0.25; emis = vec3(0.5, 0.62, 0.8) * 0.08 * (1.0 + 3.0 * exp(-p.y * 0.4));
  } else if (h.m == 16) {
    alb = vec3(0.42, 0.43, 0.45); rough = 0.32;
    alb *= 0.75 + 0.25 * step(0.36, length(h.q));
  } else if (h.m == 6 || h.m == 7) {
    // antenna panel: grey radome, or its array of patch elements when drawn open
    alb = vec3(0.36, 0.37, 0.38) * (0.92 + 0.16 * vnoise(p.xy * 40.0)); rough = 0.38;
    vec3 f = MASTF, r = vec3(f.z, 0.0, -f.x);
    vec3 c = vec3(MASTXZ.x, 31.2, MASTXZ.y) + f * 0.36;
    vec3 lp = vec3(dot(p - c, r), p.y - c.y, dot(p - c, f));
    if (h.m == 6) {
      float front = dot(n, f);
      if (front > 0.7 && uCutaway > 0.0) {
        // look through the radome: copper patches standing on posts, the ground board 14 mm behind them
        vec3 ld = vec3(dot(rd, r), rd.y, dot(rd, f));
        float slope = 1.0 / max(-ld.z, 0.05);
        vec3 q = lp + ld * (0.060 * slope);
        vec3 qp = lp + ld * (0.046 * slope);
        vec2 g = vec2(q.x / 0.0525 + 4.0, q.y / 0.095 + 4.0);
        vec2 e = floor(g);
        vec2 ef = (fract(g) - 0.5) * vec2(0.0525, 0.095);
        vec2 gp = vec2(qp.x / 0.0525 + 4.0, qp.y / 0.095 + 4.0);
        vec2 ep = floor(gp);
        vec2 efp = (fract(gp) - 0.5) * vec2(0.0525, 0.095);
        bool onArray = e.x >= 0.0 && e.x < 8.0 && e.y >= 0.0 && e.y < 8.0;
        bool onPatches = ep.x >= 0.0 && ep.x < 8.0 && ep.y >= 0.0 && ep.y < 8.0;
        vec3 up = vec3(0.0, 1.0, 0.0);
        // the board: solder mask, buried traces, vias, surface-mounted parts and screws
        vec3 pcb = vec3(0.006, 0.022, 0.017) * (0.7 + 0.6 * vnoise(q.xy * 400.0));
        float trace_ = step(0.82, fract(q.x / 0.0105 + 0.35)) * step(0.45, hash12(floor(q.xy / vec2(0.0105, 0.047)) + 2.0));
        pcb = mix(pcb, vec3(0.028, 0.082, 0.05), trace_ * 0.7);
        vec3 ic = pcb;
        vec3 iF0 = vec3(0.04); float im = 0.0, irg = 0.34;
        vec3 inN = f;
        float via = length(fract(q.xy / 0.0058) - 0.5);
        if (via < 0.16 && hash12(floor(q.xy / 0.0058) + 11.0) > 0.45) { iF0 = vec3(0.7, 0.55, 0.32); im = via > 0.07 ? 1.0 : 0.0; ic = vec3(0.003); }
        vec2 cg = q.xy / vec2(0.0088, 0.0069);
        vec3 ch = hash32(floor(cg) + 31.0);
        vec2 cl = (fract(cg) - 0.5) * vec2(0.0088, 0.0069);
        if (ch.z > 0.82) {
          vec2 half_ = ch.x > 0.5 ? vec2(0.0029, 0.0015) : vec2(0.0015, 0.0025);
          if (all(lessThan(abs(cl), half_))) {
            float endcap = ch.x > 0.5 ? abs(cl.x) / half_.x : abs(cl.y) / half_.y;
            im = endcap > 0.62 ? 1.0 : 0.0; iF0 = endcap > 0.62 ? vec3(0.62, 0.63, 0.66) : vec3(0.04); ic = ch.y > 0.55 ? vec3(0.09, 0.055, 0.025) : vec3(0.006); irg = 0.28;
          }
        }
        vec2 sw = vec2(q.x / 0.105, q.y / 0.19);
        float screw = length((fract(sw) - 0.5) * vec2(0.105, 0.19));
        if (screw < 0.0036) { im = 1.0; iF0 = vec3(0.55, 0.56, 0.6) * (abs(dot((fract(sw) - 0.5) * vec2(0.105, 0.19), vec2(0.7, 0.71))) < 0.0006 ? 0.2 : 1.0); ic = vec3(0.0); irg = 0.2; inN = normalize(f + (r * (fract(sw.x) - 0.5) * 18.0 + up * (fract(sw.y) - 0.5) * 33.0)); }
        float glow = 0.0;
        float shadow_ = 1.0;
        float wave = 0.0, patch_ = 1.0;
        if (onArray) {
          float feed = min(max(abs(ef.x - 0.0215), -ef.y - 0.047), max(abs(ef.y + 0.031), ef.x - 0.0215));
          if (feed < 0.0009) { iF0 = vec3(0.9, 0.7, 0.4); im = 1.0; ic = vec3(0.0); irg = 0.3; }
          // each patch shades the board below and beside it
          shadow_ = 1.0 - 0.8 * smoothstep(0.004, -0.003, sdRRect(ef - vec2(0.0045, -0.0095), vec2(0.0165), 0.002));
          shadow_ *= 0.55 + 0.45 * smoothstep(0.0, 0.012, sdRRect(ef, vec2(0.0165), 0.002));
          float phb = (e.x - 3.5) * 0.35 + (e.y - 3.5) * 1.05;
          float wb = 0.5 + 0.5 * cos(phb - uTime * 9.0);
          glow = 0.2 * wb * exp(-max(sdRRect(ef, vec2(0.0165), 0.0015), 0.0) * 260.0);
        }
        if (onPatches) {
          // phase of each element for a beam steered down toward the street balcony
          float ph = (ep.x - 3.5) * 0.35 + (ep.y - 3.5) * 1.05;
          wave = 0.5 + 0.5 * cos(ph - uTime * 9.0);
          patch_ = sdRRect(efp, vec2(0.0165), 0.0025);
          if (patch_ < 0.0) {
            vec3 hv = hash32(ep + 7.0);
            shadow_ = 1.0; glow = 0.0;
            float tarnish = fbm(qp.xy * 210.0 + hv.xy * 9.0, 4);
            iF0 = mix(vec3(0.95, 0.67, 0.47), vec3(0.55, 0.36, 0.27), smoothstep(0.45, 0.75, tarnish)) * (0.85 + 0.3 * vnoise(vec2(qp.x * 1900.0, qp.y * 140.0)));
            im = 1.0; irg = 0.27 + 0.2 * tarnish; ic = vec3(0.0);
            // no two sit quite flat; the pressed edge turns down and catches the light from above
            vec2 dome = efp * 9.0 + (hv.xy - 0.5) * 0.3;
            inN = normalize(f + r * dome.x + up * dome.y);
            if (patch_ > -0.0017) {
              vec2 out_ = abs(efp.x) > abs(efp.y) ? vec2(sign(efp.x), 0.0) : vec2(0.0, sign(efp.y));
              inN = normalize(f + (r * out_.x + up * out_.y) * 1.1); irg = 0.18;
            }
            float slot = min(abs(efp.x + efp.y), abs(efp.x - efp.y)) - 0.0009;
            if (slot < 0.0 && length(efp) < 0.0185) { iF0 = vec3(0.05); im = 0.0; ic = pcb * 0.6; glow = 0.12 + 0.88 * wave * wave; inN = f; }
            float boss = length(abs(efp) - vec2(0.0122));
            if (boss < 0.0019) { iF0 = vec3(0.75, 0.76, 0.78); irg = 0.2; vec2 bd = (abs(efp) - vec2(0.0122)) * sign(efp) / 0.0019; inN = normalize(f + r * bd.x * 0.9 + up * bd.y * 0.9); }
            if (length(efp) < 0.0032) { iF0 = vec3(0.8, 0.62, 0.3); irg = 0.2; inN = normalize(f + (r * efp.x + up * efp.y) * 260.0); }
          }
        }
        vec3 L = normalize(f * 0.55 + vec3(-0.25, 0.75, 0.3));
        vec3 inside = brdf(inN, -rd, L, ic, irg, iF0, im, vec3(0.65, 0.72, 0.9) * 1.25) + brdf(inN, -rd, normalize(f * 0.5 + r * 0.7 - up * 0.45), ic, irg, iF0, im, LAMP * 0.45) + ic * 0.08 + envBRDF(iF0, irg, saturate(dot(inN, -rd))) * skyColor(reflect(rd, inN)) * 3.2;
        inside = inside * shadow_ + WAVE * glow * 0.75;
        // the city's sodium glow lying along the foot of the radome, and rain running down it
        inside += LAMP * 0.012 * smoothstep(0.55, 0.95, vnoise(vec2(lp.x * 16.0, lp.y * 2.0) + 3.0)) * smoothstep(0.2, -0.35, lp.y);
        float run = abs(lp.x - 0.012 * sin(lp.y * 31.0) - (floor(lp.x / 0.09) + 0.5) * 0.09 - 0.02 * (hash11(floor(lp.x / 0.09) + 2.0) - 0.5));
        inside = inside * (1.0 - 0.3 * smoothstep(0.0028, 0.0008, run)) + (LAMP * 0.05 + vec3(0.05, 0.07, 0.11)) * smoothstep(0.0011, 0.0, abs(run - 0.0017)) * smoothstep(0.35, 0.7, vnoise(vec2(floor(lp.x / 0.09) * 7.0, lp.y * 9.0)));
        float fr = 0.03 + 0.7 * pow(1.0 - saturate(dot(n, -rd)), 5.0);
        // droplets stay on the clear radome
        vec2 dg = vec2(lp.x, lp.y) / 0.017;
        vec3 dh = hash32(floor(dg) + 4.0);
        vec2 dv = fract(dg) - 0.5 - (dh.xy - 0.5) * 0.5;
        float rr_ = 0.07 + 0.2 * dh.x * dh.x;
        float dd = length(dv * vec2(1.0, 0.85)) / rr_;
        if (dh.z > 0.55 && dd < 1.0) {
          inside *= 1.0 - 0.65 * smoothstep(0.55, 1.0, dd);
          inside += (LAMP * 0.35 + vec3(0.2, 0.26, 0.4)) * smoothstep(0.3, 0.0, length(dv / rr_ - vec2(-0.3, 0.38)));
          inside += LAMP * 0.07 * smoothstep(0.4, 0.9, -dv.y / rr_);
        }
        s.col = mix(alb * 0.06, inside, uCutaway) + skyColor(reflect(rd, n)) * fr;
        s.n = n; s.F0 = F0; s.rough = 0.1; s.refl = 0.0;
        return s;
      }
    }
  } else if (h.m == 8) {
    alb = vec3(0.0); F0 = vec3(0.45, 0.46, 0.48); rough = 0.35;
    if (length(p.xz - MASTXZ) < 0.12 && foot < 0.012) {
      // zinc spangle, old streaks and beads of rain standing on the steel
      float az = atan(p.z - MASTXZ.y, p.x - MASTXZ.x);
      vec2 sp = vec2(az * 0.09, p.y);
      F0 *= 0.7 + 0.55 * vnoise(sp * 75.0) + 0.12 * vnoise(sp * 260.0);
      F0 *= 1.0 - 0.3 * smoothstep(0.55, 0.85, vnoise(vec2(az * 14.0, p.y * 2.4)));
      vec2 cell = sp * 62.0;
      vec2 hh = hash22(floor(cell));
      vec2 dv = fract(cell) - 0.2 - 0.6 * hh;
      float rr_ = 0.07 + 0.15 * hash12(floor(cell) + 9.0);
      if (hh.x > 0.45 && length(dv) < rr_) {
        vec3 tang = vec3(-n.z, 0.0, n.x);
        n = normalize(n + (tang * dv.x + vec3(0.0, 1.0, 0.0) * dv.y) / rr_ * 1.1);
        rough = 0.06; F0 *= 1.25;
      }
    }
  } else if (h.m == 9) {
    float fin = step(0.0, sin((p.x * MASTF.z - p.z * MASTF.x) * 260.0));
    alb = vec3(0.2, 0.21, 0.22) * (0.4 + 0.6 * fin); rough = 0.4;
  } else if (h.m == 10) {
    alb = vec3(0.62, 0.42, 0.03); rough = 0.3;
    emis = WAVE * 0.0;
  } else if (h.m == 11) {
    alb = vec3(0.012); rough = 0.3;
  }

  // light: street lamps, the glow of the town off the cloud, and wet specular
  vec3 col = vec3(0.0);
  vec3 V = -rd;
  vec3 sl = streetLight(p + n * 0.05, n);
  col += alb * sl * ao;
  vec3 skyL = vec3(0.016, 0.027, 0.052) * (0.55 + 0.45 * n.y) + vec3(0.022, 0.015, 0.01) * (0.5 - 0.3 * n.y);
  col += alb * skyL * 2.3 * ao;
  // a broad cool-warm key from the brightest part of the cloud gives roofs their shape
  col += brdf(n, V, normalize(vec3(0.45, 0.72, 0.52)), alb, max(rough, 0.18), F0, 0.0, vec3(0.07, 0.10, 0.17)) * ao;
  col += brdf(n, V, normalize(vec3(-0.6, 0.35, -0.7)), alb, max(rough, 0.18), F0, 0.0, vec3(0.07, 0.04, 0.022)) * ao;
  if (h.m == 8 || h.m == 6 || h.m == 7 || h.m == 9 || h.m == 10 || h.m == 11) {
    col += brdf(n, V, normalize(vec3(-0.4, -0.35, 0.85)), alb, rough, F0, 0.0, LAMP * 0.5);
    col += brdf(n, V, normalize(vec3(-0.75, 0.55, -0.35)), alb, rough, F0, h.m == 8 ? 1.0 : 0.0, vec3(0.5, 0.6, 0.85) * 0.6);
    col += envBRDF(F0, rough, saturate(dot(n, V))) * skyColor(reflect(rd, n)) * 4.0;
  }
  col += emis;

  // the uplink wavefront sweeping over whatever it meets
  if (uWaveGain > 0.0) {
    vec3 rel = p - uPhone;
    float r = length(rel);
    float behind = uFront - r;
    if (behind > 0.0 && r > 0.45) {
      vec3 dm = normalize(vec3(MASTXZ.x, 31.2, MASTXZ.y) - uPhone);
      float beam = 0.2 + 0.8 * pow(max(dot(rel / r, dm), 0.0), 10.0);
      float lam = max(LAMBDA * 7.0, foot * 5.0);
      float ripple = pow(0.5 + 0.5 * cos(TAU * behind / lam), 8.0);
      float amp = symbolAmp(floor(behind / lam));
      col += WAVE * uWaveGain * ripple * amp * beam * exp(-behind / 8.0) * 0.55 * (0.35 + 0.65 * saturate(dot(n, -rel / r)));
    }
  }
  s.col = col; s.F0 = F0; s.n = n;
  return s;
}

// ---------------------------------------------------------------- the balcony, the phone, the person
const vec3 SU = vec3(0.64, 0.7682, 0.0);      // phone long axis (toward its top)
const vec3 SN = vec3(-0.7682, 0.64, 0.0);     // screen normal, toward the face
const vec3 SR = vec3(0.0, 0.0, 1.0);

vec2 nearMap(vec3 p) {
  // balcony slab and iron railing
  float d = sdRBox(p - vec3(-0.22, 12.82, 0.0), vec3(0.7, 0.1, 1.7), 0.015);
  float m = 1.0;
  float rail = length(vec2(p.x - 0.43, p.y - 13.93)) - 0.026;
  rail = max(rail, abs(p.z) - 1.7);
  float zz = clamp(floor(p.z / 0.12 + 0.5), -14.0, 14.0) * 0.12;
  float bar = max(length(vec2(p.x - 0.43, p.z - zz)) - 0.0085, abs(p.y - 13.41) - 0.52);
  float low = max(length(vec2(p.x - 0.43, p.y - 13.03)) - 0.012, abs(p.z) - 1.7);
  float side = max(length(vec2(abs(p.z) - 1.69, p.y - 13.93)) - 0.026, abs(p.x + 0.23) - 0.66);
  float iron = min(min(rail, bar), min(low, side));
  if (iron < d) { d = iron; m = 2.0; }
  // phone
  vec3 q = p - uPhone;
  vec3 l = vec3(dot(q, SR), dot(q, SU), dot(q, SN));
  float body = max(sdRRect(l.xy, vec2(0.0365, 0.0755), 0.0105), abs(l.z) - 0.0041);
  body -= 0.0004;
  if (body < d) { d = body; m = 3.0; }
  // the hand that holds it: four curled fingers with swollen, creased joints, and the ridges their
  // bones make down the back of the hand
  float hand = sdEllipsoid(l - vec3(0.014, -0.058, -0.0225), vec3(0.040, 0.043, 0.0142));
  for (int i = uZero; i < 4; i++) {
    float y = -0.022 - float(i) * 0.0167;
    float s = 1.0 - 0.055 * float(i);
    vec3 ka = vec3(0.012, y - 0.016, -0.021), kb = vec3(-0.031, y - 0.001, -0.0165), kc = vec3(-0.0445, y + 0.003, -0.0015);
    float f = sdTaper(l, ka, kb, 0.0107 * s, 0.0091 * s);
    f = smin(f, sdTaper(l, kb, kc, 0.0091 * s, 0.0082 * s), 0.0025);
    f = smin(f, sdTaper(l, kc, vec3(-0.0385, y + 0.0045, 0.0078), 0.0082 * s, 0.0062 * s), 0.0022);
    f = smin(f, length(l - kb) - 0.0097 * s, 0.0026);
    f = smin(f, length(l - kc) - 0.0084 * s, 0.0021);
    float u = dot(l - kb, vec3(-0.94, 0.33, 0.0));
    f += 0.00017 * exp(-u * u * 70000.0) * (0.5 + 0.5 * cos(u * 2100.0));
    hand = smin(hand, sdTaper(l, vec3(0.022, -0.080, -0.028), ka + vec3(0.0, 0.0, -0.001), 0.0095, 0.0112 * s), 0.0052);
    hand = smin(hand, f, 0.0022);
  }
  float th = sdTaper(l, vec3(0.028, -0.082, -0.016), vec3(0.047, -0.048, -0.002), 0.0165, 0.0122);
  th = smin(th, sdTaper(l, vec3(0.047, -0.048, -0.002), vec3(0.036, -0.022, 0.012), 0.0122, 0.0102), 0.004);
  th = smin(th, sdTaper(l, vec3(0.036, -0.022, 0.012), vec3(0.019, -0.012, 0.0125), 0.0102, 0.0086), 0.003);
  hand = smin(hand, th, 0.008);
  hand = smin(hand, sdTaper(l, vec3(0.018, -0.082, -0.025), vec3(0.035, -0.14, -0.047), 0.027, 0.024), 0.018);
  if (hand < d) { d = hand; m = 4.0; }
  // sleeve and the person behind it
  vec3 wrist = uPhone + SR * 0.035 + SU * -0.135 + SN * -0.046;
  vec3 elbow = vec3(-0.12, 13.9, 0.25);
  float coat = sdTaper(p, wrist, elbow, 0.036, 0.055);
  coat = smin(coat, sdTaper(p, elbow, vec3(-0.34, 14.25, 0.21), 0.057, 0.072), 0.03);
  float torso = sdTaper(p, vec3(-0.4, 13.2, 0.02), vec3(-0.38, 14.12, 0.02), 0.19, 0.155);
  torso = smin(torso, sdTaper(p, vec3(-0.39, 14.22, -0.19), vec3(-0.39, 14.22, 0.21), 0.09, 0.09), 0.09);
  coat = smin(coat, torso, 0.025);
  coat -= 0.0028 * vnoise3(p * 46.0) + 0.004 * vnoise3(p * 15.0);
  float along = dot(p - wrist, normalize(elbow - wrist));
  float fold = sin(along * 165.0 + 6.0 * vnoise3(p * 27.0));
  coat -= 0.0034 * fold * abs(fold) * smoothstep(0.04, 0.075, along) * smoothstep(0.36, 0.2, along);
  coat -= 0.0030 * smoothstep(0.036, 0.031, along) * step(-0.03, along) - 0.0022 * smoothstep(0.005, 0.0, abs(along - 0.037));
  if (coat < d) { d = coat; m = 5.0; }
  // head bowed over the screen, under the hood of a rain coat
  vec3 hc = vec3(-0.335, 14.52, 0.015);
  vec3 hq = p - hc;
  hq.xy = rot(0.34) * hq.xy;
  float head = sdEllipsoid(hq, vec3(0.09, 0.11, 0.08));
  head = smin(head, sdEllipsoid(hq - vec3(0.05, -0.056, 0.0), vec3(0.045, 0.039, 0.044)), 0.03);
  head = smin(head, sdTaper(hq, vec3(0.085, 0.002, 0.0), vec3(0.103, -0.03, 0.0), 0.008, 0.0108), 0.011);
  head = smin(head, sdTaper(p, vec3(-0.375, 14.3, 0.015), vec3(-0.345, 14.46, 0.015), 0.056, 0.048), 0.02);
  if (head < d) { d = head; m = 6.0; }
  // the hood: a soft cloth shell, open at the front
  vec3 oq = hq - vec3(-0.016, 0.012, 0.0);
  float hood = abs(sdEllipsoid(oq, vec3(0.126, 0.142, 0.118))) - 0.006;
  float opening = sdEllipsoid(hq - vec3(0.12, -0.035, 0.0), vec3(0.085, 0.128, 0.098));
  hood = smax(hood, -opening, 0.012);
  hood = smin(hood, sdTaper(p, vec3(-0.425, 14.46, 0.015), vec3(-0.41, 14.24, 0.015), 0.075, 0.105), 0.045);
  hood -= 0.0048 * vnoise3(p * vec3(24.0, 38.0, 24.0)) + 0.0016 * vnoise3(p * vec3(55.0, 80.0, 55.0));
  hood = max(hood, -head + 0.004);
  if (hood < d) { d = hood; m = 5.0; }
  return vec2(d, m);
}

float marchNear(vec3 ro, vec3 rd, float tmax, out float mat_) {
  mat_ = -1.0;
  vec3 inv = 1.0 / (rd + vec3(1e-7) * step(abs(rd), vec3(1e-7)));
  vec2 b = iBox(ro, inv, vec3(-0.93, 12.66, -1.75), vec3(0.5, 14.72, 1.75));
  if (b.x >= b.y || b.y < 0.0) return tmax;
  float t = max(b.x, 0.0);
  float end = min(b.y, tmax);
  for (int i = uZero; i < 120; i++) {
    vec2 d = nearMap(ro + rd * t);
    if (d.x < min(0.00012, t * 0.0009) + t * 0.00025) { mat_ = d.y; return t; }
    t += d.x * 0.82;
    if (t > end) break;
  }
  return tmax;
}

vec3 shadeNear(vec3 p, vec3 rd, float mat_) {
  vec3 n = vec3(0.0);
  for (int i = uZero; i < 4; i++) {
    vec3 k = 2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0;
    n += k * nearMap(p + k * 0.0004).x;
  }
  n = normalize(n);
  vec3 V = -rd;
  vec3 alb = vec3(0.1), F0 = vec3(0.04); float rough = 0.5, metal = 0.0;
  vec3 emis = vec3(0.0);
  vec3 q = p - uPhone;
  vec3 l = vec3(dot(q, SR), dot(q, SU), dot(q, SN));
  float sss = 0.0;
  if (mat_ < 1.5) {
    vec2 g = p.xz / 0.2;
    float joint = step(0.47, max(abs(fract(g.x) - 0.5), abs(fract(g.y) - 0.5)));
    alb = vec3(0.12, 0.07, 0.05) * (0.7 + 0.5 * hash12(floor(g))) * (1.0 - 0.6 * joint);
    rough = 0.12;
  } else if (mat_ < 2.5) {
    alb = vec3(0.008); F0 = vec3(0.16, 0.16, 0.18); rough = 0.2;
    // beads of rain along the rail
    vec2 dg = vec2(p.z / 0.016, atan(p.y - 13.93, p.x - 0.43) * 1.6);
    vec3 dh = hash32(floor(dg) + 8.0);
    vec2 df = fract(dg) - 0.5 - (dh.xy - 0.5) * 0.4;
    if (dh.z > 0.45 && p.y > 13.9) { float k = smoothstep(0.3 * dh.x + 0.06, 0.0, length(df)); n = normalize(n + vec3(df.y, 0.4, df.x) * k * 3.0); F0 = mix(F0, vec3(0.5), k); rough = mix(rough, 0.04, k); }
  } else if (mat_ < 3.5) {
    float side = 1.0 - abs(dot(n, SN));
    if (l.z > 0.0035 && sdRRect(l.xy, vec2(0.0335, 0.0725), 0.008) < 0.0) {
      // the app: a photograph, the red heart, a count
      vec2 s = l.xy;
      vec3 ui = vec3(0.012, 0.012, 0.014);
      if (s.y > -0.022 && s.y < 0.052) ui = mix(vec3(0.05, 0.09, 0.2), vec3(0.75, 0.36, 0.14), smoothstep(0.045, -0.018, s.y + 0.012 * vnoise(s * 90.0))) * (0.5 + 0.7 * fbm(s * 70.0, 4));
      vec2 hq = (s - vec2(-0.022, -0.038)) / 0.0072;
      hq.x = abs(hq.x); hq.y += 0.55;
      float hd = (hq.y + hq.x > 1.0) ? length(hq - vec2(0.25, 0.75)) - 0.354 : sqrt(min(dot(hq - vec2(0.0, 1.0), hq - vec2(0.0, 1.0)), dot(hq - 0.5 * max(hq.x + hq.y, 0.0), hq - 0.5 * max(hq.x + hq.y, 0.0)))) * sign(hq.x - hq.y);
      ui = mix(ui, vec3(0.95, 0.02, 0.05), smoothstep(0.04, -0.04, hd));
      vec2 cu = (s - vec2(-0.0135, -0.038)) / vec2(0.030, 0.010) + vec2(0.0, 0.5);
      if (cu.x > 0.0 && cu.x < 1.0 && cu.y > 0.0 && cu.y < 1.0) ui = mix(ui, vec3(0.82), textureLod(tCount, cu, 0.0).r);
      emis = ui * 1.1; alb = vec3(0.0); F0 = vec3(0.04); rough = 0.05;
    } else if (side > 0.45) {
      F0 = vec3(0.5, 0.49, 0.47); metal = 1.0; rough = 0.2 + 0.14 * vnoise3(p * 3800.0); alb = vec3(0.0);
      // bead-blasted aluminium with rain standing on it
      n = normalize(n + (vec3(vnoise3(p * 2600.0), vnoise3(p * 2600.0 + 7.0), vnoise3(p * 2600.0 + 13.0)) - 0.5) * 0.07);
      vec2 sg = vec2(l.y, l.z) / 0.0044;
      vec3 sh_ = hash32(floor(sg) + 57.0);
      vec2 sf = fract(sg) - 0.5 - (sh_.xy - 0.5) * 0.45;
      if (sh_.z > 0.72) { float k = smoothstep(0.2 * sh_.x + 0.1, 0.03, length(sf)); n = normalize(n + (SU * sf.x + SN * sf.y) * k * 2.6); rough = mix(rough, 0.03, k); }
      // antenna line: a thin polymer break in the metal frame
      float slot = min(abs(l.y + 0.052), abs(l.y - 0.052));
      if (slot < 0.0013) { metal = 0.0; F0 = vec3(0.04); alb = vec3(0.09, 0.085, 0.08); rough = 0.4; emis = WAVE * 0.17 * uWaveGain; }
    } else {
      alb = vec3(0.018, 0.02, 0.025); F0 = vec3(0.05); rough = 0.22;
      vec2 cam = l.xy - vec2(-0.017, 0.052);
      if (l.z < 0.0 && sdRRect(cam, vec2(0.014, 0.019), 0.006) < 0.0) { alb = vec3(0.01); rough = 0.1; F0 = vec3(0.12);
        float r = min(length(cam - vec2(0.0, 0.008)), length(cam + vec2(0.0, 0.008)));
        if (r < 0.0062) { alb = vec3(0.002); F0 = vec3(0.25, 0.28, 0.4) * smoothstep(0.0, 0.006, r); rough = 0.03; } }
    }
    // raindrops on the glass back
    vec2 dg = l.xy / 0.0062;
    vec3 dh = hash32(floor(dg) + 21.0);
    vec2 df = fract(dg) - 0.5 - (dh.xy - 0.5) * 0.5;
    if (dh.z > 0.8 && l.z < -0.0035) { float k = smoothstep(0.22 * dh.x + 0.07, 0.02, length(df)); n = normalize(n + (SR * df.x + SU * df.y) * k * 3.0); F0 = mix(F0, vec3(0.3), k); rough = mix(rough, 0.02, k); }
  } else if (mat_ < 4.5 || (mat_ > 5.5 && mat_ < 6.5)) {
    float pore = vnoise3(p * 1400.0);
    float blot = fbm3(p * 160.0, 3);
    alb = mix(vec3(0.34, 0.215, 0.165), vec3(0.37, 0.19, 0.17), smoothstep(0.45, 0.7, blot)) * (0.9 + 0.2 * pore);
    rough = 0.52 + 0.15 * pore; F0 = vec3(0.026);
    n = normalize(n + (vec3(vnoise3(p * 900.0), vnoise3(p * 900.0 + 7.0), vnoise3(p * 900.0 + 13.0)) - 0.5) * 0.2);
    sss = 1.0;
    if (mat_ > 5.5) {
      vec3 hq = p - vec3(-0.325, 14.545, 0.015);
      hq.xy = rot(0.3) * hq.xy;
      float lip = smoothstep(0.016, 0.006, length((hq - vec3(0.086, -0.053, 0.0)) * vec3(1.0, 2.1, 0.7)));
      alb = mix(alb, vec3(0.3, 0.095, 0.085), lip);
      float brow = smoothstep(0.009, 0.003, length(vec2(hq.y - 0.026, max(abs(abs(hq.z) - 0.031) - 0.016, 0.0))));
      alb = mix(alb, vec3(0.05, 0.03, 0.02), brow * 0.8 * step(0.05, hq.x));
      float lid = length(vec3(hq.x, hq.y, abs(hq.z)) - vec3(0.085, 0.003, 0.031));
      alb = mix(alb, alb * 0.55, smoothstep(0.014, 0.006, lid));
    } else {
      // flushed over the knuckles, paler along the bone
      float knuckle = 1.0;
      for (int i = uZero; i < 4; i++) {
        float y = -0.022 - float(i) * 0.0167;
        knuckle = min(knuckle, min(length(l - vec3(-0.031, y - 0.001, -0.0165)), length(l - vec3(0.012, y - 0.016, -0.027))));
      }
      alb = mix(alb, vec3(0.36, 0.14, 0.11), smoothstep(0.019, 0.008, knuckle) * (0.35 + 0.4 * vnoise3(p * 520.0)));
      alb *= 0.9 + 0.2 * fbm3(p * 520.0, 3);
      // nail on the thumb
      float nail = length((l - vec3(0.022, -0.012, 0.0215)) * vec3(1.0, 1.35, 1.8));
      if (nail < 0.0115) { alb = vec3(0.5, 0.24, 0.2); rough = 0.12; F0 = vec3(0.05); }
    }
  } else if (mat_ < 5.5) {
    // a woven shell: fine twill, a few beads of rain standing on it, the seams of the hood and sleeve
    float twill = 0.5 + 0.5 * sin(dot(p, vec3(1900.0, 2300.0, 1500.0)) + 2.0 * vnoise3(p * 160.0));
    alb = vec3(0.019, 0.028, 0.044) * (0.8 + 0.3 * twill + 0.35 * vnoise3(p * 24.0)); rough = 0.5; F0 = vec3(0.036);
    {
      // knitted rib round the cuff and the double row of stitching above it
      vec3 wrist = uPhone + SR * 0.035 + SU * -0.135 + SN * -0.046;
      vec3 ax = normalize(vec3(-0.12, 13.9, 0.25) - wrist);
      float along = dot(p - wrist, ax);
      if (along < 0.05 && along > -0.03) {
        vec3 side = normalize(cross(ax, SN)), up = cross(side, ax);
        float ang = atan(dot(p - wrist, up), dot(p - wrist, side));
        if (along < 0.033) { float rib = sin(ang * 46.0); alb *= 0.75 + 0.35 * rib * rib; n = normalize(n + cross(ax, n) * sin(ang * 92.0) * 0.35); rough = 0.65; }
        else if (min(abs(along - 0.0405), abs(along - 0.045)) < 0.0007) alb *= 1.0 + 1.4 * step(0.4, fract(ang * 14.0));
      }
    }
    float bead = smoothstep(0.9, 0.955, vnoise3(p * 410.0)) * smoothstep(0.5, 0.66, vnoise3(p * 37.0));
    F0 = mix(F0, vec3(0.16), bead); rough = mix(rough, 0.1, bead);
    n = normalize(n + (vec3(vnoise3(p * 31.0), vnoise3(p * 31.0 + 5.0), vnoise3(p * 31.0 + 9.0)) - 0.5) * 0.16);
    if (p.y > 14.3) {
      float seam = abs(p.z - 0.015);
      float stitch = step(0.35, fract((p.x + p.y) * 190.0));
      alb *= 1.0 - 0.55 * smoothstep(0.0022, 0.0006, seam) - 0.35 * smoothstep(0.0016, 0.0004, abs(seam - 0.0065)) * stitch;
      n = normalize(n + vec3(0.0, 0.0, sign(p.z - 0.015)) * 0.45 * exp(-seam * seam * 90000.0));
    }
  } else if (mat_ < 7.5) {
    float s = vnoise3(vec3(p.x * 300.0, p.y * 90.0, p.z * 700.0));
    alb = vec3(0.016, 0.009, 0.005) * (0.4 + 1.4 * s); rough = 0.34; F0 = vec3(0.05) * s;
  } else {
    float knit = 0.5 + 0.5 * sin(atan(p.z - 0.015, p.x + 0.362) * 90.0 + sin(p.y * 800.0) * 1.5);
    alb = vec3(0.13, 0.022, 0.018) * (0.55 + 0.65 * knit); rough = 0.85;
  }
  // lights: the screen's own glow, the warm doorway behind, street lamps from below, the sky
  vec3 col = vec3(0.0);
  vec3 sc = uPhone + SN * 0.05 + SU * 0.01;
  vec3 Ls = sc - p; float ds = length(Ls); Ls /= ds;
  float face = saturate(dot(SN, -Ls) * 1.4);
  vec3 screenE = vec3(0.7, 0.6, 0.62) * 0.032 * face / (ds * ds + 0.012);
  col += brdf(n, V, Ls, alb, rough, F0, metal, screenE);
  vec3 Ld = vec3(-0.88, 14.5, -0.05) - p; float dd = length(Ld); Ld /= dd;
  col += brdf(n, V, Ld, alb, rough, F0, metal, vec3(1.0, 0.58, 0.27) * 1.7 / (0.4 + dd * dd));
  col += brdf(n, V, normalize(vec3(0.75, -0.35, 0.55)), alb, rough, F0, metal, LAMP * 0.34);
  col += brdf(n, V, normalize(vec3(0.5, 0.65, -0.57)), alb, rough, F0, metal, vec3(0.34, 0.45, 0.75) * 0.42);
  col += alb * vec3(0.035, 0.035, 0.05) * (0.6 + 0.4 * n.y);
  col += envBRDF(F0, rough, saturate(dot(n, V))) * (skyColor(reflect(rd, n)) * 3.0 + LAMP * 0.08 * saturate(-reflect(rd, n).y));
  if (sss > 0.5) {
    float wrap = saturate(dot(n, normalize(vec3(-0.88, 14.5, -0.05) - p)) * 0.5 + 0.5) - saturate(dot(n, Ld));
    col += alb * vec3(0.55, 0.12, 0.05) * wrap * 0.45 / (0.4 + dd * dd);
  }
  return col + emis;
}

// ---------------------------------------------------------------- shells of the carrier in the air
vec3 shells(vec3 ro, vec3 rd, float tmax) {
  if (uWaveGain <= 0.0 || uFront <= 0.05) return vec3(0.0);
  vec3 col = vec3(0.0);
  vec3 dm = normalize(vec3(MASTXZ.x, 31.2, MASTXZ.y) - uPhone);
  float camR = length(ro - uPhone);
  // spacing: true wavelength close to the phone, every seventh crest once they would blur together.
  // As the lens leaves, one set hands over to the other.
  float wFar = smoothstep(1.7, 3.3, camR);
  vec3 oc = ro - uPhone;
  float b = dot(oc, rd);
  for (int g = uZero; g < 2; g++) {
  bool close = g == 0;
  float wg = close ? 1.0 - wFar : wFar;
  if (wg <= 0.0) continue;
  float step_ = close ? LAMBDA : LAMBDA * 7.0;
  int N = close ? 22 : 12;
  for (int k = uZero; k < N; k++) {
    float r = uFront - float(k) * step_;
    if (r < 0.06) break;
    float disc = b * b - (dot(oc, oc) - r * r);
    if (disc <= 0.0) continue;
    float sq = sqrt(disc);
    float amp = symbolAmp(floor((uFront - r) / step_));
    for (int s = uZero; s < 2; s++) {
      float t = -b + (s == 0 ? -sq : sq);
      if (t <= 0.02 || t >= tmax) continue;
      vec3 nn = (oc + rd * t) / r;
      float graze = abs(dot(nn, rd));
      float beam = close ? 0.55 + 0.45 * pow(max(dot(nn, dm), 0.0), 3.0) : 0.12 + 0.88 * pow(max(dot(nn, dm), 0.0), 14.0);
      float fade = close ? exp(-r * 0.9) * 1.3 : exp(-float(k) * 0.24) * 2.1;
      float shimmer = 0.75 + 0.5 * vnoise3(nn * 38.0 + vec3(uTime * 1.7));
      vec3 tint = mix(WAVE, vec3(1.0, 0.82, 0.6), s == 0 ? 0.3 : 0.0);
      col += tint * amp * beam * fade * shimmer * (0.0035 / (graze + 0.05)) * smoothstep(0.02, 0.25, t) * wg;
    }
  }
  }
  return col * uWaveGain;
}

// Written as two passes of one loop so the tracer and the shader are compiled once: the D3D compiler
// inlines every call, and a second copy costs many seconds of load time.
vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  vec3 col = vec3(0.0);
  float depth = 1400.0;
  float nm = -1.0;
  int primary = -1;
  vec3 o = ro, d = rd;
  float weight = 1.0;
  for (int pass = uZero; pass < 2; pass++) {
    bool first = pass == 0;
    Hit h = trace(o, d, first ? 1400.0 : 420.0, first);
    if (first) {
      primary = h.m;
      float tn = uNear > 0.5 ? marchNear(ro, rd, h.t, nm) : h.t;
      if (nm > 0.0) {
        col = shadeNear(ro + rd * tn, rd, nm);
        depth = tn;
        break;
      }
    }
    if (h.m < 0) { col += backdrop(o, d) * weight; break; }
    Surf s = shade(h, o, d, first);
    col += s.col * weight;
    if (!first) break;
    depth = h.t;
    if (s.refl <= 0.012) break;
    vec3 p = ro + rd * h.t;
    vec3 j = hash33(vec3(gl_FragCoord.xy, uTime * 61.0 + uJitter.x * 17.0)) - 0.5;
    // rough wet surfaces stretch reflections vertically
    vec3 n = normalize(s.n + vec3(j.x, j.y, j.z) * s.rough * vec3(1.0, 0.4, 1.0) * 1.2);
    vec3 rr = reflect(rd, n);
    if (rr.y < 0.015 && s.n.y > 0.7) rr.y = abs(rr.y) + 0.015;
    o = p + s.n * 0.03;
    d = normalize(rr);
    weight = s.refl;
  }
  // rain-laden air: glow gathers along the street canyons
  float dist = min(depth, 900.0);
  float low = exp(-max(min(ro.y, ro.y + rd.y * dist), 0.0) * 0.06);
  float fog = 1.0 - exp(-dist * 0.0011 - dist * 0.0016 * low);
  vec3 fogC = mix(vec3(0.011, 0.016, 0.030), vec3(0.042, 0.029, 0.022), low * 0.75);
  if (nm < 0.0 && primary >= 0) col = mix(col, fogC, fog);
  col += shells(ro, rd, depth);
  return vec4(col, depth);
}
