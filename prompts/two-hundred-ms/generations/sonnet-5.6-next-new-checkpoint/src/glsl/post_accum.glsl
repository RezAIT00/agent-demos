precision highp float;
uniform sampler2D tA, tOver;
uniform float uWeight, uHasOver, uMembrane, uMemAmt, uMemPhase, uMemGain, uCool;
uniform vec2 uRes;
out vec4 o;

float h2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
// periodic in angle so the log-polar tunnel has no seam
float vnp(vec2 p, float per) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = h2(vec2(mod(i.x, per), i.y)), b = h2(vec2(mod(i.x + 1.0, per), i.y));
  float c = h2(vec2(mod(i.x, per), i.y + 1.0)), d = h2(vec2(mod(i.x + 1.0, per), i.y + 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }

// ------------------------------------------------------------------ inside solid things
// The lens pushes forward through the material. What it sees is a succession of broken faces of that
// material, each with openings through to the next: matte, lit by one raking light, with the grain,
// weave or layering that the real thing has. Motion blur comes from the sub-frames, as everywhere else.
vec2 h22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }

// cellular grains: x = distance to the border with the next grain, y = a number for this grain, zw = from its centre
vec4 cells(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  float d1 = 8.0, d2 = 8.0, id = 0.0;
  vec2 r1 = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y);
      vec2 r = f - g - 0.12 - 0.76 * h22(i + g);
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; r1 = r; id = h2(i + g + 3.7); }
      else if (d < d2) d2 = d;
    }
  }
  return vec4(sqrt(d2) - sqrt(d1), id, r1);
}

// one broken face of each material: its colour, the lean of its surface and its sheen
void face(int kind, vec2 q, out vec3 alb, out vec2 lean, out float spec) {
  vec2 rough = vec2(vn(q * 27.0), vn(q * 27.0 + 9.0)) - 0.5;
  spec = 0.0;
  if (kind == 3) {
    // circuit board cut across: woven glass bundles in epoxy, and a copper foil now and then
    float y = q.y * 4.6 + 0.3 * sin(q.x * 3.1);
    float band = floor(y), v = fract(y);
    alb = vec3(0.095, 0.076, 0.027) * (0.8 + 0.4 * vn(q * 9.0));
    lean = rough * 0.5;
    if (mod(band, 2.0) < 0.5) {
      float body = smoothstep(0.05, 0.17, v) * (1.0 - smoothstep(0.83, 0.95, v));
      float hair = vn(vec2(q.x * 3.0, y * 24.0 + 0.7 * sin(q.x * 2.3)));
      alb = mix(alb, vec3(0.21, 0.215, 0.15) * (0.4 + 1.2 * hair), body);
      lean += vec2(0.0, (v - 0.5) * 1.5 + (hair - 0.5) * 0.8) * body;
      spec = 0.12 * body * smoothstep(0.6, 0.85, hair);
    } else {
      float u = fract(q.x * 1.7 + h2(vec2(band, 3.0)) * 7.0) - 0.5;
      float body = 1.0 - smoothstep(0.84, 1.0, length(vec2(u * 2.1, (v - 0.5) * 2.3)));
      vec4 c = cells(q * 30.0);
      float tip = smoothstep(0.03, 0.22, c.x);
      alb = mix(alb, mix(vec3(0.06, 0.056, 0.027), vec3(0.24, 0.25, 0.19) * (0.65 + 0.7 * c.y), tip), body);
      lean = mix(lean, c.zw * 0.7, body * tip);
    }
    if (abs(mod(band, 9.0) - 4.0) < 0.5) {
      float foil = smoothstep(0.22, 0.28, v) * (1.0 - smoothstep(0.68, 0.74, v + 0.1 * vn(q * 14.0)));
      alb = mix(alb, vec3(0.50, 0.21, 0.07) * (0.75 + 0.5 * vn(q * vec2(20.0, 50.0))), foil);
      spec = mix(spec, 0.7, foil);
    }
    return;
  }
  if (kind == 4) {
    // a memory stack: metal and oxide in turn, pierced by the channels
    float y = q.y * 8.0, v = fract(y);
    float metal = smoothstep(0.40, 0.48, v) * (1.0 - smoothstep(0.90, 0.98, v));
    alb = mix(vec3(0.028, 0.032, 0.043), vec3(0.15, 0.15, 0.155) * (0.65 + 0.7 * vn(q * 55.0)), metal);
    lean = vec2(0.0, (v - 0.69) * 2.0 * metal) + rough * 0.5;
    float u = fract(q.x * 2.6) - 0.5;
    float pillar = 1.0 - smoothstep(0.15, 0.18, abs(u));
    float wall = smoothstep(0.075, 0.1, abs(u)) * pillar;
    alb = mix(alb, mix(vec3(0.062, 0.068, 0.085), vec3(0.20, 0.17, 0.125), wall) * (0.85 + 0.3 * vn(q * 40.0)), pillar);
    lean = mix(lean, vec2(u * 4.0, 0.0) + rough * 0.4, pillar);
    spec = 0.18 * max(metal, wall);
    return;
  }
  if (kind == 12) {
    // black moulding compound: round silica filler in epoxy
    alb = vec3(0.009, 0.0092, 0.011);
    lean = rough * 0.5;
    for (int k = 0; k < 2; k++) {
      float sc = k == 0 ? 5.0 : 15.0;
      vec4 c = cells(q * sc + float(k) * 17.0);
      float r = 0.1 + 0.42 * c.y * c.y;
      float d = length(c.zw) + (vn(q * sc * 3.0) - 0.5) * 0.16;
      float disc = (1.0 - smoothstep(r - 0.05, r, d)) * smoothstep(0.0, 0.07, c.x);
      alb = mix(alb, vec3(1.0, 0.97, 0.93) * (0.032 + 0.07 * fract(c.y * 7.0)) * (0.45 + 1.1 * vn(q * 33.0)), disc);
      lean = mix(lean, c.zw * 0.5 + rough * 0.4, disc);
    }
    spec = 0.06;
    return;
  }
  if (kind == 11) {
    // rolled steel and drawn wire: crystal grains pulled out one way
    vec4 c = cells(q * vec2(2.4, 8.0));
    float hair = vn(vec2(q.x * 5.0, q.y * 130.0));
    alb = vec3(0.15, 0.157, 0.172) * (0.6 + 0.65 * c.y) * (0.72 + 0.56 * hair) * (0.75 + 0.25 * smoothstep(0.0, 0.09, c.x));
    lean = vec2((c.y - 0.5) * 0.8, (fract(c.y * 5.0) - 0.5) * 0.6 + (hair - 0.5) * 1.1) + rough * 0.15;
    spec = 0.5;
    return;
  }
  if (kind == 2 || kind == 7) {
    // a polymer (the amber film under a display, the black sheath of a cable): smooth, with the lie of its flow
    vec2 s = vec2(q.x * 1.5, q.y * 6.0 + 1.6 * vn(q * 1.7));
    float h0 = vn(s) * 0.65 + vn(s * 2.3 + 5.0) * 0.35;
    float hx = vn(s + vec2(0.04, 0.0)) * 0.65 + vn((s + vec2(0.04, 0.0)) * 2.3 + 5.0) * 0.35;
    float hy = vn(s + vec2(0.0, 0.04)) * 0.65 + vn((s + vec2(0.0, 0.04)) * 2.3 + 5.0) * 0.35;
    lean = -vec2(hx - h0, hy - h0) * 11.0 + rough * 0.25;
    vec4 c = cells(q * 14.0);
    float speck = (1.0 - smoothstep(0.07, 0.17, length(c.zw))) * step(0.8, c.y);
    alb = (kind == 2 ? vec3(0.27, 0.112, 0.014) : vec3(0.036, 0.045, 0.062)) * (0.45 + 1.1 * h0) * (1.0 + 1.6 * speck);
    spec = kind == 2 ? 0.2 : 0.07;
    return;
  }
  // sand, soil, concrete: angular grains bedded in finer stuff, small ones filling between the large
  float sc = kind == 9 ? 6.0 : (kind == 10 ? 3.0 : 4.6);
  vec3 a = kind == 9 ? vec3(0.46, 0.34, 0.19) : (kind == 10 ? vec3(0.185, 0.165, 0.135) : vec3(0.082, 0.060, 0.040));
  vec3 b = kind == 9 ? vec3(0.19, 0.13, 0.078) : (kind == 10 ? vec3(0.068, 0.056, 0.043) : vec3(0.024, 0.019, 0.015));
  vec3 m = kind == 9 ? vec3(0.12, 0.088, 0.055) : (kind == 10 ? vec3(0.088, 0.073, 0.056) : vec3(0.032, 0.025, 0.018));
  vec4 c = cells(q * sc + (vec2(vn(q * 8.0), vn(q * 8.0 + 3.0)) - 0.5) * 0.62 + (vec2(vn(q * 21.0 + 5.0), vn(q * 21.0 + 8.0)) - 0.5) * 0.26);
  vec4 f = cells(q * sc * 3.8 + 11.0 + (vec2(vn(q * sc * 5.0), vn(q * sc * 5.0 + 4.0)) - 0.5) * 1.5);
  float big = smoothstep(0.03, 0.11, c.x) * (kind == 9 ? 1.0 : step(0.42, fract(c.y * 3.0)));
  float grit = vn(q * sc * 17.0);
  vec3 bed = mix(m, mix(b, a, f.y), 0.55 * smoothstep(0.02, 0.3, f.x)) * (0.55 + 0.9 * grit);
  vec3 stone = mix(b, a, c.y);
  if (c.y > 0.92) stone = a * 1.55;
  if (c.y < 0.07) stone = b * 0.45;
  alb = mix(bed, stone * (0.55 + 0.6 * vn(q * sc * 4.5) + 0.3 * grit), big);
  vec2 tilt = (vec2(fract(c.y * 13.0), fract(c.y * 29.0)) - 0.5) * 1.1;
  lean = mix(f.zw * 0.7 + (grit - 0.5) * 1.2, tilt + c.zw * 1.7 * (1.0 - smoothstep(0.04, 0.42, c.x)), big) + rough * 1.1;
  spec = step(0.9, fract(c.y * 17.0)) * big * 0.18;
}

const vec3 LIT = vec3(-0.6208, 0.6008, 0.5007);

vec3 solid(int kind, vec2 p, float phase) {
  vec3 deep = vec3(0.004, 0.0045, 0.006);
  if (kind == 2) deep = vec3(0.07, 0.028, 0.003);
  if (kind == 3) deep = vec3(0.026, 0.021, 0.006);
  if (kind == 5) deep = vec3(0.007, 0.0055, 0.004);
  if (kind == 7) deep = vec3(0.008, 0.0105, 0.016);
  if (kind == 9) deep = vec3(0.045, 0.03, 0.017);
  if (kind == 10) deep = vec3(0.016, 0.013, 0.01);
  if (kind == 11) deep = vec3(0.022, 0.024, 0.03);
  float z = phase * 1.9;
  float first = floor(z) + 1.0;
  vec3 col = vec3(0.0);
  float left = 1.0;
  for (int j = 0; j < 4; j++) {
    float k = first + float(j);
    float d = k - z;                                  // how far ahead of the lens this face is
    vec2 q = p * d * 0.55 + h22(vec2(mod(k, 61.0), 7.0)) * 23.0;
    vec2 at = q * 1.5 + mod(k, 53.0) * 3.1;
    float o = vn(at) * 0.62 + vn(q * 4.1) * 0.26 + vn(q * 12.0) * 0.12;
    float soft = 0.008 + 0.09 * (1.0 - smoothstep(0.2, 1.2, d));
    float thr = kind == 2 || kind == 7 ? 0.47 : 0.43;
    float cov = smoothstep(thr - soft, thr + soft, o) * smoothstep(0.05, 0.45, d);
    if (cov > 0.001) {
      vec3 alb; vec2 lean; float spec;
      face(kind, q, alb, lean, spec);
      // the broken lip of an opening turns away from the face
      float lip = 1.0 - smoothstep(thr, thr + 0.085, o);
      vec2 grad = vec2(vn(at + vec2(0.06, 0.0)) - vn(at - vec2(0.06, 0.0)), vn(at + vec2(0.0, 0.06)) - vn(at - vec2(0.0, 0.06)));
      lean -= grad * 9.0 * lip;
      vec3 n = normalize(vec3(lean, 1.0));
      float diff = max(dot(n, LIT), 0.0);
      float glint = pow(max(dot(n, normalize(LIT + vec3(0.0, 0.0, 1.0))), 0.0), 28.0) * spec;
      vec3 sh = alb * (0.17 + 1.45 * diff) * (1.0 - 0.3 * lip) + glint * (0.12 + 1.4 * alb);
      // the face in front throws its shadow on this one
      if (j > 0) sh *= 0.45 + 0.55 * smoothstep(0.0, 0.5, 1.0 - left);
      sh = mix(sh, deep, 1.0 - exp(-max(d - 1.0, 0.0) * 0.5));
      col += sh * left * cov;
      left *= 1.0 - cov;
      if (left < 0.02) break;
    }
  }
  return col + deep * (0.6 + 0.8 * vn(p * 2.2 + mod(z, 97.0))) * left;
}

// The inside of a solid, streaming past a lens that is passing through it.
vec3 material(int kind, vec2 p, float phase) {
  if (kind == 14) {
    // rising out of low cloud: soft billows that shrink away toward the centre
    vec2 q = p * exp(phase * 0.55) * 1.7;
    q += (vec2(vn(q * 1.3 + 4.0), vn(q * 1.3 + 19.0)) - 0.5) * 0.45;
    // heaps of rounded puffs with creases between them, and the same field a step toward the sun for shade
    float b = 0.0, lt = 0.0, a = 0.5;
    vec2 s = q, s1 = q + vec2(-0.16, 0.13);
    mat2 turn = mat2(1.62, 1.18, -1.18, 1.62);
    for (int i = 0; i < 6; i++) {
      float o = float(i) * 7.31;
      b += a * mix(vn(s + o), abs(2.0 * vn(s + o + 13.0) - 1.0), 0.45);
      lt += a * mix(vn(s1 + o), abs(2.0 * vn(s1 + o + 13.0) - 1.0), 0.45);
      s = turn * s; s1 = turn * s1; a *= 0.55;
    }
    vec3 c = mix(vec3(0.19, 0.185, 0.215), vec3(0.50, 0.43, 0.38), smoothstep(0.30, 0.66, b));
    c += vec3(0.26, 0.17, 0.09) * clamp((b - lt) * 3.2, 0.0, 1.0);
    c *= 1.0 - 0.22 * clamp((lt - b) * 3.0, 0.0, 1.0);
    return c;
  }
  if (kind == 13) {
    // the glowing organic film: soft light, no structure to hold on to
    float r = length(p) + 1e-4;
    float ang = atan(p.y, p.x) / 6.2831853 + 0.5, z = log(r) - phase;
    float dither = h2(floor(gl_FragCoord.xy));
    vec3 c = vec3(0.0);
    float wsum = 0.0;
    for (int i = 0; i < 11; i++) {
      float k = (float(i) + dither) / 11.0 - 0.5;
      float w = 1.0 - abs(k) * 1.5;
      float zz = z + k * 0.2;
      float g = vnp(vec2(ang * 24.0, zz * 5.0), 24.0) * 0.55 + vnp(vec2(ang * 64.0, zz * 13.0 + 3.1), 64.0) * 0.3 + vnp(vec2(ang * 192.0, zz * 39.0 + 7.7), 192.0) * 0.15;
      c += mix(vec3(0.045, 0.0, 0.001), vec3(0.62, 0.012, 0.01), g * g * 1.5) * w;
      wsum += w;
    }
    return c / wsum * (0.22 + 0.95 * smoothstep(0.0, 0.7, r)) * (1.0 + 0.25 * smoothstep(0.8, 1.8, r));
  }
  float c = cos(0.2), sn = sin(0.2);
  return solid(kind, vec2(c * p.x - sn * p.y, sn * p.x + c * p.y), phase);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec4 a = texture(tA, uv);
  if (uHasOver > 0.5) { vec4 ov = texture(tOver, uv); a.rgb = a.rgb * (1.0 - ov.a) + ov.rgb; }
  if (uMemAmt > 0.001) {
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * uRes.y);
    vec3 m = material(int(uMembrane + 0.5), p, uMemPhase);
    // A surface very close to the lens is defocused, but it is solid: it closes in from the periphery
    // with a soft ragged edge that streams past with it, and it is never a see-through film.
    float ang = atan(p.y, p.x) / 6.2831853 + 0.5, z = log(length(p) + 1e-4) - uMemPhase;
    float ragged = (vnp(vec2(ang * 14.0, z * 2.6), 14.0) - 0.5) * 0.5 + (vnp(vec2(ang * 44.0, z * 7.0), 44.0) - 0.5) * 0.22;
    float front = uMemAmt * 2.2 - 1.2 * (1.0 - smoothstep(0.0, 1.6, length(p)));
    float cover = smoothstep(0.30, 0.70, front + ragged * (1.0 - uMemAmt * uMemAmt * uMemAmt)) * smoothstep(0.0, 0.1, uMemAmt);
    if (int(uMembrane + 0.5) == 14) {
      vec2 q = p * exp(uMemPhase * 0.55) * 2.4;
      float wisp = vn(q) * 0.6 + vn(q * 2.7 + 5.0) * 0.3 + vn(q * 6.1) * 0.1;
      cover = clamp(uMemAmt * 1.9 - 0.45 + (wisp - 0.5) * 1.5 * (1.0 - uMemAmt * uMemAmt), 0.0, 1.0) * smoothstep(0.0, 0.12, uMemAmt);
    }
    a.rgb = mix(a.rgb, m * uMemGain, cover);
    a.a = mix(a.a, 1.0, step(0.5, cover));
  }
  o = a * uWeight;
}
