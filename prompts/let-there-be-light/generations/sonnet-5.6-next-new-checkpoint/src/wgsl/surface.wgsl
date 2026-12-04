// ---------------------------------------------------------------- raster surfaces: sea, breaking lip, granite, rubble
@group(1) @binding(0) var tDisp: texture_2d_array<f32>;
@group(1) @binding(1) var tDeriv: texture_2d_array<f32>;
@group(1) @binding(2) var tEnv: texture_2d<f32>;
@group(1) @binding(3) var tShadow: texture_2d<f32>;
@group(1) @binding(4) var<storage, read> rocks: array<vec4f>;
@group(1) @binding(5) var<storage, read> blocks: array<vec4f>;

const CASC = vec3f(1900.0, 233.0, 29.0);
struct FOut { @location(0) col: vec4f, @location(1) dist: vec4f }

fn project(p: vec3f) -> vec4f {
  let x = dot(p, U.camRight.xyz); let y = dot(p, U.camUp.xyz); let z = dot(p, U.camFwd.xyz);
  return vec4f(x / U.camRight.w - U.jitter.x * 2.0 * U.res.z * z, y / U.camUp.w + U.jitter.y * 2.0 * U.res.w * z, 0.35, z);
}
fn shadowAt(site: vec2f) -> f32 {
  let uv = (site - U.shadowMap.xy) / U.shadowMap.z + 0.5;
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return 1.0; }
  return textureSampleLevel(tShadow, sClamp, uv, 0.0).r;
}
fn envUV(d: vec3f) -> vec2f {
  let el = asin(clamp(d.y, 0.0, 1.0));
  return vec2f(atan2(d.x, -d.z) / TAU + 0.5, sqrt(el / (0.5 * PI)) * (127.0 / 128.0) + 0.5 / 128.0);
}
// cubic B-spline through four bilinear taps: the sky map is small, and its texels would show as squares in the sea
fn envLookup(d: vec3f) -> vec3f {
  let size = vec2f(256.0, 128.0);
  let p = envUV(d) * size - 0.5;
  let i = floor(p); let f = p - i;
  let f2 = f * f; let f3 = f2 * f;
  let w0 = (-f3 + 3.0 * f2 - 3.0 * f + 1.0) / 6.0;
  let w1 = (3.0 * f3 - 6.0 * f2 + 4.0) / 6.0;
  let w3 = f3 / 6.0;
  let w2 = 1.0 - w0 - w1 - w3;
  let g0 = w0 + w1; let g1 = w2 + w3;
  let a = (i - 0.5 + w1 / g0) / size;
  var b = (i + 1.5 + w3 / g1) / size;
  var c = a;
  c.y = min(c.y, 127.5 / 128.0); b.y = min(b.y, 127.5 / 128.0);
  return g0.y * (g0.x * textureSampleLevel(tEnv, sRep, vec2f(c.x, c.y), 0.0).rgb + g1.x * textureSampleLevel(tEnv, sRep, vec2f(b.x, c.y), 0.0).rgb)
       + g1.y * (g0.x * textureSampleLevel(tEnv, sRep, vec2f(c.x, b.y), 0.0).rgb + g1.x * textureSampleLevel(tEnv, sRep, vec2f(b.x, b.y), 0.0).rgb);
}
fn surfaceSunLight(site: vec3f) -> vec3f {
  // site = (x, altitude, z)
  let p = vec3f(site.x, RP + max(site.y, 0.0), site.z);
  let r = length(p);
  return U.sunCol.rgb * sunTrans(r, dot(p / r, U.sun.xyz)) * shadowAt(site.xz) * ringShadow(p);
}
fn ambientUp() -> vec3f {
  let e = textureSampleLevel(tEnv, sRep, vec2f(0.25, 0.96), 0.0).rgb * 0.5 + textureSampleLevel(tEnv, sRep, vec2f(0.75, 0.7), 0.0).rgb * 0.5;
  // light still reaches the sea under a thunderhead: it comes in sideways, scattered, from the clear horizon
  return max(e, vec3f(0.55, 0.72, 1.0) * U.sunCol.rgb * 0.020 * U.wind.y);
}

// ---------------------------------------------------------------- granite
struct VTer { @builtin(position) clip: vec4f, @location(0) rel: vec3f, @location(1) site: vec3f, @location(2) @interpolate(flat) fine: u32 }
fn terrainRaw(xz: vec2f) -> f32 { return textureSampleLevel(tTerrain, sClamp, xz / 80000.0 + 0.5, 0.0).r; }
fn terrainDetail(xz: vec2f, h: f32) -> f32 {
  if (h < -150.0) { return 0.0; }
  let a = textureSampleLevel(tNoise, sRep, vec3f(xz.x / 1100.0, h / 1900.0, xz.y / 1100.0), 0.0);
  let b = textureSampleLevel(tDetail, sRep, vec3f(xz.x / 310.0, h / 500.0, xz.y / 310.0), 0.0);
  let r1 = 1.0 - abs(a.g * 2.0 - 1.0);
  return (r1 * r1 - 0.5) * 120.0 + (a.r - 0.5) * 90.0 + (b.r - 0.5) * 46.0;
}
const TG = 900u;
const TF = 460u;
// instance 0: whole region; instances 1..: fine patches around the peaks the camera passes
fn finePatch(i: u32) -> vec3f {
  if (i == 1u) { return vec3f(-950.0, -250.0, 2100.0); }
  if (i == 2u) { return vec3f(1250.0, -1150.0, 1600.0); }
  if (i == 3u) { return vec3f(-4200.0, -9200.0, 3600.0); }
  return vec3f(3600.0, -7200.0, 3000.0);
}
fn terrainVertex(xz: vec2f, fine: u32) -> VTer {
  var h = terrainRaw(xz);
  h += terrainDetail(xz, h);
  let flatRel = vec3f(xz.x - U.camSite.x, max(h, 0.0) - U.camPlanet.w, xz.y - U.camSite.z);
  let g = growth(flatRel);
  let hg = mix(-320.0, h, g);
  let r = length(flatRel.xz);
  var o: VTer;
  o.site = vec3f(xz.x, hg, xz.y);
  o.rel = vec3f(flatRel.x, hg - U.camPlanet.w - r * r / (2.0 * RP), flatRel.z);
  o.clip = project(o.rel);
  o.fine = fine;
  return o;
}
@vertex
fn vsTerrain(@builtin(vertex_index) vi: u32) -> VTer {
  let i = vi % TG; let j = vi / TG;
  let xz = (vec2f(f32(i), f32(j)) / f32(TG - 1u) - 0.5) * 80000.0;
  return terrainVertex(xz, 0u);
}
@vertex
fn vsTerrainFine(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VTer {
  let i = vi % TF; let j = vi / TF;
  let p = finePatch(ii);
  let xz = p.xy + (vec2f(f32(i), f32(j)) / f32(TF - 1u) - 0.5) * 2.0 * p.z;
  return terrainVertex(xz, ii);
}
fn heightShadow(p0: vec3f, sun: vec3f) -> f32 {
  var shadow = 1.0;
  if (sun.y > -0.05) {
    var t = 40.0;
    let hor = max(length(sun.xz), 1e-4);
    for (var i = 0; i < 26; i++) {
      let sp = p0 + sun * t;
      let th = terrainRaw(sp.xz);
      shadow = min(shadow, clamp(1.0 + (sp.y - th) / (t * 0.035 + 6.0), 0.0, 1.0));
      if (shadow <= 0.0 || sp.y > 5200.0) { break; }
      t *= 1.2; t += 25.0;
    }
  }
  return shadow;
}
@fragment
fn fsTerrain(in: VTer) -> FOut {
  let xz = in.site.xz;
  if (in.fine == 0u) {
    for (var k = 1u; k <= 4u; k++) { let p = finePatch(k); if (all(abs(xz - p.xy) < vec2f(p.z - 3.0))) { discard; } }
  }
  if (in.site.y < -60.0) { discard; }
  let g = growth(in.rel);
  if (g < 0.01) { discard; }
  let dist = length(in.rel);
  let e = 26.0;
  let hx0 = terrainRaw(xz - vec2f(e, 0.0)); let hx1 = terrainRaw(xz + vec2f(e, 0.0));
  let hz0 = terrainRaw(xz - vec2f(0.0, e)); let hz1 = terrainRaw(xz + vec2f(0.0, e));
  let h = in.site.y;
  let dx = (hx1 + terrainDetail(xz + vec2f(e, 0.0), hx1) - hx0 - terrainDetail(xz - vec2f(e, 0.0), hx0)) / (2.0 * e);
  let dz = (hz1 + terrainDetail(xz + vec2f(0.0, e), hz1) - hz0 - terrainDetail(xz - vec2f(0.0, e), hz0)) / (2.0 * e);
  var N = normalize(vec3f(-dx, 1.0, -dz));
  // rock fracture normals from noise, fading with distance
  let nearK = 1.0 - smoothstep(2500.0, 11000.0, dist);
  let q = vec3f(xz.x, h * 1.8, xz.y);
  let s1 = textureSampleLevel(tDetail, sRep, q / 190.0, 0.0);
  let s2 = textureSampleLevel(tDetail, sRep, q / 47.0, 0.0);
  N = normalize(N + (vec3f(s1.b, s1.a, s1.g) - 0.5) * 1.15 * (0.4 + nearK) + (vec3f(s2.b, s2.a, s2.g) - 0.5) * 0.9 * nearK);
  let V = -in.rel / dist;
  let strata = textureSampleLevel(tNoise, sRep, vec3f(xz.x / 2100.0, h / 1300.0, xz.y / 2100.0), 0.0);
  let joint = textureSampleLevel(tNoise, sRep, vec3f(xz.x / 610.0, h / 2400.0, xz.y / 610.0), 0.0);
  var alb = mix(vec3f(0.095, 0.092, 0.095), vec3f(0.235, 0.215, 0.20), smoothstep(0.35, 0.75, strata.g)) * (0.75 + 0.5 * s1.r);
  alb *= 0.78 + 0.44 * smoothstep(0.28, 0.66, joint.b);
  alb = mix(alb, vec3f(0.06, 0.058, 0.058), smoothstep(0.55, 0.8, strata.b) * 0.6);
  let snow = smoothstep(3300.0, 4300.0, h + (strata.r - 0.5) * 1300.0) * smoothstep(0.52, 0.78, N.y + (s2.r - 0.5) * 0.35);
  alb = mix(alb, vec3f(0.78, 0.80, 0.84), snow);
  // water streaming off rock that the tide had drowned
  let sea = tideHeight(xz.x, xz.y);
  let peak = U.tide2.z * (0.04 + 0.96 * exp(-sq((xz.x * U.tide.x + xz.y * U.tide.y - U.tide2.w) / U.tide2.x) - sq((-xz.x * U.tide.y + xz.y * U.tide.x) / U.tide2.y)));
  var wet = 0.0; var fall = 0.0;
  if (peak > 60.0) {
    wet = smoothstep(peak + 40.0, peak - 80.0, h);
    let t = U.camFwd.w;
    // long white ropes down the gullies, with the water in them sliding
    let gu = textureSampleLevel(tNoise, sRep, vec3f(xz.x / 520.0, h / 6200.0, xz.y / 520.0), 0.0);
    let flow = textureSampleLevel(tNoise, sRep, vec3f(xz.x / 190.0, (h + t * 520.0) / 1700.0, xz.y / 190.0), 0.0);
    let chan = smoothstep(0.585, 0.70, gu.g * 0.72 + gu.r * 0.36);
    fall = wet * chan * (0.25 + 0.8 * smoothstep(0.38, 0.66, flow.b * 0.7 + flow.a * 0.4)) * smoothstep(0.95, 0.5, N.y);
    fall += smoothstep(60.0, 4.0, h - sea) * 0.8 * s2.r * 2.0;
  }
  alb = mix(alb, alb * 0.42, wet);
  // sun shadow marched across the height field. While the sun is swinging (U.shA.w > 0) it is blended from the two
  // directions at rest, like the cloud shadows: a marched ridge shadow would sweep the whole face in a few frames
  let sun = U.sun.xyz;
  var shadow: f32;
  if (U.shA.w > 0.0) { shadow = mix(heightShadow(vec3f(in.site.x, h, in.site.z), U.shA.xyz), heightShadow(vec3f(in.site.x, h, in.site.z), U.shB.xyz), U.shA.w); }
  else { shadow = heightShadow(vec3f(in.site.x, h, in.site.z), sun); }
  let sunL = surfaceSunLight(vec3f(xz.x, h, xz.y));
  let amb = ambientUp();
  let NL = max(dot(N, sun), 0.0);
  let ao = clamp(0.35 + (h - (hx0 + hx1 + hz0 + hz1) * 0.25) / 40.0 + N.y * 0.35, 0.18, 1.0);
  var col = alb / PI * sunL * NL * shadow + alb * amb * (0.55 + 0.9 * N.y) * ao + alb * vec3f(0.012, 0.016, 0.02) * sunL * max(0.0, -N.y + 0.3);
  if (U.trA.x > 0.0) {
    let side = envLookup(normalize(vec3f(N.x, 0.2 + 0.3 * max(N.y, 0.0), N.z)));
    col += alb * side * U.trA.x * (0.45 + 0.55 * ao);
  }
  // wet sheen and the cascades themselves
  let H = normalize(V + sun);
  col += sunL * shadow * pow(max(dot(N, H), 0.0), 90.0) * wet * 0.35;
  col += envLookup(normalize(vec3f(reflect(-V, N).x, abs(reflect(-V, N).y), reflect(-V, N).z))) * wet * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.5;
  col = mix(col, vec3f(0.55, 0.62, 0.68) * (sunL * 0.12 / PI + amb * 1.7), clamp(fall, 0.0, 0.92));
  let nl = i32(U.flags.y);
  for (var i = 0; i < nl; i++) {
    let lp = U.lights[i * 2]; let lc = U.lights[i * 2 + 1];
    let to = lp.xyz - in.rel; let dd = length(to);
    col += alb * lc.rgb * (lp.w * lp.w / (dd * dd + lp.w * lp.w)) * max(dot(N, to / dd), 0.0) * 0.6;
  }
  if (U.frontT.y > 0.5) { col = col * smoothstep(0.0, 0.7, g) + vec3f(0.45, 0.65, 1.0) * U.frontT.z * 2.0 * (1.0 - g) * smoothstep(0.0, 0.25, g); }
  var o: FOut;
  o.col = vec4f(col, 1.0); o.dist = vec4f(dist, 0.0, 0.0, 0.0);
  return o;
}

// ---------------------------------------------------------------- rubble of the Moon
struct VRock {
  @builtin(position) clip: vec4f,
  @location(0) q: vec2f,
  @location(1) rel: vec3f,
  @location(2) @interpolate(flat) data: vec4f,   // rand, heat, albedo, coverage
  @location(3) @interpolate(flat) mdir: vec3f,
  @location(4) @interpolate(flat) smear: vec2f,  // motion across one sub-frame, in radii
}
fn orbitWorld(x: f32, th: f32, z: f32) -> vec3f {
  let r = U.moonAxis.w + x;
  return -U.camPlanet.xyz + (U.moonAxis.xyz * cos(th) + U.orbit.xyz * sin(th)) * r + U.orbitN.xyz * z;
}
@vertex
fn vsRock(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VRock {
  let a = rocks[ii * 2u]; let b = rocks[ii * 2u + 1u];
  // a: position in the Moon (er, et, n) metres, radius.  b: block id, random, release time, seam distance (m)
  let block = u32(b.x);
  let t = U.camFwd.w;
  let tr = b.z;                                // when this piece lets go of its block
  let tNow = min(t, tr);
  let off = blocks[block * 2u].xyz;            // block drift direction and speed
  let k = clamp((tNow - 15.25) / 1.0, 0.0, 4.0);
  var p = a.xyz + off * blockSep(tNow);
  var th = p.y / U.moonAxis.w;
  var x = p.x; var z = p.z;
  var released = 0.0;
  if (t > tr) {
    released = t - tr;
    let tau = max(0.0, U.orbit.w - blocks[block * 2u + 1u].w);
    let tauR = U.orbit.w;
    let aM = U.moonAxis.w;
    let h1 = hash11(b.y * 91.7); let h2 = hash11(b.y * 37.3 + 5.0); let h3 = hash11(b.y * 13.1 + 9.0);
    // epicycles and along-track dispersion, then Keplerian shear
    let ecc = (h1 - 0.5) * 520000.0 * (1.0 - exp(-tauR / 9000.0));
    x = p.x * ringSpread(tauR) + ecc * sin(keplerN(aM) * tauR * 0.13 + h2 * TAU);
    // particles that drift into a gap are herded to its edges
    let gs = x / (RM * ringSpread(tauR));
    if (tauR > 4000.0 && abs(gs - 0.30) < 0.078) { x += (select(-0.078, 0.078, gs > 0.30) - (gs - 0.30)) * RM * ringSpread(tauR) * smoothstep(4000.0, 12000.0, tauR); }
    let rr = aM + x;
    th = p.y / aM + (keplerN(rr) - keplerN(aM)) * tauR + (hash11(b.y * 57.1 + 2.0) - 0.5) * alongSpread(tauR) + off.y * 2.0 * k * released / aM;
    z = p.z * (0.012 + 0.988 * exp(-tauR / 26000.0)) + (h3 - 0.5) * 42000.0 * (1.0 - exp(-tauR / 9000.0));
    x += off.x * 2.0 * k * released * exp(-released * 0.7);
  }
  let bh = vec3f(hash11(b.y * 3.7), hash11(b.y * 5.9), hash11(b.y * 8.3));
  var rel = orbitWorld(x, th, z) + blast(bh.x, bh.y, bh.z);
  // where the piece was, seen from where the camera was, one sub-frame earlier
  let dts = (0.5 / 60.0) * U.jitter.w;
  var thWas = th;
  if (released > 0.0) { thWas -= (keplerN(U.moonAxis.w + x) - keplerN(U.moonAxis.w)) * U.motion.w * dts; }
  let was = orbitWorld(x, thWas, z) + blastAt(U.camFwd.w - dts, bh.x, bh.y, bh.z) + U.motion.xyz * dts;
  let dist = length(rel);
  var size = a.w * smoothstep(15.9, 16.4, t);   // the surface breaks up into pieces; none is there all at once
  let pix = dist * U.camUp.w * 2.0 * U.res.w;
  var radius = size;
  var cover = 1.0;
  if (radius < pix * 0.75) { cover = sq(radius / (pix * 0.75)); radius = pix * 0.75; }
  let corner = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1))[vi];
  let toCam = -rel / dist;
  let rt = normalize(cross(U.camUp.xyz, toCam));
  let upv = cross(toCam, rt);
  // the card is drawn out along the motion, so that fast pieces leave a continuous blur and no row of copies
  let moved = rel - was;
  var smear = vec2f(dot(moved, rt), dot(moved, upv)) / radius;
  let len = length(smear);
  var along = vec2f(1.0, 0.0);
  if (len > 1e-4) { along = smear / len; }
  let drawn = min(len, 48.0);
  smear = along * drawn;
  let card = along * corner.x * (1.25 + 0.5 * drawn) + vec2f(-along.y, along.x) * corner.y * 1.25;
  let pos = rel + (rt * card.x + upv * card.y) * radius;
  var o: VRock;
  o.clip = project(pos);
  if (U.moonB.w <= 0.0001) { o.clip = vec4f(2.0, 2.0, 0.0, 1.0); }
  o.q = card; o.rel = pos; o.smear = smear;
  let heat = exp(-b.w / 90000.0) * smoothstep(15.1, 15.5, t) * exp(-max(0.0, t - 15.8) * 0.75);
  o.data = vec4f(b.y, heat, 1.0, cover);
  o.mdir = normalize(a.xyz.x * U.moonAxis.xyz + a.xyz.y * U.orbit.xyz + a.xyz.z * U.orbitN.xyz);
  return o;
}
@fragment
fn fsRock(in: VRock) -> FOut {
  let seed = in.data.x;
  // each pixel sees the piece at its own instant inside the sub-frame
  let inst = rnd(u32(in.clip.x) * 3571u + u32(in.clip.y) * 7727u + u32(U.jitter.z) * 4099u + u32(seed * 65536.0)) - 0.5;
  let at = in.q - in.smear * inst;
  let ang = atan2(at.y, at.x);
  let lumpy = 1.0 + 0.20 * sin(ang * 3.0 + seed * 40.0) + 0.12 * sin(ang * 5.0 + seed * 91.0) + 0.07 * sin(ang * 9.0 + seed * 17.0);
  let q = at / lumpy;
  let r2 = dot(q, q);
  if (r2 > 1.0) { discard; }
  if (in.data.w < 1.0 && rnd(u32(in.clip.x) * 1973u + u32(in.clip.y) * 9277u + u32(U.jitter.z) * 26699u + u32(seed * 100000.0)) > in.data.w) { discard; }
  let toCam = normalize(-in.rel);
  let rt = normalize(cross(U.camUp.xyz, toCam));
  let upv = cross(toCam, rt);
  var N = rt * q.x + upv * q.y + toCam * sqrt(1.0 - r2);
  let nn = vec3f(vnoise(vec3f(q * 3.0, seed * 77.0)), vnoise(vec3f(q * 3.0 + 9.0, seed * 31.0)), vnoise(vec3f(q * 3.0 + 4.0, seed * 53.0))) - 0.5;
  N = normalize(N + nn * 1.1);
  let sun = U.sun.xyz;
  let pc = in.rel + U.camPlanet.xyz;
  let sh = raySphere(pc, sun, RP);
  let lit = select(1.0, 0.0, sh.y >= sh.x && sh.x > 0.0);
  // albedo sampled from the surface of the Moon it came from
  let m = textureSampleLevel(tMoon, sClamp, vec3f(in.mdir.x, in.mdir.y, in.mdir.z), 0.0);
  let alb = m.g * (0.75 + 0.6 * hash11(seed * 7.0));
  let NL = max(dot(N, sun), 0.0);
  let toP = normalize(-pc);
  var col = vec3f(alb) * vec3f(1.04, 1.0, 0.95) * U.sunCol.rgb * NL * lit * 0.95 / PI;
  col += vec3f(alb) * vec3f(0.25, 0.42, 0.75) * U.sunCol.rgb * max(dot(N, toP), 0.0) * 0.045;
  col += vec3f(alb) * U.sunCol.rgb * 0.004;
  // incandescent seams: fresh faces glow
  let heat = in.data.y * (0.4 + 1.2 * vnoise(vec3f(q * 2.5, seed * 11.0)));
  col += vec3f(1.0, 0.30, 0.055) * heat * 7.0 + vec3f(1.0, 0.75, 0.35) * pow(heat, 3.0) * 9.0;
  var o: FOut;
  o.col = vec4f(col, 1.0); o.dist = vec4f(length(in.rel), 0.0, 0.0, 0.0);
  return o;
}

// ---------------------------------------------------------------- near ring debris in the camera's co-moving frame
struct VBig { @builtin(position) clip: vec4f, @location(0) rel: vec3f, @location(1) nrm: vec3f, @location(2) obj: vec3f, @location(3) @interpolate(flat) seed: f32 }
@group(1) @binding(6) var<storage, read> icoPos: array<vec4f>;
@group(1) @binding(7) var<storage, read> big: array<vec4f>;
@vertex
fn vsBig(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VBig {
  let o0 = big[ii * 3u]; let o1 = big[ii * 3u + 1u]; let o2 = big[ii * 3u + 2u];
  // o0: offset at closest time (world axes, m), radius. o1: velocity m/s, closest time. o2: spin axis, spin rate
  let t = U.camFwd.w;
  let dt = t - o1.w;
  // they come in out of the far distance and are left behind in it: the closing speed is far higher than the
  // near pass outside the crossing, so that no rock ever has to appear or vanish while it can be seen
  let gone = max(0.0, t - 24.0); let coming = max(0.0, 22.4 - t);
  let centre = o0.xyz + o1.xyz * dt + normalize(o1.xyz) * 9.0e4 * (gone * gone * gone - coming * coming * coming);
  let n0 = icoPos[vi].xyz;
  let seed = f32(ii) * 7.13;
  let axis = normalize(o2.xyz);
  let a = o2.w * dt + seed;
  let n = n0 * cos(a) + cross(axis, n0) * sin(a) + axis * dot(axis, n0) * (1.0 - cos(a));
  let q = n0 * 1.7 + seed;
  let bump = 0.72 + 0.55 * vnoise(q) + 0.25 * vnoise(q * 3.1) + 0.12 * vnoise(q * 8.0);
  let stretch = vec3f(1.0 + 0.4 * hash11(seed), 0.75 + 0.3 * hash11(seed + 1.0), 0.9);
  let rel = centre + n * stretch * o0.w * bump;
  var o: VBig;
  o.clip = project(rel);
  // dropped only once it is smaller than a pixel
  if (U.orbitN.w <= 0.001 || o0.w * 2.0 < length(centre) * U.camUp.w * 2.0 * U.res.w * 0.7) { o.clip = vec4f(2.0, 2.0, 0.0, 1.0); }
  o.rel = rel; o.nrm = n; o.obj = n0 * bump; o.seed = seed;
  return o;
}
fn rockNoise(p: vec3f) -> f32 {
  // two rotated octaves, so that the value-noise lattice never shows
  let a = vec3f(0.80 * p.x + 0.36 * p.y - 0.48 * p.z, -0.60 * p.x + 0.48 * p.y - 0.64 * p.z, 0.80 * p.y + 0.60 * p.z);
  return vnoise(a) * 0.62 + vnoise(a.zxy * 2.17 + 5.1) * 0.38;
}
@fragment
fn fsBig(in: VBig) -> FOut {
  var fn0 = normalize(cross(dpdx(in.rel), dpdy(in.rel)));
  if (dot(fn0, -in.rel) < 0.0) { fn0 = -fn0; }
  let q = in.obj * 5.0 + in.seed;
  let e = 0.16;
  let h0 = rockNoise(q); let hf = rockNoise(q * 4.3 + 2.0);
  let grad = vec3f(rockNoise(q + vec3f(e, 0.0, 0.0)) - h0, rockNoise(q + vec3f(0.0, e, 0.0)) - h0, rockNoise(q + vec3f(0.0, 0.0, e)) - h0) / e;
  let gradF = vec3f(rockNoise(q * 4.3 + vec3f(2.0 + e, 2.0, 2.0)) - hf, rockNoise(q * 4.3 + vec3f(2.0, 2.0 + e, 2.0)) - hf, rockNoise(q * 4.3 + vec3f(2.0, 2.0, 2.0 + e)) - hf) / e;
  let N = normalize(fn0 * 0.30 + normalize(in.nrm) * 0.85 - grad * 0.75 - gradF * 0.40);
  let ice = smoothstep(0.42, 0.68, rockNoise(in.obj * 1.9 + in.seed * 2.0));
  var alb = mix(vec3f(0.20, 0.165, 0.13), vec3f(0.56, 0.55, 0.54), ice) * (0.55 + 0.9 * rockNoise(in.obj * 17.0 + 3.0));
  alb *= 0.65 + 0.7 * smoothstep(0.25, 0.65, h0);                      // pits are darker
  let sun = U.sun.xyz;
  let pc = in.rel + U.camPlanet.xyz;
  let toP = normalize(-pc);
  let V = normalize(-in.rel);
  let toRing = U.orbitN.xyz * select(1.0, -1.0, dot(pc, U.orbitN.xyz) > 0.0);
  let NL = dot(N, sun);
  var col = alb * U.sunCol.rgb * max(NL * 0.88 + 0.12, 0.0) / PI;
  col += alb * vec3f(0.62, 0.48, 0.34) * U.sunCol.rgb * max(dot(N, toRing) * 0.6 + 0.4, 0.0) * 0.070;   // light off the ring sheet
  col += alb * vec3f(0.30, 0.42, 0.70) * U.sunCol.rgb * max(dot(N, toP) * 0.7 + 0.3, 0.0) * 0.032;      // light off the planet
  col += U.sunCol.rgb * ice * pow(max(dot(N, normalize(V + sun)), 0.0), 90.0) * 0.16;
  col += U.sunCol.rgb * pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(V, -sun), 0.0) * 0.07;            // backlit rim
  var o: FOut;
  o.col = vec4f(col, 1.0); o.dist = vec4f(length(in.rel), 0.0, 0.0, 0.0);
  return o;
}

// ---------------------------------------------------------------- lightning: emissive branching geometry
@group(1) @binding(8) var<storage, read> bolts: array<vec4f>;
struct VBolt { @builtin(position) clip: vec4f, @location(0) q: vec2f, @location(1) @interpolate(flat) inten: f32, @location(2) dist: f32 }
struct BOut { @location(0) col: vec4f, @location(1) dist: vec4f }
@vertex
fn vsBolt(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VBolt {
  let a = bolts[ii * 3u]; let b = bolts[ii * 3u + 1u]; let c = bolts[ii * 3u + 2u];
  // a: start (rel camera), width.  b: end, intensity.
  let corner = array<vec2f, 6>(vec2f(0, -1), vec2f(1, -1), vec2f(1, 1), vec2f(0, -1), vec2f(1, 1), vec2f(0, 1))[vi];
  var pa = a.xyz; var pb = b.xyz;
  let mid = mix(pa, pb, corner.x);
  let dist = length(mid);
  let dir = normalize(pb - pa);
  let side = normalize(cross(dir, normalize(mid)));
  let pix = dist * U.camUp.w * 2.0 * U.res.w;
  let w = max(a.w, pix * 1.1) * 5.0;
  let p = mid + side * corner.y * w + dir * (corner.x * 2.0 - 1.0) * w * 0.12;
  var o: VBolt;
  o.clip = project(p);
  o.q = vec2f(corner.x, corner.y);
  o.inten = b.w * min(1.0, a.w / (pix * 0.9) + 0.35);
  o.dist = dist;
  return o;
}
@fragment
fn fsBolt(in: VBolt) -> BOut {
  let y = abs(in.q.y) * 5.0;
  let core = exp(-y * y * 4.2);
  let halo = exp(-y * 0.85) * 0.12;
  var o: BOut;
  o.col = vec4f((vec3f(1.0, 0.96, 1.0) * core * 110.0 + vec3f(0.50, 0.46, 1.0) * halo * 40.0) * in.inten, 0.0);
  o.dist = vec4f(in.dist, 0.0, 0.0, 0.0);
  return o;
}
