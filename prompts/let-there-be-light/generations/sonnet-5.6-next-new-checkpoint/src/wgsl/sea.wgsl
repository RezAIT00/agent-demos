// ---------------------------------------------------------------- the FFT sea and the 60 m breaking wave (same surface)
// shares project, shadowAt, envLookup, surfaceSunLight, ambientUp, CASC and FOut with surface.wgsl
//
// Two paths. Outside the wave's window (U.wvA.x == 0) the sea below is drawn by the renderer's own pipeline exactly
// as before. Inside it (5.0-11.2 s) the renderer's sea and curl draws are collapsed to nothing and 23_wave.js draws
// the water itself: big swells on the FFT sea, the breaker built by compute from a table of cross-sections, spray.
const OA = 720u;
const OR = 760u;

fn waveDisp(xz: vec2f, r: f32) -> vec3f {
  var d = vec3f(0.0);
  let f0 = 1.0 - smoothstep(30000.0, 90000.0, r);
  let f1 = 1.0 - smoothstep(500.0, 1900.0, r);
  let f2 = 1.0 - smoothstep(70.0, 190.0, r);
  d += textureSampleLevel(tDisp, sRep, xz / CASC.x + 0.5 / 256.0, 0, 0.0).xyz * f0;
  if (f1 > 0.0) { d += textureSampleLevel(tDisp, sRep, xz / CASC.y + 0.5 / 256.0, 1, 0.0).xyz * f1; }
  if (f2 > 0.0) { d += textureSampleLevel(tDisp, sRep, xz / CASC.z + 0.5 / 256.0, 2, 0.0).xyz * f2; }
  return d;
}

struct VSea {
  @builtin(position) clip: vec4f,
  @location(0) rel: vec3f,
  @location(1) uv: vec2f,       // undisplaced site xz
  @location(2) height: f32,
  @location(3) nrm: vec3f,
  @location(4) curlW: f32,
}

@vertex
fn vsSea(@builtin(vertex_index) vi: u32) -> VSea {
  let j = vi % OA; let i = vi / OA;
  let uu = f32(j) / f32(OA - 1u) * 2.0 - 1.0;
  let theta = U.misc.x + PI * (0.34 * uu + 0.66 * uu * uu * uu);
  let r = 0.8 * pow(220000.0, f32(i) / f32(OR - 1u));
  let off = vec2f(sin(theta), -cos(theta)) * r;
  let xz = U.camSite.xz + off;
  let d = waveDisp(xz, r);
  let flatRel = vec3f(off.x, -U.camPlanet.w, off.y);
  let g = growth(flatRel);
  var rel = flatRel;
  rel += d * g;
  rel.y += tideHeight(xz.x, xz.y) * g - r * r / (2.0 * RP);
  var o: VSea;
  o.rel = rel; o.uv = xz; o.height = d.y; o.nrm = vec3f(0.0, 1.0, 0.0); o.curlW = 0.0;
  o.clip = project(rel);
  if (U.wvA.x > 0.0) { o.clip = vec4f(2.0, 2.0, 0.0, 1.0); }
  return o;
}

// the old curl mesh is no longer used: nothing of it reaches the screen
@vertex
fn vsCurl(@builtin(vertex_index) vi: u32) -> VSea {
  var o: VSea;
  o.clip = vec4f(2.0, 2.0, 0.0, 1.0);
  o.rel = vec3f(0.0, -1.0, 0.0); o.uv = vec2f(0.0); o.height = 0.0; o.nrm = vec3f(0.0, 1.0, 0.0); o.curlW = 0.0;
  return o;
}

// cubic B-spline through four bilinear taps: magnified slope texels would otherwise show as squares in the glitter
fn derivSmooth(uv: vec2f, layer: i32) -> vec4f {
  let p = uv * 256.0 - 0.5;
  let i = floor(p); let f = p - i;
  let f2 = f * f; let f3 = f2 * f;
  let w0 = (-f3 + 3.0 * f2 - 3.0 * f + 1.0) / 6.0;
  let w1 = (3.0 * f3 - 6.0 * f2 + 4.0) / 6.0;
  let w3 = f3 / 6.0;
  let w2 = 1.0 - w0 - w1 - w3;
  let g0 = w0 + w1; let g1 = w2 + w3;
  let a = (i - 0.5 + w1 / g0) / 256.0;
  let b = (i + 1.5 + w3 / g1) / 256.0;
  return g0.y * (g0.x * textureSampleLevel(tDeriv, sRep, vec2f(a.x, a.y), layer, 0.0) + g1.x * textureSampleLevel(tDeriv, sRep, vec2f(b.x, a.y), layer, 0.0))
       + g1.y * (g0.x * textureSampleLevel(tDeriv, sRep, vec2f(a.x, b.y), layer, 0.0) + g1.x * textureSampleLevel(tDeriv, sRep, vec2f(b.x, b.y), layer, 0.0));
}
fn shadeSea(in: VSea, isCurl: bool, front: bool) -> FOut {
  let dist = length(in.rel);
  let g = growth(in.rel);
  if (g < 0.004) { discard; }
  if (!isCurl && U.curl.z > 0.001) {
    // the patch grown from the same surface replaces this rectangle
    let v = in.uv.y - U.curl.y; let u = in.uv.x - U.curl.x;
    if (abs(v) < 314.0 && u > -140.0 && u < 80.0) { discard; }
  }
  if (isCurl && in.curlW > 0.15) {
    let hs = U.camPlanet.w + in.rel.y;
    let u = in.uv.y;
    let tear = textureSampleLevel(tDetail, sRep, vec3f(in.uv.y / 17.0, (hs + U.camFwd.w * 16.0) / 38.0, 0.31), 0.0);
    let px = U.camSite.x + in.rel.x - U.curl.x;
    // the lip tip is where the sheet hangs lowest on the downwind side
    let tip = smoothstep(46.0, 33.0, hs) * smoothstep(22.0, 31.0, px) * smoothstep(27.0, 33.0, hs);
    if (tip > 0.05 && tear.r + 0.45 * tear.g < tip * 1.05) { discard; }
  }
  let V = -in.rel / dist;
  // slope maps have no mips: a cascade is dropped (its slopes become roughness) once a pixel spans several texels
  let foot = dist * U.camUp.w * 2.0 * U.res.w / max(abs(V.y), 0.06);
  let f1 = (1.0 - smoothstep(700.0, 2600.0, dist)) * (1.0 - smoothstep(1.6, 4.5, foot));
  let f2 = (1.0 - smoothstep(90.0, 320.0, dist)) * (1.0 - smoothstep(0.3, 1.0, foot));
  let f0 = 1.0 - smoothstep(25000.0, 80000.0, dist);
  let d0 = derivSmooth(in.uv / CASC.x + 0.5 / 256.0, 0);
  let d1 = derivSmooth(in.uv / CASC.y + 0.5 / 256.0, 1);
  let d2 = textureSampleLevel(tDeriv, sRep, in.uv / CASC.z + 0.5 / 256.0, 2, 0.0);
  // from altitude the 1.9 km tile would show: cross it with its rotated copy
  let high = smoothstep(150.0, 900.0, U.camPlanet.w);
  let far0 = max(smoothstep(1200.0, 5000.0, dist), high);
  let ruv = vec2f(in.uv.x * 0.737 + in.uv.y * 0.676, in.uv.y * 0.737 - in.uv.x * 0.676) / (CASC.x * 1.63);
  let dr = textureSampleLevel(tDeriv, sRep, ruv + 0.37, 0, 0.0);
  var slope = mix(d0.xy, (d0.xy + dr.xy) * 0.55, far0) * f0 * mix(1.0, 0.7, smoothstep(2.0, 7.0, foot) * high) + d1.xy * f1 + d2.xy * f2;
  // fine capillary ripples from noise, wind aligned
  let ripple = select(1.0 - smoothstep(20.0, 120.0, dist), 0.0, isCurl);
  if (ripple > 0.0) {
    let t = U.camFwd.w;
    // seven crossing capillary-gravity waves on warped coordinates (value-noise slopes showed their lattice)
    let warp = vec2f(vnoise(vec3f(in.uv * 0.21, 0.3)), vnoise(vec3f(in.uv * 0.21, 9.3))) * 2.6 + vec2f(vnoise(vec3f(in.uv * 0.83, 4.1)), vnoise(vec3f(in.uv * 0.83, 6.7))) * 0.45;
    let x = in.uv + warp;
    var rs = vec2f(0.0);
    for (var i = 0; i < 7; i++) {
      let a = (fract(f32(i) * 0.618034 + 0.13) - 0.5) * 2.5;
      let dir = vec2f(cos(a), sin(a));
      let k = TAU / (0.31 * pow(1.37, f32(i)));
      rs += dir * cos(k * dot(dir, x) - sqrt(9.81 * k + 0.000074 * k * k * k) * t + f32(i) * 2.4);
    }
    slope += rs * ripple * mix(0.012, 0.040, U.wind.y);
  }
  // tide gradient
  let e = 400.0;
  slope += vec2f(tideHeight(in.uv.x + e, in.uv.y) - tideHeight(in.uv.x - e, in.uv.y), tideHeight(in.uv.x, in.uv.y + e) - tideHeight(in.uv.x, in.uv.y - e)) / (2.0 * e);
  var N = normalize(vec3f(-slope.x * g, 1.0, -slope.y * g));
  if (isCurl) {
    var cn = in.nrm;
    if (dot(cn, V) < 0.0) { cn = -cn; }
    // add the FFT slopes in the tangent plane of the curl
    let tc = U.camFwd.w;
    let hs0 = U.camPlanet.w + in.rel.y;
    let flow = vec3f(in.uv.y / 5.5, hs0 / 4.0 - tc * 3.2, (in.uv.x) / 9.0);
    let c1 = vec3f(vnoise(flow), vnoise(flow + 5.0), vnoise(flow + 11.0)) - 0.5;
    let c2 = vec3f(vnoise(flow * 3.3), vnoise(flow * 3.3 + 7.0), vnoise(flow * 3.3 + 13.0)) - 0.5;
    N = normalize(cn + vec3f(-slope.x, 0.0, -slope.y) * 0.42 + (c1 * 0.34 + c2 * 0.30) * min(1.0, in.curlW * 3.0));
  }
  if (dot(N, V) < 0.02) { N = normalize(N + V * (0.04 - dot(N, V))); }
  let NV = max(dot(N, V), 0.02);
  let F = 0.02 + 0.98 * pow(1.0 - NV, 5.0);
  var R = reflect(-V, N);
  let skyVis = clamp(1.0 + R.y * 2.5, 0.25, 1.0);
  R.y = abs(R.y);
  var refl = envLookup(normalize(R)) * skyVis;
  // under the storm the whole overcast sky lights the water: never a black mirror
  refl = max(refl, vec3f(0.55, 0.72, 0.90) * ambientUp() * 0.75 * U.wind.y * skyVis * select(1.0, max(0.18, 1.0 - 1.1 * in.curlW), isCurl));
  if (isCurl) { refl *= mix(1.0, 0.45, in.curlW * smoothstep(0.0, -0.4, in.nrm.y)); }
  let site = vec3f(in.uv.x, max(U.camPlanet.w + in.rel.y, 0.0), in.uv.y);
  let sun = U.sun.xyz;
  let sunL = surfaceSunLight(site);
  let amb = ambientUp();
  // sun glitter: GGX with slope variance that grows with distance and wind
  let rough = clamp(0.035 + (1.0 - f2) * 0.035 + (1.0 - f1) * mix(0.03, 0.11, U.wind.y) + (1.0 - f0) * 0.12 + dist * 2.0e-7, 0.03, 0.4);
  let H = normalize(V + sun);
  let NH = max(dot(N, H), 0.0); let NL = max(dot(N, sun), 0.0);
  let a2 = rough * rough;
  let D = a2 / (PI * sq(NH * NH * (a2 - 1.0) + 1.0));
  let spec = D * (0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0)) / (4.0 * NV + 0.08);
  // water body and light through the thin crests
  let deep = vec3f(0.0032, 0.0125, 0.019);
  var body = deep * (sunL * (0.16 + 0.35 * max(sun.y, 0.0)) + amb * 3.2);
  let toward = pow(max(dot(-V, normalize(vec3f(sun.x, 0.15 * sun.y, sun.z))), 0.0), 3.0);
  let thin = clamp(in.height / 9.0 + 0.25, 0.0, 1.4) * clamp(1.2 - abs(N.y), 0.15, 1.0);
  body += vec3f(0.010, 0.095, 0.072) * sunL * thin * (0.12 + toward) * 0.5;
  body += vec3f(0.004, 0.040, 0.034) * amb * 5.0 * clamp(in.height / 14.0, 0.0, 1.0);
  if (isCurl) {
    // the falling lip is a few metres thick: light shines through it
    let thinLip = in.curlW * smoothstep(34.0, 52.0, U.camPlanet.w + in.rel.y) * smoothstep(-6.0, 18.0, site.x - U.curl.x);
    let thick = textureSampleLevel(tNoise, sRep, vec3f(site.z / 63.0, (U.camPlanet.w + in.rel.y) / 41.0 - U.camFwd.w * 0.5, site.x / 55.0), 0.0);
    body += vec3f(0.010, 0.27, 0.21) * (sunL * 0.42 + amb * 4.5) * thinLip * (0.3 + 1.7 * sq(clamp((thick.r - 0.3) * 1.8, 0.0, 1.0)));
  }
  var col = body * (1.0 - F) + refl * F + sunL * spec * NL;
  // foam: breaking crests from the Jacobian, wind streaks, lip
  // from altitude the largest cascade would repeat as a grid: cross it with the rotated copy of itself
  let j0 = mix(d0.z, max(d0.z, dr.z), far0);
  let J = min(j0 + (1.0 - f0), min(mix(1.0, d1.z, f1), mix(1.0, d2.z, f2) + 0.15));
  let wind = U.wind.y;
  var foam = smoothstep(0.88, 0.22, J) * wind * mix(1.0, 0.65, high);
  let t = U.camFwd.w;
  let sq0 = vec3f((in.uv.x - t * 9.0) / 34.0, 0.0, in.uv.y / 3.1);
  // these textures repeat every few metres: once a pixel is that large they are replaced by their mean (no mips)
  let fp = select(foot, dist * U.camUp.w * 4.0 * U.res.w, isCurl);
  let streak = mix(textureSampleLevel(tNoise, sRep, vec3f(sq0.x / 4.0, 0.37, sq0.z / 4.0), 0.0), vec4f(0.54), smoothstep(0.9, 2.6, fp));
  let lace = mix(textureSampleLevel(tDetail, sRep, vec3f((in.uv.x - t * 4.0) / 11.0, t * 0.05, in.uv.y / 7.0), 0.0), vec4f(0.5), smoothstep(0.5, 1.6, fp));
  // a full gale: long ropes of foam lie along the wind and the crests burst white
  let rope = mix(textureSampleLevel(tNoise, sRep, vec3f((in.uv.x - t * 11.0) / 620.0, 0.81, in.uv.y / 36.0), 0.0),
                 textureSampleLevel(tNoise, sRep, vec3f((in.uv.x - t * 11.0) / 2900.0 + 0.4, 0.19, (in.uv.y + in.uv.x * 0.07) / 230.0), 0.0), smoothstep(2.0, 6.0, fp));
  foam += wind * smoothstep(0.55, 0.76, streak.b) * smoothstep(0.30, 0.75, lace.r) * 0.75 * (1.0 - smoothstep(900.0, 5000.0, dist));
  foam += wind * smoothstep(0.60, 0.78, rope.g) * smoothstep(0.40, 0.70, lace.g) * 0.7 * (1.0 - smoothstep(2500.0, 12000.0, dist));
  foam += wind * smoothstep(0.92, 0.42, j0) * smoothstep(0.35, 0.70, lace.g + streak.g * 0.5 - 0.2) * mix(1.2, 0.85, high);
  foam += wind * smoothstep(5.0, 12.0, in.height) * smoothstep(0.38, 0.62, lace.r + 0.4 * lace.g - 0.2) * 0.9 * (1.0 - smoothstep(600.0, 3500.0, dist));
  foam *= mix(1.0, 0.35, smoothstep(3000.0, 15000.0, dist));
  // and let the foam come in patches kilometres wide
  foam *= mix(1.0, 0.15 + 1.6 * smoothstep(0.38, 0.66, textureSampleLevel(tNoise, sRep, vec3f(in.uv.x / 5300.0, 0.44, in.uv.y / 3700.0), 0.0).r), far0);
  if (isCurl) {
    let hs = U.camPlanet.w + in.rel.y;
    let u = site.x - U.curl.x;
    let z = site.z;
    let prog = smoothstep(-55.0, 85.0, z - U.curl.w);
    // wind streaks lie along x, across the barrel's axis: on the standing curl they would wrap it in rings
    foam *= 1.0 - clamp(in.curlW * 1.8, 0.0, 1.0);
    let lipF = smoothstep(22.0, 34.0, u) * smoothstep(48.0, 36.0, hs) * smoothstep(18.0, 30.0, hs);
    let crestF = smoothstep(52.0, 60.0, hs) * smoothstep(0.42, 0.7, lace.r);
    let runs = smoothstep(0.55, 0.85, textureSampleLevel(tNoise, sRep, vec3f(z / 19.0, hs / 110.0 + t * 0.22, u / 60.0), 0.0).b) * smoothstep(8.0, 30.0, hs) * 0.4;
    let cells = textureSampleLevel(tDetail, sRep, vec3f(z / 26.0, (hs - t * 14.0) / 33.0, u / 26.0), 0.0);
    foam += in.curlW * smoothstep(0.52, 0.80, cells.r) * smoothstep(5.0, 25.0, hs) * 0.55;
    foam += (lipF * (0.6 + lace.g) + crestF * 0.8 + runs * lace.r * 1.6 + smoothstep(14.0, 2.0, hs) * smoothstep(20.0, 45.0, u) * (0.5 + lace.r)) * in.curlW * max(prog, 0.15);
  }
  foam = clamp(foam * (0.55 + 0.75 * lace.r), 0.0, 0.96);
  if (U.tide.w > 150.0) {
    let e2 = 700.0;
    let gx = (tideHeight(in.uv.x + e2, in.uv.y) - tideHeight(in.uv.x - e2, in.uv.y)) / (2.0 * e2);
    let gz = (tideHeight(in.uv.x, in.uv.y + e2) - tideHeight(in.uv.x, in.uv.y - e2)) / (2.0 * e2);
    let steep = length(vec2f(gx, gz));
    let along = in.uv.x * U.tide.x + in.uv.y * U.tide.y;
    let across = -in.uv.x * U.tide.y + in.uv.y * U.tide.x;
    let st = textureSampleLevel(tNoise, sRep, vec3f(across / 5200.0, 0.71, (along + U.camFwd.w * 1900.0) / 26000.0), 0.0);
    let st2 = textureSampleLevel(tNoise, sRep, vec3f(across / 1300.0, 0.23, (along + U.camFwd.w * 2900.0) / 9000.0), 0.0);
    // long ropes of white water where the wall is steepest
    foam = clamp(foam + smoothstep(0.09, 0.2, steep) * smoothstep(0.68, 0.9, st.b * 0.6 + st2.b * 0.55) * 0.3 * smoothstep(5000.0, 14000.0, dist), 0.0, 0.96);
  }
  let foamCol = vec3f(0.74, 0.82, 0.86) * (sunL * (0.30 * NL + 0.10) / PI + amb * (1.6 + 5.5 * U.wind.y * (1.0 - smoothstep(300.0, 3000.0, dist)) * select(1.0, max(0.12, 1.0 - 1.3 * in.curlW), isCurl)));
  col = mix(col, foamCol, foam);
  // lightning on the water
  let nl = i32(U.flags.y);
  for (var i = 0; i < nl; i++) {
    let lp = U.lights[i * 2]; let lc = U.lights[i * 2 + 1];
    let to = lp.xyz - in.rel;
    let dd = length(to); let L = to / dd;
    let fall = lc.rgb * (lp.w * lp.w / (dd * dd + lp.w * lp.w));
    let h2 = normalize(V + L);
    col += fall * (pow(max(dot(N, h2), 0.0), 220.0) * 5.0 + 0.012 + foam * 0.25 * max(dot(N, L), 0.0));
  }
  // condensing out of the light
  if (U.frontT.y > 0.5) { col = col * smoothstep(0.0, 0.6, g) + vec3f(0.35, 0.6, 1.0) * U.frontT.z * 1.6 * (1.0 - g) * smoothstep(0.0, 0.2, g); }
  var o: FOut;
  o.col = vec4f(col, 1.0); o.dist = vec4f(dist, 0.0, 0.0, 0.0);
  return o;
}
@fragment fn fsSea(in: VSea, @builtin(front_facing) ff: bool) -> FOut { return shadeSea(in, false, ff); }
@fragment fn fsCurl(in: VSea, @builtin(front_facing) ff: bool) -> FOut { return shadeSea(in, true, ff); }

// =================================================================================================================
// inside the window: swells, the breaker, its water and its spray
// =================================================================================================================
const NSP = 460u;            // samples round one cross-section (PROFILE.NS)
const NVW = 760u;            // cross-sections along the crest
const NPR = 33.0;            // cross-section table rows (lip progress 0..1)
const VHALF = 320.0;         // the patch spans +-VHALF along the crest around curl.y
const J_TIP = 175.0;         // sample index of the middle of the lip tip
const J_FACE = 316.0;        // first sample of the face below the ceiling

// ------------------------------------------------ swells: the 25 m seas the storm drives, on top of the FFT
// (direction x z, wavelength, amplitude)
const SWELL = array<vec4f, 4>(vec4f(0.9903, -0.1392, 310.0, 8.6), vec4f(0.9272, 0.3746, 197.0, 5.2), vec4f(0.8746, -0.4848, 127.0, 3.0), vec4f(0.7660, 0.6428, 83.0, 1.5));
const SWELL_PH = array<f32, 4>(4.55, 5.24, 1.34, 5.08);
struct Swell { d: vec3f, slope: vec2f, crest: f32 }
fn swellAt(xz: vec2f, t: f32, k: f32) -> Swell {
  var s: Swell;
  s.d = vec3f(0.0); s.slope = vec2f(0.0); s.crest = 0.0;
  if (k <= 0.0) { return s; }
  var sw = SWELL; var ph = SWELL_PH;
  var crest = 0.0;
  for (var i = 0; i < 4; i++) {
    let q = sw[i];
    let dir = q.xy;
    let wn = TAU / q.z;
    // short-crested: each swell rises and falls along its own crest
    let along = dot(xz, vec2f(-dir.y, dir.x));
    let grp = 0.72 + 0.28 * sin(along * TAU / (q.z * 2.3) + ph[i] * 3.0);
    let A = q.w * k * grp;
    let k1 = TAU / (q.z * 2.9); let k2 = TAU / (q.z * 1.23);
    let bend = 0.11 * q.z * sin(along * k1 + ph[i] * 2.0) + 0.05 * q.z * sin(along * k2 + ph[i] * 5.0);
    let dbend = 0.11 * q.z * k1 * cos(along * k1 + ph[i] * 2.0) + 0.05 * q.z * k2 * cos(along * k2 + ph[i] * 5.0);
    let th = wn * (dot(dir, xz) + bend) - sqrt(9.81 * wn) * t + ph[i];
    let c = cos(th); let sn = sin(th);
    let Q = 0.62 / (wn * q.w * 2.2);
    s.d += vec3f(-dir.x * Q * A * sn, A * c, -dir.y * Q * A * sn);
    // slope of the sharpened (trochoidal) profile
    s.slope += (dir + vec2f(-dir.y, dir.x) * dbend) * (-A * wn * sn) / max(0.45, 1.0 - Q * A * wn * c);
    crest += A * (c * 0.5 + 0.5) * (c * 0.5 + 0.5);
  }
  s.crest = crest / max(1e-3, (sw[0].w + sw[1].w + sw[2].w + sw[3].w) * k);
  return s;
}

// ------------------------------------------------ the breaker's parameters along its crest
struct Brk { h: f32, p: f32, off: f32, broke: f32 }
fn breakerAt(v: f32, lag: f32) -> Brk {
  var b: Brk;
  let z = U.curl.y + v;
  let amp = U.curl.z;
  let wob = vnoise(vec3f(z / 47.0, 2.0, 0.5)) - 0.5;
  let wob2 = vnoise(vec3f(z / 17.0, 7.0, 2.5)) - 0.5;
  // the section nearest the entry stands lower; the far end (+z) has broken and collapsed
  let env = exp(-sq(sq(v / 240.0))) * (1.0 - smoothstep(268.0, 312.0, abs(v)));
  // toward its far end the tube sinks and narrows over a hundred metres and more: no end of it is ever a cut edge
  b.h = amp * env * (1.0 + 0.11 * wob + 0.05 * wob2) * (1.0 - 0.62 * smoothstep(90.0, 292.0, v));
  // how far the lip has thrown: nothing ahead of the peel, a full barrel THROW metres behind it
  let wob3 = vnoise(vec3f(z / 5.9, 3.0, 8.5)) - 0.5;
  let wob4 = vnoise(vec3f(z / 2.3, 1.0, 4.5)) - 0.5;
  let near = smoothstep(40.0, 4.0, z - U.curl.w);
  let d = z - U.curl.w - lag + wob * 9.0 + wob2 * 6.0 + (wob3 * 7.0 + wob4 * 2.5) * near;
  let x = clamp((d + 3.0) / U.wvC.x, 0.0, 1.0);
  var p = x * (0.42 + 0.58 * x);
  // behind the throw the barrel is complete: the lip is in the sea all the way back (only where the wave itself dies
  // away, toward the far end of the crest, does the lip draw back into an unbroken swell)
  b.p = clamp(p, 0.0, 1.0) * smoothstep(0.16, 0.74, b.h);
  b.off = (wob * 7.0 + wob2 * 2.2) * smoothstep(0.0, 0.5, b.h);
  // the collapse that chases down the tube (U.wvC.y: where its front is now)
  b.broke = smoothstep(U.wvC.y - 20.0, U.wvC.y + 30.0, z) * smoothstep(0.35, 0.8, b.h);
  return b;
}

// ------------------------------------------------ compute: the surface of the breaker, then its normals
@group(2) @binding(0) var<storage, read> prof: array<vec4f>;
@group(2) @binding(1) var<storage, read_write> gP: array<vec4f>;   // site position, flow arc
@group(2) @binding(2) var<storage, read_write> gN: array<vec4f>;   // normal, light path
@group(2) @binding(3) var<storage, read_write> gA: array<vec4f>;   // sheet, sky seen, metres to the tip, crest
@group(2) @binding(4) var<storage, read_write> gB: array<vec4f>;   // lip progress, height, flat u, inner side

fn profRow(r: u32, j: u32, k: u32) -> vec4f { return prof[(r * NSP + j) * 3u + k]; }

fn vOfRow(i: u32) -> f32 { return (f32(i) / f32(NVW - 1u) * 2.0 - 1.0) * VHALF; }

@compute @workgroup_size(64)
fn waveGeom(@builtin(global_invocation_id) id: vec3u) {
  let idx = id.x;
  if (idx >= NSP * NVW) { return; }
  let j = idx % NSP; let i = idx / NSP;
  let v = vOfRow(i);
  let z = U.curl.y + v;
  let t = U.camFwd.w;
  // the tip trails the crest where the lip starts to throw: its leading edge runs diagonally, not straight down
  let b = breakerAt(v, 12.0 * exp(-sq((f32(j) - J_TIP) / 62.0)));
  let rr = b.p * (NPR - 1.0);
  let r0 = u32(floor(rr)); let r1 = min(r0 + 1u, u32(NPR) - 1u);
  let f = rr - f32(r0);
  let g0 = mix(profRow(r0, j, 0u), profRow(r1, j, 0u), f);
  let g1 = mix(profRow(r0, j, 1u), profRow(r1, j, 1u), f);
  let g2 = mix(profRow(r0, j, 2u), profRow(r1, j, 2u), f);
  let flatU = profRow(0u, j, 0u).x;
  let H = b.h;
  let k = smoothstep(0.0, 0.5, H);
  // a growing wave is narrower: the barrel is squeezed toward the crest, the two ends of the patch stay put
  let us = mix(0.45 + 0.55 * min(H, 1.0), 1.0, smoothstep(55.0, 100.0, abs(g0.x)));
  var u = mix(flatU, g0.x * us, k);
  var y = g0.y * H;
  let body = smoothstep(-115.0, -45.0, flatU) * (1.0 - smoothstep(48.0, 92.0, flatU));
  u += b.off * smoothstep(-150.0, -70.0, flatU) * (1.0 - smoothstep(55.0, 95.0, flatU));
  var n2 = vec2f(g0.z / max(us, 0.2), g0.w / max(H, 0.05));
  n2 = normalize(mix(vec2f(0.0, 1.0), normalize(n2), smoothstep(0.02, 0.2, H)));
  let a = g1.x * H;
  let toTip = g2.x;
  // the water is never a clean extrusion: swells of its own run up the face and over the lip
  var lump = (vnoise(vec3f((a - 15.0 * t) / 19.0, (z + 0.35 * a) / 23.0, 0.7)) - 0.5) * 3.0
           + (vnoise(vec3f((a - 19.0 * t) / 7.5, (z + 0.30 * a) / 8.5, 5.3)) - 0.5) * 1.0
           + (vnoise(vec3f((a - 23.0 * t) / 3.1, (z + 0.20 * a) / 3.6, 9.1)) - 0.5) * 0.30;
  // the falling edge breaks into fingers
  let tipW = exp(-toTip / 8.0) * smoothstep(0.1, 0.45, b.p);
  let fing = vnoise(vec3f(z / 5.2 + 3.0, t * 2.1, 1.0)) - 0.5;
  let fing2 = vnoise(vec3f(z / 2.1 + 9.0, t * 3.4, 4.0)) - 0.5;
  lump += (fing * 4.2 + fing2 * 1.6) * tipW;
  u += n2.x * lump * k * body;
  y += n2.y * lump * k * body;
  // fingers hang further down than the sheet
  let hang = tipW * (fing * 4.0 + fing2 * 1.8) * H;
  y -= hang * smoothstep(0.3, 0.8, b.p) * (1.0 - smoothstep(0.88, 1.0, b.p));
  u += hang * 0.4 * (1.0 - smoothstep(0.55, 0.9, b.p));

  // the curtain is falling water, not a wall: its own waves run down it and the line where it lands wanders. (Mapped by
  // place, so that the two skins of the sheet move together)
  let fallW = smoothstep(34.0, 46.0, g0.x) * smoothstep(0.55, 0.92, b.p);
  if (fallW > 0.0) {
    let cl = (vnoise(vec3f((y + 21.0 * t) / 15.0, z / 17.0, 3.3)) - 0.5) * 6.5 + (vnoise(vec3f((y + 27.0 * t) / 6.0, z / 7.0, 8.1)) - 0.5) * 2.4;
    let foot = (vnoise(vec3f(z / 16.0, 5.5, 2.2)) - 0.5) * 9.0 * smoothstep(26.0, 0.0, y);
    u += (cl * smoothstep(1.0, 16.0, y) + foot) * fallW;
  }
  // far back down the tube it has fallen in on itself: a boiling mound of white water that runs down into the swell
  let ck = smoothstep(U.wvC.y - 40.0, U.wvC.y + 84.0, z) * smoothstep(0.2, 0.6, H);
  if (ck > 0.0) {
    let boil = (vnoise(vec3f(u / 15.0, (y - 9.0 * t) / 12.0, z / 14.0)) - 0.5) * 15.0 + (vnoise(vec3f(u / 5.5, (y - 15.0 * t) / 5.0, z / 5.5)) - 0.5) * 6.0;
    y *= 1.0 - 0.66 * ck;
    u += n2.x * boil * ck * body;
    y += n2.y * boil * ck * body;
  }

  var pos = vec3f(U.curl.x + u, y, z);
  // the same sea rides on top: FFT chop (damped on the glassy breaker) and the swells (which the breaker is)
  let uv = vec2f(U.curl.x + flatU, z);
  let r = length(uv - U.camSite.xz);
  let d = waveDisp(uv, r);
  pos += d * (1.0 - 0.80 * body * k);
  let sw = swellAt(uv, t, U.wvA.y * (1.0 - smoothstep(2500.0, 7000.0, r)));
  pos += sw.d * (1.0 - 0.94 * body * smoothstep(0.04, 0.45, H));
  pos.y += tideHeight(uv.x, uv.y);
  gP[idx] = vec4f(pos, a);
  let inner = smoothstep(J_TIP - 8.0, J_TIP + 8.0, f32(j));
  gA[idx] = vec4f(g1.z * max(H, 0.2), mix(1.0, g1.w, smoothstep(0.1, 0.6, H)), toTip, g2.y * smoothstep(0.25, 0.75, H));
  gB[idx] = vec4f(b.p, H, flatU, inner);
  gN[idx] = vec4f(0.0, 1.0, 0.0, mix(90.0, g1.y * max(H, 0.15), smoothstep(0.1, 0.5, H)));
}

@compute @workgroup_size(64)
fn waveNormals(@builtin(global_invocation_id) id: vec3u) {
  let idx = id.x;
  if (idx >= NSP * NVW) { return; }
  let j = idx % NSP; let i = idx / NSP;
  let tj = gP[i * NSP + min(j + 1u, NSP - 1u)].xyz - gP[i * NSP + max(j, 1u) - 1u].xyz;
  let ti = gP[min(i + 1u, NVW - 1u) * NSP + j].xyz - gP[(max(i, 1u) - 1u) * NSP + j].xyz;
  var n = cross(ti, tj);
  let l = length(n);
  n = select(vec3f(0.0, 1.0, 0.0), n / max(l, 1e-9), l > 1e-6);
  gN[idx] = vec4f(n, gN[idx].w);
}

// ------------------------------------------------ drawing
@group(2) @binding(5) var<storage, read> vP: array<vec4f>;
@group(2) @binding(6) var<storage, read> vN: array<vec4f>;
@group(2) @binding(7) var<storage, read> vA: array<vec4f>;
@group(2) @binding(8) var<storage, read> vB: array<vec4f>;
@group(2) @binding(9) var tLace: texture_2d<f32>;      // baked: lace web, bubbles, patches, streaks
@group(2) @binding(10) var tRip: texture_2d<f32>;      // baked: ripple slopes, height
@group(2) @binding(11) var sAni: sampler;

struct VW {
  @builtin(position) clip: vec4f,
  @location(0) rel: vec3f,
  @location(1) nrm: vec3f,
  @location(2) uv: vec4f,       // flat site x z, flow arc, v along the crest
  @location(3) thick: vec4f,    // light path, sheet, sky seen, metres to the tip
  @location(4) k: vec4f,        // lip progress, height, inner side, crest
  @location(5) sea: vec4f,      // swell crest, surface height above the mean sea, FFT height, wave-ness
}

fn relOfSite(site: vec3f, flatXZ: vec2f) -> vec3f {
  let off = flatXZ - U.camSite.xz;
  let r2 = dot(off, off);
  return vec3f(site.x - U.camSite.x, site.y - U.camPlanet.w - r2 / (2.0 * RP), site.z - U.camSite.z);
}

@vertex
fn vsWave(@builtin(vertex_index) vi: u32) -> VW {
  let j = vi % NSP; let i = vi / NSP;
  let P = vP[vi]; let N = vN[vi]; let A = vA[vi]; let B = vB[vi];
  let v = vOfRow(i);
  let flatXZ = vec2f(U.curl.x + B.z, U.curl.y + v);
  var o: VW;
  o.rel = relOfSite(P.xyz, flatXZ);
  o.nrm = N.xyz;
  o.uv = vec4f(flatXZ, P.w, v);
  o.thick = vec4f(N.w, A.x, A.y, A.z);
  o.k = vec4f(B.x, B.y, B.w, A.w);
  let sw = swellAt(flatXZ, U.camFwd.w, U.wvA.y);
  let wn = smoothstep(-135.0, -70.0, B.z) * (1.0 - smoothstep(60.0, 95.0, B.z)) * smoothstep(0.0, 0.4, B.y) * (1.0 - smoothstep(270.0, 310.0, abs(v)));
  o.sea = vec4f(sw.crest * (1.0 - wn), P.y, 0.0, wn);
  o.clip = project(o.rel);
  return o;
}

@vertex
fn vsSeaW(@builtin(vertex_index) vi: u32) -> VW {
  let j = vi % OA; let i = vi / OA;
  let uu = f32(j) / f32(OA - 1u) * 2.0 - 1.0;
  let theta = U.misc.x + PI * (0.34 * uu + 0.66 * uu * uu * uu);
  let r = 0.8 * pow(220000.0, f32(i) / f32(OR - 1u));
  let off = vec2f(sin(theta), -cos(theta)) * r;
  let xz = U.camSite.xz + off;
  let d = waveDisp(xz, r);
  let sw = swellAt(xz, U.camFwd.w, U.wvA.y * (1.0 - smoothstep(2500.0, 7000.0, r)));
  var rel = vec3f(off.x, -U.camPlanet.w, off.y) + d + sw.d;
  let th = tideHeight(xz.x, xz.y);
  rel.y += th - r * r / (2.0 * RP);
  var o: VW;
  o.rel = rel; o.nrm = vec3f(0.0, 1.0, 0.0);
  o.uv = vec4f(xz, 0.0, 0.0);
  o.thick = vec4f(90.0, 60.0, 1.0, 1000.0);
  o.k = vec4f(0.0);
  o.sea = vec4f(sw.crest, d.y + sw.d.y + th, d.y, 0.0);
  o.clip = project(rel);
  return o;
}

// a stratified threshold: over the frame's sub-frames each pixel samples its coverage evenly, each in its own order
// (a shared order, or a smooth dither pattern, shows as ghost copies or as a weave)
fn stipple(pos: vec2f, salt: u32) -> f32 {
  let h = pcg(u32(pos.x) * 1973u + u32(pos.y) * 92821u + salt * 26699u + u32(U.camSite.w) * 15731u);
  let n = max(1u, u32(round(1.0 / max(U.jitter.w, 0.015625))));
  let bits = firstLeadingBit(n);
  let pow2 = 1u << bits;
  let k = (u32(U.jitter.z) + (h >> 7u)) % pow2;
  return (f32(reverseBits(k) >> (32u - max(bits, 1u))) + rnd(h)) / f32(pow2);
}

fn absorbW(m: f32) -> vec3f { return exp(-vec3f(0.55, 0.064, 0.086) * m); }

// sky light on the new water: the storm's glow arrives with the swells, before the wind uniform has caught up
fn ambW() -> vec3f { return max(ambientUp(), vec3f(0.55, 0.72, 1.0) * U.sunCol.rgb * 0.012 * U.wvA.y); }
// the light of the break in the storm that shines through the water (U.wvB: direction toward it, strength)
fn glowLight() -> vec3f { return vec3f(1.0, 0.86, 0.62) * U.wvB.w; }

// what a ray leaving the open water sees
fn mirrorW(R0: vec3f) -> vec3f {
  var R = R0;
  let skyVis = clamp(1.0 + R.y * 2.5, 0.25, 1.0);
  R.y = abs(R.y);
  let sky = envLookup(normalize(R)) * skyVis;
  return max(sky, vec3f(0.55, 0.72, 0.90) * ambW() * 0.75 * skyVis);
}

// ------------------------------------------------ the barrel: one round opening ahead, water everywhere else
// the middle of the eye: on the tube's axis, where the falling lip meets the sea (U.curl.w: where it starts to throw)
fn eyeCentre() -> vec3f { return vec3f(U.curl.x + 24.0, 23.0, U.curl.w + 36.0); }
const EYE_R = 26.0;
// the sky down the barrel, which is the light that fills it
fn eyeSky() -> vec3f {
  return envLookup(normalize(vec3f(-0.14, 0.10, -1.0))) * 0.55 + envLookup(normalize(vec3f(0.20, 0.28, -1.0))) * 0.45;
}
// a reflected ray inside the barrel: out through the eye, or onto another wall of water
fn barrelEnv(R: vec3f, site: vec3f, rough: f32) -> vec3f {
  let to = eyeCentre() - site;
  let dist = max(length(to), 1.0);
  let l = to / dist;
  let size = atan(EYE_R / max(abs(to.z), 7.0));
  let c = dot(R, l);
  let open = smoothstep(cos(min(size * 1.18 + rough, 2.2)), cos(max(size * 0.72 - rough, 0.02)), c) * smoothstep(0.08, -0.12, R.z);
  // other walls: the curtain to the right glows, the ceiling passes a little light, face and floor are deep water
  let amb = ambW();
  let glow = glowLight();
  let curtain = smoothstep(0.05, 0.85, R.x) * smoothstep(0.92, 0.45, abs(R.y));
  let roof = smoothstep(0.15, 0.85, R.y);
  var wall = vec3f(0.0015, 0.0120, 0.0160) * (amb * 3.0 + glow * 0.4);
  wall += vec3f(0.030, 0.300, 0.270) * (amb * 1.6 + glow * 0.22) * curtain;
  wall += vec3f(0.004, 0.060, 0.050) * (amb * 1.2 + glow * 0.20) * roof;
  // the walls are far from even: bands of thick and thin water
  let n = textureSampleLevel(tNoise, sRep, R * 1.7 + vec3f(site.z / 90.0, 0.13, U.camFwd.w * 0.21), 0.0);
  wall *= 0.55 + 1.2 * sq(clamp((n.r - 0.28) * 1.9, 0.0, 1.0));
  let through = envLookup(normalize(vec3f(R.x, max(R.y, 0.02), R.z)));
  return mix(wall, through, open);
}

@fragment
fn fsWater(in: VW, @builtin(front_facing) ff: bool) -> FOut {
  let dist = length(in.rel);
  let V = -in.rel / dist;
  let t = U.camFwd.w;
  let site = vec3f(U.camSite.x + in.rel.x, U.camPlanet.w + in.rel.y, U.camSite.z + in.rel.z);
  let uv = in.uv.xy;
  let a = in.uv.z;
  let isSea = in.thick.w > 999.0;
  let p = in.k.x; let H = in.k.y; let inner = in.k.z; let crest = in.k.w;
  let wv = in.sea.w;
  let toTip = in.thick.w;
  let sheet = in.thick.y;
  let lightPath = in.thick.x;
  // coordinates ON the breaker: metres along the flow and along the crest. Every texture of the wave uses these, so
  // nothing is stretched where the sheet turns over (a map by flat position squeezed the whole ceiling into a line)
  let s = vec2f(a - 8.5 * t, uv.y);
  let u = site.x - U.curl.x;
  // ---- the lip frays into ribbons and drops before it ends
  let tipW = select(exp(-toTip / 6.0) * smoothstep(0.12, 0.45, p), 0.0, isSea);
  let tear = textureSample(tLace, sAni, vec2f(uv.y / 21.0 + 0.13, (a - 15.0 * t) / 47.0));
  let tear2 = textureSample(tLace, sAni, vec2f(uv.y / 7.3 + 0.57, (a - 19.0 * t) / 18.0));
  // falling water in the curtain: a little longer than wide, running down to the sea
  let rope = textureSample(tLace, sAni, vec2f((a - 17.0 * t) / 34.0, uv.y / 12.0) + 0.37);
  let rope2 = textureSample(tLace, sAni, vec2f((a - 21.0 * t) / 13.0, uv.y / 5.0) + 0.71);
  // (U.wvC.w is 0 in the film; 1 is the closure measurement's "solid water" pass: no holes torn anywhere)
  let solid = U.wvC.w > 0.5;
  if (tipW > 0.03 && !solid) {
    let cover = clamp(1.25 - tipW * 1.45 + (tear.b - 0.5) * 1.3 + (tear2.g - 0.35) * 1.1, 0.0, 1.0);
    if (cover < stipple(in.clip.xy, 1u)) { discard; }
  }
  // the breaker's mesh takes over from the flat sea sample by sample as the wave begins to rise (and hands it back as it
  // dies): its water is shaded differently, and switching the whole patch at once showed as a one-frame change
  let meshIn = smoothstep(0.001, 0.12, U.curl.z);
  if (!isSea && !solid && meshIn < 0.999 && stipple(in.clip.xy, 7u) >= meshIn) { discard; }
  // how much of the curtain is torn open here (real holes: the sea and sky behind show through). Mapped by height, so
  // that the two skins of the sheet open in the same places
  let fallY = textureSample(tLace, sAni, vec2f((site.y + 14.0 * t) / 41.0, uv.y / 15.0) + 0.11);
  let fallY2 = textureSample(tLace, sAni, vec2f((site.y + 18.0 * t) / 15.0, uv.y / 5.5) + 0.53);
  let sheetN = clamp((fallY.b - 0.5) * 2.1 + (fallY2.g - 0.35) * 1.1 + 0.5, 0.0, 1.0);
  var veil = 0.0;
  if (!isSea) {
    let thin = smoothstep(10.5, 3.5, sheet) * smoothstep(0.62, 0.92, p);
    veil = thin * (0.04 + 0.36 * smoothstep(0.50, 0.12, sheetN)) * smoothstep(3.0, 9.0, site.y) * smoothstep(34.0, 42.0, u);
    if (!solid && veil > 0.0 && veil > stipple(in.clip.xy, 2u)) { discard; }
  } else if (U.curl.z > 0.001) {
    // the patch grown from the same surface replaces this rectangle
    let v = uv.y - U.curl.y; let ux = uv.x - U.curl.x;
    if (abs(v) < 314.0 && ux > -150.0 && ux < 90.0 && (meshIn >= 0.999 || stipple(in.clip.xy, 7u) < meshIn)) { discard; }
  }

  // ---- shared: FFT slopes of the open sea, swells
  let foot = dist * U.camUp.w * 2.0 * U.res.w / max(abs(V.y), 0.08);
  let f1 = (1.0 - smoothstep(700.0, 2600.0, dist)) * (1.0 - smoothstep(1.6, 4.5, foot));
  let f2 = (1.0 - smoothstep(90.0, 320.0, dist)) * (1.0 - smoothstep(0.3, 1.0, foot));
  let high = smoothstep(150.0, 900.0, U.camPlanet.w);
  let far0 = max(smoothstep(1200.0, 5000.0, dist), high);
  let d0 = derivSmooth(uv / CASC.x + 0.5 / 256.0, 0);
  let d1 = derivSmooth(uv / CASC.y + 0.5 / 256.0, 1);
  let d2 = textureSampleLevel(tDeriv, sRep, uv / CASC.z + 0.5 / 256.0, 2, 0.0);
  // the 233 m tile shows as a lattice from above: cross it with a turned copy of itself
  let ruv1 = vec2f(uv.x * 0.809 + uv.y * 0.588, uv.y * 0.809 - uv.x * 0.588) / (CASC.y * 1.43);
  let dr1 = textureSampleLevel(tDeriv, sRep, ruv1 + 0.19, 1, 0.0);
  let ruv0 = vec2f(uv.x * 0.737 + uv.y * 0.676, uv.y * 0.737 - uv.x * 0.676) / (CASC.x * 1.63);
  let dr0 = textureSampleLevel(tDeriv, sRep, ruv0 + 0.37, 0, 0.0);
  let slope1 = mix(d1.xy, (d1.xy + dr1.xy) * 0.6, high);
  let slope = mix(d0.xy, (d0.xy + dr0.xy) * 0.55, far0) + slope1 * f1 + d2.xy * f2;
  let sw = swellAt(uv, t, U.wvA.y);
  let wind = max(U.wind.y, U.wvA.y);
  // how much this pixel is breaker (1) or open sea (0)
  let onWave = select(smoothstep(0.08, 0.75, wv), 0.0, isSea);

  // ---- the open sea's normal
  let seaUV = vec2f((uv.x - 7.0 * t) / 17.0, (uv.y + 0.9 * t) / 15.0);
  let shift = vec2f(0.37 - t * 0.19, 0.11 + t * 0.07);
  let ripSea = textureSample(tRip, sAni, seaUV).xy * 0.9 + textureSample(tRip, sAni, seaUV * 3.7 + shift).xy * 0.7;
  var Ng = select(normalize(in.nrm), vec3f(0.0, 1.0, 0.0), isSea);
  if (!isSea && dot(Ng, V) < 0.0) { Ng = -Ng; }
  let ss = slope + sw.slope * select(1.0 - smoothstep(0.0, 0.5, wv), (1.0 - smoothstep(2500.0, 7000.0, dist)) * (1.0 - 0.68 * smoothstep(110.0, 420.0, U.camPlanet.w)), isSea) + ripSea * 0.12 * wind;
  var Nsea = normalize(vec3f(-ss.x, 1.0, -ss.y));
  if (!isSea) { Nsea = normalize(Ng + vec3f(-ss.x, 0.0, -ss.y)); }

  // ---- the breaker's normal: its shape, then chop and ripples laid on the surface itself
  let curtainness = select(smoothstep(11.0, 5.0, sheet) * smoothstep(0.55, 0.9, p) * smoothstep(34.0, 42.0, u), 0.0, isSea);
  let w1 = derivSmooth(vec2f(s.x * 0.97 + s.y * 0.24, s.y * 0.97 - s.x * 0.24) / (CASC.y * 0.62) + 0.5 / 256.0, 1);
  let w2 = textureSampleLevel(tDeriv, sRep, s / CASC.z + 0.5 / 256.0, 2, 0.0);
  let w3 = textureSampleLevel(tDeriv, sRep, vec2f(s.y * 0.96 - s.x * 0.28, s.x * 0.96 + s.y * 0.28) / (CASC.z * 0.37) + 0.31, 2, 0.0);
  let r1 = textureSample(tRip, sAni, s / 13.0).xy;
  let r2 = textureSample(tRip, sAni, vec2f(s.y, s.x) / 4.3 + shift).xy;
  var chop = w1.xy * 0.55 * f1 + w2.xy * 0.70 * f2 + w3.xy * 0.36 * (1.0 - smoothstep(30.0, 110.0, dist)) + r1 * 0.12 + r2 * 0.075 * (1.0 - smoothstep(80.0, 260.0, dist));
  var t1 = cross(Ng, vec3f(0.0, 0.0, 1.0));
  t1 = normalize(select(vec3f(1.0, 0.0, 0.0), t1, dot(t1, t1) > 1e-6));
  let t2 = normalize(cross(t1, Ng));
  // the curtain is falling water: ridged along the fall rather than rippled
  let Nwv = normalize(Ng - t1 * chop.x * (1.0 - 0.65 * curtainness) - t2 * (chop.y * (1.0 - 0.35 * curtainness) + (sheetN - 0.5) * 0.30 * curtainness));
  var N = normalize(mix(Nsea, Nwv, onWave));
  if (dot(N, V) < 0.03) { N = normalize(N + V * (0.05 - dot(N, V))); }
  let NV = max(dot(N, V), 0.03);
  let F = 0.02 + 0.98 * pow(1.0 - NV, 5.0);
  let R = reflect(-V, N);

  // ---- light
  let amb = ambW();
  let sun = U.sun.xyz;
  let sunL = surfaceSunLight(vec3f(site.x, max(site.y, 0.0), site.z));
  let glow = glowLight();
  let Ld = U.wvB.xyz;
  // how far inside the barrel this point is: behind the eye, on the walls that face the axis
  let deepIn = site.z - (U.curl.w + 36.0);
  var enclosed = 0.0;
  if (!isSea) { enclosed = inner * smoothstep(-10.0, 16.0, deepIn) * smoothstep(0.35, 0.85, p) * (1.0 - smoothstep(0.35, 0.8, in.thick.z)); }
  // the floor in front of the face is under the roof too
  if (!isSea) { enclosed = max(enclosed, smoothstep(-10.0, 16.0, deepIn) * smoothstep(0.7, 0.95, p) * smoothstep(7.0, 1.0, site.y) * smoothstep(58.0, 46.0, u) * smoothstep(-8.0, 4.0, u)); }
  // the light that comes in at the eye
  let eSky = eyeSky();
  let toEye = eyeCentre() - site;
  let eyeD = max(length(toEye), 1.0);
  let eL = toEye / eyeD;
  let omega = EYE_R * EYE_R / (EYE_R * EYE_R + 0.7 * eyeD * eyeD);
  let eyeIrr = eSky * omega * clamp(dot(N, eL) * 0.6 + 0.4, 0.0, 1.0) * enclosed;

  // ======== the breaker's water
  let into = max(dot(-V, Ld), 0.0);
  let fwd = 0.35 + 1.9 * into * into * into;
  // thick and thin water, in rounded patches carried with the flow
  let nz = textureSampleLevel(tNoise, sRep, vec3f(s.x / 61.0, s.y / 53.0, 0.37 + t * 0.03), 0.0);
  let nz2 = textureSampleLevel(tNoise, sRep, vec3f(s.x / 19.0, s.y / 17.0, 0.71 - t * 0.05), 0.0);
  let lumpy = clamp((nz.r - 0.5) * 2.2 + (nz2.g - 0.5) * 1.4 + 0.5, 0.0, 1.0);
  let uneven = 0.78 + 0.44 * lumpy;
  let falls = clamp((rope.b - 0.5) * 2.0 + (rope2.g - 0.35) * 1.2 + 0.5, 0.0, 1.0);
  var body = vec3f(0.0006, 0.0062, 0.0105) * (amb * 3.0 + glow * 0.30 + sunL * 0.10);
  // the barrel is lit from the side by its own curtain: every ripple on the face turns toward it or away
  if (!isSea) {
    let side = max(dot(N, normalize(vec3f(0.80, 0.52, -0.30))), 0.0);
    body += vec3f(0.0022, 0.040, 0.046) * (amb * 1.5 + glow * 0.16) * (0.12 + 1.5 * side * side * side) * (0.75 + 0.5 * lumpy) * inner * wv;
  }
  // deep water lit from the eye, a little greener than the dark
  body += vec3f(0.004, 0.050, 0.058) * eyeIrr * 0.9;
  if (!isSea) {
    // light that has come through the whole wave from the break in the storm behind it
    let T1 = lightPath * uneven;
    // (not on the floor, which is the sea itself and not a sheet: the path there jumps and drew a straight edge)
    body += glow * absorbW(T1) * smoothstep(70.0, 14.0, T1) * fwd * 0.22 * vec3f(0.45, 0.92, 0.90) * wv * smoothstep(4.0, 22.0, site.y);
    // through the thin lip: the sky behind it, coloured by the water it crossed
    let T2 = sheet * mix(uneven, 0.25 + 1.9 * sheetN, curtainness);
    let thinK = smoothstep(24.0, 3.0, T2) * smoothstep(0.2, 0.7, p) * wv;
    var bk = -V + (N - Ng) * 0.9;
    bk.y = abs(bk.y) + 0.10;
    let behind = envLookup(normalize(bk));
    // (from outside, what lies behind the sheet is the dark of the tube, not the sky)
    body += absorbW(T2 * 1.05) * thinK * (behind * 0.55 + glow * 0.17 * vec3f(0.55, 1.0, 0.92) + amb * 0.55) * mix(1.0, 1.55 - 1.15 * sheetN, curtainness) * mix(mix(1.0, 0.42, smoothstep(0.7, 0.95, p)), 1.0, inner);
    // the roof of the tube is lit from above: emerald where it thins
    let roof = smoothstep(34.0, 52.0, site.y) * smoothstep(30.0, 6.0, T2);
    body += (glow * 0.030 + amb * 0.20) * vec3f(0.004, 0.40, 0.34) * roof * uneven * uneven * wv * inner;
    // the upper face thins toward the crest
    body += (glow * 0.012 + amb * 0.06) * vec3f(0.002, 0.30, 0.30) * smoothstep(12.0, 50.0, site.y) * uneven * wv;
  }
  // the chop's crests are thin: light comes through them
  let crestK = clamp((w1.xy.x * w1.xy.x + w2.xy.y * w2.xy.y) * 2.2 + 0.2 * lumpy - 0.05, 0.0, 1.0);
  body += (glow * 0.04 + amb * 0.18 + eyeIrr * 0.12) * vec3f(0.006, 0.16, 0.14) * crestK;
  // reflection
  var refl = mirrorW(R) * mix(1.0, 0.55 + 0.45 * smoothstep(-0.6, 0.1, Ng.y), onWave);
  if (enclosed > 0.001) { refl = mix(refl, barrelEnv(R, site, 0.04 + 0.30 * curtainness), enclosed); }
  refl = mix(refl, dot(refl, vec3f(0.30, 0.55, 0.15)) * vec3f(0.52, 1.05, 1.12), 0.80 * curtainness);
  let rough = clamp(0.05 + (1.0 - f2) * 0.035 + (1.0 - f1) * 0.09 + dist * 2.0e-7, 0.03, 0.4);
  let a2 = rough * rough;
  let Hs = normalize(V + sun);
  let NH = max(dot(N, Hs), 0.0); let NL = max(dot(N, sun), 0.0);
  let D = a2 / (PI * sq(NH * NH * (a2 - 1.0) + 1.0));
  let spec = D * (0.02 + 0.98 * pow(1.0 - max(dot(V, Hs), 0.0), 5.0)) / (4.0 * NV + 0.08);
  var waveCol = body * (1.0 - F) + refl * F + sunL * spec * NL * (1.0 - enclosed * 0.9) * (1.0 - 0.6 * inner * onWave);
  // glints of the eye on the ripples
  {
    let h2 = normalize(V + eL);
    let b2 = 0.020 + 0.10 * curtainness;
    let d = b2 / (PI * sq(sq(max(dot(N, h2), 0.0)) * (b2 - 1.0) + 1.0));
    let fr = 0.02 + 0.98 * pow(1.0 - max(dot(V, h2), 0.0), 5.0);
    waveCol += eSky * omega * enclosed * d * fr * max(dot(N, eL), 0.0) * 0.17 / (NV + 0.12) * (1.0 - 0.92 * curtainness);
  }

  // ---- foam on the breaker: thin torn streaks drawn along the flow, white water where the lip goes in
  let low = smoothstep(26.0, 2.0, site.y);
  let patchA = textureSample(tLace, sAni, vec2f((a - 8.5 * t) / 118.0, uv.y / 61.0) + 0.23).b;
  let patchB = textureSample(tLace, sAni, vec2f((a - 8.5 * t) / 41.0, uv.y / 23.0) + 0.61).b;
  let lace = textureSample(tLace, sAni, vec2f((a - 8.5 * t) / 25.0, (uv.y + 0.12 * a) / 13.0));
  let lace2 = textureSample(tLace, sAni, vec2f((a - 8.5 * t) / 9.5, (uv.y + 0.10 * a) / 6.0) + vec2f(0.31, 0.77));
  let thread = max(lace.r * 0.85, lace2.r * 0.75);
  var cover = 0.0;
  var white = 0.0;
  let nzC = textureSampleLevel(tNoise, sRep, vec3f((a - 12.0 * t) / 23.0, uv.y / 13.0, 0.83), 0.0);
  if (!isSea) {
    // sparse lace on the face and roof, thicker toward the foot
    cover = smoothstep(0.52, 0.74, patchA * 0.55 + patchB * 0.45) * (0.34 + 0.34 * low) * inner + low * low * inner * 0.10;
    cover += (1.0 - inner) * (smoothstep(0.50, 0.74, patchA) * 0.40 + crest * (0.20 + 0.6 * smoothstep(0.46, 0.70, patchB)));
    cover += smoothstep(10.0, 1.0, site.y) * smoothstep(30.0, 56.0, u) * smoothstep(0.42, 0.72, patchB) * 0.5;
    // white water: the falling edge, the crest, where the curtain goes in and the collapsed end
    white = tipW * smoothstep(0.30, 0.78, tear.b * 0.7 + tear2.g * 0.6) * 1.30;
    white += exp(-toTip / 2.2) * smoothstep(0.15, 0.4, p) * 0.85;
    white += crest * smoothstep(0.52, 0.86, patchB + (lace2.g - 0.35) * 0.45 + (lace.r - 0.35) * 0.3) * 1.05;
    let land = smoothstep(0.80, 0.97, p);
    // the splash line: churned white along the foot of the curtain, on both sides of it
    let churn = clamp(rope2.g * 1.2 + lace2.r * 0.6 + (patchB - 0.5) * 1.4, 0.0, 1.3);
    let line = smoothstep(11.0, 1.5, abs(u - 51.0 + (patchB - 0.5) * 11.0)) * smoothstep(9.0, 0.5, site.y);
    white += land * line * (0.12 + 1.05 * churn) * smoothstep(0.20, 0.80, thread + lace2.g * 0.55 + (patchB - 0.5) * 0.8);
    // falling water: ragged white ropes low in the curtain and along its outside
    // (torn into clumps: unbroken ropes from top to bottom read as brush strokes)
    let clump = smoothstep(0.30, 0.68, patchB + (lace2.g - 0.35) * 0.9 + (nzC.r - 0.5) * 1.1);
    white += curtainness * smoothstep(0.62, 0.95, falls) * (0.12 + 0.75 * smoothstep(24.0, 3.0, site.y)) * mix(0.35, 1.25, clump);
    white += (1.0 - inner) * smoothstep(34.0, 6.0, toTip) * smoothstep(0.2, 0.55, p) * smoothstep(0.45, 0.80, falls) * clump * 0.7;
    white += (1.0 - inner) * smoothstep(15.0, 1.0, site.y) * smoothstep(40.0, 52.0, u) * smoothstep(0.80, 0.97, p) * smoothstep(0.25, 0.70, clump + (lace.r - 0.35) * 0.6) * 0.9;
    let broke = smoothstep(U.wvC.y - 30.0, U.wvC.y + 34.0, uv.y) * smoothstep(-48.0, 4.0, u) * smoothstep(0.2, 0.6, H);
    white += broke * (0.25 + 0.95 * smoothstep(0.30, 0.70, patchB + (lace2.g - 0.3) * 0.7));
    white *= wv;
  }
  cover *= 1.0 - 0.65 * curtainness;
  var foam = smoothstep(1.02 - cover, 1.38 - cover * 0.7, thread + lace2.g * 0.20 + cover * 0.20);
  // fine bubbles gathered in the patches
  foam += smoothstep(0.55, 0.92, lace2.g) * smoothstep(0.10, 0.55, cover) * 0.45;
  foam = clamp(foam * smoothstep(0.02, 0.22, cover) + white * (0.78 + 0.35 * lace2.g), 0.0, 1.0);
  var foamL = amb * 1.35 + sunL * (0.25 * NL + 0.07) / PI + eyeIrr * 0.20;
  foamL *= mix(vec3f(1.0), vec3f(0.34, 0.52, 0.55), enclosed * (1.0 - 0.5 * omega));
  foamL += glow * absorbW(sheet * 1.4) * vec3f(0.72, 0.95, 0.85) * 0.12 * wv;
  let waveFoamCol = vec3f(0.74, 0.83, 0.87) * foamL * (0.52 + 0.45 * lace2.g + 0.40 * lace2.r);
  waveCol = mix(waveCol, waveFoamCol, foam * 0.92);

  // ======== the open sea
  var seaCol = vec3f(0.0);
  let turned = vec2f(uv.x * 0.80 + uv.y * 0.60, uv.y * 0.80 - uv.x * 0.60);
  let warpA = textureSample(tLace, sAni, turned / 233.0 + 0.63).b - 0.5;
  let warpB = textureSample(tLace, sAni, uv.yx / 171.0 + 0.19).b - 0.5;
  let seaFoamUV = vec2f((uv.x - 9.0 * t) / 62.0, uv.y / 47.0) + vec2f(warpA, warpB) * 1.7;
  let lw = textureSample(tLace, sAni, seaFoamUV);
  let lw2 = textureSample(tLace, sAni, seaFoamUV * vec2f(2.7, 3.1) + vec2f(0.31, 0.77));
  let big = textureSample(tLace, sAni, turned / 540.0 + vec2f(-t * 0.006, 0.0)).b;
  let mid = textureSample(tLace, sAni, vec2f((uv.x - 11.0 * t) / 197.0, uv.y / 143.0) + 0.41).b;
  let streak = textureSample(tLace, sAni, vec2f((uv.x - 11.0 * t) / 173.0, (uv.y + uv.x * 0.09) / 71.0)).a;
  if (onWave < 0.999) {
    let crestK0 = select(in.sea.x * (1.0 - wv), clamp(sw.crest * 1.25 + in.sea.z / 10.0 - 0.25, 0.0, 1.0), isSea);
    var sb = vec3f(0.0010, 0.0090, 0.0120) * (sunL * 0.20 + amb * 2.6 + glow * 0.30);
    let steep = clamp(1.25 - abs(N.y), 0.2, 1.0);
    sb += glow * vec3f(0.010, 0.17, 0.115) * crestK0 * crestK0 * steep * fwd * 0.60;
    sb += amb * vec3f(0.006, 0.075, 0.060) * crestK0 * 1.6;
    var srefl = mirrorW(R);
    if (enclosed > 0.001) { srefl = mix(srefl, barrelEnv(R, site, 0.04), enclosed); }
    seaCol = sb * (1.0 - F) + srefl * F + sunL * spec * NL * (1.0 - enclosed * 0.7);
    // climbing out: the break in the storm lies across the whole sea below
    let opened = U.wvA.w * smoothstep(60.0, 320.0, U.camPlanet.w);
    seaCol += (amb * vec3f(0.010, 0.060, 0.062) * 3.0 + srefl * 0.035) * opened * (0.6 + 0.8 * clamp(in.sea.x, 0.0, 1.0));
    let jac0 = mix(d0.z, max(d0.z, dr0.z), far0);
    let jac1 = mix(d1.z, max(d1.z, dr1.z), high);
    let J = min(jac0, mix(1.0, jac1, f1));
    // whitecaps and wind streaks of the open sea
    var seaCover = smoothstep(0.80, 0.18, J) * 0.9;
    // wind streaks: seen from above they would comb the sea with parallel lines
    seaCover += smoothstep(0.62, 0.84, streak) * smoothstep(0.40, 0.68, mid) * 0.55 * (1.0 - smoothstep(2000.0, 9000.0, dist)) * (1.0 - 0.9 * smoothstep(35.0, 150.0, U.camPlanet.w));
    seaCover += smoothstep(0.62, 0.92, crestK0) * smoothstep(0.44, 0.66, mid + (lw2.b - 0.5) * 0.5) * 1.1 * (1.0 - 0.8 * smoothstep(60.0, 260.0, U.camPlanet.w));
    seaCover *= mix(1.0, 0.2 + 1.5 * smoothstep(0.36, 0.66, big), far0);
    seaCover *= wind * (1.0 - wv);
    let web = max(lw.r, lw2.r * 0.8);
    let bub = lw2.g;
    var sf = smoothstep(1.00 - seaCover, 1.34 - seaCover * 0.75, web + bub * 0.12 + seaCover * 0.22) * (0.84 + 0.16 * bub);
    // under the climbing, fast camera the open sea's lace smears into lines: keep it faint there
    let aloft = (1.0 - wv) * smoothstep(60.0, 170.0, U.camPlanet.w);
    sf = max(sf, smoothstep(0.72, 1.15, seaCover) * (0.38 + 0.55 * web + 0.18 * bub));
    sf = clamp(sf * smoothstep(0.02, 0.25, seaCover), 0.0, 1.0);
    // far away the pattern is its own average; from altitude too, where its tile would line the sea with rows of dashes
    let flatten = max(smoothstep(1.2, 5.0, foot), aloft);
    sf = mix(sf, clamp(seaCover * 0.34, 0.0, 1.0), flatten);
    // foam is a rough white volume: lit by the sky, the sun and what comes through from behind
    var sfL = amb * (1.25 + 2.7 * wind * (1.0 - smoothstep(300.0, 3000.0, dist)));
    sfL += sunL * (0.25 * NL + 0.07) / PI;
    let seaFoamCol = vec3f(0.76, 0.84, 0.88) * sfL * (0.72 + 0.40 * lw2.g);
    seaCol = mix(seaCol, seaFoamCol, sf * 0.94);
  }
  var col = mix(seaCol, waveCol, onWave);

  // ---- lightning on the water
  let nl = i32(U.flags.y);
  for (var i = 0; i < nl; i++) {
    let lp = U.lights[i * 2]; let lc = U.lights[i * 2 + 1];
    let to = lp.xyz - in.rel;
    let dd = length(to); let L = to / dd;
    let fall = lc.rgb * (lp.w * lp.w / (dd * dd + lp.w * lp.w));
    let h2 = normalize(V + L);
    // a broad, soft highlight (a needle-sharp one breaks into grain on the ripples); the barrel's walls shade it
    col += fall * (pow(max(dot(N, h2), 0.0), 60.0) * 0.55 + 0.012 + foam * 0.25 * max(dot(N, L), 0.0)) * (1.0 - 0.85 * enclosed);
  }
  // while this window opens and closes, the sea is handed over from and back to the film's usual water
  if (U.wvA.z < 0.999) {
    var s0: VSea;
    s0.clip = in.clip; s0.rel = in.rel; s0.uv = uv; s0.height = in.sea.z; s0.nrm = Ng; s0.curlW = 0.0;
    let old = shadeSea(s0, !isSea, ff);
    col = mix(old.col.rgb, col, U.wvA.z);
  }
  var o: FOut;
  o.col = vec4f(col, 1.0); o.dist = vec4f(dist, 0.0, 0.0, 0.0);
  return o;
}

// ------------------------------------------------ baked tileable textures for the foam and the ripples
@group(0) @binding(20) var bakeOut: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(21) var bakeSrc: texture_2d<f32>;
@group(0) @binding(22) var ripOut: texture_storage_2d<rgba16float, write>;

fn tileHash(c: vec2i, period: i32, salt: u32) -> vec2f {
  let w = vec2u(vec2i((c.x % period + period) % period, (c.y % period + period) % period));
  let h = pcg((w.x * 73856093u) ^ (w.y * 19349663u) ^ (salt * 83492791u));
  return vec2f(rnd(h), rnd(h + 17u));
}
fn tileNoise(p: vec2f, period: i32, salt: u32) -> f32 {
  let q = p * f32(period);
  let i = vec2i(floor(q)); let f = fract(q); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(tileHash(i, period, salt).x, tileHash(i + vec2i(1, 0), period, salt).x, u.x),
             mix(tileHash(i + vec2i(0, 1), period, salt).x, tileHash(i + vec2i(1, 1), period, salt).x, u.x), u.y);
}
// distance to the nearest and second nearest of the points of a tiling lattice
fn tileCells(p: vec2f, period: i32, salt: u32) -> vec2f {
  let q = p * f32(period);
  let i = vec2i(floor(q)); let f = fract(q);
  var d = vec2f(8.0);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let g = vec2i(x, y);
    let c = vec2f(g) + tileHash(i + g, period, salt) - f;
    let l = length(c);
    if (l < d.x) { d = vec2f(l, d.x); } else if (l < d.y) { d.y = l; }
  } }
  return d;
}
@compute @workgroup_size(8, 8)
fn bakeFoam(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(bakeOut));
  if (any(vec2f(id.xy) >= size)) { return; }
  let p = (vec2f(id.xy) + 0.5) / size;
  let warp = vec2f(tileNoise(p, 6, 1u), tileNoise(p, 6, 2u)) - 0.5 + (vec2f(tileNoise(p, 17, 3u), tileNoise(p, 17, 4u)) - 0.5) * 0.45;
  // lace: the walls between cells, at two sizes, torn here and there
  let a = tileCells(p + warp * 0.11, 9, 11u);
  let b = tileCells(p + warp * 0.07, 23, 12u);
  let c = tileCells(p + warp * 0.04, 55, 13u);
  var web = 1.0 - smoothstep(0.0, 0.19, a.y - a.x);
  web = max(web, (1.0 - smoothstep(0.0, 0.22, b.y - b.x)) * 0.8);
  web = max(web, (1.0 - smoothstep(0.0, 0.30, c.y - c.x)) * 0.45);
  web *= 0.35 + 0.9 * smoothstep(0.28, 0.68, tileNoise(p, 13, 5u) * 0.65 + tileNoise(p, 37, 6u) * 0.35);
  // bubbles
  let d = tileCells(p + warp * 0.02, 96, 21u);
  let e = tileCells(p, 210, 22u);
  let bub = clamp(smoothstep(0.42, 0.08, d.x) * tileNoise(p, 24, 7u) * 1.5 + smoothstep(0.5, 0.15, e.x) * 0.5 * tileNoise(p, 48, 8u), 0.0, 1.0);
  // patches
  var fb = 0.0; var amp = 0.5; var per = 5;
  for (var o = 0; o < 6; o++) { fb += tileNoise(p + warp * 0.05, per, 31u + u32(o)) * amp; per *= 2; amp *= 0.56; }
  fb = clamp((fb / 1.0 - 0.5) * 1.5 + 0.5, 0.0, 1.0);
  // streaks: drawn out along x
  var st = 0.0; amp = 0.55; var q = 1;
  for (var o = 0; o < 4; o++) {
    let sx = 4 * q; let sy = 26 * q;
    let g = vec2f(p.x * f32(sx), (p.y + warp.y * 0.03) * f32(sy));
    let i = vec2i(floor(g)); let f = fract(g); let w = f * f * (3.0 - 2.0 * f);
    var h = array<f32, 4>();
    for (var c = 0; c < 4; c++) {
      let cx = u32((i.x + (c & 1)) % sx); let cy = u32((((i.y + (c >> 1)) % sy) + sy) % sy);
      h[c] = rnd(pcg((cx * 7919u) ^ (cy * 104729u) ^ u32(o)));
    }
    st += mix(mix(h[0], h[1], w.x), mix(h[2], h[3], w.x), w.y) * amp;
    q *= 2; amp *= 0.55;
  }
  st = clamp((st - 0.55) * 1.7 + 0.5, 0.0, 1.0);
  textureStore(bakeOut, id.xy, vec4f(web, bub, fb, st));
}
@compute @workgroup_size(8, 8)
fn bakeDown(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(bakeOut);
  if (any(id.xy >= size)) { return; }
  let i = vec2i(id.xy) * 2;
  textureStore(bakeOut, id.xy, (textureLoad(bakeSrc, i, 0) + textureLoad(bakeSrc, i + vec2i(1, 0), 0) + textureLoad(bakeSrc, i + vec2i(0, 1), 0) + textureLoad(bakeSrc, i + vec2i(1, 1), 0)) * 0.25);
}
// ripples: a sum of short waves with whole numbers of periods, mostly running one way; slopes are stored
@compute @workgroup_size(8, 8)
fn bakeRipple(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(ripOut));
  if (any(vec2f(id.xy) >= size)) { return; }
  let p = (vec2f(id.xy) + 0.5) / size;
  let warp = vec2f(tileNoise(p, 5, 41u), tileNoise(p, 5, 42u)) - 0.5;
  var s = vec2f(0.0); var h = 0.0;
  for (var i = 0u; i < 90u; i++) {
    let m = 3.0 + 44.0 * pow(rnd(i * 5u + 1u), 1.6);
    let ang = (rnd(i * 5u + 2u) - 0.5) * 3.4;
    let k = round(vec2f(cos(ang), sin(ang)) * m);
    if (abs(k.x) + abs(k.y) < 1.0) { continue; }
    let ph = TAU * (dot(k, p + warp * 0.035) + rnd(i * 5u + 3u));
    let amp = pow(length(k), -1.25);
    s += k * amp * -sin(ph);
    h += cos(ph) * amp;
  }
  textureStore(ripOut, id.xy, vec4f(s * 0.30, h, 0.0));
}
@group(0) @binding(23) var ripSrc: texture_2d<f32>;
@compute @workgroup_size(8, 8)
fn bakeDownF(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(ripOut);
  if (any(id.xy >= size)) { return; }
  let i = vec2i(id.xy) * 2;
  textureStore(ripOut, id.xy, (textureLoad(ripSrc, i, 0) + textureLoad(ripSrc, i + vec2i(1, 0), 0) + textureLoad(ripSrc, i + vec2i(0, 1), 0) + textureLoad(ripSrc, i + vec2i(1, 1), 0)) * 0.25);
}

// ------------------------------------------------ clouds of spray: soft billboards, stochastically transparent
// (over the 32 sub-frames each pixel is covered in proportion to the puff's density, and moves with it)
struct VPuff {
  @builtin(position) clip: vec4f,
  @location(0) rel: vec3f,
  @location(1) q: vec2f,
  @location(2) @interpolate(flat) k: vec4f,    // density, kind, seed, size
}
const PUFF_N = 11000u;

// the spit: when the back of the tube falls in, the air trapped in it blows a blast of spray out through the mouth.
// Returns the site position and, in w, how far into its flight a parcel is (-1: not born or gone)
fn spitAt(c1: f32, c2: f32, c3: f32, c4: f32, born: f32, t: f32) -> vec4f {
  let age = t - born;
  if (age < 0.0 || age > 1.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  // it has to overtake a camera that is itself doing 100 m/s
  let v0 = 44.0 + 70.0 * c2;
  let speed = 250.0 + 190.0 * c3;
  let v = v0 - speed * (1.0 - exp(-2.1 * age)) / 2.1;
  // inside the tube it fills the bore; outside the mouth it balloons
  let outK = smoothstep(U.curl.w + 52.0, U.curl.w - 20.0, U.curl.y + v);
  let r = (2.0 + 19.0 * sqrt(c1)) * (1.0 + 0.25 * age + 0.55 * outK);
  let an = TAU * c4;
  return vec4f(U.curl.x + 22.0 + cos(an) * r, max(0.6, 17.0 + sin(an) * r * 0.85 - 5.0 * age * age), U.curl.y + v, age);
}

@vertex
fn vsPuff(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VPuff {
  var corners = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1));
  let q = corners[vi];
  var o: VPuff;
  o.clip = vec4f(2.0, 2.0, 0.0, 1.0); o.rel = vec3f(0.0, 0.0, -1.0); o.q = q; o.k = vec4f(0.0);
  let t = U.camFwd.w;
  let h1 = rnd(ii * 11u + 1u); let h2 = rnd(ii * 11u + 2u); let h3 = rnd(ii * 11u + 3u);
  var kind = 0u;
  if (ii >= 2600u) { kind = 1u; }          // torn off the falling curtain and its leading edge
  if (ii >= 3800u) { kind = 2u; }          // spindrift blown back off the crest
  if (ii >= 5800u) { kind = 3u; }          // the white water of the collapse that follows down the tube
  if (ii >= 7200u) { kind = 4u; }          // the spit (up to PUFF_N)
  let period = select(select(select(1.7, 1.2, kind == 1u), 1.9, kind == 2u), 1.7, kind == 3u) * (0.75 + 0.5 * h2);
  let ph = t / period + h3;
  let age = fract(ph) * period;
  let cyc = u32(max(0.0, floor(ph)));
  let c1 = rnd(ii * 131u + cyc * 7919u); let c2 = rnd(ii * 97u + cyc * 104729u); let c3 = rnd(ii * 53u + cyc * 1299709u);
  let c4 = rnd(ii * 37u + cyc * 15485863u);
  // where on the crest
  var v = (c1 * 2.0 - 1.0) * 250.0;
  if (kind == 0u) { v = -70.0 + c1 * 310.0; }
  // half of the torn spray comes off the edge that is throwing right now
  if (kind == 1u && h1 < 0.55) { v = U.curl.w - U.curl.y - 4.0 + c1 * 46.0; }
  var pos = vec3f(0.0);
  var dens = 0.0;
  var size = 1.0;
  var lensNear = vec2f(7.0, 24.0);
  let n = vec3f(c2 - 0.5, c3 - 0.5, c4 - 0.5);
  let life = age / period;
  var fade = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.55, 1.0, life));
  if (kind == 4u) {
    // one burst, not a cycle
    let born = 8.22 + 0.30 * h1 * h1;
    let sp = spitAt(h2, h3, rnd(ii * 11u + 4u), rnd(ii * 11u + 5u), born, t);
    if (sp.w < 0.0) { return o; }
    pos = sp.xyz;
    size = 0.55 + 3.0 * sp.w + 1.4 * h2 * h2;
    dens = 0.165 * (0.3 + 0.7 * rnd(ii * 11u + 6u));
    fade = smoothstep(0.0, 0.05, sp.w) * (1.0 - smoothstep(0.14, 0.60, sp.w));
    lensNear = vec2f(9.0, 30.0); // it blows past: no mist left hanging on the lens
  } else if (kind == 3u) {
    let z = U.wvC.y + c1 * 55.0 - 10.0;
    v = z - U.curl.y;
    let row = u32(clamp((v / VHALF + 1.0) * 0.5 * f32(NVW - 1u), 0.0, f32(NVW - 1u)));
    let H = vB[row * NSP + u32(J_TIP)].y;
    if (H < 0.35) { return o; }
    // it fills the bore from the floor up, rolling forward
    pos = vec3f(U.curl.x + 5.0 + 40.0 * c2, (1.0 + 33.0 * c3 * c3) * H, z);
    pos += vec3f(n.x * 4.0 * age, (3.0 - 9.0 * c4) * age, -(5.0 + 12.0 * c4) * age);
    size = 2.2 + 3.5 * life + 2.5 * c4;
    dens = 0.55 * smoothstep(6.0, 6.6, t);
    if (pos.y < 0.0) { return o; }
  } else {
    let row = u32(clamp((v / VHALF + 1.0) * 0.5 * f32(NVW - 1u), 0.0, f32(NVW - 1u)));
    var j = u32(J_TIP) + u32(c2 * 12.0) - 6u;
    if (kind == 2u) { j = 66u + u32(c2 * 26.0); }
    let at = row * NSP + j;
    let P = vP[at]; let B = vB[at];
    let p = B.x; let H = B.y;
    if (H < 0.35) { return o; }
    pos = P.xyz;
    if (kind == 0u) {
      // the curtain goes into the sea and throws it up: a low, ragged wall of spume along the splash line, inside the
      // tube and outside it
      let land = smoothstep(0.88, 0.99, p);
      if (land <= 0.0) { return o; }
      let out = c2 < 0.55;
      size = (0.35 + 0.9 * life + 0.7 * c3 * c3) * select(1.0, 1.9, out);
      // keep every puff clear of the sheet itself: a billboard that cuts through water shows a straight edge
      pos = vec3f(U.curl.x + select(46.5 - size - 4.0 * c4, 57.0 + size + 5.0 * c4, out), 0.3 + select(0.0, 0.6 * size, out), pos.z + n.z * 5.0);
      pos.x += (vnoise(vec3f(pos.z / 16.0, 5.5, 2.2)) - 0.5) * 9.0;
      pos.x += (vnoise(vec3f(pos.z / 11.0, 0.3, 1.7)) - 0.5) * 3.0;
      let vel = vec3f(select(-0.5 - 5.0 * c3, 2.0 + 9.0 * c3, out), 2.0 + 12.0 * c3 * c3, (c4 - 0.5) * 7.0);
      pos += vel * age - vec3f(0.0, 5.5 * age * age, 0.0);
      dens = land * 0.34;
    } else if (kind == 1u) {
      let thrown = smoothstep(0.15, 0.5, p);
      if (thrown <= 0.0) { return o; }
      size = 0.4 + 1.7 * life + 0.7 * c4;
      dens = thrown * 0.28;
      if (p > 0.9) {
        // peeling off the outside of the curtain as it falls
        let at2 = row * NSP + 112u + u32(c2 * 44.0);
        pos = vP[at2].xyz + vec3f(size * 0.8 + 0.5, n.y * 3.0, n.z * 3.0);
        pos += vec3f(2.0 + 7.0 * c3, -2.0 - 8.0 * c4, (c2 - 0.5) * 3.0) * age - vec3f(0.0, 3.5 * age * age, 0.0);
        dens *= 0.6;
      } else {
        pos += vec3f(n.x * 2.5, n.y * 2.5, n.z * 3.0) + vec3f(3.0 + 8.0 * c2, 2.0 - 9.0 * c3, (c4 - 0.5) * 5.0) * age - vec3f(0.0, 3.5 * age * age, 0.0);
      }
    } else {
      // the wind rips the crest off and flings it back
      let gust = smoothstep(0.30, 0.70, vnoise(vec3f((U.curl.y + v) / 31.0, t * 0.9, 3.0)));
      pos += vec3f(n.x * 3.0, n.y * 1.5, n.z * 3.0) + vec3f(-(11.0 + 19.0 * c2), 3.5 + 9.0 * c3, (c4 - 0.5) * 6.0) * age + vec3f(2.0 * age * age, -3.0 * age * age, 0.0);
      size = 0.8 + 4.6 * life + c3;
      dens = gust * 0.34 * smoothstep(0.4, 0.9, H);
    }
    if (pos.y < 0.0) { return o; }
  }
  let cam = vec3f(U.camSite.x, U.camPlanet.w, U.camSite.z);
  var rel = pos - cam;
  let off = pos.xz - cam.xz;
  rel.y -= dot(off, off) / (2.0 * RP);
  let d = length(rel);
  // never a veil against the lens
  dens *= fade * smoothstep(lensNear.x, lensNear.y, d) * smoothstep(2.0, 0.0, size / max(d, 1.0) * 3.0 - 0.1);
  if (dens <= 0.004) { return o; }
  var ax = U.camRight.xyz; var ay = U.camUp.xyz; var sx = size; var sy = size;
  if (kind == 0u) { sx = size * 0.72; sy = size * 1.35; }
  if (kind == 2u || kind == 4u) {
    // a billboard turned along the wind (or the blast): a torn streamer, not a ball
    let wd = select(vec3f(-1.0, 0.28, 0.0), vec3f(0.0, 0.0, -1.0), kind == 4u);
    var flat = vec2f(dot(wd, U.camRight.xyz), dot(wd, U.camUp.xyz));
    // the blast runs away from the lens: on screen its streaks all point at where it is heading
    let zc = max(dot(rel, U.camFwd.xyz), 1.0);
    if (kind == 4u) { flat -= vec2f(dot(rel, U.camRight.xyz), dot(rel, U.camUp.xyz)) / zc * dot(wd, U.camFwd.xyz); }
    let l = length(flat);
    let f = smoothstep(0.40, 0.95, l);
    if (f > 0.0) {
      let e = flat / l;
      ax = U.camRight.xyz * e.x + U.camUp.xyz * e.y;
      ay = U.camUp.xyz * e.x - U.camRight.xyz * e.y;
      sx = size * (1.0 + select(1.8, 1.1, kind == 4u) * f); sy = size * (1.0 - select(0.38, 0.28, kind == 4u) * f);
    }
  }
  rel += ax * q.x * sx + ay * q.y * sy;
  o.rel = rel;
  o.clip = project(rel);
  o.k = vec4f(dens, f32(kind), rnd(ii * 7u + cyc), size);
  return o;
}

@fragment
fn fsPuff(in: VPuff) -> FOut {
  let r = length(in.q);
  if (r >= 1.0 || in.k.x <= 0.0) { discard; }
  let n = textureSampleLevel(tDetail, sRep, vec3f(in.q * 0.80 + in.k.z * 7.0, in.k.z * 13.0 + U.camFwd.w * 0.45), 0.0);
  // torn into clots and gaps, never a round ball: a coarse shape and a fine grain
  let nf = textureSampleLevel(tDetail, sRep, vec3f(in.q * 2.9 + in.k.z * 3.0, in.k.z * 5.0 + U.camFwd.w * 0.9), 0.0);
  let shape = n.r * 0.55 + n.g * 0.45 + (nf.g - 0.45) * 0.9 + (1.0 - r) * 0.10;
  let a = in.k.x * (1.0 - r * r) * smoothstep(0.40, 0.80, shape) * 2.5;
  // clouds of one kind share a handful of threshold orders: with an order each, dozens of thin overlapping puffs made
  // coin-toss grain; shared, each pixel's coverage comes out even
  if (a <= stipple(in.clip.xy, 3u + u32(in.k.y) * 8u + u32(in.k.z * 4093.0) % 5u)) { discard; }
  let dist = length(in.rel);
  let rd = in.rel / dist;
  let amb = ambientUp();
  let site = vec3f(U.camSite.x + in.rel.x, max(U.camPlanet.w + in.rel.y, 0.0), U.camSite.z + in.rel.z);
  let sunL = surfaceSunLight(site);
  let fwd = max(dot(rd, U.sun.xyz), 0.0);
  var col = amb * 2.1 + sunL * (0.016 + 0.11 * phaseHG(dot(rd, U.sun.xyz), 0.62));
  col += glowLight() * (0.045 + 0.20 * pow(max(dot(rd, U.wvB.xyz), 0.0), 3.0)) * vec3f(0.85, 0.97, 1.0);
  // thicker in the middle, so brighter or darker there with the light behind
  col *= 0.78 + 0.34 * n.b;
  let nl = i32(U.flags.y);
  for (var i = 0; i < nl; i++) {
    let lp = U.lights[i * 2]; let lc = U.lights[i * 2 + 1];
    let to = lp.xyz - in.rel;
    col += lc.rgb * (lp.w * lp.w / (dot(to, to) + lp.w * lp.w)) * 0.18;
  }
  var o: FOut;
  o.col = vec4f(col, 1.0); o.dist = vec4f(dist, 0.0, 0.0, 0.0);
  return o;
}
