// Froxel volumetric light (near) + aerial perspective, ground fog and mist (far). OWNER: agent B. Uses scene group 0, own group 1.
import { COMMON_WGSL } from '../gpu/common.wgsl.js'; import { SKYU_WGSL, FS_VS } from './shared.js';
export const FOG_COMMON = /* wgsl */`${SKYU_WGSL}
@group(1) @binding(0) var<uniform> S: SkyU;
const FROX_N = 0.4;
fn hg(c: f32, g: f32) -> f32 { let g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(max(1e-4, 1.0 + g2 - 2.0 * g * c), 1.5)); }
fn fogPhase(c: f32) -> f32 { return 0.62 * hg(c, 0.74) + 0.38 * hg(c, 0.12); }
fn fogNoise(p: vec3f) -> f32 { return textureSampleLevel(noise3, sampRep, p, 0.0).g; }
// extinction of the ground layers (1/m) at a render-space point: x = fog + mist, y = humid air near the ground
fn fogDensity(p: vec3f, detail: bool) -> f32 { let y = p.y; var s = S.haze.z * exp(-max(0.0, y - 64.0) / S.haze.w) ; if (detail) { s += S.extra.x * exp(-max(0.0, y - 70.0) / 90.0 - distance(p, F.camPos) / 130.0); }
  let h = (y - S.mist.y) / S.mist.z; if (S.mist.x > 1e-6 && h < 3.2) { let q = vec3f(p.x + F.originWrap.x - S.wind.x, y * 2.2, p.z + F.originWrap.z - S.wind.y); let n1 = fogNoise(q * vec3f(1.0 / 512.0)); var n = n1; if (detail) { n = n1 * 0.62 + 0.38 * fogNoise(q * vec3f(1.0 / 64.0) + vec3f(0.0, S.wind.z * 0.02, 0.0)); }
    let top = h + (n - 0.5) * 2.4; s += S.mist.x * (1.0 - smoothstep(0.15, 1.5, top)) * (0.35 + 1.3 * n); }
  return s; }
`;
export const FROXEL_WGSL = COMMON_WGSL + /* wgsl */`
@group(1) @binding(1) var prevT: texture_3d<f32>; @group(1) @binding(2) var outS: texture_storage_3d<rgba16float, write>; @group(1) @binding(3) var noise3: texture_3d<f32>; @group(1) @binding(4) var causticT: texture_2d<f32>;
${FOG_COMMON}
fn leafShadow(p: vec3f) -> f32 { let r = length(p - F.camPos); if (r > F.shadowRange1 * 0.95) { return 1.0; } let c = select(0u, 1u, r > F.shadowRange0 * 0.9); let q = select2m(c) * vec4f(p, 1.0); let uv = q.xy * vec2f(0.5, -0.5) + 0.5; if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return 1.0; } return textureSampleCompareLevel(foliageShadowTex, sampCmp, uv, c, q.z - 0.0002); }
@compute @workgroup_size(8, 8, 4) fn main(@builtin(global_invocation_id) id: vec3u) { let G = S.size.xyz; if (any(vec3f(id) >= G)) { return; } let fr = u32(S.misc.x);
  let ratio = S.size.w / FROX_N; let c0 = (vec3f(id) + 0.5) / G; let d0 = viewDir(c0.xy); let z0 = FROX_N * pow(ratio, c0.z); let p0 = F.camPos + d0 * (z0 / dot(d0, F.camForward));
  let q = F.prevViewProjNJ * vec4f(p0, 1.0); let puv = q.xy / max(q.w, 1e-4) * vec2f(0.5, -0.5) + 0.5; let pw = log(max(q.w, 1e-4) / FROX_N) / log(ratio); var hist = vec4f(0.0); let valid = S.misc.z < 0.5 && q.w > FROX_N && all(puv > vec2f(0.0)) && all(puv < vec2f(1.0)) && pw < 1.0; if (valid) { hist = textureSampleLevel(prevT, sampLin, vec3f(puv, pw), 0.0); }
  // thin haze changes little: a quarter of the cells per frame is enough, half in fog, mist and damp air
  let thin = F.underwater < 0.5 && S.haze.z + S.mist.x < 2e-5 && S.extra.x < 2.5e-4; if (valid && ((id.x + id.y * 2u + id.z + fr) & select(1u, 3u, thin)) != 0u) { textureStore(outS, id, hist); return; }
  let bn = blueNoise(id.xy + vec2u(id.z * 17u, id.z * 29u), 5u); let c1 = (vec3f(id) + vec3f(0.5) + (bn.xyz - 0.5)) / G; let d = viewDir(c1.xy); let z = FROX_N * pow(ratio, c1.z); let p = F.camPos + d * (z / dot(d, F.camForward));
  var sig: f32; var J: vec3f; let under = F.underwater > 0.5 ;
  var amb = probeAmbient(p); { let sl = max(lum(skySH[4].rgb), 1e-9); let al = lum(amb); let top = (sl + lum(F.keyColor) * 0.06) * 1.3; amb = mix(amb, skySH[4].rgb / sl * min(al, top), 0.8 * smoothstep(35.0, 80.0, length(p - F.camPos))); } var vis = 0.0; let ck = dot(d, F.keyDir);
  if (max(F.keyColor.r, F.keyColor.b) > 0.0 && F.keyDir.y > -0.05) { let u = blueNoise(id.xy + vec2u(id.z * 11u, id.z * 5u), 6u); let far = length(p - F.camPos) > F.shadowRange1 * 0.95; let kd = coneDir(F.keyDir, F.keyAngle, u.xy); let h = trace(p, kd, 420.0, FLAG_SOLID, select(-1.0, u.z, far)); if (h.id == 0u) { vis = leafShadow(p) * cloudShadow(p); if (vis > 0.0 && F.keyDir.y < 0.6) { vis *= farShadow(p, kd); } } }
  if (under) { sig = 0.120; let dn = max(0.0, S.extra.w - p.y); let kr = normalize(vec3f(F.keyDir.x * 0.75, max(F.keyDir.y, 0.2), F.keyDir.z * 0.75)); let cu = (p.xz + F.originWrap.xz + kr.xz / kr.y * (S.extra.w - p.y)) / 7.0; let ca = textureSampleLevel(causticT, sampRep, cu, 3.6).r;
    let Td = exp(-vec3f(0.27, 0.105, 0.098) * dn / kr.y); J = Td * (F.keyColor * vis * hg(ck, 0.62) * (0.10 + 0.42 * ca * ca * ca) * 0.23 + amb * 0.095); }
  else { sig = S.haze.x * exp(-max(0.0, p.y - 64.0) / S.haze.y) + fogDensity(p, true); J = F.keyColor * vis * fogPhase(ck) + amb; if (S.mist.x > 2e-4) { let mk = sat(S.mist.x * 100.0); J = J - amb * 0.35 * mk + F.keyColor * 0.022 * mk * cloudShadow(p) * sat((p.y - S.mist.y) / S.mist.z * 0.5 + 0.45); } if (F.lightning > 0.0) { J += vec3f(0.85, 0.9, 1.15) * F.lightning * 1.2 * smoothstep(0.0, 0.02, lum(amb)); } }
  var cur = vec4f(J, sig * 100.0); if (valid) { cur = mix(hist, cur, select(0.11, 0.18, thin)); } textureStore(outS, id, cur); }
`;
export const FROXINT_WGSL = COMMON_WGSL + /* wgsl */`
@group(1) @binding(1) var inS: texture_3d<f32>; @group(1) @binding(2) var outI: texture_storage_3d<rgba16float, write>; @group(1) @binding(3) var noise3: texture_3d<f32>;
${FOG_COMMON}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { let G = S.size.xyz; if (any(vec2f(id.xy) >= G.xy)) { return; } let d = viewDir((vec2f(id.xy) + 0.5) / G.xy); let k = 1.0 / dot(d, F.camForward); let ratio = S.size.w / FROX_N; var L = vec3f(0.0); var T = 1.0; var zp = 0.0;
  for (var z = 0; z < i32(G.z); z++) { let s = textureLoad(inS, vec3i(vec2i(id.xy), z), 0); let zz = FROX_N * pow(ratio, f32(z + 1) / G.z); let st = exp(-s.a * 0.01 * (zz - zp) * k); L += s.rgb * T * (1.0 - st); T *= st; zp = zz; textureStore(outI, vec3i(vec2i(id.xy), z), vec4f(L, T)); } }
`;
export const COMPOSITE_WGSL = COMMON_WGSL + FS_VS + /* wgsl */`
@group(1) @binding(1) var hdrT: texture_2d<f32>; @group(1) @binding(2) var depthT: texture_depth_2d; @group(1) @binding(3) var noise3: texture_3d<f32>; @group(1) @binding(4) var froxT: texture_3d<f32>; @group(1) @binding(5) var cloudT: texture_2d<f32>;
${FOG_COMMON}
// sunlit rain opposite the sun: primary bow at 40.6-42.4 degrees, fainter reversed secondary at 50-53.5
fn bow(v: vec3f) -> vec3f { let a = degrees(acos(clamp(-dot(v, F.sunDir), -1.0, 1.0))); let x = (a - 40.5) / 1.9; let y = (53.6 - a) / 3.2; let g = vec3f(0.88, 0.55, 0.18); let w = vec3f(0.20, 0.20, 0.22); let p = exp(-(x - g) * (x - g) / (w * w)); let s = exp(-(y - g) * (y - g) / (w * w)) * 0.28; return p + s + vec3f(0.16) * smoothstep(41.5, 30.0, a) * step(a, 41.5); }
fn scrOf(p: vec3f) -> vec3f { let q = F.viewProjNJ * vec4f(p, 1.0); return vec3f(q.xy / max(q.w, 1e-3) * vec2f(0.5, -0.5) + 0.5, select(-1.0, 1.0, q.w > 0.0)); }
// a forked discharge from the cloud base to the ground, evaluated only while it glows
fn bn1(x: f32, s: u32) -> f32 { let i = floor(x); let f = x - i; let u = f * f * (3.0 - 2.0 * f); return mix(h01(hashu(u32(i32(i) + 4096) * 31u + s)), h01(hashu(u32(i32(i) + 4097) * 31u + s)), u) - 0.5; }
fn boltAt(y: f32, s: u32, amp: f32) -> vec2f { return amp * vec2f(bn1(y / 310.0, s) * 330.0 + bn1(y / 92.0, s + 7u) * 100.0 + bn1(y / 27.0, s + 13u) * 30.0 + bn1(y / 9.0, s + 17u) * 9.0, bn1(y / 310.0, s + 23u) * 330.0 + bn1(y / 92.0, s + 29u) * 100.0); }
fn segD(p: vec2f, a: vec2f, b: vec2f) -> f32 { let d = b - a; let t = sat(dot(p - a, d) / max(dot(d, d), 1e-6)); return length(p - a - d * t); }
fn bolt(uv: vec2f, dist: f32) -> f32 { let c = vec3f(S.flash.x, 0.0, S.flash.y); let R = length(c.xz - F.camPos.xz); if (dist < R * 0.97) { return 0.0; } let mid = scrOf(vec3f(c.x, 300.0, c.z)); if (mid.z <= 0.0) { return 0.0; } let asp = vec2f(F.renderSize.x / F.renderSize.y, 1.0); let P = uv * asp; let far = abs(P.x - mid.x * asp.x) * max(R, 200.0) / 900.0; if (far > 1.0) { return 0.0; }
  let sd = hashu(u32(i32(floor(S.flash.x + F.originWrap.x)) + 65536) * 7919u + u32(i32(floor(S.flash.y + F.originWrap.z)) + 65536)); let top = S.cl0.z + 40.0; let gy = 66.0; let g0 = boltAt(gy, sd, 1.0); let w = max(1.0 / F.renderSize.y, 0.9 / R); var L = 0.0; var dm = 1e3; let N = 40.0; var a = vec2f(0.0);
  for (var k = 0.0; k <= N; k += 1.0) { let y = mix(top, gy, k / N); let o = boltAt(y, sd, 1.0) - g0; let q = scrOf(vec3f(c.x + o.x, y, c.z + o.y)).xy * asp; if (k > 0.0) { dm = min(dm, segD(P, a, q)); } a = q; } let ds = dm / w; L += exp(-ds * ds) + 0.012 * exp(-ds * 0.10) + 0.0012 * exp(-ds * 0.018);
  for (var j = 0u; j < 4u; j++) { let r = rnd4(sd + j * 101u); let y0 = mix(top, gy, 0.12 + 0.60 * r.x); let len = (y0 - gy) * (0.30 + 0.45 * r.y); let b0 = boltAt(y0, sd, 1.0) - g0; let s0 = boltAt(y0, sd + 41u + j, 0.6); var db = 1e3; for (var k = 0.0; k <= 14.0; k += 1.0) { let f = k / 14.0; let y = y0 - len * f; let o = b0 + boltAt(y, sd + 41u + j, 0.6) - s0 + (r.zw - 0.5) * 2.2 * len * f; let q = scrOf(vec3f(c.x + o.x, y, c.z + o.y)).xy * asp; if (k > 0.0) { let dd = segD(P, a, q) / max(1.0 - 0.75 * f, 0.2); db = min(db, dd); } a = q; } let wb = w * 0.62; L += exp(-db * db / (wb * wb)) * 0.30; }
  return L * (1.0 - smoothstep(0.35, 1.0, far)); }
@fragment fn fs(i: FSO) -> @location(0) vec4f { let px = vec2i(i.p.xy); let dep = textureLoad(depthT, px, 0); var c = textureLoad(hdrT, px, 0).rgb; let v = viewDir(i.uv); let cf = dot(v, F.camForward); let sky = dep <= 0.0; var t = 1e6; if (!sky) { t = linearDepth(dep) / cf; }
  let bn = blueNoise(vec2u(px), 3u); let under = F.underwater > 0.5;
  if (sky) { let k = textureSampleLevel(cloudT, sampLin, (i.p.xy - vec2f(F.jitter.x, -F.jitter.y)) / F.renderSize, 0.0); c = c * k.a + k.rgb; }
  let t0 = S.size.w / cf;
  if (!under) {
    if (!sky && t > t0) { let ym = max(0.0, F.camPos.y + v.y * t * 0.5 - 64.0); let hz = S.haze.x * exp(-ym / S.haze.y); let T = exp(-(vec3f(5.8e-6, 13.6e-6, 33.1e-6) + hz) * (t - t0)); let hd = normalize(vec3f(v.x, max(v.y, 0.0) + 0.022, v.z)); c = c * T + skyRadiance(hd) * (1.0 - T); }
    if (t > t0 && S.haze.z + S.mist.x > 1e-6) { var t1 = min(t, 9000.0); let yTop = max(S.mist.y + S.mist.z * 3.2, 64.0 + S.haze.w * 4.0); if (v.y > 0.0) { t1 = min(t1, (yTop - F.camPos.y) / max(v.y, 1e-5)); }
      if (F.camPos.y > yTop && v.y < 0.0) { let te = (yTop - F.camPos.y) / v.y; if (te > t1) { t1 = 0.0; } }
      if (t1 > t0) { let N = 7.0; let r = t1 / t0; var a = t0; var L = vec3f(0.0); var T = 1.0; let ph = fogPhase(dot(v, F.keyDir)); let mk = sat(S.mist.x * 100.0); let amb = (skySH[4].rgb * 0.45 + skySH[0].rgb * 0.45) * (1.0 - 0.35 * mk) + F.keyColor * 0.022 * mk;
        for (var k = 0.0; k < N; k += 1.0) { let b = t0 * pow(r, (k + 1.0) / N); let tt = mix(a, b, fract(bn.x + k * 0.618)); let p = F.camPos + v * tt; let s = fogDensity(p, false); let st = exp(-s * (b - a)); if (st < 0.9999) { L += T * (1.0 - st) * (F.keyColor * cloudShadow(p) * ph * (0.35 + 0.65 * sat(F.keyDir.y * 3.0)) + amb); T *= st; } a = b; } c = c * T + L; } }
  } else { let ab = vec3f(0.18, 0.004, 0.0); let tt = min(t, 200.0); c *= exp(-ab * tt); }
  let z = min(t * cf, S.size.w); let w = log(max(z, FROX_N) / FROX_N) / log(S.size.w / FROX_N); let gz = S.size.z; let f = textureSampleLevel(froxT, sampLin, vec3f(i.uv + (bn.yz - 0.5) / S.size.xy * 0.8, w - 0.5 / gz), 0.0); let near = sat(z / FROX_N);
  if (under) { c = c * mix(1.0, f.a, near) * 1.0 + f.rgb * vec3f(0.36, 0.86, 1.0); } else { c = c * mix(1.0, f.a, near) + f.rgb * near; }
  if (S.extra.y > 0.003 && !under) { c += F.sunColor * bow(v) * S.extra.y * 0.0130 * sat((t - 60.0) / 1800.0); }
  if (S.flash.z > 0.01 && !under) { c += vec3f(0.86, 0.90, 1.12) * bolt(i.uv, t) * S.flash.z * 1500.0 * exp(-(S.haze.x + S.haze.z * 0.3) * length(S.flash.xy - F.camPos.xz)); }
  return vec4f(max(c, vec3f(0.0)), 1.0); }
`;
