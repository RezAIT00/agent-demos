// The landing station on the Biscay shore, a rainy night. Units metres; sea toward -z.
uniform float uPulse;       // distance along the cable of our light
const vec3 AMB = vec3(1.0, 0.50, 0.13);
const vec3 SODIUM = vec3(1.0, 0.62, 0.30);
const vec3 FLOOD = vec3(3.9, 5.2, 5.4);   // station luminaire position
const vec3 WALL1 = vec3(5.6, 3.55, 10.2);  // lamp over the door
const vec3 WALL2 = vec3(2.9, 3.9, 14.2);   // lamp on the side wall
const vec3 LIGHTHOUSE = vec3(150.0, 22.0, -240.0);

float cablePathX(float z) { return 0.5 * sin(z * 0.35) - 0.2; }

float landH(vec2 p) {
  float base = p.y * 0.085 - 0.15;
  if (p.y > 7.0) base += (p.y - 7.0) * 0.05;
  float rock = fbm(p * 0.35 + 3.0, 5);
  float big = smoothstep(0.52, 0.75, fbm(p * 0.14 + 11.0, 4)) * 1.5 * smoothstep(2.0, 7.0, abs(p.x));
  float flat_ = smoothstep(2.2, 0.4, length((p - vec2(7.0, 13.0)) * vec2(0.28, 0.34)));
  float lane = smoothstep(2.2, 0.6, abs(p.x - cablePathX(p.y)));
  float h = base + (rock - 0.5) * 1.1 * (1.0 - lane * 0.8) + big + 0.09 * vnoise(p * 3.1) + 0.03 * vnoise(p * 11.0);
  return mix(h, 1.05, flat_);
}

vec3 cableAt(float z) {
  float x = cablePathX(z);
  return vec3(x, landH(vec2(x, z)) + 0.07, z);
}

float seaH(vec2 p, int oct) {
  float h = 0.0, a = 0.16, f = 0.55;
  vec2 d = vec2(0.2, 1.0);
  for (int i = uZero; i < oct; i++) {
    float ph = dot(p, normalize(d)) * f + uTime * sqrt(9.8 * f) * 0.9;
    h += a * (pow(0.5 + 0.5 * sin(ph + vnoise(p * f * 0.35) * 3.0), 1.7) - 0.4);
    a *= 0.62; f *= 1.73;
    d = rot(1.9) * d;
  }
  return h;
}

vec3 sky(vec3 rd) {
  float up = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.016, 0.022, 0.034), vec3(0.003, 0.006, 0.016), pow(saturate(up * 2.0), 0.7));
  vec2 cp = rd.xz / (up + 0.08);
  float cl = fbm(cp * 0.8 + vec2(uTime * 0.01, 0.0), 6), cl2 = fbm(cp * 2.6 + 7.0, 5);
  float d = smoothstep(0.32, 0.8, cl * 0.8 + cl2 * 0.3);
  c = mix(c, vec3(0.026, 0.03, 0.043) * (0.5 + 1.1 * cl2), d * smoothstep(-0.02, 0.1, rd.y));
  // glow of the town inland
  c += vec3(0.07, 0.04, 0.02) * exp(-up * 9.0) * smoothstep(-0.2, 0.9, rd.z);
  // headland with a few lights to the east
  float az = atan(rd.x, -rd.z);
  float ridge = (0.045 + 0.03 * fbm(vec2(az * 6.0, 1.0), 4)) * smoothstep(0.35, 0.9, az);
  if (rd.y < ridge && ridge > 0.003) {
    c = vec3(0.0022, 0.003, 0.0045);
    vec2 g = vec2(az * 300.0, rd.y * 300.0);
    vec3 s = hash32(floor(g));
    if (s.z > 0.965) c += SODIUM * 0.6 * exp(-dot(fract(g) - 0.5, fract(g) - 0.5) * 20.0);
  }
  return c;
}

struct H { float t; vec3 n; int m; };
void boxH(inout H h, vec3 ro, vec3 inv, vec3 mn, vec3 mx, int m) {
  vec2 a = iBox(ro, inv, mn, mx);
  if (a.x < a.y && a.x > 0.0 && a.x < h.t) { h.t = a.x; h.n = boxNormal(ro + a.x / inv, mn, mx); h.m = m; }
}

H solids(vec3 ro, vec3 rd, float tmax) {
  H h; h.t = tmax; h.m = -1; h.n = vec3(0.0, 1.0, 0.0);
  vec3 inv = 1.0 / (rd + vec3(1e-7) * step(abs(rd), vec3(1e-7)));
  boxH(h, ro, inv, vec3(4.2, 0.8, 10.6), vec3(10.6, 4.55, 15.6), 2);    // the station: no windows
  boxH(h, ro, inv, vec3(4.0, 4.55, 10.4), vec3(10.8, 4.8, 15.8), 3);    // roof slab
  boxH(h, ro, inv, vec3(5.0, 4.8, 12.0), vec3(6.4, 5.35, 13.2), 4);     // cooling units
  boxH(h, ro, inv, vec3(7.2, 4.8, 12.4), vec3(8.6, 5.35, 13.6), 4);
  boxH(h, ro, inv, vec3(5.0, 0.9, 10.55), vec3(6.15, 3.15, 10.62), 5);  // steel door
  boxH(h, ro, inv, vec3(3.74, 5.05, 5.0), vec3(4.06, 5.22, 5.4), 6);    // lamp head
  boxH(h, ro, inv, vec3(5.35, 3.55, 10.4), vec3(5.8, 3.68, 10.6), 6);
  boxH(h, ro, inv, vec3(4.0, 3.9, 14.0), vec3(4.2, 4.02, 14.45), 6);
  boxH(h, ro, inv, vec3(3.86, 0.2, 5.28), vec3(3.94, 5.1, 5.36), 4);    // lamp post
  // fence
  for (int k = uZero; k < 2; k++) {
    float zf = k == 0 ? 8.6 : 17.5;
    if (abs(rd.z) > 1e-4) {
      float t = (zf - ro.z) / rd.z;
      vec3 p = ro + rd * t;
      if (t > 0.0 && t < h.t && p.x > 2.6 && p.x < 13.0 && p.y > 0.4 && p.y < 2.5) {
        float bars = max(step(0.47, abs(fract(p.x / 0.14) - 0.5)), max(step(abs(p.y - 2.3), 0.025), step(abs(p.y - 1.1), 0.025)));
        bars = max(bars, step(0.47, abs(fract(p.x / 2.0) - 0.5)));
        if (bars > 0.5) { h.t = t; h.m = 4; h.n = vec3(0.0, 0.0, rd.z > 0.0 ? -1.0 : 1.0); }
      }
    }
  }
  return h;
}

// the armoured cable laid over the rocks into the surf
float cableT(vec3 ro, vec3 rd, float tmax, out vec3 n) {
  n = vec3(0.0, 1.0, 0.0);
  float best = tmax;
  for (int i = uZero; i < 26; i++) {
    float z0 = 6.0 - float(i) * 0.5, z1 = z0 - 0.5;
    vec3 a = cableAt(z0), b = cableAt(z1);
    vec3 ba = b - a, oa = ro - a;
    float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
    float A = baba - bard * bard, B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - 0.0036 * baba;
    float disc = B * B - A * C;
    if (disc < 0.0 || A < 1e-7) continue;
    float t = (-B - sqrt(disc)) / A;
    float y = baoa + t * bard;
    if (t > 0.0 && t < best && y > -0.01 * baba && y < 1.01 * baba) { best = t; n = normalize(oa + rd * t - ba * y / baba); }
  }
  return best;
}

vec3 lampLight(vec3 p, vec3 n, vec3 V, vec3 alb, float rough, vec3 F0) {
  vec3 col = vec3(0.0);
  vec3 L = FLOOD - p; float d = length(L); L /= d;
  float cone = smoothstep(0.1, 0.65, L.y);
  col += brdf(n, V, L, alb, rough, F0, 0.0, SODIUM * 45.0 * cone / (d * d + 2.0));
  col += brdf(n, V, normalize(vec3(-0.35, 0.55, -0.75)), alb, max(rough, 0.15), F0, 0.0, vec3(0.2, 0.3, 0.52));
  L = WALL1 - p; d = length(L); L /= d;
  col += brdf(n, V, L, alb, rough, F0, 0.0, SODIUM * 16.0 * smoothstep(-0.1, 0.5, L.y) / (d * d + 0.8));
  L = WALL2 - p; d = length(L); L /= d;
  col += brdf(n, V, L, alb, rough, F0, 0.0, vec3(0.9, 0.95, 1.0) * 14.0 * smoothstep(-0.1, 0.5, L.y) / (d * d + 0.8));
  col += alb * vec3(0.03, 0.042, 0.07) * (0.5 + 0.5 * n.y);
  return col;
}

vec3 shadeLand(vec3 p, vec3 rd, float t) {
  float e = max(0.01, t * 0.0015);
  float h0 = landH(p.xz);
  vec3 n = normalize(vec3(h0 - landH(p.xz + vec2(e, 0.0)), e, h0 - landH(p.xz + vec2(0.0, e))));
  float wet = smoothstep(0.65, 0.05, p.y) * 0.7 + 0.3;
  float sand = smoothstep(0.86, 0.97, n.y) * smoothstep(0.6, 0.05, abs(p.y - 0.15));
  float lay = vnoise(vec2((p.x + p.z * 0.4) * 1.2, p.y * 14.0));
  vec3 alb = mix(vec3(0.09, 0.078, 0.066), vec3(0.04, 0.04, 0.042), fbm(p.xz * 1.3, 4)) * (0.7 + 0.6 * lay);
  alb = mix(alb, vec3(0.19, 0.14, 0.09) * (0.8 + 0.4 * vnoise(p.xz * 60.0)), sand);
  float weed = smoothstep(0.55, 0.75, fbm(p.xz * 2.2 + 9.0, 4)) * smoothstep(0.5, 0.0, p.y);
  alb = mix(alb, vec3(0.018, 0.028, 0.01), weed);
  n = normalize(n + (vec3(vnoise(p.xz * 23.0), 0.5, vnoise(p.xz * 23.0 + 5.0)) - 0.5) * 0.3 * saturate(1.25 - t * 0.12));
  alb *= 1.0 - 0.4 * wet;
  float rough = mix(0.56, 0.33, wet);
  vec3 V = -rd;
  vec3 col = lampLight(p, n, V, alb, rough, vec3(0.04));
  col += envBRDF(vec3(0.04), rough, saturate(dot(n, V))) * sky(reflect(rd, n)) * wet * 2.0;
  return col;
}

vec3 shadeSolid(H h, vec3 ro, vec3 rd) {
  vec3 p = ro + rd * h.t;
  vec3 n = h.n;
  vec3 alb = vec3(0.2); float rough = 0.55; vec3 F0 = vec3(0.04); vec3 emis = vec3(0.0);
  if (h.m == 2) {
    float panel = smoothstep(0.012, 0.0, abs(fract((p.x + p.z) / 1.6) - 0.5) * 1.6 - 0.79);
    float streak = fbm(vec2((p.x + p.z) * 2.4, p.y * 0.35), 4);
    alb = vec3(0.26, 0.25, 0.23) * (0.65 + 0.55 * streak) * (1.0 - 0.3 * panel);
    alb *= 0.9 + 0.2 * vnoise(vec2(p.x * 30.0 + p.z * 30.0, p.y * 30.0));
    // downpipe, conduit and a vent on the side wall
    if (n.x < -0.5) {
      if (abs(p.z - 11.1) < 0.07) { alb = vec3(0.05, 0.055, 0.06); rough = 0.3; }
      if (abs(p.z - 13.1) < 0.025 && p.y < 3.9) { alb = vec3(0.1); rough = 0.35; }
      if (abs(p.z - 12.2) < 0.55 && abs(p.y - 2.3) < 0.42) { float s = fract(p.y / 0.085); alb = vec3(0.09, 0.1, 0.11) * (0.3 + s); }
      alb *= 1.0 - 0.35 * smoothstep(0.025, 0.0, abs(p.y - 2.95));
    }
    // louvred vents high on the wall
    if (n.z < -0.5 && abs(p.x - 8.3) < 0.9 && abs(p.y - 3.4) < 0.45) { float s = fract(p.y / 0.09); alb = vec3(0.1, 0.11, 0.12) * (0.35 + s); }
  } else if (h.m == 3) alb = vec3(0.12);
  else if (h.m == 4) { alb = vec3(0.08, 0.09, 0.1); rough = 0.3; F0 = vec3(0.25); }
  else if (h.m == 5) { alb = vec3(0.07, 0.1, 0.12) * (0.9 + 0.2 * vnoise(p.xy * 17.0)); rough = 0.3; if (length(p.xy - vec2(5.98, 1.95)) < 0.035) { alb = vec3(0.4); F0 = vec3(0.6); } }
  else if (h.m == 6) { alb = vec3(0.05); if (n.y < -0.5) emis = SODIUM * 30.0; }
  return lampLight(p, n, -rd, alb, rough, F0) + envBRDF(F0, rough, saturate(dot(n, -rd))) * sky(reflect(rd, n)) + emis;
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  // land: march the heightfield
  float tl = -1.0;
  {
    float t = 0.02, prev = 0.0, prevD = 1.0;
    for (int i = uZero; i < 150; i++) {
      vec3 p = ro + rd * t;
      float d = p.y - landH(p.xz);
      if (d < 0.0) { float a = prev, b = t; for (int k = uZero; k < 5; k++) { float m = 0.5 * (a + b); vec3 q = ro + rd * m; if (q.y < landH(q.xz)) b = m; else a = m; } tl = 0.5 * (a + b); break; }
      prev = t; prevD = d;
      t += max(d * 0.38, 0.012 + t * 0.006);
      if (t > 90.0 || (rd.y > 0.0 && p.y > 4.0)) break;
    }
  }
  float tmax = tl > 0.0 ? tl : 4000.0;
  H s = solids(ro, rd, tmax);
  vec3 cn;
  float tc = cableT(ro, rd, s.t, cn);
  // sea
  float ts = -1.0;
  if (rd.y < 0.0) {
    float t = max((0.35 - ro.y) / rd.y, 0.0);
    for (int i = uZero; i < 40; i++) {
      vec3 p = ro + rd * t;
      float d = p.y - seaH(p.xz, 4);
      if (d < 0.003 + t * 0.001) { ts = t; break; }
      t += max(d / max(-rd.y, 0.08) * 0.6, 0.01);
      if (t > 600.0) { ts = t; break; }
    }
  }
  float tOpaque = min(s.t, tc);
  vec3 col;
  float depth;
  bool underwater = ro.y < seaH(ro.xz, 4);
  if (tc < s.t) {
    vec3 p = ro + rd * tc;
    float twist = fract((p.z * 9.0 + atan(cn.x, cn.y) * 1.9));
    vec3 alb = vec3(0.01, 0.01, 0.011) * (0.6 + step(0.5, twist));
    col = lampLight(p, cn, -rd, alb, 0.2, vec3(0.05)) + envBRDF(vec3(0.05), 0.2, saturate(dot(cn, -rd))) * sky(reflect(rd, cn)) * 3.0;
    // our light inside, drawn faintly through the armour
    float along = 6.0 - p.z;
    float behind = uPulse - along;
    if (behind > 0.0) col += AMB * exp(-behind / 1.4) * (0.35 + 0.65 * hash12(vec2(floor(behind / 0.12), 7.0))) * 1.8 * pow(saturate(dot(cn, -rd)), 2.0);
    depth = tc;
  } else if (s.m >= 0) { col = shadeSolid(s, ro, rd); depth = s.t; }
  else if (tl > 0.0) { col = shadeLand(ro + rd * tl, rd, tl); depth = tl; }
  else { col = sky(rd); depth = 4000.0; }

  if (ts >= 0.0 && ts < depth && !underwater) {
    vec3 p = ro + rd * ts;
    float e = max(0.02, ts * 0.002);
    float h0 = seaH(p.xz, 6);
    vec3 n = normalize(vec3(h0 - seaH(p.xz + vec2(e, 0.0), 6), e, h0 - seaH(p.xz + vec2(0.0, e), 6)));
    n = normalize(n + vec3(noised(p.xz * 7.0 + uTime * 2.0).y, 0.0, noised(p.xz * 7.0 - uTime * 2.0).z) * 0.025);
    float F = 0.02 + 0.98 * pow(1.0 - saturate(dot(n, -rd)), 5.0);
    float depthW = p.y - landH(p.xz);
    vec3 under = mix(col * 0.55 * vec3(0.55, 0.8, 0.85), vec3(0.002, 0.008, 0.011), saturate(depthW * 1.4));
    vec3 water = mix(under, sky(reflect(rd, n)) * 1.5, F);
    vec3 L = FLOOD - p; float d = length(L); L /= d;
    water += brdf(n, -rd, L, vec3(0.0), 0.12, vec3(0.02), 0.0, SODIUM * 90.0 / (d * d + 2.0));
    // surf: foam breaking on the rocks
    float foamN = fbm(p.xz * 3.4 + vec2(0.0, uTime * 0.7), 5);
    float foam = smoothstep(0.34, 0.0, depthW + 0.12 * sin(uTime * 2.2 + p.x * 0.8)) * smoothstep(0.38, 0.72, foamN);
    foam += smoothstep(0.1, 0.2, h0) * smoothstep(0.55, 0.8, foamN) * 0.3;
    water = mix(water, lampLight(p, vec3(0.0, 1.0, 0.0), -rd, vec3(0.5), 0.8, vec3(0.04)), saturate(foam));
    col = water;
    depth = ts;
  }
  if (underwater) {
    float d = min(depth, 12.0);
    col = col * exp(-d * vec3(0.5, 0.22, 0.2)) + vec3(0.0015, 0.007, 0.01) * (1.0 - exp(-d * 0.4));
  }
  // rain haze and the lamp's halo in it
  float fog = 1.0 - exp(-min(depth, 600.0) * 0.004);
  if (depth < 3000.0) col = mix(col, vec3(0.016, 0.022, 0.033), fog);
  {
    vec3 L = FLOOD - ro;
    float tc2 = clamp(dot(L, rd), 0.0, depth);
    float dd = length(ro + rd * tc2 - FLOOD);
    col += SODIUM * 0.012 / (dd * dd * 1.8 + 0.12);
  }
  // wall lamps glowing in the rain
  for (int k = uZero; k < 2; k++) {
    vec3 lp = (k == 0 ? WALL1 : WALL2) - ro;
    float tc2 = clamp(dot(lp, rd), 0.0, depth);
    float dd = length(rd * tc2 - lp);
    col += (k == 0 ? SODIUM : vec3(0.8, 0.9, 1.0)) * 0.0035 / (dd * dd * 2.0 + 0.1);
  }
  // the lighthouse out on the headland, its lamp swelling slowly
  {
    vec3 L = LIGHTHOUSE - ro;
    float dist = length(L);
    vec3 ld = L / dist;
    float ang = length(rd - ld);
    float sweep = pow(0.5 + 0.5 * cos(uTime * 1.6), 6.0);
    if (depth > dist - 5.0) {
      // tower silhouette below the lantern
      float side = abs(dot(rd - ld, normalize(cross(ld, vec3(0.0, 1.0, 0.0)))));
      float below = ld.y - rd.y;
      if (side < 0.0016 + below * 0.03 && below > 0.0 && below < 0.045) col = mix(col, vec3(0.05, 0.055, 0.065), 0.85);
      col += vec3(0.85, 0.93, 1.0) * (exp(-ang * ang * 9.0e5) * (3.0 + 9.0 * sweep) + exp(-ang * 260.0) * (0.03 + 0.18 * sweep));
    }
  }
  return vec4(col, depth);
}
