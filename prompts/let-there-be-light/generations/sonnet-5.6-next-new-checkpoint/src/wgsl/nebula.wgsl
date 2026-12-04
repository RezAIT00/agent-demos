// ---------------------------------------------------------------- the supernova remnant, in units of its shock radius
// Homologous expansion: the same filaments scale with the radius, as real remnants do.
fn nb(p: vec3f) -> vec4f { return textureSampleLevel(tNeb, sRep, p, 0.0); }

// The gas of the remnant at one point (the body of the loop below, one sample), for the detonation in blast.wgsl:
// there the young blast turns into this gas parcel by parcel as it cools. em includes the weighting that
// nebula() applies, so that a march using this and nebula() itself show the same remnant.
struct NebGas { em: vec3f, sig: f32 }
fn nebulaGas(p: vec3f, r: f32, t: f32, within: f32, heat: f32) -> NebGas {
  if (r > 1.30) { return NebGas(vec3f(0.0), 0.0); }
  let dir = p / max(r, 1e-4);
  let lobe = nb(dir * 0.52 + 0.21);
  let pole = pow(abs(dot(dir, vec3f(0.62, 0.74, -0.26))), 5.0);
  let Rs = 0.84 + (lobe.a - 0.5) * 0.70 + (lobe.r - 0.5) * 0.30 + 0.30 * pole;
  if (r > Rs + 0.12) {
    let w = nb(p * 0.62 + 0.71);
    let wf = pow(max(0.0, 1.0 - abs(nb((p + (w.rgb - 0.5) * 0.9) * 0.93 + 0.2).r - 0.5) * 9.0), 4.0);
    let fade = smoothstep(1.30, 0.92, r) * (1.0 - heat) * (1.0 - within);
    return NebGas((vec3f(0.80, 0.09, 0.16) * wf * 0.9 + vec3f(0.03, 0.17, 0.30) * (0.05 + 0.28 * smoothstep(0.48, 0.70, w.a))) * fade, 0.0);
  }
  let warp = nb(p * 0.37 + 0.13).rgb - 0.5;
  let q = p + warp * 0.62;
  let n1 = nb(q * 0.56).r;
  let n2 = nb(q * 1.37 + 0.37).g;
  let n3 = nb(q * 3.6 + 0.11).b;
  let f1 = pow(max(0.0, 1.0 - abs(n1 - 0.5) * 7.0), 3.0);
  let f2 = pow(max(0.0, 1.0 - abs(n2 - 0.5) * 8.0), 3.0);
  let shell = exp(-sq((r - Rs) / 0.065));
  let inner = smoothstep(Rs + 0.02, Rs - 0.28, r) * smoothstep(0.08, 0.42, r);
  let nf = nb(dir * 2.3 + vec3f(r * 0.55) + warp * 0.35).g;
  let fin = pow(max(0.0, 1.0 - abs(nf - 0.5) * 9.0), 3.0) * smoothstep(Rs - 0.34, Rs - 0.05, r) * smoothstep(Rs + 0.05, Rs - 0.01, r);
  var em = vec3f(1.0, 0.13, 0.17) * (shell * (f1 * 4.6 + f2 * 1.8 + 0.10) + fin * 4.0);
  em += vec3f(0.06, 0.74, 0.80) * inner * (f1 * 2.4 + f2 * 1.7 + 0.04) * (1.35 - r) * 1.9 * (1.0 - 0.72 * within);
  em += within * shell * (vec3f(0.10, 0.80, 0.85) * f1 * f1 * 4.0 + vec3f(1.0, 0.20, 0.22) * f2 * f2 * 3.0 + vec3f(1.0, 0.62, 0.12) * pow(f1 * f2, 0.7) * 8.0);
  em += vec3f(1.0, 0.56, 0.08) * (shell * 0.7 + inner * 0.5 + fin) * (f2 * 4.0 + f1 * f2 * 8.0) * smoothstep(0.40, 0.60, lobe.g);
  em += vec3f(0.30, 0.50, 1.0) * exp(-r * r * 22.0) * (0.15 + 1.6 * f2);
  if (within > 0.0) {
    let reg = smoothstep(0.455, 0.555, nb(p * 0.83 + 0.9).r);
    let n5 = nb(q * 4.3 + 0.2).g;
    let f3 = pow(max(0.0, 1.0 - abs(n5 - 0.5) * 6.0), 4.0);
    let hue = mix(vec3f(0.02, 0.62, 1.0), vec3f(1.0, 0.05, 0.17), reg);
    let threads = f1 * f1 * f1 * 9.0 + f2 * f2 * f2 * 5.0 + f3 * f3 * 5.5;
    var inside = hue * threads * (shell * 2.2 + inner * 0.8 + fin * 1.6);
    inside += vec3f(1.0, 0.58, 0.06) * (f1 * f3 * 22.0 + fin * f3 * 8.0) * (shell + inner * 0.5) * smoothstep(0.38, 0.62, lobe.g);
    inside += vec3f(0.015, 0.025, 0.11) * (inner + shell * 0.4);
    em = mix(em, inside, within);
  }
  let n4 = nb(q * 11.0 + 0.7).r;
  em *= (0.30 + 1.45 * smoothstep(0.30, 0.72, n3)) * (0.45 + 1.1 * smoothstep(0.36, 0.64, n4));
  if (heat > 0.0) {
    let rim = exp(-sq((r - Rs - 0.02) / 0.028));
    let web = f1 * f1;
    let young = vec3f(0.30, 0.56, 1.0) * rim * (0.25 + 7.0 * web) + vec3f(1.0, 0.42, 0.10) * (fin * 9.0 + shell * f2 * 2.4)
      + vec3f(1.0, 0.16, 0.30) * shell * f1 * 1.4 + vec3f(1.0, 0.86, 0.62) * (exp(-r * r * 30.0) * 1.2 + inner * web * f2 * 3.0);
    em = mix(em, young * (0.15 + 1.9 * smoothstep(0.34, 0.70, n3)), heat);
  }
  let nd = nb(q * 1.05 + 0.5).r * 0.72 + nb(q * 2.9 + 0.8).g * 0.28;
  let dust = smoothstep(0.525, 0.60, nd) * smoothstep(1.12 + within * 0.2, 0.78 + within * 0.4, r) * smoothstep(0.12, 0.40, r) * (1.0 - heat);
  em = em * (1.0 - 0.7 * dust) + vec3f(0.20, 0.075, 0.035) * dust * smoothstep(0.95, 0.25, r) * smoothstep(0.58, 0.68, n3);
  let sigma = dust * (20.0 + 26.0 * within) + (shell * f1 + f2 * inner) * 1.1;
  let near = mix(1.0, smoothstep(0.0, 0.28, t), within);
  return NebGas(em * (1.0 + 0.55 * within) * near, sigma * near);
}

// rgb = emitted light, a = transmittance. heat = 1 just after the explosion, 0 once the gas has cooled into its line colours
fn nebula(ro: vec3f, rd: vec3f, tMax: f32, jitter: f32, heat: f32, N: i32) -> vec4f {
  let h = raySphere(ro, rd, 1.30);
  if (h.y < h.x || h.y <= 0.0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let t0 = max(h.x, 0.0);
  let t1 = min(h.y, tMax);
  if (t1 <= t0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let dt = (t1 - t0) / f32(N);
  var L = vec3f(0.0);
  var T = 1.0;
  // seen from inside, the diffuse interior would average into mush: let the thin filaments carry the picture
  let within = smoothstep(1.45, 0.70, length(ro));
  for (var i = 0; i < N; i++) {
    let t = t0 + (f32(i) + jitter) * dt;
    let p = ro + rd * t;
    let r = length(p);
    let dir = p / max(r, 1e-4);
    let lobe = nb(dir * 0.52 + 0.21);
    // two lobes blown out along the old star's axis: not a ball
    let pole = pow(abs(dot(dir, vec3f(0.62, 0.74, -0.26))), 5.0);
    let Rs = 0.84 + (lobe.a - 0.5) * 0.70 + (lobe.r - 0.5) * 0.30 + 0.30 * pole;
    if (r > Rs + 0.12) {
      // the faint outer halo: thin wisps of what the star threw off long before it died
      let w = nb(p * 0.62 + 0.71);
      let wf = pow(max(0.0, 1.0 - abs(nb((p + (w.rgb - 0.5) * 0.9) * 0.93 + 0.2).r - 0.5) * 9.0), 4.0);
      let fade = smoothstep(1.30, 0.92, r) * (1.0 - heat) * (1.0 - within);
      L += T * (vec3f(0.80, 0.09, 0.16) * wf * 0.9 + vec3f(0.03, 0.17, 0.30) * (0.05 + 0.28 * smoothstep(0.48, 0.70, w.a))) * fade * dt;
      continue;
    }
    let warp = nb(p * 0.37 + 0.13).rgb - 0.5;
    let q = p + warp * 0.62;
    let n1 = nb(q * 0.56).r;
    let n2 = nb(q * 1.37 + 0.37).g;
    let n3 = nb(q * 3.6 + 0.11).b;
    let f1 = pow(max(0.0, 1.0 - abs(n1 - 0.5) * 7.0), 3.0);
    let f2 = pow(max(0.0, 1.0 - abs(n2 - 0.5) * 8.0), 3.0);
    let shell = exp(-sq((r - Rs) / 0.065));
    let inner = smoothstep(Rs + 0.02, Rs - 0.28, r) * smoothstep(0.08, 0.42, r);
    // Rayleigh-Taylor fingers: radial spikes hanging inward from the shock
    let nf = nb(dir * 2.3 + vec3f(r * 0.55) + warp * 0.35).g;
    let fin = pow(max(0.0, 1.0 - abs(nf - 0.5) * 9.0), 3.0) * smoothstep(Rs - 0.34, Rs - 0.05, r) * smoothstep(Rs + 0.05, Rs - 0.01, r);
    // hydrogen red outside, doubly ionised oxygen teal inside, sulfur gold where they meet
    var em = vec3f(1.0, 0.13, 0.17) * (shell * (f1 * 4.6 + f2 * 1.8 + 0.10) + fin * 4.0);
    em += vec3f(0.06, 0.74, 0.80) * inner * (f1 * 2.4 + f2 * 1.7 + 0.04) * (1.35 - r) * 1.9 * (1.0 - 0.72 * within);
    em += within * shell * (vec3f(0.10, 0.80, 0.85) * f1 * f1 * 4.0 + vec3f(1.0, 0.20, 0.22) * f2 * f2 * 3.0 + vec3f(1.0, 0.62, 0.12) * pow(f1 * f2, 0.7) * 8.0);
    em += vec3f(1.0, 0.56, 0.08) * (shell * 0.7 + inner * 0.5 + fin) * (f2 * 4.0 + f1 * f2 * 8.0) * smoothstep(0.40, 0.60, lobe.g);
    em += vec3f(0.30, 0.50, 1.0) * exp(-r * r * 22.0) * (0.15 + 1.6 * f2);
    if (within > 0.0) {
      // from inside, summing every colour along a long ray gives brown: one gas per region, drawn as sharp threads
      let reg = smoothstep(0.455, 0.555, nb(p * 0.83 + 0.9).r);
      let n5 = nb(q * 4.3 + 0.2).g;
      let f3 = pow(max(0.0, 1.0 - abs(n5 - 0.5) * 6.0), 4.0);
      let hue = mix(vec3f(0.02, 0.62, 1.0), vec3f(1.0, 0.05, 0.17), reg);
      let threads = f1 * f1 * f1 * 9.0 + f2 * f2 * f2 * 5.0 + f3 * f3 * 5.5;
      var inside = hue * threads * (shell * 2.2 + inner * 0.8 + fin * 1.6);
      inside += vec3f(1.0, 0.58, 0.06) * (f1 * f3 * 22.0 + fin * f3 * 8.0) * (shell + inner * 0.5) * smoothstep(0.38, 0.62, lobe.g);
      inside += vec3f(0.015, 0.025, 0.11) * (inner + shell * 0.4);
      em = mix(em, inside, within);
    }
    let n4 = nb(q * 11.0 + 0.7).r;
    em *= (0.30 + 1.45 * smoothstep(0.30, 0.72, n3)) * (0.45 + 1.1 * smoothstep(0.36, 0.64, n4));
    if (heat > 0.0) {
      // freshly shocked gas: a thin blue-white front, golden fingers behind it, an almost empty interior
      let rim = exp(-sq((r - Rs - 0.02) / 0.028));
      let web = f1 * f1;
      let young = vec3f(0.30, 0.56, 1.0) * rim * (0.25 + 7.0 * web) + vec3f(1.0, 0.42, 0.10) * (fin * 9.0 + shell * f2 * 2.4)
        + vec3f(1.0, 0.16, 0.30) * shell * f1 * 1.4 + vec3f(1.0, 0.86, 0.62) * (exp(-r * r * 30.0) * 1.2 + inner * web * f2 * 3.0);
      em = mix(em, young * (0.15 + 1.9 * smoothstep(0.34, 0.70, n3)), heat);
    }
    // dark dust lanes and pillars, lit warmly from inside
    let nd = nb(q * 1.05 + 0.5).r * 0.72 + nb(q * 2.9 + 0.8).g * 0.28;
    let dust = smoothstep(0.525, 0.60, nd) * smoothstep(1.12 + within * 0.2, 0.78 + within * 0.4, r) * smoothstep(0.12, 0.40, r) * (1.0 - heat);
    em = em * (1.0 - 0.7 * dust) + vec3f(0.20, 0.075, 0.035) * dust * smoothstep(0.95, 0.25, r) * smoothstep(0.58, 0.68, n3);
    let sigma = dust * (20.0 + 26.0 * within) + (shell * f1 + f2 * inner) * 1.1;
    // gas right against the lens would be a flat fog: it thins to nothing as the camera meets it
    let near = mix(1.0, smoothstep(0.0, 0.28, t), within);
    L += T * em * dt * (1.0 + 0.55 * within) * near;
    T *= exp(-sigma * dt * near);
    if (T < 0.015) { break; }
  }
  return vec4f(L, T);
}
