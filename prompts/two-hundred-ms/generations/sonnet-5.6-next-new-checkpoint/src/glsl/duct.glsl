// Inside a buried street duct. Units metres; the duct runs along -z.
uniform float uPulse;   // z position of our light
const float R = 0.052;
const vec3 AMB = vec3(1.0, 0.50, 0.13);

// cable centres in the cross-section and their radii
const vec3 CAB[4] = vec3[4](vec3(-0.006, -0.0385, 0.0120), vec3(0.021, -0.0360, 0.0092), vec3(-0.030, -0.0300, 0.0085), vec3(0.012, -0.0170, 0.0058));

float iCylZ(vec3 ro, vec3 rd, vec2 c, float r, bool inside) {
  vec2 o = ro.xy - c;
  float a = dot(rd.xy, rd.xy), b = dot(o, rd.xy), cc = dot(o, o) - r * r;
  float disc = b * b - a * cc;
  if (disc < 0.0 || a < 1e-8) return -1.0;
  float s = sqrt(disc);
  float t = inside ? (-b + s) / a : (-b - s) / a;
  return t > 0.0 ? t : -1.0;
}

// cables wander a little along the run
vec2 sway(int i, float z) { return vec2(sin(z * (2.1 + float(i)) + float(i) * 2.0) * 0.0028, sin(z * (3.3 - float(i) * 0.4) + float(i)) * 0.0014); }

vec3 envDuct(vec3 d) { return vec3(0.004, 0.003, 0.0025) + vec3(0.02, 0.011, 0.005) * pow(max(-d.z, 0.0), 4.0); }

vec3 shadeAt(vec3 p, vec3 n, vec3 rd, int m, out float refl) {
  vec3 alb = vec3(0.1); float rough = 0.4; vec3 F0 = vec3(0.04);
  vec3 emis = vec3(0.0);
  refl = 0.0;
  float ang = atan(p.y, p.x);
  if (m == 0) {
    // ribbed polyethylene conduit, grit and condensation
    float rib = sin(p.z * TAU / 0.021);
    n = normalize(n + vec3(0.0, 0.0, cos(p.z * TAU / 0.021) * 0.32));
    float silt = smoothstep(0.35, 0.75, fbm(vec2(ang * 7.0, p.z * 24.0), 5)) * smoothstep(0.1, -0.9, n.y * -1.0 + 0.0);
    alb = mix(vec3(0.30, 0.075, 0.018), vec3(0.09, 0.06, 0.035), smoothstep(0.45, 0.7, fbm(vec2(ang * 3.0, p.z * 6.0), 4)));
    alb *= 0.8 + 0.2 * rib;
    alb = mix(alb, vec3(0.13, 0.1, 0.065) * (0.5 + vnoise(vec2(ang * 90.0, p.z * 600.0))), silt * 0.7);
    rough = 0.32;
    vec2 g = vec2(ang * R / 0.0042, p.z / 0.0042);
    vec3 h = hash32(floor(g) + 5.0);
    vec2 f = fract(g) - 0.5 - (h.xy - 0.5) * 0.5;
    if (h.z > 0.72) {
      float k = smoothstep(0.3 * h.x + 0.08, 0.02, length(f));
      vec3 tg = normalize(vec3(-p.y, p.x, 0.0));
      n = normalize(n + (tg * f.x + vec3(0.0, 0.0, 1.0) * f.y) * k * 4.0);
      rough = mix(rough, 0.05, k); F0 = mix(F0, vec3(0.2), k);
    }
    // coupling joint every metre and a half
    float j = abs(fract(p.z / 1.5) - 0.5) * 1.5;
    if (j < 0.035) { alb = vec3(0.03, 0.03, 0.034); n = normalize(n + vec3(0.0, 0.0, (fract(p.z / 1.5) - 0.5) * 20.0)); rough = 0.25; }
  } else {
    int i = m - 1;
    if (i == 0) alb = vec3(0.62, 0.42, 0.015); else if (i == 1) alb = vec3(0.012); else if (i == 2) alb = vec3(0.014); else alb = vec3(0.04, 0.12, 0.35);
    alb *= 0.75 + 0.4 * vnoise(vec2(p.z * 160.0, ang * 4.0));
    rough = 0.26;
    // printed length marks, as plain ticks
    if (i == 1 && fract(p.z / 0.12) < 0.18 && abs(n.y - 0.9) < 0.07) alb = vec3(0.5);
  }
  vec3 V = -rd;
  vec3 col = vec3(0.0);
  // a soft lamp travelling with the lens, and the glow of our own light in the yellow cable
  vec3 L = uRo + vec3(-0.02, 0.028, -0.02) - p; float d = length(L); L /= d;
  col += brdf(n, V, L, alb, rough, F0, 0.0, vec3(0.75, 0.82, 1.0) * 0.0075 / (d * d + 0.004));
  vec3 cp = vec3(CAB[0].xy + sway(0, uPulse), uPulse);
  vec3 Lp = cp - p; float dp = length(Lp); Lp /= dp;
  col += brdf(n, V, Lp, alb, rough, F0, 0.0, AMB * 0.05 / (dp * dp + 0.002));
  // far light: the next chamber
  col += brdf(n, V, vec3(0.0, 0.25, -0.97), alb, rough, F0, 0.0, vec3(1.0, 0.66, 0.36) * 0.35 * smoothstep(1.0, -3.0, p.z - uRo.z));
  col += alb * vec3(0.006, 0.006, 0.007);
  if (m == 1) {
    // light leaking through the jacket where the fibre carries our symbols
    float behind = p.z - uPulse;
    if (behind > 0.0) {
      float sym = 0.35 + 0.65 * hash12(vec2(floor(behind / 0.018), 3.0));
      emis += AMB * exp(-behind / 0.32) * sym * 1.5 * smoothstep(0.0, 0.006, behind) * (0.5 + 0.5 * saturate(n.y));
    }
  }
  refl = m == 0 ? 0.0 : 0.04;
  return col + emis;
}

int trace(vec3 ro, vec3 rd, out float tHit, out vec3 n) {
  float t = iCylZ(ro, rd, vec2(0.0), R, true);
  int m = -1; tHit = 6.0; n = vec3(0.0);
  if (t > 0.0 && t < tHit) { tHit = t; m = 0; vec3 p = ro + rd * t; n = vec3(-p.xy / R, 0.0); }
  for (int i = uZero; i < 4; i++) {
    // follow the sway by refining the centre once at the hit depth
    vec2 c = CAB[i].xy + sway(i, ro.z + rd.z * 0.15);
    float tc = iCylZ(ro, rd, c, CAB[i].z, false);
    if (tc > 0.0) {
      c = CAB[i].xy + sway(i, ro.z + rd.z * tc);
      tc = iCylZ(ro, rd, c, CAB[i].z, false);
      if (tc > 0.0 && tc < tHit) { tHit = tc; m = i + 1; vec3 p = ro + rd * tc; n = vec3((p.xy - c) / CAB[i].z, 0.0); }
    }
  }
  // standing water in the invert
  if (rd.y < 0.0) {
    float tw = (-0.0462 - ro.y) / rd.y;
    if (tw > 0.0 && tw < tHit) { tHit = tw; m = 9; n = vec3(0.0, 1.0, 0.0); }
  }
  return m;
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  float t; vec3 n;
  int m = trace(ro, rd, t, n);
  vec3 col = envDuct(rd);
  float depth = t;
  if (m >= 0) {
    vec3 p = ro + rd * t;
    if (m == 9) {
      n = normalize(vec3(noised(p.xz * 90.0 + uTime).y * 0.012, 1.0, noised(p.xz * 90.0 - uTime).z * 0.012));
      vec3 rr = reflect(rd, n);
      float t2; vec3 n2;
      int m2 = trace(p + n * 0.0005, rr, t2, n2);
      float refl;
      vec3 rc = (m2 >= 0 && m2 != 9) ? shadeAt(p + rr * t2, n2, rr, m2, refl) : envDuct(rr);
      float F = 0.03 + 0.9 * pow(1.0 - saturate(dot(n, -rd)), 4.0);
      col = vec3(0.004, 0.003, 0.002) + rc * (F + 0.12);
    } else {
      float refl;
      col = shadeAt(p, n, rd, m, refl);
      vec3 rr = reflect(rd, n);
      col += envDuct(rr) * 0.6;
    }
  }
  // humid air glowing around the passing light
  vec3 c = vec3(CAB[0].xy + vec2(0.0, 0.011), uPulse);
  float tc = clamp(dot(c - ro, rd), 0.0, t);
  float dd = length(ro + rd * tc - c);
  col += AMB * 0.00004 / (dd * dd + 0.00012) * 0.12;
  col = mix(col, vec3(0.01, 0.007, 0.005), 1.0 - exp(-depth * 0.35));
  return vec4(col, depth);
}
