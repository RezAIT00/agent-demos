// ---------------------------------------------------------------- the detonation: shock shell, ejecta, and the light they throw
// Space is measured in shock radii with the dead star at the origin (U.neb.xyz is the camera there).
// U.bnA = (seconds since the detonation, flash 0..1, finger growth 0..1, radius out to which the gas has become nebula)
// U.bnB = (shock skin, ejecta, core, light on the planet: rim and ringshine)   all in display units
// U.bnC = (sine of the angular radius of the source seen from the planet, how hard the shadows are,
//          where the front is cutting through the world, in planet radii, and how brightly)
const BL_W = 0.0075;                 // thickness of the shock skin
const BL_OUT = 1.13;                 // the shrapnel that has outrun the shock ends here

struct BlastOut { L: vec3f, T: f32 }
fn bneb(c: vec3f) -> vec4f { return textureSampleLevel(tNeb, sRep, c, 0.0); }
fn bwor(c: vec3f) -> vec4f { return textureSampleLevel(tNoise, sRep, c, 0.0); }

// the shock is almost a perfect sphere: only finely corrugated
fn frontRadius(dir: vec3f) -> f32 {
  return 1.0 + (bneb(dir * 0.62 + 0.31).a - 0.5) * 0.044 + (bneb(dir * 1.7 + 0.71).r - 0.5) * 0.012;
}

// One thin glowing skin of radius scale*frontRadius, thickness w. Analytic column, so that it stays razor sharp:
// face on it is 1, along the limb 1/sqrt(2w) from each side.
struct Skin { col: f32, dir: vec3f }
fn skinHit(ro: vec3f, rd: vec3f, tc: f32, b: f32, scale: f32, w: f32, side: f32, tMax: f32) -> Skin {
  var res: Skin; res.col = 0.0; res.dir = vec3f(0.0, 1.0, 0.0);
  var t = tc + side * sqrt(max(sq(scale) - b * b, 0.0));
  var Rf = scale * frontRadius(normalize(ro + rd * t));
  t = tc + side * sqrt(max(Rf * Rf - b * b, 0.0));
  if (t <= 0.0 || t > tMax) { return res; }
  let dir = normalize(ro + rd * t);
  Rf = scale * frontRadius(dir);
  let x = b / Rf;
  if (x < 1.0) { res.col = 1.0 / sqrt(1.0 - x * x + 2.0 * w); }
  else { res.col = exp(-sq((b - Rf) / w)) / sqrt(2.0 * w); }
  res.dir = dir;
  return res;
}

// Face on, Rayleigh-Taylor fingers are a honeycomb: bright walls between rising bubbles. x = F2 - F1, y = F1.
fn blCells(p: vec3f) -> vec2f {
  let i = floor(p);
  let f = p - i;
  var f1 = 8.0;
  var f2 = 8.0;
  for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let o = vec3f(f32(x), f32(y), f32(z));
    let d = o + hash33(i + o + 31.0) - f;
    let dd = dot(d, d);
    if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) { f2 = dd; }
  }}}
  return vec2f(sqrt(f2) - sqrt(f1), sqrt(f1));
}

// the incandescent front: blue-white leading skin, an orange one behind it, a deep red one behind that
fn shockSkins(ro: vec3f, rd: vec3f, tMax: f32) -> vec3f {
  let age = U.bnA.x;
  let tc = -dot(ro, rd);
  let b = length(ro + rd * tc);
  if (b > BL_OUT) { return vec3f(0.0); }
  var sum = vec3f(0.0);
  for (var k = 0; k < 2; k++) {
    let side = select(1.0, -1.0, k == 0);
    let a = skinHit(ro, rd, tc, b, 1.0, BL_W, side, tMax);
    if (a.col > 0.0) {
      let d = a.dir;
      let w = bneb(d * 1.2 + vec3f(0.0, age * 0.05, 0.0)).rgb - 0.5;
      let n1 = bneb(d * 1.1 + w * 0.35).g;
      let n2 = bneb(d * 2.3 + w * 0.5 + 0.37).b;
      let net = pow(max(0.0, 1.0 - abs(n1 - 0.5) * 7.0), 4.0) + 0.7 * pow(max(0.0, 1.0 - abs(n2 - 0.5) * 7.5), 4.0);
      let knot = pow(bwor(d * 2.4 + w * 0.25).a * 1.22, 9.0);
      // unbroken at the limb, a lace of filaments across the face
      let face = smoothstep(3.0, 8.0, a.col);
      // the wall behind is seen through everything and counts for less
      let nearSide = select(0.35, 1.0, k == 0 || length(ro) < 1.0);
      sum += (vec3f(0.20, 0.45, 1.0) * (0.001 + 0.06 * net * nearSide + 0.18 * face) + vec3f(0.80, 0.92, 1.0) * (0.08 * knot * (0.03 * nearSide + face) + 0.10 * face * (0.45 + net))) * a.col;
    }
    let m = skinHit(ro, rd, tc, b, 0.968, 0.012, side, tMax);
    if (m.col > 0.0) {
      let d = m.dir;
      let w = bneb(d * 1.6 + 0.5).rgb - 0.5;
      let n1 = bneb(d * 1.7 + w * 0.5 + vec3f(age * 0.04)).r;
      let net = pow(max(0.0, 1.0 - abs(n1 - 0.5) * 6.0), 3.0);
      let tear = 0.15 + 2.1 * sq(max(0.0, 1.0 - abs(bneb(d * 8.9 + w * 2.2 + 0.61).r - 0.5) * 4.5));
      sum += vec3f(1.0, 0.32, 0.040) * (0.002 + 0.22 * net * mix(0.22 * tear, 1.0, smoothstep(1.4, 3.0, m.col))) * m.col;
    }
    let h = skinHit(ro, rd, tc, b, 0.950, 0.016, side, tMax);
    if (h.col > 0.0) {
      let d = h.dir;
      let w = bneb(d * 1.15 + vec3f(0.31, age * 0.03, 0.9)).rgb - 0.5;
      let c = blCells(d * 4.3 + w * 1.15);
      let wall = exp(-sq(c.x / (0.035 + 0.12 * smoothstep(0.40, 0.70, bneb(d * 2.9 + 0.13).g)))) + 0.22 * exp(-c.x / 0.20);
      let node = sq(wall) * smoothstep(0.60, 0.92, c.y);
      let patchy = 0.04 + 1.9 * sq(smoothstep(0.37, 0.65, bneb(d * 0.75 + w * 0.2 + 0.41).a));
      let fine = bneb(d * 7.3 + w * 1.9 + 0.23).r;
      let crackle = 0.20 + 2.2 * sq(max(0.0, 1.0 - abs(fine - 0.5) * 5.0)) + 0.5 * smoothstep(0.5, 0.7, bneb(d * 19.0 + w * 2.4).g);
      sum += (vec3f(1.0, 0.27, 0.022) * wall * 0.60 + vec3f(1.0, 0.60, 0.18) * node * 1.45 + vec3f(0.55, 0.012, 0.015) * smoothstep(0.75, 0.25, c.y) * 0.010)
        * patchy * crackle * min(h.col, 2.6) * select(0.30, 1.0, k == 0 || length(ro) < 1.0);
    }
    let r = skinHit(ro, rd, tc, b, 0.930, 0.022, side, tMax);
    if (r.col > 0.0) {
      let n1 = bneb(r.dir * 2.1 + 0.2).g;
      sum += vec3f(0.80, 0.025, 0.012) * (0.003 + 0.12 * smoothstep(0.50, 0.68, n1) * (0.25 + 0.75 * smoothstep(1.4, 3.0, r.col))) * r.col;
    }
  }
  // the leading edge itself: a hair of white heat on the limb
  if (length(ro) > 1.0 && tc > 0.0 && tc < tMax) {
    let d = normalize(ro + rd * tc);
    let Rf = frontRadius(d);
    let hair = exp(-sq((b - Rf + 0.001) / 0.0022));
    sum += vec3f(0.72, 0.86, 1.0) * hair * (4.0 + 6.0 * bneb(d * 3.3 + age * 0.1).g);
    sum += vec3f(0.22, 0.45, 1.0) * exp(-max(b - Rf, 0.0) / 0.012) * step(Rf, b) * 0.35;
  }
  return sum * U.bnB.x * (1.0 - 0.65 * exp(-sq((length(ro) - 1.0) / 0.055)));
}

// the gas behind the front: Rayleigh-Taylor fingers with mushroom caps, knotted ejecta, shrapnel ahead of it
struct Gas { em: vec3f, sig: f32 }
fn youngGas(p: vec3f, r: f32, rd: vec3f) -> Gas {
  var res: Gas; res.em = vec3f(0.0); res.sig = 0.0;
  let age = U.bnA.x;
  let grow = U.bnA.z;
  let dir = p / max(r, 1e-4);
  let w = bneb(p * 0.57 + vec3f(0.13, age * 0.035, 0.51)).rgb - 0.5;
  // a thin shell is brightest where the line of sight runs along it: the limb blazes, the face is a lace over dark
  let edge = mix(0.14, 1.0, sq(1.0 - abs(dot(dir, rd))));
  // great plumes and great holes: the blast is never even
  let plume = 0.06 + 2.8 * sq(smoothstep(0.38, 0.66, bneb(dir * 0.55 + w * 0.35 + 0.77).a));
  if (r > 0.66) {
    // fingers are cells on the sphere of directions, so they stand radially; turbulence bends them
    let dw = dir + w * (0.09 + 0.55 * max(0.0, 0.97 - r));
    let c1 = bwor(dw * 0.58 + 0.17).a;
    let c2 = bwor(dw * 1.45 + vec3f(0.63, r * 0.30, 0.21)).a;
    let tall = bneb(dir * 1.35 + 0.2).g;
    let htip = 0.925 + (tall - 0.5) * 0.17 + (c2 - 0.45) * 0.060;
    let len = mix(0.040, 0.27, grow);
    let rise = (r - (htip - len)) / len;                 // 0 at the root, 1 at the tip
    let up = clamp(rise, 0.0, 1.0);
    let cell = c1 * 0.74 + c2 * 0.38;
    // stems thin out toward their roots; caps curl over wider than the stem
    let stem = smoothstep(0.62 + 0.14 * (1.0 - up), 0.74 + 0.12 * (1.0 - up), cell)
      * smoothstep(0.0, 0.25, rise) * smoothstep(htip + 0.004, htip - 0.010, r);
    let cap = smoothstep(0.55, 0.68, cell) * exp(-sq((r - htip) / 0.010));
    let curl = smoothstep(0.47, 0.55, cell) * (1.0 - smoothstep(0.57, 0.66, cell)) * exp(-sq((r - htip + 0.026) / 0.011));
    res.em += (mix(vec3f(0.80, 0.040, 0.010), vec3f(1.0, 0.27, 0.018), up * up) * stem * (1.0 + 4.0 * up * up)
      + vec3f(1.0, 0.40, 0.045) * cap * 8.0 + vec3f(1.0, 0.14, 0.012) * curl * 5.0) * edge * plume
      + vec3f(1.0, 0.66, 0.22) * sq(cap) * smoothstep(0.55, 0.80, c2) * 16.0 * min(plume, 1.6);
    res.sig += stem * 9.0 + cap * 22.0 + curl * 6.0;
    // the lace of shocked gas just behind the front
    let n = bneb((p + w * 0.45) * 0.62 + 0.4).a;
    let ridge = max(0.0, 1.0 - abs(n - 0.5) * 9.0);
    res.em += vec3f(1.0, 0.30, 0.035) * exp(-sq((r - 0.962) / 0.016)) * (0.01 + 2.2 * sq(sq(ridge))) * (0.3 + 0.7 * edge) * plume;
    // shrapnel: clumps that have outrun the shock, each drawing a thin tail back to it
    if (r > 0.94) {
      let bc = bwor(dir * 2.3 + 0.41 + w * 0.015).a;
      let reach = 1.00 + 0.115 * smoothstep(0.44, 0.66, tall) * grow;
      let jet = smoothstep(0.775, 0.835, bc);
      let tail = smoothstep(0.94, reach, r) * smoothstep(reach + 0.006, reach - 0.004, r);
      res.em += (vec3f(1.0, 0.42, 0.075) * 34.0 * sq(tail) + vec3f(1.0, 0.78, 0.50) * 30.0 * exp(-sq((r - reach) / 0.006))) * jet * jet * smoothstep(1.003, 1.025, reach);
    }
  }
  if (r < 0.88) {
    // inner ejecta: a knotted web of glowing threads over near black
    let q = p + w * 0.85;
    let n2 = bneb(q * 0.66 + 0.9).g;
    let n3 = bneb(q * 1.55 + 0.1).b;
    let f = max(0.0, 1.0 - abs(n2 - 0.5) * 9.0);
    let f2 = max(0.0, 1.0 - abs(n3 - 0.5) * 8.0);
    let web = sq(sq(f)) * (0.20 + 2.4 * f2 * f2);
    let fill = smoothstep(0.88, 0.66, r) * smoothstep(0.05, 0.22, r);
    res.em += (vec3f(0.55, 0.012, 0.012) * web * 1.5 + vec3f(1.0, 0.24, 0.020) * web * sq(f2) * 2.6 + vec3f(1.0, 0.72, 0.34) * pow(f * f2, 7.0) * 16.0) * fill * plume;
    res.em += vec3f(0.07, 0.002, 0.004) * sq(f) * fill;
    res.sig += web * fill * 2.2;
    // streaks flung straight out of the centre
    let ray = smoothstep(0.70, 0.84, bwor(dir * 3.7 + 0.29).a);
    res.em += vec3f(1.0, 0.45, 0.14) * ray * ray * smoothstep(0.06, 0.25, r) * smoothstep(0.88, 0.40, r) * (0.15 + 3.0 * exp(-age * 2.6));
  }
  // what is left of the core: small, white, fading
  res.em += vec3f(0.70, 0.82, 1.0) * (exp(-r * r / 0.0011) * 110.0 + exp(-r * r / 0.010) * 1.1) * U.bnB.z;
  return res;
}

// The fingers in profile. Along the limb a line of sight crosses dozens of them and they average to mush, so the
// silhouette is drawn from one slice: the plane through the dead star square to the view. There the dense layer
// and the Rayleigh-Taylor fingers standing on it are one connected body: pinched stems under curled umbrella caps,
// hot along their whole contour, where the two gases shear.
fn blSmin(a: f32, b: f32, k: f32) -> f32 {
  let h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
fn forest(angle: f32, r: f32, N: f32, seed: f32, size: f32, grow: f32, base: f32) -> vec2f {
  let x = angle * N / TAU;
  let i0 = floor(x);
  var d = r - base;                    // signed distance to the dense gas
  var lum_ = 0.8;
  for (var k = -2; k <= 2; k++) {
    let i = i0 + f32(k);
    let id = i - N * floor(i / N);
    let h = vec3f(hash11(id * 1.731 + seed), hash11(id * 3.117 + seed + 5.0), hash11(id * 5.393 + seed + 11.0));
    let g = hash11(id * 7.177 + seed + 23.0);
    if (g < 0.14) { continue; }                        // gaps: nothing even about it
    let tip = base + (0.025 + 0.135 * h.y * h.y + 0.020 * g) * (0.22 + 0.78 * grow);
    let wc = size * (0.55 + 0.90 * h.z) * (0.50 + 0.50 * grow);
    let s = clamp((r - base) / max(tip - base, 1e-3), 0.0, 1.0);
    let u = (x - i - 0.5 - (h.x - 0.5) * 0.8) * TAU / N * r + (h.z - 0.5) * 0.45 * (tip - r) + sin(r * 150.0 + h.x * 31.0) * 0.0028 * (1.0 - s);
    if (abs(u) > wc * 2.2 || r > tip + wc * 1.4) { continue; }
    let q = u / wc;
    let ds = max(abs(u) - wc * mix(0.80, 0.27, smoothstep(0.0, 0.65, s)), r - tip);
    // a dome above, curled lips hanging below
    let de = (length(vec2f(q, (r - tip) / (0.82 * wc))) - 1.0) * 0.82 * wc;
    let dc = max(de, tip - wc * (0.08 + 0.70 * min(q * q, 1.0)) - r);
    let di = blSmin(ds, dc, 0.30 * wc);
    if (di < d + 0.006) { lum_ = 0.45 + 1.15 * h.x; }
    d = blSmin(d, di, 0.010);
  }
  return vec2f(d, lum_);
}
fn fingerColour(f: vec2f, r: f32, base: f32, grain: f32) -> vec4f {
  let d = f.x;
  let fill = smoothstep(0.0028, -0.0028, d);
  let rim = exp(-sq(d / 0.0042));
  let halo = exp(-max(d, 0.0) / 0.014) * (1.0 - fill);
  let deep = smoothstep(base - 0.10, base + 0.004, r);        // fades into the hollow below the layer
  let up = smoothstep(base - 0.012, base + 0.150, r);
  let body = mix(vec3f(0.40, 0.012, 0.006), vec3f(1.0, 0.19, 0.012), up) * (0.22 + 0.75 * up * up) * grain;
  let edge = mix(vec3f(1.0, 0.10, 0.010), vec3f(1.0, 0.56, 0.12), up) * (0.35 + 2.1 * up * up) + vec3f(1.0, 0.90, 0.70) * pow(up, 5.0) * 2.2;
  let col = (body * fill + edge * rim * (0.55 + 0.45 * grain) + vec3f(0.85, 0.06, 0.012) * halo * 0.16) * f.y * deep;
  return vec4f(col, max(fill, rim) * deep);
}
fn limbFingers(ro: vec3f, rd: vec3f, tMax: f32) -> vec4f {
  let tc = -dot(ro, rd);
  if (tc <= 0.0 || tc > tMax) { return vec4f(0.0); }
  let pc = ro + rd * tc;
  let b = length(pc);
  if (b < 0.64 || b > 1.025) { return vec4f(0.0); }
  let outside = smoothstep(1.02, 1.35, length(ro));
  if (outside <= 0.0) { return vec4f(0.0); }
  let age = U.bnA.x;
  let grow = max(U.bnA.z, smoothstep(0.02, 0.62, age) * 0.85);
  // angle round the silhouette, measured from a fixed axis so that it does not crawl with the camera
  let axis = normalize(-ro);
  let e1 = normalize(cross(axis, vec3f(0.21, 0.93, 0.30)));
  let e2 = cross(axis, e1);
  let ang = atan2(dot(pc, e2), dot(pc, e1));
  // turbulence bends and frays them
  let w = bneb(pc * 2.3 + vec3f(0.0, age * 0.04, 0.37)).rgb - 0.5;
  let w2 = bneb(pc * 8.0 + 0.19).rgb - 0.5;
  let aa = ang + w.x * 0.050 + w2.y * 0.020;
  let rr = b + w.y * 0.014 + w2.x * 0.015;
  let base = 0.818 + (bneb(pc * 0.9 + 0.57).g - 0.5) * 0.10;
  let grain = 0.25 + 1.6 * smoothstep(0.36, 0.66, bneb(pc * 11.0 + 0.7).r);
  let big = fingerColour(forest(aa, rr, 58.0, 3.1, 0.027, grow, base), rr, base, grain);
  let small = fingerColour(forest(aa + w.z * 0.03, rr, 137.0, 57.7, 0.011, grow, base + 0.014), rr, base + 0.014, grain);
  let col = big.rgb + small.rgb * 0.55 * (1.0 - big.a);
  let cover = max(big.a, 0.7 * small.a);
  let weight = smoothstep(0.66, 0.80, b) * smoothstep(1.025, 1.005, b) * outside;
  // what is behind the slice is dimmed so that the shapes stand clear of it
  return vec4f(col * weight * 1.9, weight * (0.55 + 0.40 * cover));
}

// march the young blast; inside radius U.bnA.w the same gas has already cooled into the nebula
fn blastMarch(ro: vec3f, rd: vec3f, tMax: f32, jitter: f32) -> BlastOut {
  var res: BlastOut; res.L = vec3f(0.0); res.T = 1.0;
  let wave = U.bnA.w;
  let outer = select(BL_OUT, 1.30, wave > 0.0);
  let h = raySphere(ro, rd, outer);
  if (h.y < h.x || h.y <= 0.0) { return res; }
  let t0 = max(h.x, 0.0);
  let t1 = min(h.y, tMax);
  if (t1 <= t0) { return res; }
  let scale = U.extra.z;
  let flash = U.bnA.y;
  let within = smoothstep(1.45, 0.70, length(ro));
  // three stretches: the near wall finely, the hollow coarsely, the far wall again
  var e = vec4f(t0, t1, t1, t1);
  var n = vec3i(60, 0, 0);
  let inr = raySphere(ro, rd, 0.74);
  if (inr.y > inr.x && inr.y > t0 && inr.x < t1) {
    e = vec4f(t0, clamp(inr.x, t0, t1), clamp(inr.y, t0, t1), t1);
    n = vec3i(30, 20, 18);
  }
  var young = vec3f(0.0);
  var old = vec3f(0.0);
  var T = 1.0;
  var T_old = 1.0;
  for (var s = 0; s < 3; s++) {
    let a = e[s]; let b = e[s + 1];
    let N = n[s];
    if (N == 0 || b - a <= 0.0) { continue; }
    let dt = (b - a) / f32(N);
    for (var i = 0; i < N; i++) {
      let t = a + (f32(i) + jitter) * dt;
      let p = ro + rd * t;
      let r = length(p);
      if (r > outer) { continue; }
      // how much of this parcel has cooled: a ragged boundary that runs outward
      var cool = 0.0;
      if (wave > 0.0) { cool = smoothstep(-0.09, 0.09, wave - r - (bneb(p * 1.7 + 0.33).a - 0.5) * 0.5); }
      var em = vec3f(0.0);
      var sig = 0.0;
      if (cool < 1.0 && r < BL_OUT) {
        let g = youngGas(p, r, rd);
        // seen from inside, the wall right against the lens would be a fog
        let near = mix(1.0, smoothstep(0.0, 0.22, t), within);
        // (outside the flash the volume stays thin and dark, so that the filaments of the shell stand out of it)
        em = g.em * U.bnB.y * (1.0 - cool) * near * mix(0.40, 1.0, smoothstep(0.0, 0.45, flash));
        sig = g.sig * (1.0 - cool) * near;
      }
      if (cool > 0.0) {
        // already weighted the way nebula() weights it
        let g = nebulaGas(p, r, t, within, U.extra.y);
        old += T * g.em * dt * cool;
        sig += g.sig * cool;
      }
      young += T * em * dt * select(1.0, 0.55, s == 2);
      T *= exp(-sig * dt);
    }
    if (T < 0.015) { break; }
  }
  // contrast: what is bright burns, what lies between falls dark
  young *= mix(1.0, clamp(pow(lum(young) / 0.26, 0.42), 0.30, 1.30), 1.0 - smoothstep(0.0, 0.5, wave));
  // the first instant is white hot all through
  if (flash > 0.0) { young = mix(young, vec3f(lum(young)) * vec3f(1.0, 0.97, 0.92), 0.75 * flash) * (1.0 + 9.0 * sq(flash)); }
  let skin = shockSkins(ro, rd, tMax) * (1.0 + 3.0 * flash) * (1.0 - smoothstep(0.35, 1.05, wave));
  if (wave <= 0.0) {
    let f = limbFingers(ro, rd, tMax);
    young = young * (1.0 - 0.80 * f.a) + f.rgb * U.bnB.y * (1.0 + 4.0 * flash);
  }
  res.L = (young + skin) * scale + old * U.extra.x;
  res.T = T;
  // the fireball: for the first tenth of a second the whole ball is one blinding surface
  if (flash > 0.001) {
    let tc = -dot(ro, rd);
    let off = length(ro + rd * tc);
    if (tc > 0.0) {
      let body = smoothstep(1.02, 0.55, off);
      let tex = 0.45 + 1.1 * bneb(normalize(ro + rd * max(0.0, tc - sqrt(max(0.0, 1.0 - off * off)))) * 1.9).r;
      res.L += (vec3f(0.82, 0.90, 1.0) * body * tex * 7.0 * flash * flash + vec3f(0.55, 0.70, 1.0) * exp(-sq(off / 0.9)) * 1.2 * flash) * scale;
    }
  }
  return res;
}

// everything the sky behind the world shows of the explosion
fn blastView(rd: vec3f, tMax: f32, jitter: f32) -> BlastOut {
  if (U.bnA.w >= 1.65) {
    let n = nebula(U.neb.xyz, rd, tMax, jitter, U.extra.y, 72);
    return BlastOut(n.rgb * U.extra.x, n.a);
  }
  return blastMarch(U.neb.xyz, rd, tMax, jitter);
}

// ---------------------------------------------------------------- the light it throws on the planet
// atmosphere catching the light all around the limb, brightest on the side that faces the blast
fn blastRim(ro: vec3f, rd: vec3f, toStar: vec3f) -> vec3f {
  let tc = -dot(ro, rd);
  if (tc <= 0.0) { return vec3f(0.0); }
  let pc = ro + rd * tc;
  let b = length(pc);
  let alt = b - RP;
  if (alt < -90000.0 || alt > 700000.0) { return vec3f(0.0); }
  let facing = dot(pc / b, toStar);
  let lit = 0.045 + pow(smoothstep(-0.75, 0.80, facing), 2.0);
  let thin = exp(-max(alt, 0.0) / 42000.0) * smoothstep(-90000.0, 0.0, alt);
  let haze = exp(-max(alt, 0.0) / 190000.0) * 0.10 * smoothstep(-20000.0, 30000.0, alt);
  return U.sunCol.rgb * mix(vec3f(0.55, 0.75, 1.25), vec3f(1.25, 0.80, 0.55), smoothstep(0.2, 0.9, facing)) * (thin + haze) * lit;
}
// light off the blazing rings onto the night side
fn blastRingshine(dir: vec3f, toStar: vec3f, trans: f32) -> vec3f {
  let night = smoothstep(0.30, -0.12, dot(dir, toStar));
  if (night <= 0.0) { return vec3f(0.0); }
  let lat = dot(dir, U.orbitN.xyz);
  // the sheet below the horizon of the equator lights nothing; the middle latitudes see most of it
  let see = smoothstep(0.01, 0.30, abs(lat)) * (1.0 - 0.55 * abs(lat));
  let side = 0.30 + 0.70 * smoothstep(-0.95, 0.45, dot(dir, toStar));
  let n1 = textureSampleLevel(tNoise, sRep, dir * 0.93 + 0.13, 0.0).g;
  let n2 = textureSampleLevel(tNoise, sRep, dir * 3.7 + 0.71, 0.0).g;
  let land = smoothstep(0.545, 0.556, n1 * 0.65 + n2 * 0.25 + 0.05);
  let albedo = mix(0.30, 1.0, land) * (0.55 + 0.9 * n2);
  let cloud = (1.0 - trans) * 1.5;
  return U.sunCol.rgb * vec3f(1.0, 0.80, 0.58) * (albedo * trans + cloud) * see * side * night;
}

// where the front cuts something solid it is a racing line of white fire with a burning wake behind it
// d = distance still to run, in planet radii (negative: already passed); width of the line, length of the wake
fn blastCut(d: f32, width: f32, wake: f32, rough: f32) -> vec3f {
  let edge = exp(-sq(d / width));
  let after = smoothstep(width, -width, d) * exp(min(d, 0.0) / wake);
  return vec3f(0.62, 0.80, 1.0) * edge * 2.6 + mix(vec3f(0.85, 0.10, 0.012), vec3f(1.0, 0.55, 0.12), after) * after * (0.25 + 1.5 * rough);
}
