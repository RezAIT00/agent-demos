// The logic board inside the phone. Units millimetres, board top at y = 0.
uniform float uGlow;

const vec3 SOC_MIN = vec3(-7.0, 0.22, -7.5);
const vec3 SOC_MAX = vec3(7.0, 0.62, 7.5);
const vec3 TOP_MIN = vec3(-6.5, 0.62, -7.0);
const vec3 TOP_MAX = vec3(6.5, 1.16, 7.0);
const float BP = 0.42;    // ball pitch
const float BR = 0.135;   // ball radius
const float CELL = 1.15;

struct Hit { float t; vec3 n; int m; vec3 q; vec3 h; };

void boxHit(inout Hit best, vec3 ro, vec3 inv, vec3 bmin, vec3 bmax, int m, float round) {
  vec2 h = iBox(ro, inv, bmin, bmax);
  if (h.x < h.y && h.y > 0.0 && h.x < best.t && h.x > 0.0) {
    vec3 p = ro + h.x / inv * 0.0 + (1.0 / inv) * h.x;
    // rounded edge normal
    vec3 c = 0.5 * (bmin + bmax), e = 0.5 * (bmax - bmin);
    vec3 lp = p - c;
    vec3 inner = clamp(lp, -(e - round), e - round);
    vec3 n = lp - inner;
    best.t = h.x; best.n = dot(n, n) > 1e-12 ? normalize(n) : boxNormal(p, bmin, bmax); best.m = m; best.q = lp; best.h = e;
  }
}

// one small surface-mount part per cell, decided by hashing
bool part(vec2 id, out vec3 bmin, out vec3 bmax, out int m) {
  vec3 h = hash32(id + 3.1);
  vec2 c = (id + 0.5) * CELL;
  if (abs(c.x) < 7.9 && abs(c.y) < 8.4) {
    // decoupling capacitors in a tight ring around the processor
    if (abs(c.x) > 7.25 || abs(c.y) > 7.75) return false;
    return false;
  }
  if (h.x > 0.74) return false;
  // a clear lane toward the package edge for the lens
  if (abs(c.x - 1.1) < 2.3 && c.y > 7.0 && c.y < 14.0) return false;
  // keep clear of the large parts
  if (sdRRect(c - vec2(-13.6, -3.0), vec2(5.2, 6.4), 0.5) < 0.3) return false;
  if (sdRRect(c - vec2(12.4, 4.0), vec2(3.6, 3.6), 0.2) < 0.4) return false;
  if (sdRRect(c - vec2(2.0, -13.2), vec2(8.0, 3.4), 0.5) < 0.4) return false;
  if (sdRRect(c - vec2(11.6, -6.6), vec2(2.4, 3.6), 0.2) < 0.3) return false;
  if (sdRRect(c - vec2(-3.0, 12.2), vec2(5.6, 1.5), 0.2) < 0.3) return false;
  bool across = h.y > 0.5;
  vec2 half_; float ht;
  if (h.z < 0.55) { half_ = vec2(0.31, 0.16); ht = 0.31; m = 1; }
  else if (h.z < 0.82) { half_ = vec2(0.21, 0.105); ht = 0.13; m = 2; }
  else if (h.z < 0.92) { half_ = vec2(0.5, 0.28); ht = 0.48; m = 1; }
  else { half_ = vec2(0.42, 0.42); ht = 0.34; m = 3; }
  if (across) half_ = half_.yx;
  vec2 o = c + (hash22(id + 17.0) - 0.5) * max(vec2(CELL) - half_ * 2.0 - 0.12, vec2(0.0));
  bmin = vec3(o.x - half_.x, 0.015, o.y - half_.y);
  bmax = vec3(o.x + half_.x, ht, o.y + half_.y);
  return true;
}

Hit trace(vec3 ro, vec3 rd, float tmax) {
  Hit best; best.t = tmax; best.m = -1; best.n = vec3(0, 1, 0); best.q = vec3(0); best.h = vec3(1);
  vec3 sd = rd + vec3(1e-7) * step(abs(rd), vec3(1e-7));
  vec3 inv = 1.0 / sd;
  if (rd.y < 0.0) { float t = -ro.y / rd.y; if (t > 0.0 && t < best.t) { best.t = t; best.n = vec3(0, 1, 0); best.m = 0; } }
  // processor package: substrate then stacked memory
  boxHit(best, ro, inv, SOC_MIN, SOC_MAX, 6, 0.04);
  boxHit(best, ro, inv, TOP_MIN, TOP_MAX, 7, 0.09);
  // large parts
  boxHit(best, ro, inv, vec3(-18.6, 0.02, -9.2), vec3(-8.6, 1.25, 3.2), 4, 0.22);
  boxHit(best, ro, inv, vec3(9.0, 0.06, 0.6), vec3(15.8, 0.86, 7.4), 3, 0.08);
  boxHit(best, ro, inv, vec3(-5.8, 0.02, -16.4), vec3(9.8, 1.3, -10.0), 4, 0.25);
  boxHit(best, ro, inv, vec3(9.4, 0.05, -10.0), vec3(13.8, 0.7, -3.2), 3, 0.06);
  boxHit(best, ro, inv, vec3(-8.4, 0.02, 10.9), vec3(2.4, 0.72, 13.5), 5, 0.08);
  boxHit(best, ro, inv, vec3(-8.6, 0.01, -2.4), vec3(-7.7, 0.28, 2.2), 5, 0.05);

  // scattered passives: walk the grid along the ray inside the component slab
  {
    float t0 = 0.0, t1 = best.t;
    if (rd.y < 0.0) t0 = max(0.0, (0.5 - ro.y) / rd.y);
    else t1 = min(t1, ro.y < 0.5 ? (0.5 - ro.y) / max(rd.y, 1e-6) : -1.0);
    if (t0 < t1) {
      vec3 p = ro + rd * (t0 + 1e-4);
      vec2 id = floor(p.xz / CELL);
      vec2 stp = sign(sd.xz);
      vec2 tdelta = abs(CELL * inv.xz);
      vec2 tnext = ((id + step(vec2(0.0), sd.xz)) * CELL - ro.xz) * inv.xz;
      int n = uLive == 1 ? 28 : 56;
      for (int i = uZero; i < n; i++) {
        vec3 bmin, bmax; int m;
        if (part(id, bmin, bmax, m)) boxHit(best, ro, inv, bmin, bmax, m, 0.035);
        float te = min(tnext.x, tnext.y);
        if (te > min(best.t, t1)) break;
        if (tnext.x < tnext.y) { id.x += stp.x; tnext.x += tdelta.x; } else { id.y += stp.y; tnext.y += tdelta.y; }
      }
    }
  }
  // the forest of solder balls under the package
  {
    vec2 b = iBox(ro, inv, vec3(-6.9, 0.0, -7.4), vec3(6.9, 0.22, 7.4));
    float t0 = max(b.x, 0.0), t1 = min(b.y, best.t);
    if (t0 < t1) {
      vec3 p = ro + rd * (t0 + 1e-4);
      vec2 id = floor(p.xz / BP);
      vec2 stp = sign(sd.xz);
      vec2 tdelta = abs(BP * inv.xz);
      vec2 tnext = ((id + step(vec2(0.0), sd.xz)) * BP - ro.xz) * inv.xz;
      float sy = BR / 0.112;
      vec3 rds = vec3(rd.x, rd.y * sy, rd.z);
      float len = length(rds); vec3 rdn = rds / len;
      int n = uLive == 1 ? 24 : 48;
      for (int i = uZero; i < n; i++) {
        vec2 c = (id + 0.5) * BP;
        if (abs(c.x) < 6.75 && abs(c.y) < 7.25 && hash12(id + 5.0) > 0.015) {
          vec3 ros = vec3(ro.x - c.x, (ro.y - 0.11) * sy, ro.z - c.y);
          vec2 h = iSphere(ros, rdn, vec3(0), BR);
          float th = h.x / len;
          if (h.x < h.y && th > 0.0 && th < best.t) {
            vec3 q = ros + rdn * h.x;
            best.t = th; best.n = normalize(vec3(q.x, q.y * sy, q.z)); best.m = 8; best.q = vec3(q.x, q.y / sy, q.z); best.h = vec3(id, 0.0);
            break;
          }
        }
        float te = min(tnext.x, tnext.y);
        if (te > t1) break;
        if (tnext.x < tnext.y) { id.x += stp.x; tnext.x += tdelta.x; } else { id.y += stp.y; tnext.y += tdelta.y; }
      }
    }
  }
  return best;
}

vec3 envPhone(vec3 d) {
  vec3 c = mix(vec3(0.006, 0.006, 0.007), vec3(0.03, 0.035, 0.046), saturate(d.y * 0.5 + 0.5));
  c += vec3(1.0, 0.82, 0.62) * 3.2 * pow(max(dot(d, normalize(vec3(-0.55, 0.62, 0.45))), 0.0), 24.0);
  c += vec3(0.5, 0.66, 1.0) * 1.7 * pow(max(dot(d, normalize(vec3(0.7, 0.3, -0.62))), 0.0), 18.0);
  c += vec3(0.9, 0.12, 0.1) * 0.25 * pow(max(dot(d, normalize(vec3(0.1, 0.8, -0.6))), 0.0), 8.0);
  c += vec3(0.72, 0.8, 0.95) * 0.32 * pow(max(dot(d, normalize(vec3(0.25, 0.3, 0.92))), 0.0), 5.0);
  return c;
}

// routing visible through the solder mask
vec2 traces(vec2 p, float foot) {
  vec2 blk = floor(p / 3.7);
  float h = hash12(blk);
  vec2 q = p;
  if (h < 0.34) q = q.yx; else if (h < 0.62) q = rot(0.7853981) * q;
  float pitch = 0.16;
  float f = abs(fract(q.y / pitch) - 0.5) * pitch;
  float on = step(0.3, hash12(vec2(floor(q.y / pitch), h * 91.0)));
  float line = smoothstep(0.042 + foot * 0.5, 0.042 - foot * 0.5, f) * on * smoothstep(0.35, 0.1, foot);
  // vias
  vec2 vg = p / 0.62;
  vec3 vh = hash32(floor(vg) + 9.0);
  float vd = length((fract(vg) - 0.5 - (vh.xy - 0.5) * 0.4) * 0.62);
  float via = vh.z > 0.7 ? smoothstep(0.085 + foot, 0.085 - foot, vd) - smoothstep(0.035 + foot, 0.035 - foot, vd) : 0.0;
  return vec2(line, via);
}

vec3 gEye;   // the lens position, for effects that depend on how close a surface passes
vec3 shade(Hit h, vec3 ro, vec3 rd, out vec3 F0out, out float roughOut, out vec3 nOut) {
  vec3 p = ro + rd * h.t;
  vec3 n = h.n;
  vec3 V = -rd;
  float foot = pxAt(h.t);
  // Under the package the solder balls sweep past the lens many times a second. Close to the glass they are
  // shown as satin metal under a flagged fill, so their highlights glide by and never strobe.
  float closeBy = smoothstep(8.0, 8.1, uTime) * (1.0 - smoothstep(0.7, 3.0, length(p - gEye)));
  vec3 alb = vec3(0.02); float metal = 0.0, rough = 0.5; vec3 F0 = vec3(0.04);
  vec3 emis = vec3(0.0);
  float ao = 1.0;
  bool underSoc = abs(p.x) < 7.0 && abs(p.z) < 7.5 && p.y < 0.23;
  if (h.m == 0) {
    vec2 tr = traces(p.xz, foot / max(abs(rd.y), 0.25));
    alb = vec3(0.006, 0.019, 0.016) * (1.0 + 0.5 * vnoise(p.xz * 3.0));
    alb = mix(alb, vec3(0.022, 0.06, 0.045), tr.x);
    rough = 0.34;
    float bump = tr.x * 0.5 + tr.y;
    // exposed gold pads: under the balls and on test points
    vec2 bc = (floor(p.xz / BP) + 0.5) * BP;
    float pad = underSoc ? smoothstep(0.12 + foot, 0.12 - foot, length(p.xz - bc)) : 0.0;
    vec2 tg = p.xz / 2.3;
    vec3 th = hash32(floor(tg) + 2.0);
    if (th.z > 0.86 && !underSoc) pad = max(pad, smoothstep(0.2 + foot, 0.2 - foot, length((fract(tg) - 0.5 - (th.xy - 0.5) * 0.5) * 2.3)));
    if (underSoc) { alb = mix(vec3(0.007, 0.02, 0.016), alb, 0.25); }
    float gold = max(pad, tr.y * (underSoc ? 0.1 : 0.55));
    if (gold > 0.0) {
      alb = mix(alb, vec3(0.0), gold); metal = gold; F0 = mix(F0, vec3(0.94, 0.7, 0.33), gold); rough = mix(rough, 0.28, gold);
    }
    // silkscreen outlines near the large parts
    float silk = min(abs(sdRRect(p.xz - vec2(0.0, 0.0), vec2(7.55, 8.05), 0.25)), abs(sdRRect(p.xz - vec2(12.4, 4.0), vec2(3.9, 3.9), 0.1)));
    alb = mix(alb, vec3(0.42), smoothstep(0.07 + foot, 0.07 - foot, silk) * 0.85);
    n = normalize(n + vec3(vnoise(p.xz * 9.0) - 0.5, 0.0, vnoise(p.xz * 9.0 + 5.0) - 0.5) * 0.09 + vec3(0.0, 0.0, bump * 0.05));
  } else if (h.m == 1 || h.m == 2) {
    // chip capacitors and resistors with tinned ends
    vec3 a = abs(h.q) / h.h;
    float axis = h.h.x > h.h.z ? a.x : a.z;
    float end_ = smoothstep(0.55, 0.62, axis);
    if (h.m == 1) { alb = vec3(0.23, 0.12, 0.055) * (0.85 + 0.3 * vnoise(p.xz * 40.0)); rough = 0.42; }
    else { alb = n.y > 0.7 ? vec3(0.006) : vec3(0.4, 0.4, 0.38); rough = 0.28; }
    if (end_ > 0.0) { F0 = mix(F0, vec3(0.66, 0.65, 0.63), end_); metal = end_; alb = mix(alb, vec3(0.0), end_); rough = mix(rough, 0.33, end_); }
  } else if (h.m == 3) {
    alb = vec3(0.011, 0.011, 0.012) * (0.8 + 0.5 * vnoise(p.xz * 23.0)); rough = 0.46;
    vec2 d = h.q.xz - (-h.h.xz + 0.55);
    if (n.y > 0.7) alb = mix(alb, vec3(0.12), smoothstep(0.17, 0.15, length(d)));
    n = normalize(n + (vec3(vnoise(p.xz * 31.0), 0.5, vnoise(p.xz * 31.0 + 3.0)) - 0.5) * 0.12);
  } else if (h.m == 4) {
    // stamped stainless shield
    F0 = vec3(0.56, 0.55, 0.53); metal = 1.0;
    float brush = vnoise(vec2(p.x * 1.6, p.z * 60.0 + p.y * 60.0));
    rough = 0.3 + 0.14 * brush;
    vec2 g = p.xz / 0.95;
    float hole = length((fract(g + vec2(0.0, 0.5 * mod(floor(g.x), 2.0))) - 0.5) * 0.95);
    if (n.y > 0.7) {
      float hm = smoothstep(0.19 + foot, 0.19 - foot, hole);
      F0 *= 1.0 - 0.93 * hm;
      if (hole > 0.19 && hole < 0.26) n = normalize(n + vec3(0.25, 0.0, 0.25));
    }
    n = normalize(n + vec3(vnoise(p.xz * 0.9) - 0.5, 0.0, vnoise(p.xz * 0.9 + 7.0) - 0.5) * 0.06);
  } else if (h.m == 5) {
    // board-to-board connector: black body with rows of gold contacts
    alb = vec3(0.008); rough = 0.35;
    float pin = step(0.42, fract(p.x / 0.4)) ;
    float row = step(0.45, abs(h.q.z / h.h.z)) * step(abs(h.q.z / h.h.z), 0.82);
    if (n.y > 0.6 && pin * row > 0.5) { F0 = vec3(0.98, 0.74, 0.36); metal = 1.0; rough = 0.24; alb = vec3(0.0); }
  } else if (h.m == 6) {
    // package substrate: laminate with copper layers showing at the cut edge
    if (abs(n.y) < 0.5) {
      float lay = abs(fract((p.y - 0.22) / 0.066) - 0.5);
      float cu = smoothstep(0.14, 0.1, lay) * step(0.3, hash12(floor(vec2((p.x + p.z) / 0.11, (p.y - 0.22) / 0.066))));
      alb = vec3(0.075, 0.105, 0.042) * (0.7 + 0.6 * vnoise(vec2((p.x + p.z) * 30.0, p.y * 200.0)));
      F0 = mix(vec3(0.04), vec3(0.95, 0.62, 0.45), cu); metal = cu; rough = 0.34;
    } else {
      alb = vec3(0.012, 0.02, 0.012); rough = 0.4;
      if (n.y < 0.0) {
        vec2 bc = (floor(p.xz / BP) + 0.5) * BP;
        float pad = smoothstep(0.125 + foot, 0.125 - foot, length(p.xz - bc));
        F0 = mix(F0, vec3(0.94, 0.7, 0.33), pad); metal = pad; alb *= 1.0 - pad;
      }
    }
  } else if (h.m == 7) {
    alb = vec3(0.0095, 0.0095, 0.0105) * (0.8 + 0.45 * vnoise(p.xz * 19.0)); rough = 0.4;
    if (n.y > 0.7) {
      alb = mix(alb, vec3(0.085), smoothstep(0.34, 0.3, length(p.xz - vec2(-5.4, 5.9))));
      // faint laser-etched matrix code, no lettering
      vec2 g = floor((p.xz - vec2(2.6, -5.8)) / 0.19);
      if (g.x >= 0.0 && g.y >= 0.0 && g.x < 12.0 && g.y < 12.0) alb += vec3(0.03) * step(0.55, hash12(g + 31.0));
    }
    n = normalize(n + (vec3(vnoise(p.xz * 27.0), 0.5, vnoise(p.xz * 27.0 + 3.0)) - 0.5) * 0.11);
  } else if (h.m == 8) {
    // tin-silver-copper solder, slightly crystalline
    F0 = vec3(0.72, 0.69, 0.64); metal = 1.0;
    float g = fbm3(h.q * 42.0 + h.h.x * 3.1, 3);
    rough = 0.2 + 0.3 * g * g;
    n = normalize(n + (vec3(vnoise3(h.q * 55.0), vnoise3(h.q * 55.0 + 7.0), vnoise3(h.q * 55.0 + 13.0)) - 0.5) * 0.16);
    F0 = mix(F0, vec3(0.9, 0.68, 0.34), smoothstep(-0.085, -0.105, h.q.y));
    rough = mix(rough, 0.66, closeBy);
    F0 *= 1.0 - 0.3 * closeBy;
  }
  metal = clamp(metal, 0.0, 1.0);
  if (metal > 0.5) alb = vec3(0.0);

  // occlusion: contact with the board, and the shadowed cavity under the package
  if (h.m != 0) ao *= 0.35 + 0.65 * smoothstep(0.0, 0.14, p.y);
  if (underSoc) {
    float edge = min(7.0 - abs(p.x), 7.5 - abs(p.z));
    ao *= 0.12 + 0.88 * exp(-edge * 0.55);
  } else if (h.m == 0) {
    float d = min(sdRRect(p.xz, vec2(7.0, 7.5), 0.1), sdRRect(p.xz - vec2(-13.6, -3.0), vec2(5.0, 6.2), 0.2));
    d = min(d, sdRRect(p.xz - vec2(2.0, -13.2), vec2(7.8, 3.2), 0.2));
    ao *= 0.4 + 0.6 * smoothstep(0.0, 1.4, d);
  }

  vec3 col = vec3(0.0);
  vec3 L1 = normalize(vec3(-0.55, 0.62, 0.45)), L2 = normalize(vec3(0.7, 0.3, -0.62));
  // shadows from the package onto the board
  float s1 = 1.0, s2 = 1.0;
  for (int i = uZero; i < 2; i++) {
    vec3 L = i == 0 ? L1 : L2;
    vec2 a = iBox(p + n * 0.004, 1.0 / L, SOC_MIN, TOP_MAX);
    float s = (a.x < a.y && a.y > 0.0) ? 0.08 : 1.0;
    if (i == 0) s1 = s; else s2 = s;
  }
  col += brdf(n, V, L1, alb, rough, F0, metal, vec3(1.0, 0.84, 0.66) * 3.4) * s1 * (underSoc ? 0.2 : 1.0);
  col += brdf(n, V, L2, alb, rough, F0, metal, vec3(0.55, 0.68, 1.0) * 2.0) * s2 * (underSoc ? 0.35 : 1.0);
  // the processor's own faint warmth lights the cavity beneath it
  vec3 lp = vec3(0.0, 0.2, 0.6);
  vec3 Lg = lp - p; float dg = length(Lg); Lg /= dg;
  if (underSoc) col += brdf(n, V, Lg, alb, rough, F0, metal, vec3(1.0, 0.55, 0.24) * uGlow * 22.0 / (1.0 + dg * dg * 0.45));
  // and cool fill from the open side of the package
  if (underSoc) col += brdf(n, V, vec3(0.0, 0.06, 1.0), alb, rough, F0, metal, vec3(0.7, 0.8, 1.0) * 5.0 * exp(-(7.5 - p.z) * 0.18) * (1.0 - 0.7 * closeBy));
  col += alb * vec3(0.05, 0.052, 0.06) * ao;
  col += emis;
  F0out = metal > 0.0 ? F0 : vec3(0.04);
  roughOut = rough;
  nOut = n;
  return col * (0.35 + 0.65 * ao);
}

vec4 render(vec3 ro, vec3 rd, vec2 ndc) {
  vec3 col = vec3(0.0);
  vec3 thr = vec3(1.0);
  vec3 o = ro, d = rd;
  gEye = ro;
  float depth = 600.0;
  for (int bounce = uZero; bounce < 2; bounce++) {
    Hit h = trace(o, d, 600.0);
    if (h.m < 0) { col += thr * envPhone(d) * (bounce == 0 ? 0.5 : 1.0); break; }
    if (bounce == 0) depth = h.t;
    vec3 F0, n; float rough;
    vec3 c = shade(h, o, d, F0, rough, n);
    vec3 p = o + d * h.t;
    col += thr * c;
    float NoV = saturate(dot(n, -d));
    vec3 k = envBRDF(F0, rough, NoV) * (1.0 - rough * 0.8);
    bool cavity = abs(p.x) < 7.0 && abs(p.z) < 7.5 && p.y < 0.23;
    if (bounce == 1 || max(k.r, max(k.g, k.b)) < 0.03) {
      col += thr * envBRDF(F0, rough, NoV) * envPhone(reflect(d, n)) * (cavity ? 0.08 : 1.0);
      break;
    }
    thr *= k;
    d = reflect(d, n);
    // rough surfaces jitter the mirror ray; accumulation averages it out
    d = normalize(d + (hash33(vec3(gl_FragCoord.xy, uTime * 97.0 + uJitter.x * 31.0)) - 0.5) * rough * rough * 0.45);
    o = p + n * 0.003;
  }
  col = min(col, vec3(7.0));
  // dim dusty haze deep inside the phone
  float fog = 1.0 - exp(-depth * 0.0045);
  col = mix(col, vec3(0.006, 0.006, 0.008), fog);
  return vec4(col, depth);
}
