// The submarine cable, cut back layer by layer. Units millimetres, axis along z.
// z < 0 is the intact 18 mm cable; each layer ends a little further along +z.
uniform float uPulse;     // z of our light

const vec3 AMB = vec3(1.0, 0.50, 0.13);

vec3 fibreCol(int i) {
  const vec3 C[12] = vec3[12](vec3(0.03, 0.16, 0.7), vec3(0.8, 0.28, 0.015), vec3(0.03, 0.36, 0.07), vec3(0.2, 0.09, 0.025), vec3(0.28, 0.29, 0.3), vec3(0.75, 0.75, 0.72),
    vec3(0.62, 0.025, 0.02), vec3(0.02, 0.02, 0.022), vec3(0.82, 0.62, 0.02), vec3(0.28, 0.06, 0.45), vec3(0.85, 0.25, 0.36), vec3(0.04, 0.42, 0.48));
  return C[i];
}

float annulus(vec3 p, float r0, float r1, float zEnd) {
  float r = length(p.xy);
  float d = max(r0 - r, r - r1);
  return max(d, p.z - zEnd);
}

// a layer of n wires laid helically at radius R
float wires(vec3 p, float R, float r, float n, float twist, float zEnd, out float idx) {
  float a = atan(p.y, p.x) - p.z * twist;
  float s = TAU / n;
  float k = floor(a / s + 0.5);
  float al = a - k * s;
  float rr = length(p.xy);
  vec2 q = vec2(rr * cos(al) - R, rr * sin(al));
  idx = mod(k, n);
  float d = length(q) - r;
  // each wire is cropped at a slightly different length
  return max(d, p.z - zEnd - 0.9 * hash11(idx * 7.3 + n));
}

float ripple(vec2 p) { return fbm(p * 0.06, 4) * 5.0 + 0.5 * vnoise(p * 0.45) + 0.12 * vnoise(p * 2.1); }

// returns distance and material id
vec2 map(vec3 p) {
  float idx;
  float d = annulus(p, 5.05, 9.0, 0.0);
  float m = 1.0;
  float c = annulus(p, 4.45, 5.05, 7.0);
  if (c < d) { d = c; m = 2.0; }
  float w2 = wires(p, 3.74, 0.66, 18.0, 0.045, 13.0, idx);
  if (w2 < d) { d = w2; m = 3.0 + idx * 0.01; }
  float w1 = wires(p, 2.28, 0.82, 8.0, -0.06, 19.0, idx);
  if (w1 < d) { d = w1; m = 4.0 + idx * 0.01; }
  float t = annulus(p, 1.22, 1.45, 25.0);
  if (t < d) { d = t; m = 5.0; }
  // gel filling the tube, flush with its cut end
  float gel = annulus(p, 0.0, 1.22, 23.2);
  if (gel < d) { d = gel; m = 6.0; }
  // twelve fibres, 250 um each, fanning gently out of the tube
  float fan = max(p.z - 23.0, 0.0);
  float spread = 1.0 + fan * fan * 0.0125;
  float best = 1e5; float bi = 0.0;
  for (int i = uZero; i < 12; i++) {
    float fi = float(i);
    float rr = i < 3 ? 0.17 : 0.55;
    float a = i < 3 ? fi * 2.094 : (fi - 3.0) * 0.698 + 0.35;
    a += p.z * 0.05;
    vec2 q = vec2(cos(a), sin(a)) * rr * spread;
    if (i == 0) q = vec2(cos(p.z * 0.05), sin(p.z * 0.05)) * 0.17 + vec2(0.0, fan * fan * 0.004);
    float dd = length(p.xy - q) / sqrt(1.0 + fan * fan * 0.0006) - 0.125;
    if (dd < best) { best = dd; bi = fi; }
  }
  best = max(best, max(p.z - 40.0 - (bi == 0.0 ? 3.0 : 0.0), 14.0 - p.z));
  if (best < d) { d = best; m = 7.0 + bi * 0.01; }
  // the seabed: soft ooze the cable rests in
  float bed = (p.y + 10.6 - ripple(p.xz) + 2.9) * 0.55;
  if (bed < d) { d = bed; m = 9.0; }
  return vec2(d, m);
}

vec3 water(vec3 rd) {
  return mix(vec3(0.0009, 0.0026, 0.004), vec3(0.004, 0.012, 0.019), saturate(rd.y * 0.8 + 0.3));
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  float t = 0.05;
  float m = -1.0;
  float tmax = 900.0;
  int N = uLive == 1 ? 110 : 190;
  for (int i = uZero; i < N; i++) {
    vec3 p = ro + rd * t;
    vec2 d = map(p);
    if (d.x < 0.002 + t * 0.00035) { m = d.y; break; }
    t += d.x * 0.82;
    if (t > tmax) break;
  }
  vec3 col = water(rd);
  float depth = tmax;
  if (m >= 0.0) {
    vec3 p = ro + rd * t;
    depth = t;
    float e = max(0.004, t * 0.0003);
    vec2 k = vec2(1.0, -1.0);
    vec3 n = normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x);
    vec3 V = -rd;
    int mi = int(floor(m + 0.005));
    float sub = floor((m - float(mi)) * 100.0 + 0.5);
    vec3 alb = vec3(0.1), F0 = vec3(0.04); float rough = 0.4, metal = 0.0;
    vec3 emis = vec3(0.0);
    float r = length(p.xy);
    bool cut = n.z > 0.85;
    if (mi == 1) {
      // polyethylene: satin black, the cut face shows the knife
      alb = vec3(0.009, 0.0095, 0.0105) * (0.8 + 0.5 * vnoise3(p * 3.0)); rough = cut ? 0.3 : 0.38; F0 = vec3(0.045);
      if (cut) { alb *= 1.0 + 0.5 * sin(r * 14.0 + vnoise(p.xy * 2.0) * 3.0) * 0.5 + 0.8 * step(0.82, vnoise(vec2((p.x - p.y) * 9.0, 1.0))); }
      else n = normalize(n + (vec3(vnoise3(p * 1.7), vnoise3(p * 1.7 + 3.0), vnoise3(p * 1.7 + 9.0)) - 0.5) * 0.12);
    } else if (mi == 2) {
      F0 = vec3(0.93, 0.47, 0.27); metal = 1.0; rough = cut ? 0.22 : 0.3 + 0.12 * vnoise(vec2(atan(p.y, p.x) * 60.0, p.z * 0.6));
    } else if (mi == 3 || mi == 4) {
      F0 = vec3(0.6, 0.59, 0.58) * (0.88 + 0.24 * hash11(sub + float(mi) * 9.0)); metal = 1.0;
      rough = cut ? 0.2 : 0.28 + 0.14 * vnoise3(p * vec3(7.0, 7.0, 0.7));
      if (cut) n = normalize(n + vec3(vnoise(p.xy * 6.0) - 0.5, vnoise(p.xy * 6.0 + 3.0) - 0.5, 0.0) * 0.25);
    } else if (mi == 5) {
      F0 = vec3(0.72, 0.72, 0.74); metal = 1.0; rough = 0.2 + 0.1 * vnoise3(p * vec3(9.0, 9.0, 0.5));
    } else if (mi == 6) {
      alb = vec3(0.05, 0.06, 0.055); rough = 0.06; F0 = vec3(0.045);
    } else if (mi == 7) {
      int i = int(sub);
      alb = fibreCol(i); rough = 0.14; F0 = vec3(0.045);
      float behind = uPulse - (40.0 - p.z);
      if (i == 0) {
        emis = vec3(0.1, 0.25, 1.0) * 0.06;
        if (behind > 0.0) emis += AMB * exp(-behind / 16.0) * (0.35 + 0.65 * hash12(vec2(floor(behind / 1.3), 4.0))) * 2.2;
      }
      if (n.z > 0.8) { alb = vec3(0.05); rough = 0.05; if (i == 0 && length(p.xy - vec2(cos(2.15), sin(2.15)) * 0.0) < 9.0) emis += AMB * 0.4; }
    } else {
      // ooze: pale foraminiferal sediment with worm tracks
      float g = fbm(p.xz * 0.9, 5);
      alb = mix(vec3(0.13, 0.11, 0.085), vec3(0.26, 0.22, 0.17), g) * (0.75 + 0.5 * vnoise(p.xz * 7.0));
      float trail = smoothstep(0.06, 0.0, abs(fbm(p.xz * 0.07 + 7.0, 3) - 0.5) * 2.0 - 0.02);
      alb *= 1.0 - 0.4 * trail;
      rough = 0.85;
      n = normalize(n + (vec3(vnoise(p.xz * 5.0), 0.5, vnoise(p.xz * 5.0 + 3.0)) - 0.5) * 0.35);
    }
    // occlusion from the field
    float ao = 0.0, sc = 1.0;
    for (int i = uZero; i < 4; i++) {
      float h = 0.15 + 0.55 * float(i);
      ao += (h - map(p + n * h).x) * sc;
      sc *= 0.62;
    }
    ao = saturate(1.0 - 0.45 * ao);
    // lamps of an unseen vehicle: warm key near the lens, cool kicker behind
    vec3 L1p = uRo + vec3(-9.0, 14.0, 5.0);
    vec3 L1 = L1p - p; float d1 = length(L1); L1 /= d1;
    float fall = pow(max(uFocus, 6.0) * 1.2, 2.0);
    col = brdf(n, V, L1, alb, rough, F0, metal, vec3(1.0, 0.9, 0.78) * 4.2 * fall / (d1 * d1 + fall * 0.35));
    col += brdf(n, V, normalize(vec3(0.75, 0.35, -0.55)), alb, rough, F0, metal, vec3(0.25, 0.55, 0.9) * 1.6);
    col += brdf(n, V, normalize(vec3(-0.3, 0.8, 0.5)), alb, rough, F0, metal, vec3(0.5, 0.65, 0.8) * 0.9);
    vec3 R = reflect(rd, n);
    vec3 env = water(R) * 5.0 + vec3(0.9, 0.85, 0.75) * 1.3 * pow(max(dot(R, normalize(vec3(-0.4, 0.75, 0.5))), 0.0), 12.0) + vec3(0.2, 0.4, 0.6) * pow(max(dot(R, normalize(vec3(0.8, 0.2, 0.4))), 0.0), 8.0);
    col += envBRDF(F0, rough, saturate(dot(n, V))) * env * ao;
    if (cut && (mi == 3 || mi == 4 || mi == 2 || mi == 5)) col += F0 * 0.16 * saturate(dot(n, V));
    col += alb * vec3(0.012, 0.03, 0.045) * ao;
    col = col * (0.3 + 0.7 * ao) + emis;
    // the water swallows everything beyond a few lengths of lamp
    float fog = 1.0 - exp(-max(t - uFocus * 1.1, 0.0) / (uFocus * 5.0));
    col = mix(col, water(rd), fog);
  }
  return vec4(col, depth);
}
