// The processor die, units nanometres. y = 0 is the transistor floor, metal layers stack upward,
// copper pillar bumps stand on top. The surrounding glass dielectric is drawn clear.
uniform sampler2D tData;      // row 0 plaintext request, row 1 TLS record, row 2 AES round states
uniform float uPlainLen, uCipherLen;
uniform float uRound;         // AES round being displayed (0..9)
uniform float uRoundPulse;
uniform float uPlainHead;     // distance (nm) travelled by the plaintext stream
uniform float uCipherHead;    // distance (nm) travelled by the ciphertext stream
uniform vec3 uPath[10];       // camera corridor kept free of metal

const float LY0[13] = float[13](112.0, 142.0, 182.0, 227.0, 282.0, 346.0, 432.0, 552.0, 732.0, 1000.0, 1600.0, 2500.0, 4400.0);
const float LY1[13] = float[13](130.0, 168.0, 208.0, 260.0, 320.0, 398.0, 498.0, 660.0, 880.0, 1350.0, 2020.0, 3500.0, 5800.0);
const float LP[13] = float[13](28.0, 36.0, 36.0, 44.0, 48.0, 76.0, 80.0, 160.0, 160.0, 720.0, 720.0, 2800.0, 5600.0);
const float LW[13] = float[13](13.0, 17.0, 18.0, 21.0, 24.0, 38.0, 40.0, 78.0, 80.0, 340.0, 360.0, 1300.0, 2600.0);
const float LD[13] = float[13](0.8, 0.72, 0.7, 0.66, 0.62, 0.62, 0.6, 0.55, 0.55, 0.62, 0.66, 0.72, 0.74);

const float BUMPCELL = 40000.0;
const float CUTX = 1704.0;
const vec3 AMBER = vec3(1.0, 0.40, 0.07);
const vec3 IVORY = vec3(0.62, 0.78, 1.0);

float dataByte(int row, int i) { return floor(texelFetch(tData, ivec2(i, row), 0).r * 255.0 + 0.5); }

bool isBus(int i, float k) { return i == 4 && k > -4.5 && k < 3.5; }

bool inWell(vec3 p, float grow) { return p.x > 1340.0 - grow && p.x < 2600.0 + grow && p.z > -760.0 - grow && p.z < 360.0 + grow; }
bool inPlaza(vec3 p, float grow) { return abs(p.x) < 460.0 + grow && abs(p.z) < 460.0 + grow; }

float corridor(vec3 p) {
  float d = 1e9;
  for (int i = uZero; i < 9; i++) {
    vec3 a = uPath[i], ab = uPath[i + 1] - uPath[i];
    float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1.0), 0.0, 1.0);
    d = min(d, length(p - a - ab * h));
  }
  return d;
}

bool present(int i, float k, float seg, vec3 p) {
  if (isBus(i, k)) return abs(p.x) > 470.0;
  if (i <= 8) {
    float grow = float(i) * 34.0;
    if (inPlaza(p, grow) || inWell(p, grow)) return false;
  }
  if (corridor(p) < max(LP[i] * 1.1, 120.0) + (i > 10 ? 700.0 : 0.0)) return false;
  return hash12(vec2(k + float(i) * 127.1, seg + float(i) * 3.3)) < LD[i];
}

float hitLayer(int i, vec3 ro, vec3 rd, float tmax, out vec3 n, out float kOut) {
  n = vec3(0.0, 1.0, 0.0); kOut = 0.0;
  float ta = (LY0[i] - ro.y) / rd.y, tb = (LY1[i] - ro.y) / rd.y;
  float t0 = max(min(ta, tb), 0.0), t1 = min(max(ta, tb), tmax);
  if (t0 >= t1) return -1.0;
  bool ax = (i & 1) == 0;            // wires run along x
  float ou = ax ? ro.z : ro.x, du = ax ? rd.z : rd.x;
  float ov = ax ? ro.x : ro.z, dv = ax ? rd.x : rd.z;
  float P = LP[i], W = LW[i], LS = P * 23.0;
  float s = du >= 0.0 ? 1.0 : -1.0;
  float idu = s / max(abs(du), 1e-6);
  float k = floor((ou + du * t0) / P);
  for (int j = uZero; j < 5; j++) {
    float c = (k + 0.5) * P;
    float a = (c - 0.5 * W * s - ou) * idu;
    float b = (c + 0.5 * W * s - ou) * idu;
    if (a > t1) break;
    float te = max(a, t0), tx = min(b, t1);
    if (te < tx) {
      float off = hash11(k * 3.7 + float(i) * 11.0);
      float seg = floor((ov + dv * te) / LS + off);
      if (present(i, k, seg, ro + rd * te)) {
        n = a > t0 ? (ax ? vec3(0.0, 0.0, -s) : vec3(-s, 0.0, 0.0)) : vec3(0.0, rd.y < 0.0 ? 1.0 : -1.0, 0.0);
        kOut = k;
        return te;
      }
      float seg2 = floor((ov + dv * tx) / LS + off);
      if (seg2 != seg && present(i, k, seg2, ro + rd * tx)) {
        float vb = (max(seg, seg2) - off) * LS;
        float sv = dv >= 0.0 ? 1.0 : -1.0;
        n = ax ? vec3(-sv, 0.0, 0.0) : vec3(0.0, 0.0, -sv);
        kOut = k;
        return clamp((vb - ov) / (abs(dv) > 1e-6 ? dv : 1e-6), te, tx);
      }
    }
    k += s;
  }
  return -1.0;
}

// is there metal in layer i directly at this column? (for shadows and occlusion)
float coverAt(int i, vec3 p) {
  bool ax = (i & 1) == 0;
  float u = ax ? p.z : p.x, v = ax ? p.x : p.z;
  float P = LP[i];
  float k = floor(u / P);
  float f = abs(u - (k + 0.5) * P) - LW[i] * 0.5;
  if (f > 0.0) return 0.0;
  float seg = floor(v / (P * 23.0) + hash11(k * 3.7 + float(i) * 11.0));
  return present(i, k, seg, vec3(p.x, LY0[i], p.z)) ? 1.0 : 0.0;
}

vec3 envDie(vec3 d) {
  vec3 c = mix(vec3(0.004, 0.006, 0.010), vec3(0.05, 0.065, 0.095), saturate(d.y * 0.7 + 0.3));
  c += vec3(1.0, 0.82, 0.6) * 2.4 * pow(max(dot(d, normalize(vec3(-0.45, 0.78, 0.42))), 0.0), 20.0);
  c += vec3(0.42, 0.62, 1.0) * 1.2 * pow(max(dot(d, normalize(vec3(0.65, 0.38, -0.66))), 0.0), 14.0);
  c += vec3(0.5, 0.2, 0.55) * 0.25 * pow(max(dot(d, normalize(vec3(0.2, 0.5, 0.85))), 0.0), 7.0);
  return c;
}

vec3 layerF0(int i) {
  if (i == 0) return vec3(0.56, 0.60, 0.68);          // ruthenium / cobalt
  if (i == 1) return vec3(0.74, 0.66, 0.62);
  if (i >= 11) return vec3(0.86, 0.58, 0.40);
  return vec3(0.95, 0.62, 0.48);                      // copper
}

// the data riding the bus: returns emitted light at x for wire k
vec3 busLight(float x, float k) {
  int w = int(k + 4.0);
  float pitch = 84.0;
  bool out_ = x > 0.0;
  float head = out_ ? uCipherHead : uPlainHead;
  float s = head - (out_ ? x - 470.0 : x + 6000.0);
  if (s < 0.0) return vec3(0.0);
  int len = int(out_ ? uCipherLen : uPlainLen);
  int idx = int(floor(s / pitch)) % len;
  int byte_ = int(dataByte(out_ ? 1 : 0, idx));
  int bit = (byte_ >> (7 - w)) & 1;
  float f = fract(s / pitch);
  float shape = smoothstep(0.04, 0.4, f) * smoothstep(0.98, 0.6, f);
  vec3 col = out_ ? AMBER : IVORY;
  float front = out_ ? exp(-s * 0.004) * 1.5 : 0.0;
  return col * (float(bit) * shape * (out_ ? 2.6 : 1.5) + 0.05 * shape) * (1.0 + front * 0.6);
}

vec3 shadeMetal(int i, vec3 p, vec3 n, vec3 V, float k, float foot) {
  vec3 F0 = layerF0(i);
  float grain = vnoise3(p / max(LW[i] * 0.45, 7.0));
  float rough = 0.24 + 0.22 * grain;
  vec3 N = normalize(n + (vec3(vnoise3(p / max(LW[i] * 0.3, 5.0) + 3.0), vnoise3(p / max(LW[i] * 0.3, 5.0) + 11.0), vnoise3(p / max(LW[i] * 0.3, 5.0) + 23.0)) - 0.5) * 0.16);
  // rounded shoulders: bend the normal near the long edges
  bool ax = (i & 1) == 0;
  float u = ax ? p.z : p.x;
  float across = (u - (floor(u / LP[i]) + 0.5) * LP[i]) / (LW[i] * 0.5);
  if (n.y > 0.5) { float b = sign(across) * pow(abs(across), 7.0) * 0.9; N = normalize(N + (ax ? vec3(0.0, 0.0, b) : vec3(b, 0.0, 0.0))); }
  // tantalum nitride barrier liner on the flanks
  if (abs(n.y) < 0.5) { F0 *= 0.55; rough += 0.12; }
  float liner = smoothstep(0.82, 0.96, abs(across)) * step(0.5, n.y);
  F0 = mix(F0, F0 * vec3(0.42, 0.45, 0.55), liner);
  // shadows and occlusion from the layers above
  vec3 L1 = normalize(vec3(-0.45, 0.78, 0.42));
  float sh = 1.0, ao = 1.0;
  if (i < 12) {
    vec3 q = p + L1 * max((LY0[i + 1] - p.y) / L1.y, 0.0);
    sh *= 1.0 - 0.72 * coverAt(i + 1, q);
    ao *= 1.0 - 0.45 * coverAt(i + 1, p);
  }
  if (i < 10) {
    vec3 q = p + L1 * max((LY0[i + 3] - p.y) / L1.y, 0.0);
    sh *= 1.0 - 0.55 * coverAt(i + 3, q);
    ao *= 1.0 - 0.25 * coverAt(i + 2, p);
  }
  if (inPlaza(p, 0.0) || inWell(p, 0.0)) { sh = mix(sh, 1.0, 0.4); }
  vec3 col = brdf(N, V, L1, vec3(0.0), rough, F0, 1.0, vec3(1.0, 0.86, 0.66) * 3.2) * sh;
  col += brdf(N, V, normalize(vec3(0.65, 0.38, -0.66)), vec3(0.0), rough, F0, 1.0, vec3(0.42, 0.62, 1.0) * 2.0);
  col += envBRDF(F0, rough, saturate(dot(N, V))) * envDie(reflect(-V, N)) * ao * 1.1;
  col += F0 * 0.012;
  // light from the data stream washes over its neighbours
  if (i <= 6 && abs(p.z) < 420.0 && abs(p.x) > 440.0) {
    float kk = clamp(floor(p.z / 48.0), -4.0, 3.0);
    vec3 spill = busLight(p.x, kk);
    float d = length(vec2(max(abs(p.z) - 192.0, 0.0), p.y - 300.0));
    col += F0 * spill * 0.09 * exp(-d / 70.0);
  }
  if (isBus(i, k)) {
    float spine = n.y > 0.5 ? exp(-across * across * 2.6) : 0.4 * exp(-pow((p.y - 301.0) / 14.0, 2.0));
    col = col * 0.8 + busLight(p.x, k) * (0.18 + 1.25 * spine) * (0.8 + 0.4 * vnoise3(p / 7.0 + vec3(-uTime * 60.0, 0.0, 0.0)));
  }
  return col;
}

// average appearance of a layer too fine to resolve, tinted by thin-film colour per circuit block
vec3 layerFar(int i, vec3 p, vec3 V) {
  vec2 blk = floor(p.xz / 21000.0 + vec2(0.37, 0.61));
  vec2 sub = floor(p.xz / 5200.0);
  float h = hash12(blk + 7.0), h2 = hash12(sub + 3.0);
  vec3 irid = 0.55 + 0.45 * cos(TAU * (h + 0.18 * float(i) + dot(V, vec3(0.3, 0.2, -0.4)) + vec3(0.0, 0.33, 0.67)));
  vec3 F0 = mix(layerF0(i), layerF0(i) * irid * 1.7, 0.55) * (0.6 + 0.55 * h2);
  vec3 N = vec3(0.0, 1.0, 0.0);
  vec3 col = brdf(N, V, normalize(vec3(-0.45, 0.78, 0.42)), vec3(0.0), 0.36, F0, 1.0, vec3(1.0, 0.86, 0.66) * 2.6);
  col += envBRDF(F0, 0.36, saturate(V.y)) * envDie(reflect(-V, N));
  return col * (0.45 + 0.55 * float(i) / 12.0);
}

// ---------------------------------------------------------------- transistors (gate-all-around)
struct THit { float t; vec3 n; int m; };
void tbox(inout THit h, vec3 ro, vec3 inv, vec3 mn, vec3 mx, int m) {
  vec2 a = iBox(ro, inv, mn, mx);
  if (a.x < a.y && a.x > 0.0 && a.x < h.t) {
    vec3 p = ro + a.x / inv;
    vec3 c = 0.5 * (mn + mx), e = 0.5 * (mx - mn);
    vec3 lp = p - c;
    vec3 inner = clamp(lp, -(e - 1.2), e - 1.2);
    vec3 d = lp - inner;
    h.t = a.x; h.n = dot(d, d) > 1e-8 ? normalize(d) : boxNormal(p, mn, mx); h.m = m;
  }
}

THit transistors(vec3 ro, vec3 rd, float tmax) {
  THit h; h.t = tmax; h.m = -1; h.n = vec3(0.0, 1.0, 0.0);
  vec3 sd = rd + vec3(1e-7) * step(abs(rd), vec3(1e-7));
  vec3 inv = 1.0 / sd;
  // floor: shallow trench isolation
  if (rd.y < 0.0) { float t = -ro.y / rd.y; if (t > 0.0 && t < h.t) { h.t = t; h.m = 0; } }
  float ta = (112.0 - ro.y) * inv.y, tb = (0.0 - ro.y) * inv.y;
  float t0 = max(min(ta, tb), 0.0), t1 = min(max(ta, tb), h.t);
  if (t0 >= t1) return h;
  vec3 p = ro + rd * (t0 + 0.01);
  vec2 cs = vec2(48.0, 150.0);
  vec2 id = floor(p.xz / cs);
  vec2 stp = sign(sd.xz);
  vec2 tdelta = abs(cs * inv.xz);
  vec2 tnext = ((id + step(vec2(0.0), sd.xz)) * cs - ro.xz) * inv.xz;
  int N = uLive == 1 ? 26 : 56;
  for (int i = uZero; i < N; i++) {
    float x0 = id.x * cs.x, z0 = id.y * cs.y;
    float c = x0 + 24.0;
    bool well = inWell(vec3(c, 0.0, z0 + 75.0), 0.0);
    if (!(well && c < CUTX - 1.0)) {
      float gx0 = c - 8.0;
      bool cut = well && abs(c - CUTX) < 1.0;
      if (cut) gx0 = c;
      tbox(h, ro, inv, vec3(gx0, 0.0, z0 + 9.0), vec3(c + 8.0, 66.0, z0 + 141.0), 1);
      for (int s = uZero; s < 2; s++) {
        float zs = z0 + (s == 0 ? 42.0 : 108.0);
        for (int q = uZero; q < 3; q++) {
          float yc = 20.0 + 16.0 * float(q);
          tbox(h, ro, inv, vec3(cut ? c + 0.6 : x0, yc - 3.0, zs - 18.0), vec3(x0 + 48.0, yc + 3.0, zs + 18.0), 2);
        }
        float xm = x0 + 48.0;
        tbox(h, ro, inv, vec3(xm - 10.0, 12.0, zs - 22.0), vec3(xm + 10.0, 61.0, zs + 22.0), 3 + s);
        if (hash12(vec2(id.x, id.y * 2.0 + float(s))) > 0.3)
          tbox(h, ro, inv, vec3(xm - 6.0, 61.0, zs - 8.0), vec3(xm + 6.0, 112.0, zs + 8.0), 5);
      }
    }
    float te = min(tnext.x, tnext.y);
    if (te > min(h.t, t1)) break;
    if (tnext.x < tnext.y) { id.x += stp.x; tnext.x += tdelta.x; } else { id.y += stp.y; tnext.y += tdelta.y; }
  }
  return h;
}

vec3 shadeT(THit h, vec3 p, vec3 V) {
  vec3 n = h.n;
  vec3 F0 = vec3(0.04), alb = vec3(0.0); float rough = 0.4, metal = 0.0;
  vec3 emis = vec3(0.0);
  float atom = vnoise3(p / 2.4);
  if (h.m == 0) {
    alb = vec3(0.012, 0.022, 0.032) * (0.7 + 0.6 * vnoise(p.xz / 11.0)); rough = 0.2;
  } else if (h.m == 1) {
    F0 = vec3(0.62, 0.52, 0.36); metal = 1.0; rough = 0.36 + 0.2 * atom;
    // cross-section through a gate: three silicon sheets, each ringed by its oxide
    if (n.x < -0.8 && abs(p.x - CUTX) < 1.0) {
      float z = mod(p.z, 150.0);
      float zs = z < 75.0 ? 42.0 : 108.0;
      float d = 1e5;
      for (int q = uZero; q < 3; q++) d = min(d, sdRRect(vec2(z - zs, p.y - 20.0 - 16.0 * float(q)), vec2(18.0, 3.0), 2.4));
      vec2 lat = fract(vec2(z, p.y) / 1.35 + vec2(0.0, 0.5 * floor(z / 1.35))) - 0.5;
      float dots = smoothstep(0.36, 0.18, length(lat));
      if (d < 0.0) { metal = 0.0; alb = vec3(0.075, 0.09, 0.12) + vec3(0.17, 0.2, 0.25) * dots; rough = 0.34; F0 = vec3(0.18); emis = vec3(0.04, 0.065, 0.11) * dots * 0.5; }
      else if (d < 1.9) { metal = 0.0; alb = vec3(0.30, 0.37, 0.37) * (0.75 + 0.5 * vnoise3(p / 0.9)); rough = 0.36; F0 = vec3(0.09); emis = vec3(0.008, 0.026, 0.028); }
      else if (d < 4.2) { F0 = vec3(0.7, 0.64, 0.5); rough = 0.3; }
      else { F0 = vec3(0.42, 0.38, 0.34) * (0.7 + 0.6 * step(0.62, vnoise(vec2(z, p.y) / 5.0))); rough = 0.4; }
      n = normalize(n + (vec3(0.0, atom, vnoise3(p / 2.4 + 9.0)) - vec3(0.0, 0.5, 0.5)) * 0.12);
    }
  } else if (h.m == 2) {
    alb = vec3(0.05, 0.085, 0.15); F0 = vec3(0.2, 0.22, 0.27); rough = 0.26;
    emis = vec3(0.006, 0.014, 0.03);
  } else if (h.m == 3 || h.m == 4) {
    // epitaxial source / drain crystals
    alb = h.m == 3 ? vec3(0.09, 0.035, 0.11) : vec3(0.025, 0.08, 0.09);
    F0 = vec3(0.12); rough = 0.3;
    vec3 facet = floor(p / 7.0);
    n = normalize(n + (hash33(facet) - 0.5) * 0.35);
  } else {
    F0 = vec3(0.66, 0.66, 0.68); metal = 1.0; rough = 0.3 + 0.2 * atom;
  }
  n = normalize(n + (vec3(atom, vnoise3(p / 2.4 + 5.0), vnoise3(p / 2.4 + 13.0)) - 0.5) * 0.08);
  float ao = 0.3 + 0.7 * smoothstep(0.0, 60.0, p.y);
  if (abs(n.x) > 0.8 && abs(p.x - CUTX) < 1.0) ao = 1.0;
  float open_ = inWell(p, 0.0) && p.x < CUTX + 4.0 ? 1.0 : (inPlaza(p, 0.0) ? 0.75 : 0.35);
  vec3 L1 = normalize(vec3(-0.62, 0.7, 0.35));
  vec3 col = brdf(n, V, L1, alb, rough, F0, metal, vec3(1.0, 0.86, 0.66) * 3.0) * open_;
  col += brdf(n, V, normalize(vec3(-0.6, 0.15, -0.78)), alb, rough, F0, metal, vec3(0.42, 0.62, 1.0) * 1.8) * open_;
  col += envBRDF(F0, rough, saturate(dot(n, V))) * envDie(reflect(-V, n)) * ao;
  col += alb * vec3(0.12, 0.14, 0.2) * ao;
  col += emis;
  return col;
}

// ---------------------------------------------------------------- the AES round registers
void registers(inout float best, out vec3 colOut, vec3 ro, vec3 rd, vec3 V) {
  colOut = vec3(0.0);
  vec3 sd = rd + vec3(1e-7) * step(abs(rd), vec3(1e-7));
  vec3 inv = 1.0 / sd;
  vec2 bb = iBox(ro, inv, vec3(-420.0, 112.0, -420.0), vec3(420.0, 196.0, 420.0));
  if (bb.x >= bb.y || bb.y < 0.0 || bb.x > best) return;
  for (int a = uZero; a < 16; a++) {
    int r = a % 4, c = a / 4;
    vec3 ctr = vec3((float(c) - 1.5) * 205.0, 150.0, (float(r) - 1.5) * 205.0);
    vec3 mn = ctr - vec3(86.0, 36.0, 86.0), mx = ctr + vec3(86.0, 24.0, 86.0);
    vec2 h = iBox(ro, inv, mn, mx);
    if (!(h.x < h.y && h.x > 0.0 && h.x < best)) continue;
    best = h.x;
    vec3 p = ro + rd * h.x;
    vec3 n = boxNormal(p, mn, mx);
    vec3 F0 = vec3(0.3, 0.33, 0.4), alb = vec3(0.006, 0.008, 0.012); float rough = 0.3, metal = 0.0;
    vec3 emis = vec3(0.0);
    int byte_ = int(dataByte(2, int(uRound) * 16 + a));
    vec2 q = p.xz - ctr.xz;
    if (n.y > 0.5) {
      // fine standard-cell rows etched into the block
      float rows = smoothstep(0.32, 0.4, abs(fract(q.y / 11.0) - 0.5));
      F0 = mix(vec3(0.12, 0.14, 0.18), vec3(0.55, 0.4, 0.3), rows * step(0.5, hash12(floor(vec2(q.x / 23.0, q.y / 11.0)))));
      metal = 0.6;
      // eight bit cells, most significant first
      vec2 g = vec2((q.x + 72.0) / 36.0, (q.y + 62.0) / 62.0);
      vec2 cell = floor(g);
      if (cell.x >= 0.0 && cell.x < 4.0 && cell.y >= 0.0 && cell.y < 2.0) {
        vec2 f = (fract(g) - 0.5) * vec2(36.0, 62.0);
        float d = sdRRect(f, vec2(12.0, 24.0), 5.0);
        int bit = (byte_ >> (7 - int(cell.x + 4.0 * cell.y))) & 1;
        if (d < 0.0) {
          F0 = vec3(0.9, 0.62, 0.45); metal = 1.0; rough = 0.28;
          emis = AMBER * float(bit) * (3.2 + 3.5 * uRoundPulse) * (0.7 + 0.3 * smoothstep(0.0, -8.0, d));
        }
        emis += AMBER * float(bit) * exp(-max(d, 0.0) / 6.0) * 0.25;
      }
    } else {
      F0 = vec3(0.5, 0.36, 0.28); metal = 1.0;
      F0 *= 0.25 + 0.75 * step(0.55, fract(p.y / 14.0));
      emis = AMBER * 0.04;
    }
    vec3 col = brdf(n, V, normalize(vec3(-0.45, 0.78, 0.42)), alb, rough, F0, metal, vec3(1.0, 0.86, 0.66) * 2.2);
    col += envBRDF(F0, rough, saturate(dot(n, V))) * envDie(reflect(-V, n));
    colOut = col + emis;
  }
}

// ---------------------------------------------------------------- copper pillar bumps
void bumps(inout float best, inout vec3 colOut, vec3 ro, vec3 rd, vec3 V) {
  float ta = (6800.0 - ro.y) / rd.y, tb = (31000.0 - ro.y) / rd.y;
  float t0 = max(min(ta, tb), 0.0), t1 = min(max(ta, tb), best);
  if (t0 >= t1) return;
  vec3 sd = rd + vec3(1e-7) * step(abs(rd), vec3(1e-7));
  vec3 p0 = ro + rd * (t0 + 1.0);
  vec2 id = floor(p0.xz / BUMPCELL);
  vec2 stp = sign(sd.xz);
  vec2 tdelta = abs(BUMPCELL / sd.xz);
  vec2 tnext = ((id + step(vec2(0.0), sd.xz)) * BUMPCELL - ro.xz) / sd.xz;
  for (int i = uZero; i < 9; i++) {
    vec2 c = (id + 0.5) * BUMPCELL;
    float tHit = 1e12; vec3 n = vec3(0.0); int mat_ = 0;
    // under-bump pad and pillar
    for (int s = uZero; s < 2; s++) {
      float R = s == 0 ? 13200.0 : 10400.0;
      float y0 = s == 0 ? 6800.0 : 7600.0, y1 = s == 0 ? 7600.0 : 23000.0;
      vec2 h = iCylY(ro, rd, c, R);
      if (h.x < h.y) {
        float t = h.x; float y = ro.y + rd.y * t;
        if (t > 0.0 && y > y0 && y < y1 && t < tHit) { tHit = t; vec3 q = ro + rd * t; n = normalize(vec3(q.x - c.x, 0.0, q.z - c.y)); mat_ = s + 1; }
        float tc = ((rd.y < 0.0 ? y1 : y0) - ro.y) / rd.y;
        if (tc > h.x && tc < h.y && tc > 0.0 && tc < tHit) { tHit = tc; n = vec3(0.0, rd.y < 0.0 ? 1.0 : -1.0, 0.0); mat_ = s + 1; }
      }
    }
    // solder cap
    vec2 h = iSphere(ro, rd, vec3(c.x, 23400.0, c.y), 10900.0);
    if (h.x < h.y && h.x > 0.0 && h.x < tHit && ro.y + rd.y * h.x > 22600.0) { tHit = h.x; n = normalize(ro + rd * h.x - vec3(c.x, 23400.0, c.y)); mat_ = 3; }
    if (tHit < best) {
      best = tHit;
      vec3 p = ro + rd * tHit;
      vec3 F0 = mat_ == 3 ? vec3(0.84, 0.82, 0.78) : (mat_ == 2 ? vec3(0.93, 0.6, 0.46) : vec3(0.78, 0.62, 0.4));
      float g = fbm3(p / 1400.0, 3);
      float rough = mat_ == 3 ? 0.36 + 0.3 * g * g : 0.34 + 0.2 * g;
      n = normalize(n + (vec3(vnoise3(p / 900.0), vnoise3(p / 900.0 + 7.0), vnoise3(p / 900.0 + 13.0)) - 0.5) * (mat_ == 3 ? 0.18 : 0.12));
      if (mat_ == 2) n = normalize(n + vec3(0.0, 0.05 * sin(p.y / 230.0), 0.0));
      float ao = 0.35 + 0.65 * smoothstep(7000.0, 22000.0, p.y);
      vec3 col = brdf(n, V, normalize(vec3(-0.45, 0.78, 0.42)), vec3(0.0), rough, F0, 1.0, vec3(1.0, 0.86, 0.66) * 3.0);
      col += brdf(n, V, normalize(vec3(0.65, 0.38, -0.66)), vec3(0.0), rough, F0, 1.0, vec3(0.42, 0.62, 1.0) * 2.0);
      col += envBRDF(F0, rough, saturate(dot(n, V))) * envDie(reflect(-V, n));
      col += F0 * (0.035 + 0.05 * saturate(n.y)) * vec3(0.8, 0.85, 1.0);
      colOut = col * ao;
      return;
    }
    float te = min(tnext.x, tnext.y);
    if (te > t1) break;
    if (tnext.x < tnext.y) { id.x += stp.x; tnext.x += tdelta.x; } else { id.y += stp.y; tnext.y += tdelta.y; }
  }
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  vec3 V = -rd;
  vec3 acc = vec3(0.0);
  float tr = 1.0;
  float solidT = 3.0e6;
  vec3 solidCol = envDie(rd) * 0.35;

  bumps(solidT, solidCol, ro, rd, V);

  vec3 regCol; float regT = solidT;
  registers(regT, regCol, ro, rd, V);
  if (regT < solidT) { solidT = regT; solidCol = regCol; }

  // metal layers, nearest first
  float jit = hash13(vec3(gl_FragCoord.xy, uJitter.x * 91.0 + 7.0));
  float depthT = -1.0;
  bool hitMetal = false;
  for (int j = uZero; j < 13; j++) {
    int i = rd.y < 0.0 ? 12 - j : j;
    float ta = (LY0[i] - ro.y) / rd.y, tb = (LY1[i] - ro.y) / rd.y;
    float t0 = max(min(ta, tb), 0.0), t1 = max(ta, tb);
    if (t1 <= 0.0 || t0 >= solidT) continue;
    float foot = pxAt(t0) / max(abs(rd.y), 0.2);
    if (foot > LP[i] * (0.55 + 0.7 * jit)) {
      vec3 p = ro + rd * t0;
      bool open_ = i <= 8 && (inPlaza(p, float(i) * 34.0) || inWell(p, float(i) * 34.0));
      float cov = open_ ? 0.0 : LD[i] * LW[i] / LP[i] * 1.15;
      acc += tr * cov * layerFar(i, p, V);
      if (depthT < 0.0 && cov > 0.4) depthT = t0;
      tr *= 1.0 - cov;
    } else {
      vec3 n; float k;
      float t = hitLayer(i, ro, rd, solidT, n, k);
      if (t > 0.0) {
        vec3 p = ro + rd * t;
        vec3 c = shadeMetal(i, p, n, V, k, pxAt(t));
        acc += tr * c;
        if (depthT < 0.0) depthT = t;
        solidT = t; tr = 0.0; hitMetal = true;
        break;
      }
    }
    if (tr < 0.02) break;
  }

  // transistor floor
  if (tr > 0.02 && rd.y < 0.0) {
    float tEnter = max((112.0 - ro.y) / rd.y, 0.0);
    if (tEnter < solidT) {
      if (pxAt(tEnter) < 16.0) {
        THit h = transistors(ro, rd, solidT);
        if (h.m >= 0) {
          vec3 p = ro + rd * h.t;
          acc += tr * shadeT(h, p, V);
          if (depthT < 0.0) depthT = h.t;
          solidT = h.t; tr = 0.0;
        }
      } else {
        vec3 p = ro + rd * tEnter;
        vec2 blk = floor(p.xz / 21000.0 + vec2(0.37, 0.61));
        vec3 c = mix(vec3(0.02, 0.03, 0.055), vec3(0.07, 0.045, 0.08), hash12(blk)) * (0.7 + 0.6 * hash12(floor(p.xz / 1900.0)));
        acc += tr * (c + envDie(reflect(rd, vec3(0.0, 1.0, 0.0))) * 0.06);
        if (depthT < 0.0) depthT = tEnter;
        tr = 0.0;
      }
    }
  }
  if (tr > 0.0) { acc += tr * solidCol; if (depthT < 0.0) depthT = solidT; }

  // soft halo of the data stream in the surrounding dielectric
  {
    float t = (301.0 - ro.y) / rd.y;
    if (abs(rd.y) > 1e-3 && t > 0.0 && t < solidT + 40.0) {
      vec3 p = ro + rd * t;
      if (abs(p.x) > 470.0 && abs(p.x) < 9000.0 && abs(p.z) < 330.0) {
        float k = clamp(floor(p.z / 48.0), -4.0, 3.0);
        vec3 g = busLight(p.x, k) * 0.5 + busLight(p.x + 40.0, k) * 0.25 + busLight(p.x - 40.0, k) * 0.25;
        acc += g * 0.07 * exp(-max(abs(p.z) - 192.0, 0.0) / 50.0);
      }
    }
  }
  // dielectric haze gives the layers depth
  float d = depthT < 0.0 ? solidT : depthT;
  float fog = 1.0 - exp(-max(d - uFocus * 0.7, 0.0) / (uFocus * 5.5));
  acc = mix(acc, vec3(0.006, 0.01, 0.019) + envDie(rd) * 0.12, fog);
  return vec4(acc, d);
}
