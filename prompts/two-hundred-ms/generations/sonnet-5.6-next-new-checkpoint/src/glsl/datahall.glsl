// A data hall. Units metres. Aisles run along z; rows of racks repeat every 4.54 m across x.
// |xm| < 0.6 is the cold aisle, 0.6..1.67 a rack row, beyond that the shared hot aisle.
uniform float uHead;      // metres still to run for our light (along tray, then down into the rack)
uniform float uHeadGain;

const float PERIOD = 4.54;
const float RACK_H = 2.2;
const float CEIL = 4.0;
const float U = 0.04445;
const vec3 AMB = vec3(1.0, 0.50, 0.13);
const float TARGET_Y = 1.322;

float xm(float x) { return mod(x + PERIOD * 0.5, PERIOD) - PERIOD * 0.5; }

struct Hit { float t; vec3 n; int id; };

void hitBox(vec3 ro, vec3 ird, vec3 mn, vec3 mx, int id, inout Hit h) {
  vec2 r = iBox(ro, ird, mn, mx);
  if (r.x < r.y && r.x > 0.002 && r.x < h.t) {
    h.t = r.x;
    vec3 p = ro + r.x / ird, c = 0.5 * (mn + mx), e = 0.5 * (mx - mn);
    vec3 a = (p - c) / e, aa = abs(a);
    h.n = aa.x > aa.y && aa.x > aa.z ? vec3(sign(a.x), 0.0, 0.0) : aa.y > aa.z ? vec3(0.0, sign(a.y), 0.0) : vec3(0.0, 0.0, sign(a.z));
    h.id = id;
  }
}
// cylinder lying along z
void hitPipe(vec3 ro, vec3 rd, vec2 c, float r, int id, inout Hit h) {
  vec2 o = ro.xy - c, d = rd.xy;
  float a = dot(d, d), b = dot(o, d), cc = dot(o, o) - r * r;
  float disc = b * b - a * cc;
  if (disc > 0.0 && a > 1e-9) {
    float t = (-b - sqrt(disc)) / a;
    if (t > 0.002 && t < h.t && abs(ro.z + rd.z * t) < 21.0) { h.t = t; h.n = vec3((o + d * t) / r, 0.0); h.id = id; }
  }
}

// ids: 1 floor, 2 ceiling, 3 rack, 4 fibre bundle, 5 tray, 6 pipe, 7 busway, 8 wall
Hit trace(vec3 ro, vec3 rd, float tmax) {
  Hit h;
  h.t = tmax; h.n = vec3(0.0); h.id = 0;
  vec3 ird = 1.0 / rd;
  if (rd.y < 0.0) { float t = -ro.y / rd.y; if (t < h.t) { h.t = t; h.n = vec3(0.0, 1.0, 0.0); h.id = 1; } }
  if (rd.y > 0.0) { float t = (CEIL - ro.y) / rd.y; if (t > 0.0 && t < h.t) { h.t = t; h.n = vec3(0.0, -1.0, 0.0); h.id = 2; } }
  { float t = ((rd.z < 0.0 ? -30.0 : 30.0) - ro.z) / rd.z; if (t > 0.0 && t < h.t) { h.t = t; h.n = vec3(0.0, 0.0, rd.z < 0.0 ? 1.0 : -1.0); h.id = 8; } }
  // walk the rows in the direction of travel
  float k = floor((ro.x + PERIOD * 0.5) / PERIOD);
  float dir = rd.x < 0.0 ? -1.0 : 1.0;
  for (int i = uZero; i < 7; i++) {
    float c = (k + dir * float(i)) * PERIOD;
    float enter = ((c - dir * PERIOD * 0.5) - ro.x) * ird.x;
    if (i > 0 && enter > h.t) break;
    for (int s = uZero; s < 2; s++) {
      float sg = s == 0 ? -1.0 : 1.0;
      float x0 = c + sg * 0.6, x1 = c + sg * 1.67;
      for (int seg = uZero; seg < 2; seg++) {
        float z0 = seg == 0 ? -20.4 : 3.9, z1 = seg == 0 ? 1.5 : 20.4;
        if (seg == 0) { z0 = -20.4; z1 = 20.4; }
        else break;
        hitBox(ro, ird, vec3(min(x0, x1), 0.0, z0), vec3(max(x0, x1), RACK_H, z1), 3, h);
      }
      float rx = c + sg * 1.13;
      // overhead: wire tray carrying yellow fibre, and the power busway
      if (ro.y > 2.3 || rd.y > 0.0) {
        hitPipe(ro, rd, vec2(rx - 0.09, 2.66), 0.045, 4, h);
        hitPipe(ro, rd, vec2(rx + 0.0, 2.675), 0.06, 4, h);
        hitPipe(ro, rd, vec2(rx + 0.105, 2.655), 0.038, 4, h);
        hitBox(ro, ird, vec3(rx - 0.17, 2.6, -21.0), vec3(rx - 0.158, 2.7, 21.0), 5, h);
        hitBox(ro, ird, vec3(rx + 0.158, 2.6, -21.0), vec3(rx + 0.17, 2.7, 21.0), 5, h);
        hitBox(ro, ird, vec3(rx - 0.06 - sg * 0.38, 3.05, -21.0), vec3(rx + 0.06 - sg * 0.38, 3.17, 21.0), 7, h);
      }
    }
    // sprinkler main over the cold aisle
    hitPipe(ro, rd, vec2(c + 0.46, 3.7), 0.045, 6, h);
  }
  return h;
}

// tray rungs: thin bars every 30 cm, tested against the plane they lie in
float rungs(vec3 ro, vec3 rd, float tmax) {
  if (abs(rd.y) < 1e-4) return tmax;
  float t = (2.595 - ro.y) / rd.y;
  if (t <= 0.0 || t >= tmax) return tmax;
  vec3 p = ro + rd * t;
  if (abs(p.z) > 21.0) return tmax;
  float ax = abs(xm(p.x));
  if (abs(ax - 1.13) < 0.17 && abs(fract(p.z / 0.3) - 0.5) < 0.04) return t;
  return tmax;
}

// the status lamps and drive carriers behind the door; q is on the faceplate
vec3 faceplate(vec2 q, float rackId, float px, out vec3 emis, out float rough, out float metal, out vec3 n2) {
  emis = vec3(0.0); rough = 0.35; metal = 0.6; n2 = vec3(0.0);
  float u = q.x, y = q.y - 0.07;
  float slot = floor(y / U);
  if (slot < 0.0 || slot > 46.0 || u < 0.058 || u > 0.542) return vec3(0.012);
  float fy = fract(y / U);
  float r = hash12(vec2(floor(slot / (hash12(vec2(floor(slot / 2.0), rackId)) > 0.6 ? 2.0 : 1.0)), rackId + 5.0));
  bool target = abs(rackId - 1000.0) < 0.5 && abs(q.y - TARGET_Y) < U * 0.5;
  if (target) r = 0.2;
  vec3 alb;
  float detail = saturate(1.5 - px / 0.006);
  if (fy < 0.07 || fy > 0.93) return vec3(0.008);
  if (r < 0.5) {
    // a 1U server: drive carriers with perforated faces
    float bay = (u - 0.075) / 0.043;
    if (bay > 0.0 && bay < 10.0) {
      float bx = fract(bay);
      alb = vec3(0.3, 0.31, 0.33);
      if (bx < 0.08 || bx > 0.92) alb = vec3(0.012);
      else if (fy > 0.28) { vec2 g = vec2(bay * 5.0, fy * 7.0); alb = mix(vec3(0.17), mix(vec3(0.02), vec3(0.42), step(0.45, length(fract(g) - 0.5))), detail); }
      else { alb = vec3(0.45, 0.46, 0.48); }
      // orange release tabs
      if (bx > 0.7 && bx < 0.9 && fy > 0.1 && fy < 0.28) { alb = vec3(0.55, 0.16, 0.02); metal = 0.0; }
      float led = length(vec2((bx - 0.2) * 0.043, (fy - 0.18) * U));
      float on = hash12(vec2(floor(bay), slot * 3.0 + rackId));
      if (led < max(0.0022, px * 0.8)) emis = (on > 0.82 ? vec3(0.05, 0.9, 0.25) * (0.55 + 0.45 * step(0.5, fract(uTime * (0.9 + on) + on * 7.0))) : on > 0.2 ? vec3(0.05, 0.9, 0.25) * 0.55 : vec3(0.0)) * min(1.0, 0.0022 * 0.0022 * 2.0 / (px * px + 1e-6) + 0.15);
    } else {
      alb = vec3(0.26, 0.27, 0.29);
      float led = length(vec2(u - 0.522, (fy - 0.5) * U));
      if (led < max(0.0042, px)) emis = (target ? vec3(0.1, 0.35, 1.0) * 2.4 : vec3(0.1, 0.35, 1.0) * (hash12(vec2(slot, rackId)) > 0.7 ? 0.9 : 0.0));
    }
  } else if (r < 0.7) {
    // a switch: two rows of ports with link lamps and patch leads
    alb = vec3(0.2, 0.21, 0.23);
    float port = (u - 0.09) / 0.017;
    if (port > 0.0 && port < 24.0 && abs(fract(port) - 0.5) < 0.4 && (abs(fy - 0.33) < 0.16 || abs(fy - 0.7) < 0.16)) {
      alb = vec3(0.01);
      float on = hash12(vec2(floor(port) * 2.0 + step(0.5, fy), slot + rackId * 3.0));
      if (on > 0.35 && abs(fract(port) - 0.5) < 0.12 && abs(abs(fy - 0.515) - 0.07) < 0.045) emis = (on > 0.9 ? vec3(1.0, 0.5, 0.03) : vec3(0.05, 0.85, 0.2)) * 0.75 * (on > 0.7 ? 0.5 + 0.5 * step(0.4, fract(uTime * (1.3 + on) + on * 11.0)) : 1.0);
      if (on > 0.55 && fy < 0.5) alb = on > 0.8 ? vec3(0.06, 0.2, 0.45) : vec3(0.5, 0.42, 0.04);
    }
    metal = 0.3;
  } else if (r < 0.88) {
    // storage: a grid of carriers
    vec2 g = vec2((u - 0.075) / 0.118, fy);
    alb = vec3(0.36, 0.37, 0.39);
    if (abs(fract(g.x) - 0.5) > 0.47 || g.x < 0.0 || g.x > 4.0) alb = vec3(0.015);
    else if (fy > 0.4) alb = mix(vec3(0.16), mix(vec3(0.02), vec3(0.4), step(0.4, fract(g.x * 14.0))), detail);
    if (length(vec2((fract(g.x) - 0.1) * 0.118, (fy - 0.2) * U)) < max(0.0022, px)) emis = vec3(0.05, 0.9, 0.25) * 0.5 * step(0.1, hash12(floor(g) + slot + rackId));
  } else {
    alb = vec3(0.035, 0.036, 0.04); metal = 0.0; rough = 0.45;
  }
  // the target machine's network port, lit by what has just arrived
  if (target && abs(u - 0.5) < 0.009 && abs(fy - 0.5) < 0.26) { alb = vec3(0.01); emis = AMB * (0.05 + 3.2 * smoothstep(0.1, -0.7, uHead) * uHeadGain); }
  return alb;
}

// soft light from the strips over the aisles
vec3 hallLight(vec3 p, vec3 n) {
  vec3 E = vec3(0.0);
  float c = floor((p.x + PERIOD * 0.5) / PERIOD) * PERIOD;
  for (int i = uZero; i < 4; i++) {
    float lx = i < 2 ? c + float(i) * PERIOD * (p.x > c ? 1.0 : -1.0) : c + (i == 2 ? 1.0 : -1.0) * PERIOD * 0.5;
    vec2 d = vec2(lx - p.x, 3.92 - p.y);
    float r = length(d);
    vec2 L = d / r;
    float wrap = saturate((dot(n.xy, L) + 0.25) / 1.25);
    float seg = 0.82 + 0.18 * smoothstep(0.3, -0.3, abs(mod(p.z, 1.8) - 0.9) - 0.65);
    E += (i < 2 ? vec3(0.78, 0.88, 1.0) * 1.9 : vec3(1.0, 0.72, 0.46) * 0.75) * wrap * seg / (r + 0.35) * saturate(L.y * 1.6 + 0.25);
  }
  return E;
}

vec3 shade(vec3 ro, vec3 rd, Hit h, bool full) {
  vec3 p = ro + rd * h.t;
  vec3 n = h.n;
  vec3 alb = vec3(0.1), F0 = vec3(0.04), emis = vec3(0.0);
  float rough = 0.5, metal = 0.0, ao = 1.0;
  float px = h.t * 2.0 * uTanFov / uRes.y;
  float ax = abs(xm(p.x));
  if (h.id == 1) {
    vec2 tile = p.xz / 0.6;
    vec2 f = abs(fract(tile) - 0.5);
    alb = vec3(0.30, 0.31, 0.33) * (0.9 + 0.2 * hash12(floor(tile))) * (0.93 + 0.14 * vnoise(p.xz * 40.0));
    rough = 0.16 + 0.1 * vnoise(p.xz * 3.0);
    if (ax < 0.6) {
      // perforated tiles breathing cold air up the aisle
      vec2 g = p.xz / 0.022;
      float hole = smoothstep(0.34, 0.28, length(fract(g) - 0.5)) * step(max(f.x, f.y), 0.43);
      float aa = saturate(1.3 - px / 0.0045);
      alb *= mix(0.72, 1.0 - 0.82 * hole, aa);
      rough = mix(rough, 0.5, hole * aa);
    }
    alb *= 1.0 - 0.6 * smoothstep(0.488, 0.497, max(f.x, f.y)) * saturate(1.5 - px / 0.01);
    ao = 0.45 + 0.55 * smoothstep(0.0, 0.35, abs(ax - 1.135) - 0.535);
  } else if (h.id == 2) {
    vec2 tile = p.xz / 1.2;
    alb = vec3(0.045, 0.047, 0.052);
    if (max(abs(fract(tile.x) - 0.5), abs(fract(tile.y) - 0.5)) > 0.485) alb = vec3(0.12);
    // light strips down the middle of every aisle
    float cx = abs(xm(p.x)), hx = abs(xm(p.x + PERIOD * 0.5));
    float on = step(abs(mod(p.z, 1.8) - 0.9), 0.66);
    if (cx < 0.075) emis = vec3(0.8, 0.9, 1.0) * 3.6 * on;
    if (hx < 0.06) emis = vec3(1.0, 0.72, 0.45) * 1.5 * on;
    rough = 0.8;
  } else if (h.id == 3) {
    float rackLocal = p.z / 0.6 + 0.5;
    float rid = floor(rackLocal);
    float u = fract(rackLocal) * 0.6;
    float c = floor((p.x + PERIOD * 0.5) / PERIOD);
    float side = xm(p.x) > 0.0 ? 1.0 : -1.0;
    float key = c * 97.0 + rid * 3.0 + (side > 0.0 ? 0.0 : 1.0) * 41.0 + 1000.0;
    if (abs(n.x) > 0.5) {
      bool front = ax < 1.0;
      float edge = min(u, 0.6 - u);
      if (front) {
        // door frame, then a honeycomb mesh with the machines behind it
        if (edge < 0.032 || p.y < 0.07 || p.y > 2.15) { alb = vec3(0.016, 0.017, 0.019); rough = 0.38; metal = 0.3; if (edge < 0.004) alb = vec3(0.002); }
        else {
          vec2 g = vec2(u, p.y) / 0.0105;
          g.x += 0.5 * mod(floor(g.y / 0.866), 2.0);
          vec2 gf = vec2(fract(g.x) - 0.5, (fract(g.y / 0.866) - 0.5) * 0.866);
          float hole = smoothstep(0.44, 0.36, length(gf));
          float aa = saturate(1.6 - px / 0.0045);
          float open_ = mix(0.7, hole, aa);
          float depthT = 0.055 / max(abs(rd.x), 0.15);
          vec3 q = p + rd * depthT;
          float qu = fract(q.z / 0.6 + 0.5) * 0.6;
          vec3 n2; float r2, m2; vec3 e2;
          vec3 a2 = faceplate(vec2(qu, q.y), floor(q.z / 0.6 + 0.5) == 0.0 && c == 0.0 && side > 0.0 ? 1000.0 : key, px, e2, r2, m2, n2);
          vec3 behind = hallLight(vec3(p.x, p.y, p.z), n) * a2 * 1.25 + e2 * 2.4 + a2 * 0.05;
          behind += F_Schlick(saturate(-dot(rd, n)), mix(vec3(0.04), a2, m2)) * 0.3 * vec3(0.5, 0.65, 0.8) * (1.0 - r2);
          vec3 meshC = vec3(0.05, 0.053, 0.06);
          vec3 lit = brdf(n, -rd, normalize(vec3(-side * 0.5, 0.8, 0.2)), meshC, 0.34, vec3(0.2), 0.6, hallLight(p, n) * 1.3) + meshC * 0.05;
          vec3 col = mix(lit, behind, open_);
          // handle
          if (abs(u - 0.54) < 0.009 && abs(p.y - 1.12) < 0.14) col = hallLight(p, n) * 0.07 + 0.02;
          return col;
        }
      } else {
        // the back: bundled leads, power supplies, exhaust
        float lead = u / 0.021;
        float lid = floor(lead);
        float wob = sin(p.y * 9.0 + hash12(vec2(lid, key)) * 20.0) * 0.16;
        float cable = smoothstep(0.42, 0.25, abs(fract(lead) - 0.5 + wob));
        float hk = hash12(vec2(lid, key + 3.0));
        vec3 jacket = hk < 0.35 ? vec3(0.015) : hk < 0.55 ? vec3(0.04, 0.16, 0.5) : hk < 0.72 ? vec3(0.55, 0.42, 0.03) : hk < 0.85 ? vec3(0.45, 0.06, 0.03) : vec3(0.35);
        alb = mix(vec3(0.012), jacket, cable * step(0.07, edge) * step(0.15, p.y) * step(p.y, 2.05));
        if (abs(fract(p.y / 0.35) - 0.5) < 0.025) alb = vec3(0.01);
        rough = 0.45;
        float led = length(vec2(edge - 0.045, mod(p.y, U * 2.0) - U));
        if (led < max(0.004, px)) emis = vec3(0.05, 0.85, 0.2) * 0.9 * step(0.35, hash12(vec2(floor(p.y / (U * 2.0)), key)));
      }
    } else {
      alb = vec3(0.02, 0.021, 0.024); rough = 0.35; metal = 0.3;
      if (n.y > 0.5) alb = vec3(0.012);
    }
    ao = 0.55 + 0.45 * smoothstep(0.0, 0.5, p.y);
  } else if (h.id == 4) {
    float c = floor((p.x + PERIOD * 0.5) / PERIOD);
    float strands = fbm(vec2(atan(n.y, n.x) * 16.0, p.z * 0.8), 3);
    alb = vec3(0.7, 0.52, 0.02) * (0.5 + strands);
    if (abs(fract(p.z / 0.55) - 0.5) < 0.02) alb = vec3(0.01);
    rough = 0.4;
    // our light coming along the bundle above the target row
    if (c == 0.0 && p.x > 0.9 && p.x < 1.35) {
      float behind = (p.z - 0.0) - uHead;
      if (behind > 0.0) emis = AMB * uHeadGain * exp(-behind / 2.4) * (0.4 + 0.6 * hash12(vec2(floor(behind / 0.09), 2.0))) * 3.0;
    }
  } else if (h.id == 5) { alb = vec3(0.35, 0.36, 0.38); metal = 1.0; rough = 0.35; F0 = alb; }
  else if (h.id == 6) { alb = vec3(0.42, 0.02, 0.012); rough = 0.28; }
  else if (h.id == 7) { alb = vec3(0.3, 0.31, 0.33); metal = 0.8; rough = 0.3; F0 = alb; if (abs(fract(p.z / 1.2) - 0.5) < 0.09) { alb = vec3(0.012); F0 = vec3(0.04); metal = 0.0; } }
  else { alb = vec3(0.16, 0.17, 0.18); rough = 0.7; if (abs(fract(p.x / 1.5) - 0.5) < 0.006) alb *= 0.5; }

  vec3 V = -rd;
  vec3 E = hallLight(p, n);
  vec3 Ld = normalize(vec3(-sign(xm(p.x)) * 0.45, 1.0, 0.25));
  vec3 col = brdf(n, V, Ld, alb, rough, F0, metal, E * 0.85) * ao + alb * (1.0 - metal) * (E * 0.2 + vec3(0.02, 0.026, 0.034)) * ao;
  col += envBRDF(F0, rough, saturate(dot(n, V))) * mix(vec3(0.1, 0.12, 0.15), vec3(0.35, 0.4, 0.5), saturate(reflect(rd, n).y)) * ao;
  return col + emis;
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  Hit h = trace(ro, rd, 80.0);
  float tr = rungs(ro, rd, h.t);
  vec3 col;
  float depth = h.t;
  if (tr < h.t) {
    vec3 p = ro + rd * tr;
    col = vec3(0.35, 0.36, 0.38) * hallLight(p, vec3(0.0, -1.0, 0.0)) * 0.3 + 0.02;
    depth = tr;
  } else {
    col = shade(ro, rd, h, true);
    // the polished floor mirrors the lamps
    if (h.id == 1) {
      vec3 p = ro + rd * h.t;
      float j1 = hash13(vec3(gl_FragCoord.xy, uJitter.x * 53.0)) - 0.5, j2 = hash13(vec3(gl_FragCoord.yx, uJitter.y * 71.0)) - 0.5;
      vec3 R = normalize(reflect(rd, vec3(0.0, 1.0, 0.0)) + vec3(j1, 0.0, j2) * 0.09);
      Hit h2 = trace(p + vec3(0.0, 0.003, 0.0), R, 30.0);
      if (h2.id != 0) {
        vec3 refl = shade(p + vec3(0.0, 0.003, 0.0), R, h2, false);
        float fr = 0.035 + 0.965 * pow(1.0 - saturate(-rd.y), 5.0);
        col += refl * fr * 0.8;
      }
    }
  }
  // faint haze down the length of the hall
  col = mix(col, vec3(0.045, 0.058, 0.078), 1.0 - exp(-depth * 0.022));
  return vec4(col, depth);
}
