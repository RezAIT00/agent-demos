// ---------------------------------------------------------------- everything textural is computed here at load
@group(0) @binding(0) var out3d: texture_storage_3d<rgba8unorm, write>;

fn wrapHash(c: vec3i, per: i32, seed: f32) -> vec3f {
  let w = ((c % vec3i(per)) + vec3i(per)) % vec3i(per);
  return hash33(vec3f(w) + seed);
}
fn worley(p: vec3f, per: i32) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p);
  var m = 1.0;
  for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let o = vec3i(x, y, z);
    let d = vec3f(o) + wrapHash(i + o, per, 11.5) - f;
    m = min(m, dot(d, d));
  }}}
  return clamp(1.0 - sqrt(m), 0.0, 1.0);
}
fn grad(c: vec3i, per: i32) -> vec3f { return normalize(wrapHash(c, per, 3.1) * 2.0 - 1.0); }
fn perlin(p: vec3f, per: i32) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var v: array<f32, 8>;
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1);
    v[k] = dot(grad(i + o, per), f - vec3f(o));
  }
  return mix(mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y), mix(mix(v[4], v[5], u.x), mix(v[6], v[7], u.x), u.y), u.z);
}
fn perlinFbm(p: vec3f, per: i32) -> f32 {
  var a = 0.5; var s = 0.0; var q = p; var pp = per;
  for (var i = 0; i < 4; i++) { s += a * perlin(q, pp); q *= 2.0; pp *= 2; a *= 0.55; }
  return s;
}
@compute @workgroup_size(4, 4, 4)
fn noiseBase(@builtin(global_invocation_id) id: vec3u) {
  let n = f32(textureDimensions(out3d).x);
  let p = (vec3f(id) + 0.5) / n;
  let w1 = worley(p * 6.0, 6); let w2 = worley(p * 12.0, 12); let w3 = worley(p * 24.0, 24);
  let wf = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
  let pf = clamp(perlinFbm(p * 5.0, 5) * 1.1 + 0.5, 0.0, 1.0);
  let pw = clamp(remap(pf, 1.0 - wf, 1.0, 0.0, 1.0) * 0.55 + wf * 0.5, 0.0, 1.0);
  let g = clamp(perlinFbm(p * 3.0 + 7.3, 3) * 1.3 + 0.5, 0.0, 1.0);
  let b = clamp(perlinFbm(p * 9.0 + 1.7, 9) * 1.3 + 0.5, 0.0, 1.0);
  textureStore(out3d, id, vec4f(pw, g, b, wf));
}
@compute @workgroup_size(4, 4, 4)
fn noiseDetail(@builtin(global_invocation_id) id: vec3u) {
  let n = f32(textureDimensions(out3d).x);
  let p = (vec3f(id) + 0.5) / n;
  let a = worley(p * 4.0, 4) * 0.625 + worley(p * 8.0, 8) * 0.25 + worley(p * 16.0, 16) * 0.125;
  let b = worley(p * 8.0 + 0.5, 8) * 0.7 + worley(p * 16.0 + 0.5, 16) * 0.3;
  let c = clamp(perlinFbm(p * 4.0 + 2.2, 4) * 1.3 + 0.5, 0.0, 1.0);
  let d = clamp(perlinFbm(p * 8.0 + 9.4, 8) * 1.3 + 0.5, 0.0, 1.0);
  textureStore(out3d, id, vec4f(a, b, c, d));
}

// four independent tileable gradient-noise octave stacks, for the nebula and the galaxies' dust
@compute @workgroup_size(4, 4, 4)
fn noiseNeb(@builtin(global_invocation_id) id: vec3u) {
  let n = f32(textureDimensions(out3d).x);
  let p = (vec3f(id) + 0.5) / n;
  let a = perlinFbm(p * 4.0 + 5.7, 4); let b = perlinFbm(p * 6.0 + 2.9, 6);
  let c = perlinFbm(p * 8.0 + 8.1, 8); let d = perlinFbm(p * 3.0 + 4.4, 3);
  textureStore(out3d, id, clamp(vec4f(a, b, c, d) * 0.95 + 0.5, vec4f(0.0), vec4f(1.0)));
}

// ---------------------------------------------------------------- atmosphere look-up tables
@group(0) @binding(1) var outTrans: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8)
fn bakeTrans(@builtin(global_invocation_id) id: vec3u) {
  let uv = vec2f(f32(id.x) / 255.0, f32(id.y) / 63.0);
  let H = sqrt(RA * RA - RP * RP);
  let rho = H * uv.y;
  let r = sqrt(rho * rho + RP * RP);
  let dmin = RA - r; let dmax = rho + H;
  let d = dmin + uv.x * (dmax - dmin);
  var mu = 1.0;
  if (d > 0.0) { mu = clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0); }
  var od = vec3f(0.0);
  let N = 160;
  let dt = d / f32(N);
  for (var i = 0; i < N; i++) {
    let t = (f32(i) + 0.5) * dt;
    let h = sqrt(max(0.0, r * r + t * t + 2.0 * r * mu * t)) - RP;
    let hh = max(h, 0.0);
    let dens = vec3f(exp(-hh / 8000.0), exp(-hh / 1200.0), max(0.0, 1.0 - abs(hh - 25000.0) / 15000.0));
    od += (BR * dens.x + vec3f(BME) * dens.y + BO * dens.z) * dt;
  }
  textureStore(outTrans, id.xy, vec4f(exp(-od), 1.0));
}

@group(0) @binding(2) var inTrans: texture_2d<f32>;
@group(0) @binding(3) var outMS: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var sLin: sampler;
fn transUVb(r: f32, mu: f32) -> vec2f {
  let H = sqrt(RA * RA - RP * RP);
  let rho = sqrt(max(0.0, (r - RP) * (r + RP)));
  let d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + RA * RA)));
  let dmin = RA - r; let dmax = rho + H;
  return vec2f(0.5 / 256.0 + clamp((d - dmin) / max(1.0, dmax - dmin), 0.0, 1.0) * (1.0 - 1.0 / 256.0), 0.5 / 64.0 + clamp(rho / H, 0.0, 1.0) * (1.0 - 1.0 / 64.0));
}
@compute @workgroup_size(8, 8)
fn bakeMS(@builtin(global_invocation_id) id: vec3u) {
  let uv = vec2f(f32(id.x) / 31.0, f32(id.y) / 31.0);
  let mus = uv.x * 2.0 - 1.0;
  let r = RP + clamp(uv.y, 0.001, 0.999) * (RA - RP);
  let sun = vec3f(sqrt(1.0 - mus * mus), mus, 0.0);
  let ro = vec3f(0.0, r, 0.0);
  var L2 = vec3f(0.0); var fms = vec3f(0.0);
  const S = 8;
  for (var i = 0; i < S; i++) { for (var j = 0; j < S; j++) {
    let th = TAU * (f32(i) + 0.5) / f32(S);
    let cz = 1.0 - 2.0 * (f32(j) + 0.5) / f32(S);
    let sz = sqrt(1.0 - cz * cz);
    let rd = vec3f(sz * cos(th), cz, sz * sin(th));
    let top = raySphere(ro, rd, RA).y;
    let gnd = raySphere(ro, rd, RP);
    var tMax = top; var hit = false;
    if (gnd.y >= gnd.x && gnd.x > 0.0) { tMax = gnd.x; hit = true; }
    let N = 24;
    let dt = tMax / f32(N);
    var T = vec3f(1.0); var L = vec3f(0.0); var f = vec3f(0.0);
    for (var k = 0; k < N; k++) {
      let p = ro + rd * ((f32(k) + 0.5) * dt);
      let pr = length(p);
      let hh = max(pr - RP, 0.0);
      let dens = vec3f(exp(-hh / 8000.0), exp(-hh / 1200.0), max(0.0, 1.0 - abs(hh - 25000.0) / 15000.0));
      let sc = BR * dens.x + vec3f(BMS) * dens.y;
      let ext = BR * dens.x + vec3f(BME) * dens.y + BO * dens.z;
      let st = exp(-ext * dt);
      let ms = dot(p, sun) / pr;
      let sinH = RP / pr;
      let vis = select(0.0, 1.0, ms > -sqrt(max(0.0, 1.0 - sinH * sinH)));
      let ts = textureSampleLevel(inTrans, sLin, transUVb(pr, ms), 0.0).rgb * vis;
      let inS = sc * ts / (4.0 * PI);
      L += T * (inS - inS * st) / max(ext, vec3f(1e-9));
      f += T * (sc - sc * st) / max(ext, vec3f(1e-9));
      T *= st;
    }
    if (hit) {
      let p = ro + rd * tMax;
      let n = normalize(p);
      let ndl = max(0.0, dot(n, sun));
      let ts = textureSampleLevel(inTrans, sLin, transUVb(RP + 1.0, dot(n, sun)), 0.0).rgb;
      L += T * ts * ndl * 0.12 / PI;
    }
    L2 += L / f32(S * S);
    fms += f / f32(S * S);
  }}
  textureStore(outMS, id.xy, vec4f(L2 / (vec3f(1.0) - fms), 1.0));
}

// ---------------------------------------------------------------- cube map helpers
fn cubeDir(face: u32, uv: vec2f) -> vec3f {
  let u = uv.x * 2.0 - 1.0; let v = uv.y * 2.0 - 1.0;
  var d: vec3f;
  switch face {
    case 0u: { d = vec3f(1.0, -v, -u); }
    case 1u: { d = vec3f(-1.0, -v, u); }
    case 2u: { d = vec3f(u, 1.0, v); }
    case 3u: { d = vec3f(u, -1.0, -v); }
    case 4u: { d = vec3f(u, -v, 1.0); }
    default: { d = vec3f(-u, -v, -1.0); }
  }
  return normalize(d);
}
fn fbm3(p: vec3f, oct: i32) -> f32 {
  var s = 0.0; var a = 0.5; var q = p;
  for (var i = 0; i < oct; i++) { s += a * vnoise(q); q = q * 2.03 + vec3f(1.7, 9.2, 3.4); a *= 0.5; }
  return s;
}

struct FaceU { face: u32, pad0: u32, pad1: u32, pad2: u32, s1: vec4f, s2: vec4f, glint: vec4f }
@group(0) @binding(5) var<uniform> faceU: FaceU;
@group(0) @binding(6) var outWeather: texture_storage_2d_array<rgba8unorm, write>;
fn rotAround(p: vec3f, a: vec3f, ang: f32) -> vec3f { return p * cos(ang) + cross(a, p) * sin(ang) + a * dot(a, p) * (1.0 - cos(ang)); }
@compute @workgroup_size(8, 8)
fn bakeWeather(@builtin(global_invocation_id) id: vec3u) {
  let n = f32(textureDimensions(outWeather).x);
  let dir = cubeDir(faceU.face, (vec2f(id.xy) + 0.5) / n);
  var p = dir;
  var boost = 0.0;
  // the two great storms that face the camera when it turns to look back
  var arms = 0.0;
  for (var i = 0; i < 2; i++) {
    var s = faceU.s1; if (i == 1) { s = faceU.s2; }
    let c = s.xyz;
    let d = acos(clamp(dot(dir, c), -1.0, 1.0));
    if (d > s.w * 2.6) { continue; }
    var e1 = cross(c, vec3f(0.17, 0.93, 0.31)); e1 /= length(e1);
    let e2 = cross(c, e1);
    let u = d / s.w;
    let ang = atan2(dot(dir, e2), dot(dir, e1)) * select(1.0, -1.0, i == 1);
    let wob = fbm3(dir * 19.0 + 3.1, 4) - 0.5;
    let spiral = 0.5 + 0.5 * cos(ang * 3.0 - log(u + 0.08) * 8.5 + wob * 5.0);
    let body = smoothstep(2.4, 0.5, u);
    arms = max(arms, body * smoothstep(0.25, 0.9, spiral + 0.45 * exp(-sq(u / 0.55))) * smoothstep(0.045, 0.13, u + wob * 0.05));
    p = rotAround(p, c, (3.2 * exp(-u / 0.7)) * select(1.0, -1.0, i == 1) * body);
  }
  // cyclones: swirl the lookup around their eyes
  var centres = array<vec3f, 6>(
    vec3f(0.35, 0.78, -0.52), vec3f(-0.62, 0.55, -0.56), vec3f(0.71, 0.45, 0.54),
    vec3f(-0.2, 0.2, 0.96), vec3f(0.9, -0.3, -0.3), vec3f(-0.8, -0.35, 0.48));
  for (var i = 0; i < 6; i++) {
    let c = normalize(centres[i]);
    let d = acos(clamp(dot(dir, c), -1.0, 1.0));
    let sw = exp(-sq(d / 0.20));
    p = rotAround(p, c, (6.5 * exp(-d / 0.11)) * select(-1.0, 1.0, i % 2 == 0) * sw);
    boost += sw * smoothstep(0.008, 0.05, d);
  }
  let warp = vec3f(fbm3(p * 3.1, 5), fbm3(p * 3.1 + 5.2, 5), fbm3(p * 3.1 + 9.9, 5)) - 0.5;
  let q = p + warp * 0.42;
  let base = fbm3(q * vec3f(3.6, 7.5, 3.6), 6);
  let fine = fbm3(q * 23.0, 5);
  var cov = clamp((base - 0.47) * 2.6 + (fine - 0.5) * 0.8 + boost * (0.35 + (fine - 0.45) * 1.5) + 0.34, 0.0, 1.0);
  // clear air where the sun's glint falls on the ocean
  cov *= 1.0 - 0.85 * exp(-sq(acos(clamp(dot(dir, faceU.glint.xyz), -1.0, 1.0)) / faceU.glint.w));
  cov = clamp(mix(cov, arms * (0.78 + (fine - 0.5) * 1.1), smoothstep(0.0, 0.35, arms)), 0.0, 1.0);
  let tower = clamp(max(boost * 1.3, arms * 1.2) * smoothstep(0.45, 0.75, fine), 0.0, 1.0);
  let far = clamp((fbm3(q * 70.0, 5) - 0.5) * 2.2 + 0.5, 0.0, 1.0);
  textureStore(outWeather, id.xy, i32(faceU.face), vec4f(cov, tower, far, 1.0));
}

// ---------------------------------------------------------------- granite massifs (site coordinates, metres)
@group(0) @binding(7) var outTerrain: texture_storage_2d<r32float, write>;
@group(0) @binding(8) var<storage, read> peaks: array<vec4f>;  // x, z, height, radius
fn n2(p: vec2f) -> f32 { return vnoise(vec3f(p, 0.5)); }
fn ridged(p: vec2f) -> f32 {
  var s = 0.0; var a = 0.55; var q = p; var prev = 1.0;
  for (var i = 0; i < 7; i++) {
    var r = 1.0 - abs(n2(q) * 2.0 - 1.0);
    r = r * r;
    s += a * r * prev;
    prev = clamp(r * 1.6, 0.0, 1.0);
    q = mat2x2f(1.62, 1.18, -1.18, 1.62) * q;
    a *= 0.48;
  }
  return s;
}
@compute @workgroup_size(8, 8)
fn bakeTerrain(@builtin(global_invocation_id) id: vec3u) {
  let n = f32(textureDimensions(outTerrain).x);
  let xz = ((vec2f(id.xy) + 0.5) / n - 0.5) * 80000.0;
  var h = -260.0;
  let count = arrayLength(&peaks);
  for (var i = 0u; i < count; i++) {
    let pk = peaks[i];
    let rel = xz - pk.xy;
    if (length(rel) > pk.w * 1.8) { continue; }
    let warp = vec2f(n2(xz / 900.0 + 3.0), n2(xz / 900.0 + 11.0)) - 0.5;
    let wr = rel + warp * pk.w * 0.35;
    let d = length(wr) / pk.w;
    // radial spurs and gullies
    let ang = atan2(wr.y, wr.x);
    let spur = n2(vec2f(cos(ang), sin(ang)) * 2.6 + pk.xy / 700.0) * 0.5 + n2(vec2f(cos(ang), sin(ang)) * 6.0 + pk.xy / 300.0) * 0.25;
    let dd = d * (1.28 - spur * 0.65);
    var cone = pow(max(0.0, 1.0 - dd), 1.45);
    let rg = ridged(wr / 820.0 + pk.xy / 1000.0);
    let rg2 = ridged(wr / 260.0);
    var v = pk.z * cone * (0.70 + 0.46 * rg) + (rg2 - 0.4) * 190.0 * smoothstep(0.0, 0.25, cone);
    v += (smoothstep(0.0, 0.16, cone) - 1.0) * 260.0;
    h = max(h, v);
  }
  textureStore(outTerrain, id.xy, vec4f(h, 0.0, 0.0, 0.0));
}

// ---------------------------------------------------------------- the Moon: height (km), albedo, maria
@group(0) @binding(9) var outMoon: texture_storage_2d_array<rgba16float, write>;
fn craterLayer(dir: vec3f, freq: f32, density: f32, seed: f32) -> vec2f {
  let p = dir * freq;
  let i = floor(p);
  var h = 0.0; var alb = 0.0;
  for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let c = i + vec3f(f32(x), f32(y), f32(z));
    let r3 = hash33(c + seed);
    if (hash13(c + seed + 41.0) > density) { continue; }
    let centre = c + r3;
    // project the centre onto the sphere so that craters stay round
    let cc = normalize(centre) * freq;
    if (abs(length(centre) - freq) > 0.7) { continue; }
    let rad = 0.13 + 0.36 * sq(hash13(c + seed + 7.0));
    let d = length(p - cc) * (1.0 + (vnoise(p * 7.0 + seed) - 0.5) * 0.18) / rad;
    if (d > 2.4) { continue; }
    let young = hash13(c + seed + 13.0);
    let depth = rad * (0.55 + 0.45 * young);
    var v = 0.0;
    if (d < 1.0) {
      v = depth * (max(d * d, 0.28 * step(0.3, rad)) - 1.0) * 0.8;
      if (rad > 0.34) { v += depth * 0.45 * exp(-sq(d / 0.17)); }  // central peak
      v += depth * 0.28 * smoothstep(0.55, 1.0, d);
    } else {
      v = depth * 0.28 * exp(-sq((d - 1.0) / 0.42)) / (1.0 + (d - 1.0) * 1.5);
    }
    h += v / freq;
    alb += young * young * young * smoothstep(2.2, 0.8, d) * 0.5;
  }}}
  return vec2f(h, alb);
}
@compute @workgroup_size(8, 8)
fn bakeMoon(@builtin(global_invocation_id) id: vec3u) {
  let n = f32(textureDimensions(outMoon).x);
  let dir = cubeDir(faceU.face, (vec2f(id.xy) + 0.5) / n);
  let warp = vec3f(fbm3(dir * 2.4, 4), fbm3(dir * 2.4 + 4.0, 4), fbm3(dir * 2.4 + 8.0, 4)) - 0.5;
  // maria are lava-flooded impact basins: overlapping rough circles, crowded on the side that faces us
  var bc = array<vec4f, 10>(vec4f(-0.30, 0.45, 0.84, 0.30), vec4f(0.22, 0.40, 0.89, 0.18), vec4f(0.42, 0.13, 0.90, 0.22), vec4f(0.63, -0.08, 0.77, 0.15),
    vec4f(0.84, 0.30, 0.45, 0.11), vec4f(-0.70, 0.04, 0.71, 0.33), vec4f(-0.20, -0.30, 0.93, 0.17), vec4f(-0.52, -0.40, 0.75, 0.11),
    vec4f(0.40, -0.40, -0.82, 0.16), vec4f(-0.55, 0.50, -0.67, 0.12));
  let ragged = (fbm3(dir * 5.0 + 1.7, 4) - 0.5) * 1.15;
  let fray = (fbm3(dir * 17.0 + 3.1, 4) - 0.5) * 0.17 + (fbm3(dir * 55.0 + 9.0, 3) - 0.5) * 0.05;
  var mare = 0.0;
  for (var k = 0; k < 10; k++) {
    let c = bc[k];
    let dd = acos(clamp(dot(dir, normalize(c.xyz)), -1.0, 1.0)) * (1.0 + ragged) + fray;
    mare = max(mare, smoothstep(c.w * 1.14, c.w * 0.84, dd));
  }
  mare *= 0.80 + 0.20 * smoothstep(0.36, 0.62, fbm3((dir + warp) * 6.0, 4));
  var h = 0.0; var young = 0.0;
  var freqs = array<f32, 6>(3.1, 6.7, 14.0, 31.0, 66.0, 140.0);
  var dens = array<f32, 6>(0.55, 0.62, 0.7, 0.75, 0.8, 0.8);
  for (var o = 0; o < 6; o++) {
    let c = craterLayer(dir + warp * 0.015, freqs[o], dens[o], f32(o) * 17.3);
    let smoothMare = 1.0 - mare * select(0.45, 0.82, o < 2);
    h += c.x * smoothMare * select(0.62, 1.0, o < 3);
    young += c.y * select(0.35, 1.0, o < 3) * smoothMare;
  }
  h = h * 0.085 * 1737.0 + (fbm3(dir * 9.0, 5) - 0.5) * 2.4 + (fbm3(dir * 60.0, 4) - 0.5) * 0.55 - mare * 1.6;
  // two bright ray systems
  var rays = 0.0;
  var ec = array<vec3f, 3>(vec3f(0.22, -0.52, 0.82), vec3f(-0.6, 0.2, 0.77), vec3f(0.55, 0.45, -0.7));
  for (var k = 0; k < 3; k++) {
    let c = normalize(ec[k]);
    let d = acos(clamp(dot(dir, c), -1.0, 1.0));
    let t1 = normalize(cross(c, vec3f(0.0, 1.0, 0.1)));
    let t2 = cross(c, t1);
    let ang = atan2(dot(dir, t2), dot(dir, t1));
    let streak = pow(vnoise(vec3f(cos(ang) * 9.0, sin(ang) * 9.0, f32(k) * 3.0)), 3.0) + 0.55 * pow(vnoise(vec3f(cos(ang) * 31.0, sin(ang) * 31.0, f32(k))), 4.0);
    rays += streak * exp(-d / 0.45) * smoothstep(0.03, 0.09, d) * (0.6 + 0.8 * fbm3(dir * 40.0, 3));
    let dd = d / 0.045;
    if (dd < 2.0) {
      h += select(1.6 * exp(-sq((dd - 1.0) / 0.3)), 4.2 * (dd * dd - 1.0) + 1.6 * dd * dd + 1.8 * exp(-sq(dd / 0.2)), dd < 1.0);
      rays += smoothstep(1.6, 0.2, dd) * 0.8;
    }
  }
  let tex = fbm3(dir * 26.0, 5);
  let mott = fbm3(dir * 7.5 + 5.0, 5);
  var albedo = mix(0.158, 0.062, mare) * (0.74 + 0.52 * tex) * (0.82 + 0.36 * mott) + young * 0.085 + rays * 0.13;
  textureStore(outMoon, id.xy, i32(faceU.face), vec4f(h, clamp(albedo, 0.03, 0.45), mare, 1.0));
}
