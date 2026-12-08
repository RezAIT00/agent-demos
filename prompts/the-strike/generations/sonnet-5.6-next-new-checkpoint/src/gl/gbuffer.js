// The material pass. Every surface in the town is textured here, procedurally,
// into albedo/wetness, normal/roughness and emission/class.
import * as THREE from 'three';
import { HEAD } from './glsl.js';

const VERT = /* glsl */ `precision highp float;
in vec3 position;
in vec3 normal;
in vec2 uv;
in vec4 acolor;
in vec4 amat;
uniform mat4 uViewProj;
out vec3 vW;
out vec3 vN;
out vec2 vUv;
out vec3 vC;
flat out vec4 vM;
void main() {
  vW = position;
  vN = normal;
  vUv = uv;
  vC = acolor.rgb * acolor.rgb;
  vM = amat;
  gl_Position = uViewProj * vec4(position, 1.0);
}
`;

const FRAG = HEAD + /* glsl */ `
in vec3 vW;
in vec3 vN;
in vec2 vUv;
in vec3 vC;
flat in vec4 vM;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;

uniform sampler2D uNoise;
uniform sampler2D uCobble;
uniform sampler2D uRainTop;
uniform vec4 uRainBox;
uniform vec3 uCamPos;
uniform float uTimeS;
uniform float uMirror;
uniform vec4 uPuddles[20];
uniform vec3 uEyeShine;

vec4 nz(vec2 p) { return texture(uNoise, p); }
vec2 ng(vec4 n) { return (n.gb - 0.5) * 2.0; }

// ring waves from rain hitting standing water; returns the surface slope
vec2 rippleLayer(vec2 p, float cell, float seed) {
  vec2 g = vec2(0.0);
  vec2 id = floor(p / cell);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = id + vec2(float(i), float(j));
      vec3 h = hash32(c + seed);
      vec2 centre = (c + 0.2 + 0.6 * h.xy) * cell;
      float period = 0.55;
      float age = fract(uTimeS / period + h.z) * period;
      float rad = 0.012 + age * 0.26;
      vec2 d = p - centre;
      float r = length(d);
      float x = r - rad;
      float w = 0.012 + age * 0.05;
      if (abs(x) > w * 2.5) continue;
      float amp = exp(-age * 6.5) * 0.34 * step(0.3, hash11(h.z * 91.0));
      float env = exp(-x * x / (w * w));
      float k = 260.0 / (1.0 + age * 5.0);
      g += d / max(r, 1e-4) * (amp * env * cos(x * k));
    }
  }
  return g;
}

vec2 splashRing(vec2 p, vec2 c, float rad, float amp) {
  vec2 d = p - c;
  float r = length(d);
  float x = r - rad;
  float env = exp(-x * x / 0.0016);
  return d / max(r, 1e-4) * (amp * env * cos(x * 140.0));
}

void ground(inout vec3 albedo, inout vec3 N, inout float rough, inout float wet, inout float cls) {
  vec2 p = vW.xz;
  vec2 dx = dFdx(p) / 4.0, dy = dFdy(p) / 4.0;
  vec2 fc = vec2(-7.6, 1.6);
  vec2 df = p - fc;
  float r = length(df);
  vec2 cuv = p / 4.0;
  vec2 tx = vec2(1.0, 0.0), tz = vec2(0.0, 1.0);
  if (r < 7.6) {
    float rowH = 4.0 / 29.0;
    float row = floor(r / rowH);
    float th = atan(df.y, df.x);
    float rr = (row + 0.5) * rowH;
    cuv = vec2(th * rr + hash11(row) * 4.0, r) / 4.0;
    tx = vec2(-sin(th), cos(th));
    tz = df / max(r, 1e-3);
  }
  vec3 V = normalize(uCamPos - vW);
  float dist = length(uCamPos - vW);
  vec2 uvp = cuv;
  if (dist < 16.0 && uMirror < 0.5) {
    const int STEPS = 16;
    vec2 vt = vec2(dot(V.xz, tx), dot(V.xz, tz));
    vec2 delta = -(vt / max(abs(V.y), 0.16)) * (0.032 / 4.0) / float(STEPS);
    float layer = 1.0 / float(STEPS);
    float cur = 0.0;
    float d = 1.0 - textureGrad(uCobble, uvp, dx, dy).r;
    float prev = d;
    for (int i = 0; i < STEPS; i++) {
      if (cur >= d) break;
      uvp += delta;
      prev = d;
      d = 1.0 - textureGrad(uCobble, uvp, dx, dy).r;
      cur += layer;
    }
    float after = d - cur, before = prev - cur + layer;
    float w = clamp(after / min(after - before, -1e-4), 0.0, 1.0);
    uvp -= delta * w;
  }
  vec4 cb = textureGrad(uCobble, uvp, dx, dy);
  float h = cb.r;
  vec2 sn = (cb.gb * 255.0 - 128.0) / 127.0;
  float sid = cb.a + floor(uvp.x) * 0.37 + floor(uvp.y) * 0.19;
  vec3 sh = hash32(vec2(floor(sid * 255.0), 3.0));
  vec3 stone = mix(vec3(0.052, 0.050, 0.050), vec3(0.15, 0.128, 0.108), sh.x);
  stone = mix(stone, vec3(0.13, 0.082, 0.066), step(0.84, sh.y));
  stone = mix(stone, vec3(0.07, 0.084, 0.098), step(0.86, sh.z));
  vec4 fine = textureGrad(uNoise, p * 1.7, dFdx(p) * 1.7, dFdy(p) * 1.7);
  vec4 broad = textureGrad(uNoise, p * 0.11, dFdx(p) * 0.11, dFdy(p) * 0.11);
  stone *= 0.7 + 0.6 * fine.a;
  vec2 slope = vec2(tx.x * sn.x + tz.x * sn.y, tx.y * sn.x + tz.y * sn.y);
  slope += ng(fine) * 0.1;
  vec3 n = normalize(vec3(slope.x, sqrt(max(0.08, 1.0 - dot(slope, slope))), slope.y));

  // joints: grit, mud and moss
  float joint = smoothstep(0.34, 0.2, h);
  float mossy = joint * smoothstep(0.52, 0.7, broad.r + (abs(p.x) > 2.2 && p.y > 16.0 ? 0.14 : 0.0));
  vec3 grit = mix(vec3(0.016, 0.012, 0.009), vec3(0.05, 0.04, 0.026), fine.r);
  vec3 col = mix(stone, grit, joint);
  col = mix(col, vec3(0.022, 0.044, 0.008) * (0.5 + fine.a), mossy);
  col = mix(col, vec3(0.03, 0.05, 0.012), smoothstep(0.7, 0.85, fine.r * broad.a * 1.8) * 0.6);

  // standing water
  float wl = 0.17 + (broad.a - 0.5) * 0.12;
  float edge = (textureGrad(uNoise, p * 0.45, dFdx(p) * 0.45, dFdy(p) * 0.45).r - 0.5);
  float deep = 0.0;
  for (int i = 0; i < 20; i++) {
    vec4 q = uPuddles[i];
    vec2 u = (p - q.xy) / q.zw;
    float m = 1.0 - length(u) + edge * 1.25 + (broad.r - 0.5) * 0.3;
    deep = max(deep, m);
  }
  wl = max(wl, smoothstep(-0.05, 0.42, deep) * 1.14);
  // gutters along the street
  float gutter = 0.0;
  if (p.y > 15.0 && p.y < 84.0) gutter = smoothstep(0.34, 0.1, abs(abs(p.x) - 2.82));
  if (gutter > 0.0) {
    h -= gutter * 0.55;
    wl = max(wl, 0.52 * gutter);
    col *= 1.0 - gutter * 0.25;
  }
  bool water = h < wl;
  wet = 1.0;
  if (water) {
    cls = 3.0;
    float t = uTimeS;
    vec2 g = rippleLayer(p, 0.34, 7.0) + rippleLayer(p + 0.171, 0.52, 23.0);
    // the splash under the child's boots
    vec2 boot = vec2(-1.72, 46.15);
    if (distance(p, boot) < 1.0) {
      float grow = clamp(0.2 + t * 8.0, 0.2, 1.0);
      g += splashRing(p, boot, 0.2 + 0.1 * grow, 0.3) + splashRing(p, boot, 0.34 + 0.14 * grow, 0.2) + splashRing(p, boot, 0.55 + 0.2 * grow, 0.11);
    }
    vec2 flow = ng(textureGrad(uNoise, vec2(p.x * 2.2, p.y * 0.55 - t * 0.9), dFdx(p) * 2.2, dFdy(p) * 2.2));
    g += flow * (0.12 * gutter + 0.006);
    g += ng(textureGrad(uNoise, p * 0.8, dFdx(p) * 0.8, dFdy(p) * 0.8)) * 0.012;
    N = normalize(vec3(-g.x, 1.0, -g.y));
    float depth = clamp((wl - h) * 1.5, 0.0, 1.0);
    albedo = col * mix(0.5, 0.2, depth);
    rough = 0.02;
  } else {
    float film = smoothstep(wl + 0.12, wl, h);
    N = normalize(mix(n, vec3(0.0, 1.0, 0.0), film * 0.7));
    albedo = col * mix(0.55, 0.45, film);
    rough = mix(0.26 + fine.r * 0.22, 0.1, film);
    rough = mix(rough, 0.8, mossy);
    wet = 1.0 - mossy * 0.5;
    cls = 0.0;
  }
}

void main() {
  if (uMirror > 0.5 && vW.y < 0.03) discard;
  int id = int(vM.x + 0.5);
  float seed = vM.w;
  float param = vM.z;
  vec3 V = normalize(uCamPos - vW);
  vec3 Ng = normalize(vN);
  bool twoSided = id == 11 || id == 12 || id == 15 || id == 19 || id == 27 || id == 28 || id == 31 || id == 32 || id == 33 || id == 34;
  if (dot(Ng, V) < 0.0) {
    if (twoSided || !gl_FrontFacing) Ng = -Ng;
  }

  // cotangent frame from screen derivatives
  vec3 dp1 = dFdx(vW), dp2 = dFdy(vW);
  vec2 du1 = dFdx(vUv), du2 = dFdy(vUv);
  vec3 dp2p = cross(dp2, Ng), dp1p = cross(Ng, dp1);
  vec3 T = dp2p * du1.x + dp1p * du2.x;
  vec3 B = dp2p * du1.y + dp1p * du2.y;
  float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  T *= inv;
  B *= inv;

  float roofH = texture(uRainTop, (vW.xz + Ng.xz * 0.12 - uRainBox.xy) * uRainBox.zw).r;
  float shelter = smoothstep(0.12, 0.7, roofH - vW.y);
  float expose = 1.0 - shelter * 0.72;

  vec3 albedo = vC;
  vec3 N = Ng;
  vec3 emit = vec3(0.0);
  float rough = vM.y;
  float wet = expose * (0.45 + 0.55 * saturate1(Ng.y));
  float cls = 0.0;
  float porous = 0.35;
  vec2 u = vUv;

  vec4 n1 = nz(u * 0.55 + seed * 0.137);
  vec4 n2 = nz(u * 3.1 + seed * 0.071);
  // rain running down upright faces
  float rivulet = smoothstep(0.56, 0.74, nz(vec2(u.x * 1.3 + seed * 0.31, u.y * 0.09)).a);

  if (id == 30) {
    ground(albedo, N, rough, wet, cls);
    porous = 0.0;
  } else if (id == 0) {
    // ashlar
    float rowH = 0.42;
    float row = floor(u.y / rowH);
    float x = u.x + hash11(row + seed) * 0.72;
    float k = floor(x / 0.72);
    float b0 = k * 0.72 + (hash12(vec2(k, row)) - 0.5) * 0.3;
    float b1 = (k + 1.0) * 0.72 + (hash12(vec2(k + 1.0, row)) - 0.5) * 0.3;
    if (x < b0) { k -= 1.0; b1 = b0; b0 = k * 0.72 + (hash12(vec2(k, row)) - 0.5) * 0.3; }
    else if (x >= b1) { k += 1.0; b0 = b1; b1 = (k + 1.0) * 0.72 + (hash12(vec2(k + 1.0, row)) - 0.5) * 0.3; }
    float yy = u.y - row * rowH;
    float dxl = x - b0, dxr = b1 - x, dyb = yy, dyt = rowH - yy;
    float d = min(min(dxl, dxr), min(dyb, dyt)) + (n2.r - 0.5) * 0.012;
    float mortar = smoothstep(0.014, 0.007, d);
    vec2 g = vec2(0.0);
    if (dxl < 0.035) g.x = 1.0 - dxl / 0.035;
    if (dxr < 0.035) g.x = -(1.0 - dxr / 0.035);
    if (dyb < 0.035) g.y = 1.0 - dyb / 0.035;
    if (dyt < 0.035) g.y = -(1.0 - dyt / 0.035);
    vec3 h = hash32(vec2(k, row + seed));
    vec4 grain = nz(u * 1.4 + h.xy);
    vec3 col = vC * (0.72 + 0.55 * h.x) * (0.78 + 0.44 * grain.r);
    col = mix(col, col * vec3(1.12, 0.95, 0.8), step(0.7, h.y));
    col = mix(col, vC * 1.15, mortar);
    col *= 1.0 - 0.45 * smoothstep(0.62, 0.85, n1.a) * (0.4 + rivulet);
    float moss = smoothstep(0.56, 0.78, n1.r + saturate1(1.4 - vW.y) * 0.3 + mortar * 0.18);
    col = mix(col, vec3(0.03, 0.055, 0.012) * (0.6 + n2.a), moss * (vW.y < 2.2 || Ng.y > 0.5 ? 0.8 : 0.28));
    albedo = col;
    N = normalize(Ng - T * (g.x * 0.5 + ng(grain).x * 0.35) - B * (g.y * 0.5 + ng(grain).y * 0.35) - (T * ng(n2).x + B * ng(n2).y) * 0.18);
    rough = 0.62;
    porous = 0.5;
  } else if (id == 1) {
    // lime plaster
    vec4 n3 = nz(u * 0.17 + seed * 0.53);
    vec3 col = vC * (0.84 + 0.32 * n1.r) * (0.9 + 0.2 * n3.a);
    float streak = smoothstep(0.55, 0.8, nz(vec2(u.x * 0.8 + seed, u.y * 0.055)).r);
    col *= 1.0 - streak * 0.34;
    col *= 1.0 - smoothstep(1.3, 0.0, vW.y) * 0.4;
    float crack = smoothstep(0.012, 0.0, abs(nz(u * 0.31 + seed * 0.17).r - 0.5)) * step(0.6, n3.r);
    col *= 1.0 - crack * 0.5;
    albedo = col;
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.16 - (T * ng(n1).x + B * ng(n1).y) * 0.12);
    rough = 0.72;
    porous = 0.55;
    if (param > 1.5) { wet = 0.0; rough = 0.9; porous = 0.0; }
  } else if (id == 2 || id == 16) {
    // oak beams and sawn wood
    vec2 g = (id == 16 && param > 0.5) ? u.yx : u;
    vec4 grain = nz(vec2(g.x * 0.42 + seed * 0.23, g.y * 6.5 + seed * 0.11));
    vec4 g2 = nz(vec2(g.x * 0.9 + seed * 0.71, g.y * 17.0));
    vec3 col = vC * (0.55 + 0.9 * grain.r) * (0.8 + 0.4 * g2.a);
    float check = smoothstep(0.02, 0.0, abs(g2.r - 0.52)) * step(0.55, grain.a);
    col *= 1.0 - check * 0.6;
    albedo = col;
    float s = ng(grain).y * 0.45 + ng(g2).y * 0.25;
    N = normalize(Ng - ((id == 16 && param > 0.5) ? T : B) * s);
    rough = id == 2 ? 0.46 : 0.36;
    porous = 0.45;
  } else if (id == 3 || id == 4) {
    // slates and clay tiles
    vec3 col = vC;
    vec2 g = vec2(0.0);
    if (param > 0.5 && param < 1.5) {
      float gauge = id == 3 ? 0.17 : 0.155, tw = id == 3 ? 0.24 : 0.19;
      float row = floor(u.y / gauge);
      float x = u.x / tw + mod(row, 2.0) * 0.5;
      float k = floor(x);
      float fx = fract(x), fy = u.y / gauge - row;
      // once a slate is only a pixel or two wide, fade its joints to their mean
      float fine = 1.0 - smoothstep(0.22, 0.75, max(fwidth(u.x) / tw, fwidth(u.y) / gauge));
      col *= mix(1.0, 0.7 + 0.6 * hash12(vec2(k, row + seed)), fine);
      col *= mix(0.93, 1.0 - smoothstep(0.06, 0.0, min(fx, 1.0 - fx)) * 0.55, fine);
      col *= mix(0.93, 0.62 + 0.38 * smoothstep(0.0, 0.35, fy), fine);
      g = vec2(id == 4 ? (fx - 0.5) * 0.9 * fine : 0.0, -0.18);
    }
    col *= 0.75 + 0.5 * n2.r;
    float lichen = smoothstep(0.66, 0.8, nz(vW.xz * 0.21 + vW.y * 0.13).r + n2.a * 0.22 - 0.12);
    col = mix(col, vec3(0.045, 0.06, 0.018), lichen * 0.75);
    col = mix(col, vec3(0.3, 0.17, 0.03), smoothstep(0.78, 0.86, nz(u * 2.3 + 0.37).a) * 0.7 * step(0.5, n1.a));
    albedo = col;
    N = normalize(Ng - T * (g.x + ng(n2).x * 0.12) - B * (g.y + ng(n2).y * 0.12));
    rough = id == 3 ? 0.24 : 0.34;
    if (param > 1.5) rough = 0.3;
    porous = id == 3 ? 0.15 : 0.35;
  } else if (id == 5) {
    float row = floor(u.y / 0.075);
    float x = u.x / 0.225 + mod(row, 2.0) * 0.5;
    float k = floor(x);
    float fx = fract(x) * 0.225, fy = u.y - row * 0.075;
    float d = min(min(fx, 0.225 - fx), min(fy, 0.075 - fy));
    float mortar = smoothstep(0.009, 0.004, d);
    vec3 h = hash32(vec2(k, row + seed));
    vec3 col = vC * (0.6 + 0.8 * h.x) * (0.75 + 0.5 * n2.r);
    col = mix(col, vec3(0.22, 0.19, 0.16) * (0.6 + n2.a * 0.7), mortar);
    col *= 1.0 - smoothstep(0.55, 0.85, n1.r) * 0.55;
    albedo = col;
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.3 + B * mortar * (fy < 0.037 ? 0.4 : -0.4));
    rough = 0.65;
    porous = 0.55;
  } else if (id == 6) {
    vec3 col = vC * (0.86 + 0.28 * n2.r);
    float chip = smoothstep(0.74, 0.8, nz(u * 5.3 + seed).r);
    col = mix(col, vec3(0.1, 0.062, 0.035), chip * 0.7);
    if (param > 1.5) {
      float hill = 0.55 + 0.18 * sin(u.x * 11.0) + (n2.r - 0.5) * 0.3;
      float yy = (u.y - 0.77) / 0.26;
      col = yy > hill ? mix(vec3(0.35, 0.28, 0.18), vec3(0.08, 0.14, 0.22), yy) : mix(vec3(0.02, 0.05, 0.02), vec3(0.1, 0.09, 0.03), n1.r);
      wet = 0.0;
    }
    albedo = col;
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.06);
    porous = 0.1;
  } else if (id == 7) {
    // glazed window with a room behind it
    float W = vM.y, H = vM.z;
    vec3 Tn = normalize(T), Bn = normalize(B);
    vec3 rd = -V;
    // beads of rain on the pane
    vec2 cell = u / 0.017;
    vec2 cid = floor(cell);
    vec3 h = hash32(cid + seed);
    vec2 off = fract(cell) - (0.25 + 0.5 * h.xy);
    float br = 0.12 + 0.28 * h.z * h.z;
    float bead = step(length(off), br) * step(0.35, hash12(cid * 1.7 + 3.0));
    float run = smoothstep(0.62, 0.72, nz(vec2(u.x * 5.0 + seed * 0.1, u.y * 0.12)).r);
    vec2 bend = bead > 0.0 ? off / br : vec2(0.0);
    bend += ng(nz(vec2(u.x * 5.0 + seed * 0.1, u.y * 0.4))) * run * 0.35;
    vec3 d = vec3(dot(rd, Tn), dot(rd, Bn), dot(rd, Ng));
    d.xy -= bend * 0.45;
    d.z = min(d.z, -0.08);
    d = normalize(d);
    float depth = 2.2 + hash11(seed + 3.0) * 1.8;
    vec3 lo = vec3(-0.35 - hash11(seed + 1.0), -0.95, -depth);
    vec3 hi = vec3(W + 0.35 + hash11(seed + 2.0), H + 0.5, 0.02);
    vec3 o = vec3(u, 0.0);
    vec3 tm = (mix(lo, hi, step(0.0, d)) - o) / d;
    float t = min(min(tm.x, tm.y), tm.z);
    vec3 q = o + d * t;
    vec3 wallCol = mix(vec3(0.55, 0.36, 0.2), vec3(0.32, 0.38, 0.3), step(0.66, hash11(seed + 4.0)));
    wallCol = mix(wallCol, vec3(0.5, 0.18, 0.12), step(0.8, hash11(seed + 5.0)));
    vec3 c;
    if (t == tm.z) {
      c = wallCol * (0.85 + 0.15 * step(0.5, fract(q.x * 7.0)));
      float cx = lo.x + 0.25 + hash11(seed + 6.0) * (hi.x - lo.x - 1.2);
      if (q.x > cx && q.x < cx + 0.85 && q.y < 0.55 + hash11(seed + 7.0) * 0.75) {
        c = vec3(0.16, 0.07, 0.03) * (0.7 + 0.6 * step(0.5, fract(q.y * 3.4)));
        c += vec3(0.25, 0.2, 0.12) * step(0.93, fract(q.x * 9.0)) * step(0.5, fract(q.y * 3.4));
      }
      vec2 pc = vec2(q.x - (cx < W * 0.5 ? cx + 1.35 : cx - 0.5), q.y - 0.95);
      if (abs(pc.x) < 0.28 && abs(pc.y) < 0.21) c = max(abs(pc.x) - 0.24, abs(pc.y) - 0.17) > 0.0 ? vec3(0.4, 0.26, 0.08) : vec3(0.08, 0.14, 0.18) + vec3(0.2, 0.12, 0.02) * step(pc.y, sin(pc.x * 14.0) * 0.05 - 0.02);
    } else if (t == tm.y) {
      c = d.y > 0.0 ? vec3(0.62, 0.52, 0.38) * (0.9 + 0.1 * step(0.88, fract(q.x * 1.4))) : vec3(0.16, 0.08, 0.04) * (0.7 + 0.5 * step(0.5, fract(q.x * 4.0)));
    } else {
      c = wallCol * 0.72;
    }
    vec3 lp = vec3(W * (0.15 + 0.7 * hash11(seed + 8.0)), H * 0.72 + 0.1 * hash11(seed + 9.0), -depth * (0.35 + 0.35 * hash11(seed + 10.0)));
    float ld = dot(q - lp, q - lp);
    c *= 0.28 + 1.15 / (0.6 + ld * 0.85);
    // the lampshade
    vec3 oc = o - lp;
    float bq = dot(oc, d), cq = dot(oc, oc) - 0.017;
    float disc = bq * bq - cq;
    if (disc > 0.0 && -bq - sqrt(disc) < t) c = vec3(2.6, 1.9, 1.1) * (0.6 + 0.4 * sqrt(disc) / 0.13);
    // curtains just behind the glass
    float tc = 0.09 / -d.z;
    vec3 cq3 = o + d * tc;
    float cw = hash11(seed + 11.0) * 0.34 * W;
    float tie = 1.0 - 0.55 * exp(-pow((cq3.y / H - 0.35) * 4.5, 2.0));
    float cl = min(cq3.x, W - cq3.x);
    if (cl < cw * tie && cw > 0.08 * W) {
      float pleat = 0.5 + 0.5 * sin(cq3.x * 70.0 + sin(cq3.y * 5.0) * 1.5);
      vec3 cc = mix(vec3(0.75, 0.62, 0.45), vec3(0.45, 0.08, 0.05), step(0.55, hash11(seed + 12.0)));
      c = cc * (0.22 + 0.34 * pleat);
    } else if (hash11(seed + 13.0) > 0.78 && cq3.y > H * (0.55 + 0.2 * hash11(seed + 14.0))) {
      c = vec3(0.5, 0.36, 0.2) * (0.5 + 0.14 * step(0.5, fract(cq3.y * 26.0)));
    }
    float lit = max(max(vC.r, vC.g), vC.b);
    vec3 e = c * vC * 1.55;
    // condensation gathering low on the pane
    float fog = saturate1((0.32 - u.y / H) * 2.2 + (0.16 - min(u.x, W - u.x) / W)) * (0.35 + 0.65 * nz(u * 1.9 + seed).r);
    fog *= (1.0 - run * 0.85) * (1.0 - bead);
    e = mix(e, vC * (0.5 + 0.5 * nz(u * 0.7 + seed).r) * 0.85, fog * 0.8);
    e *= 1.0 + bead * (bend.y * -0.5 + 0.15);
    if (lit < 0.01) e = c * vec3(0.0016, 0.002, 0.0032);
    emit = e;
    albedo = vec3(0.0);
    N = normalize(Ng + (Tn * bend.x + Bn * bend.y) * 0.5 + (Tn * ng(n1).x + Bn * ng(n1).y) * 0.025);
    rough = 0.05;
    wet = 0.0;
    porous = 0.0;
    cls = 5.0;
  } else if (id == 8) {
    float rust = smoothstep(0.62, 0.8, nz(vW.xz * 3.1 + vW.y * 2.3).r);
    albedo = mix(vC + vec3(0.025), vec3(0.09, 0.035, 0.012), rust * 0.65);
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.14);
    rough = mix(vM.y, 0.62, rust);
    cls = rust > 0.5 ? 0.0 : 1.0;
    porous = 0.0;
  } else if (id == 9) {
    float pat = nz(vW.xy * 1.7 + vW.z * 1.3).r + (n2.r - 0.5) * 0.4;
    if (param > 0.5) {
      albedo = mix(vC * 2.2, vec3(0.09, 0.2, 0.14), smoothstep(0.62, 0.78, pat) * 0.8);
      cls = pat > 0.7 ? 0.0 : 1.0;
      rough = 0.24;
    } else {
      albedo = mix(vC * (0.6 + n2.a), vec3(0.28, 0.13, 0.06), smoothstep(0.64, 0.74, pat) * 0.8);
      cls = pat > 0.69 ? 1.0 : 0.0;
      rough = 0.4;
    }
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.12);
    porous = 0.0;
  } else if (id == 10) {
    albedo = min(vC * 2.1, vec3(0.95)) * (0.7 + 0.5 * n2.r);
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.06);
    cls = 1.0;
    porous = 0.0;
  } else if (id == 11) {
    // woven wool, beaded with water
    vec3 q = vW * 160.0;
    float weave = sin(q.x + q.z) * sin(q.y * 1.3);
    vec4 fz = nz(vec2(vW.x + vW.z * 0.7, vW.y) * 2.6 + seed);
    albedo = vC * (0.82 + 0.3 * fz.r + weave * 0.08);
    vec3 cellp = vW / 0.0085;
    vec3 ci = floor(cellp);
    vec3 hh = hash32(ci.xy + ci.z * 17.3);
    vec3 off = fract(cellp) - (0.3 + 0.4 * hh);
    float bead = step(length(off), 0.2 + 0.16 * hh.z) * step(0.72, hh.x) * expose;
    N = normalize(Ng - (T * ng(fz).x + B * ng(fz).y) * 0.2 + off * bead * 3.0);
    rough = mix(0.82, 0.05, bead);
    wet = bead * 0.9 + 0.12 * expose;
    porous = 0.45;
    cls = bead > 0.5 ? 0.0 : 2.0;
  } else if (id == 12) {
    vec3 col = vC;
    if (param >= 0.0) {
      float pr = floor(param / 4096.0), pg = floor(mod(param, 4096.0) / 64.0), pb = mod(param, 64.0);
      vec3 cb = vec3(pr, pg, pb) / 63.0;
      cb *= cb;
      float s = fract(u.x / 0.27);
      float aa = fwidth(u.x / 0.27);
      col = mix(vC, cb, smoothstep(0.5 - aa, 0.5 + aa, s) * smoothstep(1.0, 1.0 - aa, s));
    }
    float weave = sin(u.x * 900.0) * sin(u.y * 900.0);
    col *= 0.86 + 0.28 * n2.r + weave * 0.05;
    col *= 1.0 - smoothstep(0.55, 0.8, n1.r) * 0.3;
    albedo = col;
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.16 - (T * ng(n1).x + B * ng(n1).y) * 0.2);
    rough = param < 0.0 ? 0.3 : 0.48;
    cls = param < 0.0 ? 0.0 : 2.0;
    porous = 0.3;
  } else if (id == 13) {
    albedo = vC * (0.7 + 0.6 * n2.r);
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.25);
    rough = 0.34;
    porous = 0.2;
    if (param > 1.5) {
      // oilskin: satin cloth with rain standing on it in beads
      vec2 wp = vec2(vW.x + vW.z * 0.8, vW.y) * 150.0;
      vec2 cid = floor(wp);
      vec3 hh = hash32(cid);
      vec2 d = (fract(wp) - 0.3 - 0.4 * hh.xy) / (0.16 + 0.2 * hh.z);
      float bead = step(dot(d, d), 1.0) * step(0.55, hash12(cid + 7.0));
      albedo = vC * (0.82 + 0.3 * nz(vec2(vW.x + vW.z, vW.y) * 2.4).r) * (1.0 - 0.25 * bead * saturate1(d.y));
      N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.1 + (T * d.x + B * d.y) * bead * 0.8);
      rough = mix(0.5, 0.06, bead);
      wet = mix(0.35, 1.0, bead);
      porous = 0.0;
    }
  } else if (id == 14) {
    vec4 pore = nz(vec2(vW.x + vW.z, vW.y) * 11.0);
    albedo = vC * (0.9 + 0.2 * nz(vec2(vW.x + vW.z, vW.y) * 3.0).r);
    if (param > 0.5) albedo *= vec3(1.0, 0.72, 0.72);
    N = normalize(Ng - (T * ng(pore).x + B * ng(pore).y) * 0.08);
    rough = 0.4;
    wet = 0.4 * expose;
    cls = 2.0;
    porous = 0.05;
  } else if (id == 15) {
    vec4 strand = nz(vec2((vW.x + vW.z) * 26.0, vW.y * 2.2));
    albedo = vC * (0.45 + 1.2 * strand.r);
    N = normalize(Ng - T * ng(strand).x * 0.5);
    rough = 0.34;
    wet = 0.3 * expose;
    cls = 2.0;
    if (param > 1.5) { albedo = vec3(0.5, 0.47, 0.42); wet = 0.0; rough = 0.25; }
    porous = 0.2;
  } else if (id == 17) {
    vec4 s = nz(vec2(vW.x + vW.z, vW.y) * 9.0 + seed);
    vec3 col = vC;
    if (param < 0.5) {
      col = mix(vC, vC * vec3(1.5, 2.2, 0.7) + vec3(0.04, 0.03, 0.0), smoothstep(0.4, 0.75, nz(vW.xz * 2.3).r));
      col += vec3(0.25, 0.2, 0.08) * step(0.8, nz(vec2(vW.x + vW.z, vW.y) * 31.0).a) * 0.4;
    } else if (param < 1.5) {
      col = vC * (0.5 + 1.0 * s.r);
      rough = 0.6;
    } else if (param > 2.5) {
      col = mix(vC, vec3(0.1, 0.12, 0.24), smoothstep(0.45, 0.7, s.r) * 0.55);
    }
    albedo = col;
    float pit = param > 1.5 && param < 2.5 ? 0.5 : 0.05;
    N = normalize(Ng - (T * ng(nz(u * 7.0)).x + B * ng(nz(u * 7.0)).y) * pit);
    wet = 0.85 * expose;
    porous = 0.05;
  } else if (id == 18) {
    vec4 b1 = nz(vec2(u.x * 2.3 + seed * 0.37, u.y * 0.42));
    vec4 b2 = nz(vec2(u.x * 6.0 + seed * 0.11, u.y * 1.7));
    float furrow = smoothstep(0.34, 0.56, b1.r);
    albedo = vC * (0.25 + 0.95 * furrow) * (0.7 + 0.6 * b2.a);
    float moss = smoothstep(0.55, 0.75, nz(vW.xy * 0.7 + vW.z * 0.9).r + Ng.y * 0.12);
    albedo = mix(albedo, vec3(0.032, 0.055, 0.01) * (0.4 + b2.r * 1.2), moss * 0.7);
    N = normalize(Ng - T * (ng(b1).x * 1.3 + ng(b2).x * 0.5) - B * (ng(b1).y * 0.3 + ng(b2).y * 0.4));
    rough = 0.56;
    porous = 0.45;
  } else if (id == 19) {
    if (param > 1.5 && nz(vW.xz * 0.83 + vW.y * 0.61).a < 0.4) discard;
    vec3 col = vC * (0.7 + 0.6 * hash11(seed));
    if (param < 0.5) {
      col *= 1.0 + 0.7 * smoothstep(0.012, 0.0, abs(u.y - 0.0) * 0.04);
      col *= 0.85 + 0.3 * n2.r;
    }
    albedo = col;
    N = normalize(Ng + (hash32(vec2(seed, floor(vW.x * 9.0))) - 0.5) * 0.18);
    rough = param > 0.5 ? 0.42 : 0.27;
    wet = 0.75 * expose;
    cls = 2.0;
    porous = 0.12;
  } else if (id == 20) {
    cls = 3.0;
    vec2 g = vec2(0.0);
    if (param < 1.5) {
      g = rippleLayer(vW.xz, 0.3, 41.0 + seed);
      for (int i = 0; i < 4; i++) {
        float a = float(i) / 4.0 * TAU + 0.3;
        vec2 c = vec2(-7.6, 1.6) + vec2(sin(a), cos(a)) * 1.5;
        vec2 d = vW.xz - c;
        float r = length(d);
        g += d / max(r, 1e-3) * sin(r * 52.0 - uTimeS * 38.0) * exp(-r * 2.6) * 0.16;
      }
    } else if (param > 2.5) {
      g = rippleLayer(vW.xz, 0.2, 77.0 + seed) * 0.8;
    }
    N = normalize(vec3(-g.x, 1.0, -g.y));
    albedo = vC * 0.6;
    rough = 0.02;
    wet = 1.0;
    porous = 0.0;
  } else if (id == 21) {
    // clock dial, lit from behind
    float R0 = vM.y;
    float r = length(u) / R0;
    float a = atan(u.x, u.y);
    float minute = fract(a / TAU * 60.0);
    float tick = step(0.93, r) * step(r, 0.975) * smoothstep(0.1, 0.06, abs(minute - 0.5));
    float ring1 = smoothstep(0.006, 0.002, abs(r - 0.985)) + smoothstep(0.005, 0.002, abs(r - 0.66));
    vec3 face = vC * (1.15 - 0.42 * r * r) * (0.78 + 0.34 * nz(u * 0.55).r);
    face *= 1.0 - max(tick, ring1 * 0.8) * 0.85;
    face *= 1.0 - smoothstep(0.6, 0.85, nz(u * 0.9 + 0.3).r) * 0.2;
    emit = face * vec3(1.0, 0.8, 0.52) * 0.82;
    albedo = vec3(0.02);
    rough = 0.05;
    cls = 5.0;
    wet = 0.0;
    porous = 0.0;
  } else if (id == 22) {
    // lantern pane
    float g = exp(-(u.x * u.x * 2.4 + (u.y - 0.45) * (u.y - 0.45) * 9.0));
    vec2 cell = vec2(u.x * 11.0, u.y * 24.0);
    vec2 cid = floor(cell);
    vec3 h = hash32(cid + seed);
    vec2 off = fract(cell) - (0.3 + 0.4 * h.xy);
    float br = 0.1 + 0.25 * h.z;
    float bead = step(length(off), br) * step(0.5, hash12(cid + 9.0));
    float frame = smoothstep(0.82, 1.0, abs(u.x));
    emit = vC * (0.42 + 3.4 * g) * (1.0 - frame * 0.7) * (1.0 + bead * (off.y / br * -0.8 + 0.5));
    emit *= 0.82 + 0.3 * nz(u * 0.4 + seed).r;
    albedo = vec3(0.02);
    N = normalize(Ng + (T * off.x + B * off.y) * bead * 2.5);
    rough = 0.05;
    cls = 5.0;
    wet = 0.0;
    porous = 0.0;
  } else if (id == 23) {
    float facing = 0.55 + 0.45 * saturate1(dot(Ng, V));
    if (param < 0.5) emit = vC * 42.0 * facing;
    else if (param < 1.5) emit = vC * 0.9 * facing;
    else emit = vC * 3.2 * facing * (0.85 + 0.3 * n2.r);
    albedo = vec3(0.0);
    cls = 4.0;
    wet = 0.0;
    porous = 0.0;
  } else if (id == 24) {
    vec4 s = nz(vec2(vW.x + vW.z * 0.77, vW.y + vW.z * 0.31) * 1.9 + seed);
    vec3 col = vC * (0.66 + 0.68 * s.r) * (0.85 + 0.3 * n2.a);
    if (param > 0.5) {
      float vein = smoothstep(0.03, 0.0, abs(nz(vW.xz * 1.3).r - 0.5));
      col = vC * (0.85 + 0.2 * n2.r) * (1.0 - vein * 0.6);
      rough = 0.06;
    } else {
      float moss = smoothstep(0.6, 0.8, nz(vW.xz * 1.1 + vW.y * 0.7).r + saturate1(Ng.y) * 0.1 + saturate1(0.5 - vW.y) * 0.2);
      col = mix(col, vec3(0.03, 0.052, 0.01) * (0.4 + s.a), moss * 0.75);
      rough = mix(0.42, 0.8, moss);
    }
    albedo = col;
    N = normalize(Ng - (T * ng(s).x + B * ng(s).y) * 0.28 * step(param, 0.5));
    porous = 0.45;
  } else if (id == 25) {
    albedo = vC * (0.8 + 0.4 * n2.r);
    N = normalize(Ng - (T * ng(n2).x + B * ng(n2).y) * 0.05);
    cls = param > 0.5 ? 1.0 : 0.0;
    if (param > 0.5) albedo = min(vC * 1.6, vec3(0.9));
    porous = 0.0;
  } else if (id == 26) {
    albedo = vC;
    porous = 0.0;
  } else if (id == 27) {
    float fold = nz(vec2(u.x * 9.0, u.y * 0.7)).r;
    albedo = vC * (0.6 + 0.8 * fold);
    if (param > 1.5) { emit = vC * (0.09 + 0.2 * fold) * vec3(1.3, 0.9, 0.55); wet = 0.0; porous = 0.0; }
    cls = 2.0;
    rough = 0.8;
  } else if (id == 28) {
    albedo = vC * (param > 0.5 ? (0.55 + 0.9 * u.y) : (0.6 + 0.8 * nz(vec2(vW.x + vW.z, vW.y) * 14.0).r));
    rough = 0.55;
    wet = 0.0;
    cls = 2.0;
    porous = 0.0;
  } else if (id == 29) {
    wet = 0.0;
    rough = 0.03;
    porous = 0.0;
    if (param < 0.5) {
      float a = u.x;
      vec3 col = vec3(0.17, 0.14, 0.13);
      if (a < 0.5) col = vec3(0.045, 0.026, 0.012) * (0.7 + 0.7 * n2.r);
      if (a < 0.22) col = vec3(0.003);
      albedo = col;
      rough = 0.08;
    } else {
      float r = length(u);
      float cat = param < 1.5 ? 1.0 : 0.0;
      vec3 iris = cat > 0.5 ? mix(vec3(0.2, 0.15, 0.012), vec3(0.05, 0.095, 0.022), smoothstep(0.35, 0.75, r)) : vec3(0.06, 0.025, 0.008);
      iris *= 0.7 + 0.6 * nz(vec2(atan(u.y, u.x) * 3.0, r * 0.8)).a;
      vec3 col = r < 0.78 ? iris : (cat > 0.5 ? vec3(0.004, 0.003, 0.002) : vec3(0.03, 0.018, 0.012));
      // wide open in the dark
      float pupil = cat > 0.5 ? length(u / vec2(0.36, 0.67)) : r / 0.34;
      if (pupil < 1.0) col = vec3(0.001);
      // the upper lid shades the top of the cat's eye
      float lid = cat > 0.5 ? mix(1.0, 0.28, smoothstep(0.05, 0.55, u.y)) : 1.0;
      albedo = col * lid;
      if (r < 0.8) {
        // the tapetum throws back whatever light the sky is giving
        float tap = cat > 0.5 ? (pupil < 1.0 ? 0.035 : 0.022) : 0.05;
        emit = uEyeShine * tap * (0.4 + 0.6 * pow(saturate1(dot(Ng, V)), 2.0));
        // the lamp behind fills the lower iris with green-gold
        emit += cat > 0.5 && pupil >= 1.0 ? iris * 0.095 * lid * smoothstep(0.6, -0.35, u.y) : vec3(0.0);
      }
      if (cat > 0.5) {
        // wet catchlights: the violet sky above, the lamp below
        emit += (1.0 - smoothstep(0.07, 0.14, length(u - vec2(-0.2, 0.2)))) * vec3(0.3, 0.27, 0.46);
        emit += (1.0 - smoothstep(0.03, 0.08, length(u - vec2(0.25, -0.24)))) * vec3(0.16, 0.1, 0.05);
      }
    }
  } else if (id == 31) {
    if (param > 1.5) {
      albedo = vC * (0.35 + 1.3 * u.y);
      float tipBead = step(0.82, u.y) * step(0.6, hash11(seed * 31.0));
      rough = mix(0.34, 0.04, tipBead);
      wet = 0.7;
      cls = tipBead > 0.5 ? 0.0 : 2.0;
      porous = 0.0;
    } else {
      vec2 p = vW.xz;
      vec4 f1 = texture(uNoise, p * 0.0031);
      vec4 f2 = texture(uNoise, p * 0.043);
      vec4 f3 = texture(uNoise, p * (param > 0.5 ? 1.3 : 0.31));
      vec3 col = mix(vec3(0.014, 0.027, 0.008), vec3(0.055, 0.05, 0.02), smoothstep(0.38, 0.62, f1.r));
      if (param > 0.5) col *= 0.45 + 1.1 * smoothstep(0.35, 0.65, texture(uNoise, p * 0.115).a);
      col = mix(col, vec3(0.03, 0.024, 0.014), smoothstep(0.55, 0.7, f1.a));
      col *= 0.65 + 0.7 * f2.r;
      if (param < 0.5) {
        // a patchwork of fields with darker hedge banks between them
        vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * (p + (f1.gb - 0.5) * 55.0) / vec2(74.0, 58.0);
        q.x += hash11(floor(q.y)) * 0.8;
        vec2 cell = floor(q), fq = fract(q);
        float h = hash12(cell + 17.0);
        float far = smoothstep(120.0, 260.0, length(p - vec2(0.0, -20.0)));
        vec3 tint = h < 0.3 ? vec3(0.55, 0.62, 0.5) : h < 0.55 ? vec3(1.5, 1.25, 0.85) : h < 0.75 ? vec3(1.35, 0.9, 0.7) : vec3(0.95, 1.2, 0.9);
        float edge = min(min(fq.x, 1.0 - fq.x) * 74.0, min(fq.y, 1.0 - fq.y) * 58.0);
        float furrow = 0.9 + 0.2 * sin((hash11(h * 9.0) > 0.5 ? q.x * 74.0 : q.y * 58.0) * 1.9) * (1.0 - smoothstep(0.4, 1.5, length(fwidth(p))));
        col = mix(col, col * tint * furrow, far);
        col *= 1.0 - far * 0.6 * (1.0 - smoothstep(1.0, 4.0 + length(fwidth(p)), edge));
      }
      col *= 0.6 + 0.8 * f3.a;
      albedo = col;
      N = normalize(Ng + vec3(-(f3.g - 0.5), 0.0, -(f3.b - 0.5)) * 1.1);
      // turf scatters even when soaked; a glossy field reads as a lake
      rough = 0.88;
      wet = 0.06;
      porous = 0.3;
    }
  } else if (id == 32) {
    albedo = vC * (0.5 + nz(vW.xz * 23.0 + vW.y * 17.0).r);
    rough = 0.7;
    cls = 2.0;
    porous = 0.2;
  } else if (id == 33) {
    float weave = sin(u.x * 1400.0) * sin(u.y * 1400.0);
    albedo = vC * (0.9 + weave * 0.08 + 0.2 * n2.r);
    N = normalize(Ng - (T * ng(n1).x + B * ng(n1).y) * 0.05);
    rough = 0.3;
    wet = param > 0.5 ? 0.0 : 1.0;
    cls = 2.0;
    porous = 0.1;
  } else if (id == 34) {
    vec4 s = nz(vec2((vW.x + vW.z) * 40.0, vW.y * 11.0));
    albedo = vC * (0.55 + 0.9 * s.r);
    rough = 0.55;
    cls = 2.0;
    wet = 0.2 * expose;
    porous = 0.2;
  } else if (id == 35) {
    albedo = vC * (0.92 + 0.16 * n2.r);
    N = normalize(Ng - (T * ng(n1).x + B * ng(n1).y) * 0.03);
    rough = 0.08;
    porous = 0.0;
  } else if (id == 36) {
    if (param > 1.5) {
      // distant wet paving under the street lamps
      emit = vC * (0.7 + 0.6 * nz(vW.xz * 0.21).r);
    } else if (param > 0.5) {
      emit = vC * 16.0;
    } else {
      float bar = smoothstep(0.05, 0.02, abs(u.x - 0.42)) + smoothstep(0.05, 0.02, abs(u.y - 0.72));
      emit = vC * 1.5 * (1.0 - min(bar, 1.0) * 0.75) * (0.7 + 0.5 * nz(vW.xy * 0.9).r);
      // from the hills a window is smaller than a pixel: keep its glint
      emit *= 1.0 + 3.0 * smoothstep(140.0, 560.0, distance(uCamPos, vW));
      if (dot(vC, vec3(1.0)) < 0.01) emit = vec3(0.001, 0.0013, 0.002);
    }
    albedo = vec3(0.01);
    rough = 0.1;
    cls = 4.0;
    wet = 0.0;
    porous = 0.0;
  } else if (id == 37) {
    vec4 s = nz(vec2(vW.x + vW.z, vW.y) * 0.31 + seed);
    albedo = vC * (0.7 + 0.6 * s.r);
    if (param > 0.5) {
      albedo *= 0.8 + 0.4 * step(0.5, fract(vW.y * 3.1));
      rough = 0.26;
      wet = 0.9;
    } else {
      // shaded toward the narrow streets, with floor beams and studs on some
      albedo *= mix(0.32, 1.05, smoothstep(0.0, 6.0, vW.y));
      if (hash11(seed * 7.0) > 0.55) {
        float beam = 1.0 - smoothstep(0.03, 0.09, fract(vW.y / 2.7));
        float stud = 1.0 - smoothstep(0.04, 0.1, fract((vW.x + vW.z) * 0.62));
        albedo *= 1.0 - 0.5 * max(beam, stud * 0.8);
      }
    }
    porous = 0.3;
  } else if (id == 38) {
    // a bead of water: mostly a lens, so it picks up a little of every light around it
    albedo = vC * 0.09;
    emit = vec3(0.004, 0.0045, 0.0065);
    if (param > 0.5) {
      // against a lit room a bead shows the room through it, and one hard glint
      float glint = smoothstep(0.7, 0.93, dot(Ng, normalize(V + vec3(-0.35, 0.8, 0.0))));
      albedo = vC * 0.025;
      emit = vec3(0.055, 0.024, 0.017) + glint * vec3(0.24, 0.21, 0.22);
    }
    rough = 0.03;
    wet = 0.0;
    cls = 5.0;
    porous = 0.0;
  }

  if (id != 30) {
    // wet surfaces darken, and water streaks the upright ones
    if (Ng.y < 0.5 && wet > 0.05) wet = mix(wet * 0.55, min(1.0, wet * 1.5), rivulet);
    albedo *= mix(1.0, 1.0 - porous * 0.75, saturate1(wet * 1.3));
  }
  if (uMirror > 0.5) N = Ng;

  if (id == 30 || (id == 31 && param < 1.5)) {
    float farK = smoothstep(70.0, 220.0, distance(uCamPos, vW)) * (1.0 - uMirror);
    // fields and distant streets scatter: no mirror, no glare path
    rough = mix(rough, id == 31 ? 0.95 : 0.8, farK);
    wet *= 1.0 - farK * 0.92;
    if (cls == 3.0 && farK > 0.5) cls = 0.0;
  }
  // widen highlights where the normal changes inside one pixel, or they sparkle
  vec3 dnx = dFdx(N), dny = dFdy(N);
  if (cls != 3.0 && cls != 4.0) rough = sqrt(clamp(rough * rough + min((dot(dnx, dnx) + dot(dny, dny)) * 0.45, 0.14), 0.0, 1.0));
  o0 = vec4(sqrt(clamp(albedo, 0.0, 1.0)), clamp(wet, 0.0, 1.0));
  o1 = vec4(N, rough);
  o2 = vec4(emit, cls);
}
`;

export function makeGBufferMaterial(uniforms) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
    depthFunc: THREE.GreaterEqualDepth,
  });
}
