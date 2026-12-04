// ---------------------------------------------------------------- composite: everything seen from or around the planet
@group(1) @binding(0) var tSurf: texture_2d<f32>;
@group(1) @binding(1) var tSurfD: texture_2d<f32>;
@group(1) @binding(2) var tBg: texture_2d<f32>;
@group(1) @binding(3) var tShadow: texture_2d<f32>;
@group(1) @binding(4) var tBolt: texture_2d<f32>;
@group(1) @binding(5) var tBoltD: texture_2d<f32>;
@group(1) @binding(6) var<storage, read_write> accum: array<vec4f>;
@group(1) @binding(7) var<storage, read_write> pix: array<vec2f>;
@group(1) @binding(8) var<storage, read> blocks: array<vec4f>;
@group(1) @binding(9) var tEnv: texture_2d<f32>;
@group(1) @binding(12) var tNeb: texture_3d<f32>;

const FAR = 1.0e30;
// flag bits (U.flags.x)
const F_CLOUD = 1u; const F_MOON = 2u; const F_RING = 4u; const F_AURORA = 8u; const F_STAR = 16u;
const F_PLANET = 32u; const F_SPOUT = 64u; const F_RAIN = 128u; const F_BOLT = 256u; const F_BG = 512u;
const F_ATMO = 1024u; const F_BREAK = 2048u; const F_STRIP = 4096u; const F_NEB = 8192u;
fn flag(b: u32) -> bool { return (u32(U.flags.x) & b) != 0u; }

fn shadowAt(site: vec2f) -> f32 {
  let uv = (site - U.shadowMap.xy) / U.shadowMap.z + 0.5;
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return 1.0; }
  return textureSampleLevel(tShadow, sClamp, uv, 0.0).r;
}

// ---------------------------------------------------------------- atmosphere
struct Atmo { L: vec3f, T: vec3f, Ls: vec3f, Ts: vec3f }
fn marchAtmo(ro: vec3f, rd: vec3f, tMax: f32, dSnap: f32, jitter: f32, steps: i32, useGrowth: bool) -> Atmo {
  var res: Atmo;
  res.L = vec3f(0.0); res.T = vec3f(1.0); res.Ls = vec3f(0.0); res.Ts = vec3f(1.0);
  let a = raySphere(ro, rd, RA);
  if (a.y < a.x || a.y <= 0.0) { return res; }
  let t0 = max(a.x, 0.0);
  let t1 = min(a.y, tMax);
  if (t1 <= t0) { return res; }
  let inside = a.x < 0.0;
  let sun = U.sun.xyz;
  let c = dot(rd, sun);
  let pr = phaseR(c);
  let pm = phaseCS(c, 0.78);
  var snapped = false;
  var prevT = t0;
  let atmoOn = U.misc.y;                 // atmosphere amount (blown away by the supernova shock)
  for (var i = 0; i < steps; i++) {
    let u1 = f32(i + 1) / f32(steps);
    let um = (f32(i) + jitter) / f32(steps);
    var s1 = u1; var sm = um;
    if (inside) { s1 = u1 * u1; sm = um * um; }
    let tNext = t0 + (t1 - t0) * s1;
    let t = t0 + (t1 - t0) * sm;
    let dt = tNext - prevT;
    prevT = tNext;
    if (!snapped && t > dSnap) { res.Ls = res.L; res.Ts = res.T; snapped = true; }
    let p = ro + rd * t;
    let r = length(p);
    var d = atmoDensity(r - RP) * atmoOn;
    if (useGrowth) { d *= growth(rd * t); }
    let ext = BR * d.x + vec3f(BME) * d.y + BO * d.z;
    let mus = dot(p, sun) / r;
    var ts = sunTrans(r, mus);
    var msv = msLUT(r, mus);
    if (r - RP < 4000.0 && p.y > 0.0) {
      let sh = mix(shadowAt(p.xz), 1.0, smoothstep(600.0, 3800.0, r - RP));
      ts *= sh;
      msv *= 0.22 + 0.78 * sh;
    }
    var S = U.sunCol.rgb * (ts * (BR * d.x * pr + vec3f(BMS) * d.y * pm) + msv * (BR * d.x + vec3f(BMS) * d.y));
    if (i32(U.flags.y) > 0 && r - RP < 5000.0) { S += lightningAt(p, rd * t) * (BR * d.x + vec3f(BMS) * d.y) * 0.8; }
    let st = exp(-ext * dt);
    res.L += res.T * (S - S * st) / max(ext, vec3f(1e-12));
    res.T *= st;
  }
  if (!snapped) { res.Ls = res.L; res.Ts = res.T; }
  return res;
}

// ---------------------------------------------------------------- the planet surface seen from far away
fn siteMask(dir: vec3f) -> f32 { return select(0.0, exp(-dot(dir.xz, dir.xz) * sq(RP / 1400000.0)), dir.y > 0.0); }
// distance to the nearest edge between two cooling plates (cellular noise: second nearest minus nearest)
fn crack(q: vec3f) -> f32 {
  let i = floor(q); let f = q - i;
  var d1 = 8.0; var d2 = 8.0;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let c = vec3f(f32(x), f32(y), f32(z));
        let h = i + c;
        let j = vec3f(hash13(h), hash13(h + 17.3), hash13(h + 41.9));
        let d = length(c + j - f);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
      }
    }
  }
  return d2 - d1;
}
fn farSurface(ro: vec3f, rd: vec3f, t: f32) -> vec3f {
  let p = ro + rd * t;
  let dir = normalize(p);
  let sun = U.sun.xyz;
  let mus = dot(dir, sun);
  // continents from the same noise that shapes the weather, ocean everywhere around the launch site
  let n1 = textureSampleLevel(tNoise, sRep, dir * 0.93 + 0.13, 0.0);
  let n2 = textureSampleLevel(tNoise, sRep, dir * 3.7 + 0.71, 0.0);
  let n3 = textureSampleLevel(tNoise, sRep, dir * 17.0 + 0.31, 0.0);
  let n4 = textureSampleLevel(tDetail, sRep, dir * 23.0 + 0.57, 0.0);
  let n5 = textureSampleLevel(tDetail, sRep, dir.zxy * 71.0 + 0.19, 0.0);
  let cont = n1.g * 0.65 + n2.g * 0.25 + n3.g * 0.10 + (n4.r - 0.5) * 0.045 + (n5.r - 0.5) * 0.018 - siteMask(dir) * 0.35;
  var land = smoothstep(0.545, 0.556, cont);
  var albedo = mix(vec3f(0.11, 0.085, 0.055), vec3f(0.045, 0.062, 0.030), smoothstep(0.4, 0.62, n2.b));
  albedo = mix(albedo, vec3f(0.24, 0.17, 0.10), smoothstep(0.6, 0.78, n1.b));
  albedo *= 0.7 + 0.7 * n3.r;
  // mountain chains and river valleys: ridged detail, with snow on the high ground
  let ridge = 1.0 - abs(n4.g * 2.0 - 1.0);
  albedo *= (0.68 + 0.62 * ridge * ridge) * (0.88 + 0.24 * n5.g);
  albedo = mix(albedo, vec3f(0.30, 0.29, 0.30), smoothstep(0.585, 0.66, cont));
  // shallow water and surf light the coasts
  let shelf = smoothstep(0.515, 0.545, cont);
  // the ice sits on the poles of the ring plane, which is the planet's equator
  let pole = abs(dot(dir, U.orbitN.xyz)) + (n4.r - 0.5) * 0.14 + (n2.r - 0.5) * 0.1;
  let ice = smoothstep(0.86, 0.89, pole);
  albedo = mix(albedo, vec3f(0.7, 0.74, 0.8), ice);
  // the granite massifs of the opening, from the same height field
  if (dir.y > 0.99998) {
    let h = textureSampleLevel(tTerrain, sClamp, p.xz / 80000.0 + 0.5, 0.0).r;
    if (h > 0.0 && abs(p.x) < 39000.0 && abs(p.z) < 39000.0) { land = 1.0; albedo = mix(vec3f(0.2, 0.17, 0.15), vec3f(0.75), smoothstep(2800.0, 3600.0, h)); }
  }
  let r = RP + 10.0;
  let ts = sunTrans(r, mus) * ringShadow(p);
  // cloud shadow from the same weather
  var cs = 1.0;
  if (mus > 0.03) {
    var tau = 0.0;
    for (var i = 0; i < 3; i++) {
      let h = 1200.0 + 900.0 * f32(i);
      let q = p + sun * (h / max(mus, 0.12));
      tau += cloudDensity(q, 0, 1.0, 1.0) * 600.0 / max(mus, 0.2);
    }
    cs = exp(-tau * 0.5);
  }
  let sunL = U.sunCol.rgb * ts * cs;
  let amb = skyAmbient(r, mus);
  var col = albedo * (sunL * max(mus, 0.0) / PI + amb * 0.9);
  if (land < 1.0) {
    // ocean: Cox-Munk glint from the wind that made the sea
    let V = -rd;
    let H = normalize(V + sun);
    let NH = max(dot(dir, H), 1e-3);
    let wind = mix(7.0 + 8.0 * n2.r, U.wind.x, siteMask(dir) * 0.5);
    let s2 = 0.003 + 0.00512 * wind * 0.55 * mix(1.0, 0.45, smoothstep(2.0e6, 8.0e6, t));
    let tan2 = (1.0 - NH * NH) / (NH * NH);
    let D = exp(-tan2 / s2) / (PI * s2 * sq(sq(NH)));
    let F = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
    let NV = max(dot(V, dir), 0.06);
    let glint = sunL * D * F / (4.0 * NV) * smoothstep(-0.02, 0.08, mus);
    let Fv = 0.02 + 0.98 * pow(1.0 - NV, 5.0);
    let water = mix(vec3f(0.0035, 0.013, 0.027), vec3f(0.005, 0.040, 0.050), shelf * shelf * shelf * (1.0 - siteMask(dir))) * (sunL * max(mus, 0.0) * 0.55 + amb * 2.5) * (1.0 - Fv) + amb * Fv * 2.2 + glint;
    col = mix(water, col, land);
  }
  // the shock boils the ocean away and melts the crust: black rock torn open along glowing rifts
  let sw = stripped(dir);
  if (sw > 0.0) {
    let w3 = textureSampleLevel(tNoise, sRep, dir * 2.6 + 0.6, 0.0);
    let w4 = textureSampleLevel(tNoise, sRep, dir * 7.0 + w3.rgb * 0.7, 0.0);
    let w5 = textureSampleLevel(tNoise, sRep, dir * 23.0 + w4.rgb * 0.5, 0.0);
    let wp = dir * 4.3;
    let warp = (vec3f(vnoise(wp), vnoise(wp + 7.0), vnoise(wp + 13.0)) - 0.5) * 0.20 + (vec3f(vnoise(wp * 3.1), vnoise(wp * 3.1 + 5.0), vnoise(wp * 3.1 + 9.0)) - 0.5) * 0.06;
    let c1 = crack(dir * 3.0 + warp * 3.0);
    let c2 = crack(dir * 8.0 + warp * 8.0 + 5.0);
    let heat = smoothstep(0.32, 0.68, vnoise(dir * 2.2 + 3.0));  // whole provinces run hotter
    let patchy = 0.25 + 1.5 * vnoise(dir * 11.0 + 31.0);          // the rifts flare and crust over along their length
    let rift = (exp(-sq(c1 / 0.048)) * (0.35 + heat) + exp(-sq(c2 / 0.065)) * 0.40 * heat) * patchy;
    let glowing = exp(-c1 / 0.16) * 0.22 * (0.3 + heat);
    let sea = smoothstep(0.62, 0.74, vnoise(dir * 3.6 + warp * 6.0 + 21.0));  // lakes of magma
    let molten = vec3f(1.0, 0.17, 0.012) * (rift * 2.4 + glowing + sea * 1.1) + vec3f(1.0, 0.70, 0.28) * (rift * rift * 1.5 + sea * 0.6);
    let front = exp(-sq((sw - 0.4) / 0.2));
    // the new crust is nearly black beside the magma, even under the supernova
    let rock = vec3f(0.030, 0.019, 0.016) * (0.75 + 0.5 * w4.r) * (min(sunL, vec3f(3.0 * U.extra.z)) * max(mus, 0.0) / PI * 0.35 + 0.02 * U.extra.z);
    col = mix(col, rock + molten * U.extra.z * 0.85, smoothstep(0.1, 0.8, sw)) + vec3f(0.55, 0.75, 1.0) * front * U.extra.z * (0.35 + 1.5 * w5.r * w5.r);
  }
  // the detonation grows into a source tens of degrees wide: it lights past the terminator
  if (U.bnC.x > 0.0) {
    let sa = U.bnC.x;
    let wide = select(max(mus, 0.0), sq(mus + sa) / (4.0 * sa), mus > -sa && mus < sa) - max(mus, 0.0);
    col += mix(vec3f(0.050, 0.075, 0.110), albedo * 1.4, land) * U.sunCol.rgb * wide * ringShadow(p) * 3.8 / PI;
  }
  // lightning inside storms on the night side
  if (mus < 0.05) {
    let c = floor(dir * 70.0);
    let h = hash13(c);
    let ph = fract(U.camFwd.w * 0.8 + h * 13.0);
    if (h > 0.985 && ph < 0.12) { col += vec3f(0.5, 0.55, 0.9) * exp(-sq(length(dir * 70.0 - c - 0.5) * 3.0)) * (1.0 - ph / 0.12) * 0.5 * smoothstep(0.05, -0.15, mus); }
  }
  return col;
}

// ---------------------------------------------------------------- the Moon
struct MoonHit { hit: bool, t: f32, nrm: vec3f, dir: vec3f, face: f32, cell: f32 }
fn toOrbit(v: vec3f) -> vec3f { return vec3f(dot(v, U.moonAxis.xyz), dot(v, U.orbit.xyz), dot(v, U.orbitN.xyz)); }
fn fromOrbit(v: vec3f) -> vec3f { return U.moonAxis.xyz * v.x + U.orbit.xyz * v.y + U.orbitN.xyz * v.z; }
fn seamDistance(p: vec3f) -> f32 {
  var d1 = 1e20; var d2 = 1e20;
  for (var i = 0; i < 28; i++) {
    let d = length(p - blocks[i * 2 + 1].xyz);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return d2 - d1;
}
fn hitMoon(rd: vec3f) -> MoonHit {
  var res: MoonHit;
  res.hit = false; res.t = FAR;
  let mc = U.moon.xyz;
  let R = U.moon.w;
  // tidal stretch toward the planet
  let s = 1.0 + 0.30 * U.moonB.x;
  let is_ = sqrt(s);
  let o0 = toOrbit(-mc);
  let d0 = toOrbit(rd);
  let sep = blockSep(U.camFwd.w);
  if (sep <= 0.0) {
    let o = vec3f(o0.x / s, o0.y * is_, o0.z * is_);
    let d = vec3f(d0.x / s, d0.y * is_, d0.z * is_);
    let dl = length(d);
    let dn = d / dl;
    let h = raySphere(o, dn, R);
    if (h.y < h.x || h.x < 0.0) { return res; }
    let p = o + dn * h.x;
    res.hit = true; res.t = h.x / dl;
    res.dir = normalize(fromOrbit(p));
    res.nrm = normalize(fromOrbit(vec3f(p.x / s, p.y * is_, p.z * is_)));
    res.face = 0.0; res.cell = seamDistance(p);
    return res;
  }
  // rigid blocks drifting apart: convex Voronoi cells of the same sphere
  let bound = raySphere(o0, d0, R * (1.6 + sep * 1.1));
  if (bound.y < bound.x || bound.y < 0.0) { return res; }
  let o = vec3f(o0.x / s, o0.y * is_, o0.z * is_);
  let d = vec3f(d0.x / s, d0.y * is_, d0.z * is_);
  let erode = smoothstep(16.0, 17.2, U.camFwd.w);
  for (var i = 0; i < 28; i++) {
    let drift = blocks[i * 2].xyz;
    let off = vec3f(drift.x / s, drift.y * is_, drift.z * is_) * sep;
    let oi = o - off;
    let si = blocks[i * 2 + 1].xyz;
    // quick rejection around the block's own seed
    let a = dot(d, d);
    let b = dot(oi, d);
    let c = dot(oi, oi) - R * R;
    let disc = b * b - a * c;
    if (disc <= 0.0) { continue; }
    let sd = sqrt(disc);
    var tin = (-b - sd) / a; var tout = (-b + sd) / a;
    var face = -1;
    if (tout <= 0.0 || tin > res.t) { continue; }
    var ok = true;
    for (var j = 0; j < 28; j++) {
      if (j == i) { continue; }
      let sj = blocks[j * 2 + 1].xyz;
      let n = sj - si;
      let cc = (dot(sj, sj) - dot(si, si)) * 0.5;
      let denom = dot(d, n);
      let num = cc - dot(oi, n);
      if (abs(denom) < 1e-3) { if (num < 0.0) { ok = false; break; } continue; }
      let tt = num / denom;
      if (denom > 0.0) { tout = min(tout, tt); } else if (tt > tin) { tin = tt; face = j; }
      if (tin >= tout) { ok = false; break; }
    }
    if (!ok || tin <= 0.0 || tin >= res.t) { continue; }
    let p = oi + d * tin;
    if (erode > 0.0 && vnoise(p / 260000.0 + f32(i) * 3.1) * 0.8 + vnoise(p / 70000.0) * 0.25 < erode * 1.05) { continue; }
    res.hit = true; res.t = tin;
    res.dir = normalize(fromOrbit(p));
    if (face >= 0) {
      res.face = 1.0;
      let n = normalize(blocks[face * 2 + 1].xyz - si);
      let jit = vec3f(vnoise(p / 90000.0), vnoise(p / 90000.0 + 5.0), vnoise(p / 90000.0 + 9.0)) - 0.5;
      res.nrm = normalize(fromOrbit(n + jit * 1.2));
      res.cell = length(p);
    } else {
      res.face = 0.0; res.nrm = res.dir; res.cell = seamDistance(p);
    }
  }
  return res;
}
fn moonHeight(d: vec3f) -> f32 { return textureSampleLevel(tMoon, sClamp, d, 0.0).r; }
fn moonShade(h: MoonHit, rd: vec3f) -> vec3f {
  let sun = U.sun.xyz;
  let d = h.dir;
  let m = textureSampleLevel(tMoon, sClamp, d, 0.0);
  let t1 = normalize(cross(d, vec3f(0.31, 0.93, 0.19)));
  let t2 = cross(d, t1);
  let e = 0.0022;
  let rkm = RM * 0.001;
  let gx = (moonHeight(normalize(d + t1 * e)) - moonHeight(normalize(d - t1 * e))) / (2.0 * e * rkm);
  let gy = (moonHeight(normalize(d + t2 * e)) - moonHeight(normalize(d - t2 * e))) / (2.0 * e * rkm);
  var N = normalize(h.nrm - (t1 * gx + t2 * gy) * 1.75);
  // sub-texel craterlets and boulders
  let q = d * 330.0;
  let jit = vec3f(vnoise(q), vnoise(q + 7.0), vnoise(q + 13.0)) - 0.5;
  let q2 = d * 1100.0;
  let jit2 = vec3f(vnoise(q2), vnoise(q2 + 7.0), vnoise(q2 + 13.0)) - 0.5;
  N = normalize(N + jit * 0.38 + jit2 * 0.22);
  var alb = m.g * (0.88 + 0.24 * vnoise(d * 160.0));
  let tint = mix(vec3f(1.06, 1.0, 0.93), vec3f(0.92, 0.97, 1.08), m.b);
  var col: vec3f;
  if (h.face < 0.5) {
    let mu0g = dot(h.nrm, sun);
    var vis = smoothstep(-0.02, 0.10, mu0g);
    if (vis > 0.0) {
      // relief shadows: march toward the sun over the height field
      let st = sun - d * dot(sun, d);
      let sl = length(st);
      if (sl > 1e-3) {
        let dirS = st / sl;
        let el = max(mu0g, 0.0) / max(sl, 1e-3);
        let h0 = m.r;
        var ang = 0.0022;
        for (var i = 0; i < 14; i++) {
          let hh = moonHeight(normalize(d + dirS * ang));
          let need = h0 + ang * rkm * el + ang * ang * rkm * 0.5;
          vis *= clamp(1.0 - (hh - need) * 2.2, 0.0, 1.0);
          if (vis < 0.01) { break; }
          ang *= 1.32;
        }
      }
    }
    let mu0 = max(dot(N, sun), 0.0);
    let mu = max(dot(h.nrm, -rd), 0.05);
    let ls = 2.0 * mu0 / (mu0 + mu + 1e-4);
    col = tint * alb * U.sunCol.rgb * mix(mu0, ls * 0.55, 0.55) * vis * 1.7 / PI;
    // earthshine: the planet fills half of the near side's sky
    col += tint * alb * vec3f(0.3, 0.48, 0.85) * U.sunCol.rgb * 0.105 * (0.35 + 0.65 * max(dot(N, -normalize(U.moonAxis.xyz)), 0.0));
    // cracks open along the seams
    let crack = U.moonB.y;
    if (crack > 0.0) {
      let jag = (vnoise(d * 31.0) - 0.5) * 150000.0 + (vnoise(d * 97.0) - 0.5) * 62000.0 + (vnoise(d * 290.0) - 0.5) * 26000.0;
      let vary = vnoise(d * 9.0 + 3.0);
      let w = (1000.0 + 70000.0 * crack) * (0.12 + 1.9 * vary * vary);
      let e2 = abs(h.cell + jag);
      let glow = smoothstep(w, 0.0, e2) * (0.25 + 1.5 * vnoise(d * 23.0));
      let halo = exp(-e2 / (w * 2.6 + 1.0)) * crack;
      // a finer web of fractures races over the whole face as the body gives way
      let r1 = abs(vnoise(d * 8.0 + 11.0) + 0.45 * vnoise(d * 21.0) - 0.72);
      let r2 = abs(vnoise(d * 27.0 + 4.0) + 0.45 * vnoise(d * 63.0) - 0.72);
      let reach = smoothstep(0.15, 0.85, crack);
      let fine = (smoothstep(0.030, 0.0, r1) + 0.6 * smoothstep(0.022, 0.0, r2) * reach) * smoothstep(1.05 - reach * 1.2, 1.2 - reach * 1.2, vnoise(d * 5.0 + 7.0));
      col = col * (1.0 - clamp(glow, 0.0, 1.0)) * (1.0 - halo * 0.5) * (1.0 - fine * 0.6);
      col += vec3f(1.0, 0.27, 0.045) * glow * 9.0 + vec3f(1.0, 0.72, 0.30) * pow(glow, 4.0) * 14.0 + vec3f(1.0, 0.2, 0.03) * halo * 0.8;
      col += vec3f(1.0, 0.36, 0.08) * fine * 5.0 * crack;
    }
  } else {
    // the interior: incandescent rock, hottest toward the core
    let depth = clamp(1.0 - h.cell / RM, 0.0, 1.0);
    let n1 = vnoise(d * 24.0 + depth * 11.0); let n2 = vnoise(d * 71.0 + depth * 29.0);
    let cool = exp(-max(0.0, U.camFwd.w - 15.4) * 0.85);
    let rock = vec3f(0.07, 0.06, 0.055) * U.sunCol.rgb * max(dot(N, sun), 0.0) / PI + vec3f(0.01) * U.sunCol.rgb * 0.05;
    let veins = smoothstep(0.52, 0.78, n1 * 0.65 + n2 * 0.45);
    col = rock + (vec3f(1.0, 0.24, 0.035) * (0.8 + 5.0 * veins) + vec3f(1.0, 0.7, 0.35) * (pow(veins, 3.0) * 9.0 + depth * depth * 6.0)) * cool * (0.45 + depth);
  }
  return col;
}

// ---------------------------------------------------------------- aurora: curtains along field lines
fn auroraEmit(p: vec3f) -> vec3f {
  let r = length(p);
  let h = (r - RP) * 0.001;
  if (h < 88.0 || h > 320.0) { return vec3f(0.0); }
  let dir = p / r;
  let c0 = U.aur.xyz;
  let e1 = U.aur2.xyz;
  let e2 = normalize(cross(c0, e1));
  let rel = (dir - c0) * (RP * 0.001 + 110.0);
  let u = dot(rel, e1);
  let v = dot(rel, e2) - (h - 110.0) * 0.22;   // field lines lean
  if (abs(v) > 420.0 || abs(u) > 1500.0) { return vec3f(0.0); }
  let t = U.camFwd.w;
  var sheet = 0.0;
  var diffuse = 0.0;
  for (var k = 0; k < 5; k++) {
    let fk = f32(k);
    let vk = (fk - 2.0) * 62.0 + 34.0 * sin(u / 118.0 + fk * 2.1 + t * 0.35) + 13.0 * sin(u / 31.0 - t * 0.9 + fk * 4.0) + 6.0 * sin(u / 9.0 + t * 1.7 + fk);
    let d = (v - vk) / 2.6;
    if (abs(d) < 9.0) {
      let rays = vnoise(vec3f(u * 0.55 + t * 3.0 * select(-1.0, 1.0, k % 2 == 0), fk * 7.0, t * 0.7));
      let seg = smoothstep(0.30, 0.62, vnoise(vec3f(u / 140.0 + fk * 3.0, fk, t * 0.15)));
      sheet += (exp(-d * d) + 0.10 * exp(-abs(d) * 0.6)) * (0.18 + 1.65 * rays * rays) * seg;
    }
    diffuse += exp(-sq((v - vk) / 26.0));
  }
  let low = smoothstep(88.0, 103.0, h);
  let green = low * (exp(-sq((h - 108.0) / 22.0)) + 0.40 * exp(-max(h - 108.0, 0.0) / 55.0) * step(108.0, h));
  let red = exp(-sq((h - 215.0) / 55.0));
  let violet = exp(-sq((h - 96.0) / 6.0));
  let fall = exp(-sq(u / 1000.0));
  return (vec3f(0.18, 1.0, 0.30) * green * (sheet + diffuse * 0.015) + vec3f(1.0, 0.10, 0.12) * red * (sheet * 0.42 + diffuse * 0.02) + vec3f(0.35, 0.2, 1.0) * violet * sheet * 0.7) * fall;
}
fn auroraSpan(ro: vec3f, rd: vec3f, t0: f32, t1: f32, jitter: f32) -> vec3f {
  if (t1 <= t0) { return vec3f(0.0); }
  let N = 72;
  var sum = vec3f(0.0);
  var prev = t0;
  for (var i = 0; i < N; i++) {
    let s1 = pow(f32(i + 1) / f32(N), 1.7);
    let sm = pow((f32(i) + jitter) / f32(N), 1.7);
    let tn = t0 + (t1 - t0) * s1;
    let t = t0 + (t1 - t0) * sm;
    sum += auroraEmit(ro + rd * t) * (tn - prev);
    prev = tn;
  }
  return sum;
}
fn marchAurora(ro: vec3f, rd: vec3f, tMax: f32, jitter: f32) -> vec3f {
  let outer = raySphere(ro, rd, RP + 320000.0);
  if (outer.y < outer.x || outer.y <= 0.0) { return vec3f(0.0); }
  let a0 = max(outer.x, 0.0);
  let end = min(min(outer.y, tMax), a0 + 2600000.0);
  // the shell below 88 km is dark: march up to it and again beyond it, from above it as well as from below
  let inner = raySphere(ro, rd, RP + 88000.0);
  var near = vec2f(a0, end);
  var beyond = vec2f(0.0, 0.0);
  if (inner.y >= inner.x && inner.y > 0.0) {
    if (inner.x > a0) { near = vec2f(a0, min(end, inner.x)); beyond = vec2f(inner.y, end); }
    else { near = vec2f(max(a0, inner.y), end); }
  }
  return (auroraSpan(ro, rd, near.x, near.y, jitter) + auroraSpan(ro, rd, beyond.x, beyond.y, jitter)) * 5.0e-5 * U.aur.w;
}

// ---------------------------------------------------------------- waterspouts and rain below the cloud base
struct Vol { L: vec3f, T: f32 }
fn spoutDensity(site: vec3f, sp: vec4f, t: f32) -> f32 {
  let h = site.y;
  if (h < -5.0 || h > 880.0) { return 0.0; }
  let hn = clamp(h / 850.0, 0.0, 1.0);
  let axis = sp.xy + vec2f(sin(h / 240.0 + t * 0.9 + sp.x) * 70.0 + hn * hn * 190.0, cos(h / 310.0 + t * 0.7) * 55.0) * hn;
  let q = site.xz - axis;
  let d = length(q);
  let rr = sp.z * (1.0 + pow(hn, 3.0) * 4.5 + exp(-h / 28.0) * 2.4);
  if (d > rr * 2.6) { return 0.0; }
  let ang = atan2(q.y, q.x);
  let sw = vnoise(vec3f(cos(ang - h / 60.0 + t * 5.0) * 2.4, sin(ang - h / 60.0 + t * 5.0) * 2.4, h / 22.0 - t * 4.0));
  let shell = exp(-sq((d - rr * (0.85 + 0.35 * sw)) / (rr * 0.28)));
  let braid = vnoise(vec3f(cos(ang * 2.0 - h / 31.0 + t * 7.0) * 3.0, sin(ang * 2.0 - h / 31.0 + t * 7.0) * 3.0, h / 120.0));
  var dens = shell * (0.10 + 2.2 * sw * sw * smoothstep(0.30, 0.72, braid)) + 0.10 * exp(-sq(d / rr));
  dens += exp(-h / 24.0) * exp(-sq(d / (rr * 1.7))) * (0.3 + 1.4 * vnoise(vec3f(q.x / 9.0, h / 7.0 - t * 5.0, q.y / 9.0)));
  return dens * sp.w;
}
fn marchSpout(rd: vec3f, sp: vec4f, tMax: f32, jitter: f32) -> Vol {
  var res: Vol; res.L = vec3f(0.0); res.T = 1.0;
  if (sp.w <= 0.001) { return res; }
  let cam = vec3f(U.camSite.x, U.camPlanet.w, U.camSite.z);
  let o = cam.xz - sp.xy - vec2f(60.0, 0.0);
  let d = rd.xz;
  let a = dot(d, d); let b = dot(o, d); let c = dot(o, o) - sq(300.0);
  let disc = b * b - a * c;
  if (disc <= 0.0 || a < 1e-6) { return res; }
  let sd = sqrt(disc);
  let t0 = max((-b - sd) / a, 0.0);
  let t1 = min((-b + sd) / a, tMax);
  if (t1 <= t0) { return res; }
  let N = 44;
  let dt = (t1 - t0) / f32(N);
  let sun = U.sun.xyz;
  let amb = skyAmbient(RP + 200.0, sun.y);
  let sunL = U.sunCol.rgb * sunTrans(RP + 200.0, sun.y);
  let t = U.camFwd.w;
  for (var i = 0; i < N; i++) {
    let tt = t0 + (f32(i) + jitter) * dt;
    let site = cam + rd * tt;
    let dens = spoutDensity(site, sp, t);
    if (dens <= 0.002) { continue; }
    let sig = dens * 0.015;
    var light = amb * (0.28 + 0.6 * site.y / 800.0) + sunL * shadowAt(site.xz) * (0.03 + phaseHG(dot(rd, sun), 0.6) * 0.8) + vec3f(0.002, 0.0035, 0.0045) * U.sunCol.rgb;
    light += lightningAt(vec3f(0.0), rd * tt) * 0.45;
    let e = exp(-sig * dt);
    res.L += res.T * light * (1.0 - e) * 0.75;
    res.T *= e;
    if (res.T < 0.02) { break; }
  }
  return res;
}
fn marchRain(rd: vec3f, tMax: f32, jitter: f32) -> Vol {
  var res: Vol; res.L = vec3f(0.0); res.T = 1.0;
  let amount = U.rain.x;
  if (amount <= 0.001) { return res; }
  let cam = vec3f(U.camSite.x, U.camPlanet.w, U.camSite.z);
  var t1 = min(tMax, 14000.0);
  if (rd.y > 0.001) { t1 = min(t1, max(0.0, (1180.0 - cam.y) / rd.y)); }
  if (t1 <= 40.0) { return res; }
  let N = 18;
  let sun = U.sun.xyz;
  let amb = skyAmbient(RP + 200.0, sun.y);
  let sunL = U.sunCol.rgb * sunTrans(RP + 200.0, sun.y);
  let t = U.camFwd.w;
  var prev = 30.0;
  for (var i = 0; i < N; i++) {
    let sm = sq((f32(i) + jitter) / f32(N));
    let s1 = sq(f32(i + 1) / f32(N));
    let tn = 30.0 + (t1 - 30.0) * s1;
    let tt = 30.0 + (t1 - 30.0) * sm;
    let dt = tn - prev; prev = tn;
    let site = cam + rd * tt;
    let q = site.xz + vec2f(-t * 30.0 - site.y * 0.35, 0.0);
    let curtain = smoothstep(0.50, 0.74, vnoise(vec3f(q.x / 620.0, 0.0, q.y / 620.0)) * 0.72 + vnoise(vec3f(q.x / 140.0, 0.0, q.y / 140.0)) * 0.28);
    // curtains thin out raggedly into the cloud base; between them hangs a faint blue mist that sets the distance back
    let rag = (vnoise(vec3f(q.x / 260.0, site.y / 190.0, q.y / 260.0)) - 0.5) * 520.0;
    let reach = smoothstep(1100.0, 480.0, site.y + rag);
    if (reach <= 0.0) { continue; }
    let streak = 0.5 + vnoise(vec3f(q.x / 24.0, (site.y + t * 90.0) / 420.0, q.y / 24.0));
    let veil = max(curtain, 0.0) * streak * 0.00060;
    let sig = (veil + 0.000050) * reach * amount * growth(rd * tt);
    var light = amb * 0.27 + sunL * shadowAt(site.xz) * phaseHG(dot(rd, sun), 0.7) * 0.5;
    light += lightningAt(vec3f(0.0), rd * tt) * 0.35;
    let e = exp(-sig * dt);
    res.L += res.T * light * (1.0 - e) * 0.62;
    res.T *= e;
  }
  return res;
}

// ---------------------------------------------------------------- the front itself
fn frontShell(rd: vec3f, tMax: f32, jit: f32) -> vec3f {
  let I = U.frontT.z;
  if (I <= 0.0001) { return vec3f(0.0); }
  // the radius is dithered across one sub-frame's growth, so that the fast shell blurs instead of stepping
  let c = U.front.xyz; let r = U.front.w * (1.0 + (jit - 0.5) * U.frontT.w);
  let tm = U.camFwd.w;
  let h = raySphere(-c, rd, r);
  var sum = vec3f(0.0);
  if (h.y >= h.x) {
    for (var k = 0; k < 2; k++) {
      let t = select(h.y, h.x, k == 0);
      if (t <= 0.0 || t > tMax * 1.001) { continue; }
      let n = normalize(rd * t - c);
      let cs = abs(dot(rd, n));
      // a thin skin of light: a hard bright limb, and only a fine frost of filaments across its face
      let warp = vec3f(vnoise(n * 9.0 + tm), vnoise(n * 9.0 + 7.0 - tm), vnoise(n * 9.0 + 13.0)) - 0.5;
      let q = n * 21.0 + warp * 3.0;
      let f1 = 1.0 - abs(vnoise(q + vec3f(0.0, tm * 3.0, 0.0)) * 2.0 - 1.0);
      let f2 = 1.0 - abs(vnoise(q * 2.7 + 5.0 - vec3f(tm * 4.0, 0.0, 0.0)) * 2.0 - 1.0);
      let fil = pow(f1, 16.0) * 1.2 + pow(f2, 22.0) * 0.9;
      let limb = 0.050 / (cs * cs + 0.021);
      let edge = sq(1.0 - cs);
      // seen from inside, the receding skin thins out quickly
      let q1 = max(r / max(length(c), 1.0) - 1.0, 0.0);
      let within = select(1.0, 0.45, length(c) < r);
      // the receding wall, seen from inside: a sparkling frost that the world forms behind
      if (length(c) < r) { sum += vec3f(0.26, 0.46, 1.0) * (0.050 + 2.6 * pow(vnoise(n * 190.0 + tm * 9.0), 11.0) + 0.9 * pow(vnoise(n * 64.0 - tm * 5.0), 9.0) + 0.05 * fil) / (1.0 + q1 * 0.30); }
      sum += within * (vec3f(0.34, 0.55, 1.0) * (limb * (0.55 + 0.9 * fil) + fil * (0.016 + 0.22 * edge) * select(1.0, 0.25, length(c) < r)) + vec3f(1.0, 0.82, 0.58) * (limb * limb * 0.34)) / (1.0 + q1 * q1 * 0.05 + q1 * 0.35);
    }
  }
  // a soft bloom of lit air standing off the limb
  let b = dot(rd, c);
  if (b > 0.0 && length(c) > r) {
    let off = length(rd * b - c) / max(r, 1e-3);
    if (off > 1.0) { sum += vec3f(0.30, 0.48, 1.0) * (exp(-(off - 1.0) / 0.035) * 0.55 + exp(-(off - 1.0) / 0.22) * 0.07) * smoothstep(0.0, 30.0, r); }
  }
  // the heart of the sphere and the rays it throws
  if (b > 0.0) {
    let off = rd * b - c;
    // the heart is a small body of fixed size: it does not grow with the shell, so it can never fill the frame
    let x = length(off) / clamp(r, 1e-3, 110.0);
    // once the shell has passed the camera the heart cools into the dawn star
    let cool = exp(-max(0.0, tm - 1.46) * 6.0);
    if (x < 3.0) {
      let a = off / max(length(off), 1e-6);
      let rays = pow(vnoise(a * 9.0 + vec3f(0.0, 0.0, tm * 2.5)), 5.0) * 3.0 + pow(vnoise(a * 31.0 - vec3f(tm * 3.0, 0.0, 0.0)), 8.0) * 7.0;
      let front = select(0.0, 1.0, length(c) < tMax);
      sum += (vec3f(0.55, 0.70, 1.0) * exp(-x * x * 3.5) * 0.30 + vec3f(1.0, 0.84, 0.62) * (exp(-x * 11.0) * 2.4 + exp(-x * x * 90.0) * 5.0)
        + vec3f(0.45, 0.62, 1.0) * rays * exp(-x * 1.5) * 0.16) * front * cool;
    }
  }
  return sum * I;
}

// ---------------------------------------------------------------- main
@compute @workgroup_size(8, 8)
fn composite(@builtin(global_invocation_id) id: vec3u) {
  let W = u32(U.res.x); let H = u32(U.res.y);
  if (id.x >= W || id.y >= H) { return; }
  let idx = id.y * W + id.x;
  let uv = (vec2f(id.xy) + 0.5 + U.jitter.xy) * U.res.zw;
  let ndc = vec2f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  let rd = normalize(U.camFwd.xyz + U.camRight.xyz * ndc.x * U.camRight.w + U.camUp.xyz * ndc.y * U.camUp.w);
  let ro = U.camPlanet.xyz;
  // blue-noise-like offsets that change with every sub-frame
  let ign = fract(52.9829189 * fract(dot(vec2f(id.xy) + 5.588238 * (U.jitter.z + U.camSite.w * 7.0 % 64.0), vec2f(0.06711056, 0.00583715))));
  let ign2 = fract(ign * 7.31 + 0.37);

  let sd = textureLoad(tSurfD, vec2i(id.xy), 0).r;
  var tSolid = FAR;
  var Lsolid = vec3f(0.0);
  var solid = false;
  if (sd > 0.0) { tSolid = sd; Lsolid = textureLoad(tSurf, vec2i(id.xy), 0).rgb; solid = true; }

  // far side of the world: ocean and continents beyond the raster sea
  var planetT = FAR;
  if (flag(F_PLANET)) {
    let g = raySphere(ro, rd, RP);
    if (g.y >= g.x && g.x > 0.0) { planetT = g.x; }
  }
  // the raster sea and granite (all within 200 km) own their pixels: a wave trough dips below the smooth sphere
  if (planetT < tSolid && (!solid || tSolid > planetT + 200000.0)) {
    let gr = growth(rd * planetT);
    if (gr > 0.002) {
      tSolid = planetT; solid = true;
      Lsolid = farSurface(ro, rd, planetT) * smoothstep(0.0, 0.6, gr) + vec3f(0.35, 0.6, 1.0) * U.frontT.z * (1.0 - gr) * smoothstep(0.0, 0.25, gr);
    }
  }
  // behind everything
  var background = vec3f(0.0);
  var bgT = 1.0;
  if (!solid) {
    if (flag(F_BG)) { let bg = textureLoad(tBg, vec2i(id.xy), 0); background = bg.rgb; bgT = bg.a; }
    Lsolid = background;
    if (U.misc.z > 0.5) { Lsolid += sunDisc(rd) * growth(rd * 4.0e8); }
  }
  if (flag(F_STAR)) {
    let s = hitStar(rd);
    if (s.hit && s.t < tSolid) { tSolid = s.t; Lsolid = s.col; solid = true; }
  }
  if (flag(F_MOON)) {
    let m = hitMoon(rd);
    if (m.hit && m.t < tSolid && growthAt(min(length(U.moon.xyz - U.front.xyz), 6.0e8)) > 0.01) {
      let gr = select(1.0, growthAt(length(U.moon.xyz)), U.frontT.y > 0.5);
      tSolid = m.t; solid = true;
      Lsolid = moonShade(m, rd) * gr + vec3f(0.4, 0.6, 1.0) * U.frontT.z * (1.0 - gr);
    }
  }
  var starT = select(bgT, 0.0, solid);
  // the explosion lies far behind everything near: the world, its air and its rings stand in front of it
  if (flag(F_NEB) && !solid) {
    // (the offsets of the sub-frames follow the golden ratio, so that the march averages out without a screen-door pattern)
    let spread = fract(fract(52.9829189 * fract(dot(vec2f(id.xy) + 5.588238 * (U.camSite.w * 7.0 % 64.0), vec2f(0.06711056, 0.00583715)))) + U.jitter.z * 0.61803399);
    let b = blastView(rd, 1.0e9, spread);
    Lsolid = b.L + b.T * Lsolid;
    starT *= b.T;
  }

  // the ring as an annulus (distant) - built from the same density as the rubble
  var ringOp = 0.0; var ringL = vec3f(0.0); var tRing = FAR;
  if (flag(F_RING)) {
    let n = U.orbitN.xyz;
    let dn = dot(rd, n);
    if (abs(dn) > 1e-5) {
      let t = -dot(ro, n) / dn;
      if (t > 0.0 && t < tSolid) {
        let q = ro + rd * t;
        let far = smoothstep(150000.0, 2500000.0, t);
        var tau = ringDepthAt(q, abs(dn) * 1.4) * far * smoothstep(15.95, 17.3, U.camFwd.w) * exp(-max(0.0, U.camFwd.w - 31.0) * 7.0);
        if (tau > 0.0005) {
          let r = length(q);
          let grain = vnoise(q / 24000.0) * vnoise(q / 90000.0);
          tau *= 0.7 + 1.2 * grain;
          let sun = U.sun.xyz;
          let sh = raySphere(q, sun, RP);
          // (under the detonation the planet's shadow is razor hard and black)
          let lit = select(1.0, mix(0.04, 0.0025, U.bnC.y), sh.y >= sh.x && sh.x > 0.0);
          let cs = dot(rd, sun);
          var phase = 0.55 + 2.4 * phaseHG(cs, 0.65) + 0.9 * phaseHG(cs, -0.4);
          // fine dust in the sheet throws the light of the detonation forward: it blazes on the side of the blast
          if (U.bnC.y > 0.0) { phase += U.bnC.y * 6.0 * phaseHG(cs, 0.78); }
          let t1 = ringlets((r - U.moonAxis.w) * 1.7 + 3.0e5);
          let t2 = ringlets((r - U.moonAxis.w) * 0.55 - 7.0e5);
          var tone = mix(vec3f(0.30, 0.19, 0.12), vec3f(0.60, 0.55, 0.50), clamp(t1 * 0.75 - 0.15, 0.0, 1.0));
          tone = mix(tone, vec3f(0.40, 0.50, 0.66), clamp(t2 - 0.9, 0.0, 1.0) * 0.8) * (0.55 + 0.6 * clamp(t2, 0.0, 1.0));
          ringL = tone * U.sunCol.rgb * lit * phase / PI * 0.46 + tone * vec3f(0.15, 0.3, 0.6) * U.sunCol.rgb * 0.012;
          // up close the sheet is grooved into thousands of ringlets; each octave goes once pixels cannot hold it
          let foot = t * U.camUp.w * 2.0 * U.res.w / max(abs(dn), 0.04);
          let g1 = (vnoise(vec3f(r / 11000.0, 2.1, 7.7)) - 0.5) * smoothstep(11000.0, 3000.0, foot);
          let g2 = (vnoise(vec3f(r / 2600.0, 8.4, 1.2)) - 0.5) * smoothstep(2600.0, 700.0, foot);
          let groove = clamp(1.0 + 1.7 * g1 + 1.3 * g2, 0.12, 2.2);
          tau *= groove;
          ringL *= mix(1.0, groove, 0.55);
          // the front arrives: it runs across the sheet and leaves it burning
          if (U.bnC.w > 0.0) {
            let away = -sun;
            let d = dot(q, away) / RP - U.bnC.z + (vnoise(q / (RP * 0.30)) - 0.5) * 0.45 + (vnoise(q / (RP * 0.07)) - 0.5) * 0.12;
            let cut = blastCut(d, 0.085, 0.75, grain);
            ringL *= mix(vec3f(1.0), vec3f(1.15, 0.55, 0.22), smoothstep(0.1, -0.2, d) * exp(min(d, 0.0) / 1.6) * U.bnC.w);
            ringL += cut * U.bnC.w * U.extra.z * 1.5;
            tau *= 1.0 + 1.5 * exp(-sq(d / 0.12)) * U.bnC.w;
          }
          // freshly broken rock still glows
          ringL += vec3f(1.0, 0.3, 0.06) * 1.4 * exp(-U.orbit.w / 9000.0) * grain * 3.0;
          ringOp = 1.0 - exp(-tau);
          tRing = t;
        }
      }
    }
  }

  let atm = raySphere(ro, rd, RA);
  let atmEntry = select(FAR, max(atm.x, 0.0), atm.y >= atm.x && atm.y > 0.0);
  let ringBehindAir = tRing > atmEntry;
  if (ringOp > 0.0 && ringBehindAir) { Lsolid = mix(Lsolid, ringL, ringOp); starT *= 1.0 - ringOp; }

  var boltD = FAR;
  var boltL = vec3f(0.0);
  if (flag(F_BOLT)) {
    boltL = textureLoad(tBolt, vec2i(id.xy), 0).rgb;
    let bd = textureLoad(tBoltD, vec2i(id.xy), 0).r;
    if (bd > 0.0 && bd < 60000.0) { boltD = bd; }
  }
  var cl: CloudOut;
  cl.color = vec3f(0.0); cl.trans = 1.0; cl.dist = FAR; cl.tAtBolt = 1.0;
  if (flag(F_CLOUD)) { cl = marchClouds(ro, rd, tSolid, ign, 170, boltD, false); }
  var col = Lsolid;
  var Tall = 1.0;
  if (flag(F_ATMO)) {
    let dc = select(FAR, cl.dist, cl.trans < 0.999);
    let at = marchAtmo(ro, rd, tSolid, dc, ign2, 28, U.frontT.y > 0.5);
    col = at.Ls + at.Ts * cl.color + cl.trans * (at.L - at.Ls) + cl.trans * at.T * Lsolid;
    Tall = cl.trans * lum(at.T);
  } else {
    col = cl.color + cl.trans * Lsolid;
    Tall = cl.trans;
  }
  starT *= Tall;
  // light of the detonation: the air burns all around the limb, and the rings light the night side
  if (U.bnB.w > 0.0 && flag(F_PLANET)) {
    // (rings that stand in front of the limb hide it)
    let veiled = select(1.0, sq(sq(1.0 - ringOp)), ringOp > 0.0 && !ringBehindAir);
    col += blastRim(ro, rd, U.sun.xyz) * U.bnB.w * 2.3 * veiled;
    if (planetT < FAR && tSolid == planetT) { col += blastRingshine(normalize(ro + rd * planetT), U.sun.xyz, cl.trans) * U.bnB.w * 0.29; }
  }
  // the front crossing the world itself: a ring of white fire racing from the day side into the night
  if (U.bnC.w > 0.0 && planetT < FAR && tSolid == planetT) {
    let n = normalize(ro + rd * planetT);
    let rough = vnoise(n * 13.0);
    let d = dot(n, -U.sun.xyz) - U.bnC.z + (vnoise(n * 3.3) - 0.5) * 0.16 + (rough - 0.5) * 0.06;
    col += blastCut(d, 0.028, 0.22, vnoise(n * 31.0) * rough * 1.6) * U.bnC.w * U.extra.z * 0.8;
  }
  if (flag(F_BOLT) && boltD <= tSolid) { col += boltL * mix(1.0, cl.tAtBolt, 0.9); }
  if (ringOp > 0.0 && !ringBehindAir) { col = mix(col, ringL, ringOp); starT *= 1.0 - ringOp; }
  if (flag(F_AURORA)) { col += marchAurora(ro, rd, tSolid, ign) * mix(1.0, cl.trans, 0.6); }
  if (flag(F_RAIN)) {
    let rv = marchRain(rd, min(tSolid, select(FAR, cl.dist, cl.trans < 0.5)), ign2);
    col = rv.L + rv.T * col; starT *= rv.T;
  }
  if (flag(F_SPOUT)) {
    let a = marchSpout(rd, U.spout1, tSolid, ign);
    let b = marchSpout(rd, U.spout2, tSolid, ign2);
    col = a.L + a.T * (b.L + b.T * col); starT *= a.T * b.T;
  }
  col += frontShell(rd, tSolid, ign2);
  if (flag(F_STAR) && tSolid > length(U.star.xyz) * 0.9) { col += starCorona(rd) * Tall; }
  // heat of the stripped atmosphere around the planet (added after the blast: it burns in front of it)
  var tail = vec3f(0.0);
  if (flag(F_STRIP)) {
    let toStar = normalize(U.star.xyz);
    let away = -normalize(U.star.xyz - (-ro));
    let pc = -ro;
    var glow = vec3f(0.0);
    let along = max(dot(pc, rd), 0.0);
    let N = 56;
    let span = RP * 12.0;
    let t0 = max(0.0, along - span); let t1 = min(tSolid, along + span);
    let dt = max(0.0, t1 - t0) / f32(N);
    let len = max(U.shock.y, RP);
    // a frame about the tail axis, to draw streamers along it
    var e1 = cross(away, vec3f(0.31, 0.87, 0.37)); e1 /= length(e1);
    let e2 = cross(away, e1);
    let tNow = U.camFwd.w;
    for (var i = 0; i < N; i++) {
      let t = t0 + (f32(i) + ign) * dt;
      let p = ro + rd * t;
      let ax = dot(p, away);
      let pr = p - away * ax;
      let rad = length(pr);
      let lp = length(p);
      // the bow shock standing off the side that faces the blast
      let facing = dot(p / lp, -away);
      let bow = exp(-sq((lp - RP * (1.16 + 0.22 * (1.0 - facing))) / (RP * 0.045))) * smoothstep(0.05, 0.95, facing);
      if (bow > 0.002) {
        let rough = vnoise(p / (RP * 0.11) - away * (tNow * 24.0));
        let rough2 = vnoise(p / (RP * 0.33) + 11.0 - away * (tNow * 9.0));
        glow += vec3f(0.55, 0.80, 1.35) * bow * (0.8 + 34.0 * pow(rough, 4.0) * (0.35 + rough2)) * dt / RP;
      }
      if (ax < -RP * 0.4 || ax > len) { continue; }
      let w = RP * 1.05 + max(ax, 0.0) * 0.15;
      if (rad > w * 1.7) { continue; }
      let shell = exp(-sq((rad - w * 0.78) / (w * 0.30))) + 0.30 * exp(-sq(rad / (w * 0.55)));
      // streamers: noise that is slow along the axis and fast around it, carried downwind
      let u = vec2f(dot(pr, e1), dot(pr, e2)) / w;
      let q = vec3f(u.x * 3.4, u.y * 3.4, ax / (RP * 3.2) - tNow * 5.5);
      let f1 = vnoise(q + 3.0);
      let f2 = vnoise(q * vec3f(2.7, 2.7, 2.2) + 17.0);
      let strand = pow(max(0.0, 1.0 - abs(f1 - 0.5) * 4.2), 4.0) + 0.7 * pow(max(0.0, 1.0 - abs(f2 - 0.5) * 4.5), 4.0);
      let puff = smoothstep(0.35, 0.85, vnoise(p / (RP * 0.55) - away * (tNow * 7.0)));
      let dens = shell * (strand * (0.35 + 1.3 * puff) + 0.05 * puff) * exp(-max(ax, 0.0) / (len * 0.5)) * smoothstep(-RP * 0.4, RP * 0.3, ax) * smoothstep(RP * 1.0, RP * 1.05, lp);
      let k = max(ax, 0.0) / RP;
      var tint = mix(vec3f(0.75, 0.90, 1.2), vec3f(0.10, 0.50, 1.25), smoothstep(0.4, 4.0, k));
      tint = mix(tint, vec3f(0.85, 0.16, 0.75), smoothstep(4.0, 11.0, k));
      tint = mix(tint, vec3f(1.0, 0.30, 0.06), smoothstep(11.0, 22.0, k));
      glow += tint * dens * (1.1 + 2.6 * exp(-k / 3.0)) * dt / RP;
    }
    // thinner where the planet itself is behind it, so the molten face stays readable
    tail = glow * U.shock.z * select(1.0, mix(1.0, 0.35, smoothstep(31.1, 31.7, U.camFwd.w)), solid) * (1.0 - smoothstep(32.05, 32.6, U.camFwd.w));
  }
  col += tail;
  

  accum[idx] += vec4f(col, 1.0) * U.jitter.w;
  pix[idx] = vec2f(tSolid, starT);
}

// ---------------------------------------------------------------- sky and cloud map for reflections on the sea
@group(1) @binding(10) var outEnv: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8)
fn envmap(@builtin(global_invocation_id) id: vec3u) {
  let uv = (vec2f(id.xy) + 0.5) / vec2f(256.0, 128.0);
  let az = (uv.x - 0.5) * TAU;
  let el = sq(clamp((uv.y - 0.5 / 128.0) * 128.0 / 127.0, 0.0, 1.0)) * 0.5 * PI;
  let rd = vec3f(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  // seen from just above the sea below the camera
  let up = normalize(U.camPlanet.xyz);
  let ro = up * (RP + clamp(U.camPlanet.w, 8.0, 120.0));
  let ign = 0.5;   // a fixed offset: per-texel jitter would be magnified into blocks on the water
  var cl: CloudOut;
  cl.color = vec3f(0.0); cl.trans = 1.0; cl.dist = FAR;
  if (flag(F_CLOUD)) { cl = marchClouds(ro, rd, 120000.0, ign, 96, FAR, true); }
  var col = vec3f(0.0);
  let at = marchAtmo(ro, rd, FAR, select(FAR, cl.dist, cl.trans < 0.999), ign, 20, U.frontT.y > 0.5);
  col = at.Ls + at.Ts * cl.color + cl.trans * (at.L - at.Ls);
  if (flag(F_MOON)) {
    let m = normalize(U.moon.xyz);
    let ang = acos(clamp(dot(rd, m), -1.0, 1.0));
    let r = asin(clamp(U.moon.w / length(U.moon.xyz), 0.0, 0.9));
    if (ang < r) { col += cl.trans * at.T * U.sunCol.rgb * 0.022 * (0.4 + max(dot(U.sun.xyz, normalize(rd - m * dot(rd, m) - m * 0.3)), 0.0)) * (1.0 - smoothstep(15.0, 17.2, U.camFwd.w)); }
  }
  textureStore(outEnv, id.xy, vec4f(col, 1.0));
}

// near the horizon each texel of the map is one ray through many cloud layers, and the rows there are packed into
// a degree or two: filtered by angle, which is also what the unresolved ripples of a real sea do to a reflection
@group(1) @binding(13) var tEnvRaw: texture_2d<f32>;
@compute @workgroup_size(8, 8)
fn envBlur(@builtin(global_invocation_id) id: vec3u) {
  let uv = (vec2f(id.xy) + 0.5) / vec2f(256.0, 128.0);
  let el = sq(clamp((uv.y - 0.5 / 128.0) * 128.0 / 127.0, 0.0, 1.0)) * 0.5 * PI;
  var col = vec3f(0.0); var sum = 0.0;
  for (var j = -6; j <= 6; j++) {
    let e = abs(el + f32(j) * 0.0105);           // radians; mirrored at the horizon
    let v = sqrt(min(e, 0.5 * PI) / (0.5 * PI)) * (127.0 / 128.0) + 0.5 / 128.0;
    for (var i = -3; i <= 3; i++) {
      let w = exp(-0.5 * (sq(f32(j) / 2.6) + sq(f32(i) / 1.5)));
      let u = uv.x + f32(i) * 0.9 / 256.0 / max(cos(el), 0.25);
      col += textureSampleLevel(tEnvRaw, sRep, vec2f(u, v), 0.0).rgb * w;
      sum += w;
    }
  }
  textureStore(outEnv, id.xy, vec4f(col / sum, 1.0));
}

// ---------------------------------------------------------------- transmittance of the clouds toward the sun
@group(1) @binding(11) var outShadow: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8)
fn cloudShadow(@builtin(global_invocation_id) id: vec3u) {
  let n = f32(textureDimensions(outShadow).x);
  let xz = ((vec2f(id.xy) + 0.5) / n - 0.5) * U.shadowMap.z + U.shadowMap.xy;
  let p0 = vec3f(xz.x, RP + 2.0, xz.y);
  var T: f32;
  if (U.shA.w > 0.0) { T = mix(shadowToward(p0, U.shA.xyz), shadowToward(p0, U.shB.xyz), U.shA.w); }
  else { T = shadowToward(p0, U.sun.xyz); }
  textureStore(outShadow, id.xy, vec4f(T, T, T, 1.0));
}
fn shadowToward(p0: vec3f, sun: vec3f) -> f32 {
  var tau = 0.0;
  if (flag(F_CLOUD) && sun.y > -0.02) {
    let sy = max(sun.y, 0.05);
    let t0 = 650.0 / sy; let t1 = min(5600.0 / sy, 80000.0);
    let N = 36;
    let dt = (t1 - t0) / f32(N);
    for (var i = 0; i < N; i++) {
      let t = t0 + (f32(i) + 0.5) * dt;
      let p = p0 + sun * t;
      tau += cloudDensity(p, 0, 0.0, 0.0) * dt * growth(p - U.camPlanet.xyz);
    }
  }
  return max(exp(-tau * 0.45), 0.012);
}
