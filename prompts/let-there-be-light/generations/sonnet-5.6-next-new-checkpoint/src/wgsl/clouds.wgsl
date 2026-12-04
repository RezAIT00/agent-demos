// ---------------------------------------------------------------- one cloud field for inside, below, above and orbit
struct Weather { cov: f32, tower: f32, near: f32, top: f32, storm: f32 }

fn weatherAt(p: vec3f) -> Weather {
  var w: Weather;
  let dir = normalize(p);
  let g = textureSampleLevel(tWeather, sClamp, dir, 0.0);
  let xz = p.xz;
  var near = 0.0;
  if (p.y > 0.0) { near = exp(-dot(xz, xz) / sq(260000.0)); }
  var cov = g.r;
  var tower = g.g * 0.35;
  var top = 3000.0;
  var storm = 0.0;
  if (near > 0.002) {
    let v = textureSampleLevel(tNoise, sRep, vec3f(xz.x / 47000.0, 0.31, xz.y / 47000.0), 0.0);
    let local = clamp(U.storm.w + (v.g - 0.5) * 0.75 + (v.b - 0.5) * 0.35, 0.0, 1.0);
    cov = mix(cov, local, near);
    // the falling Moon's tide clears the low cloud around the camera (U.extra.w), leaving it in the distance
    cov *= 1.0 - U.extra.w * smoothstep(13000.0, 7500.0, length(xz - vec2f(150.0, -7000.0)));
    tower = mix(tower, 0.0, near);
    // cauliflower tops: the deck is a landscape of hills and valleys, not a sheet
    let b1 = textureSampleLevel(tNoise, sRep, vec3f(xz.x / 12500.0 + 0.13, 0.57, xz.y / 12500.0 + 0.71), 0.0);
    let b2 = textureSampleLevel(tNoise, sRep, vec3f(xz.x / 4100.0 + 0.41, 0.83, xz.y / 4100.0 + 0.27), 0.0);
    top = mix(top, 1500.0 + 2100.0 * clamp((b1.r - 0.22) * 1.7, 0.0, 1.0) + 750.0 * (b2.a - 0.42), near);
    let d = (xz - U.storm.xy) / 9500.0;
    let s = exp(-dot(d, d) * dot(d, d) * 0.6) * U.storm.z;
    cov = mix(cov, 1.0, s);
    tower = max(tower, s);
    storm = s;
  }
  w.cov = cov; w.tower = tower; w.near = near; w.storm = storm;
  w.top = mix(top, 5100.0, tower * tower);
  return w;
}

fn detailFarAt(p: vec3f) -> f32 { return textureSampleLevel(tWeather, sClamp, normalize(p).zxy, 0.0).b; }
const CLOUD_LO = 650.0;
const CLOUD_HI = 8950.0;

fn segDist(p: vec3f, a: vec3f, b: vec3f) -> f32 {
  let pa = p - a; let ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
// the cavern the camera flies down inside the storm cell (site coordinates, y = altitude). 1 keeps the cloud.
// the chimney the camera climbs back out through: an updraught shaft open to the sky
fn chimney(s: vec3f) -> f32 {
  if (s.z > -2000.0 || s.z < -4300.0 || abs(s.x) > 1400.0) { return 1.0; }
  var d = segDist(s, vec3f(0.0, 420.0, -2540.0), vec3f(-20.0, 1500.0, -2790.0));
  d = min(d, segDist(s, vec3f(-20.0, 1500.0, -2790.0), vec3f(-10.0, 3000.0, -3010.0)));
  d = min(d, segDist(s, vec3f(-10.0, 3000.0, -3010.0), vec3f(30.0, 5600.0, -3430.0)));
  if (d > 1300.0) { return 1.0; }
  let n = textureSampleLevel(tNoise, sRep, s / 1150.0 + 0.77, 0.0);
  let m = textureSampleLevel(tNoise, sRep, s / 390.0 + 0.13, 0.0);
  let rr = 230.0 + 520.0 * n.r + clamp((s.y - 1500.0) * 0.12, 0.0, 300.0);
  return smoothstep(rr * 0.75, rr * 1.12, d + (n.a - 0.5) * 380.0 + (m.r - 0.5) * 240.0);
}
fn corridor(s: vec3f) -> f32 {
  if (s.z > 1700.0 || s.z < -2500.0 || abs(s.x - 130.0) > 950.0 || s.y > 4700.0) { return 1.0; }
  var d = segDist(s, vec3f(150.0, 5250.0, 850.0), vec3f(230.0, 3700.0, 200.0));
  d = min(d, segDist(s, vec3f(230.0, 3700.0, 200.0), vec3f(200.0, 2550.0, -520.0)));
  d = min(d, segDist(s, vec3f(200.0, 2550.0, -520.0), vec3f(90.0, 1650.0, -1080.0)));
  d = min(d, segDist(s, vec3f(90.0, 1650.0, -1080.0), vec3f(10.0, 780.0, -1560.0)));
  d = min(d, segDist(s, vec3f(200.0, 2550.0, -520.0), vec3f(-420.0, 2150.0, -1700.0)));
  if (d > 800.0) { return 1.0; }
  let n = textureSampleLevel(tNoise, sRep, s / 940.0 + 0.21, 0.0);
  let rr = 140.0 + 320.0 * n.r;
  let k = smoothstep(rr * 0.62, rr * 1.05, d + (n.a - 0.5) * 300.0);
  return mix(1.0, k, smoothstep(4700.0, 4000.0, s.y) * smoothstep(800.0, 1060.0, s.y));
}

// extinction per metre. quality: 0 cheap (light rays), 1 full. farK > 0.5 means seen from far away.
// lod 0..1 removes the fine tiling octaves with distance
fn cloudDensity(p: vec3f, quality: i32, farK: f32, lod: f32) -> f32 {
  let h = length(p) - RP;
  if (h < CLOUD_LO || h > CLOUD_HI) { return 0.0; }
  if (U.camFwd.w > 30.98 && stripped(normalize(p)) > 0.35) { return 0.0; }
  var out = 0.0;
  if (h < 5600.0) {
    let w = weatherAt(p);
    var base = 800.0 - 90.0 * w.tower;
    // a ragged underside near the opening: scud and hanging rolls, never a flat lid
    if (w.near > 0.01 && h < 1300.0) {
      // (a function of position only: tying it to height stacked the base into flat sheets)
      let rag = textureSampleLevel(tNoise, sRep, vec3f(p.x / 2300.0 + 0.29, 0.41, p.z / 2300.0 + 0.67), 0.0);
      base += ((rag.r - 0.5) * 420.0 + (rag.g - 0.5) * 220.0) * w.near;
    }
    let top = w.top;
    let h01 = (h - base) / (top - base);
    if (h01 > 0.0 && h01 < 1.0 && w.cov > 0.02) {
      let profile = smoothstep(0.0, 0.10, h01) * smoothstep(1.0, mix(0.62, 0.74, w.tower), h01);
      let off = vec2f(U.wind.z, U.wind.w);
      let q = vec3f(p.x + off.x, h * 1.35, p.z + off.y) / 4600.0;
      let nb = textureSampleLevel(tNoise, sRep, q, 0.0);
      let big = textureSampleLevel(tNoise, sRep, q * 0.241 + vec3f(0.37, 0.11, 0.73), 0.0);
      var shape = nb.r * 0.82 + big.r * 0.38 - 0.14;
      shape = mix(shape, big.r * 0.7 + 0.2, lod * 0.75);
      // from far away the tiling is replaced by the smooth weather map
      shape = mix(shape, 0.28 + detailFarAt(p) * 0.62, farK);
      var d = clamp(remap(shape * mix(profile, 1.0, 0.18) * smoothstep(0.0, 0.18, profile), 1.0 - w.cov, 1.0 - w.cov + 0.30, 0.0, 1.0), 0.0, 1.0);
      if (w.storm > 0.2 && d > 0.0 && farK < 0.5) {
        // inside the storm cell: towers, shafts and voids instead of uniform murk
        let cav = textureSampleLevel(tNoise, sRep, vec3f(p.x + off.x, h * 0.8, p.z + off.y) / 4300.0 + 0.63, 0.0);
        let inner = smoothstep(0.2, 0.6, w.storm) * smoothstep(0.17, 0.34, h01) * smoothstep(0.92, 0.70, h01);
        d *= mix(1.0, smoothstep(0.28, 0.58, cav.r * 0.8 + cav.a * 0.35), inner);
        d *= corridor(vec3f(p.x, h, p.z)) * chimney(vec3f(p.x, h, p.z));
      }
      if (quality > 0 && d > 0.0 && farK < 0.5 && lod < 0.9) {
        let det = textureSampleLevel(tDetail, sRep, vec3f(p.x + off.x * 1.7, h, p.z + off.y * 1.7) / 640.0, 0.0);
        let fine = det.r * 0.7 + det.g * 0.3;
        let m = mix(fine, 1.0 - fine, clamp(h01 * 4.0, 0.0, 1.0));
        d = clamp(remap(d, m * 0.48 * (1.0 - d * 0.55) * (1.0 - lod), 1.0, 0.0, 1.0), 0.0, 1.0);
        if (lod <= 0.0 && d > 0.0 && w.storm > 0.2) {
          // torn edges seen from a few hundred metres inside the storm
          let wisp = textureSampleLevel(tDetail, sRep, vec3f(p.x + off.x * 2.0, h * 1.4, p.z + off.y * 2.0) / 173.0 + 0.37, 0.0);
          d = clamp(remap(d, (1.0 - wisp.r) * 0.46, 1.0, 0.0, 1.0), 0.0, 1.0);
        }
      }
      // from far away a column reads as its coverage: thin veils, thick cores, the spiral arms of storms
      if (farK > 0.0) {
        // two more octaves of ragged detail, and thickness that grades from veil to core instead of a cut-out edge
        let n2 = textureSampleLevel(tNoise, sRep, p / 690000.0 + 0.21, 0.0);
        let n3 = textureSampleLevel(tDetail, sRep, p.zxy / 205000.0 + 0.63, 0.0);
        let brk = (n2.r - 0.5) * 0.8 + (n2.g - 0.5) * 0.4 + (n3.r - 0.5) * 0.55;
        let c = clamp((w.cov - 0.28 + brk * 0.42) * 1.55 * (0.40 + 1.25 * detailFarAt(p)), 0.0, 1.0);
        d = mix(d, c * c * (0.35 + 0.65 * c) * profile, farK);
      }
      out = d * mix(0.030, 0.050, w.tower) * mix(1.0, 0.032, farK);
    }
  } else if (h > 7850.0) {
    // the broken altostratus standing over the launch, which the escape punches straight through
    let ld = p.xz - U.launch.xy;
    let lr = dot(ld, ld) / sq(U.launch.w);
    if (p.y > 0.0 && lr < 4.0 && farK < 0.5) {
      let a = textureSampleLevel(tNoise, sRep, vec3f(p.x, h * 2.0, p.z) / 3100.0 + 0.19, 0.0);
      let b = textureSampleLevel(tNoise, sRep, vec3f(p.x, h * 1.6, p.z) / 830.0 + 0.57, 0.0);
      let hh = (h - 7850.0) / 1100.0;
      let prof = smoothstep(0.0, 0.22, hh) * smoothstep(1.0, 0.55, hh);
      var d2 = clamp((a.r * 0.85 + b.r * 0.45 - 0.62 + 0.42 * exp(-lr)) * 2.6, 0.0, 1.0);
      if (quality > 0 && d2 > 0.0 && lod < 0.9) {
        let det = textureSampleLevel(tDetail, sRep, vec3f(p.x, h, p.z) / 420.0, 0.0);
        d2 = clamp(remap(d2, (det.r * 0.7 + det.g * 0.3) * 0.5, 1.0, 0.0, 1.0), 0.0, 1.0);
      }
      // torn through with voids and shafts, so that going through it is a rush of shapes and not a blank
      if (d2 > 0.0) {
        let v = textureSampleLevel(tNoise, sRep, vec3f(p.x, h * 1.3, p.z) / 640.0 + 0.83, 0.0);
        d2 *= smoothstep(0.30, 0.62, v.r * 0.65 + v.g * 0.45) * 1.8;
      }
      out += d2 * prof * exp(-lr * lr * 0.5) * U.launch.z;
    }
    if (h < 8000.0) { return out; }
    let w = weatherAt(p);
    let h01 = (h - 8000.0) / 900.0;
    let q = vec3f((p.x + U.wind.z * 3.0) / 26000.0, h / 2400.0, (p.z + U.wind.w) / 8200.0);
    let n = textureSampleLevel(tNoise, sRep, q, 0.0);
    let m = textureSampleLevel(tNoise, sRep, q * 3.7 + 0.21, 0.0);
    var d = clamp((n.g * 0.75 + m.r * 0.45 - 0.66 + (w.cov - 0.5) * 0.22) * 3.0, 0.0, 1.0);
    d *= smoothstep(0.0, 0.3, h01) * smoothstep(1.0, 0.6, h01);
    // long uneven bands, so the high deck never repeats
    let band = textureSampleLevel(tNoise, sRep, vec3f((p.x + p.z * 0.35) / 143000.0, 0.47, (p.z - p.x * 0.2) / 61000.0), 0.0);
    d *= smoothstep(0.28, 0.72, band.g) * 1.5;
    out += d * 0.0022 * (1.0 - farK * 0.5);
  }
  return out;
}

fn lightningAt(p: vec3f, prel: vec3f) -> vec3f {
  var sum = vec3f(0.0);
  let n = i32(U.flags.y);
  for (var i = 0; i < n; i++) {
    let lp = U.lights[i * 2];
    let lc = U.lights[i * 2 + 1];
    let d = lp.xyz - prel;
    let d2 = dot(d, d);
    sum += lc.rgb * (lp.w * lp.w / (d2 + lp.w * lp.w)) * exp(-sqrt(d2) * 0.00105);
  }
  return sum;
}

struct CloudOut { color: vec3f, trans: f32, dist: f32, tAtBolt: f32 }

// the same strokes inside the cloud, shadowed by the cloud between each sample and the channel: this is what gives
// the thunderhead its walls, caves and silver rims instead of one flat glowing mass
fn lightningCloud(p: vec3f, prel: vec3f, lod: f32) -> vec3f {
  var sum = vec3f(0.0);
  let n = i32(U.flags.y);
  for (var i = 0; i < n; i++) {
    let lp = U.lights[i * 2];
    let lc = U.lights[i * 2 + 1];
    let d = lp.xyz - prel;
    let d2 = dot(d, d);
    var c = lc.rgb * (lp.w * lp.w / (d2 + lp.w * lp.w)) * exp(-sqrt(d2) * 0.00105);
    // one coarse sample toward each light that matters here; faint ones get the average shadow
    if (lum(c) > 0.03) {
      let dist = sqrt(d2);
      let dir = d / max(dist, 1.0);
      let tau = cloudDensity(p + dir * min(150.0, dist * 0.55), 0, 0.0, max(lod, 0.01)) * 420.0;
      c *= 0.07 + 1.25 * exp(-tau * 0.45);
    } else { c *= 0.5; }
    sum += c;
  }
  return sum;
}

// ro: planet centred camera position, rd: unit ray. Marches [t0,t1].
fn marchClouds(ro: vec3f, rd: vec3f, tMax: f32, jitter: f32, maxSteps: i32, boltDist: f32, cheapLight: bool) -> CloudOut {
  var res: CloudOut;
  res.color = vec3f(0.0); res.trans = 1.0; res.dist = 0.0; res.tAtBolt = 1.0;
  var boltSeen = false;
  let outer = raySphere(ro, rd, RP + CLOUD_HI);
  if (outer.y < outer.x || outer.y <= 0.0) { return res; }
  var t0 = max(0.0, outer.x);
  var t1 = min(outer.y, tMax);
  let inner = raySphere(ro, rd, RP + CLOUD_LO);
  let camR = length(ro);
  if (inner.y >= inner.x) {
    if (camR < RP + CLOUD_LO) { t0 = max(t0, inner.y); }
    else if (inner.x > 0.0) { t1 = min(t1, inner.x); }
  }
  if (t1 <= t0) { return res; }
  let sun = U.sun.xyz;
  let cosS = dot(rd, sun);
  let farK = smoothstep(120000.0, 600000.0, t0);
  var wsum = 0.0; var dsum = 0.0;
  var t = t0;
  var ds0 = max(26.0, t0 * 0.012);
  if (t1 - t0 < ds0 * 8.0) { ds0 = (t1 - t0) / 8.0; }
  t += ds0 * jitter;
  var empty = 0;
  var steps = 0;
  loop {
    if (steps >= maxSteps || t >= t1 || res.trans < 0.008) { break; }
    steps++;
    var ds = max(26.0, t * 0.013);
    ds = mix(ds, max(ds, (t1 - t0) / f32(maxSteps / 2)), farK);
    ds = min(ds, 2600.0);
    // from orbit every column is sampled at an even pace: nothing thin may be stepped over
    if (farK > 0.5) { ds = max((t1 - t0) / 40.0, 220.0); }
    if (!boltSeen && t > boltDist) { res.tAtBolt = res.trans; boltSeen = true; }
    let p = ro + rd * t;
    let prel = rd * t;
    let g = growth(prel);
    let lod = smoothstep(22000.0, 90000.0, t);
    var sig = cloudDensity(p, 1, farK, lod) * g;
    if (farK > 0.5) { if (sig <= 0.000001) { t += ds; continue; } }
    else if (sig <= 0.00001) {
      empty++;
      t += ds * (1.0 + min(f32(empty), 3.0) * 0.45);
      continue;
    }
    if (empty > 1 && farK <= 0.5) { // step back to catch the edge
      t -= ds * 0.7; empty = 0; continue;
    }
    empty = 0;
    let r = length(p);
    let h = r - RP;
    let up = p / r;
    let mus = dot(up, sun);
    // optical depth toward the sun
    var tauL = 0.0;
    var dist = 0.0;
    var len = 45.0;
    let nl = select(6, 4, cheapLight);
    for (var i = 0; i < nl; i++) {
      let sp = p + sun * (dist + len * 0.5);
      tauL += cloudDensity(sp, 0, farK, lod) * len;
      dist += len;
      len *= 1.9;
    }
    // deep inside the storm cell kilometres of water stand between here and the low sun
    let sd2 = (p.xz - U.storm.xy) / 9500.0;
    let inStorm = exp(-dot(sd2, sd2) * dot(sd2, sd2) * 0.6) * U.storm.z;
    // the further into the storm cell, the less of the low sun survives: only the tops stay bright
    let deep = mix(1.0, 0.055 + 0.945 * smoothstep(3300.0, 5000.0, h), inStorm);
    let sunCol = U.sunCol.rgb * sunTrans(r, mus) * ringShadow(p) * deep;
    var scat = 0.0;
    var a = 1.0; var b = 1.0; var c = 1.0;
    for (var o = 0; o < 3; o++) {
      let ph = mix(phaseHG(cosS, 0.82 * c), phaseHG(cosS, -0.25 * c), 0.42);
      scat += a * exp(-tauL * b) * ph;
      a *= 0.52; b *= 0.42; c *= 0.55;
    }
    let powder = 1.0 - 0.55 * exp(-sig * 240.0);
    // sky light only reaches as deep as the cloud above allows
    var tauUp = cloudDensity(p + up * 120.0, 0, farK, lod) * 200.0 + cloudDensity(p + up * 480.0, 0, farK, lod) * 500.0;
    if (!cheapLight) { tauUp += cloudDensity(p + up * 1400.0, 0, farK, lod) * 1200.0; }
    let skyVis = 0.13 + 0.87 * exp(-tauUp * 0.10);
    let h01 = clamp((h - CLOUD_LO) / 2700.0, 0.0, 1.0);
    let amb = skyAmbient(r, mus) * (0.35 + 0.80 * h01) * skyVis * mix(1.0, 0.30 + 0.70 * smoothstep(3100.0, 4900.0, h), inStorm);
    var light = sunCol * scat * mix(1.0, powder, clamp(0.5 - cosS * 0.5, 0.0, 1.0)) * 1.25 + amb * 0.55;
    light += lightningCloud(p, prel, lod) * 2.3;
    // freshly condensed material glows with the front's light
    if (U.frontT.y > 0.5) { light += vec3f(0.55, 0.72, 1.0) * U.frontT.z * 7.0 * (1.0 - g) * g; }
    let e = exp(-sig * ds);
    let integ = light * (1.0 - e);
    res.color += res.trans * integ;
    let w = res.trans * (1.0 - e);
    wsum += w; dsum += w * t;
    res.trans *= e;
    t += ds;
  }
  if (!boltSeen) { res.tAtBolt = res.trans; }
  res.dist = select(t1, dsum / max(wsum, 1e-6), wsum > 1e-6);
  return res;
}
