// Display stack, units micrometres. y = 0 is the top of the cover glass, light-emitting layer at -620.
// Also used for the author's phone (uHeart/uScanY switch pixels on row by row).
uniform vec2 uOrigin;     // world position (um) of this scene's x,z origin on the panel
uniform float uScanY;     // rows with z < uScanY have been refreshed (panel coordinates, um)
uniform float uHeart;     // 0 = uniform red field, 1 = heart-shaped red region
uniform float uHeartScale;
uniform float uWarm;      // daylight tint for the New York phone
uniform float uSoftK;     // 1 = lens not yet focused on the pixels (during the fast part of a dive)
uniform float uBuild;     // 0 = only the lit pixels, as the macro lens left them; 1 = every layer resolved

const float PITCH = 55.6;
const float Y_EMIT = -620.0;
const vec3 RED = vec3(0.92, 0.0035, 0.007);

float heartSDF(vec2 p) {
  // heart in the panel plane, unit size, pointing toward +z
  p.y = -p.y + 0.12;
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}
// drive value of the panel at a point
vec3 drive(vec2 panel) {
  vec3 c = RED;
  if (uHeart > 0.5) {
    float h = heartSDF(panel / uHeartScale);
    c = mix(vec3(0.004, 0.004, 0.0045), RED, smoothstep(0.012, -0.012, h));
    float lit = smoothstep(-8.0, 8.0, uScanY - panel.y);
    vec3 off = mix(vec3(0.004, 0.004, 0.0045), vec3(0.05, 0.05, 0.056), smoothstep(0.075, 0.05, abs(h + 0.03)));
    c = mix(off, c, lit);
  }
  return c;
}

// subpixel layout shared with the macro shot: id 0 red, 1 blue, 2 green; returns signed distance (um)
vec2 subpixel(vec2 w, out vec2 centre) {
  vec2 g = w / PITCH;
  vec2 n = floor(g + 0.5);
  vec2 d = g - n;
  float dRB = (abs(d.x) + abs(d.y) - 0.445) * 0.7071 * PITCH;
  vec2 gc = floor(g) + 0.5;
  float dG = (length((g - gc) * vec2(1.12, 0.92)) - 0.262) * PITCH;
  if (dG < dRB) { centre = gc * PITCH; return vec2(dG, 2.0); }
  centre = n * PITCH;
  return vec2(dRB, mod(n.x + n.y, 2.0));
}

vec3 envRoom(vec3 d) {
  vec3 c = mix(vec3(0.006, 0.006, 0.008), vec3(0.03, 0.034, 0.05), saturate(d.y));
  c += vec3(1.0, 0.86, 0.7) * 1.6 * pow(max(dot(d, normalize(vec3(-0.5, 0.7, 0.5))), 0.0), 60.0);
  c += vec3(0.4, 0.55, 1.0) * 0.5 * pow(max(dot(d, normalize(vec3(0.6, 0.35, -0.7))), 0.0), 30.0);
  c = mix(c, c * vec3(1.9, 1.35, 0.8) + vec3(0.02, 0.012, 0.004), uWarm);
  return c;
}

// light given off by one emitter plane, blurred by `soft` micrometres
vec3 emitGlow(vec2 w, float soft, float foot) {
  vec2 c;
  vec2 s = subpixel(w, c);
  vec3 dv = drive(c - uOrigin);
  float cov = smoothstep(soft + foot, -soft - foot, s.x);
  vec3 col = vec3(0.0);
  if (s.y < 0.5) col.r = dv.r * 5.0; else if (s.y < 1.5) col.b = dv.b * 5.0; else col.g = dv.g * 4.4;
  float res = smoothstep(PITCH * 0.6, PITCH * 0.2, foot + soft * 0.8 + uSoftK * 45.0);
  return mix(drive(w - uOrigin) * mix(1.0, 0.72, uHeart), col * cov, res);
}

// the emitting layer itself, with its dark pixel-defining banks
vec3 emitters(vec3 p, vec3 rd, float foot) {
  vec2 w = p.xz + uOrigin;
  vec2 c;
  vec2 s = subpixel(w, c);
  float res = smoothstep(PITCH * 0.55, PITCH * 0.18, foot + uSoftK * 45.0);
  vec3 dv = drive(c - uOrigin);
  vec3 emit = vec3(0.0);
  vec3 tintOff = s.y < 0.5 ? vec3(0.04, 0.01, 0.012) : (s.y < 1.5 ? vec3(0.008, 0.012, 0.034) : vec3(0.008, 0.026, 0.016));
  float inside = smoothstep(foot, -foot, s.x);
  // organic film is not perfectly even: crystalline mottling and a bright rounded edge
  float grain = 0.6 + 0.55 * fbm(w * 0.55, 4) + 0.3 * smoothstep(0.62, 0.8, vnoise(w * 1.7));
  float bevel = 0.42 + 0.58 * smoothstep(0.0, -11.0, s.x);
  bevel *= 1.0 + 0.5 * smoothstep(3.0, 0.5, abs(s.x + 2.0));
  if (s.y < 0.5) emit.r = dv.r; else if (s.y < 1.5) emit.b = dv.b; else emit.g = dv.g;
  vec3 col = (emit * 3.1 * mix(1.65, grain * bevel, uBuild) + tintOff * 0.35) * inside;
  // banks: dark polymer with a rim of caught light
  float bank = 1.0 - inside;
  float rim = exp(-max(s.x, 0.0) * 0.55);
  vec3 spill = emitGlow(w, 4.0, foot);
  col += bank * (vec3(0.0035, 0.0028, 0.0025) * (0.5 + fbm(w * 0.9, 3)) + spill * 0.12 * rim + vec3(0.02, 0.018, 0.016) * smoothstep(1.6, 0.4, abs(s.x - 2.2)) * (0.4 + 0.6 * vnoise(w * 0.3))) * mix(0.15, 1.0, uBuild);
  vec3 avg = drive(p.xz) * mix(1.0, 0.72, uHeart);
  return mix(avg, col, res);
}

// thin-film transistor backplane under the emitters: a real relief a few micrometres deep
const float BP_BASE = -641.0;
const float BP_TOP = -638.4;

// height above BP_BASE (um) and material at a point of the pixel cell
float bpShape(vec2 w, float aa, out vec3 a, out float mt, out float ro) {
  vec2 g = w / PITCH;
  vec2 cell = floor(g), q = (g - cell) * PITCH;
  if (mod(cell.x, 2.0) > 0.5) q.x = PITCH - q.x;
  float h = 0.0;
  a = vec3(0.026, 0.024, 0.032) + vec3(0.012, 0.03, 0.022) * vnoise(w * 0.05); // thin-film tinted oxide
  mt = 0.0; ro = 0.22;
  // fine routing under the planarisation layer
  float fine = abs(fract(q.y / 3.4) - 0.5) * 3.4 - 0.55;
  float mf = smoothstep(aa, -aa, fine) * step(0.55, hash12(vec2(floor(q.y / 3.4), floor(q.x / 13.0) + cell.x * 7.0)));
  h += mf * 0.18; a = mix(a, vec3(0.1, 0.085, 0.07), mf); mt = max(mt, mf * 0.7);
  // gate / scan lines (molybdenum), horizontal
  float scan = min(min(abs(q.y - 7.0) - 2.1, abs(q.y - 15.5) - 1.1), abs(q.y - 48.5) - 1.6);
  float m = smoothstep(aa, -aa, scan);
  h += m * 0.75; a = mix(a, vec3(0.3, 0.31, 0.33), m); mt = max(mt, m); ro = mix(ro, 0.34, m);
  // poly-silicon channels
  float si = min(sdRRect(q - vec2(20.0, 22.0), vec2(9.0, 1.3), 1.0), sdRRect(q - vec2(28.0, 28.0), vec2(1.3, 8.0), 1.0));
  si = min(si, sdRRect(q - vec2(38.0, 36.0), vec2(11.0, 1.3), 1.0));
  si = min(si, sdRRect(q - vec2(18.0, 38.0), vec2(1.3, 6.5), 1.0));
  float ms = smoothstep(aa, -aa, si);
  h += ms * 0.45; a = mix(a, vec3(0.1, 0.16, 0.27), ms); ro = mix(ro, 0.3, ms);
  // storage capacitor plate
  float cap = sdRRect(q - vec2(36.0, 24.5), vec2(8.5, 7.0), 2.0);
  float mc = smoothstep(aa, -aa, cap);
  h += mc * 0.8; a = mix(a, vec3(0.5, 0.34, 0.13), mc); mt = max(mt, mc * 0.9); ro = mix(ro, 0.3, mc);
  // via array on the capacitor
  vec2 vg = (q - vec2(36.0, 24.5)) / 3.0;
  float holes = max(length(fract(vg) - 0.5) * 3.0 - 0.7, cap + 1.6);
  float mh = smoothstep(aa, -aa, holes);
  h -= mh * 0.5; a = mix(a, vec3(0.66, 0.5, 0.24), mh);
  // source/drain metal (titanium-aluminium) and data lines, vertical
  float data = min(abs(q.x - 5.0) - 1.7, abs(q.x - 11.0) - 1.3);
  float conn = min(sdRRect(q - vec2(15.0, 22.0), vec2(5.0, 2.0), 1.0), sdRRect(q - vec2(46.0, 36.0), vec2(2.6, 9.0), 1.2));
  float md = smoothstep(aa, -aa, min(data, conn));
  h += md * 1.35; a = mix(a, vec3(0.6, 0.59, 0.56), md); mt = max(mt, md); ro = mix(ro, 0.26, md);
  // pillars up to the anode
  float via = min(length(q - vec2(46.0, 45.0)) - 2.6, min(length(q - vec2(28.0, 22.0)) - 1.4, length(q - vec2(18.0, 31.0)) - 1.2));
  float mv = smoothstep(aa, -aa, via);
  h = mix(h, 2.3, mv); a = mix(a, vec3(0.74, 0.56, 0.27), mv); mt = max(mt, mv); ro = mix(ro, 0.24, mv);
  return h;
}

// march the ray through the relief; returns the world point hit
vec3 bpMarch(vec3 o, vec3 d, float aa) {
  float t0 = max((BP_TOP - o.y) / d.y, 0.0);
  float t1 = (BP_BASE - o.y) / d.y;
  const int N = 36;
  float prevT = t0, prevD = 1.0;
  vec3 a; float mt, ro;
  for (int i = uZero; i <= N; i++) {
    float t = mix(t0, t1, float(i) / float(N));
    vec3 p = o + d * t;
    float dh = p.y - (BP_BASE + bpShape(p.xz + uOrigin, aa, a, mt, ro));
    if (dh <= 0.0) {
      float tt = mix(prevT, t, prevD / max(prevD - dh, 1e-5));
      return o + d * tt;
    }
    prevT = t; prevD = dh;
  }
  return o + d * t1;
}

vec3 backplane(vec3 o, vec3 d, float foot) {
  float aa = max(foot, 0.12);
  vec3 p = bpMarch(o, d, aa);
  vec2 w = p.xz + uOrigin;
  vec3 alb; float metal, rough;
  float h0 = bpShape(w, aa, alb, metal, rough);
  vec3 a2; float m2, r2;
  float e = max(0.22, aa);
  float hx = bpShape(w + vec2(e, 0.0), aa, a2, m2, r2);
  float hz = bpShape(w + vec2(0.0, e), aa, a2, m2, r2);
  vec3 n = normalize(vec3(-(hx - h0), e * 1.1, -(hz - h0)));
  n = normalize(n + vec3(vnoise(w * 1.4) - 0.5, 0.0, vnoise(w * 1.4 + 7.0) - 0.5) * 0.14);
  vec3 V = -d;
  vec3 F0 = mix(vec3(0.04), alb, metal);
  // soft self-shadow along the key light
  vec3 L1 = normalize(vec3(-0.7, 0.42, 0.55));
  float sh = 1.0;
  for (int i = uZero; i < 8; i++) {
    float s = 0.35 + float(i) * 0.55;
    vec3 q = vec3(p.x, BP_BASE + h0 + 0.05, p.z) + L1 * s;
    float hh = BP_BASE + bpShape(q.xz + uOrigin, aa + 0.2, a2, m2, r2);
    sh = min(sh, saturate((q.y - hh) / (0.16 * s) + 0.35));
  }
  // red light leaking down from the emitters, plus cool side light
  vec3 glow = emitGlow(w, 14.0, foot);
  vec3 col = brdf(n, V, normalize(vec3(0.3, 0.9, 0.2)), alb, rough, F0, metal, vec3(0.7, 0.74, 0.85) * 1.7);
  col += brdf(n, V, L1, alb, rough, F0, metal, vec3(1.0, 0.7, 0.46) * 6.0) * sh;
  col += brdf(n, V, normalize(vec3(0.5, 0.22, -0.84)), alb, rough, F0, metal, vec3(0.45, 0.62, 1.0) * 3.2);
  float ao = 0.45 + 0.55 * saturate(h0 / 1.1);
  col += alb * vec3(0.1, 0.09, 0.1) * ao;
  col += (alb * 0.28 + F0 * 0.14) * glow * 0.45 * ao;
  col += envBRDF(F0, rough, saturate(dot(n, V))) * envRoom(reflect(d, n)) * 1.3;
  // thin-film interference over the oxide
  vec3 irid = 0.5 + 0.5 * cos(TAU * (vnoise(w * 0.045) * 1.7 + dot(n, V) * 0.8 + vec3(0.0, 0.33, 0.67)));
  col += irid * (1.0 - metal) * 0.012;
  float res = smoothstep(14.0, 4.0, foot + uSoftK * 22.0);
  return mix(mix(vec3(0.07, 0.05, 0.04), vec3(0.007, 0.007, 0.01), uSoftK) + drive(p.xz) * 0.05, col, res);
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  vec3 acc = vec3(0.0);
  float tr = 1.0;
  float depth = -1.0;
  vec3 d = rd;
  vec3 o = ro;
  float travelled = 0.0;
  if (rd.y > -0.02) return vec4(envRoom(rd) * 0.5, 4000.0);

  // 1. top surface of the cover glass: anti-reflection tint, scratches, a water droplet's edge
  if (ro.y > 0.0) {
    float t = -ro.y / rd.y;
    vec3 p = ro + rd * t;
    vec2 w = p.xz + uOrigin;
    float foot = pxAt(t);
    float F = 0.02 + 0.98 * pow(1.0 - saturate(-rd.y), 5.0);
    vec3 refl = envRoom(reflect(rd, vec3(0, 1, 0)));
    float thin = 0.5 + 0.5 * cos(TAU * (fbm(w * 0.004, 3) * 1.4 + vec3(0.0, 0.33, 0.67).x));
    acc += tr * refl * F * mix(vec3(0.7, 0.85, 1.0), vec3(0.95, 0.7, 1.0), thin) * mix(0.25, 1.0, uBuild);
    float sc = 0.0;
    for (int k = uZero; k < 3; k++) {
      float s = k == 0 ? 220.0 : (k == 1 ? 410.0 : 130.0);
      vec2 g = w / s + float(k) * 5.3;
      vec2 id = floor(g), f = fract(g) - 0.5;
      vec3 h = hash32(id + float(k) * 13.0);
      if (h.z > 0.45) continue;
      float a = h.x * PI;
      vec2 dir = vec2(cos(a), sin(a));
      vec2 q = f - (h.xy - 0.5) * 0.4;
      float across = abs(dot(q, vec2(-dir.y, dir.x)) + 0.05 * dot(q, dir) * dot(q, dir)) * s;
      sc += smoothstep(0.9 + foot, 0.0, across) * smoothstep(0.4, 0.15, abs(dot(q, dir))) * min(1.0, 1.4 / (1.0 + foot));
    }
    acc += tr * vec3(0.5, 0.45, 0.42) * sc * 0.09 * uBuild;
    // refract into the glass
    d = refract(rd, vec3(0, 1, 0), 1.0 / 1.5);
    o = p;
    travelled = t;
    tr *= 1.0 - F;
  }

  // 2. layers below, front to back
  const float LY[7] = float[7](-300.0, -470.0, -540.0, -592.0, -606.0, -620.0, -640.0);
  vec3 lastP = o;
  float camY = o.y;
  for (int i = uZero; i < 7; i++) {
    if (LY[i] >= camY - 0.001) continue;
    float t = (LY[i] - o.y) / d.y;
    if (t < 0.0) continue;
    vec3 p = o + d * t;
    float tt = travelled + t;
    float foot = pxAt(tt) / max(-d.y, 0.2);
    vec2 w = p.xz + uOrigin;
    // soft light rising from the emitters through the clear layers
    float above = LY[i] - Y_EMIT;
    if (above > 0.0 && i < 5) {
      acc += tr * emitGlow(w, above * 0.35 + 3.0, foot) * 0.05 * exp(-above / 120.0) * uBuild;
    }
    if (i == 0) {
      // dust and a microbubble trapped in the optical adhesive
      vec2 g = w / 90.0;
      vec3 h = hash32(floor(g));
      if (h.z > 0.9 && uBuild > 0.5) {
        float r = 2.0 + 7.0 * h.x * h.x;
        float dd = length((fract(g) - 0.5 - (h.xy - 0.5) * 0.6) * 90.0);
        acc += tr * vec3(0.09, 0.07, 0.06) * smoothstep(2.0 + foot, 0.0, abs(dd - r)) * 0.8;
        tr *= 1.0 - 0.25 * smoothstep(r + foot, r - foot, dd);
      }
    } else if (i == 1) {
      // polariser: stretched polymer, iodine chains all aligned one way
      vec2 q = rot(0.62) * w;
      float s = vnoise(vec2(q.x * 0.33, q.y * 0.012)) * 0.6 + vnoise(vec2(q.x * 1.1, q.y * 0.04)) * 0.4;
      float res = smoothstep(4.0, 1.0, foot + uSoftK * 8.0) * uBuild;
      tr *= mix(0.86, 0.74 + 0.22 * s, res);
      acc += tr * vec3(0.012, 0.015, 0.022) * pow(s, 3.0) * res * 1.6;
      acc += tr * vec3(0.10, 0.09, 0.12) * pow(saturate(1.0 - abs(dot(reflect(d, vec3(0, 1, 0)).xz, vec2(0.8, 0.6)))), 12.0) * 0.1 * uBuild;
    } else if (i == 2) {
      // touch sensor: metal mesh that follows the gaps between pixels, forming large diamonds
      vec2 g = rot(0.7853981) * w / (PITCH * 2.828);
      vec2 f = abs(fract(g) - 0.5);
      float line = (0.5 - max(f.x, f.y)) * PITCH * 2.828;
      float soft = foot + uSoftK * 45.0;
      float m = smoothstep(1.7 + soft * 0.7, 1.7 - soft * 0.7, line) * min(1.0, 3.4 / (3.4 + soft));
      float gap = step(0.94, hash12(floor(g * 8.0)));
      m *= (1.0 - gap) * (1.0 - 0.85 * uSoftK) * uBuild;      // lost in the defocus before the lens is close enough
      vec3 n = normalize(vec3(0.5 * (f.x > f.y ? sign(fract(g.x) - 0.5) : 0.0), 1.0, 0.3));
      vec3 metal = brdf(n, -d, normalize(vec3(-0.5, 0.6, 0.6)), vec3(0.6), 0.3, vec3(0.78, 0.7, 0.55), 1.0, vec3(1.0, 0.85, 0.65) * 2.0);
      metal += vec3(0.78, 0.6, 0.4) * envRoom(reflect(d, n)) + emitGlow(w, 8.0, foot) * 0.05;
      acc += tr * m * metal * 0.7;
      tr *= 1.0 - m * 0.92;
    } else if (i == 3) {
      // thin-film encapsulation: faint interference colour from nanometre layers
      float th = fbm(w * 0.006 + 3.0, 3) * 3.0;
      vec3 irid = 0.5 + 0.5 * cos(TAU * (th + vec3(0.0, 0.33, 0.67)));
      float F = 0.015 + 0.2 * pow(1.0 - saturate(-d.y), 3.0);
      acc += tr * irid * F * 0.06 * uBuild;
      tr *= 0.98;
    } else if (i == 4) {
      // semi-transparent cathode
      acc += tr * envRoom(reflect(d, vec3(0, 1, 0))) * 0.05 * uBuild;
      tr *= 0.95;
    } else if (i == 5) {
      vec2 c; vec2 s = subpixel(w, c);
      acc += tr * emitters(p, d, foot);
      // anode and bank are opaque except for narrow clear gaps between pixels
      float clear = smoothstep(2.5, 4.5, s.x) * smoothstep(PITCH * 0.3, PITCH * 0.1, foot + uSoftK * 45.0) * uBuild;
      float opacity = 1.0 - 0.86 * clear;
      if (depth < 0.0) depth = tt;
      tr *= 1.0 - opacity;
      if (camY < Y_EMIT + 0.5) tr = 1.0;
    } else {
      acc += tr * backplane(o, d, foot);
      if (depth < 0.0) depth = tt;
      tr = 0.0;
      break;
    }
    lastP = p;
    if (tr < 0.01) break;
  }
  if (depth < 0.0) depth = travelled + 600.0;
  // amber polyimide seen when the lens is already below the transistors
  if (camY < -640.0) {
    float g = fbm(rd.xz * 14.0 + ro.xz * 0.2, 4);
    acc = mix(vec3(0.05, 0.018, 0.002), vec3(0.24, 0.1, 0.012), g * g);
    depth = uFocus;
  }
  return vec4(acc, depth);
}
