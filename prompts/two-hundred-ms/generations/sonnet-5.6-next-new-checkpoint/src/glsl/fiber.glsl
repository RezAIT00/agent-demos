// Inside a single-mode fibre, units micrometres, axis along +z.
// core radius 4.5, cladding 62.5, acrylate coating 125. One guided mode (LP01), no zig-zag rays.
uniform float uTravel;     // how far the carrier has advanced along z (fast: motion blur averages it)
uniform float uSlow;       // and the symbol pattern, slow enough that nothing flickers
uniform float uGlass;      // visibility of interfaces
uniform float uBundle;     // how much of the neighbouring fibres in the gel is in view

const float A = 4.5;
const float RCL = 62.5;
const float RCO = 125.0;
const float W = 5.25;      // mode field radius at 1550 nm

vec2 iCylZ(vec2 o, vec2 d, float r) {
  float a = dot(d, d), b = dot(o, d), c = dot(o, o) - r * r;
  float disc = b * b - a * c;
  if (disc < 0.0 || a < 1e-9) return vec2(1e9, -1e9);
  float s = sqrt(disc);
  return vec2(-b - s, -b + s) / a;
}

vec3 envGel(vec3 d) {
  vec3 c = mix(vec3(0.0025, 0.0035, 0.0055), vec3(0.012, 0.018, 0.028), saturate(d.y * 0.5 + 0.5));
  c += vec3(0.9, 0.75, 0.55) * 0.7 * pow(max(dot(d, normalize(vec3(-0.5, 0.7, 0.35))), 0.0), 20.0);
  c += vec3(0.35, 0.5, 0.9) * 0.4 * pow(max(dot(d, normalize(vec3(0.7, -0.2, -0.6))), 0.0), 12.0);
  return c;
}

// the other fibres of the unit, loose in their gel; fibre 0 is ours
vec3 fibreColor(int i) {
  const vec3 C[11] = vec3[11](vec3(0.8, 0.28, 0.015), vec3(0.03, 0.36, 0.07), vec3(0.2, 0.09, 0.025), vec3(0.28, 0.29, 0.3), vec3(0.75, 0.75, 0.72),
    vec3(0.62, 0.025, 0.02), vec3(0.02, 0.02, 0.022), vec3(0.82, 0.62, 0.02), vec3(0.28, 0.06, 0.45), vec3(0.85, 0.25, 0.36), vec3(0.04, 0.42, 0.48));
  return C[i];
}

// extruded acrylate lying in its gel: draw lines along the fibre, a clinging film, specks in the film
vec3 coatSkin(vec3 p, inout vec3 n) {
  float az = atan(n.y, n.x);
  float lines = vnoise(vec2(az * 48.0, p.z * 0.004)) - 0.5;
  float film = vnoise(vec2(az * 6.0, p.z * 0.014)) * 0.65 + vnoise(vec2(az * 17.0, p.z * 0.045)) * 0.35 - 0.5;
  float speck = smoothstep(0.8, 0.92, vnoise(vec2(az * 34.0, p.z * 0.14))) * smoothstep(0.45, 0.65, vnoise(vec2(az * 5.0, p.z * 0.01)));
  n = normalize(n + vec3(-n.y, n.x, 0.0) * (lines * 0.2 + film * 0.5) + vec3(0.0, 0.0, 1.0) * (vnoise(vec2(az * 9.0, p.z * 0.028)) - 0.5) * 0.34);
  return vec3(1.0 + lines * 0.4 + film * 0.55, speck, film);
}

float neighbours(vec3 ro, vec3 rd, float tmax, out vec3 n, out int id) {
  float best = tmax; id = -1; n = vec3(0.0, 1.0, 0.0);
  for (int i = uZero; i < 11; i++) {
    float fi = float(i);
    float a = fi < 5.0 ? fi * 1.2566 + 0.5 : (fi - 5.0) * 1.0472 + 0.1;
    float r = fi < 5.0 ? 262.0 : 505.0;
    vec2 c = vec2(cos(a), sin(a)) * r;
    vec2 wob = vec2(sin(ro.z * 0.0012 + fi * 2.0), cos(ro.z * 0.0009 + fi)) * 14.0;
    vec2 h = iCylZ(ro.xy - c - wob, rd.xy, RCO - 1.0);
    if (h.x < h.y && h.x > 0.0 && h.x < best) {
      best = h.x; id = i;
      n = vec3((ro.xy + rd.xy * h.x - c - wob) / (RCO - 1.0), 0.0);
    }
  }
  return best;
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  vec2 o = ro.xy, d = rd.xy;
  float r0 = length(o);
  vec3 col = vec3(0.0);
  vec3 thr = vec3(1.0);
  float depth = 900.0;
  bool inGlass = r0 < RCL;
  // crossing the cladding and coating surfaces changes nothing abruptly
  float inside = smoothstep(RCL + 9.0, RCL - 9.0, r0);

  vec3 bg = envGel(rd) * mix(0.35, 1.0, smoothstep(RCO - 14.0, RCO + 34.0, r0));
  float tmax = 2600.0;
  float tN = 1e9, wN = 0.0;  // nearest neighbouring fibre along this ray, and how clearly it still shows
  if (uBundle > 0.001) {
    vec3 plain = bg;
    float plainMax = tmax, plainDepth = depth;
    vec3 n; int id;
    float t = neighbours(ro, rd, 60000.0, n, id);
    if (id >= 0) {
      vec3 p = ro + rd * t;
      vec3 sk = coatSkin(p, n);
      vec3 alb = fibreColor(id);
      alb = mix(alb, vec3(dot(alb, vec3(0.3, 0.55, 0.15))), 0.32) * 0.8 * sk.x;
      vec3 c = brdf(n, -rd, normalize(vec3(-0.5, 0.7, 0.35)), alb, 0.3 - 0.2 * sk.z, vec3(0.045), 0.0, vec3(1.0, 0.85, 0.65) * 1.4);
      c += vec3(0.10, 0.12, 0.14) * sk.y;
      c += alb * 0.22 * pow(saturate(dot(n, -rd)), 1.5) + alb * vec3(0.05, 0.07, 0.1) + envBRDF(vec3(0.045), 0.2, saturate(dot(n, -rd))) * envGel(reflect(rd, n)) * 3.0;
      // far down the bundle the others melt away entirely, so nothing draws a shape at the vanishing point
      float w = smoothstep(3000.0, 1300.0, t);
      bg = mix(bg, mix(c, bg, 1.0 - exp(-t * 0.00022)), w);
      tmax = t; depth = min(t, 6000.0);
      if (uBundle >= 0.5) { tN = t; wN = w; }
    }
    // gel: soft suspended specks
    for (int k = uZero; k < 3; k++) {
      float t2 = 220.0 + float(k) * 310.0;
      if (t2 > tmax) break;
      vec3 p = ro + rd * t2;
      vec3 g = p / 90.0;
      vec3 h = hash33(floor(g) + float(k) * 7.0);
      float dd = length(fract(g) - 0.25 - h * 0.5);
      if (h.x > 0.86) bg += vec3(0.05, 0.07, 0.09) * smoothstep(0.09, 0.0, dd) * 0.7;
    }
    bg = mix(plain, bg, uBundle);
    if (uBundle < 0.5) { tmax = plainMax; depth = plainDepth; }
  }

  // acrylate coating: coloured, translucent
  vec2 hco = iCylZ(o, d, RCO);
  vec2 hcl = iCylZ(o, d, RCL);
  // Seen from outside, our fibre runs on to the vanishing point and sinks into the haze with distance.
  float hidden = hco.x > tN ? wN : 0.0;      // a neighbour in front of us
  bool throughCoat = hco.x < hco.y && hco.y > 0.0 && hco.x < 1e8 && hidden < 0.999;
  if (throughCoat) {
    float enter = max(hco.x, 0.0), exit_ = min(hco.y, min(tN > enter ? tN : 1e9, enter + 2600.0));
    float haze = exp(-enter * 0.00022) * (1.0 - hidden);
    if (r0 < RCL) haze *= exp(-max(hcl.y - 700.0, 0.0) * 0.0016);
    float inClad = max(0.0, min(hcl.y, exit_) - max(hcl.x, enter));
    float coat = max(0.0, exit_ - enter - inClad);
    vec3 tint = vec3(0.07, 0.17, 0.40);      // our fibre is the blue one
    float dens = 1.0 - exp(-coat * 0.011);
    if (hco.x > 0.0) {
      vec3 p = ro + rd * hco.x;
      vec3 n = vec3(p.xy / RCO, 0.0);
      vec3 sk = coatSkin(p, n);
      float F = 0.04 + 0.96 * pow(1.0 - saturate(dot(n, -rd)), 5.0);
      vec3 surf = brdf(n, -rd, normalize(vec3(-0.5, 0.7, 0.35)), tint * 0.8 * sk.x, 0.26 - 0.18 * sk.z, vec3(0.045), 0.0, vec3(1.0, 0.85, 0.65) * 1.6);
      surf += vec3(0.09, 0.115, 0.15) * sk.y;
      surf += envGel(reflect(rd, n)) * F * 3.0;
      surf += tint * 0.16 * pow(saturate(dot(n, -rd)), 1.5);
      col += surf * uGlass * smoothstep(0.0, 42.0, r0 - RCO) * haze;
      depth = min(depth, hco.x);
    }
    thr *= mix(vec3(1.0), mix(vec3(1.0), tint * 1.6, dens), haze);
    col += thr * tint * dens * 0.025 * (1.0 + 0.5 * vnoise(vec2((ro.z + rd.z * enter) * 0.03, 1.0))) * haze;
  }

  vec3 inner = mix(mix(vec3(1.0), thr, 0.45), vec3(1.0), inside);
  // cladding surface (glass to coating) and faint streaks in the pure silica
  if (hcl.x < hcl.y) {
    for (int k = uZero; k < 2; k++) {
      float t = k == 0 ? hcl.x : hcl.y;
      if (t <= 0.0) continue;
      vec3 p = ro + rd * t;
      vec3 n = vec3(p.xy / RCL, 0.0);
      float g = 1.0 - abs(dot(n, rd));
      float F = 0.008 + 0.55 * pow(g, 6.0);
      // (far off, the streaks average out)
      float streak = t < 3000.0 ? mix(0.7 + 0.6 * vnoise(vec2(atan(n.y, n.x) * 40.0, p.z * 0.012)), 1.0, smoothstep(600.0, 3000.0, t)) : 1.0;
      col += inner * (envGel(reflect(rd, n)) * 1.6 + vec3(0.12, 0.19, 0.30) * pow(g, 3.0) * 0.12) * F * 6.0 * streak * uGlass
        * exp(-max(t - 900.0, 0.0) * 0.0025 * smoothstep(RCL, RCO + 20.0, r0)) * (t > tN ? 1.0 - wN : 1.0);
      if (k == 0) depth = min(depth, t);
    }
  }

  // the core boundary: an index step of only 0.36 percent, drawn faintly
  vec2 hc = iCylZ(o, d, A);
  if (hc.x < hc.y) {
    for (int k = uZero; k < 2; k++) {
      float t = k == 0 ? hc.x : hc.y;
      if (t <= 0.0 || t > tmax) continue;
      vec3 p = ro + rd * t;
      vec3 n = vec3(p.xy / A, 0.0);
      float g = 1.0 - abs(dot(n, rd));
      float band = 0.75 + 0.5 * vnoise(vec2(atan(n.y, n.x) * 14.0, p.z * 0.35));
      col += inner * vec3(0.35, 0.5, 0.75) * pow(g, 3.0) * 0.12 * band * exp(-t * 0.006) * uGlass;
    }
  }

  // ---- the one guided mode: a Gaussian spot with an evanescent tail into the cladding
  {
    vec2 h = iCylZ(o, d, 17.0);
    float t0 = max(h.x, 0.0), t1 = min(h.y, min(tmax, 900.0));
    if (t0 < t1) {
      const int N = 56;
      float jit = hash13(vec3(gl_FragCoord.xy, uJitter.x * 53.0 + uTime));
      float len = t1 - t0;
      vec3 acc = vec3(0.0);
      float prev = t0;
      for (int i = uZero; i < N; i++) {
        float u = (float(i) + jit) / float(N);
        float t = t0 + len * u * u;               // denser close to the lens
        float next = t0 + len * ((float(i) + 1.0) / float(N)) * ((float(i) + 1.0) / float(N));
        float ds = next - prev; prev = next;
        vec3 p = ro + rd * t;
        float r = length(p.xy);
        float I = exp(-2.0 * r * r / (W * W));
        if (r > A) I += 0.10 * exp(-(r - A) / 1.9);
        // wavefronts of the carrier, wavelength in glass 1.056 um
        float res = smoothstep(0.62, 0.2, max(pxAt(t), ds));
        float zz = p.z - uTravel;
        float zs = p.z - uSlow;
        float fronts = mix(1.0, 0.45 + 1.1 * pow(0.5 + 0.5 * cos(TAU * zz / 1.056), 3.0), res);
        // slow beating of the many channels sharing the mode
        float beat = 0.8 + 0.4 * vnoise(vec2(zs * 0.075, 3.0)) * (0.7 + 0.6 * vnoise(vec2(zs * 0.31, 9.0)));
        vec3 tint = mix(vec3(0.55, 0.20, 0.12), vec3(1.0, 0.55, 0.30), exp(-r * r / 9.0));
        acc += tint * I * fronts * beat * ds * exp(-t * 0.0085);
      }
      col += inner * acc * 0.021;
    }
  }

  // wavefronts: every fourth crest of the carrier shown as a soft disc across the mode
  if (rd.z > 0.05 && r0 < 62.0) {
    float near_ = smoothstep(62.0, 36.0, r0);
    const float L = 4.224;
    float z0 = floor((ro.z - uTravel) / L) * L + uTravel;
    for (int k = uZero; k < 18; k++) {
      float t = (z0 + float(k) * L - ro.z) / rd.z;
      if (t < 1.0 || t > tmax) continue;
      vec3 p = ro + rd * t;
      float r2 = dot(p.xy, p.xy);
      float I = exp(-2.0 * r2 / (W * W));
      float edge = exp(-pow((sqrt(r2) - W) / 0.22, 2.0));
      col += inner * vec3(1.0, 0.66, 0.42) * (I * 0.0055 + edge * 0.0022) * near_ * exp(-t * 0.028) * smoothstep(1.0, 5.0, t) / max(rd.z, 0.35);
    }
  }
  // the light carrying on down the fibre, far ahead
  {
    float ang = length(rd.xy) / max(rd.z, 0.05);
    col += step(0.0, rd.z) * vec3(0.30, 0.22, 0.20) * exp(-ang * ang * 1400.0) * mix(0.35, 1.0, inside);
  }

  // Rayleigh scattering: the occasional speck of frozen density lighting up
  for (int k = uZero; k < 4; k++) {
    float t = 5.0 + float(k) * float(k) * 9.0 + 6.0 * float(k);
    vec3 p = ro + rd * t;
    float r = length(p.xy);
    if (r > RCL || t > tmax) continue;
    vec3 g = p / 3.4;
    vec3 h = hash33(floor(g) + 31.0);
    if (h.x > 0.9) {
      float dd = length(fract(g) - 0.25 - h * 0.5);
      col += inner * vec3(1.0, 0.7, 0.45) * smoothstep(0.07 + pxAt(t) * 0.2, 0.0, dd) * 0.55 * exp(-r * 0.11);
    }
  }
  col += thr * bg * (hco.x < hco.y && length(o) < RCO ? 1.0 : 1.0);
  return vec4(col, depth);
}
