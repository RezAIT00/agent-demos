// ---------------------------------------------------------------- shared constants and helpers
const PI = 3.14159265359;
const TAU = 6.28318530718;
const RP = 6371000.0;          // planet radius (m)
const RA = 6471000.0;          // top of atmosphere
const BR = vec3f(5.802e-6, 13.558e-6, 33.1e-6);
const BMS = 3.996e-6;
const BME = 4.40e-6;
const BO = vec3f(0.650e-6, 1.881e-6, 0.085e-6);
const MU_E = 3.986004e14;
const RM = 1737400.0;

fn hash11(p: f32) -> f32 { var q = fract(p * 0.1031); q *= q + 33.33; q *= q + q; return fract(q); }
fn pcg(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn rnd(v: u32) -> f32 { return f32(pcg(v)) * (1.0 / 4294967295.0); }
fn hash13(p: vec3f) -> f32 { var q = fract(p * 0.1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }
fn hash12(p: vec2f) -> f32 { return hash13(vec3f(p.x, p.y, p.x)); }
fn hash33(p: vec3f) -> vec3f { var q = fract(p * vec3f(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
fn remap(v: f32, a: f32, b: f32, c: f32, d: f32) -> f32 { return c + (v - a) / (b - a) * (d - c); }
fn sq(x: f32) -> f32 { return x * x; }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }

fn vnoise(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3f(1, 0, 0)), u.x), mix(hash13(i + vec3f(0, 1, 0)), hash13(i + vec3f(1, 1, 0)), u.x), u.y),
             mix(mix(hash13(i + vec3f(0, 0, 1)), hash13(i + vec3f(1, 0, 1)), u.x), mix(hash13(i + vec3f(0, 1, 1)), hash13(i + vec3f(1, 1, 1)), u.x), u.y), u.z);
}

// ray / sphere centred at the origin. x = near, y = far; y < x when missed
fn raySphere(ro: vec3f, rd: vec3f, r: f32) -> vec2f {
  let b = dot(ro, rd);
  // numerically stable for |ro| >> r
  let q = ro - rd * b;
  let h = r * r - dot(q, q);
  if (h < 0.0) { return vec2f(1.0, -1.0); }
  let s = sqrt(h);
  return vec2f(-b - s, -b + s);
}

// ---------------------------------------------------------------- phase functions
fn phaseR(c: f32) -> f32 { return 3.0 / (16.0 * PI) * (1.0 + c * c); }
fn phaseHG(c: f32, g: f32) -> f32 { let g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(max(1e-4, 1.0 + g2 - 2.0 * g * c), 1.5)); }
fn phaseCS(c: f32, g: f32) -> f32 { let g2 = g * g; return 3.0 / (8.0 * PI) * (1.0 - g2) * (1.0 + c * c) / ((2.0 + g2) * pow(max(1e-4, 1.0 + g2 - 2.0 * g * c), 1.5)); }

fn blackbody(T: f32) -> vec3f {
  // Planckian locus fit (linear sRGB, normalised to its brightest channel)
  let t = clamp(T, 1500.0, 60000.0) / 100.0;
  var c = vec3f(1.0);
  if (t <= 66.0) { c.g = clamp(0.3900816 * log(t) - 0.6318414, 0.0, 1.0); }
  else { c.r = clamp(1.2929362 * pow(t - 60.0, -0.1332047592), 0.0, 1.0); c.g = clamp(1.1298909 * pow(t - 60.0, -0.0755148492), 0.0, 1.0); }
  if (t < 66.0) { c.b = select(clamp(0.5432068 * log(t - 10.0) - 1.1962541, 0.0, 1.0), 0.0, t <= 19.0); }
  return pow(c, vec3f(2.2));
}
