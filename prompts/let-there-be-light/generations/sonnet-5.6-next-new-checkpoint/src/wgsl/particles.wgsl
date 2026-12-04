// ---------------------------------------------------------------- weather, spray, moon dust, ignition sparks
@group(1) @binding(2) var<storage, read> dust: array<vec4f>;
@group(1) @binding(3) var<storage, read> blocks: array<vec4f>;
@group(1) @binding(4) var tDisp: texture_2d_array<f32>;
@group(1) @binding(5) var tDeriv: texture_2d_array<f32>;

fn wrapBox(h: vec3f, size: vec3f, cam: vec3f) -> vec3f {
  // a lattice of world-anchored points repeated around the camera
  let p = h * size;
  return p - cam - size * floor((p - cam) / size + 0.5);
}
fn seaAt(xz: vec2f) -> vec4f {
  let a = textureSampleLevel(tDisp, sRep, xz / 1900.0 + 0.5 / 256.0, 0, 0.0).xyz;
  let b = textureSampleLevel(tDisp, sRep, xz / 233.0 + 0.5 / 256.0, 1, 0.0).xyz;
  let J = textureSampleLevel(tDeriv, sRep, xz / 233.0 + 0.5 / 256.0, 1, 0.0).z;
  let J0 = textureSampleLevel(tDeriv, sRep, xz / 1900.0 + 0.5 / 256.0, 0, 0.0).z;
  return vec4f((a + b), min(J, J0 + 0.1));
}
fn litWater(rel: vec3f, rd: vec3f) -> vec3f {
  let sun = U.sun.xyz;
  var c = skyAmbient(RP + 100.0, sun.y) * 0.55 + vec3f(0.006, 0.008, 0.01) * U.sunCol.rgb;
  c += U.sunCol.rgb * sunTrans(RP + 100.0, sun.y) * (0.012 + 0.10 * phaseHG(dot(rd, sun), 0.65));
  let n = i32(U.flags.y);
  for (var i = 0; i < n; i++) {
    let lp = U.lights[i * 2]; let lc = U.lights[i * 2 + 1];
    let d = lp.xyz - rel;
    c += lc.rgb * (lp.w * lp.w / (dot(d, d) + lp.w * lp.w)) * 0.25;
  }
  return c;
}

@compute @workgroup_size(64)
fn rain(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= 16000u || U.rain.x <= 0.001) { return; }
  let h = vec3f(rnd(i * 3u + 1u), rnd(i * 3u + 2u), rnd(i * 3u + 3u));
  let t = U.camFwd.w;
  let cam = vec3f(U.camSite.x, U.camPlanet.w, U.camSite.z);
  let size = vec3f(70.0, 46.0, 70.0);
  let vel = vec3f(16.0 * U.wind.y + 2.0, -10.0, 0.0);
  var rel = wrapBox(h + vec3f(vel.x * t / size.x, vel.y * t / size.y, 0.0) + vec3f(rnd(i + 77u)), size, cam);
  let alt = rel.y + cam.y;
  if (alt < 1.0 || alt > 800.0) { return; }
  let d = length(rel);
  if (d < 1.5 || d > 36.0) { return; }
  let rd = rel / d;
  // a drop covers a small part of a pixel: faint streaks that read against the dark, never a veil
  let col = litWater(rel, rd) * 0.30 * U.rain.x * smoothstep(30.0, 12.0, d) * smoothstep(1.5, 4.0, d) * sq(5.0 / (5.0 + d)) * growth(rel);
  // a short streak; the camera's own motion adds the rest across sub-frames
  for (var k = 0u; k < 9u; k++) {
    let p = rel - vel * (f32(k) / 9.0) * 0.011;
    splat(p, col * 0.5, false, i * 16u + k * 5u + u32(U.jitter.z), false);
  }
}

// ---------------------------------------------------------------- the Moon's dust, later the ring's fine fraction
fn orbitWorld(x: f32, th: f32, z: f32) -> vec3f {
  let r = U.moonAxis.w + x;
  return -U.camPlanet.xyz + (U.moonAxis.xyz * cos(th) + U.orbit.xyz * sin(th)) * r + U.orbitN.xyz * z;
}
@compute @workgroup_size(64)
fn moonDust(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&dust) / 2u) { return; }
  let t = U.camFwd.w;
  let a = dust[i * 2u]; let b = dust[i * 2u + 1u];   // a: pos (orbit frame), size.  b: block, rand, release, seam
  if (t < 15.1) { return; }
  if (b.w > 60000.0 && t < b.z) { return; }
  let block = u32(b.x);
  var p = a.xyz + blocks[block * 2u].xyz * blockSep(min(t, b.z));
  var th = p.y / U.moonAxis.w;
  var x = p.x; var z = p.z;
  let h1 = rnd(i * 5u + 1u); let h2 = rnd(i * 5u + 2u); let h3 = rnd(i * 5u + 3u);
  if (t > b.z) {
    let tau = U.orbit.w;
    let aM = U.moonAxis.w;
    x = p.x * ringSpread(tau) + (h1 - 0.5) * 1100000.0 * (1.0 - exp(-tau / 9000.0)) * sin(keplerN(aM) * tau * 0.13 + h2 * TAU);
    th = p.y / aM + (keplerN(aM + x) - keplerN(aM)) * tau + (rnd(i * 5u + 4u) - 0.5) * alongSpread(tau) * 1.1;
    z = p.z * (0.02 + 0.98 * exp(-tau / 26000.0)) + (h3 - 0.5) * 110000.0 * (1.0 - exp(-tau / 9000.0));
  } else {
    // jets of dust squeezed out of the opening seams
    let q = max(0.0, t - 15.1);
    let dir = normalize(p + vec3f(h1 - 0.5, h2 - 0.5, h3 - 0.5) * 900000.0);
    p += dir * q * q * 380000.0 * h3;
    x = p.x; th = p.y / U.moonAxis.w; z = p.z;
  }
  let rel = orbitWorld(x, th, z) + blast(h1, h2, h3);
  let d = length(rel);
  let pc = rel + U.camPlanet.xyz;
  let sun = U.sun.xyz;
  let sh = raySphere(pc, sun, RP);
  let lit = select(1.0, 0.03, sh.y >= sh.x && sh.x > 0.0);
  let ice = select(vec3f(0.50, 0.42, 0.34), vec3f(0.62, 0.72, 0.86), h2 > 0.8);
  var col = ice * U.sunCol.rgb * lit * (0.5 + 2.5 * phaseHG(dot(rel / d, sun), 0.5)) * 0.010 + ice * U.sunCol.rgb * 0.00016;
  // hot at first
  let age = max(0.0, t - b.z);
  col += vec3f(1.0, 0.34, 0.07) * exp(-age * 1.6) * exp(-b.w / 120000.0) * 0.5 * smoothstep(15.1, 15.4, t);
  let px = d * U.camUp.w * 2.0 * U.res.w;
  col *= clamp(sq(9000.0 / px), 0.12, 5.0) * U.orbitN.w;
  col *= 1.0 - smoothstep(31.8, 32.38, t);   // the last of the fine dust thins away behind
  splat(rel, col, false, i * 3u + u32(U.jitter.z) * 101u, false);
}

// ---------------------------------------------------------------- sparks condensing on the front
@compute @workgroup_size(64)
fn sparks(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= 200000u || U.frontT.y < 0.5) { return; }
  let t = U.camFwd.w;
  let h1 = rnd(i * 3u); let h2 = rnd(i * 3u + 1u); let h3 = rnd(i * 3u + 2u);
  let cz = 1.0 - 2.0 * h1; let sz = sqrt(max(0.0, 1.0 - cz * cz));
  let dir = vec3f(sz * cos(h2 * TAU), cz, sz * sin(h2 * TAU));
  let r = U.front.w;
  let lag = h3 * h3 * h3;
  let rel = U.front.xyz + dir * r * (1.0 - 0.45 * lag);
  let d = length(rel);
  let age = t - 1.0;
  let fade = exp(-age * 1.6) * (1.0 - lag) * smoothstep(0.0, 0.03, age);
  let col = mix(vec3f(1.0, 0.82, 0.55), vec3f(0.45, 0.65, 1.0), lag * 1.6) * fade * 9.0 * (0.1 + 2.4 * sq(rnd(i + 7u))) * clamp((r * 0.2 + 60.0) / (d + 1.0), 0.05, 2.0);
  splat(rel, col, false, i * 13u + u32(U.jitter.z), i < 3000u);
}

// ---------------------------------------------------------------- the atmosphere and ocean torn off into a tail
@compute @workgroup_size(64)
fn stripTail(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= 300000u) { return; }
  let t = U.camFwd.w;
  let toStar = toStarDir();
  // two thirds of the gas leaves from a few hundred vents and so draws streamers; the rest is spray
  let vent = i % 640u;
  let loose = i >= 200000u;
  let key = select(vent, i, loose);
  let h1 = rnd(key * 7u + 1u); let h2 = rnd(key * 7u + 2u); let h3 = rnd(key * 7u + 3u); let h5 = rnd(key * 7u + 5u);
  let h4 = rnd(i * 7u + 4u); let h6 = rnd(i * 7u + 6u); let h7 = rnd(i * 7u + 7u);
  let cz = 1.0 - 2.0 * h1; let sz = sqrt(max(0.0, 1.0 - cz * cz));
  var n = vec3f(sz * cos(h2 * TAU), cz, sz * sin(h2 * TAU));
  if (dot(n, toStar) < -0.1) { n = n - 2.0 * dot(n, toStar) * toStar; }
  let start = 31.0 + (1.0 - dot(n, toStar)) * 0.3 + select(h4 * 1.5, h4 * h4 * 0.8, loose);
  let tau = t - start;
  if (tau <= 0.0) { return; }
  // lifted off the surface, bent round the planet and carried downwind
  let lift = n * (RP * (1.01 + tau * (0.25 + 0.9 * h3)));
  var side = n - toStar * dot(n, toStar);
  side /= max(length(side), 1e-4);
  var p = lift - toStar * (RP * tau * (1.5 + tau * (5.0 + 20.0 * h5 * h5))) + side * (RP * 0.45 * min(tau, 1.0) * h3);
  let q = n * 3.0 + vec3f(tau * 1.7);
  p += (vec3f(vnoise(q), vnoise(q + 7.0), vnoise(q + 13.0)) - 0.5) * (RP * 1.5 * min(tau, 1.8));
  p += (vec3f(h6, h7, rnd(i * 7u + 8u)) - 0.5) * (RP * select(0.025 + 0.05 * tau, 0.5 * min(tau, 1.6), loose));
  let rel = p - U.camPlanet.xyz;
  let d = length(rel);
  let hot = exp(-tau * 2.2);
  var col = vec3f(0.14, 0.58, 1.45);
  if (h5 > 0.55) { col = vec3f(1.25, 0.22, 0.80); }
  if (h5 > 0.80) { col = vec3f(1.55, 0.55, 0.10); }
  col = mix(col, vec3f(1.1, 1.25, 1.35), clamp(hot * 1.5, 0.0, 1.0));
  let px = d * U.camUp.w * 2.0 * U.res.w;
  col *= U.extra.z * 0.11 * (0.35 + 2.0 * hot) * select(1.0, 0.5, loose) * smoothstep(0.0, 0.08, tau) * clamp(sq(60000.0 / px), 0.15, 3.0) * (1.0 - smoothstep(32.05, 32.6, t));
  splat(rel, col, false, i * 3u + u32(U.jitter.z) * 131u, false);
}
