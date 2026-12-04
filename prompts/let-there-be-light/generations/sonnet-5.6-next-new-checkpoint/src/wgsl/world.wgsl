// ---------------------------------------------------------------- atmosphere, front, tide, ring: needs U and group 0
fn atmoDensity(h: f32) -> vec3f {
  let hh = max(h, 0.0);
  return vec3f(exp(-hh / 8000.0), exp(-hh / 1200.0), max(0.0, 1.0 - abs(hh - 25000.0) / 15000.0));
}
fn transUV(r: f32, mu: f32) -> vec2f {
  let H = sqrt(RA * RA - RP * RP);
  let rho = sqrt(max(0.0, (r - RP) * (r + RP)));
  let d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + RA * RA)));
  let dmin = RA - r; let dmax = rho + H;
  let xm = clamp((d - dmin) / max(1.0, dmax - dmin), 0.0, 1.0);
  let xr = clamp(rho / H, 0.0, 1.0);
  return vec2f(0.5 / 256.0 + xm * (1.0 - 1.0 / 256.0), 0.5 / 64.0 + xr * (1.0 - 1.0 / 64.0));
}
fn transLUT(r: f32, mu: f32) -> vec3f { return textureSampleLevel(tTrans, sClamp, transUV(r, mu), 0.0).rgb; }
// transmittance toward the sun including the planet's shadow (soft over the solar disc)
fn sunTrans(r: f32, mus: f32) -> vec3f {
  let rr = max(r, RP + 1.0);
  let sinH = RP / rr;
  let muH = -sqrt(max(0.0, 1.0 - sinH * sinH));
  let vis = smoothstep(-0.0095, 0.0095, mus - muH);
  if (rr >= RA) {
    // outside the atmosphere looking inward through it
    let ro = vec3f(0.0, rr, 0.0);
    let rd = vec3f(sqrt(max(0.0, 1.0 - mus * mus)), mus, 0.0);
    let a = raySphere(ro, rd, RA);
    if (a.y < a.x || a.y < 0.0) { return vec3f(1.0); }
    let p = ro + rd * max(0.0, a.x + 10.0);
    let r2 = length(p);
    return transLUT(min(r2, RA - 1.0), dot(p, rd) / r2) * vis;
  }
  return transLUT(rr, mus) * vis;
}
fn msLUT(r: f32, mus: f32) -> vec3f {
  let uv = vec2f(clamp(mus * 0.5 + 0.5, 0.0, 1.0), clamp((r - RP) / (RA - RP), 0.0, 1.0));
  return textureSampleLevel(tMS, sClamp, uv * (31.0 / 32.0) + 0.5 / 32.0, 0.0).rgb;
}
// ambient sky irradiance proxy used for surfaces and clouds
fn skyAmbient(r: f32, mus: f32) -> vec3f {
  return msLUT(r, mus) * 9.0 * U.sunCol.rgb + vec3f(0.0006, 0.0008, 0.0014) * U.sunCol.rgb;
}

// ---------------------------------------------------------------- the light front: nothing exists before it arrives
const FRONT_T = array<f32, 9>(1.0, 1.10, 1.27, 1.45, 1.52, 1.66, 1.86, 2.20, 2.85);
const FRONT_R = array<f32, 9>(-0.5, 1.35, 2.10, 2.62, 3.55, 4.5, 5.6, 7.0, 8.75);
fn frontArrive(d: f32) -> f32 {
  let x = log2(max(d, 0.32)) * 0.30103;
  var ft = FRONT_T; var fr = FRONT_R;
  var i = 0;
  loop { if (i >= 7 || fr[i + 1] > x) { break; } i++; }
  return ft[i] + (ft[i + 1] - ft[i]) * (x - fr[i]) / (fr[i + 1] - fr[i]);
}
fn growthAt(d: f32) -> f32 { return smoothstep(0.0, 1.0, (U.camFwd.w - frontArrive(d)) / 0.22); }
fn growth(prel: vec3f) -> f32 {
  if (U.frontT.y < 0.5) { return 1.0; }
  return growthAt(length(prel - U.front.xyz));
}

// ---------------------------------------------------------------- tide (site coordinates)
fn tideHeight(x: f32, z: f32) -> f32 {
  if (U.tide.w <= 0.5) { return 0.0; }
  let along = x * U.tide.x + z * U.tide.y;
  let across = -x * U.tide.y + z * U.tide.x;
  let g = exp(-sq((along - U.tide.z) / U.tide2.x) - sq(across / U.tide2.y));
  return U.tide.w * (0.04 + 0.96 * g);
}

// ---------------------------------------------------------------- the debris ring: one density function
fn keplerN(r: f32) -> f32 { return sqrt(MU_E / (r * r * r)); }
// radial spreading of the debris by its own velocity dispersion: from a clump to a broad ring system
// how far the broken blocks have moved apart (1 = one unit of their drift vector)
fn blockSep(t: f32) -> f32 { let k = clamp((t - 15.06) / 1.0, 0.0, 3.6); return 1.25 * k * sqrt(k) * (1.0 + 0.0 * k); }
// along-track dispersion (radians, full width): the spread of mean motions in the broken rubble
fn alongSpread(tau: f32) -> f32 { return min(tau * 2.1e-4, 9.0); }
fn ringSpread(tau: f32) -> f32 { return 1.0 + 2.5 * (1.0 - exp(-tau / 11000.0)); }
// one wide gap and one narrow one open as the rings settle. x = radius minus the break-up radius
fn ringGap(x: f32, tau: f32) -> f32 {
  let s = x / (RM * ringSpread(tau));
  let open = smoothstep(2500.0, 14000.0, tau);
  return 1.0 - open * max(0.94 * exp(-sq(sq((s - 0.30) / 0.075))), 0.8 * exp(-sq(sq((s + 0.46) / 0.032))));
}
fn ringlets(x: f32) -> f32 {
  let a = vnoise(vec3f(x / 640000.0, 3.7, 1.3)); let b = vnoise(vec3f(x / 170000.0, 9.1, 4.2)); let c = vnoise(vec3f(x / 43000.0, 1.9, 8.8));
  return clamp((a - 0.5) * 1.5 + (b - 0.5) * 1.5 + (c - 0.5) * 0.8 + 0.85, 0.22, 2.0);
}
// surface density of the sheared rubble at (radius, angle from the break-up azimuth), normalised to the initial Moon = column in km
fn ringColumn(r: f32, theta: f32, tau: f32) -> f32 {
  let a = U.moonAxis.w;
  let x = r - a;
  let spread = ringSpread(tau);
  let rx = RM * spread;
  // debris that has spiralled inward makes a thinner inner ring, down to just above the air
  var inner = 0.0;
  if (r > 6.9e6 && r < a - rx * 0.7) {
    inner = 17.0 * smoothstep(6.9e6, 7.6e6, r) * (1.0 - smoothstep(a - rx * 1.05, a - rx * 0.72, r)) * smoothstep(1500.0, 12000.0, tau) * (0.35 + 1.3 * smoothstep(0.35, 0.65, vnoise(vec3f(r / 310000.0, 5.3, 2.2))));
  }
  if (abs(x) > rx * 1.02) { return inner; }
  let dn = keplerN(r) - keplerN(a);
  let half = sqrt(max(0.0, 1.0 - sq(x / rx)));          // half chord of the radial slice (unit)
  let ySpread = 1.0 + 0.6 * (1.0 - exp(-tau / 40000.0));
  let yh = RM * ySpread * half / a;                    // half angular width of the unsheared slice
  var th = theta - dn * tau;
  th -= TAU * floor(th / TAU + 0.5);
  // the same dispersion the particles have: each slice is drawn out along the orbit until the windings merge
  let halfW = yh + alongSpread(tau) * 0.5;
  let soft = 0.02 + halfW * 0.18;
  var acc = 0.0;
  for (var k = -3; k <= 3; k++) {
    let y = th + TAU * f32(k);
    acc += smoothstep(halfW + soft, halfW - soft, abs(y));
  }
  acc *= yh / max(halfW, 1e-4);
  // column through the sphere: mean chord, preserved by the area-preserving shear
  return inner + acc * half * 2.0 * RM * 0.001 / (sqrt(spread) * ySpread) * 0.8 * ringGap(x, tau);
}
// optical depth of the ring along direction rd at plane point q (planet centred)
fn ringDepthAt(q: vec3f, cosInc: f32) -> f32 {
  let tau = U.orbit.w;
  let x = dot(q, U.moonAxis.xyz);
  let y = dot(q, U.orbit.xyz);
  let r = sqrt(x * x + y * y);
  let col = ringColumn(r, atan2(y, x), tau);
  if (col <= 0.0) { return 0.0; }
  // a Moon's worth of rock spread over this annulus is optically thick: only the gaps are clear
  return col * mix(0.004, 0.030, smoothstep(3000.0, 26000.0, tau)) * ringlets(r - U.moonAxis.w) * U.orbitN.w / max(0.25, cosInc);
}
// transmittance of the ring toward the sun from a point (planet centred)
fn ringShadow(p: vec3f) -> f32 {
  if (U.orbitN.w <= 0.001) { return 1.0; }
  let n = U.orbitN.xyz; let s = U.sun.xyz;
  let dn = dot(s, n);
  if (abs(dn) < 1e-4) { return 1.0; }
  let t = -dot(p, n) / dn;
  if (t <= 0.0) { return 1.0; }
  let q = p + s * t;
  // seen from orbit the shadow band is drawn at the full weight of a Moon's worth of rock; under it, gentler
  return exp(-ringDepthAt(q, abs(dn) * 1.15) * mix(1.0, 7.0, smoothstep(1.0e6, 8.0e6, U.camPlanet.w)));
}

// ---------------------------------------------------------------- the supernova shock reaches the planet at 31 s
fn toStarDir() -> vec3f { return normalize(U.star.xyz + U.camPlanet.xyz); }
// how far the shock has stripped the surface that faces along dir (0 intact .. 1 stripped)
fn stripped(dir: vec3f) -> f32 {
  if (U.camFwd.w < 30.98) { return 0.0; }
  return smoothstep(0.0, 0.5, U.camFwd.w - 31.0 - (1.0 - dot(dir, toStarDir())) * 0.32);
}
// everything loose is flung away from the star (world metres)
fn blastAt(time: f32, h1: f32, h2: f32, h3: f32) -> vec3f {
  let tau = max(0.0, time - 31.02 - 0.3 * h1);
  if (tau <= 0.0) { return vec3f(0.0); }
  return -toStarDir() * (tau * tau * (2.5e7 + 1.1e8 * h2 * h2)) + (vec3f(h3, h1, h2) - 0.5) * (tau * 2.2e7);
}
fn blast(h1: f32, h2: f32, h3: f32) -> vec3f { return blastAt(U.camFwd.w, h1, h2, h3); }
