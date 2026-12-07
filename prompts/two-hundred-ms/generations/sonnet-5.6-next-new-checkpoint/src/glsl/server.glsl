// Inside a one-unit server with the lid off. Units millimetres. Back of the chassis is -z,
// the drive bays are at +z. Board surface at y = 0.
uniform float uHead;       // millimetres our data has travelled along its path
uniform float uHeadGain;

const vec3 AMB = vec3(1.0, 0.50, 0.13);

// the route: network card -> processor -> memory and back -> drive
const vec2 PATH[8] = vec2[8](vec2(92.0, -318.0), vec2(92.0, -232.0), vec2(30.0, -170.0), vec2(-72.0, -68.0), vec2(-128.0, -40.0), vec2(-66.0, 4.0), vec2(-10.0, 120.0), vec2(0.0, 262.0));

float pathDist(vec2 p, out float arc) {
  float best = 1e5, acc = 0.0; arc = 0.0;
  for (int i = uZero; i < 7; i++) {
    vec2 a = PATH[i], b = PATH[i + 1], ab = b - a, ap = p - a;
    float len = length(ab);
    float h = saturate(dot(ap, ab) / (len * len));
    float d = length(ap - ab * h);
    if (d < best) { best = d; arc = acc + h * len; }
    acc += len;
  }
  return best;
}

float cpuKeep(vec2 p) {
  float k = 1e5;
  for (int i = uZero; i < 2; i++) {
    float cx = i == 0 ? -72.0 : 92.0;
    k = min(k, sdRRect(p - vec2(cx, -55.0), vec2(112.0 - float(i) * 30.0, 76.0), 2.0));
  }
  return k;
}

// small passives scattered over the board
float passives(vec3 p, out float kind) {
  vec2 cell = floor(p.xz / vec2(9.0, 7.0));
  vec2 q = p.xz - (cell + 0.5) * vec2(9.0, 7.0);
  vec3 h = hash32(cell + 41.0);
  kind = h.y;
  float far_ = max(p.y - 6.0, 0.5);
  if (h.x > 0.5) return far_ + 2.0;
  vec2 c = (cell + 0.5) * vec2(9.0, 7.0);
  if (sdRRect(c - vec2(-72.0, -55.0), vec2(112.0, 76.0), 2.0) < 4.0) return far_ + 2.0;
  if (sdRRect(c - vec2(92.0, -55.0), vec2(80.0, 76.0), 2.0) < 4.0) return far_ + 2.0;
  if (c.y > 132.0 || (c.x > 40.0 && c.x < 150.0 && c.y < -196.0)) return far_ + 2.0;
  float d;
  if (h.y < 0.22) d = sdCylY(q.xyy.xzy * 0.0 + vec3(q.x, p.y - 2.2, q.y), 2.2, 2.2) - 0.15;            // polymer capacitor
  else if (h.y < 0.7) d = sdRBox(vec3(q.x, p.y - 0.5, q.y), vec3(h.z > 0.5 ? 1.6 : 0.8, 0.45, h.z > 0.5 ? 0.8 : 1.6), 0.12);
  else if (h.y < 0.88) d = sdRBox(vec3(q.x, p.y - 0.6, q.y), vec3(3.0, 0.6, 2.4), 0.15);
  else d = sdRBox(vec3(q.x, p.y - 2.4, q.y), vec3(3.4, 2.4, 3.0), 0.5);                                // inductor
  return min(d, min(4.5 - abs(q.x), 3.5 - abs(q.y)) + 0.4 + max(p.y - 5.0, 0.0));
}

// ids: 1 board, 2 passives, 3 memory module, 4 memory chip, 5 connector, 6 heat spreader, 7 socket frame,
// 8 fins, 9 fan frame, 10 fan rotor, 11 chassis, 12 drive case, 13 drive board, 14 flash package, 15 controller,
// 16 card, 17 cage, 18 fibre plug, 19 fibre, 20 capacitor can
vec2 map(vec3 p) {
  float d = p.y;
  float m = 1.0;
  float kind;
  if (p.y < 8.0) { float a = passives(p, kind); if (a < d) { d = a; m = 2.0 + kind * 0.9; } }
  else d = min(d, p.y - 6.0);
  // two processors, the memory standing either side of each
  for (int i = uZero; i < 2; i++) {
    float cx = i == 0 ? -72.0 : 92.0;
    vec3 q = p - vec3(cx, 0.0, -55.0);
    float bound = sdBox(q - vec3(0.0, 20.0, 0.0), vec3(114.0, 24.0, 80.0));
    if (bound > 3.0) { d = min(d, bound); continue; }
    float n = i == 0 ? 8.0 : 5.0;
    float ax = abs(q.x) - 46.0;
    float k = clamp(floor(ax / 8.6 + 0.5), 0.0, n - 1.0);
    float lx = ax - k * 8.6;
    float board = sdBox(vec3(lx, q.y - 18.0, q.z), vec3(0.7, 14.0, 66.5));
    if (board < d) { d = board; m = 3.0; }
    float zc = clamp(floor(q.z / 13.2 + 0.5), -4.0, 4.0) * 13.2;
    float chip = sdRBox(vec3(abs(lx) - 1.35, q.y - 19.0, q.z - zc), vec3(0.65, 5.6, 5.0), 0.15);
    if (chip < d) { d = chip; m = 4.0; }
    float slot = sdBox(vec3(lx, q.y - 3.0, q.z), vec3(2.8, 3.0, 70.0));
    float latch = sdRBox(vec3(lx, q.y - 9.0, abs(q.z) - 71.5), vec3(2.8, 9.0, 3.2), 0.8);
    float sl = min(slot, latch);
    if (sl < d) { d = sl; m = 5.0; }
    // socket
    float frame = sdRBox(q - vec3(0.0, 3.0, 0.0), vec3(38.0, 3.0, 46.0), 1.0);
    if (frame < d) { d = frame; m = 7.0; }
    if (i == 0) {
      float ihs = min(sdRBox(q - vec3(0.0, 7.2, 0.0), vec3(26.0, 1.6, 32.0), 0.9), sdRBox(q - vec3(0.0, 6.0, 0.0), vec3(31.0, 0.7, 37.0), 0.4));
      if (ihs < d) { d = ihs; m = 6.0; }
      float screws = sdCylY(vec3(abs(q.x) - 33.0, q.y - 8.0, abs(q.z) - 41.0), 3.0, 2.4) - 0.3;
      if (screws < d) { d = screws; m = 17.0; }
    } else {
      float base = sdRBox(q - vec3(0.0, 9.0, 0.0), vec3(36.0, 3.0, 54.0), 0.8);
      float fx = q.x - clamp(floor(q.x / 3.0 + 0.5), -11.0, 11.0) * 3.0;
      float fins = sdBox(vec3(fx, q.y - 24.0, q.z), vec3(0.42, 13.0, 53.0));
      float hs = min(base, fins);
      if (hs < d) { d = hs; m = 8.0; }
    }
  }
  // fan wall
  {
    float bound = sdBox(p - vec3(0.0, 21.0, 160.0), vec3(215.0, 23.0, 30.0));
    if (bound > 3.0) d = min(d, bound);
    else {
      float fx = p.x - clamp(floor(p.x / 56.0 + 0.5), -3.0, 3.0) * 56.0;
      vec3 q = vec3(fx, p.y - 21.0, p.z - 160.0);
      float frame = max(sdRBox(q, vec3(26.5, 20.5, 26.0), 2.0), -(length(q.xy) - 18.5));
      if (frame < d) { d = frame; m = 9.0; }
      float rotor = max(length(q.xy) - 18.0, abs(q.z) - 6.0);
      if (rotor < d) { d = rotor; m = 10.0; }
      float grill = min(length(vec2(length(q.xy) - 9.0, q.z - 25.0)) - 0.6, length(vec2(length(q.xy) - 15.0, q.z - 25.0)) - 0.6);
      grill = min(grill, max(min(abs(q.x), abs(q.y)) - 0.5, max(length(q.xy) - 19.0, abs(q.z - 25.0) - 0.6)));
      if (grill < d) { d = grill; m = 9.0; }
    }
  }
  // drive bays: four sleds, the second one opened up
  {
    float bound = sdBox(p - vec3(0.0, 9.0, 262.0), vec3(205.0, 12.0, 58.0));
    if (bound > 3.0) d = min(d, bound);
    else {
      float k = clamp(floor((p.x + 50.0) / 100.0), -2.0, 1.0);
      vec3 q = p - vec3(k * 100.0 + 0.0 + 0.0, 0.0, 262.0);
      if (k == 0.0) {
        float tray = max(sdRBox(q - vec3(0.0, 4.0, 0.0), vec3(36.0, 4.0, 51.0), 1.2), -sdBox(q - vec3(0.0, 8.0, 0.0), vec3(33.0, 6.6, 48.0)));
        if (tray < d) { d = tray; m = 12.0; }
        float pcb = sdBox(q - vec3(0.0, 2.2, 0.0), vec3(32.0, 0.5, 47.0));
        if (pcb < d) { d = pcb; m = 13.0; }
        // flash packages in two columns
        vec3 f = vec3(abs(q.x) - 15.5, q.y - 3.5, q.z - clamp(floor(q.z / 22.0 + 0.5), -1.0, 1.0) * 22.0 + 0.0);
        float fl = sdRBox(q.x < 0.0 ? vec3(q.x + 14.0, f.y, f.z) : vec3(q.x - 14.0, f.y, f.z), vec3(7.0, 0.8, 9.0), 0.35);
        if (fl < d) { d = fl; m = 14.0; }
        float centre = sdRBox(q - vec3(0.0, 3.5, 0.0), vec3(5.6, 0.8, 7.4), 0.35);
        if (centre < d) { d = centre; m = 14.0; }
        float ctl = sdRBox(q - vec3(0.0, 3.6, -33.0), vec3(8.0, 0.9, 8.0), 0.4);
        if (ctl < d) { d = ctl; m = 15.0; }
        vec3 cq = vec3(q.x - clamp(floor(q.x / 7.5 + 0.5), -3.0, 3.0) * 7.5, q.y - 5.2, q.z - 39.0);
        float caps = sdRBox(cq, vec3(2.7, 2.4, 4.4), 1.2);
        if (caps < d) { d = caps; m = 20.0; }
      } else {
        float lid = sdRBox(q - vec3(0.0, 7.6, 0.0), vec3(36.0, 7.4, 51.0), 1.4);
        float rib = sdBox(vec3(q.x - clamp(floor(q.x / 8.0 + 0.5), -3.0, 3.0) * 8.0, q.y - 15.2, q.z + 8.0), vec3(1.4, 0.5, 34.0));
        float cs = min(lid, rib - 0.2);
        if (cs < d) { d = cs; m = 12.0; }
      }
    }
  }
  // network card at the back with its cage and fibre
  {
    float bound = sdBox(p - vec3(96.0, 14.0, -280.0), vec3(60.0, 16.0, 90.0));
    if (bound > 3.0) d = min(d, bound);
    else {
      float card = sdBox(p - vec3(94.0, 7.0, -255.0), vec3(40.0, 0.8, 58.0));
      if (card < d) { d = card; m = 16.0; }
      float chip = sdRBox(p - vec3(82.0, 9.4, -225.0), vec3(11.0, 1.6, 11.0), 0.3);
      if (chip < d) { d = chip; m = 6.0; }
      float cage = max(sdRBox(p - vec3(92.0, 13.8, -292.0), vec3(10.0, 6.0, 25.0), 0.6), -sdBox(p - vec3(92.0, 13.8, -312.0), vec3(8.8, 4.8, 14.0)));
      if (cage < d) { d = cage; m = 17.0; }
      float plug = sdRBox(p - vec3(92.0, 13.4, -326.0), vec3(8.0, 4.2, 11.0), 1.2);
      if (plug < d) { d = plug; m = 18.0; }
      vec3 f = p - vec3(92.0, 13.4, -337.0);
      float bend = f.z < 0.0 ? f.z * f.z * 0.004 : 0.0;
      float fib = max(length(vec2(f.x - bend * 0.8, f.y + bend * 0.15)) - 1.5, max(f.z, -90.0 - f.z));
      if (fib < d) { d = fib * 0.7; m = 19.0; }
    }
  }
  // chassis sides
  float walls = min(sdBox(vec3(abs(p.x) - 218.0, p.y - 20.0, p.z - 0.0), vec3(1.2, 22.0, 420.0)), sdBox(p - vec3(0.0, 20.0, 330.0), vec3(218.0, 1.0, 1.0)));
  if (walls < d) { d = walls; m = 11.0; }
  // ribbon of signal cables from board to the drive backplane
  {
    float x = p.x + 8.0 + 18.0 * smoothstep(150.0, 60.0, p.z);
    float lx = x - clamp(floor(x / 2.2 + 0.5), -5.0, 5.0) * 2.2;
    float cab = max(length(vec2(lx, p.y - 7.0 - 5.0 * smoothstep(60.0, 100.0, p.z) * smoothstep(210.0, 175.0, p.z) - 32.0 * smoothstep(110.0, 140.0, p.z) * smoothstep(210.0, 180.0, p.z))) - 0.95, max(70.0 - p.z, p.z - 212.0));
    if (cab * 0.6 < d) { d = cab * 0.6; m = 21.0; }
  }
  return vec2(d, m);
}

float softShadow(vec3 p, vec3 L) {
  float t = 0.6, s = 1.0;
  for (int i = uZero; i < 26; i++) {
    float h = map(p + L * t).x;
    s = min(s, 7.0 * h / t);
    t += clamp(h, 0.7, 14.0);
    if (s < 0.02 || t > 90.0) break;
  }
  return saturate(s);
}

// copper under green-black mask: bundles of parallel traces, vias, silk
vec3 boardColour(vec2 p, float px, out float rough, out vec3 F0) {
  vec3 mask = vec3(0.010, 0.032, 0.026);
  rough = 0.34; F0 = vec3(0.045);
  float detail = saturate(1.6 - px * 2.5);
  vec2 cell = floor(p / 18.0);
  vec3 h = hash32(cell + 7.0);
  vec2 q = p - cell * 18.0;
  float along = h.x < 0.35 ? q.x : h.x < 0.7 ? q.y : (q.x + q.y) * 0.707;
  float across = h.x < 0.35 ? q.y : h.x < 0.7 ? q.x : (q.x - q.y) * 0.707;
  float tr = smoothstep(0.2, 0.32, abs(fract(across / 0.9) - 0.5)) * step(abs(across - (h.y - 0.3) * 14.0), 5.0);
  mask += vec3(0.008, 0.028, 0.017) * (tr * detail + 0.45 * (1.0 - detail));
  vec2 v = fract(p / 4.5 + h.z) - 0.5;
  float via = smoothstep(0.1, 0.075, length(v)) * step(0.7, hash12(floor(p / 4.5 + h.z)));
  mask = mix(mask, vec3(0.45, 0.33, 0.14), via * detail);
  float silk = smoothstep(0.35, 0.15, abs(cpuKeep(p) - 1.5));
  mask = mix(mask, vec3(0.5), silk * detail * 0.8);
  return mask * (0.9 + 0.2 * vnoise(p * 0.35));
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  float t = 0.05, m = -1.0;
  int N = uLive == 1 ? 120 : 200;
  for (int i = uZero; i < N; i++) {
    vec3 p = ro + rd * t;
    vec2 d = map(p);
    if (d.x < 0.004 + t * 0.0004) { m = d.y; break; }
    t += d.x * 0.85;
    if (t > 1600.0) break;
  }
  vec3 bg = mix(vec3(0.012, 0.015, 0.02), vec3(0.09, 0.11, 0.14), saturate(rd.y * 2.0 + 0.2));
  if (m < 0.0) return vec4(bg, 1600.0);
  vec3 p = ro + rd * t;
  float px = t * 2.0 * uTanFov / uRes.y;
  float e = max(0.02, px * 0.5);
  vec3 n = vec3(0.0);
  for (int i = uZero; i < 4; i++) {
    vec3 k = 2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0;
    n += k * map(p + k * e).x;
  }
  n = normalize(n);
  int id = int(floor(m));
  vec3 alb = vec3(0.1), F0 = vec3(0.04), emis = vec3(0.0);
  float rough = 0.5, metal = 0.0;
  float detail = saturate(1.6 - px * 2.5);
  if (id == 1) alb = boardColour(p.xz, px, rough, F0);
  else if (id == 2) {
    float k = (m - 2.0) / 0.9;
    if (k < 0.22) { alb = n.y > 0.8 ? vec3(0.6, 0.6, 0.62) : vec3(0.35, 0.36, 0.4); metal = 0.9; rough = 0.3; F0 = alb; if (n.y > 0.8 && p.x - floor(p.x / 9.0) * 9.0 > 5.4) alb = F0 = vec3(0.05, 0.07, 0.3); }
    else if (k < 0.45) { alb = vec3(0.28, 0.17, 0.08); rough = 0.5; }
    else if (k < 0.7) { alb = vec3(0.014); rough = 0.4; }
    else if (k < 0.88) { alb = vec3(0.016, 0.017, 0.019); rough = 0.32; }
    else { alb = vec3(0.09, 0.092, 0.095); rough = 0.55; metal = 0.3; }
    if (p.y < 0.9 && k < 0.7) { alb = vec3(0.55, 0.55, 0.57); metal = 0.9; F0 = alb; rough = 0.3; }
  } else if (id == 3) {
    alb = vec3(0.008, 0.035, 0.02); rough = 0.3;
    if (p.y < 8.5) { alb = vec3(0.9, 0.65, 0.25); F0 = alb; metal = 1.0; rough = 0.25; if (fract(p.z / 1.0) < 0.28) { alb = vec3(0.01, 0.03, 0.02); metal = 0.0; F0 = vec3(0.04); } }
    else if (p.y > 28.0 && abs(fract(p.z / 3.2) - 0.5) < 0.25 && p.y < 30.0) { alb = vec3(0.4, 0.3, 0.14); metal = 0.7; F0 = alb; }
  } else if (id == 4) {
    alb = vec3(0.013, 0.0135, 0.015) * (0.85 + 0.3 * vnoise3(p * 3.0)); rough = 0.3;
  } else if (id == 5) { alb = vec3(0.014, 0.015, 0.018); rough = 0.38; if (p.y > 9.0) alb = vec3(0.4, 0.4, 0.42); }
  else if (id == 6) {
    alb = vec3(0.62, 0.6, 0.57); F0 = alb; metal = 1.0; rough = 0.24 + 0.14 * vnoise(p.xz * vec2(0.4, 5.0));
    // a faint matrix of mould marks, no lettering
    vec2 g = (p.xz - vec2(-72.0, -40.0)) / 0.9;
    if (abs(g.x) < 5.0 && abs(g.y) < 5.0 && hash12(floor(g)) > 0.5) { rough = 0.55; alb *= 0.7; F0 = alb; }
  } else if (id == 7) { alb = vec3(0.05, 0.052, 0.058); rough = 0.35; metal = 0.5; F0 = vec3(0.2); if (n.y > 0.8 && max(abs(abs(p.x + 72.0) - 34.0), 0.0) < 1.2) { alb = F0 = vec3(0.85, 0.62, 0.25); metal = 1.0; } }
  else if (id == 8) { alb = vec3(0.58, 0.59, 0.61); F0 = alb; metal = 1.0; rough = 0.34 + 0.12 * vnoise(vec2(p.y * 3.0, p.z * 0.2)); if (p.y < 12.5) { alb = F0 = vec3(0.9, 0.5, 0.3); } }
  else if (id == 9) { alb = vec3(0.016, 0.017, 0.02); rough = 0.42; }
  else if (id == 10) {
    vec2 q = vec2(p.x - floor(p.x / 56.0 + 0.5) * 56.0, p.y - 21.0);
    float r = length(q), a = atan(q.y, q.x);
    // at fifteen thousand turns a minute the blades are a soft smear
    alb = vec3(0.018) + vec3(0.03) * (0.5 + 0.5 * sin(a * 7.0 + r * 0.5)) * smoothstep(8.0, 12.0, r);
    if (r < 7.5) { alb = vec3(0.03); if (r < 5.0) alb = vec3(0.35, 0.36, 0.38); }
    rough = 0.3;
  } else if (id == 11) { alb = vec3(0.45, 0.46, 0.48); F0 = alb; metal = 1.0; rough = 0.4; vec2 g = p.zy / 5.0; if (abs(n.x) > 0.5 && length(fract(g) - 0.5) < 0.3 && p.y > 8.0 && p.y < 34.0) { alb = F0 = vec3(0.02); } }
  else if (id == 12) { alb = vec3(0.46, 0.47, 0.5); F0 = alb; metal = 1.0; rough = 0.3 + 0.15 * vnoise(vec2(p.x * 4.0, p.z * 0.25)); if (p.z > 308.0 && abs(n.z) > 0.5 && p.y > 4.0) { alb = F0 = vec3(0.04); } }
  else if (id == 13) { float r2; vec3 f2; alb = boardColour(p.xz * 2.2, px * 2.2, r2, f2); rough = r2; alb *= vec3(0.8, 0.75, 1.3); }
  else if (id == 14 || id == 15) {
    alb = vec3(0.012, 0.0125, 0.014) * (0.8 + 0.4 * vnoise3(p * 5.0)); rough = id == 14 ? 0.36 : 0.2;
    if (id == 14 && n.y > 0.8) { vec2 g = vec2(p.x - 0.0, p.z - 262.0); if (length(vec2(abs(g.x) < 6.0 ? g.x + 4.0 : abs(g.x) - 19.4, mod(g.y + 11.0, 22.0) - 3.6)) < 0.6) alb = vec3(0.14); }
  } else if (id == 16) { float r2; vec3 f2; alb = boardColour(p.xz * 1.4 + 31.0, px * 1.4, r2, f2); rough = r2; }
  else if (id == 17) { alb = vec3(0.6, 0.6, 0.62); F0 = alb; metal = 1.0; rough = 0.28; }
  else if (id == 18) { alb = vec3(0.02, 0.25, 0.5); rough = 0.25; }
  else if (id == 19) { alb = vec3(0.75, 0.55, 0.02); rough = 0.3; }
  else if (id == 20) { alb = vec3(0.5, 0.42, 0.12); F0 = alb; metal = 0.9; rough = 0.3; }
  else if (id == 21) { float k = floor((p.x + 8.0) / 2.2); alb = hash11(k) > 0.8 ? vec3(0.05, 0.1, 0.35) : vec3(0.02, 0.021, 0.025); rough = 0.34; }

  float ao = 0.0, sc = 1.0;
  for (int i = uZero; i < 4; i++) {
    float h = 0.6 + 2.4 * float(i);
    ao += max(h - map(p + n * h).x, 0.0) / h * sc;
    sc *= 0.6;
  }
  ao = saturate(1.0 - 0.45 * ao);
  vec3 V = -rd;
  vec3 L1 = normalize(vec3(-0.35, 0.85, 0.28));
  float sh = softShadow(p + n * 0.15, L1);
  vec3 col = brdf(n, V, L1, alb, rough, F0, metal, vec3(0.85, 0.92, 1.0) * 3.4 * sh);
  col += brdf(n, V, normalize(vec3(0.7, 0.45, -0.55)), alb, rough, F0, metal, vec3(1.0, 0.78, 0.55) * 1.1);
  col += alb * (1.0 - metal) * mix(vec3(0.05, 0.05, 0.055), vec3(0.25, 0.3, 0.38), n.y * 0.5 + 0.5) * ao;
  vec3 R = reflect(rd, n);
  // the ceiling of the hall seen in the metalwork: long strip lamps
  vec2 cp = R.xz / max(R.y, 0.08);
  float strip = smoothstep(0.16, 0.05, abs(fract(cp.x * 0.45 + 0.5) - 0.5)) * step(0.0, R.y);
  vec3 env = mix(vec3(0.03, 0.032, 0.038), vec3(0.14, 0.17, 0.22), saturate(R.y)) + vec3(0.8, 0.9, 1.0) * strip * (1.6 - rough * 2.0);
  col += envBRDF(F0, rough, saturate(dot(n, V))) * env * ao;

  // our data: gold running along the buried traces, pooling where it is used
  {
    float arc;
    float d = pathDist(p.xz, arc);
    float behind = uHead - arc;
    if (id == 1 || id == 16 || id == 13) {
      float w = max(1.1, px * 1.5);
      col += AMB * exp(-d * d / (w * w)) * 0.05;
      if (behind > 0.0) {
        float bits = step(0.45, hash12(vec2(floor((behind) / 3.2), floor((d + 3.0) / 0.9))));
        col += AMB * uHeadGain * exp(-behind / 110.0) * exp(-d * d / (w * w * 3.0)) * (0.7 + 2.4 * bits) * ao;
      }
    }
    vec2 hp = PATH[0];
    float acc = 0.0;
    for (int i = uZero; i < 7; i++) {
      float len = length(PATH[i + 1] - PATH[i]);
      if (uHead >= acc) hp = mix(PATH[i], PATH[i + 1], saturate((uHead - acc) / len));
      acc += len;
    }
    vec3 hl = vec3(hp.x, 16.0, hp.y) - p;
    float hd = length(hl);
    col += brdf(n, V, hl / hd, alb, rough, F0, metal, AMB * uHeadGain * 900.0 / (hd * hd + 120.0)) * ao;
    // the working memory warms as the value is read and written back
    if (id == 4 && p.x < -118.0) {
      float hot = exp(-pow((uHead - 285.0) / 60.0, 2.0)) * uHeadGain;
      col += AMB * hot * 0.5 * step(0.35, hash12(floor(vec2(p.z / 13.2, p.x / 8.6)) + floor(uTime * 3.0)));
    }
    if (id == 19) col += AMB * uHeadGain * smoothstep(120.0, 0.0, uHead) * 2.0 + AMB * 0.05;
  }
  col *= 0.25 + 0.75 * ao;
  col += emis;
  col = mix(col, bg, 1.0 - exp(-max(t - 600.0, 0.0) / 600.0));
  return vec4(col, t);
}
