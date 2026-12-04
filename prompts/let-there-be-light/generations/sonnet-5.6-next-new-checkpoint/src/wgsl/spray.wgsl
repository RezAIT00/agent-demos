// ---------------------------------------------------------------- spray and spindrift (shares wrapBox, seaAt, litWater, splat)
// the same swells as sea.wgsl (swellAt): wavelength, amplitude, direction and phase must match
fn spraySwell(xz: vec2f, t: f32, k: f32) -> vec3f {
  var sw = array<vec4f, 4>(vec4f(0.9903, -0.1392, 310.0, 8.6), vec4f(0.9272, 0.3746, 197.0, 5.2), vec4f(0.8746, -0.4848, 127.0, 3.0), vec4f(0.7660, 0.6428, 83.0, 1.5));
  var ph = array<f32, 4>(4.55, 5.24, 1.34, 5.08);
  var d = vec3f(0.0);
  for (var i = 0; i < 4; i++) {
    let q = sw[i];
    let wn = TAU / q.z;
    let along = dot(xz, vec2f(-q.y, q.x));
    let A = q.w * k * (0.72 + 0.28 * sin(along * TAU / (q.z * 2.3) + ph[i] * 3.0));
    let bend = 0.11 * q.z * sin(along * TAU / (q.z * 2.9) + ph[i] * 2.0) + 0.05 * q.z * sin(along * TAU / (q.z * 1.23) + ph[i] * 5.0);
    let th = wn * (dot(q.xy, xz) + bend) - sqrt(9.81 * wn) * t + ph[i];
    let Q = 0.62 / (wn * q.w * 2.2);
    d += vec3f(-q.x * Q * A * sin(th), A * cos(th), -q.y * Q * A * sin(th));
  }
  return d;
}
@compute @workgroup_size(64)
fn spray(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= 262144u) { return; }
  var storm = U.wind.y;
  if (U.wvA.x > 0.0) { storm = max(storm, U.wvA.y); }
  if (storm <= 0.01) { return; }
  let t = U.camFwd.w;
  let h1 = rnd(i * 7u + 11u); let h2 = rnd(i * 7u + 12u); let h3 = rnd(i * 7u + 13u); let h4 = rnd(i * 7u + 14u);
  let period = 1.1 + h4 * 1.4;
  let ph = (t + h3 * period) / period;
  let cycle = u32(max(0.0, floor(ph)));
  let a = ph - floor(ph);
  let g1 = rnd(i * 31u + cycle * 7919u); let g2 = rnd(i * 17u + cycle * 104729u);
  let cam = vec3f(U.camSite.x, U.camPlanet.w, U.camSite.z);
  var site: vec3f;
  var alpha = 1.0;
  var col = vec3f(0.0);
  if (i < 150000u) {
    // spindrift torn from real crests
    let size = 520.0;
    let base = vec2f(g1, g2) * size;
    let xz = cam.xz + (base - cam.xz - size * floor((base - cam.xz) / size + 0.5));
    let s = seaAt(xz);
    if (s.w > 0.30) { return; }
    // spindrift is torn off in gusts, not evenly
    let gust = vnoise(vec3f((xz.x - 38.0 * t) / 70.0, t * 0.25, xz.y / 26.0));
    if (gust < 0.52) { return; }
    let T = a * period;
    site = vec3f(xz.x + s.x + (15.0 + 12.0 * h1) * T, s.y + 0.4 + (3.5 + 5.0 * h2) * T - 4.2 * T * T + (h1 - 0.5) * 1.6, xz.y + s.z + (h2 - 0.5) * 5.0 * T);
    if (U.wvA.x > 0.0) {
      // ride on the swells; inside the great wave its own droplets take over
      site += spraySwell(xz, t, U.wvA.y);
      let u = xz.x - U.curl.x;
      if (abs(xz.y - U.curl.y) < 270.0 && u > -115.0 && u < 90.0) { alpha = 1.0 - smoothstep(0.02, 0.35, U.curl.z); }
      if (alpha <= 0.0) { return; }
    }
    alpha *= storm * smoothstep(0.30, 0.0, s.w) * smoothstep(0.52, 0.75, gust) * (1.0 - a) * smoothstep(0.0, 0.08, a);
  } else if (i < 230000u) {
    // blown off the falling lip of the great wave
    if (U.curl.z < 0.05) { return; }
    if (U.wvA.x > 0.0) { return; }
    let z = U.curl.y + (g1 - 0.5) * 520.0;
    let prog = smoothstep(-55.0, 85.0, z - U.curl.w);
    if (prog < 0.05) { return; }
    let env = exp(-sq(sq((z - U.curl.y) / 250.0)));
    let T = a * period;
    var u0 = 34.0 + g2 * 3.0; var y0 = 34.0 + (h2 - 0.3) * 6.0;
    var v = vec2f(7.0 + 15.0 * h1, 3.0 - 9.0 * h2);
    var g = 9.8;
    if (h4 > 0.55) { u0 = -6.0 + g2 * 22.0; y0 = 60.0 - sq((u0 - 6.0) / 11.0) * 2.0; v = vec2f(-9.0 + 6.0 * h1, 6.0 + 9.0 * h2); g = 7.0; }
    if (h4 < 0.2) { u0 = 33.0 + g2 * 14.0; y0 = 2.0; v = vec2f((h1 - 0.3) * 16.0, 6.0 + 14.0 * h2); g = 12.0; }
    site = vec3f(U.curl.x + (u0 + v.x * T) * U.curl.z * env, max(0.5, y0 * U.curl.z * env + v.y * T - 0.5 * g * T * T), z + (h3 - 0.5) * 7.0 * T);
    alpha = prog * env * U.curl.z * (1.0 - a) * 3.2;
  } else {
    // mist thrown up at the foot of the waterspouts
    let sp = select(U.spout1, U.spout2, (i & 1u) == 1u);
    if (sp.w <= 0.01) { return; }
    let T = a * period;
    let ang = g1 * TAU + T * 4.0;
    let rr = sp.z * (1.5 + 3.0 * g2) * (0.4 + a);
    site = vec3f(sp.x + cos(ang) * rr, 1.0 + (14.0 + 20.0 * h2) * T - 7.0 * T * T, sp.y + sin(ang) * rr);
    alpha = sp.w * (1.0 - a);
  }
  let rel = site - cam;
  let d = length(rel);
  if (d > 900.0 || d < 0.8) { return; }
  col = litWater(rel, rel / d) * alpha * 0.30 * min(1.3, sq(26.0 / d) + 0.012) * growth(rel);
  splat(rel, col, false, i * 11u + u32(U.jitter.z), d < 60.0);
}


// ---------------------------------------------------------------- droplets of the great wave (23_wave.js, 5.0-11.2 s)
const WD_NSP = 460u;
const WD_NVW = 760u;
@group(2) @binding(0) var<storage, read> wdP: array<vec4f>;   // the breaker's surface (sea.wgsl waveGeom)
@group(2) @binding(1) var<storage, read> wdB: array<vec4f>;   // lip progress, height

@compute @workgroup_size(64)
fn waveDrops(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= 1048576u || U.curl.z < 0.05) { return; }
  let t = U.camFwd.w;
  let h1 = rnd(i * 5u + 1u); let h2 = rnd(i * 5u + 2u); let h3 = rnd(i * 5u + 3u);
  var kind = 0u;                 // off the falling lip
  if (i >= 360000u) { kind = 1u; }   // feathering off the crest
  if (i >= 580000u) { kind = 2u; }   // thrown up where the curtain lands
  if (i >= 786432u) { kind = 3u; }   // dripping in ropes from the ceiling of the barrel
  if (i >= 900000u) {
    // the spit: fine spray blown out through the mouth with the clouds of sea.wgsl vsPuff (same flight)
    let born = 8.22 + 0.30 * rnd(i * 61u + 1u) * rnd(i * 61u + 1u);
    let age4 = t - born;
    if (age4 < 0.0 || age4 > 1.1) { return; }
    let v0 = 44.0 + 70.0 * rnd(i * 61u + 2u);
    let speed = 260.0 + 200.0 * rnd(i * 61u + 3u);
    let vv4 = v0 - speed * (1.0 - exp(-2.1 * age4)) / 2.1;
    let outK = smoothstep(U.curl.w + 52.0, U.curl.w - 20.0, U.curl.y + vv4);
    let r4 = (2.0 + 22.0 * sqrt(rnd(i * 61u + 4u))) * (1.0 + 0.30 * age4 + 0.80 * outK);
    let an = TAU * rnd(i * 61u + 5u);
    let site4 = vec3f(U.curl.x + 22.0 + cos(an) * r4, max(0.4, 17.0 + sin(an) * r4 * 0.85 - 6.0 * age4 * age4), U.curl.y + vv4);
    let cam4 = vec3f(U.camSite.x, U.camPlanet.w, U.camSite.z);
    var rel4 = site4 - cam4;
    let off4 = site4.xz - cam4.xz;
    rel4.y -= dot(off4, off4) / (2.0 * RP);
    let d4 = length(rel4);
    if (d4 > 600.0 || d4 < 1.2) { return; }
    let rd4 = rel4 / d4;
    let f4 = smoothstep(0.0, 0.05, age4) * (1.0 - smoothstep(0.20, 0.68, age4));
    let c4s = litWater(rel4, rd4) * 1.1 + vec3f(1.0, 0.86, 0.62) * U.wvB.w * (0.05 + 0.25 * pow(max(dot(rd4, U.wvB.xyz), 0.0), 4.0));
    splat(rel4, c4s * f4 * 0.22 * min(1.6, sq(30.0 / d4) + 0.07) * smoothstep(1.2, 4.0, d4), false, i * 7u + u32(U.jitter.z), d4 < 120.0);
    return;
  }
  let period = select(select(1.25, 1.7, kind == 1u), 1.8, kind == 2u) * (0.7 + 0.6 * h1);
  let ph = t / period + h2;
  let age = fract(ph) * period;
  let cyc = u32(max(0.0, floor(ph)));
  // drops leave in clots: a few hundred share a launch place and differ only in speed
  let clot = select(i / 160u, i / 1400u, kind == 3u);
  let c1 = rnd(clot * 131u + cyc * 7919u); let c2 = rnd(clot * 97u + cyc * 104729u);
  let g1 = rnd(i * 53u + cyc * 1299709u); let g2 = rnd(i * 37u + cyc * 15485863u); let g3 = rnd(i * 29u + cyc * 32452843u); let g4 = rnd(i * 23u + cyc * 49979687u);
  let v = (c1 * 2.0 - 1.0) * 255.0 + (g1 - 0.5) * 5.0;
  let row = u32(clamp((v / 320.0 + 1.0) * 0.5 * f32(WD_NVW - 1u), 0.0, f32(WD_NVW - 1u)));
  var j = 168u + u32(g2 * 14.0);
  if (kind == 0u && c2 > 0.4) { j = 116u + u32(g2 * 42.0); }   // and off the outside of the falling curtain
  if (kind == 1u) { j = 64u + u32(c2 * 24.0 + g2 * 6.0); }
  var vv = v; var rw = row;
  if (kind == 3u) {
    j = 193u + u32(c2 * 66.0);
    vv = -40.0 + c1 * 230.0;
    rw = u32((vv / 320.0 + 1.0) * 0.5 * f32(WD_NVW - 1u));
  }
  let at = rw * WD_NSP + j;
  let P = wdP[at]; let B = wdB[at];
  let p = B.x; let H = B.y;
  if (H < 0.3) { return; }
  var pos = P.xyz + (vec3f(g1, g2, g3) - 0.5) * select(1.4, 2.8, kind == 2u);
  var amt = 0.0;
  let life = age / period;
  let n = vec3f(g1, g2, g3) - 0.5;
  if (kind == 3u) {
    // each drop of a rope left the ceiling at its own moment
    let fall = fract(ph + g4 * 0.55) * period;
    pos = P.xyz + vec3f(n.x * 0.5, -0.6 - 4.9 * fall * fall, n.z * 0.7) + vec3f(1.2 * fall, 0.0, 0.0);
    amt = smoothstep(0.45, 0.85, p) * 0.55;
  } else if (kind == 0u) {
    if (j < 160u) { pos.x += 1.2; }
    let thrown = smoothstep(0.08, 0.45, p) * select(1.0, 0.5 * smoothstep(0.85, 0.95, p), j < 160u);
    let vel = vec3f(5.0 + 9.0 * g4 + n.x * 6.0, 3.0 - 9.0 * g3 + n.y * 4.0, n.z * 7.0 + (c2 - 0.5) * 5.0);
    pos += vel * age - vec3f(0.0, 4.9 * age * age, 0.0);
    amt = thrown;
  } else if (kind == 1u) {
    let gust = smoothstep(0.30, 0.70, vnoise(vec3f((U.curl.y + v) / 31.0, t * 0.9, 3.0)));
    let vel = vec3f(-(9.0 + 24.0 * g4), 2.0 + 11.0 * g3, n.z * 8.0);
    pos += vel * age + vec3f(2.5 * age * age, -3.6 * age * age, 0.0) + n * 3.0 * age;
    amt = gust * smoothstep(0.4, 0.9, H) * 0.8;
  } else {
    // where the curtain goes into the sea: up from the water line on both sides of it
    let land = smoothstep(0.88, 0.99, p);
    let out = g2 < 0.55;
    pos = vec3f(U.curl.x + select(48.5 - 2.5 * c2, 54.5 + 3.0 * c2, out), 0.2, pos.z + n.z * 3.0);
    let vel = vec3f(select(-1.0 - 6.0 * g4, 2.0 + 13.0 * g4, out), 3.0 + 16.0 * g3 * g3, n.z * 11.0);
    pos += vel * age - vec3f(0.0, 5.5 * age * age, 0.0);
    amt = land * 0.9;
  }
  if (pos.y < 0.0 || amt <= 0.01) { return; }
  let cam = vec3f(U.camSite.x, U.camPlanet.w, U.camSite.z);
  var rel = pos - cam;
  let off = pos.xz - cam.xz;
  rel.y -= dot(off, off) / (2.0 * RP);
  let d = length(rel);
  if (d > 700.0 || d < 1.2) { return; }
  let rd = rel / d;
  let fade = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.5, 1.0, life));
  // lit by the sky, the storm light and the glow behind: they flare against the sun
  var c = litWater(rel, rd) * 0.9 + vec3f(1.0, 0.86, 0.62) * U.wvB.w * (0.03 + 0.22 * pow(max(dot(rd, U.wvB.xyz), 0.0), 4.0));
  // a drop is much smaller than a pixel except close by
  let col = c * amt * fade * 0.55 * min(1.6, sq(34.0 / d) + 0.05) * smoothstep(1.2, 5.0, d) * (0.35 + 1.3 * g1 * g1);
  splat(rel, col, false, i * 7u + u32(U.jitter.z), d < 120.0);
}
