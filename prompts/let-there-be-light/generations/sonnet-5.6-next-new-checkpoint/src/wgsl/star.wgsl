// ---------------------------------------------------------------- the sun before it is rewritten
fn sunDisc(rd: vec3f) -> vec3f {
  let c = dot(rd, U.sun.xyz);
  let ang = acos(clamp(c, -1.0, 1.0));
  let R = U.sunCol.w;
  var col = vec3f(0.0);
  if (ang < R) { let mu = sqrt(max(0.0, 1.0 - sq(ang / R))); col = U.sunCol.rgb * (900.0) * (0.4 + 0.6 * mu); }
  return col;
}
struct StarHit { hit: bool, t: f32, col: vec3f }
fn hitStar(rd: vec3f) -> StarHit {
  var res: StarHit; res.hit = false; res.t = FAR; res.col = vec3f(0.0);
  let c = U.star.xyz;
  let R = U.star.w;
  if (R <= 0.0 || U.starCol.w <= 0.0) { return res; }
  // work in units of the distance to the star to keep precision
  let D = length(c);
  let cd = c / D;
  let r = R / D;
  let b = dot(rd, cd);
  let q = cd - rd * b;
  let h2 = r * r - dot(q, q);
  if (h2 <= 0.0 || b <= 0.0) { return res; }
  let t = b - sqrt(h2);
  let n = normalize(rd * t - cd);
  let mu = max(dot(n, -rd), 0.0);
  let tm = U.camFwd.w;
  // convection cells at three scales, dark spots, a darkened limb
  let w = textureSampleLevel(tNeb, sRep, n * 0.9 + vec3f(tm * 0.02), 0.0).rgb - 0.5;
  let g1 = textureSampleLevel(tNeb, sRep, n * 1.7 + w * 0.5 + vec3f(tm * 0.035, 0.0, 0.0), 0.0).g;
  let g2 = textureSampleLevel(tNeb, sRep, n * 5.3 - vec3f(0.0, tm * 0.07, 0.0), 0.0).b;
  let lane = 1.0 - abs(g1 - 0.5) * 6.0;
  let spot = smoothstep(0.62, 0.70, textureSampleLevel(tNeb, sRep, n * 0.7 + 0.4, 0.0).a);
  let gran = max(0.12, 0.85 - 0.55 * max(lane, 0.0) + 1.5 * (g2 - 0.5) + 1.1 * (g1 - 0.5)) * (1.0 - 0.72 * spot);
  let limb = 0.22 + 0.78 * pow(mu, 0.6);
  res.hit = true; res.t = t * D;
  let hot = U.starCol.rgb;
  res.col = mix(hot * hot, hot, clamp(gran * limb, 0.0, 1.0)) * U.shock.w * limb * gran;
  // falling in, the surface is squeezed white-hot: the texture of it burns out and the limb flares
  let k = U.stA.x;
  if (k > 0.0) { res.col = mix(res.col, (hot * 0.5 + 0.5) * U.shock.w * (0.55 + 0.9 * pow(1.0 - mu, 2.0)), k * k); }
  return res;
}
// corona streamers and prominences standing off the limb
fn starCorona(rd: vec3f) -> vec3f {
  let c = U.star.xyz;
  let R = U.star.w;
  if (R <= 0.0 || U.starCol.w <= 0.0) { return vec3f(0.0); }
  let D = length(c);
  let cd = c / D;
  let b = dot(rd, cd);
  if (b <= 0.0) { return vec3f(0.0); }
  let off = rd / b - cd;
  let x = length(off) / (R / D / sqrt(max(1.0 - sq(R / D), 0.05)));
  if (x < 0.98) { return vec3f(0.0); }
  let a = normalize(off);
  let tm = U.camFwd.w;
  // stA = collapse progress, radius over the radius before the collapse, ripple of the Enter, 1 / surface boost
  let k = select(0.0, U.stA.x, U.stA.w > 0.0);
  let calm = select(1.0, U.stA.w, U.stA.w > 0.0);
  var col = vec3f(0.0);
  if (k > 0.0) {
    // what the surface leaves behind pours in after it. rr counts in radii of the star before it fell
    let rr = x * U.stA.y;
    // the matter still on its way in: its outer edge closes on the point as the collapse runs
    let edge = mix(1.75, 0.22, pow(k, 1.7));
    if (rr < edge) {
      let wob = textureSampleLevel(tNeb, sRep, a * 1.9 + vec3f(0.17), 0.0).rgb - 0.5;
      // streaks: fine around the star, long along the radius, running inward ever faster
      let run = rr * 0.55 + 2.2 * k * k + 0.5 * k;
      let n1 = textureSampleLevel(tNeb, sRep, a * 5.5 + wob * 0.35 + vec3f(run * 0.45), 0.0).r;
      let n2 = textureSampleLevel(tNeb, sRep, a * 13.0 + vec3f(run * 0.9 + 0.31), 0.0).g;
      let streak = pow(smoothstep(0.50, 0.68, n1), 2.0) * (0.35 + 2.2 * pow(smoothstep(0.48, 0.70, n2), 2.0));
      let reach = smoothstep(edge, edge * 0.45, rr) * smoothstep(1.0, 1.12, x) * smoothstep(0.0, 0.12, k);
      // shells of the outer envelope, torn and uneven, closing on the point one after another
      var shells = 0.0;
      for (var i = 0; i < 3; i++) {
        let at = (1.45 - 0.17 * f32(i) - (1.55 + 0.25 * f32(i)) * pow(k, 1.55)) * (1.0 + 0.11 * wob[i]);
        if (at > U.stA.y) { shells += exp(-sq((rr - at) / (0.04 + 0.05 * at))) * (0.40 - 0.09 * f32(i)); }
      }
      let tint = mix(U.starCol.rgb, vec3f(0.75, 0.85, 1.0), 0.35);
      col += tint * (streak * 0.80 * reach + shells * (0.45 + 1.1 * n2) * smoothstep(1.0, 1.18, x) * smoothstep(0.02, 0.2, k)) * (1.0 + 2.0 * k);
    }
  }
  if (x > 6.0) { return col * U.shock.w * calm * U.starCol.w; }
  let s1 = textureSampleLevel(tNeb, sRep, a * 1.3 + vec3f(0.0, 0.0, tm * 0.03), 0.0).r;
  let s2 = textureSampleLevel(tNeb, sRep, a * 4.1 + vec3f(x * 0.12 - tm * 0.2), 0.0).g;
  let streak = pow(s1, 3.0) * 5.0 * (0.4 + 1.4 * s2);
  let prom = exp(-(x - 1.0) * 13.0) * pow(smoothstep(0.42, 0.72, textureSampleLevel(tNeb, sRep, a * 2.7 * (0.6 + 0.4 * x) + vec3f(tm * 0.09), 0.0).b), 2.0) * 2.6;
  let glow = exp(-(x - 1.0) * 5.5) * 0.55 + exp(-(x - 1.0) * 1.5) * 0.085 * streak;
  let corona = (U.starCol.rgb * glow + mix(U.starCol.rgb, vec3f(1.0, 0.35, 0.55), 0.7) * prom) * 0.55 * smoothstep(0.98, 1.0, x) * (1.0 + 2.0 * k);
  // the corona is exposed with the quiet surface, not with the flare of the Enter or of the collapse
  return (corona + col) * U.shock.w * calm * U.starCol.w;
}

