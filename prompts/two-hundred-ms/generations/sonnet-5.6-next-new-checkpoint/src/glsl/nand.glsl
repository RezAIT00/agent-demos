// 3D NAND flash. Units nanometres. 232 word lines at a 45 nm pitch, pierced by memory holes
// 120 nm across. The block is sectioned on the plane z = 0, straight through one row of holes.
// Word line 0 (y = 0) is the page being written; the cells along it are the bits of the new count.
uniform float uFill;       // 0..1 how far the page program has got
uniform float uNew;        // the new count, 0..65535
uniform float uOld;        // the old count, still sitting one word line up, no longer current

const float PITCH = 45.0;
const float WL = 14.0;     // half thickness of a word line
const float HPITCH = 200.0;   // spacing along this row, a little opened out so each layer reads
const float TOPY = 5220.0; // 116 layers above the page
const vec3 AMB = vec3(1.0, 0.50, 0.13);
const vec3 COOL = vec3(0.30, 0.55, 1.0);

// cell index of the hole at column k, cell 0 at x = -1050
float bitOf(float v, float i) { return mod(floor(v / exp2(15.0 - i)), 2.0); }

// radial structure of a memory hole: core, channel, tunnel oxide, trap, blocking oxide
// 1 tungsten, 2 oxide, 3 core, 4 polysilicon, 5 tunnel oxide, 6 charge trap nitride, 7 blocking oxide
int matAt(vec2 p, out float edge) {
  float k = floor((p.x + HPITCH * 0.5) / HPITCH);
  float r = abs(p.x - k * HPITCH);
  // holes taper very slightly with depth
  r *= 1.0 + 0.04 * (TOPY - p.y) / 10440.0;
  float y = mod(p.y + PITCH * 0.5, PITCH) - PITCH * 0.5;
  if (r < 60.0) {
    if (r < 21.0) { edge = 21.0 - r; return 3; }
    if (r < 34.0) { edge = min(r - 21.0, 34.0 - r); return 4; }
    if (r < 40.5) { edge = min(r - 34.0, 40.5 - r); return 5; }
    if (r < 49.0) { edge = min(r - 40.5, 49.0 - r); return 6; }
    edge = min(r - 49.0, 60.0 - r);
    return 7;
  }
  if (abs(y) < WL) { edge = min(r - 60.0, WL - abs(y)); return 1; }
  edge = min(r - 60.0, abs(y) - WL);
  return 2;
}

// how far each material stands proud of the polished face
float relief(vec2 p, out int m) {
  float edge;
  m = matAt(p, edge);
  float h = m == 1 ? 3.2 : m == 2 ? -1.6 : m == 3 ? -3.4 : m == 4 ? 1.8 : m == 5 ? -1.2 : m == 6 ? 0.9 : -0.8;
  float bev = saturate(edge / 2.2);
  h *= 0.35 + 0.65 * bev * (2.0 - bev);
  if (m == 1) h += 0.7 * (vnoise(p / 7.5) - 0.5) * bev;
  if (m == 4) h += 0.35 * (vnoise(p / 5.0 + 9.0) - 0.5);
  h += 0.1 * (vnoise(p / 1.8) - 0.5);
  return h;
}

vec3 envC(vec3 R) {
  vec3 c = mix(vec3(0.006, 0.007, 0.012), vec3(0.09, 0.11, 0.16), saturate(R.y * 0.8 + 0.4));
  c += vec3(1.2, 1.05, 0.85) * pow(max(dot(R, normalize(vec3(-0.5, 0.7, 0.5))), 0.0), 18.0) * 1.6;
  c += vec3(0.35, 0.55, 1.0) * pow(max(dot(R, normalize(vec3(0.8, 0.1, 0.55))), 0.0), 10.0) * 0.7;
  return c;
}

void material(int m, vec3 p, out vec3 alb, out vec3 F0, out float rough, out float metal) {
  metal = 0.0; F0 = vec3(0.045);
  if (m == 1) { F0 = vec3(0.52, 0.50, 0.46) * (0.8 + 0.4 * vnoise3(p / 9.0)); alb = F0; metal = 1.0; rough = 0.32 + 0.18 * vnoise3(p / 5.0); }
  else if (m == 2) { alb = vec3(0.016, 0.04, 0.075); rough = 0.09; }
  else if (m == 3) { alb = vec3(0.006, 0.012, 0.024); rough = 0.06; }
  else if (m == 4) { vec3 g = worley2(p.xy / 13.0); F0 = vec3(0.30, 0.37, 0.50) * (0.85 + 0.3 * g.z); alb = F0; metal = 1.0; rough = 0.24; }
  else if (m == 5) { alb = vec3(0.045, 0.10, 0.17); rough = 0.05; }
  else if (m == 6) { alb = vec3(0.11, 0.085, 0.028) * (0.8 + 0.4 * vnoise3(p / 2.5)); rough = 0.3; }
  else { alb = vec3(0.03, 0.062, 0.105); rough = 0.08; }
}

// charge held at a point of the face: new page warm, old page cold
vec3 trapped(vec3 p, int m) {
  if (m != 6) return vec3(0.0);
  float k = floor((p.x + HPITCH * 0.5) / HPITCH);
  float i = k + 7.0;
  if (i < 0.0 || i > 15.0) return vec3(0.0);
  if (abs(p.y) < WL + 2.0 && bitOf(uNew, i) < 0.5) return AMB * uFill * (0.55 + 0.45 * vnoise(p.xy / 3.0));
  if (abs(p.y - PITCH) < WL + 2.0 && bitOf(uOld, i) < 0.5) return COOL * 0.22 * (0.55 + 0.45 * vnoise(p.xy / 3.0));
  return vec3(0.0);
}

// warm light spilling from each charged cell, for reading the row from a distance
vec3 pool(vec3 p) {
  float k = floor((p.x + HPITCH * 0.5) / HPITCH);
  float i = k + 7.0;
  if (i < 0.0 || i > 15.0) return vec3(0.0);
  float r = abs(p.x - k * HPITCH);
  float across = smoothstep(72.0, 40.0, r);
  vec3 c = vec3(0.0);
  float ny = p.y / 17.0, oy = (p.y - PITCH) / 15.0;
  if (bitOf(uNew, i) < 0.5) c += AMB * uFill * across * exp(-ny * ny * ny * ny) * 0.75;
  if (bitOf(uOld, i) < 0.5) c += COOL * across * exp(-oy * oy * oy * oy) * 0.2;
  return c;
}

// total thickness of tungsten below y
float barsBelow(float y) { return floor(y / PITCH) * (2.0 * WL) + min(mod(y, PITCH), 2.0 * WL); }

vec3 faceShade(vec3 p, vec3 n, vec3 V, int m, float ao, float px) {
  vec3 alb, F0; float rough, metal;
  material(m, p, alb, F0, rough, metal);
  vec3 L = normalize(vec3(-0.45, 0.65, 0.6));
  // the layers far from the page fall into shadow, which gives the stack its depth
  float fall = 1.0;
  vec3 col = brdf(n, V, L, alb, rough, F0, metal, vec3(1.0, 0.92, 0.8) * 3.0 * fall);
  col += brdf(n, V, normalize(vec3(0.75, 0.15, 0.55)), alb, rough, F0, metal, vec3(0.35, 0.55, 1.0) * 1.2);
  col += alb * (1.0 - metal) * vec3(0.14, 0.18, 0.28);
  col += envBRDF(F0, rough, saturate(dot(n, V))) * envC(reflect(-V, n));
  col *= ao;
  col += trapped(p, m) * (0.34 + 1.2 * smoothstep(0.8, 3.0, px));
  col += pool(p) * smoothstep(0.9, 3.0, px);
  // the selected word line: twenty volts, shown only as a faint warmth at its faces
  if (m == 1 && abs(p.y) < PITCH * 0.5) col += AMB * 0.035 * (0.3 + 0.7 * uFill);
  return col;
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  vec3 ird = 1.0 / rd;
  float tBest = 1e6;
  vec3 col = envC(rd) * 0.22;
  vec3 V = -rd;

  // ---- the sectioned block
  {
    vec3 mn = vec3(-30000.0, -5220.0, -2400.0), mx = vec3(1920.0, TOPY, 6.0);
    vec2 r = iBox(ro, ird, mn, mx);
    if (r.x < r.y && r.y > 0.0) {
      float t = max(r.x, 0.0);
      vec3 p = ro + rd * t;
      vec3 c = 0.5 * (mn + mx), e = 0.5 * (mx - mn);
      vec3 a = (p - c) / e;
      if (abs(a.z - 1.0) < 1e-3 && rd.z < 0.0) {
        // the cut face: march its relief
        float px = t * 2.0 * uTanFov / uRes.y;
        int m;
        float h;
        float dt = 1.0 / max(-rd.z, 0.05);
        float tt = t;
        for (int i = uZero; i < 24; i++) {
          vec3 q = ro + rd * tt;
          h = relief(q.xy, m);
          float gap = q.z - h;
          if (gap < 0.12) break;
          tt += max(gap * dt * 0.55, 0.12);
        }
        p = ro + rd * tt;
        float eps = max(0.35, px * 0.7);
        int m2;
        float h0 = relief(p.xy, m), hx = relief(p.xy + vec2(eps, 0.0), m2), hy = relief(p.xy + vec2(0.0, eps), m2);
        vec3 n = normalize(vec3(h0 - hx, h0 - hy, eps * 1.15));
        int mm;
        float ao = saturate(0.78 + 0.13 * (h0 - 0.25 * (relief(p.xy + vec2(4.0, 3.0), mm) + relief(p.xy - vec2(4.0, 3.0), mm) + relief(p.xy + vec2(-3.0, 4.0), mm) + relief(p.xy + vec2(3.0, -4.0), mm))));
        // a soft shadow cast by whatever stands proud toward the key light
        float sh = saturate(1.0 - max(relief(p.xy + vec2(-3.4, 4.9), mm) - h0 - 1.4, 0.0) * 0.28);
        vec3 shaded = faceShade(p, n, V, m, ao * sh, px);
        // when the layers get close to a pixel, box filter them
        if (px > 3.0) {
          float k = floor((p.x + HPITCH * 0.5) / HPITCH);
          float rr = abs(p.x - k * HPITCH);
          float fw = px * 1.2;
          float cov = saturate((barsBelow(p.y + WL + fw * 0.5) - barsBelow(p.y + WL - fw * 0.5)) / fw);
          float inHole = saturate((60.0 - rr) / fw + 0.5);
          float core = saturate((21.0 - rr) / fw + 0.5), poly = saturate((34.0 - rr) / fw + 0.5) - core;
          vec3 stripe = mix(vec3(0.022, 0.036, 0.062), vec3(0.34, 0.30, 0.24), cov);
          vec3 hole = vec3(0.05, 0.055, 0.05) * (1.0 - core - poly) + vec3(0.014, 0.022, 0.04) * core + vec3(0.17, 0.21, 0.30) * poly;
          vec3 avg = mix(stripe, hole, inHole);
          // a sheen that drifts down the polished face
          avg *= 0.75 + 0.55 * exp(-pow((p.y - 1500.0 - p.x * 0.7) / 2300.0, 2.0)) + 0.25 * vnoise(p.xy / 1300.0);
          // the polished face falls away into shadow far along the word lines
          avg *= mix(0.18, 1.0, exp(-pow((p.x - 200.0) / 7600.0, 2.0)));
          // seen whole, the array is not one sheet: it is built as two decks with a thick joint between
          // them, and cut into blocks by trenches that carry a tungsten plate down to the source
          float joint = saturate((78.0 - abs(p.y + 520.0)) / fw + 0.5);
          avg = mix(avg, vec3(0.010, 0.016, 0.030), joint);
          avg += vec3(0.30, 0.17, 0.07) * saturate((17.0 - abs(p.y + 520.0)) / fw + 0.5);
          if (p.x < -2000.0) {
            float bx = mod(p.x + 3700.0, 4800.0) - 2400.0;
            float off = abs(abs(bx) - 2400.0);
            avg = mix(avg, vec3(0.006, 0.010, 0.021), saturate((190.0 - off) / fw + 0.5));
            avg += vec3(0.34, 0.36, 0.42) * saturate((48.0 - off) / fw + 0.5) * (0.7 + 0.6 * vnoise(vec2(p.y / 900.0, floor((p.x + 3700.0) / 4800.0))));
            avg *= 0.8 + 0.42 * hash11(floor((p.x + 3700.0) / 4800.0) + 5.0);
          }
          // warm lamp from the upper left, the cool of the room low on the right
          avg *= mix(vec3(0.78, 0.9, 1.18), vec3(1.2, 1.02, 0.82), smoothstep(-3800.0, 3800.0, p.y * 0.9 - p.x * 0.45));
          avg += trapped(p, m) * 0.8 + pool(p);
          shaded = mix(shaded, avg, saturate((px - 3.0) / 3.0));
        }
        col = shaded;
        tBest = tt;
      } else if (abs(a.y - 1.0) < 1e-3) {
        // the top of the stack: hole caps and the bit lines crossing them
        vec2 g = p.xz;
        float row = floor(-g.y / 130.0 + 0.5);
        float xo = g.x - mod(row, 2.0) * HPITCH * 0.5;
        vec2 q = vec2(xo - floor(xo / HPITCH + 0.5) * HPITCH, g.y + row * 130.0);
        float rr = length(q);
        vec3 alb = vec3(0.02, 0.035, 0.06), F0 = vec3(0.045); float rough = 0.12, metal = 0.0;
        if (rr < 60.0) { alb = vec3(0.035, 0.07, 0.11); if (rr < 49.0) alb = vec3(0.12, 0.09, 0.03); if (rr < 40.5) alb = vec3(0.04, 0.09, 0.16); if (rr < 34.0) { F0 = alb = vec3(0.4, 0.43, 0.5); metal = 1.0; rough = 0.25; } if (rr < 21.0) { alb = vec3(0.01); F0 = vec3(0.045); metal = 0.0; rough = 0.06; } }
        float bl = abs(mod(g.x, 37.5) - 18.75);
        vec3 n = vec3(0.0, 1.0, 0.0);
        if (bl < 8.0) { F0 = alb = vec3(0.95, 0.62, 0.42) * 0.8; metal = 1.0; rough = 0.3; n = normalize(vec3((mod(g.x, 37.5) - 18.75) / 9.0, 1.0, 0.0)); }
        col = brdf(n, V, normalize(vec3(-0.45, 0.7, 0.5)), alb, rough, F0, metal, vec3(1.0, 0.92, 0.8) * 3.0) + alb * (1.0 - metal) * vec3(0.14, 0.18, 0.28) + envBRDF(F0, rough, saturate(dot(n, V))) * envC(reflect(rd, n));
        tBest = t;
      } else {
        float y = mod(p.y + PITCH * 0.5, PITCH) - PITCH * 0.5;
        vec3 n = abs(a.x) > abs(a.z) ? vec3(sign(a.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(a.z));
        vec3 alb, F0; float rough, metal;
        material(abs(y) < WL ? 1 : 2, p, alb, F0, rough, metal);
        col = brdf(n, V, normalize(vec3(-0.45, 0.65, 0.6)), alb, rough, F0, metal, vec3(1.0, 0.92, 0.8) * 3.0) + alb * (1.0 - metal) * vec3(0.14, 0.18, 0.28) + envBRDF(F0, rough, saturate(dot(n, V))) * envC(reflect(rd, n));
        tBest = t;
      }
    }
  }

  // ---- the staircase where each word line surfaces to be wired, and its contact pillars
  {
    vec2 rb = iBox(ro, ird, vec3(1920.0, -5220.0, -2400.0), vec3(3910.0, TOPY + 200.0, 6.0));
    if (rb.x < rb.y && rb.y > 0.0 && rb.x < tBest) {
      for (int i = uZero; i < 30; i++) {
        float top = TOPY - PITCH * 6.0 * float(i + 1);
        vec3 mn = vec3(1920.0 + 66.0 * float(i), -5220.0, -2400.0), mx = vec3(1920.0 + 66.0 * float(i + 1), top, 6.0);
        vec2 r = iBox(ro, ird, mn, mx);
        if (r.x < r.y && r.x > 0.0 && r.x < tBest) {
          vec3 p = ro + rd * r.x;
          vec3 a = (p - 0.5 * (mn + mx)) / (0.5 * (mx - mn)), aa = abs(a);
          vec3 n = aa.x > aa.y && aa.x > aa.z ? vec3(sign(a.x), 0.0, 0.0) : aa.y > aa.z ? vec3(0.0, sign(a.y), 0.0) : vec3(0.0, 0.0, sign(a.z));
          float y = mod(p.y + PITCH * 0.5, PITCH) - PITCH * 0.5;
          vec3 alb, F0; float rough, metal;
          material(n.y > 0.5 ? 1 : abs(y) < WL ? 1 : 2, p, alb, F0, rough, metal);
          col = brdf(n, V, normalize(vec3(-0.45, 0.65, 0.6)), alb, rough, F0, metal, vec3(1.0, 0.92, 0.8) * 3.0) + alb * (1.0 - metal) * vec3(0.14, 0.18, 0.28) + envBRDF(F0, rough, saturate(dot(n, V))) * envC(reflect(rd, n));
          col += brdf(n, V, normalize(vec3(0.62, 0.72, 0.31)), alb, rough, F0, metal, vec3(1.0, 0.8, 0.55) * 3.2);
          // seen from far off, the cut face of each step shows its stack of layers, filtered
          float px = r.x * 2.0 * uTanFov / uRes.y;
          if (n.z > 0.5 && px > 3.0) {
            float fw = px * 1.2;
            float cov = saturate((barsBelow(p.y + WL + fw * 0.5) - barsBelow(p.y + WL - fw * 0.5)) / fw);
            col = mix(col, mix(vec3(0.022, 0.036, 0.062), vec3(0.30, 0.27, 0.22), cov), saturate((px - 3.0) / 3.0));
          }
          // the lip of each step catches the lamp
          float lip = max(9.0, px * 1.3);
          if (n.y < 0.5) col += vec3(0.75, 0.6, 0.38) * saturate(1.0 - (top - p.y) / lip) * 0.75;
          else col += vec3(0.28, 0.22, 0.14);
          tBest = r.x;
        }
        // a tungsten contact landing on this step
        vec2 c = vec2(1953.0 + 66.0 * float(i), -90.0 - 70.0 * mod(float(i), 3.0));
        vec2 o = ro.xz - c, d = rd.xz;
        float qa = dot(d, d), qb = dot(o, d), qc = dot(o, o) - 18.0 * 18.0;
        float disc = qb * qb - qa * qc;
        if (disc > 0.0) {
          float t = (-qb - sqrt(disc)) / qa;
          float yy = ro.y + rd.y * t;
          if (t > 0.0 && t < tBest && yy > top && yy < TOPY + 110.0) {
            vec3 n = vec3((o + d * t).x, 0.0, (o + d * t).y) / 18.0;
            vec3 F0 = vec3(0.6, 0.58, 0.53);
            col = brdf(n, V, normalize(vec3(-0.45, 0.65, 0.6)), F0, 0.3, F0, 1.0, vec3(1.0, 0.92, 0.8) * 3.0) + envBRDF(F0, 0.3, saturate(dot(n, V))) * envC(reflect(rd, n));
            col += brdf(n, V, normalize(vec3(0.8, 0.5, 0.33)), F0, 0.25, F0, 1.0, vec3(1.0, 0.8, 0.55) * 3.5);
            tBest = t;
          }
        }
      }
    }
  }
  // neighbouring blocks across the slits
  if (tBest > 9e5 && rd.y < 0.0) {
    float t = (-5220.0 - ro.y) / rd.y;
    vec3 p = ro + rd * t;
    float lines = smoothstep(0.1, 0.25, abs(fract(p.x / 150.0) - 0.5));
    col = mix(vec3(0.008, 0.012, 0.02), vec3(0.03, 0.036, 0.05), lines) * exp(-t / 40000.0);
    tBest = t;
  }
  col = mix(col, envC(rd) * 0.22, 1.0 - exp(-max(tBest - 6000.0, 0.0) / 26000.0));
  return vec4(col, min(tBest, 1e5));
}
