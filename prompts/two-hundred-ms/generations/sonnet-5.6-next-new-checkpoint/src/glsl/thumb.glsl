// Macro: a thumb over a wet touchscreen at night. Units: millimetres. Glass surface is y = 0.
uniform mat3 uThumbM;       // world -> thumb-local rotation
uniform vec3 uThumbT;       // thumb-local origin in world space
uniform float uPress;       // 0 = hovering, 1 = pressed flat
uniform float uRed;         // heart turns red (row by row)
uniform float uCountNew;    // local count updated
uniform float uDetect;      // controller has located the touch
uniform float uScanRow;     // current drive row position (world z)
uniform vec4 uDrop[28];     // droplets: x, z, contact radius, height
uniform sampler2D uUI;      // R heart outline, G heart fill, B old count, A new count
uniform vec3 uContact;      // contact point on the glass

const vec3 KEY_DIR = vec3(-0.52, 0.68, 0.52);
const vec3 KEY_COL = vec3(1.0, 0.925, 0.86) * 3.0;
const vec3 RIM_DIR = vec3(0.35, 0.28, -0.89);
const vec3 RIM_COL = vec3(0.45, 0.62, 1.0) * 2.4;
const vec3 WARM_DIR = vec3(0.88, 0.22, -0.42);
const vec3 WARM_COL = vec3(1.0, 0.48, 0.18) * 1.5;
const vec2 HEART_C = vec2(-5.2, 0.4);

// ------------------------------------------------------------ fingerprint
float ridgePhase(vec2 uv) {
  vec2 core = vec2(8.4, 0.9);
  vec2 d = uv - core;
  float w = 0.55 * vnoise(uv * 0.55) + 0.28 * vnoise(uv * 1.7 + 4.1) + 0.07 * vnoise(uv * 5.3 + 1.3);
  float loop = length(d * vec2(0.82, 1.0));
  float arch = (d.x) * 0.92 + d.y * d.y * 0.045;
  float k = smoothstep(1.0, 4.5, d.x);
  float f = mix(loop, arch, k) + w * 0.62;
  // minutiae: phase dislocations make ridges fork and end
  const vec3 m[9] = vec3[9](vec3(5.2, 2.6, 1.0), vec3(11.5, -2.1, -1.0), vec3(7.0, -4.2, 1.0), vec3(12.8, 3.9, -1.0),
    vec3(3.6, -1.0, -1.0), vec3(9.6, 5.3, 1.0), vec3(15.2, 0.6, 1.0), vec3(6.1, 6.8, -1.0), vec3(13.9, -5.4, 1.0));
  for (int i = uZero; i < 9; i++) f += m[i].z * atan(uv.y - m[i].y, uv.x - m[i].x) * (0.47 / TAU);
  return f / 0.47;
}
vec2 padUV(vec3 q) { return vec2(q.x, atan(q.z, -(q.y - 0.4)) * 8.4); }

// ridge height 0..1 and pore mask
vec2 ridges(vec3 q) {
  vec2 uv = padUV(q);
  float ph = ridgePhase(uv);
  float c = 0.5 + 0.5 * cos(TAU * ph);
  float h = pow(c, 0.7) * (0.75 + 0.5 * vnoise(uv * 1.9 + 9.0));
  // sweat pores sit along the ridge crests
  vec2 d = uv - vec2(8.4, 0.9);
  float s = atan(d.y, d.x) * max(length(d), 1.0) + 0.3 * vnoise(uv * 2.0);
  float id = floor(ph + 0.5);
  float cell = s / 0.44 + hash11(id * 3.7) * 7.0;
  float along = (fract(cell) - 0.5 - (hash12(vec2(floor(cell), id)) - 0.5) * 0.4) * 0.44;
  float across = (ph - id) * 0.47;
  float pore = smoothstep(0.075, 0.025, length(vec2(along, across))) * step(0.12, hash12(vec2(floor(cell) + 5.0, id)));
  return vec2(h, pore);
}

// ------------------------------------------------------------ thumb shape
float thumbBase(vec3 q) {
  float d = sdTaper(q, vec3(7.4, 0.7, 0.0), vec3(23.0, 1.0, 0.0), 7.1, 9.2);
  d = smin(d, sdEllipsoid(q - vec3(10.6, -1.7, 0.0), vec3(8.4, 6.3, 8.3)), 3.2);
  d = smin(d, sdEllipsoid(q - vec3(25.5, 0.9, 0.0), vec3(6.5, 9.9, 10.3)), 2.6);
  d = smin(d, sdTaper(q, vec3(26.0, 0.9, 0.0), vec3(47.0, -0.2, 0.0), 9.7, 10.6), 2.0);
  d = smin(d, sdTaper(q, vec3(47.0, -0.2, 0.0), vec3(72.0, -5.0, 0.0), 10.6, 14.0), 4.0);
  return d;
}
float nailMask(vec3 q) {
  vec2 p = vec2(q.x - 10.2, q.z);
  float r = sdRRect(p, vec2(7.2, 6.2), 5.4);
  return smoothstep(0.35, -0.25, r) * smoothstep(1.5, 4.5, q.y);
}
float thumbSDF(vec3 wp, bool detail) {
  vec3 q = uThumbM * (wp - uThumbT);
  float d = thumbBase(q);
  if (d < 1.2) {
    // flexion creases on the palmar side of the joint
    float pal = smoothstep(1.0, -4.0, q.y);
    float c1 = q.x - 22.6 - 0.9 * sin(q.z * 0.23) - 0.35 * vnoise(q.zz * 0.9);
    float c2 = q.x - 25.7 - 0.7 * sin(q.z * 0.19 + 1.7) - 0.4 * vnoise(q.zz * 1.3 + 3.0);
    d += pal * (0.34 * exp(-c1 * c1 * 14.0) + 0.24 * exp(-c2 * c2 * 20.0));
    // nail plate, slightly raised with a fold around it
    float nm = nailMask(q);
    d -= 0.42 * nm;
    vec2 np = vec2(q.x - 10.2, q.z);
    float nr = sdRRect(np, vec2(7.2, 6.2), 5.4);
    d += 0.22 * exp(-(nr - 0.35) * (nr - 0.35) * 9.0) * smoothstep(1.5, 4.5, q.y) * step(0.0, q.x - 3.4);
    if (detail && d < 0.5) {
      float print = smoothstep(5.0, 0.2, q.y - 0.12 * q.x + 0.8) * smoothstep(23.0, 19.0, q.x);
      if (print > 0.001) {
        vec2 r = ridges(q);
        d += print * (0.056 * (0.55 - r.x) + 0.017 * r.y);
      }
      d -= ((vnoise3(q * 3.1) - 0.5) * 0.03 + (vnoise3(q * 8.7) - 0.5) * 0.011) * (1.0 - nm);
    }
  }
  // pressing against the glass flattens the pad and bulges its rim
  if (uPress > 0.0) {
    float contact = length((wp - uContact).xz);
    d -= uPress * 0.28 * exp(-pow((contact - 4.2) * 0.55, 2.0)) * smoothstep(2.5, 0.0, wp.y);
    d = smax(d, 0.004 - wp.y, 0.28);
  }
  return d;
}
vec3 thumbNormal(vec3 p, float e) {
  vec3 n = vec3(0.0);
  for (int i = uZero; i < 4; i++) {
    vec3 k = 0.5773 * (2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0);
    n += k * thumbSDF(p + k * e, true);
  }
  return normalize(n);
}
// returns hit distance or -1
float marchThumb(vec3 ro, vec3 rd, float tmax, int steps) {
  // bounding capsule pre-test
  vec3 ax = vec3(uThumbM[0][0], uThumbM[1][0], uThumbM[2][0]);
  float t = 0.0;
  for (int i = uZero; i < steps; i++) {
    vec3 p = ro + rd * t;
    vec3 rel = p - uThumbT;
    float s = clamp(dot(rel, ax), 6.0, 66.0);
    float bound = length(rel - ax * s) - 16.0;
    float d;
    if (bound > 0.6) d = bound;
    else d = thumbSDF(p, true) * 0.82;
    if (d < 0.0025 + 0.35 * pxAt(t)) return t;
    t += d;
    if (t > tmax) break;
  }
  return -1.0;
}
float softShadow(vec3 ro, vec3 L, float k) {
  float res = 1.0, t = 0.12;
  for (int i = uZero; i < 36; i++) {
    float d = thumbSDF(ro + L * t, false);
    res = min(res, k * d / t);
    t += clamp(d, 0.15, 3.5);
    if (res < 0.004 || t > 45.0) break;
  }
  res = clamp(res, 0.0, 1.0);
  return res * res * (3.0 - 2.0 * res);
}

// ------------------------------------------------------------ night balcony environment
vec3 envLight(vec3 d) {
  float up = d.y;
  vec3 sky = mix(vec3(0.016, 0.017, 0.028), vec3(0.003, 0.005, 0.012), smoothstep(0.0, 0.7, up));
  sky += vec3(0.11, 0.045, 0.014) * exp(-abs(up + 0.02) * 9.0) * smoothstep(0.2, -0.6, d.z);
  vec3 city = mix(vec3(0.02, 0.012, 0.007), vec3(0.004, 0.004, 0.005), smoothstep(-0.05, -0.7, up));
  vec3 c = up > 0.0 ? sky : city;
  // light spilling from the room behind the camera, seen as a soft window in reflections
  vec3 k = normalize(KEY_DIR);
  vec3 tx = normalize(cross(vec3(0, 1, 0), k)), ty = cross(k, tx);
  float kd = dot(d, k);
  if (kd > 0.0) {
    vec2 w = vec2(dot(d, tx), dot(d, ty)) / kd;
    float win = smoothstep(0.06, -0.06, sdRRect(w, vec2(0.30, 0.20), 0.05));
    float bars = 1.0 - 0.85 * (smoothstep(0.014, 0.006, abs(w.x)) + smoothstep(0.012, 0.005, abs(w.y - 0.02)));
    c += vec3(1.0, 0.82, 0.62) * 2.2 * win * bars + vec3(1.0, 0.8, 0.6) * 0.12 * pow(kd, 18.0);
  }
  c += RIM_COL * 0.22 * pow(max(dot(d, normalize(RIM_DIR)), 0.0), 40.0);
  c += WARM_COL * 0.5 * pow(max(dot(d, normalize(WARM_DIR)), 0.0), 120.0);
  return c;
}

// lamps of the buildings across the street, seen only as reflections
vec3 streetGlints(vec3 d) {
  if (d.z > 0.0 || d.y < 0.0) return vec3(0.0);
  vec2 w = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) / vec2(0.085, 0.07);
  vec2 id = floor(w), f = fract(w) - 0.5;
  vec3 h = hash32(id + 41.0);
  float on = step(0.82, h.x) * step(id.y, 5.0);
  float r = length((f - (h.yz - 0.5) * 0.4) * vec2(1.0, 0.85));
  return mix(vec3(1.0, 0.55, 0.22), vec3(0.75, 0.85, 1.0), step(0.75, h.y)) * on * (0.04 + 0.22 * h.z * h.z) * smoothstep(0.34, 0.12, r);
}

float bokehDisc(vec2 p, float r) {
  // nine rounded blades, slightly brighter at the rim as real lenses are
  float a = atan(p.y, p.x);
  float poly = cos(PI / 9.0) / cos(mod(a + 0.3, TAU / 9.0) - PI / 9.0);
  float d = length(p) / mix(poly, 1.0, 0.65);
  float edge = r * 0.09;
  return smoothstep(r + edge, r - edge, d) * (0.82 + 0.3 * smoothstep(0.55, 0.96, d / r));
}
// the city below the balcony, far out of focus
vec3 bokehCity(vec3 d) {
  float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1.0, 1.0));
  vec3 col = envLight(d) * 0.9;
  // distant river catching the lights
  float river = exp(-pow((el + 0.19 + 0.025 * sin(az * 5.0)) * 42.0, 2.0));
  col += vec3(0.05, 0.032, 0.018) * river * (0.5 + vnoise(vec2(az * 60.0, el * 220.0)));
  // the hills around the city, soft against the lit cloud
  float ridge = 0.012 + 0.05 * vnoise(vec2(az * 3.1 + 4.0, 0.5)) + 0.018 * vnoise(vec2(az * 11.0, 2.5));
  float hill = smoothstep(0.012, -0.012, el - ridge);
  col = mix(col, vec3(0.0075, 0.006, 0.0072), hill * smoothstep(-0.12, -0.02, el));
  col += vec3(0.05, 0.026, 0.014) * smoothstep(0.1, 0.0, el - ridge) * (1.0 - hill) * (0.5 + fbm(vec2(az * 7.0, el * 20.0), 3));
  vec2 s = vec2(az, el);
  for (int layer = uZero; layer < 3; layer++) {
    float cell = layer == 0 ? 0.062 : (layer == 1 ? 0.041 : 0.029);
    float rad = layer == 0 ? 0.023 : (layer == 1 ? 0.0165 : 0.0115);
    vec2 g = s / cell + float(layer) * 17.3;
    vec2 gi = floor(g);
    for (int cellN = uZero; cellN < 9; cellN++) {
      int x = cellN % 3 - 1, y = cellN / 3 - 1;
      vec2 id = gi + vec2(x, y);
      vec3 h = hash32(id + float(layer) * 31.0);
      vec2 pos = (id + 0.15 + 0.7 * hash22(id * 1.7 + 3.0) - float(layer) * 17.3) * cell;
      float elev = pos.y;
      // lights cluster on the hills and streets below the horizon
      float density = 0.62 * exp(-pow((elev + 0.12) * 6.5, 2.0)) + 0.34 * exp(-pow((elev + 0.34) * 4.5, 2.0)) + 0.09 * exp(-pow((elev - 0.012) * 40.0, 2.0));
      density *= 0.55 + 0.9 * vnoise(pos * 7.0 + float(layer));
      if (h.x > density) continue;
      vec3 lc = h.y < 0.55 ? vec3(1.0, 0.43, 0.1) : (h.y < 0.78 ? vec3(1.0, 0.72, 0.45) : (h.y < 0.93 ? vec3(0.82, 0.9, 1.0) : (h.y < 0.965 ? vec3(1.0, 0.09, 0.05) : vec3(0.1, 0.85, 0.5))));
      float inten = (0.07 + 1.5 * pow(h.z, 5.0)) * (layer == 0 ? 1.0 : 0.62);
      float r = rad * (0.82 + 0.36 * hash12(id + 9.0));
      col += lc * inten * bokehDisc(s - pos, r);
    }
  }
  // blurred wrought-iron balcony rail crossing the view
  float rail = smoothstep(0.016, -0.004, abs(el + 0.045 - az * 0.012) - 0.007);
  col = mix(col, vec3(0.004, 0.0035, 0.004), rail * 0.86);
  col += vec3(0.9, 0.6, 0.35) * 0.09 * smoothstep(0.004, 0.0, abs(el + 0.037 - az * 0.012)) * (0.4 + vnoise(vec2(az * 90.0, 0.0)));
  float post = smoothstep(0.02, -0.004, abs(mod(az + 0.31, 0.52) - 0.26) - 0.006) * step(el, -0.045);
  col = mix(col, vec3(0.004, 0.0035, 0.004), post * 0.72);
  return col;
}

// ------------------------------------------------------------ display under the glass
const float PITCH = 0.0556; // 457 pixels per inch
vec4 uiAt(vec2 xz) {
  vec2 uv = vec2((xz.x + 16.0) / 32.0, (12.0 - xz.y) / 24.0);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  return textureLod(uUI, uv, 0.0);
}
vec3 uiColor(vec2 xz) {
  vec4 m = uiAt(xz);
  // the red fill sweeps down the rows as the display refreshes
  float row = (xz.y - (HEART_C.y - 5.0)) / 10.0;
  float lit = smoothstep(row - 0.04, row + 0.04, uRed * 1.12 - 0.06);
  vec3 c = vec3(0.0016, 0.0016, 0.002);
  c = mix(c, vec3(0.23, 0.23, 0.25), m.r * (1.0 - lit));
  c = mix(c, vec3(0.92, 0.0035, 0.007), max(m.g, m.r) * lit);
  float digits = mix(m.b, m.a, uCountNew);
  c = mix(c, vec3(0.3, 0.3, 0.32), digits);
  return c;
}
// diamond subpixel layout: large red and blue, small green
vec3 oled(vec2 xz, float foot) {
  float vis = smoothstep(PITCH * 0.42, PITCH * 0.17, foot);
  vec3 avg = vis < 1.0 ? uiColor(xz) : vec3(0.0);
  if (vis <= 0.0) return avg;
  vec2 g = xz / PITCH;
  float aa = clamp(foot / PITCH, 0.008, 0.5);
  vec3 col = vec3(0.0);
  vec2 n = floor(g + 0.5);
  float par = mod(n.x + n.y, 2.0);
  float dd = abs(g.x - n.x) + abs(g.y - n.y);
  float shapeRB = smoothstep(0.445 + aa, 0.445 - aa, dd);
  vec3 c0 = uiColor(n * PITCH);
  float tex = 0.9 + 0.2 * vnoise(g * 9.0);
  float bevel = 0.8 + 0.2 * smoothstep(0.44, 0.2, dd);
  if (par < 0.5) col.r += c0.r * shapeRB * 4.9 * tex * bevel; else col.b += c0.b * shapeRB * 4.9 * tex * bevel;
  vec2 gc = floor(g) + 0.5;
  float gd = length((g - gc) * vec2(1.12, 0.92));
  col.g += uiColor(gc * PITCH).g * smoothstep(0.262 + aa, 0.262 - aa, gd) * 4.3 * tex;
  return mix(avg, col, vis);
}
// projected-capacitive electrodes: interlocking diamonds
vec2 diamondCell(vec2 xz) {
  vec2 r = rot(0.7853981) * xz / 3.4;
  return r;
}
float itoEdge(vec2 xz, float foot) {
  vec2 g = diamondCell(xz);
  vec2 f = abs(fract(g) - 0.5);
  float e = 0.5 - max(f.x, f.y);
  float w = 0.02;
  return smoothstep(w + foot / 3.4, w, e);
}

float smudgeMask(vec2 xz) {
  vec2 p = rot(0.5) * (xz - vec2(-7.5, 3.2));
  float e = length(p / vec2(5.4, 3.6));
  float patchy = fbm(xz * 0.9, 4);
  float print = 0.5 + 0.5 * sin(TAU * (length(p * vec2(0.8, 1.15) + 0.35 * vnoise(p * 1.3)) / 0.5));
  float m = smoothstep(1.25, 0.35, e + (patchy - 0.5) * 0.8);
  return m * (0.45 + 0.55 * smoothstep(0.25, 0.8, print)) * (0.6 + 0.8 * patchy);
}
// micro-scratches: fine straight grooves that flash when they face the light
float scratches(vec2 xz, vec3 H, float foot) {
  float s = 0.0;
  for (int k = uZero; k < 3; k++) {
    float sc = k == 0 ? 3.2 : (k == 1 ? 5.7 : 9.5);
    vec2 g = xz / sc + float(k) * 11.7;
    vec2 id = floor(g), f = fract(g) - 0.5;
    vec3 h = hash32(id + float(k) * 3.0);
    if (h.z > 0.55) continue;
    float a = h.x * PI;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 p = f - (h.xy - 0.5) * 0.4;
    float along = dot(p, dir), across = dot(p, vec2(-dir.y, dir.x)) + 0.03 * along * along;
    float w = 0.0016 + foot / sc * 0.5;
    float line = smoothstep(w, 0.0, abs(across)) * smoothstep(0.36, 0.1, abs(along));
    float face = pow(max(1.0 - abs(dot(H.xz, dir)), 0.0), 8.0);
    s += line * (0.12 + 1.8 * face) * min(1.0, 0.0016 / w * 1.7);
  }
  return s;
}

// ------------------------------------------------------------ shading
vec3 skinColor(vec3 p, vec3 n, vec3 v, float shadowQ) {
  vec3 q = uThumbM * (p - uThumbT);
  float nm = nailMask(q);
  float mott = fbm3(q * 0.42, 4);
  float fine = fbm3(q * 2.6 + 5.0, 3);
  vec3 alb = mix(vec3(0.40, 0.232, 0.17), vec3(0.52, 0.33, 0.245), mott);
  alb = mix(alb, vec3(0.45, 0.17, 0.14), smoothstep(0.5, 0.8, fbm3(q * 0.23 + 2.0, 3)) * 0.5);
  alb = mix(alb, vec3(0.56, 0.42, 0.31), smoothstep(0.55, 0.85, fbm3(q * 0.9 + 11.0, 3)) * 0.35);
  alb *= 0.9 + 0.2 * fine;
  alb *= 1.0 - 0.12 * smoothstep(0.62, 0.8, vnoise3(q * 5.5));
  float print = smoothstep(5.0, 0.2, q.y - 0.12 * q.x + 0.8) * smoothstep(23.0, 19.0, q.x);
  vec2 r = vec2(0.5, 0.0);
  if (print > 0.001 && nm < 0.5) {
    r = ridges(q);
    alb *= 1.0 + print * (r.x - 0.6) * 0.09;
    alb *= 1.0 - print * r.y * 0.3;
  }
  float crease = exp(-pow(q.x - 22.6 - 0.9 * sin(q.z * 0.23), 2.0) * 9.0) * smoothstep(1.0, -4.0, q.y);
  alb *= 1.0 - 0.25 * crease;
  float rough = 0.43 + (fine - 0.5) * 0.2 - print * (r.x - 0.5) * 0.08;
  if (nm > 0.001) {
    float ridge = vnoise(vec2(q.z * 5.0, q.x * 0.15));
    vec3 nail = mix(vec3(0.5, 0.22, 0.17), vec3(0.55, 0.36, 0.28), smoothstep(5.0, 3.3, q.x));
    nail = mix(nail, vec3(0.6, 0.42, 0.34), smoothstep(14.5, 17.0, q.x) * 0.7);
    nail *= 0.95 + 0.1 * ridge;
    alb = mix(alb, nail, nm);
    rough = mix(rough, 0.2, nm);
  }
  // ambient occlusion from the shape itself and the glass below (probes 0-3), and thickness toward
  // the light, for light bleeding through the flesh (probes 4-6)
  float ao = 1.0, thick = 0.0;
  for (int i = uZero; i < 7; i++) {
    bool outward = i < 4;
    float h = outward ? 0.12 + 0.55 * float(i) * float(i) * 0.55 : 0.8 + float(i - 4) * 1.7;
    float d = thumbSDF(p + n * (outward ? h : -h), false);
    if (outward) ao -= max(h - min(d, p.y + n.y * h), 0.0) / h * 0.17;
    else thick += max(-d, 0.0) / h;
  }
  ao = clamp(ao, 0.15, 1.0);
  vec3 L = normalize(KEY_DIR), R = normalize(RIM_DIR), W = normalize(WARM_DIR);
  float thin = 1.0 - clamp(thick / 2.4, 0.0, 1.0);
  vec3 col = vec3(0.0);
  // wrapped diffuse: red light travels furthest under the skin
  vec3 wrap = vec3(0.48, 0.24, 0.15);
  float ndl = dot(n, L);
  vec3 diffW = clamp((ndl + wrap) / (1.0 + wrap), 0.0, 1.0);
  diffW *= diffW * (3.0 - 2.0 * diffW) * 0.55 + diffW * 0.45;
  vec3 sh = mix(vec3(shadowQ), sqrt(vec3(shadowQ)), vec3(0.75, 0.25, 0.05));
  col += alb * diffW * KEY_COL * sh / PI * 1.15;
  col += alb * vec3(1.0, 0.25, 0.1) * exp(-ndl * ndl * 18.0) * 0.08 * sh.r;
  // two specular lobes: broad skin roughness and a thin oily film
  vec3 H = normalize(L + v);
  float NoV = abs(dot(n, v)) + 1e-4, NoL = max(ndl, 0.0), NoH = max(dot(n, H), 0.0);
  vec3 F = F_Schlick(max(dot(v, H), 0.0), vec3(0.028));
  float a1 = rough * rough, a2 = mix(0.12, 0.3, vnoise3(q * 1.3)); a2 *= a2;
  col += (D_GGX(NoH, a1) * V_Smith(NoV, NoL, a1) * 0.85 + D_GGX(NoH, a2) * V_Smith(NoV, NoL, a2) * 0.22) * F * KEY_COL * NoL * shadowQ;
  // rim and warm city side light
  col += brdf(n, v, R, alb, rough * 0.9, vec3(0.03), 0.0, RIM_COL) * ao;
  col += brdf(n, v, W, alb, rough, vec3(0.03), 0.0, WARM_COL) * ao;
  col += alb * vec3(1.0, 0.22, 0.1) * thin * (pow(max(dot(-v, R), 0.0), 2.0) * 0.8 + pow(max(dot(-v, W), 0.0), 2.0) * 0.5 + 0.035);
  // ambient from the night and from the glass reflecting it
  vec3 amb = mix(vec3(0.022, 0.018, 0.017), vec3(0.05, 0.055, 0.075), n.y * 0.5 + 0.5);
  col += alb * amb * ao * 1.5;
  col += envBRDF(vec3(0.028), rough, NoV) * envLight(reflect(-v, n)) * ao;
  // light from the display itself: red once the heart fills
  vec3 toHeart = vec3(HEART_C.x, -0.4, HEART_C.y) - p;
  float dh2 = dot(toHeart, toHeart);
  float facing = max(dot(n, normalize(toHeart)) * 0.6 + 0.4, 0.0);
  vec3 emit = mix(vec3(0.05, 0.05, 0.055), vec3(1.5, 0.06, 0.12), uRed);
  col += alb * emit * facing * 7.0 / (6.0 + dh2);
  return col;
}

// ------------------------------------------------------------ the glass, the droplets, the scene
vec3 phoneEdge(vec3 P, vec3 rd, float d) {
  // polished metal band around the glass
  vec3 n = normalize(vec3(0.0, 1.0, 0.0) + vec3(P.x > 0.0 ? 0.8 : -0.8, 0.0, 0.0) * smoothstep(0.2, 1.4, d));
  vec3 r = reflect(rd, n);
  return envLight(r) * vec3(0.55, 0.56, 0.6) + vec3(0.004);
}

// Written so that the march, the normal, the soft shadow, the skin and the display each appear once:
// the D3D compiler inlines every call, and repeated copies cost tens of seconds of load time.
vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  float tPlane = rd.y < -1e-4 ? -ro.y / rd.y : 1e9;
  // droplets: spherical caps resting on the glass
  float tDrop = 1e9; vec3 nDrop = vec3(0); vec4 drop = vec4(0);
  for (int i = uZero; i < 28; i++) {
    vec4 D = uDrop[i];
    if (D.z <= 0.0) continue;
    float Rs = (D.z * D.z + D.w * D.w) / (2.0 * D.w);
    vec3 c = vec3(D.x, D.w - Rs, D.y);
    vec2 h = iSphere(ro, rd, c, Rs);
    if (h.x < h.y && h.x > 0.0 && h.x < tDrop) {
      vec3 p = ro + rd * h.x;
      if (p.y >= 0.0) { tDrop = h.x; nDrop = (p - c) / Rs; drop = D; }
    }
  }
  float tSurf = min(tPlane, tDrop);
  vec3 P = ro + rd * tSurf;
  vec3 Pp = ro + rd * tPlane;
  float edgeD = rd.y < -1e-4 ? sdRRect(vec2(Pp.x + 1.0, Pp.z - 12.0), vec2(35.0, 68.0), 9.0) : 1e9;

  // The thumb is marched once for the eye and, from glass or water, once more for the reflection.
  // kind: 1 skin, 2 droplet, 3 glass, 4 phone edge, 5 the city beyond
  int kind = 0;
  float tThumb = -1.0, tRef = -1.0;
  vec3 N = vec3(0.0, 1.0, 0.0), R = vec3(0.0);
  vec3 mo = ro, md = rd;
  float mmax = 220.0;
  int msteps = uLive == 1 ? 90 : 150;
  for (int pass = uZero; pass < 2; pass++) {
    float t = marchThumb(mo, md, mmax, msteps);
    if (pass == 1) { tRef = t; break; }
    tThumb = t;
    if (t > 0.0 && t < tSurf) { kind = 1; break; }
    if (tDrop < 1e8) {
      kind = 2; N = nDrop; R = reflect(rd, N);
      mo = P + N * 0.02; mmax = 50.0; msteps = 40;
    } else if (tPlane < 1e8 && edgeD < 0.0) {
      kind = 3;
      // gentle waviness of a thin water film
      vec2 wav = noised(P.xz * 0.32 + 7.0).yz * 0.0022 + noised(P.xz * 1.7).yz * 0.0006;
      N = normalize(vec3(-wav.x, 1.0, -wav.y)); R = reflect(rd, N);
      mo = P + vec3(0, 0.01, 0); mmax = 70.0; msteps = uLive == 1 ? 40 : 72;
    } else { kind = (tPlane < 1e8 && edgeD < 1.8) ? 4 : 5; break; }
    md = R;
  }

  bool direct = kind == 1;
  bool wantSkin = direct || tRef > 0.0;
  vec3 srd = direct ? rd : R;
  float st = direct ? tThumb : tRef;
  vec3 sp3 = (direct ? ro : P) + srd * st;
  vec3 sn = vec3(0.0, 1.0, 0.0);
  if (wantSkin) sn = thumbNormal(sp3, max(0.006, pxAt(st) * 0.6));
  // one soft shadow per pixel, cast from whatever the eye sees
  float shadow = 1.0;
  if (kind <= 3) {
    vec3 so = direct ? sp3 + sn * 0.05 : (kind == 2 ? P + N * 0.03 : P + vec3(0, 0.02, 0));
    shadow = softShadow(so, normalize(KEY_DIR), direct ? 11.0 : (kind == 2 ? 8.0 : 7.0));
  }
  vec3 skin = vec3(0.0);
  if (wantSkin) skin = skinColor(sp3, sn, -srd, direct ? shadow : 1.0);
  if (direct) return vec4(skin, tThumb);

  // what the display emits, seen through 0.6 mm of glass or through a bead of water
  vec2 sxz = vec2(0.0), under_xz = vec2(0.0);
  vec3 w = vec3(0.0);
  float rim = 0.0;
  vec3 screen = vec3(0.0);
  if (kind == 2) {
    // refract into the water and look at the screen through the little lens
    w = refract(rd, N, 1.0 / 1.333);
    float tg = w.y < -0.02 ? -P.y / w.y : 4.0;
    under_xz = (P + w * tg).xz;
    rim = length(under_xz - vec2(drop.x, drop.y)) / drop.z;
    sxz = under_xz + w.xz * 0.5;
  } else if (kind == 3) {
    vec3 rr = refract(rd, vec3(0, 1, 0), 1.0 / 1.5);
    sxz = P.xz + rr.xz * (0.62 / max(-rr.y, 0.2));
  }
  if (kind == 2 || kind == 3) screen = oled(sxz, pxAt(tSurf) * (kind == 2 ? 0.7 : 1.25));

  // the city: either straight past the phone or mirrored in a droplet
  vec3 city = vec3(0.0);
  if (kind == 5 || (kind == 2 && tRef <= 0.0)) city = bokehCity(kind == 5 ? rd : normalize(vec3(R.x, -abs(R.y) * 0.45, R.z)));

  if (kind == 2) {
    vec3 V = -rd;
    float F = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
    vec3 under = screen * 1.05;
    under += vec3(0.0023, 0.0026, 0.003) * itoEdge(under_xz, 0.01);
    under *= 1.0 - 0.75 * smoothstep(0.7, 1.05, rim);
    // focused light on the far side of the drop
    vec3 L = normalize(KEY_DIR);
    float caustic = pow(max(dot(normalize(under_xz - vec2(drop.x, drop.y)), -normalize(L.xz)), 0.0), 3.0) * smoothstep(0.25, 0.85, rim) * smoothstep(1.05, 0.85, rim);
    under += KEY_COL * caustic * 0.04;
    vec3 ref = skin;
    if (tRef <= 0.0) ref = envLight(R) * 1.6 + streetGlints(R) * 5.0 + city * smoothstep(0.75, 0.05, R.y) * 0.9;
    vec3 col = under * (1.0 - F) + ref * max(F * 1.8, 0.07);
    vec3 H = normalize(L + V);
    col += KEY_COL * D_GGX(max(dot(N, H), 0.0), 0.02) * 0.0022 * shadow;
    col += RIM_COL * pow(max(dot(R, normalize(RIM_DIR)), 0.0), 160.0) * 1.4;
    col += WARM_COL * pow(max(dot(R, normalize(WARM_DIR)), 0.0), 90.0) * 1.1;
    col += vec3(1.5, 0.06, 0.14) * uRed * 0.04 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.0) * exp(-dot(P.xz - HEART_C, P.xz - HEART_C) / 30.0);
    return vec4(col, tDrop);
  }

  if (kind == 3) {
    float foot = pxAt(tPlane) / max(abs(rd.y), 0.12);
    vec3 V = -rd;
    float cosv = clamp(dot(N, V), 0.02, 1.0);
    float F = 0.028 + 0.972 * pow(1.0 - cosv, 5.0);
    vec3 col = screen * (1.0 - F);
    // faint transparent electrodes and the drive row being scanned
    float edge = itoEdge(sxz, foot);
    vec2 cell = diamondCell(sxz);
    float which = mod(floor(cell.x) + floor(cell.y), 2.0);
    col += vec3(0.0023, 0.0026, 0.003) * (edge * 1.4 + which * 0.3) * (0.35 + shadow);
    float rowGlow = exp(-pow((sxz.y - uScanRow) / 1.15, 2.0));
    col += vec3(0.05, 0.034, 0.015) * rowGlow * (edge * 0.65 + 0.1 * which);
    float dc = length((sxz - uContact.xz) * vec2(1.0, 1.0));
    col += vec3(0.16, 0.11, 0.045) * uDetect * exp(-dc * dc / 14.0) * (edge * 0.9 + 0.05);
    // reflection of the thumb and the night
    float sm = smudgeMask(P.xz);
    vec3 ref = skin * 0.9;
    if (tRef <= 0.0) ref = envLight(R) + streetGlints(R);
    col += ref * F * (1.0 - 0.55 * sm) * 1.25;
    // oily smudge scatters the key light
    vec3 L = normalize(KEY_DIR);
    vec3 H = normalize(L + V);
    col += sm * (vec3(0.006, 0.0058, 0.006) + KEY_COL * pow(max(dot(N, H), 0.0), 14.0) * 0.012) * (0.25 + 0.75 * shadow);
    col += KEY_COL * scratches(P.xz, H, foot) * 0.0055 * (0.3 + 0.7 * shadow);
    col += KEY_COL * D_GGX(max(dot(N, H), 0.0), 0.012) * 0.00012 * shadow;
    // fine dust
    vec2 dg = P.xz / 0.9;
    vec3 dh = hash32(floor(dg));
    if (dh.z > 0.9) {
      float dr = 0.012 + 0.03 * dh.x * dh.x;
      float dd = length((fract(dg) - 0.5 - (dh.xy - 0.5) * 0.7) * 0.9);
      col += vec3(0.07, 0.065, 0.06) * smoothstep(dr + foot, dr - foot, dd) * (0.2 + shadow) * min(1.0, dr / foot);
    }
    // contact shadow (probe 0) and the soft ring where skin meets glass (probe 1)
    float above = 0.0, touching = 0.0;
    for (int i = uZero; i < 2; i++) {
      float v = thumbSDF(P + vec3(0, i == 0 ? 0.6 : 0.05, 0), false);
      if (i == 0) above = v; else touching = v;
    }
    col *= mix(1.0, clamp(above / 1.6 + 0.45, 0.25, 1.0), 0.55);
    col *= 1.0 - 0.3 * uPress * smoothstep(0.5, 0.0, touching);
    return vec4(col, tPlane);
  }
  if (kind == 4) return vec4(phoneEdge(Pp, rd, edgeD), tPlane);
  // beyond the phone: the city, already defocused, so keep it on the focal plane for the lens pass
  return vec4(city, uFocus / max(dot(rd, uCamM[2]), 0.1));
}
