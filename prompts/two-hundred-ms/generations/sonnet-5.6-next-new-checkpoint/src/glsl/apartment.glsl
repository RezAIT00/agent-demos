// The author's apartment. Units metres. The origin is the centre of the phone's screen as it lies on the
// table; +z runs toward the window, +y up. The author sits on the -z side, facing the light.
uniform mat3 uPhoneM;      // columns: screen right, screen up, screen normal
uniform vec3 uPhoneP;      // centre of the screen's surface
uniform vec3 uHandOff;     // how far the right hand still is from its grip
uniform float uGrip;       // 0 relaxed, 1 holding the phone
uniform vec3 uWristR, uElbowR;
uniform float uScan;       // panel rows with z_s < uScan show the new frame (micrometres)
uniform sampler2D uUI;     // R old count, G new count, B notification card, A its heart
uniform sampler2D uUI2;    // R notification count

const vec3 SUN = vec3(-0.3547, 0.1430, 0.9239);
const vec3 SUNE = vec3(1.0, 0.55, 0.23) * 21.0;
const vec3 WMN = vec3(-0.83, -0.036, 0.50);   // window opening, lower corner
const vec3 WMX = vec3(0.73, 1.924, 0.72);
const vec2 WC = vec2(-0.05, 0.944);
const float ZG = 0.70;                        // plane of the glass
const float FLOOR = -0.756;
const float TABLE = -0.0083;
const vec3 CUP = vec3(0.175, TABLE, 0.095);

// ---------------------------------------------------------------- the view through the window
vec3 skyOut(vec3 rd) {
  float y = max(rd.y, 0.0);
  float sd = max(dot(rd, SUN), 0.0);
  vec3 c = mix(vec3(0.60, 0.62, 0.68), vec3(0.095, 0.215, 0.50), pow(y, 0.40));
  c += vec3(1.0, 0.52, 0.20) * pow(sd, 4.0) * 0.75;
  c += vec3(0.95, 0.60, 0.38) * exp(-y * 11.0) * 0.4;
  c += vec3(1.0, 0.6, 0.28) * pow(sd, 900.0) * 20.0;
  return c;
}
vec3 outside(vec3 rd) {
  if (rd.z < 0.02) return vec3(0.12, 0.08, 0.06);
  float az = rd.x / rd.z, el = rd.y / rd.z;
  float bay = floor(az * 7.0 + floor(az * 3.0) * 0.4);
  float skyline = -0.035 + 0.14 * hash11(bay + 5.0) * hash11(floor(az * 2.3) + 2.0);
  if (el < skyline) {
    vec3 wall = mix(vec3(0.06, 0.035, 0.035), vec3(0.16, 0.085, 0.06), hash11(bay * 3.1));
    float win = step(0.45, abs(fract(az * 55.0) - 0.5) * 2.0) * step(0.4, abs(fract(el * 60.0) - 0.5) * 2.0);
    wall = mix(wall, wall * 0.35 + vec3(0.5, 0.28, 0.1) * step(0.85, hash12(floor(vec2(az * 55.0, el * 60.0)))), win);
    return mix(wall, vec3(0.75, 0.48, 0.3), saturate(0.25 + (el - skyline + 0.25) * 0.7));
  }
  return skyOut(rd);
}

float rectIn(vec2 q, vec2 mn, vec2 mx, float w) {
  return smoothstep(mn.x - w, mn.x + w, q.x) * (1.0 - smoothstep(mx.x - w, mx.x + w, q.x)) * smoothstep(mn.y - w, mn.y + w, q.y) * (1.0 - smoothstep(mx.y - w, mx.y + w, q.y));
}
// how much of the sun's disc reaches p through the window and its glazing bars
float sunWindow(vec3 p) {
  if (p.z > ZG) return 1.0;
  float s1 = max((WMN.z - p.z) / SUN.z, 0.0), s2 = max((WMX.z - p.z) / SUN.z, 0.0), sg = max((ZG - p.z) / SUN.z, 0.0);
  float w = 0.0025 + sg * 0.0055;
  float v = rectIn((p + SUN * s1).xy, WMN.xy, WMX.xy, w) * rectIn((p + SUN * s2).xy, WMN.xy, WMX.xy, w);
  vec2 g = (p + SUN * sg).xy;
  v *= rectIn(g, WMN.xy + 0.075, WMX.xy - 0.075, w);
  v *= smoothstep(0.032 - w, 0.032 + w, abs(g.y - WC.y)) * smoothstep(0.016 - w, 0.016 + w, abs(g.x - WC.x));
  return v;
}

// what a glossy surface inside the room reflects
vec3 roomEnv(vec3 p, vec3 d, float rough) {
  vec3 c = mix(vec3(0.075, 0.045, 0.028), vec3(0.20, 0.15, 0.11), saturate(d.y * 0.8 + 0.5));
  if (d.z > 0.05) {
    float t = (ZG - p.z) / d.z;
    vec2 q = (p + d * t).xy;
    float w = 0.01 + rough * t * 0.8;
    float in_ = rectIn(q, WMN.xy + 0.075, WMX.xy - 0.075, w);
    in_ *= smoothstep(0.032 - w, 0.032 + w, abs(q.y - WC.y)) * smoothstep(0.016 - w, 0.016 + w, abs(q.x - WC.x)) * 0.6 + 0.4;
    vec3 o = outside(d);
    c = mix(c, min(o, vec3(6.0)) * 1.1, in_);
  }
  // a warm patch of wall where the sun lands
  c += vec3(0.5, 0.25, 0.09) * pow(max(dot(d, normalize(vec3(0.7, 0.1, -0.7))), 0.0), 24.0);
  return c;
}

// ---------------------------------------------------------------- shapes
float sdCone2(vec3 p, vec3 a, vec3 b, float ra, float rb) { return sdTaper(p, a, b, ra, rb); }

float phoneSDF(vec3 p, out vec3 l) {
  l = transpose(uPhoneM) * (p - uPhoneP);
  vec3 q = l - vec3(0.0, 0.0, -0.004);
  // a rounded slab: generous corners in plan, a small bevel on the edges
  float r = sdRRect(q.xy, vec2(0.03575, 0.075), 0.0105);
  vec2 w = vec2(r + 0.0016, abs(q.z) - 0.004 + 0.0016);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.0016;
}

float mugSDF(vec3 p) {
  vec3 q = p - CUP;
  float rr = 0.0415 + 0.0022 * smoothstep(0.03, 0.097, q.y);
  float rad = length(q.xz);
  float shell = max(abs(rad - rr + 0.0022) - 0.0022, abs(q.y - 0.049) - 0.048) - 0.0008;
  float base = max(rad - rr + 0.001, abs(q.y - 0.006) - 0.005) - 0.001;
  float d = min(shell, base);
  // handle
  vec3 h = q - vec3(rr + 0.004, 0.05, 0.0);
  float ring = length(vec2(length(h.xy * vec2(1.0, 0.82)) - 0.023, h.z)) - 0.0052;
  d = smin(d, max(ring, -(rad - rr + 0.002)), 0.004);
  return d;
}

// one digit: three bones, swollen joints, folds of skin across them, and its nail
float digit(vec3 p, vec3 a, vec3 b, vec3 c, vec3 d, float r, vec3 up, inout float nail) {
  float x = sdTaper(p, a, b, r * 1.06, r * 0.90);
  x = smin(x, sdTaper(p, b, c, r * 0.89, r * 0.77), 0.0022);
  x = smin(x, sdTaper(p, c, d, r * 0.77, r * 0.66), 0.0018);
  x = smin(x, length(p - b) - r * 1.0, 0.0034);
  x = smin(x, length(p - c) - r * 0.84, 0.0028);
  vec3 ax = normalize(c - a);
  float s1 = dot(p - b, ax), s2 = dot(p - c, ax);
  x += 0.00011 * (exp(-s1 * s1 * 70000.0) * (0.5 + 0.5 * cos(s1 * 1900.0)) + 0.6 * exp(-s2 * s2 * 110000.0) * (0.5 + 0.5 * cos(s2 * 2300.0)));
  // the nail, set into the back of the last bone
  vec3 al = normalize(d - c);
  vec3 nd = normalize(up - al * dot(up, al));
  vec3 q = p - (mix(c, d, 0.66) + nd * r * 0.55);
  nail = min(nail, sdEllipsoid(vec3(dot(q, cross(nd, al)), dot(q, al), dot(q, nd)), vec3(r * 0.57, r * 0.78, r * 0.23)));
  return x;
}

// the right hand, in the phone's own frame: it comes over the lower end, thumb down the left edge,
// fingers down the right, and lifts. Returns (skin, nails).
const vec3 MCP[4] = vec3[4](vec3(0.012, -0.090, 0.033), vec3(0.031, -0.093, 0.036), vec3(0.049, -0.099, 0.033), vec3(0.064, -0.108, 0.026));
const vec3 PIPG[4] = vec3[4](vec3(0.037, -0.062, 0.030), vec3(0.056, -0.068, 0.028), vec3(0.069, -0.079, 0.023), vec3(0.078, -0.094, 0.017));
const vec3 DIPG[4] = vec3[4](vec3(0.047, -0.047, 0.016), vec3(0.056, -0.058, 0.012), vec3(0.063, -0.070, 0.009), vec3(0.072, -0.087, 0.007));
const vec3 TIPG[4] = vec3[4](vec3(0.0420, -0.0395, 0.0012), vec3(0.0438, -0.0535, -0.0018), vec3(0.0475, -0.0675, -0.0020), vec3(0.0575, -0.0845, 0.0000));
const vec3 PIPO[4] = vec3[4](vec3(0.038, -0.060, 0.036), vec3(0.059, -0.066, 0.036), vec3(0.073, -0.077, 0.031), vec3(0.083, -0.093, 0.023));
const vec3 DIPO[4] = vec3[4](vec3(0.056, -0.042, 0.029), vec3(0.073, -0.051, 0.028), vec3(0.083, -0.065, 0.023), vec3(0.092, -0.085, 0.016));
const vec3 TIPO[4] = vec3[4](vec3(0.064, -0.027, 0.017), vec3(0.082, -0.038, 0.015), vec3(0.091, -0.055, 0.012), vec3(0.098, -0.078, 0.008));
const float FRAD[4] = float[4](0.0099, 0.0103, 0.0097, 0.0086);
const vec3 CARP[4] = vec3[4](vec3(0.062, -0.150, 0.022), vec3(0.073, -0.149, 0.025), vec3(0.083, -0.151, 0.022), vec3(0.091, -0.155, 0.016));

vec2 handR(vec3 p) {
  vec3 l = transpose(uPhoneM) * (p - uHandOff - uPhoneP);
  float bound = length(l - vec3(0.02, -0.098, 0.016)) - 0.135;
  if (bound > 0.02) return vec2(bound, 1e5);
  float k = uGrip;
  float nail = 1e5;
  // heel of the hand and the pad under the knuckles
  float d = sdTaper(l, vec3(0.070, -0.148, 0.015), vec3(0.036, -0.104, 0.022), 0.0225, 0.0145);
  for (int i = uZero; i < 4; i++) {
    // metacarpal: the ridge it makes across the back of the hand
    d = smin(d, sdTaper(l, CARP[i], MCP[i], 0.0148, FRAD[i] * 1.04), 0.0075);
    vec3 tip = mix(TIPO[i], TIPG[i], k);
    // skip the finger when the ray is nowhere near it
    float reach = length(l - 0.5 * (MCP[i] + tip) - vec3(0.004, 0.0, 0.01)) - 0.063;
    if (reach > min(d, nail) + 0.004) continue;
    float f = digit(l, MCP[i], mix(PIPO[i], PIPG[i], k), mix(DIPO[i], DIPG[i], k), tip, FRAD[i], vec3(0.5, 0.0, 0.87), nail);
    d = smin(d, f, 0.0028);
  }
  // thumb, its ball, and the web of skin to the first finger
  vec3 cmc = vec3(0.054, -0.143, 0.014), mp = vec3(0.006, -0.121, 0.019);
  d = smin(d, sdTaper(l, cmc, mp, 0.0192, 0.0130), 0.009);
  d = smin(d, sdTaper(l, mp, MCP[0] + vec3(0.004, -0.012, -0.004), 0.0072, 0.0092), 0.011);
  vec3 ip = mix(vec3(-0.043, -0.099, 0.022), vec3(-0.031, -0.093, 0.0125), k);
  vec3 tt = mix(vec3(-0.063, -0.073, 0.013), vec3(-0.0455, -0.0665, 0.0016), k);
  d = smin(d, digit(l, mix(cmc, mp, 0.45), mp, ip, tt, 0.0122, vec3(-0.4, 0.0, 0.92), nail), 0.0045);
  // wrist, running into the sleeve
  d = smin(d, sdTaper(p, uHandOff + uPhoneP + uPhoneM * vec3(0.070, -0.147, 0.019), uWristR, 0.0255, 0.0285), 0.014);
  return vec2(d, nail);
}

// the left hand, resting by the notebook. Returns (skin, nails).
vec2 handL(vec3 p) {
  vec3 l = p - vec3(0.215, TABLE + 0.016, -0.205);
  float bound = length(l) - 0.14;
  if (bound > 0.02) return vec2(bound, 1e5);
  float nail = 1e5;
  float d = sdEllipsoid(l - vec3(0.004, 0.001, -0.030), vec3(0.039, 0.0148, 0.040));
  for (int i = uZero; i < 4; i++) {
    float x = -0.03 + 0.02 * float(i);
    float shorter = i == 3 ? 0.010 : (i == 0 ? 0.004 : (i == 2 ? 0.002 : 0.0));
    vec3 a = vec3(x, 0.006, -0.010);
    d = smin(d, sdTaper(l, vec3(x * 0.55 + 0.006, 0.004, -0.058), a, 0.0135, 0.0102), 0.0075);
    d = smin(d, digit(l, a, vec3(x * 1.10, 0.0135, 0.023 - shorter * 0.4), vec3(x * 1.19, 0.0015, 0.043 - shorter * 0.8),
                      vec3(x * 1.25, -0.0062, 0.059 - shorter), 0.0094 - 0.0004 * abs(float(i) - 1.0), vec3(0.0, 1.0, 0.1), nail), 0.0026);
  }
  vec3 mp = vec3(-0.047, 0.001, -0.026);
  d = smin(d, sdTaper(l, vec3(-0.018, 0.0, -0.062), mp, 0.0185, 0.0125), 0.009);
  d = smin(d, digit(l, vec3(-0.032, 0.0, -0.045), mp, vec3(-0.059, -0.0045, -0.001), vec3(-0.059, -0.0076, 0.023), 0.0112, vec3(-0.5, 0.87, 0.0), nail), 0.006);
  d = smin(d, sdTaper(l, vec3(0.010, 0.002, -0.060), vec3(0.05, 0.016, -0.115), 0.0235, 0.028), 0.016);
  return vec2(d, nail);
}

// shoulders, sleeves and the underside of a face we never quite see
float body(vec3 p, out float part) {
  part = 10.0;
  float bound = sdBox(p - vec3(0.0, 0.0, -0.52), vec3(0.55, 0.82, 0.42));
  if (bound > 0.05) return bound;
  vec3 q = p - vec3(0.02, 0.17, -0.58);
  float torso = sdEllipsoid(q, vec3(0.205, 0.28, 0.125));
  torso = smin(torso, sdTaper(p, vec3(-0.17, 0.35, -0.58), vec3(0.21, 0.35, -0.58), 0.085, 0.085), 0.09);
  torso = smin(torso, sdTaper(p, vec3(0.0, -0.3, -0.62), vec3(0.02, 0.1, -0.58), 0.17, 0.15), 0.08);
  // arms
  float ar = sdTaper(p, vec3(-0.19, 0.33, -0.57), uElbowR, 0.066, 0.049);
  ar = smin(ar, sdTaper(p, uElbowR, uWristR, 0.05, 0.031), 0.025);
  float al = sdTaper(p, vec3(0.23, 0.33, -0.57), vec3(0.36, 0.02, -0.41), 0.066, 0.049);
  al = smin(al, sdTaper(p, vec3(0.36, 0.02, -0.41), vec3(0.268, 0.025, -0.325), 0.047, 0.032), 0.025);
  float d = smin(torso, min(ar, al), 0.045);
  // folds in the knit: fine ones low down, deeper creases where the elbows bend and the cloth bunches
  d += 0.0017 * sin(p.y * 80.0 + 5.0 * vnoise(p.xz * 14.0)) * smoothstep(0.5, 0.2, p.y) * vnoise(p.xy * 11.0);
  float bend = exp(-dot(p - uElbowR, p - uElbowR) * 140.0) + exp(-dot(p - vec3(0.36, 0.02, -0.41), p - vec3(0.36, 0.02, -0.41)) * 140.0);
  d += 0.0032 * sin(dot(p, vec3(95.0, 150.0, 60.0)) + 4.0 * vnoise3(p * 22.0)) * saturate(bend + 0.35 * smoothstep(0.58, 0.8, vnoise3(p * 9.0)));
  float chest = smoothstep(0.43, 0.30, p.y);
  d += (0.0075 * (vnoise3(p * vec3(11.0, 22.0, 11.0) + 3.0) - 0.5) + 0.0028 * (vnoise3(p * vec3(30.0, 55.0, 30.0)) - 0.5)) * chest;
  vec2 arm = vec2(abs(p.x - 0.02) - 0.15, p.y - 0.27);
  d += 0.0036 * sin((arm.y + arm.x * 0.75) * 150.0 + 3.0 * vnoise(p.xy * 17.0)) * exp(-dot(arm, arm) * 170.0);
  // ribbed cuffs, and the crew neck's collar
  float cuff = min(sdTaper(p, mix(uElbowR, uWristR, 0.84), mix(uElbowR, uWristR, 0.99), 0.0372, 0.0346),
                   sdTaper(p, mix(vec3(0.36, 0.02, -0.41), vec3(0.268, 0.025, -0.325), 0.82), vec3(0.268, 0.025, -0.325), 0.0376, 0.0352));
  vec3 nk = p - vec3(0.0215, 0.418, -0.5745);
  nk.yz = rot(-0.4) * nk.yz;
  float collar = sdTorus(nk, 0.0545, 0.0095);
  d = min(d, min(cuff, collar));
  // neck, jaw, hair: the head is bowed toward the phone
  float neck = sdTaper(p, vec3(0.02, 0.4, -0.58), vec3(0.025, 0.5, -0.535), 0.052, 0.047);
  vec3 q2 = p - vec3(0.025, 0.5, -0.545);
  q2.yz = rot(-0.98) * q2.yz;
  float head = sdEllipsoid(q2 - vec3(0.0, 0.092, 0.0), vec3(0.081, 0.108, 0.092));
  head = smin(head, sdEllipsoid(q2 - vec3(0.0, 0.04, 0.04), vec3(0.052, 0.044, 0.048)), 0.035);
  head = smin(head, sdTaper(q2, vec3(0.0, 0.105, 0.088), vec3(0.0, 0.07, 0.1), 0.007, 0.011), 0.012);
  head = max(head, -sdEllipsoid(vec3(abs(q2.x) - 0.031, q2.y - 0.1, q2.z - 0.094), vec3(0.02, 0.011, 0.016)));
  float skin = smin(neck, head, 0.03);
  if (skin < d) { d = skin; part = 9.0; }
  float hair = sdEllipsoid(q2 - vec3(0.0, 0.117, -0.013), vec3(0.09, 0.088, 0.101));
  // two soft curtains of it falling either side of the face
  vec3 qa = vec3(abs(q2.x), q2.yz);
  hair = smin(hair, sdTaper(qa, vec3(0.07, 0.12, 0.035), vec3(0.077, -0.045, 0.05), 0.028, 0.011), 0.032);
  hair = smin(hair, sdTaper(qa, vec3(0.055, 0.12, -0.05), vec3(0.078, -0.07, -0.04), 0.042, 0.016), 0.036);
  hair = max(hair, -(sdEllipsoid(q2 - vec3(0.0, 0.055, 0.092), vec3(0.058, 0.088, 0.07))));
  // a long fringe swept across the brow, falling over one eye
  float fringe = sdTaper(q2, vec3(-0.035, 0.196, 0.052), vec3(0.03, 0.15, 0.103), 0.03, 0.017);
  fringe = smin(fringe, sdTaper(q2, vec3(0.02, 0.158, 0.098), vec3(0.067, 0.082, 0.094), 0.019, 0.006), 0.014);
  fringe = smin(fringe, sdTaper(q2, vec3(-0.03, 0.17, 0.083), vec3(-0.068, 0.095, 0.082), 0.017, 0.006), 0.014);
  hair = smin(hair, fringe, 0.012);
  // gathered at the back
  hair = smin(hair, sdTaper(q2, vec3(0.0, 0.1, -0.07), vec3(0.0, -0.03, -0.095), 0.07, 0.03), 0.04);
  // strands: grooves running down the way the hair falls
  float around = atan(q2.x, q2.z);
  hair += 0.0036 * (vnoise(vec2(around * 55.0 + 3.0 * vnoise(q2.xy * 40.0), q2.y * 14.0)) - 0.5)
        + 0.0026 * (vnoise3(p * vec3(310.0, 45.0, 310.0)) - 0.5) + 0.006 * (vnoise3(p * vec3(75.0, 24.0, 75.0)) - 0.5);
  // the parting
  hair += 0.006 * exp(-pow((q2.x + 0.024 - 0.12 * (q2.z - 0.02) * (q2.z - 0.02) * 10.0) / 0.0055, 2.0)) * smoothstep(0.13, 0.185, q2.y);
  if (hair < d) { d = hair; part = 11.0; }
  return d;
}

float chair(vec3 p) {
  vec3 q = p - vec3(0.02, -0.33, -0.72);
  float bound = sdBox(q - vec3(0.0, 0.25, 0.0), vec3(0.28, 0.72, 0.26));
  if (bound > 0.05) return bound;
  float seat = sdRBox(q, vec3(0.23, 0.022, 0.21), 0.012);
  vec3 a = vec3(abs(q.x) - 0.205, q.y, abs(q.z) - 0.185);
  float legs = sdBox(a - vec3(0.0, -0.22, 0.0), vec3(0.018, 0.21, 0.018));
  float posts = sdBox(vec3(abs(q.x) - 0.2, q.y - 0.3, q.z + 0.2 + (q.y) * 0.1), vec3(0.016, 0.31, 0.016));
  float rail = sdRBox(q - vec3(0.0, 0.56, -0.255), vec3(0.22, 0.055, 0.012), 0.008);
  return min(min(seat, legs), min(posts, rail));
}

// window joinery, reveal and stone sill
float joinery(vec3 p, out float part) {
  part = 17.0;
  if (abs(p.z - 0.62) > 0.22) return abs(p.z - 0.62) - 0.18;
  vec2 c = p.xy - WC;
  vec2 half_ = vec2(0.78, 0.98);
  float rim = max(sdBox(vec3(c, p.z - ZG), vec3(half_, 0.022)), -sdBox(vec3(c, p.z - ZG), vec3(half_ - 0.075, 0.1)));
  float rail = sdBox(vec3(c.x, c.y, p.z - ZG), vec3(half_.x, 0.032, 0.02));
  float mull = sdBox(vec3(c.x, c.y, p.z - ZG), vec3(0.016, half_.y, 0.014));
  float d = min(rim, min(rail, mull)) - 0.002;
  // a brass latch on the meeting rail
  float latch = sdRBox(p - vec3(WC.x + 0.07, WC.y + 0.04, ZG - 0.032), vec3(0.032, 0.007, 0.009), 0.005);
  if (latch < d) { d = latch; part = 27.0; }
  float reveal = max(sdBox(vec3(c, p.z - 0.61), vec3(half_ + 0.05, 0.109)), -sdBox(vec3(c, p.z - 0.61), vec3(half_, 0.3)));
  if (reveal < d) { d = reveal; part = 1.0; }
  float sill = sdRBox(p - vec3(WC.x, WMN.y - 0.019, 0.605), vec3(0.86, 0.019, 0.165), 0.006);
  if (sill < d) { d = sill; part = 25.0; }
  return d;
}

float furniture(vec3 p, out float part) {
  part = 20.0;
  if (p.z > -2.4) return p.z + 2.45;
  float d = 1e3;
  {
    // shelves with books on the far wall
    float s = sdBox(p - vec3(-1.15, 0.34, -3.24), vec3(0.62, 1.08, 0.16));
    s = max(s, -sdBox(vec3(p.x + 1.15, mod(p.y + 0.62, 0.36) - 0.18, p.z + 3.18), vec3(0.58, 0.155, 0.17)));
    d = s;
    float books = max(sdBox(vec3(p.x + 1.15, mod(p.y + 0.62, 0.36) - 0.125, p.z + 3.23), vec3(0.54, 0.105, 0.085)), abs(p.y - 0.34) - 1.06);
    if (books < d) { d = books; part = 21.0; }
  }
  {
    // a low sofa
    vec3 q = p - vec3(1.35, -0.5, -2.95);
    float s = sdRBox(q, vec3(0.9, 0.2, 0.42), 0.08);
    s = smin(s, sdRBox(q - vec3(0.0, 0.36, -0.3), vec3(0.9, 0.27, 0.13), 0.09), 0.05);
    s = min(s, sdRBox(vec3(abs(q.x) - 0.9, q.y - 0.16, q.z), vec3(0.12, 0.2, 0.42), 0.09));
    if (s < d) { d = s; part = 19.0; }
  }
  // framed picture
  float frame = sdBox(p - vec3(0.72, 0.98, -3.385), vec3(0.34, 0.44, 0.018));
  if (frame < d) { d = frame; part = 22.0; }
  return d;
}

float tabletop(vec3 p) {
  vec3 q = p - vec3(0.02, TABLE - 0.018, 0.015);
  float d = sdRBox(q, vec3(0.56, 0.018, 0.41), 0.006);
  vec3 a = vec3(abs(q.x) - 0.49, q.y + 0.38, abs(q.z) - 0.34);
  return min(d, sdBox(a, vec3(0.022, 0.37, 0.022)));
}

float notebook(vec3 p, out float part) {
  vec3 q = p - vec3(0.215, TABLE + 0.0085, -0.125);
  q.xz = rot(-0.18) * q.xz;
  float cover = sdRBox(q, vec3(0.075, 0.0085, 0.105), 0.004);
  part = abs(q.y) < 0.0062 && (q.x < -0.071 || abs(q.z) > 0.101) ? 13.0 : 12.0;
  float pencil = sdCapsule(p, vec3(0.168, TABLE + 0.0212, -0.2), vec3(0.262, TABLE + 0.0212, -0.062), 0.0038);
  if (pencil < cover) { part = 14.0; return pencil; }
  return cover;
}

float plant(vec3 p, out float part) {
  vec3 q = p - vec3(-0.49, TABLE, 0.33);
  part = 15.0;
  float bound = length(q - vec3(0.0, 0.14, 0.0)) - 0.21;
  if (bound > 0.03) return bound;
  float pot = max(length(q.xz) - 0.05 - 0.22 * (q.y - 0.045), abs(q.y - 0.045) - 0.045) - 0.003;
  float d = pot;
  for (int i = uZero; i < 11; i++) {
    float fi = float(i);
    float a = fi * 2.39996;
    float h = 0.1 + 0.013 * fi;
    vec3 c = vec3(cos(a) * (0.075 - 0.003 * fi), h + 0.018 * sin(fi * 2.1), sin(a) * (0.075 - 0.003 * fi));
    vec3 l = q - c;
    l.xz = rot(a) * l.xz;
    l.xy = rot(0.35 - 0.05 * fi) * l.xy;
    l.y += 5.0 * l.z * l.z - 0.6 * abs(l.z) * 0.3;
    float leaf = sdEllipsoid(l, vec3(0.044, 0.0035, 0.026));
    float stem = sdCapsule(q, vec3(0.0, 0.08, 0.0), c, 0.0022);
    leaf = min(leaf, stem);
    if (leaf < d) { d = leaf; part = 16.0; }
  }
  return d;
}

// ---------------------------------------------------------------- the whole room
vec2 map(vec3 p) {
  vec2 r = vec2(tabletop(p), 4.0);
  vec3 l;
  float d = phoneSDF(p, l);
  if (d < r.x) r = vec2(d, l.z > -0.0006 ? 6.0 : 5.0);
  d = mugSDF(p);
  if (d < r.x) r = vec2(d, 7.0);
  vec3 q = p - CUP;
  float coffee = max(length(q.xz) - 0.04, abs(q.y - 0.079) - 0.002);
  if (coffee < r.x) r = vec2(coffee, 8.0);
  for (int i = uZero; i < 2; i++) {
    vec2 hand = i == 0 ? handR(p) : handL(p);
    if (hand.x < r.x) r = vec2(hand.x, 28.0);
    if (hand.y < r.x) r = vec2(hand.y, 29.0);
  }
  float part;
  d = body(p, part);
  if (d < r.x) r = vec2(d, part);
  d = chair(p);
  if (d < r.x) r = vec2(d, 24.0);
  d = notebook(p, part);
  if (d < r.x) r = vec2(d, part);
  d = plant(p, part);
  if (d < r.x) r = vec2(d, part);
  d = joinery(p, part);
  if (d < r.x) r = vec2(d, part);
  d = furniture(p, part);
  if (d < r.x) r = vec2(d, part);
  return r;
}

// ---------------------------------------------------------------- the screen
const float PIX = 55.6;
float heartSDF(vec2 p) {
  p.y = -p.y + 0.12;
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}
// panel: micrometres, x to the screen's right, y down the screen, origin at the heart's point
vec3 drive(vec2 panel) {
  vec2 mm = vec2(panel.x, -13800.0 - panel.y) / 1000.0;      // screen millimetres, y up
  vec2 uv = vec2(mm.x / 66.0 + 0.5, mm.y / 143.0 + 0.5);
  vec4 ui = textureLod(uUI, uv, 0.0);
  float banner = textureLod(uUI2, uv, 0.0).r;
  float fresh = smoothstep(-30.0, 30.0, uScan - panel.y);
  float h = heartSDF(panel / 18200.0);
  vec3 off = vec3(0.004, 0.004, 0.0045);
  vec3 old = mix(off, vec3(0.05, 0.05, 0.056), smoothstep(0.075, 0.05, abs(h + 0.03)));
  old = mix(old, vec3(0.32, 0.32, 0.34), ui.r);
  vec3 neu = mix(off, vec3(0.92, 0.0035, 0.007), smoothstep(0.012, -0.012, h));
  neu = mix(neu, vec3(0.32, 0.32, 0.34), ui.g);
  neu = mix(neu, vec3(0.045, 0.045, 0.052), ui.b);
  neu = mix(neu, vec3(0.92, 0.0035, 0.007), ui.a);
  neu = mix(neu, vec3(0.7, 0.7, 0.73), banner);
  return mix(old, neu, fresh);
}
vec2 subpixel(vec2 w, out vec2 centre) {
  vec2 g = w / PIX;
  vec2 n = floor(g + 0.5);
  vec2 d = g - n;
  float dRB = (abs(d.x) + abs(d.y) - 0.445) * 0.7071 * PIX;
  vec2 gc = floor(g) + 0.5;
  float dG = (length((g - gc) * vec2(1.12, 0.92)) - 0.262) * PIX;
  if (dG < dRB) { centre = gc * PIX; return vec2(dG, 2.0); }
  centre = n * PIX;
  return vec2(dRB, mod(n.x + n.y, 2.0));
}
// light leaving the panel at local screen position l (metres). The lattice itself is left to
// the macro scene, which takes over before the lens could resolve it.
vec3 screenLight(vec2 l, float foot) {
  return drive(vec2(l.x, -0.0138 - l.y) * 1.0e6);
}

// what only shows from a hand's breadth away: scratches in the glass, specks in the adhesive and the
// touch sensor's metal mesh, laid out exactly as the macro scene that takes over has them
vec3 closeGlass(vec2 l, vec3 lr, float foot) {
  float vis = smoothstep(19.0, 4.0, foot);
  if (vis <= 0.0) return vec3(0.0);
  vec2 down = lr.xy / max(-lr.z, 0.2);
  vec2 top = vec2(l.x, -0.0138 - l.y) * 1.0e6;
  float sc = 0.0;
  for (int k = uZero; k < 3; k++) {
    float cell = k == 0 ? 220.0 : (k == 1 ? 410.0 : 130.0);
    vec2 g = top / cell + float(k) * 5.3;
    vec2 id = floor(g), f = fract(g) - 0.5;
    vec3 h = hash32(id + float(k) * 13.0);
    if (h.z > 0.45) continue;
    float a = h.x * PI;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 q = f - (h.xy - 0.5) * 0.4;
    float across = abs(dot(q, vec2(-dir.y, dir.x)) + 0.05 * dot(q, dir) * dot(q, dir)) * cell;
    sc += smoothstep(0.9 + foot, 0.0, across) * smoothstep(0.4, 0.15, abs(dot(q, dir))) * min(1.0, 1.4 / (1.0 + foot));
  }
  vec3 add = vec3(0.5, 0.45, 0.42) * sc * 0.13;
  vec2 mid = vec2(l.x + down.x * 0.0003, -0.0138 - l.y - down.y * 0.0003) * 1.0e6;
  vec2 g0 = mid / 90.0;
  vec3 h0 = hash32(floor(g0));
  if (h0.z > 0.9) {
    float r = 2.0 + 7.0 * h0.x * h0.x;
    float dd = length((fract(g0) - 0.5 - (h0.xy - 0.5) * 0.6) * 90.0);
    add += vec3(0.12, 0.095, 0.08) * smoothstep(2.0 + foot, 0.0, abs(dd - r));
  }
  vec2 w = vec2(l.x + down.x * 0.00054, -0.0138 - l.y - down.y * 0.00054) * 1.0e6;
  vec2 g = rot(0.7853981) * w / (PIX * 2.828);
  vec2 f = abs(fract(g) - 0.5);
  float line = (0.5 - max(f.x, f.y)) * PIX * 2.828;
  float soft = foot + 45.0;
  float m = smoothstep(1.7 + soft * 0.7, 1.7 - soft * 0.7, line) * min(1.0, 3.4 / (3.4 + soft));
  m *= 1.0 - step(0.94, hash12(floor(g * 8.0)));
  add += vec3(0.8, 0.6, 0.38) * m * 1.15 * (0.12 + 1.3 * smoothstep(-1200.0, 1900.0, w.y + 2400.0));
  return add * vis;
}

// ---------------------------------------------------------------- light
// light from the whole window: sky and the glowing city, as an area source
vec3 skyFill(vec3 p, vec3 n) {
  vec3 L = vec3(WC, ZG) - p;
  float d2 = dot(L, L);
  L /= sqrt(d2);
  float facing = saturate(dot(n, L) * 0.75 + 0.25);
  float solid = 2.9 / (d2 + 1.3) * saturate(L.z * 1.4 + 0.15);
  return vec3(0.78, 0.66, 0.6) * facing * solid * 0.95;
}

vec3 ceramic(vec3 p) { return vec3(0.62, 0.55, 0.45) * (0.94 + 0.12 * vnoise3(p * 260.0)); }

void material(float m, vec3 p, vec3 n, out vec3 alb, out vec3 F0, out float rough, out float metal, out float sss) {
  alb = vec3(0.5); F0 = vec3(0.04); rough = 0.6; metal = 0.0; sss = 0.0;
  if (m == 1.0) { alb = vec3(0.50, 0.42, 0.32) * (0.95 + 0.1 * fbm(p.xy * 9.0 + p.z * 4.0, 3)); rough = 0.85; }
  else if (m == 4.0) {
    // oiled oak: long grain, medullary flecks, a few old rings from other cups
    vec2 q = vec2(p.x, p.z);
    float plank = floor((q.y + 0.31) / 0.138);
    float off = hash11(plank + 3.0) * 7.0;
    float g = fbm(vec2(q.x * 3.2 + off, q.y * 150.0 + 1.6 * vnoise(vec2(q.x * 7.0 + off, q.y * 22.0))), 4);
    float fine = vnoise(vec2(q.x * 120.0 + off, q.y * 1900.0));
    float fleck = smoothstep(0.72, 0.9, vnoise(vec2(q.x * 260.0, q.y * 900.0 + off)));
    alb = mix(vec3(0.20, 0.10, 0.040), vec3(0.31, 0.172, 0.072), smoothstep(0.32, 0.68, g)) * (0.86 + 0.28 * fine) * (1.0 + 0.25 * fleck);
    alb *= 0.9 + 0.2 * hash11(plank);
    alb *= 1.0 - 0.55 * smoothstep(0.0016, 0.0002, abs(fract((q.y + 0.31) / 0.138 + 0.5) - 0.5) * 0.138);
    float ring = smoothstep(0.0022, 0.0, abs(length(q - vec2(0.09, 0.2)) - 0.041)) * vnoise(q * 90.0);
    alb *= 1.0 - 0.25 * ring;
    rough = 0.28 + 0.14 * fine + 0.1 * vnoise(q * 23.0);
    F0 = vec3(0.045);
  }
  else if (m == 5.0) { alb = vec3(0.0); F0 = vec3(0.42, 0.43, 0.45); metal = 1.0; rough = 0.3 + 0.1 * vnoise(p.xz * 900.0); }
  else if (m == 6.0) { alb = vec3(0.0); F0 = vec3(0.04); rough = 0.04; }
  else if (m == 7.0) { alb = ceramic(p); rough = 0.12; F0 = vec3(0.05); vec3 q = p - CUP; if (q.y > 0.093) alb *= 0.55; sss = 0.1; }
  else if (m == 8.0) {
    vec2 q = p.xz - CUP.xz;
    float rim = smoothstep(0.028, 0.039, length(q));
    vec2 sw = rot(length(q) * 70.0 - uTime * 0.12) * q;
    float crema = smoothstep(0.4, 0.9, fbm(sw * 60.0, 3) + rim * 0.55);
    alb = mix(vec3(0.020, 0.008, 0.003), vec3(0.16, 0.072, 0.022), crema); rough = 0.05; F0 = vec3(0.03);
  }
  else if (m == 9.0) {
    float n1 = vnoise3(p * 240.0), n2 = vnoise3(p * 900.0), n3 = fbm3(p * 45.0, 3);
    alb = vec3(0.47, 0.235, 0.15) * (0.86 + 0.28 * n3);
    alb = mix(alb, vec3(0.5, 0.16, 0.11), smoothstep(0.5, 0.8, vnoise3(p * 95.0)) * 0.35);
    alb *= 0.93 + 0.14 * n2;
    rough = 0.44 + 0.16 * n1; F0 = vec3(0.028); sss = 1.0;
    vec3 f = p - vec3(0.025, 0.5, -0.545);
    f.yz = rot(-0.98) * f.yz;
    if (f.y > 0.0 && f.z > 0.04) {
      alb *= 0.8;
      vec2 e = vec2(abs(f.x) - 0.031, f.y);
      float brow = smoothstep(1.0, 0.4, length((e - vec2(0.002, 0.117 - e.x * e.x * 9.0)) / vec2(0.022, 0.0042)));
      float lash = smoothstep(1.0, 0.35, length((e - vec2(0.0, 0.0972)) / vec2(0.017, 0.0036)));
      float lips = smoothstep(1.0, 0.55, length(vec2(f.x, (f.y - 0.046) * (1.0 + 0.2 * step(0.046, f.y))) / vec2(0.0235, 0.0085)));
      alb = mix(alb, vec3(0.035, 0.018, 0.01), brow * (0.55 + 0.35 * n2));
      alb = mix(alb, vec3(0.045, 0.022, 0.016), lash * 0.8);
      alb = mix(alb, vec3(0.27, 0.075, 0.065), lips * 0.8);
      alb = mix(alb, vec3(0.06, 0.02, 0.018), lips * smoothstep(0.0022, 0.0004, abs(f.y - 0.046)) * 0.8);
      // hair shades the brow
      alb *= 1.0 - 0.45 * smoothstep(0.115, 0.15, f.y);
    }
  }
  else if (m == 10.0) {
    // heathered knit, ribbed
    float rib = 0.5 + 0.5 * sin((p.x + 0.35 * p.z) * 1250.0 + sin(p.y * 700.0) * 1.4);
    alb = vec3(0.064, 0.075, 0.088) * (0.7 + 0.6 * vnoise3(p * 420.0)) * (0.75 + 0.4 * rib);
    rough = 0.95; sss = 0.25;
  }
  else if (m == 11.0) {
    // dark brown, in locks; the sheen is added along the strands in shadeAt
    float s = vnoise3(p * vec3(520.0, 60.0, 520.0)), lock = vnoise3(p * vec3(110.0, 22.0, 110.0));
    alb = mix(vec3(0.0026, 0.0019, 0.0016), vec3(0.013, 0.0086, 0.006), s * s) * (0.55 + 1.0 * lock);
    rough = 0.72; F0 = vec3(0.016); sss = 0.0;
  }
  else if (m == 12.0) { alb = vec3(0.045, 0.075, 0.06) * (0.8 + 0.4 * vnoise3(p * 600.0)); rough = 0.55; }
  else if (m == 13.0) { alb = vec3(0.66, 0.6, 0.48) * (0.8 + 0.2 * step(0.5, fract(p.y * 1400.0))); rough = 0.8; }
  else if (m == 14.0) { alb = vec3(0.7, 0.38, 0.04); rough = 0.25; }
  else if (m == 15.0) { alb = vec3(0.40, 0.14, 0.065) * (0.75 + 0.5 * fbm3(p * 90.0, 3)); rough = 0.8; }
  else if (m == 16.0) { alb = vec3(0.035, 0.12, 0.026) * (0.7 + 0.7 * vnoise3(p * 160.0)); rough = 0.34; sss = 0.8; }
  else if (m == 17.0) { alb = vec3(0.66, 0.62, 0.54) * (0.94 + 0.1 * vnoise3(p * vec3(40.0, 300.0, 40.0))); rough = 0.32; }
  else if (m == 19.0) { alb = vec3(0.24, 0.13, 0.085) * (0.9 + 0.2 * vnoise3(p * 40.0)); rough = 0.95; }
  else if (m == 20.0) { alb = vec3(0.12, 0.065, 0.03) * (0.8 + 0.4 * vnoise3(p * vec3(60.0, 8.0, 60.0))); rough = 0.4; }
  else if (m == 21.0) { float row = floor((p.y + 0.62) / 0.36); float u = p.x / 0.05 + hash11(row) * 3.0; vec3 h = hash32(vec2(floor(u), row)); alb = h * h * vec3(0.4, 0.26, 0.22) + 0.035; float top = (mod(p.y + 0.62, 0.36) - 0.02) / 0.21; if (top > 0.55 + 0.45 * h.x || abs(fract(u) - 0.5) > 0.46) alb *= 0.12; rough = 0.55; }
  else if (m == 22.0) { vec2 q = p.xy - vec2(0.72, 0.98); alb = vec3(0.6, 0.55, 0.46); if (abs(q.x) < 0.27 && abs(q.y) < 0.37) { alb = mix(vec3(0.05, 0.11, 0.2), vec3(0.5, 0.2, 0.07), smoothstep(-0.05, 0.03, q.y + 0.08 * fbm(q * 7.0, 4) - 0.05)); if (length(q - vec2(0.06, 0.13)) < 0.06) alb = vec3(0.75, 0.5, 0.2); } else if (abs(q.x) > 0.31 || abs(q.y) > 0.41) alb = vec3(0.03); rough = 0.3; }
  else if (m == 24.0) { alb = vec3(0.07, 0.035, 0.018) * (0.8 + 0.4 * vnoise3(p * vec3(90.0, 12.0, 90.0))); rough = 0.35; }
  else if (m == 25.0) { alb = vec3(0.45, 0.40, 0.33) * (0.85 + 0.3 * fbm3(p * 60.0, 3)); rough = 0.4; }
  else if (m == 27.0) { alb = vec3(0.0); F0 = vec3(0.8, 0.58, 0.25); metal = 1.0; rough = 0.28; }
  else if (m == 28.0) {
    // the back of a hand: mottled, flushed at the joints, cooler where veins run
    float n1 = vnoise3(p * 420.0), n2 = vnoise3(p * 1500.0), n3 = fbm3(p * 55.0, 3);
    alb = vec3(0.43, 0.222, 0.148) * (0.84 + 0.3 * n3);
    alb = mix(alb, vec3(0.46, 0.17, 0.12), smoothstep(0.50, 0.80, vnoise3(p * 85.0)) * 0.5);
    alb = mix(alb, vec3(0.31, 0.20, 0.17), smoothstep(0.60, 0.86, vnoise3(p * vec3(150.0, 60.0, 150.0) + 31.0)) * 0.3);
    alb *= 0.88 + 0.24 * n2;
    rough = 0.47 + 0.2 * n1; F0 = vec3(0.027); sss = 0.85;
  }
  else if (m == 29.0) { alb = vec3(0.50, 0.235, 0.19) * (0.94 + 0.12 * vnoise3(p * vec3(1400.0, 300.0, 1400.0))); rough = 0.17; F0 = vec3(0.045); sss = 0.6; }
}

vec3 shadeAt(vec3 p, vec3 n, vec3 rd, float m, float ao, float sh, float foot) {
  vec3 alb, F0; float rough, metal, sss;
  material(m, p, n, alb, F0, rough, metal, sss);
  vec3 V = -rd;
  vec3 col = brdf(n, V, SUN, alb, rough, F0, metal, SUNE * (m == 10.0 ? mix(0.3 * saturate(sunWindow(p)), 1.0, sh) : sh));
  // skin, leaves and knit let a little warm light wrap round
  if (sss > 0.0) {
    float wrap = saturate((dot(n, SUN) + 0.55) / 1.55) - saturate(dot(n, SUN));
    vec3 tint = m == 16.0 ? vec3(0.35, 0.8, 0.1) : (m == 9.0 || m > 27.5) ? vec3(0.85, 0.25, 0.12) : vec3(0.35, 0.3, 0.3);
    col += alb * tint * wrap * SUNE * 0.14 * sss * saturate(sh + 0.25 * sunWindow(p));
    if (m == 16.0) col += alb * tint * saturate(-dot(n, SUN)) * SUNE * 0.22 * sunWindow(p);
  }
  // knit and hair glow at their edges against the light
  if (m == 10.0 || m == 11.0) col += alb * SUNE * pow(1.0 - saturate(dot(n, V)), 4.0) * (m == 11.0 ? 0.24 : 0.3) * saturate(sunWindow(p)) * saturate(dot(n, SUN) + 0.5);
  if (m == 11.0) {
    vec3 down = vec3(0.0, -0.557, -0.830);                 // the way the hair falls from the bowed crown
    vec3 T = normalize(down - n * dot(n, down) + (vnoise3(p * 700.0) - 0.5) * 0.5 * n);
    float th = dot(T, normalize(SUN + V));
    col += vec3(0.17, 0.112, 0.074) * SUNE * pow(sqrt(saturate(1.0 - th * th)), 90.0) * 0.038 * saturate(sh + 0.12) * saturate(dot(n, SUN) + 0.3)
         * (0.35 + 1.3 * vnoise3(p * vec3(430.0, 70.0, 430.0)));
  }
  // window light and warm bounce from the sunlit floor and walls
  vec3 amb = skyFill(p, n);
  amb += vec3(0.36, 0.20, 0.10) * (0.55 + 0.45 * saturate(-n.y)) * 0.62 + vec3(0.055, 0.055, 0.075);
  col += alb * (1.0 - metal) * amb * ao;
  vec3 R = reflect(rd, n);
  col += envBRDF(F0, rough, saturate(dot(n, V))) * roomEnv(p, R, rough) * mix(1.0, ao, 0.7);
  return col;
}

// steam over the cup
vec4 steam(vec3 ro, vec3 rd, float tmax) {
  vec3 c = CUP + vec3(0.0, 0.17, 0.0);
  vec2 b = iBox(ro, 1.0 / rd, c - vec3(0.07, 0.09, 0.07), c + vec3(0.07, 0.11, 0.07));
  if (b.x >= b.y || b.y < 0.0 || b.x > tmax) return vec4(0.0);
  float t = max(b.x, 0.0), dt = (min(b.y, tmax) - t) / 28.0;
  t += dt * hash12(gl_FragCoord.xy);
  vec4 acc = vec4(0.0);
  float phase = 0.35 + 2.2 * pow(max(dot(rd, SUN), 0.0), 3.0);
  for (int i = uZero; i < 28; i++) {
    vec3 p = ro + rd * t;
    vec3 q = p - CUP - vec3(0.0, 0.082, 0.0);
    float h = q.y;
    if (h > 0.0) {
      vec2 sway = vec2(sin(h * 38.0 - uTime * 2.1), cos(h * 29.0 - uTime * 1.7)) * h * 0.14;
      float r = length(q.xz - sway) / (0.016 + h * 0.22);
      float w = fbm3(vec3(q.x * 90.0, h * 38.0 - uTime * 2.6, q.z * 90.0), 3);
      float d = smoothstep(0.52, 0.72, w) * smoothstep(1.2, 0.2, r) * smoothstep(0.0, 0.012, h) * exp(-h * 14.0);
      float a = 1.0 - exp(-d * dt * 130.0);
      vec3 col = vec3(0.10, 0.10, 0.12) + SUNE * 0.06 * phase * sunWindow(p);
      acc.rgb += (1.0 - acc.a) * a * col;
      acc.a += (1.0 - acc.a) * a;
    }
    t += dt;
  }
  return acc;
}

// ---------------------------------------------------------------- image
vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  vec3 add = vec3(0.0);
  float through = 1.0;
  float t0 = 0.0;
  // arriving from the street side: the wall, then the pane
  if (ro.z > WMX.z) {
    if (rd.z >= -1e-4) return vec4(outside(rd), 40.0);
    float tw = (WMX.z - ro.z) / rd.z;
    vec3 p = ro + rd * tw;
    if (rectIn(p.xy, WMN.xy, WMX.xy, 0.0) < 0.5) {
      // brickwork round the opening, with its stone dressings
      float course = floor(p.y / 0.075);
      float bu = (p.x + mod(course, 2.0) * 0.11) / 0.22;
      float mortar = max(smoothstep(0.4, 0.49, abs(fract(p.y / 0.075) - 0.5)), smoothstep(0.455, 0.5, abs(fract(bu) - 0.5)));
      vec3 alb = vec3(0.30, 0.105, 0.065) * (0.72 + 0.56 * hash12(vec2(floor(bu), course))) * (0.8 + 0.4 * vnoise(p.xy * 60.0));
      alb = mix(alb, vec3(0.34, 0.3, 0.25), mortar * 0.7);
      vec2 c = p.xy - WC;
      if (abs(c.x) < 0.98 && (abs(c.y - 1.1) < 0.12 || abs(c.y + 1.1) < 0.12)) alb = vec3(0.55, 0.49, 0.4) * (0.9 + 0.2 * vnoise(p.xy * 30.0));
      vec3 col = alb * (SUNE * 0.45 * SUN.z / PI + vec3(0.2, 0.27, 0.45) * 0.6);
      return vec4(col, tw);
    }
    float F = 0.05 + 0.95 * pow(1.0 - saturate(-rd.z), 5.0);
    vec3 R = vec3(rd.x, rd.y, -rd.z);
    add = outside(R) * (F + 0.02);
    // dust and old rain on the pane
    vec2 q = p.xy - WC;
    add += vec3(1.0, 0.66, 0.35) * 0.05 * smoothstep(0.82, 0.97, vnoise(q * vec2(90.0, 30.0))) * vnoise(q * 3.0) * smoothstep(0.0, 0.3, ro.z - WMX.z);
    through = 1.0 - F;
    t0 = tw;
  }

  // the room's own six faces
  vec3 mn = vec3(-2.4, FLOOR, -3.4), mx = vec3(2.5, 2.35, WMN.z);
  vec3 ird = 1.0 / (rd + vec3(1e-6) * step(abs(rd), vec3(1e-6)));
  vec3 tf = max((mn - ro) * ird, (mx - ro) * ird);
  float tRoom = min(min(tf.x, tf.y), tf.z);
  bool front = rd.z > 0.0 && tf.z <= tRoom + 1e-6;
  float tLimit = tRoom;
  if (ro.z > mx.z) {
    // still in the reveal: the room starts behind the front wall
    tLimit = max(min(min(tf.x, tf.y), (mn.z - ro.z) * ird.z), t0 + 0.4);
    front = false;
  }
  // objects near the window may stand proud of the front wall
  if (front) tLimit = (ZG + 0.03 - ro.z) * ird.z;

  // One loop asks every question of the distance field: the march, the normal, the occlusion and the
  // sun shadow. The D3D compiler inlines map() at each call, and the room is large: one call, not five.
  float t = t0, m = 0.0;
  bool hit = false, wall = false;
  vec3 hp = vec3(0.0), hn = vec3(0.0, 1.0, 0.0), nAcc = vec3(0.0), sp = vec3(0.0);
  float hao = 1.0, eps = 0.0, sh = 0.0, sv = 0.0, st = 0.0, m2 = 1.0;
  int phase = 0, k = 0;
  for (int i = uZero; i < 214; i++) {
    vec3 q, kv = vec3(0.0);
    float probe = 0.008 * float(k * k) * 0.55;
    if (phase == 0) q = ro + rd * t;
    else if (phase == 1) {
      kv = 0.5773 * (2.0 * vec3(float(((k + 3) >> 1) & 1), float((k >> 1) & 1), float(k & 1)) - 1.0);
      q = hp + kv * eps;
    } else if (phase == 2) q = hp + hn * probe;
    else q = sp + SUN * st;
    vec2 h = map(q);
    bool toShadow = false, missed = false;
    if (phase == 0) {
      if (h.x < max(t * pxAt(1.0) * 0.35, 2.0e-6)) {
        hit = true; m = h.y; hp = q; eps = max(pxAt(t) * 0.4, 8.0e-6); phase = 1; k = 0;
      } else {
        t += h.x * 0.82; k++;
        missed = t > tLimit || k >= 150;
      }
    } else if (phase == 1) {
      nAcc += kv * h.x; k++;
      if (k == 4) {
        hn = normalize(nAcc);
        if (m == 28.0 || m == 9.0) {
          // pores and the fine crazing of skin
          vec3 bumpN = vec3(0.0);
          for (int j = uZero; j < 3; j++) {
            vec3 axis = vec3(float(j == 0), float(j == 1), float(j == 2));
            bumpN += axis * ((vnoise3(hp * 1150.0 + float(j) * 7.3) - 0.5) * 0.17 + (vnoise3(hp * 330.0 + float(j) * 11.1) - 0.5) * 0.14);
          }
          hn = normalize(hn + bumpN);
        }
        phase = 2; k = 1;
      }
    } else if (phase == 2) {
      hao -= max(probe - h.x, 0.0) / probe * 0.16; k++;
      if (k > 5) {
        hao = saturate(hao);
        if (dot(hn, SUN) <= -0.1) break;
        sp = hp + hn * (m == 10.0 || m == 11.0 ? 0.004 : 0.0006);
        toShadow = true;
      }
    } else {
      sv = min(sv, saturate(0.5 + h.x / (st * (m == 10.0 || m == 9.0 || m == 11.0 ? 0.06 : 0.0105) + 0.0006)));
      if (sv < 0.005) break;
      st += clamp(h.x, 0.0035, 0.09); k++;
      if (st > 1.5 || sp.z + SUN.z * st > 0.46 || k >= 48) { sh = sv; break; }
    }
    if (missed) {
      // the room's own surfaces, or the view out of the window
      hp = ro + rd * tRoom;
      if (front && rectIn(hp.xy, WMN.xy, WMX.xy, 0.0) > 0.5) break;
      wall = true;
      if (tf.y <= tf.x && tf.y <= tf.z) { hn = vec3(0.0, -sign(rd.y), 0.0); m2 = rd.y < 0.0 ? 2.0 : 3.0; }
      else if (tf.x <= tf.z) hn = vec3(-sign(rd.x), 0.0, 0.0);
      else hn = vec3(0.0, 0.0, -sign(rd.z));
      sp = hp + hn * 0.002;
      toShadow = true;
    }
    if (toShadow) {
      sv = sunWindow(sp); st = 0.004; k = 0; phase = 3;
      if (sv <= 0.001) break;
    }
  }

  vec3 col;
  float dist;
  if (hit) {
    vec3 p = hp, n = hn;
    col = shadeAt(p, n, rd, m, hao, sh, pxAt(t));
    if (m == 6.0) {
      vec3 l = transpose(uPhoneM) * (p - uPhoneP);
      float inScreen = sdRRect(l.xy, vec2(0.033, 0.0715), 0.0085);
      float foot = pxAt(t) * 1.0e6 / max(abs(dot(n, rd)), 0.2);
      if (inScreen < 0.0) {
        // pixels lie a little under the glass
        vec3 lr = transpose(uPhoneM) * rd;
        vec2 under = l.xy + lr.xy / max(-lr.z, 0.2) * 0.00062;
        col += screenLight(under, foot) * 1.35;
        col += closeGlass(l.xy, lr, foot);
      }
      // earpiece and camera
      if (length(l.xy - vec2(0.0, 0.0665)) < 0.0019) col *= 0.15;
      // a faint print or two on the glass, bright where the sun grazes
      col += SUNE * sh * 0.0009 * smoothstep(0.45, 0.8, fbm(l.xy * 260.0, 4)) * (0.4 + 0.6 * vnoise(l.xy * 2600.0));
    }
    if (m == 4.0 || m == 25.0) {
      // light from the screen on the wood around it
      vec3 l = transpose(uPhoneM) * (p - uPhoneP);
      float d2 = dot(l, l);
      col += vec3(0.05, 0.008, 0.01) * smoothstep(-30.0, 3000.0, uScan) * 0.0025 / (d2 + 0.004);
    }
    dist = t;
  } else {
    vec3 p = hp;
    dist = tRoom;
    if (!wall) {
      float F = 0.05 + 0.95 * pow(1.0 - saturate(rd.z), 5.0);
      col = outside(rd) * (1.0 - F) + vec3(0.03, 0.02, 0.015) * F;
      dist = 40.0;
    } else {
      vec3 n = hn;
      vec3 alb = vec3(0.52, 0.43, 0.32);
      float rough = 0.85;
      if (m2 == 2.0) {
        float plank = floor(p.x / 0.12);
        float g = fbm(vec2(p.z * 4.0 + hash11(plank) * 9.0, p.x * 60.0), 4);
        alb = mix(vec3(0.09, 0.045, 0.02), vec3(0.24, 0.125, 0.055), g) * (0.8 + 0.4 * hash11(plank + 5.0));
        alb *= 1.0 - 0.4 * smoothstep(0.003, 0.0, abs(fract(p.x / 0.12) - 0.5) * -0.12 + 0.06);
        rough = 0.3;
        // a woven rug
        vec2 r = p.xz - vec2(0.2, -1.4);
        if (abs(r.x) < 0.95 && abs(r.y) < 0.75) { alb = vec3(0.26, 0.085, 0.06) * (0.7 + 0.6 * vnoise(p.xz * 180.0)); if (abs(abs(r.x) - 0.82) < 0.03 || abs(abs(r.y) - 0.62) < 0.03) alb = vec3(0.5, 0.4, 0.26); rough = 0.95; }
      } else if (m2 == 3.0) alb = vec3(0.6, 0.55, 0.48);
      else alb *= 0.94 + 0.12 * fbm(p.xy * 3.0 + p.z * 2.0, 4);
      // soft darkening into the corners
      vec3 c = min(p - mn, mx - p);
      float corner = min(min(max(c.x, c.y), max(c.y, c.z)), max(c.x, c.z));
      float ao = 0.6 + 0.4 * smoothstep(0.0, 0.45, corner);
      col = brdf(n, -rd, SUN, alb, rough, vec3(0.035), 0.0, SUNE * sh);
      col += alb * (skyFill(p, n) + vec3(0.24, 0.145, 0.082) * 0.7) * ao;
      col += envBRDF(vec3(0.035), rough, saturate(dot(n, -rd))) * roomEnv(p, reflect(rd, n), rough) * ao;
    }
  }

  vec4 s = steam(ro, rd, dist);
  col = col * (1.0 - s.a) + s.rgb;
  return vec4(col * through + add, dist);
}
