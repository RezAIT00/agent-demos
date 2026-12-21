// Volumetric clouds. OWNER: agent B. Metres, curved shell approximated by h(t) = y0 + t*dy + t^2*(1-dy^2)/2R.
import { COMMON_WGSL } from '../gpu/common.wgsl.js'; import { SKYU_WGSL } from './shared.js'; import { FRAME_WGSL } from '../gpu/frame.js'; import { ATM_WGSL } from './sky.wgsl.js';
export const NOISE_WGSL = /* wgsl */`
fn h3(p: vec3i) -> vec3f { var v = vec3u(p + 32768) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> vec3u(16u); v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3f(v >> vec3u(8u)) / 16777216.0; }
fn wrap(p: vec3i, n: i32) -> vec3i { return ((p % n) + n) % n; }
fn grad(p0: vec3f, per: i32) -> f32 { let p = p0 * f32(per); let i = vec3i(floor(p)); let f = fract(p); let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); var r: array<f32, 8>; for (var k = 0; k < 8; k++) { let o = vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1); let g = h3(wrap(i + o, per) + per * 7) * 2.0 - 1.0; r[k] = dot(normalize(g + 1e-4), f - vec3f(o)); } return mix(mix(mix(r[0], r[1], u.x), mix(r[2], r[3], u.x), u.y), mix(mix(r[4], r[5], u.x), mix(r[6], r[7], u.x), u.y), u.z); }
fn worley(p0: vec3f, per: i32) -> f32 { let p = p0 * f32(per); let i = vec3i(floor(p)); let f = fract(p); var m = 9.0; for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let o = vec3i(x, y, z); let q = vec3f(o) + h3(wrap(i + o, per) + per * 13) - f; m = min(m, dot(q, q)); } } } return 1.0 - sqrt(m); }
fn gfbm(p: vec3f, per: i32, oct: i32) -> f32 { var a = 0.5; var s = 0.0; var q = per; for (var i = 0; i < oct; i++) { s += a * grad(p, q); a *= 0.5; q *= 2; } return s; }
fn wfbm(p: vec3f, per: i32) -> f32 { return worley(p, per) * 0.625 + worley(p, per * 2) * 0.25 + worley(p, per * 4) * 0.125; }
fn rm(x: f32, a: f32, b: f32, c: f32, d: f32) -> f32 { return c + (x - a) / (b - a) * (d - c); }
`;
export const GEN3_WGSL = NOISE_WGSL + /* wgsl */`
@group(0) @binding(0) var o: texture_storage_3d<rgba8unorm, write>;
@compute @workgroup_size(4, 4, 4) fn base(@builtin(global_invocation_id) id: vec3u) { let p = (vec3f(id) + 0.5) / vec3f(textureDimensions(o));
  let g = gfbm(p, 4, 6) * 1.1 + 0.5; let w = wfbm(p, 5); let w2 = wfbm(p, 11) * 0.62 + 0.38 * wfbm(p, 23); let shape = g * 0.27 + w * 0.46 + w2 * 0.27;
  textureStore(o, id, vec4f(clamp((shape - 0.24) / 0.46, 0.0, 1.0), clamp(gfbm(p + 0.37, 4, 6) * 1.25 + 0.5, 0.0, 1.0), w2, w)); }
@compute @workgroup_size(4, 4, 4) fn detail(@builtin(global_invocation_id) id: vec3u) { let p = (vec3f(id) + 0.5) / vec3f(textureDimensions(o)); let a = wfbm(p, 3); let b = wfbm(p + 0.21, 6); textureStore(o, id, vec4f(clamp((a * 0.55 + b * 0.45 - 0.26) / 0.44, 0.0, 1.0), clamp(gfbm(p, 3, 4) * 1.3 + 0.5, 0.0, 1.0), clamp(gfbm(p + 0.5, 3, 4) * 1.3 + 0.5, 0.0, 1.0), clamp((b - 0.26) / 0.44, 0.0, 1.0))); }
`;
export const GEN2_WGSL = NOISE_WGSL + /* wgsl */`
@group(0) @binding(0) var o: texture_storage_2d<rgba8unorm, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { let p = vec3f((vec2f(id.xy) + 0.5) / vec2f(textureDimensions(o)), 0.37);
  let warp = vec3f(gfbm(p + 0.13, 6, 4), gfbm(p + 0.71, 6, 4), 0.0) * 0.045; let q = p + warp; let cl = gfbm(q, 5, 3) * 1.15 + 0.5; let cells = worley(q, 13) * 0.84 + worley(q, 29) * 0.16; let cov = clamp(cl * 0.62 + cells * 0.52 - 0.06, 0.0, 1.0);
  // cirrus: fibres combed by the high wind, broken into patches
  let cw = vec3f(gfbm(p + 0.29, 7, 5), gfbm(p + 0.83, 7, 5), 0.0); let cq = p + cw * vec3f(0.10, 0.035, 0.0); let patchy = smoothstep(0.42, 0.80, gfbm(p + cw * 0.05 + 0.5, 5, 4) * 1.4 + 0.55); var fib = 0.0; var a = 0.5; for (var k = 0; k < 5; k++) { let fr = 1 << u32(k); fib += a * abs(grad(vec3f(cq.x, cq.y * 1.0, 0.1 + f32(k) * 0.17) * vec3f(1.0, 5.0, 1.0), 10 * fr)); a *= 0.62; } let ci = patchy * pow(clamp(1.0 - fib * 1.9, 0.0, 1.0), 2.2);
  textureStore(o, id.xy, vec4f(cov, clamp(gfbm(p + 0.61, 9, 4) * 1.3 + 0.5, 0.0, 1.0), ci, cells)); }
`;
const DENS = /* wgsl */`
const EARTH2 = 12742000.0;
fn cloudH(t: f32, dy: f32) -> f32 { return F.camPos.y + t * dy + t * t * (1.0 - dy * dy) / EARTH2; }
fn shellT(dy: f32, H: f32) -> f32 { let c = H - F.camPos.y; let a = (1.0 - dy * dy) / EARTH2; return 2.0 * c / (dy + sqrt(max(0.0, dy * dy + 4.0 * a * c))); }
fn cloudCov(xz: vec2f) -> vec4f { let w = textureSampleLevel(weatherT, sampW, xz / 38000.0, 0.0); let c = S.cl1.x; let e = 1.0 - c; let k = smoothstep(e - 0.17 - 0.25 * c * c, e + 0.20 - 0.15 * c, w.r * 0.94 + 0.02); return vec4f(sat1((k - 0.33) / 0.67), w.g, w.b, w.a); }
// density 0..1 ; h = height above ground
fn cloudD(xz: vec2f, h: f32, det: f32) -> f32 { let base = S.cl0.z; let top = S.cl0.w; var hf = (h - base) / (top - base); if (hf <= 0.0 || hf >= 1.0) { return 0.0; } let w = cloudCov(xz); if (w.x < 0.02) { return 0.0; } hf -= (0.5 - 0.5 * w.w + 0.4 * w.y) * 0.16 * smoothstep(0.75, 0.97, S.cl1.x); if (hf <= 0.0) { return 0.0; }
  let ty = S.cl1.y; let tall = mix(1.0, clamp(0.30 + 0.75 * w.x * (0.35 + w.y * 1.1), 0.25, 1.0), ty); let hh = hf / tall; if (hh >= 1.0) { return 0.0; }
  let prof = smoothstep(0.0, 0.055 + 0.10 * (1.0 - ty), hf) * (1.0 - smoothstep(mix(0.55, 0.28, ty), 1.0, hh)); let sk = h * 0.18; let p = vec3f(xz.x + sk, h * 1.15, xz.y);
  let n = textureSampleLevel(baseT, sampW, p / 5600.0 + vec3f(0.0, S.wind.z * 0.00004, 0.0), 0.0); let cov = w.x * prof; let bh = hf * (top - base) - 210.0 * n.b - 90.0 * n.g + 60.0; if (bh <= 0.0) { return 0.0; } let ramp = smoothstep(0.0, 300.0, bh); let shape = mix(n.r, 1.0, 0.34 * (1.0 - smoothstep(0.02, 0.34, hf))); var d = (shape - (1.0 - cov * mix(0.98, 0.86, ty))) / max(0.40, cov * 0.9); if (d <= 0.0) { return 0.0; }
  if (det > 0.01) { let q = vec3f(xz.x, h, xz.y) / 640.0 - vec3f(0.0, S.wind.z * 0.0011, 0.0); let c = textureSampleLevel(detailT, sampW, q * 0.31, 0.0).yz - 0.5; let e = textureSampleLevel(detailT, sampW, q + vec3f(c.x, 0.0, c.y) * 0.22, 0.0); var k = e.r; if (det > 0.6) { k = k * 0.64 + 0.36 * textureSampleLevel(detailT, sampW, q * 3.7 + 0.4, 0.0).a; } let er = mix(1.0 - k, k, sat1(hf * 7.0)); d -= (1.0 - d * 0.55) * (1.0 - er) * mix(0.40, 0.62, ty) * det; }
  return sat1(d * mix(2.4, mix(2.6, 5.2, smoothstep(0.08, 0.45, hf)), ty) * mix(1.0, 0.30, smoothstep(0.84, 0.97, S.cl1.x))) * (0.04 + 0.96 * ramp * ramp); }
fn sat1(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn cloudSigma() -> f32 { return 0.034 * S.cl1.z; }
`;
export const SHADOW_WGSL = /* wgsl */`${FRAME_WGSL}${SKYU_WGSL}
@group(0) @binding(0) var<uniform> F: Frame; @group(0) @binding(1) var<uniform> S: SkyU; @group(0) @binding(2) var sampW: sampler; @group(0) @binding(3) var baseT: texture_3d<f32>; @group(0) @binding(4) var detailT: texture_3d<f32>; @group(0) @binding(5) var weatherT: texture_2d<f32>; @group(0) @binding(6) var outT: texture_storage_2d<rgba16float, write>;
${DENS}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { let uv = (vec2f(id.xy) + 0.5) / vec2f(textureDimensions(outT)); let k = vec3f(F.keyDir.x, max(F.keyDir.y, 0.06), F.keyDir.z); let q = F.camPos.xz + (uv - 0.5) * F.cloudShadowScale + S.cl0.xy; var od = 0.0; let N = 12.0; let b = S.cl0.z; let e = S.cl0.w; let dh = (e - b) / N;
  for (var i = 0.0; i < N; i += 1.0) { let h = b + (i + 0.5) * dh; let xz = q + k.xz * ((h - 1500.0) / k.y); od += cloudD(xz, h, 0.35); } let T = exp(-od * dh / max(k.y, 0.25) * cloudSigma() * 0.9) * (1.0 - 0.985 * smoothstep(0.82, 0.94, S.cl1.x)); textureStore(outT, id.xy, vec4f(max(T, 0.0), 0.0, 0.0, 1.0)); }
`;
const MARCH = /* wgsl */`
struct CloudR { L: vec3f, T: f32, dist: f32 };
fn hgc(c: f32, g: f32) -> f32 { let g2 = g * g; return (1.0 - g2) / (12.566371 * pow(max(1e-4, 1.0 + g2 - 2.0 * g * c), 1.5)); }
fn lightT0(h: f32, y: f32) -> vec3f { let hk = h * 0.001; let mh = atmHorizonMu(hk); return textureSampleLevel(transT, sampL, atmTransUV(hk, max(y, mh + 0.0005)), 0.0).rgb * smoothstep(mh - 0.007, mh + 0.007, y); }
fn marchClouds(d: vec3f, rn: f32, maxSteps: i32, detail: f32) -> CloudR { var o: CloudR; o.T = 1.0; o.dist = 30000.0; if (d.y < -0.002) { return o; }
  let base = S.cl0.z; let top = S.cl0.w; let ta = shellT(d.y, base); let tb = min(shellT(d.y, top), 90000.0); let sun = F.sunDir.y > -0.085; let ld = select(F.moonDir, F.sunDir, sun); let E0 = select(S.moon.rgb * smoothstep(-0.085, -0.13, F.sunDir.y), S.toa.rgb, sun); let c = dot(d, ld);
  let up = skyC(vec3f(0.0, 1.0, 0.0)); let side = (skyC(normalize(vec3f(1.0, 0.35, 0.3))) + skyC(normalize(vec3f(-1.0, 0.35, -0.3)))) * 0.5; let ovc = smoothstep(0.70, 0.93, S.cl1.x); let am0 = up * 0.5 + side * 0.5; let ambT = mix(am0, vec3f(0.965, 1.0, 1.045) * dot(am0, vec3f(0.2126, 0.7152, 0.0722)), ovc * 0.88); let gb = skyC(vec3f(0.2, -0.95, 0.1)); let ambB = mix(gb, vec3f(dot(gb, vec3f(0.2126, 0.7152, 0.0722))), 0.65) * vec3f(0.96, 1.0, 1.05) * 1.1 + mix(side, ambT, ovc) * 0.42;
  var ph: array<f32, 4>; var g = 1.0; for (var i = 0; i < 4; i++) { ph[i] = 0.72 * hgc(c, 0.82 * g) + 0.28 * hgc(c, -0.25 * g); g *= 0.52; }
  let sg = cloudSigma(); if (ta < 88000.0) { let coarse = clamp((tb - ta) / 34.0, 60.0, 800.0); var t = ta + coarse * rn; var fine = 0; var wsum = 0.0; var tsum = 0.0;
    for (var i = 0; i < maxSteps; i++) { if (t >= tb || o.T < 0.012) { break; } let h = cloudH(t, d.y); let xz = F.camPos.xz + d.xz * t + S.cl0.xy; let lod = detail * (1.0 - smoothstep(16000.0, 42000.0, t)) * (1.0 - 0.45 * ovc); let step = select(coarse, max(coarse * 0.24, 16.0 + t * 0.0012) * (1.0 + 0.9 * ovc), fine > 0);
      let den = cloudD(xz, h, lod);
      if (den > 0.0 && fine == 0) { fine = 6; t -= coarse * 0.86; continue; }
      if (den > 0.0) { fine = 6; let s = den * sg; var od = 0.0; var ls = 34.0 * (1.0 + 2.0 * ovc); var lt = 0.0; let nls = select(4, 2, ovc > 0.5); for (var k = 0; k < nls; k++) { let q = lt + ls * (0.32 + 0.36 * rn); let lh = h + ld.y * q; if (lh > top) { break; } od += cloudD(xz + ld.xz * q, lh, select(0.0, lod * 0.5, k < 2)) * ls; lt += ls; ls *= 2.7; }
        od *= sg * (1.0 + 1.2 * ovc); var E = E0 * lightT0(h, ld.y); E = mix(E, vec3f(0.965, 1.0, 1.045) * dot(E, vec3f(0.2126, 0.7152, 0.0722)), ovc * 0.88); var a = 1.0; var b = 1.0; var l = 0.0; for (var k = 0; k < 4; k++) { l += b * ph[k] * exp(-od * a); a *= 0.30; b *= 0.80; } let hf = (h - base) / (top - base); let pow1 = 1.0 - 0.55 * exp(-od * 1.6 - den * 1.1) * sat1(0.5 - 0.5 * c);
        let amb = mix(ambB, ambT, sat1(0.18 + hf * 1.1)) * (0.80 + 0.12 * sat1(hf * 1.4)) * (1.0 - 0.18 * den); let dif = E * max(ld.y, 0.02) * 0.19 / (1.0 + 0.050 * od); var Li = E * l * 1.30 * pow1 + dif + amb / (1.0 + 0.012 * od); if (ovc > 0.01) { let m1 = textureSampleLevel(weatherT, sampW, xz / 15000.0 + 0.21, 0.0).r; let m2 = textureSampleLevel(weatherT, sampW, (xz + vec2f(h * 1.3, 0.0)) / 5200.0, 0.0).g; Li *= mix(1.0, 0.36 + 1.15 * smoothstep(0.25, 0.85, m1 * 0.62 + m2 * 0.38), ovc * mix(0.60, 1.0, S.cl1.z - 0.7)); } if (S.flash.z > 0.001) { let v = vec3f(xz.x - S.cl0.x - S.flash.x, (h - 1300.0) * 1.4, xz.y - S.cl0.y - S.flash.y); Li += vec3f(0.85, 0.9, 1.15) * S.flash.z * 34.0 * exp(-dot(v, v) / 1.6e6); }
        let st = exp(-s * step); let w = o.T * (1.0 - st); o.L += Li * w; wsum += w; tsum += w * t; o.T *= st; } else if (fine > 0) { fine--; }
      t += step; }
    if (wsum > 0.0) { o.dist = tsum / wsum; if (o.T < 0.02) { o.T = 0.0; } let ap = exp(-o.dist * (vec3f(4.0e-6, 9.0e-6, 21.0e-6) + S.haze.x * 0.20)); var sky = skyC(d); sky = mix(sky, vec3f(0.98, 1.0, 1.03) * dot(sky, vec3f(0.2126, 0.7152, 0.0722)) * 0.75, ovc * 0.92); o.L = o.L * ap + sky * (1.0 - o.T) * (1.0 - ap); } }
  // cirrus
  if (S.cl1.w > 0.01 && o.T > 0.01) { let tc = shellT(d.y, 8200.0); if (tc < 160000.0) { let xz = F.camPos.xz + d.xz * tc + S.cl0.xy * 0.55; let r = mat2x2f(0.82, 0.57, -0.57, 0.82) * xz; let a = textureSampleLevel(weatherT, sampW, r / 52000.0, 0.0).b; let b = textureSampleLevel(weatherT, sampW, r / 17000.0 + 0.3, 0.0).b; let od = (a * 0.8 + a * b * 1.1) * S.cl1.w * 0.42 * min(3.0, 1.0 / max(d.y, 0.12)); let ct = exp(-od); let E = E0 * lightT0(8200.0, ld.y); let ap = exp(-tc * (vec3f(3.0e-6, 6.0e-6, 14.0e-6) + S.haze.x * 0.08)); let Li = (E * (hgc(c, 0.75) * 0.75 + hgc(c, 0.1) * 0.75) + ambT * 0.35) * ap; let w = o.T * (1.0 - ct); o.L += Li * w + skyC(d) * w * (1.0 - ap) ; if (o.T > 0.9) { o.dist = min(o.dist, 30000.0); } o.T *= ct; } }
  return o; }
`;
export const PANOM_WGSL = /* wgsl */`${FRAME_WGSL}${SKYU_WGSL}
@group(0) @binding(0) var<uniform> F: Frame; @group(0) @binding(1) var<uniform> S: SkyU; @group(0) @binding(2) var sampW: sampler; @group(0) @binding(3) var baseT: texture_3d<f32>; @group(0) @binding(4) var detailT: texture_3d<f32>; @group(0) @binding(5) var weatherT: texture_2d<f32>; @group(0) @binding(6) var outT: texture_storage_2d<rgba16float, write>; @group(0) @binding(7) var transT: texture_2d<f32>; @group(0) @binding(8) var clearT: texture_2d<f32>; @group(0) @binding(9) var sampL: sampler;
${ATM_WGSL}${DENS}
fn skyC(d: vec3f) -> vec3f { return textureSampleLevel(clearT, sampL, vec2f((0.5 + skyU(d) * 255.0) / 256.0, (0.5 + skyV(d.y) * 127.0) / 128.0), 0.0).rgb; }
${MARCH}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id0: vec3u) { let full = S.misc.z > 0.5; let fr = u32(S.misc.x) * 13u; var id = vec2u(id0.x, id0.y + 126u); if (!full) { id = vec2u(id0.x * 8u + (fr & 7u), id0.y * 4u + ((fr >> 3u) & 3u) + 124u); } if (id.x > 1023u || id.y > 255u) { return; }
  let d = skyDirFromUV(f32(id.x) / 1023.0, f32(id.y) / 255.0); if (d.y < 0.0) { textureStore(outT, id, vec4f(0.0, 0.0, 0.0, 1.0)); return; } let r = marchClouds(d, 0.5, 56, 0.5); textureStore(outT, id, vec4f(r.L, r.T)); }
`;
export const TRACE_WGSL = COMMON_WGSL + /* wgsl */`${SKYU_WGSL}
@group(1) @binding(0) var<uniform> S: SkyU; @group(1) @binding(1) var sampW: sampler; @group(1) @binding(2) var baseT: texture_3d<f32>; @group(1) @binding(3) var detailT: texture_3d<f32>; @group(1) @binding(4) var weatherT: texture_2d<f32>; @group(1) @binding(5) var outT: texture_storage_2d<rgba16float, write>; @group(1) @binding(6) var outD: texture_storage_2d<r32float, write>; @group(1) @binding(7) var depthT: texture_depth_2d; @group(1) @binding(8) var transT: texture_2d<f32>; @group(1) @binding(9) var sampL: sampler;
${DENS}
fn skyC(d: vec3f) -> vec3f { return skyClear(d); }
${MARCH}
fn bayer(f: u32, B: u32) -> vec2u { if (B == 4u) { let t = array<u32, 16>(0u, 10u, 2u, 8u, 5u, 15u, 7u, 13u, 1u, 11u, 3u, 9u, 4u, 14u, 6u, 12u); let k = t[f & 15u]; return vec2u(k & 3u, k >> 2u); } if (B == 3u) { let t = array<u32, 9>(0u, 4u, 8u, 2u, 3u, 7u, 1u, 5u, 6u); let k = t[f % 9u]; return vec2u(k % 3u, k / 3u); } let t = array<u32, 4>(0u, 3u, 1u, 2u); let k = t[f & 3u]; return vec2u(k & 1u, k >> 1u); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { let sz = textureDimensions(outT); if (any(id.xy >= sz)) { return; } let B = u32(S.misc.y); let full = vec2i(F.renderSize); let px = id.xy * B + bayer(u32(S.misc.x), B); var sky = false; let b = i32(B); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let q = clamp(vec2i(px) + vec2i(x, y) * (b + 1), vec2i(0), full - 1); if (textureLoad(depthT, q, 0) <= 0.0) { sky = true; } } }
  let d = viewDir((vec2f(px) + 0.5) / F.renderSize); if (!sky || d.y < -0.002) { textureStore(outT, id.xy, vec4f(0.0, 0.0, 0.0, 1.0)); textureStore(outD, id.xy, vec4f(-1.0)); return; }
  let r = marchClouds(d, blueNoise(id.xy, 9u).x, 84, 1.0); textureStore(outT, id.xy, vec4f(min(r.L, vec3f(60000.0)), r.T)); textureStore(outD, id.xy, vec4f(r.dist)); }
`;
export const RECON_WGSL = COMMON_WGSL + /* wgsl */`${SKYU_WGSL}
@group(1) @binding(0) var<uniform> S: SkyU; @group(1) @binding(1) var lowT: texture_2d<f32>; @group(1) @binding(2) var lowD: texture_2d<f32>; @group(1) @binding(3) var histT: texture_2d<f32>; @group(1) @binding(4) var histN: texture_2d<f32>; @group(1) @binding(5) var outT: texture_storage_2d<rgba16float, write>; @group(1) @binding(6) var outN: texture_storage_2d<r32float, write>; @group(1) @binding(7) var depthT: texture_depth_2d;
fn bayer(f: u32, B: u32) -> vec2u { if (B == 4u) { let t = array<u32, 16>(0u, 10u, 2u, 8u, 5u, 15u, 7u, 13u, 1u, 11u, 3u, 9u, 4u, 14u, 6u, 12u); let k = t[f & 15u]; return vec2u(k & 3u, k >> 2u); } if (B == 3u) { let t = array<u32, 9>(0u, 4u, 8u, 2u, 3u, 7u, 1u, 5u, 6u); let k = t[f % 9u]; return vec2u(k % 3u, k / 3u); } let t = array<u32, 4>(0u, 3u, 1u, 2u); let k = t[f & 3u]; return vec2u(k & 1u, k >> 1u); }
fn cr(uv: vec2f) -> vec4f { let sz = F.renderSize; let p = uv * sz; let c = floor(p - 0.5) + 0.5; let f = p - c; let w0 = f * (-0.5 + f * (1.0 - 0.5 * f)); let w1 = 1.0 + f * f * (-2.5 + 1.5 * f); let w2 = f * (0.5 + f * (2.0 - 1.5 * f)); let w3 = f * f * (-0.5 + 0.5 * f); let w12 = w1 + w2; let t0 = (c - 1.0) / sz; let t3 = (c + 2.0) / sz; let t12 = (c + w2 / w12) / sz; var r = textureSampleLevel(histT, sampLin, vec2f(t12.x, t12.y), 0.0) * (w12.x * w12.y); var w = w12.x * w12.y; r += textureSampleLevel(histT, sampLin, vec2f(t12.x, t0.y), 0.0) * (w12.x * w0.y); w += w12.x * w0.y; r += textureSampleLevel(histT, sampLin, vec2f(t0.x, t12.y), 0.0) * (w0.x * w12.y); w += w0.x * w12.y; r += textureSampleLevel(histT, sampLin, vec2f(t3.x, t12.y), 0.0) * (w3.x * w12.y); w += w3.x * w12.y; r += textureSampleLevel(histT, sampLin, vec2f(t12.x, t3.y), 0.0) * (w12.x * w3.y); w += w12.x * w3.y; return r / w; }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { let sz = vec2u(F.renderSize); if (any(id.xy >= sz)) { return; } let B = u32(S.misc.y); let ls = vec2i(textureDimensions(lowT)); let off = bayer(u32(S.misc.x), B); let uv = (vec2f(id.xy) + 0.5) / F.renderSize; let d = viewDir(uv); if (d.y < -0.004 || textureLoad(depthT, vec2i(id.xy), 0) > 0.0) { textureStore(outT, id.xy, vec4f(0.0, 0.0, 0.0, 1.0)); textureStore(outN, id.xy, vec4f(0.0)); return; }
  let lp = (vec2f(id.xy) - vec2f(off)) / f32(B); let li = vec2i(floor(lp + 0.5));
  // settled pixels that get no new sample this frame only move their history along
  if (S.misc.z < 0.5 && S.flash.z < 0.002 && any(id.xy % B != off)) { let d1 = textureLoad(lowD, clamp(li, vec2i(0), ls - 1), 0).r; if (d1 > 0.0) { let q1 = F.prevViewProjNJ * vec4f(F.camPos + d * d1 - vec3f(S.drift.x, 0.0, S.drift.y), 1.0); let p1 = q1.xy / max(q1.w, 1e-3) * vec2f(0.5, -0.5) + 0.5; if (q1.w > 0.0 && all(p1 >= vec2f(0.0)) && all(p1 < vec2f(1.0))) { let n1 = textureLoad(histN, vec2i(p1 * F.renderSize), 0).r; if (n1 >= 3.0) { let h1 = cr(p1); textureStore(outT, id.xy, vec4f(max(h1.rgb, vec3f(0.0)), sat(h1.a))); textureStore(outN, id.xy, vec4f(n1)); return; } } } } let lf = lp - floor(lp + 0.5); var mn = vec4f(1e9); var mx = vec4f(-1e9); var bl = vec4f(0.0); var bw = 0.0; var dist = 0.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { if (x * y != 0) { continue; } let q = clamp(li + vec2i(x, y), vec2i(0), ls - 1); let dd = textureLoad(lowD, q, 0).r; if (dd < 0.0) { continue; } let c = textureLoad(lowT, q, 0); mn = min(mn, c); mx = max(mx, c); { let e2 = vec2f(f32(x), f32(y)) - lf; let w = exp(-dot(e2, e2) * 1.8); bl += c * w; dist += dd * w; bw += w; } } }
  if (bw > 0.0) { bl /= bw; dist /= bw; } else { dist = 20000.0; bl = vec4f(0.0, 0.0, 0.0, 1.0); }
  let wp = F.camPos + d * dist; let q = F.prevViewProjNJ * vec4f(wp - vec3f(S.drift.x, 0.0, S.drift.y), 1.0); let puv = q.xy / max(q.w, 1e-3) * vec2f(0.5, -0.5) + 0.5; let ok = S.misc.z < 0.5 && q.w > 0.0 && all(puv >= vec2f(0.0)) && all(puv <= vec2f(1.0)); var n = 0.0; var h = bl; if (ok) { n = textureLoad(histN, vec2i(clamp(puv, vec2f(0.0), vec2f(0.99999)) * F.renderSize), 0).r; if (n > 0.0) { h = cr(puv); } }
  let isNew = all(id.xy % B == off) && bw > 0.0; var o = h; if (n < 0.5) { o = bl; n = 0.5; } else if (bw > 0.0) { let e = (mx - mn) * 0.35 + vec4f(lum(mx.rgb) * 0.03); h = clamp(h, mn - e, mx + e); o = h; }
  if (isNew) { let c = textureLoad(lowT, li, 0); if (n < 1.0) { o = c; n = 1.0; } else { n = min(n + 1.0, 6.0); o = mix(h, c, 1.0 / n); } }
  textureStore(outT, id.xy, vec4f(max(o.rgb, vec3f(0.0)), sat(o.a))); textureStore(outN, id.xy, vec4f(n)); }
`;
