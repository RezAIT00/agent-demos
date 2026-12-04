// ---------------------------------------------------------------- the shared point field: stars, galaxies, web, letters
@group(2) @binding(0) var<uniform> C: CU;
@group(2) @binding(1) var<storage, read> parts: array<vec4f>;
@group(2) @binding(2) var tGal: texture_3d<f32>;
@group(2) @binding(3) var<storage, read> web: array<vec4f>;    // position in box units, local density
@group(2) @binding(4) var<storage, read> textT: array<vec4f>;  // target (px from centre), start time, random

// the final collapse: everything spirals into the focus
fn swirl(rel: vec3f, focus: vec3f, h: f32) -> vec3f {
  let s = pow(C.coll.x, 0.7 + 0.6 * h);
  let a = C.coll.y * (0.7 + 0.6 * h);
  let k = U.camFwd.xyz;
  let d = rel - focus;
  return focus + (d * cos(a) + cross(k, d) * sin(a) + k * dot(k, d) * (1.0 - cos(a))) * s;
}
fn onScreen(rel: vec3f) -> bool {
  let z = dot(rel, U.camFwd.xyz);
  return z > 0.0 && abs(dot(rel, U.camRight.xyz)) <= z * U.camRight.w * 1.03 && abs(dot(rel, U.camUp.xyz)) <= z * U.camUp.w * 1.03;
}

@compute @workgroup_size(64)
fn stars(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= 1048576u) { return; }
  let P = parts[i * 2u]; let V = parts[i * 2u + 1u];
  let kind = u32(P.w); let k = kind & 7u; let gal = kind >> 3u;
  if (k == 2u) { return; }                     // gas: it shows only as dust
  let x = P.xyz + V.xyz * C.camGal.w;
  let g = x - C.camGal.xyz;
  var rel = C.ax.xyz * g.x + C.ay.xyz * g.y + C.az.xyz * g.z;
  if (C.coll.x < 1.0) { rel = swirl(rel, C.focus.xyz, rnd(i * 7u + 3u)); }
  if (!onScreen(rel)) { return; }
  var F = V.w * C.ax.w / (dot(rel, rel) + C.ay.w * C.ay.w) * C.focus.w * C.misc.z;
  // the extra stars that make the night sky are not part of the galaxy's census: from afar they fade to their share
  if (k == 4u) { F *= mix(1.0, 0.04, smoothstep(0.8, 4.0, length(rel))); }
  F = min(F, 14.0);
  if (F < 0.0015) { return; }
  let h2 = rnd(i * 7u + 5u);
  // old warm light in the middle, hot blue stars out in the arms
  let rc = min(length(x - C.core1.xyz), length(x - C.core2.xyz));
  let hotFrac = mix(0.05, 0.48, smoothstep(2.0, 8.5, rc));
  var T = mix(3800.0, 6400.0, h2);
  if (h2 > 1.0 - hotFrac) { T = 8000.0 + 20000.0 * (h2 - 1.0 + hotFrac) / hotFrac; }
  if (k == 1u) { T = 3600.0 + 1700.0 * h2; }
  if (k == 4u) { T = 3200.0 + 16000.0 * h2 * h2 * h2; }
  if (k == 3u) { T = 12000.0 + 20000.0 * h2; }
  var col = blackbody(T);
  col /= max(lum(col), 0.3);
  col = pow(col, vec3f(1.35));
  if (k == 3u) { F *= 1.7 * (1.0 + 2.2 * C.core1.w); if (h2 < 0.42) { col = vec3f(3.0, 0.5, 1.0); } }
  // starbursts where the two disks run into each other
  if (C.core1.w > 0.0 && k != 4u) {
    let s = textureSampleLevel(tGal, sClamp, x / (2.0 * GAL_HALF) + 0.5, 0.0);
    let ov = smoothstep(1.2, 24.0, min(s.r, s.g));
    let pick = rnd(i * 7u + 6u);
    if (pick < ov * 0.40) {
      col = select(vec3f(0.7, 0.95, 2.4), vec3f(2.5, 0.55, 1.05), h2 > 0.55);
      F *= 1.0 + 12.0 * ov * C.core1.w;
      // a few of them are super star clusters, each as bright as a thousand of its neighbours
      if (pick < ov * 0.006) { col = mix(col, vec3f(1.6, 1.2, 1.7), 0.5); F = min(F * (1.0 + 22.0 * C.core1.w), 60.0); }
    }
  }
  // extinction by the dust between the star and the camera
  let toC = C.camGal.xyz - x;
  let len = length(toC);
  let seg = min(len, 8.0);
  let dc = toC / max(len, 1e-6);
  var od = 0.0;
  for (var j = 0; j < 5; j++) {
    let pj = x + dc * (seg * (f32(j) + 0.5) / 5.0);
    od += textureSampleLevel(tGal, sClamp, pj / (2.0 * GAL_HALF) + 0.5, 0.0).b;
  }
  col *= exp(-vec3f(0.75, 1.0, 1.35) * (od * seg / 5.0 * 0.022));
  splat(rel, col * F, true, i * 3u + u32(U.jitter.z) * 7919u, F > 0.25);
}

@compute @workgroup_size(64)
fn webPoints(@builtin(global_invocation_id) id: vec3u) {
  // rows 0..4 are the five nested levels, rows 5..9 scatter a companion beside each galaxy of every level,
  // rows 10..11 two more beside those of the largest
  var level = id.y % 5u;
  var copy = id.y / 5u;
  if (id.y >= 10u) { level = 4u; copy = id.y - 8u; }
  let i = id.x;
  if (i >= 1048576u) { return; }
  let w = webWeight(level);
  let isText = level == 4u && copy == 0u && i < NTEXT;
  if (w <= 0.001 && !isText) { return; }
  let a = web[i];
  let size = webSize(level);
  var p = a.xyz * size;
  if ((level & 1u) == 1u) { p = a.yzx * size; }   // turned, so a level does not repeat the one inside it
  if (copy > 0u) {
    let j = i * 23u + copy * 7919u;
    let g = vec3f(rnd(j) + rnd(j + 1u) - 1.0, rnd(j + 2u) + rnd(j + 3u) - 1.0, rnd(j + 4u) + rnd(j + 5u) - 1.0);
    p += g * size * 0.009 * (1.4 - a.w);
  }
  var rel = p - C.webCam.xyz;                   // Mpc, world axes
  let h = rnd(i * 11u + id.y);
  let h2 = rnd(i * 11u + 5u + id.y);
  // galaxies in crowded places are dimmed so that knots never burn the frame out
  // bright in filaments and nodes, almost nothing in the voids
  let dense = smoothstep(0.14, 0.70, a.w);
  var F = w * C.webW.w * (0.22 + 7.0 * pow(h, 14.0)) * (0.05 + 1.7 * dense * dense) * select(1.0, 0.7, copy > 0u) * sq(size * 0.30) / (dot(rel, rel) + sq(size * 0.07));
  // knots close to the camera are dimmed so that they never burn the frame out
  F /= 1.0 + 4.0 * dense * (1.0 - smoothstep(0.05, 0.35, length(rel) / size));
  let off = dot(p, U.camFwd.xyz);
  F = min(F, 5.0) * (0.07 + exp(-sq(off / (0.095 * size)))) * (1.0 - smoothstep(0.38, 0.5, max(abs(a.x), max(abs(a.y), abs(a.z)))));
  var col = mix(mix(vec3f(0.55, 0.38, 1.25), vec3f(0.42, 0.82, 1.65), smoothstep(0.12, 0.45, a.w)), vec3f(2.0, 1.2, 0.60), smoothstep(0.62, 0.88, a.w));
  if (h2 > 0.93) { col = vec3f(2.0, 0.62, 0.95); }
  F *= C.misc.w;
  if (isText) {
    // galaxies pulled onto the strokes of the program
    let tg = textT[i];
    let u = clamp((C.coll.w - tg.z) / 0.42, 0.0, 1.0);
    if (u > 0.0) {
      let e = u * u * (3.0 - 2.0 * u);
      let D = C.webCam.w;
      let goal = U.camFwd.xyz * D + (U.camRight.xyz * tg.x + U.camUp.xyz * tg.y) * C.misc.x;
      let bend = vec3f(rnd(i * 13u + 1u), rnd(i * 13u + 2u), rnd(i * 13u + 3u)) - 0.5;
      rel = mix(rel, goal, e) + bend * (sin(e * PI) * D * 0.11);
      let tf = C.coll.z * (0.66 + 1.5 * pow(tg.w, 18.0));
      F = mix(F, tf, smoothstep(0.35, 1.0, e));
      let ink = select(vec3f(0.92, 0.97, 1.12), vec3f(1.2, 0.98, 0.72), h2 > 0.78);
      col = mix(col, ink, e);
    }
  }
  // while the program is being written the galaxies behind the words stand back, so the words read on a phone
  if (!isText || C.coll.w < textT[i].z) {
    let writing = smoothstep(42.8, 43.5, C.coll.w);
    let z = dot(rel, U.camFwd.xyz);
    if (writing > 0.0 && z > 0.0) {
      let px = dot(rel, U.camRight.xyz) / (z * U.camRight.w) * 960.0;
      let py = dot(rel, U.camUp.xyz) / (z * U.camUp.w) * 540.0;
      F *= 1.0 - 0.80 * writing * smoothstep(720.0, 600.0, abs(px)) * smoothstep(520.0, 440.0, py) * smoothstep(-420.0, -340.0, py);
    }
  }
  if (C.coll.x < 1.0) { rel = swirl(rel, -C.webCam.xyz, rnd(i * 17u + level)); }
  F *= C.misc.z;
  if (F < 0.0015 || !onScreen(rel)) { return; }
  splat(rel, col * F, true, i * 3u + id.y * 977u + u32(U.jitter.z) * 7919u, F > 0.45 || isText);
}
