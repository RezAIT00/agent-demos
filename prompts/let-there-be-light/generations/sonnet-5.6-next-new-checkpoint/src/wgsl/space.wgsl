// ---------------------------------------------------------------- everything behind the star system: nebula, galaxies, web
@group(1) @binding(0) var outBg: texture_storage_2d<rgba16float, write>;
@group(1) @binding(1) var tGal: texture_3d<f32>;
@group(1) @binding(2) var tNeb: texture_3d<f32>;
@group(1) @binding(3) var tWeb: texture_3d<f32>;
@group(1) @binding(4) var<uniform> C: CU;

fn slab(o: vec3f, d: vec3f, half: vec3f) -> vec2f {
  let inv = 1.0 / select(d, vec3f(1e-6), abs(d) < vec3f(1e-6));
  let a = (-half - o) * inv; let b = (half - o) * inv;
  let lo = min(a, b); let hi = max(a, b);
  return vec2f(max(max(lo.x, lo.y), max(lo.z, 0.0)), min(hi.x, min(hi.y, hi.z)));
}
fn rotAxis(v: vec3f, axis: vec3f, a: f32) -> vec3f { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a)); }

// the unresolved light and the dust of both galaxies, from the particle density grid
fn galaxyVol(o: vec3f, d: vec3f, jitter: f32) -> vec3f {
  let h = slab(o, d, GAL_HALF);
  if (h.y <= h.x) { return vec3f(0.0); }
  let inside = all(abs(o) < GAL_HALF);
  const N = 96;
  var L = vec3f(0.0);
  var T = 1.0;
  var prev = h.x;
  let T_sim = C.core2.w;
  for (var i = 0; i < N; i++) {
    var u = (f32(i) + 1.0) / f32(N);
    var um = (f32(i) + jitter) / f32(N);
    if (inside) { u *= u; um *= um; }
    let tn = mix(h.x, h.y, u);
    let dt = tn - prev;
    prev = tn;
    let p = o + d * mix(h.x, h.y, um);
    let s = textureSampleLevel(tGal, sClamp, p / (2.0 * GAL_HALF) + 0.5, 0.0);
    let r1 = length(p - C.core1.xyz); let r2 = length(p - C.core2.xyz);
    var em = vec3f(0.0);
    var dust = 0.0;
    if (s.r + s.g + s.b + s.a > 0.3) {
      // fine structure turns with its galaxy
      let c = select(C.core2.xyz, C.core1.xyz, r1 < r2);
      let rr = min(r1, r2);
      // at the angular speed of the disk itself (its rotation curve, same masses and softening as the particles):
      // anything else sweeps past a camera riding a star and the haze boils
      let soft = select(vec2f(0.4047, 1.96), vec2f(0.6297, 2.89), r1 < r2);   // (G M, softening squared)
      let w = T_sim * sqrt(soft.x / pow(sq(max(rr, 2.5)) + soft.y, 1.5));
      let q = rotAxis(p - c, vec3f(0.0, 1.0, 0.0), w);
      let det = textureSampleLevel(tNeb, sRep, q * vec3f(0.21, 0.5, 0.21), 0.0).r;
      let det2 = textureSampleLevel(tNeb, sRep, q * vec3f(0.62, 1.2, 0.62) + 0.3, 0.0).g;
      dust = s.b * smoothstep(0.38, 0.64, det * 0.65 + det2 * 0.35) * 4.5;
      let old = vec3f(1.0, 0.74, 0.48); let blue = vec3f(0.46, 0.60, 1.0);
      em = s.r * mix(old, blue, smoothstep(1.5, 8.0, r1)) + s.g * mix(vec3f(1.0, 0.80, 0.55), vec3f(0.52, 0.58, 1.0), smoothstep(1.0, 6.0, r2));
      em *= 0.35 + 1.3 * smoothstep(0.35, 0.68, det2);
      // seen from within, the arm breaks up into star clouds and dark lanes a few hundred light years across
      let close = smoothstep(5.0, 0.6, length(p - o));
      if (close > 0.0) {
        let cl = textureSampleLevel(tNeb, sRep, q * vec3f(1.35, 2.7, 1.35) + 0.11, 0.0).r;
        let lane = textureSampleLevel(tNeb, sRep, q * vec3f(0.85, 3.1, 0.85) + 0.57, 0.0).g;
        em *= mix(1.0, 0.03 + 4.2 * sq(smoothstep(0.44, 0.70, cl)), close);
        dust = mix(dust, dust * 0.4 + (s.b + 0.10 * (s.r + s.g)) * smoothstep(0.50, 0.62, lane) * 9.0 * smoothstep(0.08, 0.8, length(p - o)), close);
      }
      em += s.a * mix(vec3f(0.40, 0.60, 1.0) * 3.5, vec3f(1.0, 0.18, 0.40) * 7.0, smoothstep(0.50, 0.62, det2));
      let ov = smoothstep(1.5, 30.0, min(s.r, s.g)) * C.core1.w;
      em += mix(vec3f(0.55, 0.65, 1.3), vec3f(1.7, 0.34, 0.72), smoothstep(0.45, 0.62, det)) * ov * 130.0 * smoothstep(0.46, 0.70, det2);
    }
    // nuclei
    em += vec3f(1.0, 0.76, 0.46) * 520.0 / sq(1.0 + sq(r1 / 0.75)) + vec3f(1.0, 0.80, 0.54) * 360.0 / sq(1.0 + sq(r2 / 0.6));
    let tau = dust * 0.020 * dt;
    L += T * em * dt * exp(-tau * 0.5);
    T *= exp(-tau);
    if (T < 0.01) { break; }
  }
  return L;
}

fn webVol(o: vec3f, d: vec3f, jitter: f32) -> vec3f {
  var L = vec3f(0.0);
  for (var level = 0u; level < 5u; level++) {
    var w = webWeight(level);
    if (w <= 0.001) { continue; }
    let size = webSize(level);
    let turned = (level & 1u) == 1u;
    // never seen from inside its own central knot, where it would be nothing but a fog
    w *= smoothstep(0.08, 0.45, C.webCam.w / size);
    if (w <= 0.001) { continue; }
    let oo = o / size;
    let h = slab(oo, d, vec3f(0.5));
    if (h.y <= h.x) { continue; }
    const N = 64;
    let dt = (h.y - h.x) / f32(N);
    var acc = vec3f(0.0);
    for (var i = 0; i < N; i++) {
      let p = oo + d * (h.x + (f32(i) + jitter) * dt);
      // ragged with finer structure, so a knot is a cluster of filaments and not a smooth ball
      let fine = textureSampleLevel(tNeb, sRep, p * 9.0 + 0.27, 0.0).r;
      let den = textureSampleLevel(tWeb, sRep, select(p, p.zxy, turned) + 0.5, 0.0).r * (0.35 + 1.3 * smoothstep(0.36, 0.64, fine));
      let edge = 1.0 - smoothstep(0.30, 0.5, max(abs(p.x), max(abs(p.y), abs(p.z))));
      // a slice through the focus, so that filaments are not lost in the pile-up of everything behind them
      let off = dot(p - oo, d) - dot(-oo, d);
      let slice = exp(-sq(off / 0.075)) + 0.05;
      // violet threads, blue filaments, gold nodes, with magenta where the gas is being heated
      var col = mix(mix(vec3f(0.30, 0.07, 0.95), vec3f(0.08, 0.55, 1.25), smoothstep(0.22, 0.46, den)), vec3f(1.25, 0.68, 0.26), smoothstep(0.50, 0.74, den));
      col = mix(col, vec3f(1.1, 0.12, 0.62), smoothstep(0.56, 0.72, textureSampleLevel(tNeb, sRep, p * 3.3 + 0.61, 0.0).g) * (1.0 - smoothstep(0.55, 0.75, den)) * 0.85);
      let d2 = smoothstep(0.12, 0.72, den);
      // threads broken into finer strands, so that nodes are knots of filaments and not soft balls
      let strand = pow(max(0.0, 1.0 - abs(textureSampleLevel(tNeb, sRep, p * 21.0 + 0.13, 0.0).g - 0.5) * 5.0), 2.0);
      acc += col * d2 * d2 * (0.35 + 0.35 * smoothstep(0.55, 0.8, den)) * (0.35 + 1.5 * strand) * slice * edge * dt;
    }
    L += acc / (1.0 + dot(acc, vec3f(2.5))) * w;
  }
  return L;
}

// galaxies so far away that they only hang there: small tilted smudges, fixed on the sky
fn farGalaxies(rd: vec3f, cells: f32, seed: f32) -> vec3f {
  let p = rd * cells;
  let base = floor(p);
  var L = vec3f(0.0);
  for (var z = 0; z < 2; z++) {
    for (var y = 0; y < 2; y++) {
      for (var x = 0; x < 2; x++) {
        let c = base + vec3f(f32(x), f32(y), f32(z)) - step(fract(p), vec3f(0.5));
        let h = hash13(c + seed);
        if (h < 0.90) { continue; }
        let centre = c + 0.5 + (vec3f(hash13(c + 3.1), hash13(c + 7.7), hash13(c + 11.9)) - 0.5) * 0.8;
        let dir = normalize(centre);
        let off = (rd - dir) * cells;
        let axis = normalize(cross(dir, vec3f(hash13(c + 23.0) - 0.5, hash13(c + 29.0) - 0.5, hash13(c + 31.0) - 0.5)));
        let u = dot(off, axis);
        let v = length(off - axis * u);
        let size = 0.055 + 0.22 * pow(hash13(c + 41.0), 5.0);
        let tilt = 0.28 + 0.72 * hash13(c + 43.0);
        let r2 = sq(u / size) + sq(v / (size * tilt));
        let col = mix(vec3f(1.0, 0.72, 0.45), vec3f(0.55, 0.72, 1.15), hash13(c + 47.0));
        L += col * (exp(-r2 * 2.2) + 0.9 * exp(-r2 * 14.0)) * (0.15 + 1.2 * pow(hash13(c + 53.0), 3.0));
      }
    }
  }
  return L;
}

@compute @workgroup_size(8, 8)
fn space(@builtin(global_invocation_id) id: vec3u) {
  let W = u32(U.res.x); let H = u32(U.res.y);
  if (id.x >= W || id.y >= H) { return; }
  let uv = (vec2f(id.xy) + 0.5 + U.jitter.xy) * U.res.zw;
  let ndc = vec2f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  let rd = normalize(U.camFwd.xyz + U.camRight.xyz * ndc.x * U.camRight.w + U.camUp.xyz * ndc.y * U.camUp.w);
  let ign = fract(52.9829189 * fract(dot(vec2f(id.xy) + 5.588238 * (U.jitter.z + U.camSite.w * 7.0 % 64.0), vec2f(0.06711056, 0.00583715))));
  var L = vec3f(0.0);
  var T = 1.0;
  if (C.flags.w > 0.5) {
    let n = nebula(U.neb.xyz, rd, 1.0e9, ign, U.extra.y, 90);
    L += n.rgb * U.extra.x;
    T = n.a;
  }
  // the collapse shrinks and twists all of space toward the focus
  var view = rd;
  var scale = 1.0;
  if (C.coll.x < 1.0) {
    scale = max(C.coll.x, 1.0e-4);
    view = rotAxis(rd, U.camFwd.xyz, -C.coll.y);
  }
  if (C.flags.x > 0.5) {
    let o = C.camGal.xyz;
    let fg = o + vec3f(dot(C.ax.xyz, C.focus.xyz), dot(C.ay.xyz, C.focus.xyz), dot(C.az.xyz, C.focus.xyz));
    let oo = select(fg + (o - fg) / scale, o, scale >= 1.0);
    let d = vec3f(dot(C.ax.xyz, view), dot(C.ay.xyz, view), dot(C.az.xyz, view));
    L += T * galaxyVol(oo, d, ign) * C.az.w * C.misc.z;
  }
  if (C.flags.z > 0.5) { L += T * webVol(C.webCam.xyz / scale, view, ign) * C.misc.y * C.misc.z * (1.0 + 2.6 * smoothstep(41.6, 42.3, C.coll.w) * (1.0 - 0.6 * smoothstep(42.7, 43.4, C.coll.w))); }
  let deep = smoothstep(35.6, 37.4, C.coll.w) * (1.0 - smoothstep(40.9, 41.7, C.coll.w));
  if (deep > 0.0) { L += (farGalaxies(rd, 34.0, 0.0) * 0.16 + farGalaxies(rd, 90.0, 17.0) * 0.09) * deep * U.extra.z; }
  textureStore(outBg, id.xy, vec4f(L, T));
}
