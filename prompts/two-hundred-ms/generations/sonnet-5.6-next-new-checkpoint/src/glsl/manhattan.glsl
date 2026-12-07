// Manhattan, a December afternoon, half past three. Units metres, +x grid east, -z grid north (uptown).
// The sun stands eight degrees up in the south-south-west. The window we are bound for is at the origin
// of x, on a south-facing wall at z = 0; the mast sits on a roof some 185 m to the south.
uniform float uFront;       // radius of the leading downlink wavefront (m)
uniform float uWaveGain;
uniform float uLanding;     // glow of the wave meeting the glass

const vec3 SUN = vec3(-0.3547, 0.1430, 0.9239);
const vec3 SUNC = vec3(1.0, 0.58, 0.27) * 10.5;
const vec3 WAVE = vec3(1.0, 0.56, 0.18);
const float CX = 15.2222;
const float CZ = 16.0;
const float X0 = -114.1667;
const float BX = 274.0;
const float BZ = 80.0;
const vec3 ANT = vec3(-52.0, 34.55, 176.0);      // the antenna panel
const vec3 WIN = vec3(0.0, 14.9, 0.0);           // centre of the window
const vec3 MF = vec3(0.2833, 0.0, -0.9590);      // panel faces the window
const float FAR = 24000.0;

// ---------------------------------------------------------------- the plan of the town
float midtownness(float z) { return smoothstep(-620.0, -1100.0, z) * (1.0 - smoothstep(-2900.0, -3300.0, z)); }
float downtownness(float z) { return smoothstep(3900.0, 4400.0, z) * (1.0 - smoothstep(6200.0, 6600.0, z)); }
// 0 land, 1 water
float waterAt(vec2 p) {
  float hudson = step(p.x, -930.0) * step(-2350.0, p.x);
  float east = step(1560.0, p.x) * step(p.x, 2250.0);
  float harbour = step(6800.0, p.y);
  return max(max(hudson, east), harbour);
}
bool inPark(vec2 p) { return p.y < -3150.0 && p.y > -7200.0 && p.x > -300.0 && p.x < 520.0; }

// one building of a block: lot column 0..15, row 0 (north) .. 3 (south)
// returns height, style, a random number, a second random number
vec4 bldg(vec2 blk, float lx, float row, out float start, out float wide) {
  float half_ = row < 1.5 ? 0.0 : 1.0;
  float g = floor(lx / 4.0);
  float hg = hash13(vec3(blk, g + half_ * 17.0));
  if (hg < 0.2) { start = g * 4.0; wide = 4.0; }
  else if (hg < 0.62) { start = g * 4.0 + 2.0 * floor(mod(lx, 4.0) / 2.0); wide = 2.0; }
  else { start = lx; wide = 1.0; }
  vec3 s = hash33(vec3(blk * 1.37 + 11.0, start + half_ * 31.0 + 3.0));
  float h = 13.4 + 3.3 * floor(s.x * 3.6);
  if (s.y > 0.86 && wide > 1.5) h = 30.0 + 22.0 * s.x;
  if (s.y > 0.975 && wide > 1.5) h = 64.0 + 55.0 * s.x;
  if (lx < 0.5 || lx > 14.5) h *= 1.3;
  float st = floor(s.z * 5.0);
  float zc = (blk.y + 0.5) * BZ, xc = X0 + (blk.x + 0.5) * BX;
  float m = midtownness(zc) * (1.0 - smoothstep(500.0, 1000.0, abs(xc - 100.0))) + downtownness(zc) * (1.0 - smoothstep(300.0, 700.0, abs(xc - 150.0)));
  if (m > 0.05 && s.y > 0.62 - 0.45 * m) { h = 45.0 + 175.0 * s.x * s.x * m + 30.0 * s.y; st = s.z > 0.55 ? 5.0 : (s.z > 0.3 ? 3.0 : 1.0); }
  else if (h > 28.0) st = s.z > 0.75 ? 5.0 : (s.z > 0.4 ? 1.0 : 3.0);
  // rear yards and low back extensions behind the small houses
  if (wide < 3.5 && (row > 0.5 && row < 2.5) && h < 40.0) h = 3.6 + 3.2 * s.y;
  // our own two buildings, and a clear path for the beam between them
  if (blk.x == 0.0 && blk.y == -1.0 && lx > 3.5 && lx < 5.5 && row > 1.5) { h = 23.1; st = 0.0; start = 4.0; wide = 2.0; }
  if (blk.x == 0.0 && blk.y == 2.0 && lx > 1.5 && lx < 3.5 && row < 1.5) { h = 30.0; st = 1.0; start = 2.0; wide = 2.0; }
  else {
    float x = X0 + blk.x * BX + (2.5 + lx) * CX, z = blk.y * BZ + (1.5 + row) * CZ;
    if (z > 2.0 && z < 172.0) {
      float line = -52.0 * z / 176.0;
      if (abs(x - line) < 30.0) h = min(h, 11.5 + 18.0 * saturate((z - 8.0) / 168.0));
    }
    // keep the first look up the avenue and over the roofs open
    if (z > 150.0 && z < 330.0 && x > -150.0 && x < -40.0) h = min(h, 27.0);
  }
  return vec4(h, st, s.x, s.y);
}

// ---------------------------------------------------------------- intersections
struct Hit { float t; vec3 n; int m; vec4 id; };

void boxH(inout Hit h, vec3 ro, vec3 inv, vec3 mn, vec3 mx, int m) {
  vec2 a = iBox(ro, inv, mn, mx);
  if (a.x < a.y && a.x > 0.02 && a.x < h.t) { h.t = a.x; h.n = boxNormal(ro + a.x / inv, mn, mx); h.m = m; }
}
void cylH(inout Hit h, vec3 ro, vec3 rd, vec2 c, float r, float y0, float y1, int m) {
  vec2 a = iCylY(ro, rd, c, r);
  if (a.x < a.y && a.x > 0.02 && a.x < h.t) {
    float y = ro.y + rd.y * a.x;
    if (y > y0 && y < y1) { h.t = a.x; h.n = normalize(vec3(ro.x + rd.x * a.x - c.x, 0.0, ro.z + rd.z * a.x - c.y)); h.m = m; }
  }
}
// upright cone: radius r at y0, a point at y0 + H
void coneH(inout Hit h, vec3 ro, vec3 rd, vec2 c, float r, float y0, float H, int m) {
  vec2 o = ro.xz - c, d = rd.xz;
  float k = r / H;
  float w = (y0 + H - ro.y) * k;
  float a = dot(d, d) - k * k * rd.y * rd.y;
  float b = dot(o, d) + w * k * rd.y;
  float cc = dot(o, o) - w * w;
  float disc = b * b - a * cc;
  if (disc <= 0.0 || abs(a) < 1e-7) return;
  float sq = sqrt(disc);
  for (int i = uZero; i < 2; i++) {
    float t = (-b + (i == 0 ? -sq : sq)) / a;
    float y = ro.y + rd.y * t;
    if (t > 0.02 && t < h.t && y > y0 && y < y0 + H) {
      vec2 q = o + d * t;
      h.t = t; h.n = normalize(vec3(q.x / max(length(q), 1e-3), k, q.y / max(length(q), 1e-3))); h.m = m;
    }
  }
}

// a rooftop water tower: timber tank on a steel stand, conical cap
void towerH(inout Hit h, vec3 ro, vec3 rd, vec2 c, float roof, float scale) {
  float r = 2.15 * scale;
  vec2 q = iCylY(ro, rd, c, r + 0.35);
  if (!(q.x < q.y && q.y > 0.0 && q.x < h.t)) return;
  for (int k = uZero; k < 4; k++) {
    vec2 l = c + vec2(k < 2 ? -1.0 : 1.0, (k == 1 || k == 2) ? 1.0 : -1.0) * r * 0.62;
    cylH(h, ro, rd, l, 0.11, roof, roof + 3.2, 8);
  }
  vec3 inv = 1.0 / rd;
  boxH(h, ro, inv, vec3(c.x - r * 0.75, roof + 2.95, c.y - r * 0.75), vec3(c.x + r * 0.75, roof + 3.2, c.y + r * 0.75), 8);
  cylH(h, ro, rd, c, r, roof + 3.2, roof + 3.2 + 4.1 * scale, 6);
  coneH(h, ro, rd, c, r + 0.12, roof + 3.2 + 4.1 * scale, 1.45 * scale, 7);
}

// ---------------------------------------------------------------- one block, lot by lot
void blockNear(inout Hit h, vec3 ro, vec3 rd, vec3 inv, vec2 blk, bool detail) {
  vec3 mn = vec3(X0 + blk.x * BX + 2.0 * CX, 0.0, blk.y * BZ + CZ);
  vec3 mx = mn + vec3(16.0 * CX, 240.0, 4.0 * CZ);
  vec2 span = iBox(ro, inv, mn, mx);
  if (span.x >= span.y || span.y < 0.0 || span.x > h.t) return;
  float t0 = max(span.x, 0.0) + 0.002;
  vec3 p = ro + rd * t0;
  vec2 cell = clamp(floor((p.xz - mn.xz) / vec2(CX, CZ)), vec2(0.0), vec2(15.0, 3.0));
  vec2 stp = sign(rd.xz);
  vec2 td = abs(vec2(CX, CZ) * inv.xz);
  vec2 tn = (mn.xz + (cell + step(vec2(0.0), rd.xz)) * vec2(CX, CZ) - ro.xz) * inv.xz;
  for (int i = uZero; i < 22; i++) {
    float start, wide;
    vec4 b = bldg(blk, cell.x, cell.y, start, wide);
    vec3 bmn = vec3(mn.x + cell.x * CX, -1.0, mn.z + cell.y * CZ);
    vec3 bmx = bmn + vec3(CX, b.x + 1.0, CZ);
    float before = h.t;
    boxH(h, ro, inv, bmn, bmx, 1);
    if (detail) {
      vec3 s = hash33(vec3(blk * 3.1 + 5.0, cell.x * 7.0 + cell.y));
      float roof = b.x;
      // stair bulkhead and rooftop plant
      if (roof > 8.0 && s.x > 0.3) {
        vec2 q = bmn.xz + vec2(2.0 + 8.0 * s.y, 2.0 + 8.0 * s.z);
        boxH(h, ro, inv, vec3(q.x, roof, q.y), vec3(q.x + 2.6 + 2.0 * s.x, roof + 2.4 + s.y, q.y + 3.2), 3);
      }
      if (roof > 8.0 && s.y > 0.45) {
        vec2 q = bmn.xz + vec2(1.0 + 10.0 * s.z, 9.0 - 6.0 * s.x);
        boxH(h, ro, inv, vec3(q.x, roof + 0.25, q.y), vec3(q.x + 1.9, roof + 1.35, q.y + 1.4), 4);
        boxH(h, ro, inv, vec3(q.x + 3.0, roof, q.y + 0.4), vec3(q.x + 3.6, roof + 1.9, q.y + 1.0), 4);
      }
      // water towers stand on the first lot of their building
      if (cell.x == start && roof > 14.0 && roof < 70.0 && fract(b.z * 7.31 + b.w * 3.7) < 0.55 && (cell.y == 0.0 || cell.y == 3.0)) {
        vec2 c = bmn.xz + vec2(CX * (0.35 + 0.3 * b.w), CZ * (0.35 + 0.3 * b.z));
        if (!(blk.x == 0.0 && blk.y == 2.0 && cell.x < 4.0 && cell.x > 1.0)) towerH(h, ro, rd, c, roof, 0.85 + 0.3 * b.z);
      }
    }
    if (h.t < before) h.id = vec4(blk, cell.x, cell.y);
    float te = min(tn.x, tn.y);
    if (te > h.t || te > span.y) break;
    if (tn.x < tn.y) { cell.x += stp.x; tn.x += td.x; if (cell.x < 0.0 || cell.x > 15.0) break; }
    else { cell.y += stp.y; tn.y += td.y; if (cell.y < 0.0 || cell.y > 3.0) break; }
  }
}

void blockFar(inout Hit h, vec3 ro, vec3 inv, vec2 blk) {
  vec3 mn = vec3(X0 + blk.x * BX + 2.0 * CX, 0.0, blk.y * BZ + CZ);
  vec2 span = iBox(ro, inv, mn, mn + vec3(16.0 * CX, 240.0, 4.0 * CZ));
  if (span.x >= span.y || span.y < 0.0 || span.x > h.t) return;
  for (int k = uZero; k < 8; k++) {
    float start, wide;
    float lx = float(k / 2) * 4.0 + 1.0, row = (k % 2 == 0) ? 0.0 : 3.0;
    vec4 b = bldg(blk, lx, row, start, wide);
    vec3 bmn = mn + vec3(float(k / 2) * 4.0 * CX, -1.0, (k % 2 == 0) ? 0.0 : 2.0 * CZ);
    float before = h.t;
    boxH(h, ro, inv, bmn, bmn + vec3(4.0 * CX, b.x + 1.0, 2.0 * CZ), 1);
    if (h.t < before) h.id = vec4(blk, lx, row);
  }
}

// ---------------------------------------------------------------- the towers that make the skyline
const int NL = 22;
// x, z, half width x, half width z ; base height, top height, style, kind
const vec4 LA[NL] = vec4[NL](
  vec4(205.0, -1420.0, 62.0, 29.0), vec4(205.0, -1420.0, 40.0, 24.0), vec4(205.0, -1420.0, 24.0, 17.0), vec4(205.0, -1420.0, 11.0, 8.0), vec4(205.0, -1420.0, 2.2, 2.2), vec4(205.0, -1420.0, 0.7, 0.7),
  vec4(-260.0, -1780.0, 34.0, 18.0), vec4(-70.0, -2520.0, 9.0, 9.0), vec4(150.0, -2680.0, 12.0, 11.0), vec4(390.0, -2480.0, 10.0, 14.0), vec4(470.0, -1080.0, 22.0, 22.0), vec4(470.0, -1080.0, 10.0, 10.0),
  vec4(-420.0, -860.0, 18.0, 24.0), vec4(560.0, -640.0, 20.0, 16.0), vec4(-640.0, -1500.0, 22.0, 22.0), vec4(20.0, -2080.0, 26.0, 20.0),
  vec4(140.0, 5150.0, 31.0, 31.0), vec4(140.0, 5150.0, 2.0, 2.0), vec4(300.0, 5350.0, 26.0, 26.0), vec4(-40.0, 5420.0, 28.0, 22.0), vec4(390.0, 4950.0, 18.0, 30.0), vec4(-130.0, 4880.0, 24.0, 24.0));
const vec3 LB[NL] = vec3[NL](
  vec3(0.0, 66.0, 3.0), vec3(60.0, 262.0, 3.0), vec3(260.0, 322.0, 3.0), vec3(320.0, 352.0, 3.0), vec3(350.0, 383.0, 5.0), vec3(380.0, 443.0, 5.0),
  vec3(0.0, 226.0, 5.0), vec3(0.0, 432.0, 5.0), vec3(0.0, 472.0, 5.0), vec3(0.0, 398.0, 1.0), vec3(0.0, 248.0, 5.0), vec3(248.0, 290.0, 5.0),
  vec3(0.0, 172.0, 5.0), vec3(0.0, 143.0, 3.0), vec3(0.0, 205.0, 5.0), vec3(0.0, 262.0, 3.0),
  vec3(0.0, 417.0, 5.0), vec3(417.0, 541.0, 5.0), vec3(0.0, 298.0, 5.0), vec3(0.0, 226.0, 3.0), vec3(0.0, 285.0, 5.0), vec3(0.0, 205.0, 1.0));

void landmarks(inout Hit h, vec3 ro, vec3 inv) {
  // two bounding volumes: midtown and downtown
  for (int g = uZero; g < 2; g++) {
    vec2 s = iBox(ro, inv, g == 0 ? vec3(-670.0, 0.0, -2700.0) : vec3(-160.0, 0.0, 4850.0), g == 0 ? vec3(600.0, 480.0, -620.0) : vec3(420.0, 545.0, 5460.0));
    if (s.x >= s.y || s.y < 0.0 || s.x > h.t) continue;
    for (int i = uZero + (g == 0 ? 0 : 16); i < (g == 0 ? 16 : NL); i++) {
      vec4 a = LA[i];
      vec3 b = LB[i];
      float before = h.t;
      boxH(h, ro, inv, vec3(a.x - a.z, b.x - 1.0, a.y - a.w), vec3(a.x + a.z, b.y, a.y + a.w), 2);
      if (h.t < before) h.id = vec4(a.x, a.y, b.z, float(i));
    }
  }
}

// ---------------------------------------------------------------- the mast on its roof
void mastH(inout Hit h, vec3 ro, vec3 rd) {
  vec2 bs = iSphere(ro, rd, vec3(ANT.x, 32.6, ANT.z + 0.5), 7.6);
  if (!(bs.x < bs.y && bs.y > 0.0 && bs.x < h.t)) return;
  vec2 pole = ANT.xz - MF.xz * 0.36;
  cylH(h, ro, rd, pole, 0.085, 30.0, 35.9, 21);
  for (int k = uZero; k < 3; k++) {
    float a = float(k) * 2.0944;
    vec3 f = vec3(MF.x * cos(a) - MF.z * sin(a), 0.0, MF.x * sin(a) + MF.z * cos(a));
    vec3 r = vec3(f.z, 0.0, -f.x);
    vec3 c = vec3(pole.x, ANT.y, pole.y) + f * 0.36;
    vec3 q = ro - c;
    vec3 lo_ = vec3(dot(q, r), q.y, dot(q, f)), ld = vec3(dot(rd, r), rd.y, dot(rd, f));
    vec3 inv = 1.0 / (ld + vec3(1e-7) * step(abs(ld), vec3(1e-7)));
    Hit l = h;
    boxH(l, lo_, inv, vec3(-0.232, -0.41, -0.09), vec3(0.232, 0.41, 0.09), 20);
    boxH(l, lo_, inv, vec3(-0.18, -0.92, -0.2), vec3(0.18, -0.47, -0.02), 22);   // radio unit
    boxH(l, lo_, inv, vec3(-0.03, -0.35, -0.29), vec3(0.03, -0.28, -0.09), 21);
    boxH(l, lo_, inv, vec3(-0.03, 0.28, -0.29), vec3(0.03, 0.35, -0.09), 21);
    if (l.t < h.t) { h = l; h.n = l.n.x * r + l.n.y * vec3(0.0, 1.0, 0.0) + l.n.z * f; h.id = vec4(float(k), 0.0, 0.0, 0.0); }
  }
  vec3 inv0 = 1.0 / (rd + vec3(1e-7) * step(abs(rd), vec3(1e-7)));
  boxH(h, ro, inv0, vec3(ANT.x - 2.4, 30.0, ANT.z - 0.6), vec3(ANT.x - 1.5, 31.5, ANT.z + 0.4), 22);   // cabinets
  boxH(h, ro, inv0, vec3(ANT.x - 2.4, 30.0, ANT.z + 0.7), vec3(ANT.x - 1.5, 31.2, ANT.z + 1.5), 22);
  boxH(h, ro, inv0, vec3(pole.x - 0.3, 30.0, pole.y - 0.3), vec3(pole.x + 0.3, 30.12, pole.y + 0.3), 21);
  boxH(h, ro, inv0, vec3(ANT.x - 1.5, 30.02, ANT.z + 0.2), vec3(pole.x - 0.2, 30.1, ANT.z + 0.35), 21); // cable tray
  cylH(h, ro, rd, pole + vec2(0.09, 0.07), 0.018, 30.0, 34.0, 23);
  cylH(h, ro, rd, pole + vec2(-0.08, 0.075), 0.013, 30.0, 34.1, 23);
  cylH(h, ro, rd, pole, 0.012, 35.9, 37.1, 21);                       // air terminal
  cylH(h, ro, rd, pole + vec2(0.22, 0.0), 0.055, 35.55, 35.7, 20);     // satellite timing puck
  boxH(h, ro, inv0, vec3(pole.x - 0.02, 35.5, pole.y - 0.015), vec3(pole.x + 0.24, 35.55, pole.y + 0.015), 21);
  for (int k = uZero; k < 3; k++) {                                    // clamps
    float y = 33.7 + 0.65 * float(k);
    cylH(h, ro, rd, pole, 0.115, y, y + 0.07, 21);
  }
  for (int k = uZero; k < 12; k++) {                                   // jumper leads into the radios
    float a0 = float(k / 4) * 2.0944;
    vec3 f = vec3(MF.x * cos(a0) - MF.z * sin(a0), 0.0, MF.x * sin(a0) + MF.z * cos(a0)), r = vec3(f.z, 0.0, -f.x);
    vec3 a = vec3(pole.x, ANT.y, pole.y) + f * 0.34 + r * (-0.12 + 0.08 * float(k - (k / 4) * 4)) + vec3(0.0, -0.41, 0.0);
    cylH(h, ro, rd, a.xz, 0.011, a.y - 0.07, a.y, 23);
  }
  // guard rail round the roof
  for (int k = uZero; k < 7; k++) cylH(h, ro, rd, vec2(ANT.x - 6.0 + 2.0 * float(k), ANT.z + 3.4), 0.025, 30.0, 31.05, 8);
  boxH(h, ro, inv0, vec3(ANT.x - 6.0, 31.02, ANT.z + 3.37), vec3(ANT.x + 6.0, 31.07, ANT.z + 3.43), 8);
  boxH(h, ro, inv0, vec3(ANT.x - 6.0, 30.52, ANT.z + 3.38), vec3(ANT.x + 6.0, 30.55, ANT.z + 3.42), 8);
}

// ---------------------------------------------------------------- cabs and cars on the near avenue
// body in its own frame: x across, y up, z toward the nose
vec3 gCar;                    // where on a car the eye ray landed, in that car's frame
float gCarDir = 1.0;
float carMax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }
float carSDF(vec3 p, float cabby, out float part) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  // lower body: a bonnet falling to the nose, a flat boot, the flanks drawn in at both ends
  float deck = 0.985 - 0.17 * smoothstep(0.85, 2.35, p.z) - 0.045 * smoothstep(-1.7, -2.35, p.z) - 0.035 * q.x * q.x;
  float side = 0.935 - 0.1 * smoothstep(1.5, 2.35, abs(p.z));
  vec3 b3 = vec3(q.x - side + 0.09, abs(p.y - 0.66) - 0.25, abs(p.z) - 2.25);
  float body = length(max(b3, 0.0)) + min(max(b3.x, max(b3.y, b3.z)), 0.0) - 0.09;
  body = carMax(body, p.y - deck, 0.07);
  // glasshouse: raked screen, shorter rear light, sides leaning in
  float lift = saturate((p.y - 0.95) / 0.5);
  float zf = 0.98 - 0.68 * lift, zr = -1.5 + 0.52 * lift;
  vec3 g3 = vec3(q.x - 0.775 + 0.13 * lift, abs(p.y - 1.17) - 0.22 + 0.03 * q.x * q.x, max(p.z - zf, zr - p.z) * 0.74 + 0.07);
  float cab = length(max(g3, 0.0)) + min(max(g3.x, max(g3.y, g3.z)), 0.0) - 0.07;
  // wheel arches and wheels
  vec2 w = vec2(length(vec2(p.y - 0.335, abs(p.z) - 1.46)), q.x - 0.845);
  body = carMax(body, -max(w.x - 0.42, -w.y - 0.15), 0.025);
  float tyre = length(max(vec2(w.x - 0.29, abs(w.y) - 0.07), 0.0)) - 0.045;
  float d = body;
  part = 0.0;
  if (cab < d) { d = cab; part = 1.0; }
  if (tyre < d) { d = tyre; part = w.x < 0.215 ? 3.0 : 2.0; }
  // door mirrors
  vec3 m3 = abs(vec3(q.x - 0.985, p.y - 1.055, p.z - 0.78)) - vec3(0.075, 0.045, 0.045);
  float mir = length(max(m3, 0.0)) - 0.028;
  if (mir < d) { d = mir; part = 5.0; }
  // the lit panel a cab carries on its roof
  if (cabby > 0.5) {
    vec3 r3 = abs(vec3(p.x, p.y - 1.55, p.z + 0.3)) - vec3(0.3, 0.06, 0.065);
    float sg = length(max(r3, 0.0)) - 0.03;
    if (sg < d) { d = sg; part = 4.0; }
  }
  return d;
}

void carH(inout Hit h, vec3 ro, vec3 rd, vec3 inv, vec3 c, vec4 sd) {
  vec2 b = iBox(ro, inv, c + vec3(-1.12, 0.0, -2.45), c + vec3(1.12, 1.68, 2.45));
  if (b.x >= b.y || b.y < 0.0 || b.x > h.t) return;
  float t = max(b.x, 0.0);
  float part;
  float cabby = sd.y < 0.6 ? 1.0 : 0.0;
  vec3 dir = vec3(1.0, 1.0, sd.w);
  for (int i = uZero; i < 48; i++) {
    vec3 q = (ro + rd * t - c) * dir;
    float d = carSDF(q, cabby, part);
    if (d < 0.003 + t * 1e-4) {
      if (t < h.t) {
        vec2 e = vec2(1.0, -1.0) * 0.006;
        float pp;
        vec3 n = vec3(0.0);
        for (int k = uZero; k < 4; k++) {
          vec3 o = k == 0 ? e.xyy : k == 1 ? e.yyx : k == 2 ? e.yxy : e.xxx;
          n += o * carSDF(q + o, cabby, pp);
        }
        h.t = t; h.n = normalize(n) * dir; h.m = 30; h.id = vec4(sd.xyz, part);
        gCar = q; gCarDir = sd.w;
      }
      return;
    }
    t += d * 0.85;
    if (t > b.y) return;
  }
}

void carsH(inout Hit h, vec3 ro, vec3 rd, vec3 inv) {
  for (int a = uZero; a < 2; a++) {
    float ax = X0 + float(a) * BX + CX;           // avenue centre line
    vec2 s = iBox(ro, inv, vec3(ax - 14.0, 0.0, -260.0), vec3(ax + 14.0, 2.4, 520.0));
    if (s.x >= s.y || s.y < 0.0 || s.x > h.t) continue;
    for (int lane = uZero; lane < 4; lane++) {
      float lx = ax - 8.4 + 5.6 * float(lane);
      float dir = lane < 2 ? 1.0 : -1.0;
      float za = (ro.z + rd.z * max(s.x, 0.0)), zb = (ro.z + rd.z * min(s.y, h.t));
      float zlo = min(za, zb) - 6.0, zhi = max(za, zb) + 6.0;
      float shift = uTime * 6.5 * dir + float(lane) * 7.0 + float(a) * 13.0;
      float k0 = floor((zlo - shift) / 17.0), k1 = floor((zhi - shift) / 17.0);
      for (int j = uZero; j < 12; j++) {
        float k = k0 + float(j);
        if (k > k1) break;
        vec3 sd = hash33(vec3(k, float(lane), float(a) + 3.0));
        if (sd.x > 0.62) continue;
        float z = k * 17.0 + shift + sd.y * 9.0;
        carH(h, ro, rd, inv, vec3(lx, 0.0, z), vec4(sd, dir));
      }
    }
  }
}

// lamp standards and signal heads down the avenue we climb
void streetH(inout Hit h, vec3 ro, vec3 rd, vec3 inv) {
  float ax = X0 + CX;
  vec2 s = iBox(ro, inv, vec3(ax - 11.6, 0.0, -300.0), vec3(ax + 11.6, 8.7, 520.0));
  if (s.x >= s.y || s.y < 0.0 || s.x > h.t) return;
  float za = ro.z + rd.z * max(s.x, 0.0), zb = ro.z + rd.z * min(s.y, h.t);
  float lo = min(za, zb) - 1.0, hi = max(za, zb) + 1.0;
  float k0 = floor((lo - 28.0) / 40.0) + 1.0;
  for (int j = uZero; j < 10; j++) {
    float z = (k0 + float(j)) * 40.0 + 28.0;
    if (z > hi || z > 520.0) break;
    for (int side = uZero; side < 2; side++) {
      float sg = side == 0 ? -1.0 : 1.0;
      float x = ax + sg * 11.1, hx = x - sg * 1.9;
      cylH(h, ro, rd, vec2(x, z), 0.1, 0.0, 8.5, 8);
      cylH(h, ro, rd, vec2(x, z), 0.19, 0.0, 0.8, 8);
      boxH(h, ro, inv, vec3(min(x, hx), 8.4, z - 0.045), vec3(max(x, hx), 8.5, z + 0.045), 8);
      boxH(h, ro, inv, vec3(hx - 0.34, 8.24, z - 0.16), vec3(hx + 0.34, 8.46, z + 0.16), 23);
    }
  }
  float m0 = floor(lo / 80.0);
  for (int j = uZero; j < 5; j++) {
    for (int side = uZero; side < 2; side++) {
      float x = ax + (side == 0 ? -10.9 : 10.9);
      float z = (m0 + float(j)) * 80.0 + (side == 0 ? 17.4 : -1.4);
      if (z < lo || z > hi) continue;
      cylH(h, ro, rd, vec2(x, z), 0.085, 0.0, 4.55, 8);
      boxH(h, ro, inv, vec3(x - 0.17, 4.52, z - 0.19), vec3(x + 0.17, 5.4, z + 0.19), 31);
    }
  }
}

// ---------------------------------------------------------------- ray through the city
// mode 0: what the eye sees. mode 1: toward the sun (coarser, no street furniture)
Hit trace(vec3 ro, vec3 rd, float tmax, int mode) {
  Hit h; h.t = tmax; h.m = -1; h.n = vec3(0.0, 1.0, 0.0); h.id = vec4(0.0);
  vec3 sd = rd + vec3(1e-6) * step(abs(rd), vec3(1e-6));
  vec3 inv = 1.0 / sd;
  if (mode == 0 && rd.y < 0.0) {
    float t = -ro.y / rd.y;
    if (t > 0.0 && t < h.t) { h.t = t; h.m = 0; h.n = vec3(0.0, 1.0, 0.0); }
  }
  landmarks(h, ro, inv);
  if (mode == 0 || length(ro - ANT) < 60.0) mastH(h, ro, sd);
  if (mode == 0 && ro.y + max(rd.y, -1.0) * 50.0 < 400.0 && length(ro.xz - vec2(-40.0, 150.0)) < 700.0) carsH(h, ro, sd, inv);
  if (mode == 0 && ro.y < 140.0 && length(ro.xz - vec2(-98.9, 150.0)) < 450.0) streetH(h, ro, sd, inv);

  // march the block grid
  float top = 240.0;
  float t0 = ro.y > top ? (rd.y < 0.0 ? (top - ro.y) * inv.y : tmax) : 0.0;
  float t1 = rd.y > 0.0 ? min((top - ro.y) * inv.y, h.t) : h.t;
  if (t0 >= t1) return h;
  vec3 p0 = ro + rd * (t0 + 0.001);
  vec2 org = vec2(X0, 0.0), size = vec2(BX, BZ);
  vec2 blk = floor((p0.xz - org) / size);
  vec2 stp = sign(sd.xz);
  vec2 td = abs(size * inv.xz);
  vec2 tn = (org + (blk + step(vec2(0.0), sd.xz)) * size - ro.xz) * inv.xz;
  float entry = t0;
  int N = mode == 0 ? (uLive == 1 ? 70 : 150) : (uLive == 1 ? 14 : 24);
  float nearD = mode == 0 ? (uLive == 1 ? 450.0 : 900.0) : 170.0;
  for (int i = uZero; i < N; i++) {
    vec2 c = org + (blk + 0.5) * size;
    if (waterAt(c) < 0.5 && !inPark(c) && abs(c.x) < 9000.0 && abs(c.y) < 12000.0) {
      if (entry < nearD) blockNear(h, ro, sd, inv, blk, mode == 0 ? entry < 650.0 : entry < 110.0);
      else blockFar(h, ro, inv, blk);
    }
    entry = min(tn.x, tn.y);
    if (entry > min(h.t, t1)) break;
    if (tn.x < tn.y) { blk.x += stp.x; tn.x += td.x; } else { blk.y += stp.y; tn.y += td.y; }
  }
  return h;
}

// ---------------------------------------------------------------- sky and air
vec3 skyBase(vec3 rd) {
  float y = max(rd.y, 0.0);
  float sd = max(dot(rd, SUN), 0.0);
  vec3 c = mix(vec3(0.60, 0.62, 0.68), vec3(0.095, 0.215, 0.50), pow(y, 0.40));
  c += vec3(1.0, 0.52, 0.20) * pow(sd, 4.0) * 0.75 * (1.0 - y * 0.8);
  c += vec3(0.95, 0.60, 0.38) * exp(-y * 11.0) * (0.18 + 0.35 * pow(sd, 1.0));
  return c;
}
vec3 sky(vec3 rd) {
  float sd = max(dot(rd, SUN), 0.0);
  vec3 c = skyBase(rd);
  c += SUNC * (pow(sd, 3000.0) * 1.6 + pow(sd, 350.0) * 0.05);
  if (rd.y > 0.004) {
    // thin high cloud and a contrail or two, lit gold from beneath
    vec2 cp = rd.xz / (rd.y + 0.05);
    float cl = smoothstep(0.48, 0.86, fbm(cp * vec2(1.3, 0.42) + vec2(7.0, 1.0), 6));
    cl *= 0.55 + 0.45 * vnoise(cp * 5.0);
    vec3 lit = mix(vec3(0.82, 0.66, 0.66), vec3(1.5, 0.92, 0.50), pow(sd, 2.0));
    c = mix(c, lit, cl * 0.55 * smoothstep(0.004, 0.07, rd.y));
    float tr = abs(dot(cp, vec2(0.62, 0.78)) + 1.9);
    float along = dot(cp, vec2(0.78, -0.62));
    c += lit * 0.5 * exp(-tr * tr * 900.0) * smoothstep(-3.0, 0.5, along) * smoothstep(2.4, 1.2, along);
  }
  return c;
}
vec3 hazeCol(vec3 rd) {
  float sd = max(dot(rd, SUN), 0.0);
  return mix(vec3(0.38, 0.45, 0.60), vec3(1.15, 0.68, 0.34), pow(sd, 2.5));
}

// what a window or a still river sees: sky above, a dim far city at the horizon
vec3 envRefl(vec3 r, float h) {
  vec3 s = skyBase(r);
  float el = r.y / max(length(r.xz), 1e-3);
  float az = atan(r.z, r.x);
  float bay = floor(az * 23.0 + floor(az * 7.0) * 0.37);
  float skyline = 0.015 + 0.11 * hash11(bay + 3.0) * hash11(floor(az * 9.0) + 11.0) + 0.14 * exp(-h / 25.0);
  if (el < skyline) {
    vec3 wall = mix(vec3(0.035, 0.032, 0.04), vec3(0.62, 0.30, 0.13), step(0.55, vnoise(vec2(az * 60.0, floor(el * 30.0)))) * saturate(dot(r, -SUN) * 0.8 + 0.5));
    float win = step(0.35, abs(fract(el * 55.0) - 0.5) * 2.0);
    return mix(wall * (0.7 + 0.3 * win), s, 0.18);
  }
  return s;
}

// ---------------------------------------------------------------- surfaces
vec3 wallColour(float st, float seed) {
  vec3 c = st < 0.5 ? vec3(0.30, 0.105, 0.065) : st < 1.5 ? vec3(0.46, 0.31, 0.19) : st < 2.5 ? vec3(0.17, 0.092, 0.062) : st < 3.5 ? vec3(0.52, 0.46, 0.37) : st < 4.5 ? vec3(0.60, 0.58, 0.54) : vec3(0.05, 0.07, 0.09);
  return c * (0.82 + 0.4 * seed);
}

struct Surf { vec3 alb; vec3 F0; float rough; float metal; vec3 n; vec3 emit; float glass; float ao; };

// a window on a masonry or curtain wall; u along the wall, y up
void facade(inout Surf s, vec3 p, vec3 n, vec3 rd, float st, float seed, float roof, float foot, vec3 key) {
  vec3 ua = abs(n.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  float u = dot(p, ua);
  vec3 wall = wallColour(st, seed);
  bool curtain = st > 4.5;
  float W = curtain ? 1.55 : (st > 2.5 && st < 3.5 ? 2.15 : 2.55 + 0.4 * fract(seed * 13.0));
  float FH = curtain ? 3.9 : 3.3;
  float cu = floor(u / W), cv = floor(p.y / FH);
  float fx = u - cu * W, fy = p.y - cv * FH;
  vec2 wlo = curtain ? vec2(0.05, 0.12) : vec2(W * 0.5 - 0.56, 0.86);
  vec2 whi = curtain ? vec2(W - 0.05, 3.2) : vec2(W * 0.5 + 0.56, 2.72);
  float aa = max(foot * 0.7, 0.004);
  float inX = smoothstep(wlo.x - aa, wlo.x + aa, fx) * (1.0 - smoothstep(whi.x - aa, whi.x + aa, fx));
  float inY = smoothstep(wlo.y - aa, wlo.y + aa, fy) * (1.0 - smoothstep(whi.y - aa, whi.y + aa, fy));
  float win = inX * inY * step(p.y, roof - 0.9) * step(FH, p.y);
  float detail = 1.0 - smoothstep(0.18, 0.55, foot);

  // masonry
  float grime = fbm(vec2(u * 0.35, p.y * 0.12) + seed * 40.0, 4);
  vec3 alb = wall * (0.72 + 0.55 * grime);
  float rough = 0.8;
  if (!curtain) {
    if (st < 2.5 && foot < 0.06) {
      float course = floor(p.y / 0.075);
      float bu = (u + mod(course, 2.0) * 0.11) / 0.22;
      float mortar = max(smoothstep(0.4, 0.49, abs(fract(p.y / 0.075) - 0.5)), smoothstep(0.455, 0.5, abs(fract(bu) - 0.5)));
      float bh = hash12(vec2(floor(bu), course));
      alb = mix(alb * (0.72 + 0.56 * bh), vec3(0.34, 0.3, 0.25), mortar * (1.0 - smoothstep(0.015, 0.06, foot)) * 0.7);
    }
    // stone sills and lintels
    float sill = smoothstep(0.1 + aa, 0.1 - aa, abs(fy - 0.76)) * step(wlo.x - 0.12, fx) * step(fx, whi.x + 0.12);
    float lintel = smoothstep(0.14 + aa, 0.14 - aa, abs(fy - 2.86)) * step(wlo.x - 0.08, fx) * step(fx, whi.x + 0.08);
    vec3 stone = st > 2.5 ? wall * 1.25 : vec3(0.55, 0.49, 0.4);
    alb = mix(alb, stone, max(sill, lintel * 0.9) * detail * step(FH, p.y) * step(p.y, roof - 1.0));
    // the shadow each sill throws
    alb *= 1.0 - 0.4 * smoothstep(0.1, 0.0, abs(fy - 0.6)) * step(wlo.x - 0.12, fx) * step(fx, whi.x + 0.12) * detail;
    // cornice and parapet
    float cor = smoothstep(roof - 0.95 - aa, roof - 0.95 + aa, p.y);
    vec3 cc = st < 0.5 ? vec3(0.16, 0.1, 0.07) : stone * 0.9;
    alb = mix(alb, cc * (0.75 + 0.5 * step(0.35, fract(u / 0.32)) * step(p.y, roof - 0.55) + 0.25 * step(roof - 0.2, p.y)), cor);
    alb *= 1.0 - 0.45 * smoothstep(0.3, 0.0, abs(p.y - (roof - 1.1)));
  }
  s.alb = alb; s.rough = rough; s.n = n;

  // glazing
  vec2 q = vec2(fx - wlo.x, fy - wlo.y), sz = whi - wlo;
  vec3 hs = hash32(vec2(cu, cv) + seed * 91.0 + n.x * 3.0 + n.z * 7.0);
  float frame = curtain ? step(min(q.x, sz.x - q.x), 0.03) + step(abs(q.y - sz.y * 0.72), 0.025) : step(min(min(q.x, sz.x - q.x), min(q.y, sz.y - q.y)), 0.07) + step(abs(q.y - sz.y * 0.5), 0.035);
  frame = min(frame, 1.0) * detail;
  vec3 nn = n;
  // old glass never lies quite flat: each pane catches the sky a little differently
  nn = normalize(n + (hs - 0.5) * (curtain ? 0.025 : 0.06) + vec3(0.0, (vnoise(vec2(u, p.y) * 1.3) - 0.5) * 0.02, 0.0));
  float gl = win * (1.0 - frame);
  // inside: dim rooms, some with a lamp already on, some with blinds half down
  vec3 inside = vec3(0.012, 0.011, 0.013) * (0.5 + hs.x);
  if (hs.y > 0.86) inside = vec3(1.0, 0.56, 0.24) * (0.12 + 0.3 * hs.z) * (0.6 + 0.4 * q.y / sz.y);
  float blind = step(sz.y * (1.0 - 0.62 * hs.z), q.y) * step(0.45, hs.x) * (curtain ? 0.4 : 1.0);
  inside = mix(inside, (curtain ? vec3(0.1, 0.12, 0.14) : vec3(0.3, 0.24, 0.17)) * (0.8 + 0.2 * step(0.5, fract(q.y / 0.09))), blind);
  if (!curtain && foot < 0.035 && hs.y <= 0.86) {
    // close enough to see into the room: back wall, side walls, floor and a curtain
    vec3 d = vec3(dot(rd, ua), rd.y, max(-dot(rd, n), 0.05));
    vec2 o = vec2(q.x, q.y);
    float tb = 2.6 / d.z;
    float tx = ((d.x > 0.0 ? sz.x + 0.5 : -0.5) - o.x) / (abs(d.x) > 1e-4 ? d.x : 1e-4);
    float ty = ((d.y > 0.0 ? sz.y + 0.35 : -0.9) - o.y) / (abs(d.y) > 1e-4 ? d.y : 1e-4);
    float tm = min(tb, min(tx, ty));
    vec3 wallc = hs.x < 0.4 ? vec3(0.34, 0.24, 0.15) : hs.x < 0.7 ? vec3(0.2, 0.22, 0.22) : vec3(0.36, 0.33, 0.28);
    inside = wallc * (tm == tb ? 0.2 : tm == tx ? 0.12 : (d.y > 0.0 ? 0.25 : 0.06)) * (0.5 + hs.z) * (1.0 - 0.18 * tm);
    vec2 hp = o + d.xy * tm;
    if (tm == tb && abs(hp.x - sz.x * hs.z) < 0.45 && abs(hp.y - 0.5) < 0.9) inside *= 0.45;
    float curtainW = (0.12 + 0.3 * hs.z) * sz.x;
    if (min(q.x, sz.x - q.x) < curtainW && hs.x > 0.3) inside = (hs.z > 0.5 ? vec3(0.4, 0.16, 0.08) : vec3(0.42, 0.37, 0.28)) * (0.22 + 0.12 * sin(q.x * 55.0));
  }
  float F = 0.045 + 0.955 * pow(1.0 - saturate(dot(nn, -rd)), 5.0);
  if (curtain) F = 0.2 + 0.8 * pow(1.0 - saturate(dot(nn, -rd)), 4.0);
  vec3 refl = envRefl(reflect(rd, nn), p.y);
  vec3 gcol = inside * (1.0 - F) + refl * F;
  // the sun flashing in a pane
  gcol += SUNC * key * pow(max(dot(reflect(rd, nn), SUN), 0.0), 4000.0) * (curtain ? 2.0 : 0.5);
  if (curtain) gcol = mix(gcol, gcol * vec3(0.75, 0.9, 1.05), 0.5);
  s.emit = gcol * gl;
  s.alb = mix(s.alb, curtain ? vec3(0.09, 0.1, 0.11) : (hs.x > 0.5 ? vec3(0.5, 0.48, 0.44) : vec3(0.05, 0.045, 0.04)), win * frame);
  s.alb *= 1.0 - gl;
  s.glass = gl;

  // far away the panes blur into the wall
  float far = smoothstep(0.8, 2.4, foot);
  if (far > 0.0) {
    float band = curtain ? 0.8 : 0.3;
    vec3 rr = reflect(rd, n); rr.y = abs(rr.y) + 0.02;
    vec3 avgRefl = skyBase(normalize(rr)) * (curtain ? 0.3 : 0.09);
    // floors still show as faint bands from a long way off
    float floors = 1.0 + (0.22 * step(0.5, fract(p.y / (FH * 2.0))) - 0.11) * (1.0 - smoothstep(2.0, 5.0, foot));
    avgRefl *= floors;
    s.emit = mix(s.emit, avgRefl * band + SUNC * key * pow(max(dot(reflect(rd, n), SUN), 0.0), 60.0) * 0.3 * band, far);
    s.alb = mix(s.alb, wall * (curtain ? 0.5 : 0.78) * floors * (0.9 + 0.2 * hash12(vec2(floor(p.y / (FH * 3.0)), floor(u / (W * 4.0))) + seed)), far);
  }

  // iron fire escapes on the brick walls that face the street
  if (st < 2.5 && abs(n.z) > 0.5 && fract(seed * 5.7) > 0.45 && foot < 0.35 && roof < 40.0 && p.y > 3.4 && p.y < roof - 1.2) {
    float bayW = W * 2.0;
    float bx = fx + mod(cu, 2.0) * W;
    if (mod(floor(u / bayW), 3.0) == 1.0) {
      float e = max(foot * 0.7, 0.012);
      float plat = smoothstep(0.07 + e, 0.07 - e, abs(fy - 0.6));
      float rail = smoothstep(0.022 + e, 0.022 - e, abs(fy - 1.55)) + smoothstep(0.012 + e, 0.0, abs(fract(bx / 0.16) - 0.5) * 0.16) * step(0.62, fy) * step(fy, 1.55);
      float stair = smoothstep(0.1 + e, 0.1 - e, abs(fy - 0.6 - (mod(cv, 2.0) < 1.0 ? bx - 0.9 : bayW - 0.9 - bx) * 0.98)) * step(0.9, bx) * step(bx, bayW - 0.9);
      float iron = saturate(plat + rail * 0.8 + stair * (0.5 + 0.5 * step(0.5, fract(fy / 0.22))));
      float shade = smoothstep(0.1 + e, 0.0, abs(fy - 0.32));
      s.alb *= 1.0 - 0.45 * shade;
      s.alb = mix(s.alb, vec3(0.02, 0.018, 0.017), iron);
      s.emit *= (1.0 - iron) * (1.0 - 0.4 * shade);
    }
  }
}

// our window, seen from outside as the wave arrives
void ourWindow(inout Surf s, vec3 p, vec3 rd) {
  vec2 q = p.xy - WIN.xy;
  float d = max(abs(q.x) - 0.78, abs(q.y) - 0.98);
  if (d > 0.22) return;
  vec3 stone = vec3(0.58, 0.52, 0.43) * (0.9 + 0.2 * vnoise(p.xy * 30.0));
  if (d > 0.0) {
    if (q.y > 0.98 || q.y < -0.98) { s.alb = stone * (q.y < -1.1 ? 0.55 : 1.0); s.rough = 0.7; s.emit = vec3(0.0); s.glass = 0.0; }
    return;
  }
  float frame = step(-0.075, d) + step(abs(q.y), 0.032) + step(abs(q.x), 0.016);
  if (frame > 0.0) { s.alb = vec3(0.72, 0.69, 0.62) * (0.92 + 0.16 * vnoise(p.xy * 60.0)); s.rough = 0.35; s.emit = vec3(0.0); s.glass = 0.0; return; }
  // the room within: warm plaster, a table's edge catching the sun
  vec3 dir = rd;
  float tb = (-3.4 - p.z) / min(dir.z, -1e-3);
  vec3 b = p + dir * tb;
  float tf = dir.y < -1e-4 ? (13.2 - p.y) / dir.y : 1e5;
  vec3 room;
  if (tf < tb) { vec3 f = p + dir * tf; float plank = hash12(vec2(floor(f.x / 0.14), floor(f.z / 1.3))); room = vec3(0.10, 0.052, 0.024) * (0.6 + 0.8 * plank) * (1.0 + 2.0 * smoothstep(0.9, 0.2, abs(f.x - 0.3))); }
  else {
    room = vec3(0.14, 0.095, 0.062) * (0.7 + 0.5 * saturate((b.y - 13.2) / 3.0));
    // a patch of window-shaped sun on the back wall
    room += vec3(0.7, 0.34, 0.1) * step(abs(b.x - 1.25), 0.62) * step(abs(b.y - 14.6), 0.8) * step(0.04, abs(b.x - 1.25));
    if (abs(b.x + 1.1) < 0.45 && b.y < 15.2) room = vec3(0.05, 0.026, 0.014) + vec3(0.12, 0.07, 0.03) * step(0.35, fract(b.y * 3.3)) * step(0.55, hash12(floor(vec2(b.x * 22.0, b.y * 3.3))));
  }
  // table by the window
  float tt = dir.y < -1e-4 ? (13.98 - p.y) / dir.y : -1.0;
  if (tt > 0.0 && tt < min(tf, tb)) {
    vec3 f = p + dir * tt;
    if (abs(f.x - 0.1) < 0.72 && f.z < -0.35 && f.z > -1.35) {
      room = vec3(0.22, 0.11, 0.045) * (0.8 + 0.4 * vnoise(vec2(f.x * 3.0, f.z * 40.0))) * 2.2;
      if (length(f.xz - vec2(0.36, -0.75)) < 0.055) room = vec3(0.7, 0.66, 0.6);
      if (sdRRect(f.xz - vec2(-0.02, -0.82), vec2(0.037, 0.075), 0.01) < 0.0) room = vec3(0.012, 0.013, 0.016);
    }
  }
  float F = 0.05 + 0.95 * pow(1.0 - saturate(dot(vec3(0.0, 0.0, 1.0), -rd)), 5.0);
  vec3 refl = envRefl(reflect(rd, normalize(vec3((vnoise(q * 2.0) - 0.5) * 0.015, (vnoise(q * 2.0 + 5.0) - 0.5) * 0.015, 1.0))), p.y);
  s.emit = room * (1.0 - F) + refl * (F + 0.06);
  // dust and old rain on the pane, bright against the low sun
  s.emit += vec3(1.0, 0.66, 0.35) * 0.1 * smoothstep(0.82, 0.97, vnoise(q * vec2(90.0, 30.0))) * vnoise(q * 3.0);
  s.alb = vec3(0.0); s.glass = 1.0;
}

// what a shop window mirrors: the road, the walls across the avenue with their rows of windows, sky
vec3 acrossRefl(vec3 R, vec3 p, vec3 n, vec3 ua) {
  float d = 27.0 / max(dot(R, n), 0.09);
  float y = p.y + R.y * d, x = dot(p, ua) + dot(R, ua) * d;
  if (y < 0.0) return vec3(0.022, 0.022, 0.027);
  float house = floor(x / 16.0);
  if (y > 14.0 + 8.0 * hash11(house + 4.0)) return skyBase(normalize(R));
  vec3 wall = mix(vec3(0.04, 0.024, 0.019), vec3(0.085, 0.066, 0.05), hash11(house + 9.0));
  wall *= 1.0 + 3.0 * smoothstep(9.0, 12.5, y) * step(0.0, dot(-n, SUN));
  float pane = step(abs(fract(x / 2.6) - 0.5), 0.23) * step(abs(fract(y / 3.3) - 0.5), 0.28);
  float lit = step(0.84, hash12(vec2(floor(x / 2.6), floor(y / 3.3))));
  vec3 win = mix(vec3(0.016, 0.019, 0.028), vec3(0.34, 0.2, 0.08), lit);
  return mix(wall, win, pane * smoothstep(160.0, 60.0, d));
}

// the ground floor: painted shop fronts, each with its own sign, awning, door and the room behind
void shopfront(inout Surf s, vec3 p, vec3 n, vec3 rd, float st, float seed, vec2 blk, float foot) {
  bool xwall = abs(n.x) > 0.5;
  vec3 ua = xwall ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  float u = dot(p, ua) - (xwall ? 0.0 : X0);
  float L16 = xwall ? CZ : CX;
  float lot = floor(u / L16);
  float nb = 2.0 + step(0.5, hash12(vec2(lot, blk.y * 3.0 + blk.x + n.x)));
  float bayW = L16 / nb;
  float bay = floor((u - lot * L16) / bayW);
  float fu = u - lot * L16 - bay * bayW;
  float id = lot * 4.0 + bay;
  vec3 aw = hash32(vec2(id, blk.y * 7.0 + blk.x + n.x * 3.0 + n.z * 5.0));
  vec3 awc = aw.x < 0.3 ? vec3(0.2, 0.032, 0.024) : aw.x < 0.5 ? vec3(0.022, 0.07, 0.05) : aw.x < 0.65 ? vec3(0.03, 0.042, 0.1) : vec3(0.3, 0.22, 0.12);
  float head = 2.68 + 0.18 * aw.z;
  vec3 paintc = aw.z > 0.6 ? awc * 0.6 + 0.012 : aw.x > 0.5 ? vec3(0.03, 0.027, 0.025) : wallColour(st, seed) * 0.55;
  s.glass = 0.0; s.emit = vec3(0.0); s.rough = 0.6; s.metal = 0.0; s.F0 = vec3(0.04); s.n = n; s.alb = paintc;
  if (fu < 0.24 || fu > bayW - 0.24) {
    // stone piers between the shops, fluted, with a base block
    float e = min(fu, bayW - fu);
    s.alb = wallColour(st, seed) * (0.66 + 0.3 * vnoise(vec2(u * 3.0, p.y * 5.0)));
    s.alb *= 1.0 - 0.35 * smoothstep(0.022, 0.008, abs(e - 0.1)) * step(0.55, p.y) * step(p.y, head + 0.4);
    if (p.y < 0.5 || p.y > 3.28) s.alb *= 1.35;
    s.rough = 0.8;
    return;
  }
  if (aw.z > 0.35 && p.y > head - 0.02 && p.y < head + 0.55) {
    float edge = head + 0.075 - 0.055 * abs(sin(fu * 3.14159265 / 0.3));
    if (p.y > edge) {
      s.alb = mix(awc, vec3(0.46, 0.4, 0.3), step(0.5, fract(fu / 0.42)) * step(0.62, fract(aw.x * 5.3)));
      s.alb *= (0.85 + 0.3 * smoothstep(head + 0.1, head + 0.55, p.y)) * (p.y < head + 0.14 ? 0.72 : 1.0);
      s.n = normalize(n + vec3(0.0, p.y < head + 0.14 ? 0.0 : 0.6, 0.0));
      s.rough = 0.88;
      return;
    }
  }
  if (p.y > head + 0.02) {
    // the fascia board, a cornice over it and lettering in cream or gilt
    if (p.y > 3.36) { s.alb = wallColour(st, seed) * 1.15; return; }
    if (p.y > 3.31) { s.alb = vec3(0.02); return; }
    float span = min(bayW - 1.2, 1.0 + 2.2 * aw.y);
    float lx = fu - (bayW - span) * 0.5, ly = p.y - (head + 0.19);
    if (lx > 0.0 && lx < span && ly > 0.0 && ly < 0.26) {
      float g = floor(lx / 0.2), gx = lx - g * 0.2;
      vec3 hg = hash32(vec2(g, id * 9.0 + aw.x * 53.0));
      float ink = 0.0;
      if (gx < 0.14 && hg.x > 0.13) {
        ink = max(ink, step(gx, 0.034) * step(0.2, hg.y));
        ink = max(ink, step(0.106, gx) * step(0.4, hg.z));
        ink = max(ink, step(ly, 0.034) * step(0.5, fract(hg.y * 7.0)));
        ink = max(ink, step(0.226, ly) * step(0.35, fract(hg.z * 5.0)));
        ink = max(ink, step(abs(ly - 0.13), 0.017) * step(0.3, fract(hg.x * 11.0)));
      }
      ink *= 1.0 - 0.6 * smoothstep(0.02, 0.07, foot);
      s.alb = mix(s.alb, aw.y > 0.5 ? vec3(0.66, 0.58, 0.42) : vec3(0.55, 0.36, 0.08), ink);
    }
    return;
  }
  float W = bayW - 0.48;
  float wx = fu - 0.24;
  float np = max(2.0, floor(W / 1.35 + 0.5));
  float pw = W / np;
  float pane = floor(wx / pw), px = wx - pane * pw;
  bool door = fract(aw.x * 9.7) > 0.3 && pane == floor(fract(aw.y * 7.31) * np);
  float lo = door ? 0.1 : 0.52;
  if (p.y < lo) {
    // a panelled stall riser
    float m = max(abs(px - pw * 0.5) - pw * 0.5 + 0.13, abs(p.y - 0.3) - 0.13);
    s.alb = paintc * (door ? 0.4 : 1.15) * (m < 0.0 ? 0.7 : 1.0) * (abs(m) < 0.018 ? 1.7 : 1.0);
    return;
  }
  float edge = min(px, pw - px);
  if (edge < 0.032 || p.y > head - 0.05 || p.y < lo + 0.05 || abs(p.y - (head - 0.46)) < 0.028 || (door && (edge < 0.1 || p.y < lo + 0.3 || abs(p.y - 2.18) < 0.05))) {
    s.alb = door ? paintc * 0.85 + 0.008 : vec3(0.032, 0.025, 0.018); s.rough = 0.35;
    return;
  }
  if (door && abs(p.y - 1.08) < 0.024 && abs(px - pw * 0.76) < 0.085) { s.alb = vec3(0.4, 0.28, 0.1); s.metal = 1.0; s.F0 = vec3(0.7, 0.52, 0.22); s.rough = 0.3; return; }

  // behind the glass
  float on = step(0.4, aw.y);
  float Lum = on > 0.5 ? 0.38 + 0.4 * aw.z : 0.05;
  vec3 lampc = vec3(1.0, 0.66, 0.34);
  vec3 light = mix(vec3(1.0), lampc, 0.7) * Lum;
  vec3 d = vec3(dot(rd, ua), rd.y, max(-dot(rd, n), 0.08));
  float D = 3.0 + 2.0 * aw.x;
  vec2 o = vec2(wx, p.y);
  float tb = D / d.z;
  float tx = ((d.x > 0.0 ? W : 0.0) - o.x) / (abs(d.x) > 1e-4 ? d.x : 1e-4);
  float ty = ((d.y > 0.0 ? 3.15 : 0.12) - o.y) / (abs(d.y) > 1e-4 ? d.y : 1e-4);
  float tm = min(tb, min(tx, ty));
  vec3 hp = vec3(o, 0.0) + d * tm;                    // along, up, in
  vec3 wallc = aw.x < 0.35 ? vec3(0.5, 0.4, 0.28) : aw.x < 0.65 ? vec3(0.22, 0.27, 0.25) : aw.x < 0.8 ? vec3(0.32, 0.11, 0.075) : vec3(0.58, 0.55, 0.48);
  vec3 col;
  float shade = (1.0 - 0.11 * hp.z) * (0.65 + 0.35 * smoothstep(0.1, 2.6, hp.y));
  if (tm == tb) {
    // the back wall: three or four deep shelves of goods in a few quiet colours
    col = wallc * 0.62;
    float row = floor((hp.y - 0.62) / 0.52), ry = hp.y - 0.62 - row * 0.52;
    if (row >= 0.0 && row < 4.0) {
      float cw = 0.24 + 0.16 * hash11(row + aw.y * 31.0);
      float c = floor(hp.x / cw);
      vec3 hc = hash32(vec2(c, row + aw.x * 71.0));
      float tall = 0.18 + 0.22 * hc.y;
      if (ry < 0.04) col = vec3(0.44, 0.31, 0.17);
      else if (ry < 0.04 + tall && abs(hp.x - (c + 0.5) * cw) < cw * (0.28 + 0.14 * hc.z) && hc.x > 0.2) {
        col = mix(wallc * 0.62, hc.x < 0.45 ? vec3(0.42, 0.14, 0.08) : hc.x < 0.65 ? vec3(0.58, 0.48, 0.3) : hc.x < 0.82 ? vec3(0.12, 0.2, 0.18) : vec3(0.5, 0.3, 0.12), 0.7);
        col *= 0.75 + 0.45 * smoothstep(0.0, tall, ry - 0.04);
      } else col *= 0.55 + 0.45 * smoothstep(0.0, 0.24, 0.48 - ry);
    }
    col *= light * shade;
  } else if (tm == tx) {
    // side walls: plaster washed from above, with a framed print now and then
    col = wallc * (0.5 + 0.35 * smoothstep(1.2, 3.0, hp.y));
    if (abs(hp.z - D * 0.55) < 0.45 && abs(hp.y - 1.65) < 0.38 && aw.z > 0.45) col = mix(vec3(0.06, 0.04, 0.03), vec3(0.5, 0.42, 0.3), step(abs(hp.z - D * 0.55), 0.37) * step(abs(hp.y - 1.65), 0.3));
    col *= light * shade;
  } else if (d.y > 0.0) {
    vec2 cell = (fract(vec2(hp.x / 1.25, hp.z / 1.4)) - 0.5) * vec2(1.25, 1.4);
    col = wallc * 0.75 * light * shade;
    if (length(cell) < 0.12) col = lampc * (on > 0.5 ? 2.6 : 0.05);
  } else {
    col = vec3(0.22, 0.12, 0.06) * (0.75 + 0.4 * step(0.5, fract(hp.x / 0.22))) * (0.8 + 0.4 * vnoise(vec2(hp.z * 6.0, hp.x * 1.5))) * light * shade;
  }
  // the window display: dress forms in one shop, jars, lamps and boxes in the next
  float t1 = 0.4 / d.z;
  if (!door && t1 < tm) {
    vec2 q = o + d.xy * t1;
    float c = floor(q.x / 0.62), cx = q.x - (c + 0.5) * 0.62, y = q.y - 0.62;
    vec3 hc = hash32(vec2(c + 17.0, id * 5.0 + aw.z * 40.0));
    if (y < 0.0) col = vec3(0.14, 0.09, 0.05) * (y > -0.05 ? 2.2 : 1.0) * light;
    else if (hc.x > 0.3) {
      if (aw.x < 0.5) {
        float half_ = y < 0.12 ? 0.018 : y < 0.5 ? 0.2 - 0.18 * (y - 0.12) : y < 0.86 ? 0.13 + 0.2 * (y - 0.5) : y < 0.98 ? 0.2 - 1.35 * (y - 0.86) : y < 1.04 ? 0.035 : 0.0;
        if (abs(cx) < half_) col = (hc.y < 0.33 ? vec3(0.5, 0.44, 0.34) : hc.y < 0.66 ? vec3(0.07, 0.08, 0.13) : vec3(0.32, 0.07, 0.05)) * (0.6 + 0.8 * smoothstep(half_, -half_, cx)) * (0.9 + 0.2 * sin(cx * 90.0)) * light * 1.4;
      } else {
        float r = 0.08 + 0.11 * hc.z, hgt = 0.16 + 0.36 * hc.y;
        float rr = r * (hc.y > 0.55 && y > hgt * 0.55 ? 0.45 : 1.0);
        if (y < hgt && abs(cx) < rr) col = mix(vec3(0.5, 0.28, 0.1), vec3(0.52, 0.5, 0.45), hc.z) * (0.45 + 0.9 * smoothstep(rr, -rr, cx)) * light * 1.4;
      }
    }
  }
  vec3 avg = wallc * light * 0.55;
  col = mix(col, avg, smoothstep(0.045, 0.17, foot));
  vec3 wn = normalize(n + vec3(0.0, (vnoise(vec2(u, p.y) * 1.7) - 0.5) * 0.03, 0.0) + ua * (vnoise(vec2(u, p.y) * 2.1 + 3.0) - 0.5) * 0.025);
  float F = 0.05 + 0.95 * pow(1.0 - saturate(dot(wn, -rd)), 5.0);
  s.alb = vec3(0.0); s.glass = 1.0; s.rough = 0.05;
  s.emit = col * (1.0 - F) + acrossRefl(reflect(rd, wn), p, n, ua) * (F + 0.05);
  if (aw.z > 0.35) s.emit *= 1.0 - 0.45 * smoothstep(head - 0.6, head, p.y);
}

Surf surface(Hit h, vec3 ro, vec3 rd, vec3 key) {
  Surf s;
  vec3 p = ro + rd * h.t;
  vec3 n = h.n;
  float foot = pxAt(h.t) / max(abs(dot(n, rd)), 0.12);
  s.alb = vec3(0.2); s.F0 = vec3(0.04); s.rough = 0.75; s.metal = 0.0; s.n = n; s.emit = vec3(0.0); s.glass = 0.0; s.ao = 1.0;

  if (h.m == 1) {
    float start, wide;
    vec4 b = bldg(h.id.xy, h.id.z, h.id.w, start, wide);
    float roof = b.x;
    if (n.y > 0.5) {
      // flat roofs: tar, gravel, silver coating, a coping round the edge
      vec3 hs = hash32(h.id.xy * 7.0 + vec2(start, h.id.w < 1.5 ? 0.0 : 9.0));
      vec3 base = hs.x < 0.45 ? vec3(0.055, 0.052, 0.052) : hs.x < 0.7 ? vec3(0.42, 0.42, 0.43) : hs.x < 0.87 ? vec3(0.17, 0.07, 0.045) : vec3(0.22, 0.2, 0.17);
      float stain = fbm(p.xz * 0.33 + hs.yz * 30.0, 4);
      s.alb = base * (0.55 + 0.9 * stain);
      if (foot < 0.12) s.alb *= 0.75 + 0.5 * vnoise(p.xz * 18.0);
      float seam = smoothstep(0.04 + foot, 0.0, abs(fract(p.z / 0.95) - 0.5) * 0.95 - 0.44);
      s.alb *= 1.0 - 0.3 * seam * step(hs.x, 0.7);
      s.rough = hs.x > 0.45 && hs.x < 0.7 ? 0.45 : 0.85;
      float bx0 = X0 + h.id.x * BX + (2.0 + start) * CX, bz0 = h.id.y * BZ + CZ + (h.id.w < 1.5 ? 0.0 : 2.0 * CZ);
      float e = min(min(p.x - bx0, bx0 + wide * CX - p.x), min(p.z - bz0, bz0 + 2.0 * CZ - p.z));
      if (wide < 3.5 && roof < 8.0) { s.alb = mix(vec3(0.07, 0.06, 0.045), vec3(0.16, 0.13, 0.1), vnoise(p.xz * 0.9)); }
      if (e < 0.34) { s.alb = vec3(0.34, 0.27, 0.2) * (0.7 + 0.5 * vnoise(p.xz * 2.0)); s.rough = 0.7; }
      else if (e < 1.0) s.ao = 0.6 + 0.4 * (e - 0.34) / 0.66;
      // from altitude the roofs settle into a quieter patchwork
      float lod = smoothstep(0.5, 2.2, foot);
      s.alb = mix(s.alb, vec3(0.19, 0.155, 0.125) * (0.8 + 0.45 * hs.y), lod * 0.6);
      s.rough = mix(s.rough, 0.8, lod);
    } else {
      float st = b.y;
      facade(s, p, n, rd, st, b.z, roof, foot, key);
      if (p.y < 3.5) shopfront(s, p, n, rd, st, b.z, h.id.xy, foot);
      if (h.id.x == 0.0 && h.id.y == -1.0 && h.id.w > 1.5 && n.z > 0.5) ourWindow(s, p, rd);
      s.ao = 0.45 + 0.55 * smoothstep(0.0, 14.0, p.y);
    }
  } else if (h.m == 2) {
    float st = h.id.z;
    if (n.y > 0.5) { s.alb = vec3(0.2, 0.18, 0.16); s.rough = 0.8; }
    else {
      int i = int(h.id.w);
      if (i == 4 || i == 5 || i == 17) { s.alb = vec3(0.4, 0.38, 0.36); s.metal = 1.0; s.F0 = vec3(0.55, 0.52, 0.48); s.rough = 0.35; }
      else {
        facade(s, p, n, rd, st, 0.55 + 0.4 * hash12(h.id.xy), LB[i].y, foot, key);
        // strong vertical piers give the old towers their lift
        float u = abs(n.x) > 0.5 ? p.z : p.x;
        if (st < 3.5) { float pier = step(abs(fract(u / 8.6) - 0.5), 0.16); s.alb = mix(s.alb, vec3(0.55, 0.47, 0.37), pier * 0.8); s.emit *= 1.0 - pier * 0.8; }
        // mechanical floors
        float band = step(abs(fract(p.y / 74.0) - 0.5), 0.035);
        s.alb = mix(s.alb, vec3(0.08), band); s.emit *= 1.0 - band;
      }
    }
  } else if (h.m == 0) {
    vec2 q = p.xz;
    float wat = waterAt(q);
    if (wat > 0.5) {
      float lod = smoothstep(1.0, 12.0, pxAt(h.t));
      vec3 nz1 = noised(q * 0.19 + vec2(uTime * 0.45, uTime * 0.3));
      vec3 nz2 = noised(q * 0.77 - vec2(uTime * 0.2, uTime * 0.7));
      vec3 nz3 = noised(q * 0.021 + 3.0);
      vec2 g = nz1.yz * 0.035 * (1.0 - lod) + nz2.yz * 0.03 * (1.0 - smoothstep(0.2, 3.0, pxAt(h.t))) + nz3.yz * 0.016;
      s.n = normalize(vec3(-g.x, 1.0, -g.y));
      s.alb = vec3(0.022, 0.040, 0.050); s.F0 = vec3(0.02); s.rough = 0.1 + 0.25 * lod; s.glass = 0.0;
      vec3 R = reflect(rd, s.n); R.y = abs(R.y);
      float F = 0.02 + 0.98 * pow(1.0 - saturate(dot(s.n, -rd)), 5.0);
      // broad slicks and wind lanes
      float lanes = fbm(vec2(q.x * 0.004, q.y * 0.0012) + 7.0, 4);
      s.emit = skyBase(R) * F * (0.7 + 0.5 * lanes) + vec3(0.016, 0.022, 0.03) * lanes;
      // ferries and barges drawing their wakes
      float lane = floor(q.x / 190.0);
      vec3 hb = hash32(vec2(lane, 4.0));
      float dir = hb.x < 0.5 ? -1.0 : 1.0;
      float along = mod(q.y * dir + uTime * (4.0 + 4.0 * hb.y) + hb.z * 900.0, 900.0);
      float across = q.x - (lane + 0.5 + (hb.y - 0.5) * 0.5) * 190.0;
      float hull = step(abs(across), 5.0) * step(abs(along - 450.0), 22.0);
      float wake = exp(-abs(abs(across) - (450.0 - along) * 0.08) / (1.5 + (450.0 - along) * 0.025)) * step(along, 430.0) * step(180.0, along) * smoothstep(180.0, 300.0, along);
      float on = step(0.45, hb.z);
      s.alb = mix(s.alb, vec3(0.55, 0.52, 0.48), max(hull, wake * 0.6 * vnoise(q * 0.35)) * on);
    } else if (inPark(q)) {
      float t1 = fbm(q * 0.06, 5), t2 = vnoise(q * 0.4);
      s.alb = mix(vec3(0.09, 0.052, 0.028), vec3(0.22, 0.15, 0.07), t1) * (0.6 + 0.8 * t2);
      if (fbm(q * 0.004 + 9.0, 4) > 0.62) s.alb = vec3(0.03, 0.05, 0.06);
      s.rough = 0.9; s.ao = 0.5 + 0.5 * t2;
    } else {
      vec2 local = vec2(mod(q.x - X0, BX), mod(q.y, BZ));
      bool ave = local.x < 2.0 * CX, str = local.y < CZ;
      if (ave || str) {
        // asphalt with paint, patches and the dark tracks of tyres
        s.alb = vec3(0.085, 0.08, 0.078) * (0.7 + 0.6 * fbm(q * 0.22, 4)) * (0.85 + 0.3 * vnoise(q * 9.0));
        s.rough = 0.55;
        float walk = ave ? min(local.x, 2.0 * CX - local.x) : min(local.y, CZ - local.y);
        float aw = max(foot, 0.02);
        float kerb = ave ? 4.6 : 3.6;
        if (walk < kerb && !(ave && str && local.y > 3.6 && local.y < CZ - 3.6)) {
          s.alb = vec3(0.22, 0.2, 0.175) * (0.75 + 0.5 * vnoise(q * 3.0)) * (1.0 - 0.35 * smoothstep(0.47, 0.5, max(abs(fract(q.x / 1.5) - 0.5), abs(fract(q.y / 1.5) - 0.5))));
          s.rough = 0.8;
          if (walk > kerb - 0.2) s.alb = vec3(0.36, 0.34, 0.31) * (0.8 + 0.3 * vnoise(q * 6.0)) * (1.0 - 0.4 * step(fract((ave ? q.y : q.x) / 1.8), 0.012));
        } else if (ave && !str) {
          float lane = abs(fract((local.x - 4.6) / 5.6 + 0.5) - 0.5) * 5.6;
          s.alb = mix(s.alb, vec3(0.45), smoothstep(0.09 + aw, 0.09 - aw, lane) * step(fract(q.y / 9.0), 0.4));
          float cross = step(local.y, CZ + 4.0) * step(0.5, fract(local.x / 1.2)) ;
          s.alb = mix(s.alb, vec3(0.5, 0.48, 0.44), cross * smoothstep(0.7, 0.2, foot));
        } else if (str && !ave) {
          s.alb = mix(s.alb, vec3(0.5, 0.36, 0.05), smoothstep(0.07 + aw, 0.07 - aw, abs(local.y - CZ * 0.5)));
        } else {
          s.alb = mix(s.alb, vec3(0.45, 0.43, 0.4), step(0.5, fract(local.y / 1.2)) * step(abs(local.x - 2.0), 2.0) * smoothstep(0.7, 0.2, foot));
        }
        // the gutter keeps the damp
        float gut = step(kerb, walk) * step(walk, kerb + 0.4) * (ave && str ? 0.0 : 1.0);
        s.alb *= 1.0 - 0.4 * gut; s.rough = mix(s.rough, 0.22, gut);
        float wet = smoothstep(0.56, 0.7, fbm(q * 0.11 + 40.0, 4));
        s.rough = mix(s.rough, 0.1, wet); s.alb *= 1.0 - 0.45 * wet;
      } else {
        s.alb = vec3(0.1, 0.085, 0.07) * (0.6 + 0.8 * fbm(q * 0.12, 4)); s.rough = 0.9;
      }
      s.ao = 0.9;
      // cars stand on the road: the shade each one holds beneath itself
      if (ave && q.y > -262.0 && q.y < 522.0 && foot < 1.5) {
        for (int a = uZero; a < 2; a++) {
          float ax = X0 + float(a) * BX + CX;
          if (abs(q.x - ax) > 11.0) continue;
          float lane = clamp(floor((q.x - ax + 11.2) / 5.6), 0.0, 3.0);
          float lx = ax - 8.4 + 5.6 * lane;
          float shift = uTime * 6.5 * (lane < 1.5 ? 1.0 : -1.0) + lane * 7.0 + float(a) * 13.0;
          float k0 = floor((q.y - shift) / 17.0);
          float under = 0.0;
          for (int j = uZero - 1; j < 2; j++) {
            vec3 sd = hash33(vec3(k0 + float(j), lane, float(a) + 3.0));
            if (sd.x > 0.62) continue;
            vec2 d = abs(vec2(q.x - lx, q.y - ((k0 + float(j)) * 17.0 + shift + sd.y * 9.0))) - vec2(0.72, 2.05);
            under = max(under, 1.0 - smoothstep(-0.1, 0.75, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0)));
          }
          s.ao *= 1.0 - 0.78 * under;
          s.alb *= 1.0 - 0.45 * under;
        }
      }
    }
  } else if (h.m == 3) {
    float st = hash12(h.id.xy + h.id.zw);
    s.alb = (st < 0.6 ? vec3(0.26, 0.1, 0.065) : vec3(0.4, 0.34, 0.26)) * (0.7 + 0.6 * vnoise(vec2((p.x + p.z) * 4.0, p.y * 9.0)));
    if (n.y > 0.5) s.alb = vec3(0.08, 0.075, 0.07);
    // a steel door
    if (abs(n.z) > 0.5 && fract(p.x * 0.37 + 0.3) < 0.28 && fract(p.y * 0.3) < 0.8) s.alb *= 0.45;
  } else if (h.m == 4) {
    s.alb = vec3(0.2, 0.21, 0.22); s.metal = 1.0; s.F0 = vec3(0.45, 0.46, 0.47); s.rough = 0.42;
    s.alb *= 0.8 + 0.4 * step(0.5, fract(p.y / 0.11)); s.F0 *= 0.75 + 0.35 * step(0.5, fract(p.y / 0.11));
  } else if (h.m == 6 || h.m == 7) {
    // weathered staves bound by steel hoops, closer together at the bottom
    float ang = atan(n.z, n.x);
    float stave = floor(ang * 17.0);
    float hv = hash11(stave + 3.0);
    if (h.m == 6) {
      s.alb = mix(vec3(0.23, 0.12, 0.055), vec3(0.42, 0.27, 0.14), hv) * (0.65 + 0.7 * vnoise(vec2(ang * 40.0, p.y * 2.2)));
      s.alb *= 0.7 + 0.3 * smoothstep(0.0, 0.14, abs(fract(ang * 17.0) - 0.5) * -1.0 + 0.5);
      float yy = fract(p.y * 0.13);
      float roofY = p.y;
      float hoop = step(abs(fract(sqrt(max(fract(roofY / 9.0), 0.0)) * 9.0) - 0.5), 0.07);
      s.alb = mix(s.alb, vec3(0.045, 0.032, 0.028), hoop);
      s.rough = 0.75;
    } else {
      s.alb = mix(vec3(0.09, 0.075, 0.062), vec3(0.2, 0.15, 0.11), hv) * (0.7 + 0.6 * vnoise(vec2(ang * 30.0, p.y * 7.0)));
      s.rough = 0.65;
    }
  } else if (h.m == 8) {
    s.alb = vec3(0.04, 0.035, 0.032); s.rough = 0.45; s.F0 = vec3(0.12);
  } else if (h.m == 20) {
    // sun-chalked glass-fibre radomes, not showroom white
    s.alb = vec3(0.44, 0.445, 0.435) * (0.9 + 0.16 * vnoise(p.xy * 60.0)); s.rough = 0.52;
    s.alb *= 0.86 + 0.28 * fbm(vec2((p.x + p.z) * 7.0, p.y * 4.0), 4);
    {
      // round the edges of the casting
      float a0 = float(h.id.x) * 2.0944;
      vec3 fk = vec3(MF.x * cos(a0) - MF.z * sin(a0), 0.0, MF.x * sin(a0) + MF.z * cos(a0));
      vec3 rk = vec3(fk.z, 0.0, -fk.x);
      vec3 ck = vec3(ANT.x - MF.x * 0.36, ANT.y, ANT.z - MF.z * 0.36) + fk * 0.36;
      vec3 l3 = vec3(dot(p - ck, rk), p.y - ck.y, dot(p - ck, fk));
      vec3 e = max(abs(l3) - vec3(0.232, 0.41, 0.09) + 0.03, 0.0) * sign(l3);
      if (length(e) > 1e-4) { e = normalize(e); s.n = normalize(e.x * rk + e.y * vec3(0.0, 1.0, 0.0) + e.z * fk); }
      // cooling fins down the back of the active unit
      if (dot(h.n, fk) < -0.7 && abs(l3.x) < 0.19 && abs(l3.y) < 0.37) {
        float fin = abs(fract(l3.x / 0.024) - 0.5) * 2.0;
        s.n = normalize(h.n + rk * (fract(l3.x / 0.024) < 0.5 ? 1.0 : -1.0) * 0.9);
        s.alb = vec3(0.33, 0.34, 0.345) * (0.35 + 0.65 * smoothstep(0.1, 0.7, fin));
        s.metal = 0.4; s.F0 = vec3(0.3);
      }
      if (abs(l3.y) < 0.42 && abs(l3.x) < 0.236) {
        float edge = pxAt(h.t);
        // moulded end caps with their drip groove and screws
        float cap = smoothstep(0.355 - edge, 0.355 + edge, abs(l3.y));
        s.alb = mix(s.alb, vec3(0.2, 0.205, 0.215) * (0.85 + 0.3 * vnoise(l3.xz * 90.0)), cap);
        s.alb *= 1.0 - 0.75 * smoothstep(0.004 + edge, 0.0015, abs(abs(l3.y) - 0.355));
        float screw = length(vec2(abs(l3.x) - 0.17, abs(l3.y) - 0.384));
        s.alb = mix(s.alb, vec3(0.05), smoothstep(0.009 + edge, 0.007, screw));
        if (dot(h.n, fk) > 0.7) {
          // two shallow stiffening grooves, the gasket line, and the installer's label
          float g = abs(abs(l3.x) - 0.075);
          s.alb *= 1.0 - 0.26 * smoothstep(0.006 + edge, 0.002, g) * (1.0 - cap);
          s.alb *= 1.0 - 0.45 * smoothstep(0.003 + edge, 0.001, abs(abs(l3.x) - 0.208));
          vec2 lb = l3.xy - vec2(0.09, -0.265);
          if (abs(lb.x) < 0.055 && abs(lb.y) < 0.036) {
            s.alb = vec3(0.6, 0.59, 0.55);
            if (lb.y < 0.004 && lb.y > -0.027 && abs(lb.x) < 0.045) s.alb = mix(vec3(0.04), s.alb, mix(0.5, step(0.5, hash11(floor(lb.x * 520.0))), smoothstep(0.006, 0.0015, edge)));
            if (lb.y > 0.015 && lb.y < 0.027 && abs(lb.x) < 0.045) s.alb = vec3(0.12);
          }
        } else if (abs(dot(h.n, rk)) > 0.7) {
          s.alb *= 0.8;
          s.alb *= 1.0 - 0.6 * smoothstep(0.004 + edge, 0.0015, abs(l3.z - 0.03));
        }
      }
      // rain streaks and soot running down from the top cap
      s.alb *= 1.0 - 0.34 * smoothstep(0.5, 0.88, vnoise(vec2(l3.x * 70.0 + l3.z * 55.0 + float(h.id.x) * 7.0, l3.y * 3.0))) * smoothstep(0.42, -0.1, l3.y) * smoothstep(-0.42, 0.2, l3.y);
      s.alb *= mix(vec3(1.0), vec3(1.0, 0.93, 0.8), smoothstep(-0.05, -0.4, l3.y) * 0.7);
    }
  } else if (h.m == 21) {
    s.alb = vec3(0.3, 0.31, 0.32); s.metal = 1.0; s.F0 = vec3(0.45, 0.45, 0.46); s.rough = 0.45;
    s.F0 *= 0.8 + 0.35 * vnoise(p.xy * 30.0 + p.z * 20.0);
  } else if (h.m == 22) {
    float fin = 0.5 + 0.5 * cos((p.x + p.z) * 190.0);
    s.alb = vec3(0.31, 0.32, 0.325) * (0.45 + 0.55 * fin); s.rough = 0.48; s.metal = 0.35; s.F0 = vec3(0.3);
    // a flat lid and foot cast over the fins, with grime caught under the lid
    float lid = max(smoothstep(-0.53, -0.52, p.y - ANT.y) * step(p.y - ANT.y, -0.46), smoothstep(-0.86, -0.87, p.y - ANT.y) * step(-0.93, p.y - ANT.y));
    s.alb = mix(s.alb, vec3(0.27, 0.28, 0.29), lid);
    s.alb *= 0.8 + 0.35 * fbm(vec2((p.x - p.z) * 11.0, p.y * 5.0), 3);
  } else if (h.m == 23) {
    s.alb = vec3(0.015); s.rough = 0.35;
  } else if (h.m == 31) {
    // signal heads, yellow, one lens lit
    s.alb = vec3(0.45, 0.28, 0.008); s.rough = 0.45;
    if (abs(n.z) > 0.5) {
      float dx = abs(p.x - (X0 + CX)) - 10.9;
      float k = floor((5.39 - p.y) / 0.29);
      if (length(vec2(dx, 5.39 - p.y - (k + 0.5) * 0.29)) < 0.105) {
        float live = hash11(floor((p.z + 20.0) / 80.0) + 3.0) < 0.4 ? 0.0 : 2.0;
        vec3 lens = k < 0.5 ? vec3(1.0, 0.05, 0.02) : k < 1.5 ? vec3(1.0, 0.5, 0.02) : vec3(0.05, 0.9, 0.5);
        s.alb = lens * 0.04; s.emit = lens * (k == live ? 1.5 : 0.025);
      }
    }
  } else if (h.m == 30) {
    float part = h.id.w;
    vec3 c = gCar;
    vec3 ln = vec3(n.x, n.y, n.z * gCarDir);
    bool cabby = h.id.y < 0.6;
    vec3 paint = cabby ? vec3(0.82, 0.39, 0.003) * (0.9 + 0.2 * h.id.z) : h.id.z < 0.3 ? vec3(0.010, 0.010, 0.012) : h.id.z < 0.55 ? vec3(0.38, 0.40, 0.43) : h.id.z < 0.7 ? vec3(0.62, 0.61, 0.58) : h.id.z < 0.85 ? vec3(0.014, 0.03, 0.09) : vec3(0.16, 0.012, 0.01);
    float F = 0.04 + 0.96 * pow(1.0 - saturate(dot(n, -rd)), 5.0);
    vec3 env = envRefl(reflect(rd, n), p.y);
    s.alb = paint; s.rough = 0.24; s.F0 = vec3(0.045);
    s.emit = env * F * 0.5;
    s.ao = 0.5 + 0.5 * smoothstep(0.3, 1.0, c.y);
    float ex = abs(c.x);
    float aa = max(foot * 0.6, 0.003);
    if (part > 1.5 && part < 2.5) { s.alb = vec3(0.01); s.rough = 0.85; s.emit = vec3(0.0); }
    else if (part > 2.5 && part < 3.5) {
      vec2 wr = vec2(c.y - 0.335, abs(c.z) - 1.46);
      float spoke = step(0.35, abs(fract(atan(wr.x, wr.y) * 5.0 / 6.2832) - 0.5) * 2.0);
      float rr = length(wr);
      s.alb = vec3(0.3) * (rr > 0.06 && rr < 0.17 ? 0.25 + 0.75 * spoke : 1.0); s.metal = 1.0; s.F0 = s.alb * 1.4; s.rough = 0.32; s.emit = vec3(0.0);
    } else if (part > 3.5 && part < 4.5) {
      s.alb = vec3(0.05); s.rough = 0.4;
      if (ex < 0.27 && abs(c.y - 1.55) < 0.055) { s.alb = vec3(0.6, 0.55, 0.4); s.emit = vec3(0.55, 0.45, 0.22) * (0.8 + 0.2 * step(0.5, fract(c.x / 0.09))); }
    } else if (part > 4.5) {
      s.alb = cabby ? vec3(0.018) : paint * 0.6;
    } else {
      float lift = saturate((c.y - 0.95) / 0.5);
      float zf = 0.98 - 0.68 * lift, zr = -1.5 + 0.52 * lift;
      bool pane = part > 0.5 && c.y > 1.005 && c.y < 1.395 &&
        ((abs(ln.x) > 0.65 && c.z < zf - 0.09 && c.z > zr + 0.13 && abs(c.z + 0.22) > 0.045) || (abs(ln.x) <= 0.65 && abs(ln.z) > 0.28 && ex < 0.71 - 0.12 * lift));
      if (pane) {
        // glass: sky and street lie on it, seat backs dim behind
        float seat = abs(ln.z) > 0.28 ? smoothstep(0.01, -0.01, sdRRect(vec2(ex - 0.34, c.y - 1.08), vec2(0.17, 0.19), 0.08)) : 0.0;
        s.alb = vec3(0.0); s.glass = 1.0; s.rough = 0.04; s.ao = 1.0;
        s.emit = env * (0.13 + 0.87 * F) + vec3(0.016, 0.012, 0.01) * (1.0 - 0.85 * seat);
      } else {
        // shut lines, handles, rubbing strip, wipers
        float cut = 0.0;
        if (abs(ln.x) > 0.6 && c.y > 0.47 && c.y < 0.97) {
          cut = max(max(smoothstep(0.006 + aa, 0.0, abs(c.z - 0.9)), smoothstep(0.006 + aa, 0.0, abs(c.z + 0.2))), smoothstep(0.006 + aa, 0.0, abs(c.z + 1.1)));
          cut = max(cut, smoothstep(0.012 + aa, 0.0, abs(c.y - 0.85)) * max(step(abs(c.z + 0.02), 0.085), step(abs(c.z + 0.92), 0.085)));
          cut = max(cut, 0.6 * smoothstep(0.016 + aa, 0.0, abs(c.y - 0.64)));
        }
        if (ln.y > 0.7 && c.y < 1.03) {
          cut = max(cut, smoothstep(0.006 + aa, 0.0, abs(ex - 0.66)) * step(0.98, abs(c.z)));
          cut = max(cut, max(smoothstep(0.007 + aa, 0.0, abs(c.z - 1.01)), smoothstep(0.007 + aa, 0.0, abs(c.z + 1.58))));
          cut = max(cut, smoothstep(0.01 + aa, 0.0, abs(c.z - 1.075 - 0.09 * c.x)) * step(ex, 0.56));
        }
        s.alb *= 1.0 - 0.85 * cut; s.emit *= 1.0 - 0.85 * cut;
        if (c.y < 0.47) { s.alb = vec3(0.016); s.rough = 0.6; s.emit = env * F * 0.08; }
        if (c.z > 2.18 && abs(ln.z) > 0.4) {
          if (ex > 0.45 && ex < 0.8 && c.y > 0.64 && c.y < 0.79) { s.alb = vec3(0.3); s.rough = 0.08; s.emit = env * 0.35 + vec3(0.5, 0.46, 0.36) * smoothstep(0.08, 0.02, length(vec2(ex - 0.62, c.y - 0.715))); }
          else if (ex < 0.41 && c.y > 0.52 && c.y < 0.77) { s.alb = vec3(0.01) + vec3(0.22) * step(0.68, fract(c.y / 0.05)); s.emit *= 0.2; }
        } else if (c.z < -2.18 && abs(ln.z) > 0.4) {
          if (ex > 0.5 && ex < 0.84 && c.y > 0.7 && c.y < 0.88) { s.alb = vec3(0.12, 0.004, 0.003); s.emit = env * 0.18 + vec3(0.3, 0.008, 0.004); }
          else if (ex < 0.19 && c.y > 0.56 && c.y < 0.72) { s.alb = vec3(0.6, 0.58, 0.5) * (0.55 + 0.45 * step(0.45, fract(c.x * 19.0))); }
        }
        // the dark checker a cab wears along its flank
        if (cabby && abs(ln.x) > 0.6 && abs(c.y - 0.755) < 0.034 && abs(c.z) < 1.0) { float ck = step(0.5, fract(c.z / 0.09)); s.alb = mix(s.alb, vec3(0.012), c.y > 0.755 ? ck : 1.0 - ck); }
      }
    }
  }
  return s;
}

// ---------------------------------------------------------------- steam from roofs and gratings
const int NS = 4;
const vec4 STEAM[NS] = vec4[NS](vec4(-101.0, 0.0, 176.0, 1.0), vec4(-70.0, 22.0, 232.0, 0.8), vec4(-36.0, 24.0, 118.0, 0.7), vec4(-152.0, 20.0, 120.0, 0.9));
vec4 steam(vec3 ro, vec3 rd, float tmax) {
  vec4 acc = vec4(0.0);
  for (int k = uZero; k < NS; k++) {
    vec4 e = STEAM[k];
    vec2 b = iSphere(ro, rd, e.xyz + vec3(2.5, 6.0, -1.0), 8.5 * e.w);
    if (b.x > b.y || b.y < 0.0 || b.x > tmax) continue;
    float t = max(b.x, 0.0), dt = (min(b.y, tmax) - t) / 14.0;
    t += dt * hash12(gl_FragCoord.xy + float(k));
    for (int i = uZero; i < 14; i++) {
      vec3 q = ro + rd * t - e.xyz;
      float rise = q.y;
      vec3 c = q - vec3(rise * 0.42, 0.0, -rise * 0.18);
      float rad = (0.5 + rise * 0.3) * e.w;
      float d = 1.0 - length(c.xz) / max(rad, 0.2);
      if (d > 0.0 && rise > 0.0 && rise < 12.0 * e.w) {
        float nz = fbm3(q * 0.9 - vec3(uTime * 0.5, uTime * 1.5, 0.0), 3);
        float dens = smoothstep(0.35, 0.75, nz + d * 0.35 - 0.2) * d * (1.0 - rise / (12.0 * e.w)) * 1.5;
        float a = 1.0 - exp(-dens * dt * 1.4);
        float phase = 0.5 + 1.6 * pow(max(dot(rd, SUN), 0.0), 4.0);
        vec3 col = vec3(0.34, 0.38, 0.48) + vec3(1.0, 0.62, 0.34) * phase * (0.55 + 0.45 * saturate(nz * 2.0 - 0.6));
        acc.rgb += (1.0 - acc.a) * a * col;
        acc.a += (1.0 - acc.a) * a;
      }
      t += dt;
    }
  }
  return acc;
}

// ---------------------------------------------------------------- wavefronts of the downlink
vec3 shells(vec3 ro, vec3 rd, float tmax) {
  if (uWaveGain <= 0.0 || uFront <= 0.05) return vec3(0.0);
  vec3 col = vec3(0.0);
  vec3 axis = normalize(WIN - ANT);
  vec3 src = ANT + MF * 0.1;
  float camR = length(ro - src);
  bool close = camR < 3.4;
  // true wavelength beside the antenna; far out only every thirtieth crest is drawn
  float step_ = close ? 0.0857 : 2.6;
  int N = close ? 18 : 11;
  vec3 oc = ro - src;
  float b = dot(oc, rd);
  for (int k = uZero; k < N; k++) {
    float r = floor(uFront / step_) * step_ + fract(uFront / step_) * step_ - float(k) * step_;
    if (r <= 0.15) break;
    float disc = b * b - (dot(oc, oc) - r * r);
    if (disc <= 0.0) continue;
    float sq = sqrt(disc);
    float amp = 0.55 + 0.45 * hash11(floor((uFront - r) / step_ + 0.5) + 7.0);
    for (int j = uZero; j < 2; j++) {
      float t = -b + (j == 0 ? -sq : sq);
      if (t <= 0.05 || t >= tmax) continue;
      vec3 nn = (ro + rd * t - src) / r;
      float along = max(dot(nn, axis), 0.0);
      float ang = sqrt(max(2.0 - 2.0 * along, 0.0)) / 0.05;
      // a cap of the sphere: brightest near its rim, so it reads as a travelling front
      float beam = close ? 0.4 + 0.6 * pow(along, 4.0) : (0.22 + smoothstep(0.45, 0.95, ang)) * exp(-ang * ang * ang * ang);
      if (beam < 0.003) continue;
      float graze = abs(dot(nn, rd));
      float fade = close ? exp(-r * 0.8) * 1.3 : exp(-float(k) * 0.26);
      float shimmer = 0.8 + 0.4 * vnoise3(nn * 300.0 + vec3(uTime * 1.7));
      col += mix(WAVE, vec3(1.0, 0.85, 0.62), j == 0 ? 0.35 : 0.0) * amp * beam * fade * shimmer * (0.006 / (graze + 0.08)) * smoothstep(0.05, 1.5, t) * (close ? 22.0 : 7.0);
    }
  }
  return col * uWaveGain;
}

// ---------------------------------------------------------------- image
vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  Hit h;
  float lit = 1.0;
  vec3 o = ro, d = rd;
  float tmax = FAR;
  int mode = 0;
  for (int pass_ = uZero; pass_ < 2; pass_++) {
    Hit r = trace(o, d, tmax, mode);
    if (pass_ == 0) {
      h = r;
      if (h.m < 0) break;
      vec3 p = ro + rd * h.t;
      o = p + h.n * max(0.03, h.t * 2e-4);
      d = SUN;
      tmax = 2600.0;
      mode = 1;
      if (dot(h.n, SUN) <= 0.0) { lit = 0.0; break; }
    } else lit = r.m >= 0 ? 0.0 : 1.0;
  }

  vec3 col;
  float dist = FAR;
  if (h.m < 0) col = sky(rd);
  else {
    dist = h.t;
    vec3 p = ro + rd * h.t;
    vec3 key = vec3(lit);
    // beyond the coarse shadow reach, the low sun is already filtered by the haze
    Surf s = surface(h, ro, rd, key);
    vec3 n = s.n;
    vec3 V = -rd;
    vec3 E = SUNC * lit;
    col = brdf(n, V, SUN, s.alb, s.rough, s.F0, s.metal, E);
    // sky light from above, warm bounce from the lit city below
    float up = 0.5 + 0.5 * n.y;
    float canyon = h.m == 0 || h.m >= 30 ? 1.15 : mix(0.7, 1.0, smoothstep(2.0, 26.0, p.y));
    vec3 amb = mix(vec3(0.34, 0.23, 0.17), vec3(0.34, 0.46, 0.78), up) * 0.95;
    amb += vec3(1.0, 0.56, 0.26) * 0.55 * saturate(dot(n, vec3(0.35, 0.15, -0.92))) ;
    col += s.alb * (1.0 - s.metal) * amb * canyon * s.ao;
    col += envBRDF(s.F0, s.rough, saturate(dot(n, V))) * skyBase(reflect(rd, n)) * s.ao * (s.glass > 0.5 || h.m == 0 ? 0.0 : 0.85);
    col *= mix(1.0, s.ao, 0.4);
    col += s.emit;
    // water takes the sun as a broad path of glints
    if (h.m == 0 && waterAt(p.xz) > 0.5) {
      vec3 H = normalize(V + SUN);
      float spark = step(0.55, vnoise(p.xz * 1.7 + uTime * 2.0));
      col += SUNC * lit * pow(max(dot(n, H), 0.0), 900.0) * (1.5 + 6.0 * spark);
    }
    // rim of sunlight where the low sun grazes
    // aerial perspective
    float height = max((ro.y + p.y) * 0.5, 0.0);
    float dens = 1.0 / 9000.0 * exp(-height / 900.0);
    float f = 1.0 - exp(-max(h.t - 60.0, 0.0) * dens);
    col = mix(col, hazeCol(rd), f);
  }

  // the wave as it meets the wall and the glass
  if (uLanding > 0.0 && h.m == 1) {
    vec3 p = ro + rd * h.t;
    if (abs(p.z) < 0.3) {
      float r = length(p.xy - WIN.xy);
      float ring = pow(0.5 + 0.5 * cos(TAU * (length(p - ANT) - uFront) / 0.6), 6.0);
      col += WAVE * uLanding * ring * exp(-r * r * 0.35) * 0.35;
    }
  }

  // a few low clouds under the climbing lens
  if (ro.y > 1500.0) {
    float tc = (1500.0 - ro.y) / rd.y;
    if (rd.y < 0.0 && tc > 0.0 && tc < dist) {
      vec3 p = ro + rd * tc;
      float n = fbm(p.xz * 0.0016 + vec2(uTime * 0.01, 3.0), 6);
      float a = smoothstep(0.56, 0.78, n) * 0.75 * smoothstep(0.0, 250.0, ro.y - 1500.0);
      vec3 cc = mix(vec3(0.20, 0.20, 0.26), vec3(0.75, 0.50, 0.33), smoothstep(0.55, 0.85, fbm(p.xz * 0.0016 + vec2(uTime * 0.01, 3.0) + SUN.xz * 0.09, 6)) * -1.0 + 1.0);
      col = mix(col, cc, a);
    }
  }
  vec4 sm = steam(ro, rd, dist);
  col = col * (1.0 - sm.a) + sm.rgb;
  col += shells(ro, rd, dist);
  // the sun's veil across the lens side of the frame
  float sd = max(dot(rd, SUN), 0.0);
  col += vec3(1.0, 0.55, 0.22) * pow(sd, 12.0) * 0.12;
  return vec4(col, min(dist, FAR));
}
