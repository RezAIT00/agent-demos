// Cube faces of the world: GPU culling, displaced near faces, G-buffer material shading. OWNER: lead.
import { COMMON_WGSL } from '../gpu/common.wgsl.js';
import { GB, GBUF_WGSL } from './gbuffer.js';
import { B } from '../world/blocks.js';
const CL = 256, MAX_CLUSTERS = 16384, CAP = [3000, 14000, 90000, 1100000], BASE = CAP.map((_, i) => CAP.slice(0, i).reduce((a, b) => a + b, 0));
const FACE_WGSL = /* wgsl */`
struct Cluster { origin: vec3i, count: u32 };
fn faceT(f: u32) -> vec3f { switch f { case 0u: { return vec3f(0.,0.,-1.); } case 1u: { return vec3f(0.,0.,1.); } case 5u: { return vec3f(-1.,0.,0.); } default: { return vec3f(1.,0.,0.); } } }
fn isLog(id: u32) -> bool { return id >= ${B.oak_log}u && id <= ${B.pine_log}u; }
fn faceB(f: u32) -> vec3f { switch f { case 2u: { return vec3f(0.,0.,-1.); } case 3u: { return vec3f(0.,0.,1.); } default: { return vec3f(0.,1.,0.); } } }
`;
const CULL = COMMON_WGSL + FACE_WGSL + /* wgsl */`
struct CullU { count: u32, lod0: f32, lod1: f32, pad: f32 };
@group(1) @binding(0) var<storage, read> faces: array<u32>;
@group(1) @binding(1) var<storage, read> clusters: array<Cluster>;
@group(1) @binding(2) var<storage, read> visible: array<u32>;
@group(1) @binding(3) var<storage, read_write> inst: array<vec4u>;
@group(1) @binding(4) var<storage, read_write> args: array<atomic<u32>>;
@group(1) @binding(5) var<uniform> C: CullU;
@group(1) @binding(6) var<storage, read> ex: array<vec4f>;
fn emit(l: u32, v: vec4u) { let cap = array<u32,4>(${CAP}u); let base = array<u32,4>(${BASE}u); let i = atomicAdd(&args[l * 5u + 1u], 1u); if (i < cap[l]) { inst[base[l] + i] = v; } else { atomicSub(&args[l * 5u + 1u], 1u); } }
@compute @workgroup_size(256) fn main(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) li: u32) {
  let cid = visible[wg.x + wg.y * 65535u]; let c = clusters[cid]; if (li >= c.count) { return; }
  let w = faces[cid * ${CL}u + li]; let f = (w >> 15u) & 7u; let n = faceNormal(f); let id = (w >> 18u) & 255u;
  let vox = c.origin - F.origin + vec3i(i32(w & 31u), i32((w >> 5u) & 31u), i32((w >> 10u) & 31u));
  let ctr = vec3f(vox) + 0.5 + n * 0.5; let toC = F.camPos - ctr; if (dot(toC, n) <= -0.12) { return; }
  let q = F.viewProjNJ * vec4f(ctr, 1.0); let m = 1.3; if (q.w < -m || q.x < -q.w - m * 2.2 || q.x > q.w + m * 2.2 || q.y < -q.w - m * 2.2 || q.y > q.w + m * 2.2) { return; }
  let dist = length(toC); let ni = vec3i(n); let front = vox + ni;
  var states = 0u; var nb = 0u; let T = vec3i(faceT(f)); let Bv = vec3i(faceB(f)); var damp = 0u;
  let soft = ex[id].x;
  if (dist < 230.0) { for (var e = 0u; e < 4u; e++) { let d = select(select(select(-Bv, Bv, e == 2u), -T, e == 1u), T, e == 0u); let i1 = voxelAt(vox + d); let i2 = voxelAt(front + d);
      let s1 = (blocks[i1].flags & FLAG_SOLID) != 0u; let s2 = (blocks[i2].flags & FLAG_SOLID) != 0u; var st = 1u; var mat = 0u;
      if (s2) { st = 2u; mat = i2; } else if (s1) { st = select(0u, 3u, soft > 0.5 || ex[i1].x > 0.5 || (isLog(id) && i1 == id && e >= 2u && f != 2u && f != 3u)); mat = i1; }
      states |= st << (e * 2u); nb |= mat << (e * 8u); if (i1 == 31u || i2 == 31u) { damp = 3u; } }
    if (damp == 0u && dist < 80.0) { for (var e = 0u; e < 4u; e++) { let d = select(select(select(vec3i(0,0,-1), vec3i(0,0,1), e == 2u), vec3i(-1,0,0), e == 1u), vec3i(1,0,0), e == 0u); if (voxelAt(vox + d * 2) == 31u || voxelAt(vox + d - vec3i(0,1,0)) == 31u) { damp = 2u; } else if (voxelAt(vox + d * 3) == 31u || voxelAt(vox + d * 2 - vec3i(0,1,0)) == 31u) { damp = max(damp, 1u); } } }
  } else { states = 0xffu; }
  var sky = 0u; if (F.wetness + F.puddle + F.snow > 0.001) { let h = trace(vec3f(front) + 0.5, vec3f(0.0, 1.0, 0.0), 200.0, FLAG_SOLID | FLAG_LEAF, 0.9); if (h.id == 0u) { sky = 1u; } else if ((blocks[h.id].flags & FLAG_LEAF) != 0u) { sky = 8u; } }
  let y = cid | (sky << 16u) | (damp << 17u) | (states << 24u);
  if (dist < C.lod1) { emit(select(select(2u, 1u, dist < C.lod0), 0u, dist < C.pad), vec4u(w, y, nb, 0u)); emit(3u, vec4u(w, y | (1u << 20u), nb, 0u)); } else { emit(3u, vec4u(w, y, nb, 0u)); }
}`;
const DRAW = COMMON_WGSL + GBUF_WGSL + FACE_WGSL + /* wgsl */`
struct DrawU { mine: vec4f, disp: f32, lod1: f32, detail: f32, pad: f32 };
@group(1) @binding(0) var<storage, read> clusters: array<Cluster>;
@group(1) @binding(1) var<storage, read> inst: array<vec4u>;
@group(1) @binding(2) var<storage, read> ex: array<vec4f>;  // x softness (continuous ground), y joint depth m, z chip amount, w porosity
@group(1) @binding(3) var<uniform> D: DrawU;
override GRID: u32 = 1u;
struct V { @builtin(position) pos: vec4f, @location(0) rs: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) w: u32, @location(3) @interpolate(flat) y: u32, @location(4) @interpolate(flat) nb: u32, @location(5) @interpolate(flat) vox: vec3i };
fn shiftOf(y: u32, e: u32) -> f32 { let st = stateOf(y, e); return select(select(0.0, 1.0, st == 2u), -1.0, st == 1u); }
struct Edge { round: vec3f, joint: f32, minD: f32 };
fn wear(pw: vec3f) -> f32 { return 0.55 * vnoise3(pw * 5.3) + 0.45 * vnoise3(pw * 15.7); }
fn radiusAt(id: u32, pw: vec3f) -> f32 { let w = wear(pw); let chip = smoothstep(0.66, 0.8, vnoise3(pw * 2.6 + 31.0)) * ex[id].z; return blocks[id].bevel * (0.45 + 1.1 * w) + chip * (0.4 + 0.8 * w); }
// joints of natural stone come and go, masonry and planks keep them
fn jointAt(id: u32, pw: vec3f) -> f32 { return ex[id].y * (0.6 + 0.9 * wear(pw)) * select(1.0, smoothstep(0.50, 0.74, vnoise3(pw * 0.8 + 5.0)), ex[id].x > 0.42); }
fn stateOf(y: u32, e: u32) -> u32 { return (y >> (24u + e * 2u)) & 3u; }
// signed tilt toward convex edges (xy in the t,b frame) and joint amount
fn edges(uv: vec2f, y: u32, r: f32, rj: f32) -> vec4f { var a = vec2f(0.0); var j = vec2f(0.0);
  let s0 = stateOf(y, 0u); let s1 = stateOf(y, 1u); let s2 = stateOf(y, 2u); let s3 = stateOf(y, 3u);
  if (s0 == 1u) { a.x += sat(1.0 - (1.0 - uv.x) / r); } if (s1 == 1u) { a.x -= sat(1.0 - uv.x / r); } if (s2 == 1u) { a.y += sat(1.0 - (1.0 - uv.y) / r); } if (s3 == 1u) { a.y -= sat(1.0 - uv.y / r); }
  if (s0 == 0u) { j.x += sat(1.0 - (1.0 - uv.x) / rj); } if (s1 == 0u) { j.x -= sat(1.0 - uv.x / rj); } if (s2 == 0u) { j.y += sat(1.0 - (1.0 - uv.y) / rj); } if (s3 == 0u) { j.y -= sat(1.0 - uv.y / rj); }
  return vec4f(a, j); }
fn layerOf(id: u32, f: u32) -> u32 { if (f == 2u) { return blocks[id].layerTop; } if (f == 3u) { return blocks[id].layerBottom; } return blocks[id].layerSide; }
struct Map { uv: vec2f, rot: u32 };
fn mapUV(id: u32, vox: vec3i, f: u32, uv: vec2f, pw: vec3f) -> Map { var m: Map; let s = 1.0 / blocks[id].texScale; m.rot = 0u;
  if (ex[id].x > 0.3) { m.uv = vec2f(dot(pw, faceT(f)), dot(pw, faceB(f))) * s; return m; }
  let logSide = isLog(id) && f != 2u && f != 3u; let h = hash3i((vox + F.origin) * vec3i(1, select(1, 0, logSide), 1) + vec3i(i32(f) * 7919, 0, 0)); let o = rnd4(h); var q = uv - 0.5; let bark = ex[id].w < 0.0; let k = select((h >> 5u) & 3u, 0u, bark); m.rot = k;
  if (k == 1u) { q = vec2f(-q.y, q.x); } else if (k == 2u) { q = -q; } else if (k == 3u) { q = vec2f(q.y, -q.x); }
  m.uv = q * s + select(o.xy, vec2f(o.x, f32(vox.y + F.origin.y) * s), logSide); if (ex[id].x < -0.5) { m.uv = q * s + 0.5; } return m; }
fn softK(uv: vec2f) -> f32 { return vnoise2(uv * 0.55 + 7.7) * 7.0 + vnoise2(uv * 1.7) * 1.5; }
fn heightSoft(layer: u32, uv: vec2f, lod: f32) -> f32 { let k = softK(uv); let i = floor(k); let f = k - i; let o1 = rnd4(hashu(u32(i32(i) + 91))).xy; let o2 = rnd4(hashu(u32(i32(i) + 92))).xy; let a = textureSampleLevel(matAlbedo, sampRep, (uv + o1) * vec2f(1.0, -1.0), layer, lod).a; let b = textureSampleLevel(matAlbedo, sampRep, (uv + o2) * vec2f(1.0, -1.0), layer, lod).a; return mix(a, b, smoothstep(0.25, 0.75, f + 0.45 * (b - a))); }
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {
  let I = inst[ii]; let f = (I.x >> 15u) & 7u; let id = (I.x >> 18u) & 255u; let c = clusters[I.y & 0xffffu]; let n = faceNormal(f); let T = faceT(f); let Bv = faceB(f);
  let vox = c.origin - F.origin + vec3i(i32(I.x & 31u), i32((I.x >> 5u) & 31u), i32((I.x >> 10u) & 31u));
  var s = vec2f(f32(vi % (GRID + 1u)), f32(vi / (GRID + 1u))) / f32(GRID); if (GRID > 4u) { s = s - 0.62 * sin(s * 6.2831853) / 6.2831853; }
  let flatP = vec3f(vox) + 0.5 + n * 0.5 + T * (s.x - 0.5) + Bv * (s.y - 0.5); var p = flatP; let backing = (I.y & (1u << 20u)) != 0u;
  if (backing) { p -= n * 0.10; let ti = vec3i(T); let bi = vec3i(Bv); let g = select(select(vec4f(0.0), vec4f(-0.07), vec4<bool>(stateOf(I.y, 0u) == 1u, stateOf(I.y, 1u) == 1u, stateOf(I.y, 2u) == 1u, stateOf(I.y, 3u) == 1u)), vec4f(0.13), vec4<bool>(isSolid(vox + ti), isSolid(vox - ti), isSolid(vox + bi), isSolid(vox - bi))); var xa = select(g.y, g.x, s.x > 0.5); var ya = select(g.w, g.z, s.y > 0.5);
    if (xa > 0.0 && ya > 0.0 && !isSolid(vox + select(-ti, ti, s.x > 0.5) + select(-bi, bi, s.y > 0.5))) { xa = 0.0; ya = 0.0; } // never reach into an open corner
    p += T * select(-xa, xa, s.x > 0.5) + Bv * select(-ya, ya, s.y > 0.5); }
  if (GRID > 1u) { let pw = flatP + F.originWrap; let dist = length(flatP - F.camPos); let fade = D.disp * (1.0 - smoothstep(D.lod1 * 0.7, D.lod1 * 0.97, dist));
    let r = max(radiusAt(id, pw) * fade, 1e-4); let rj = max(jointAt(id, pw) * fade, 1e-4); let e = edges(s, I.y, r, rj);
    let v = vec3f(e.xy, 1.0); let off = r * (normalize(v) - v); p += T * off.x + Bv * off.y + n * off.z;
    let K = 0.026 * fade; let sh = vec4f(shiftOf(I.y, 0u), shiftOf(I.y, 1u), shiftOf(I.y, 2u), shiftOf(I.y, 3u)) * K; p += T * mix(-sh.y, sh.x, s.x) + Bv * mix(-sh.w, sh.z, s.y) - n * K; let ja = max(abs(e.z), abs(e.w)); p -= n * rj * (1.0 - sqrt(max(0.0, 1.0 - ja * ja)));
    var d = 1.0; for (var k = 0u; k < 4u; k++) { let nbId = (I.z >> (k * 8u)) & 255u; let st = stateOf(I.y, k); if (nbId == id && ((st == 3u && (ex[id].x > 0.5 || isLog(id))) || (st == 0u && ex[id].x > 0.42))) { continue; } let q = select(select(select(s.y, 1.0 - s.y, k == 2u), s.x, k == 1u), 1.0 - s.x, k == 0u); d = min(d, q); }
    let m = mapUV(id, vox, f, s, pw); let lod = 1.6 + 1.6 * smoothstep(3.5, 5.0, dist); var h = 0.5; if (ex[id].x > 0.42) { h = heightSoft(layerOf(id, f), m.uv, lod); } else { h = textureSampleLevel(matAlbedo, sampRep, vec2f(m.uv.x, -m.uv.y), layerOf(id, f), lod).a; }
    p += n * blocks[id].dispAmp * (h - 0.5) * smoothstep(0.0, 0.14, d) * fade * (1.0 - smoothstep(D.pad * 0.55, D.pad * 0.9, dist)); }
  var o: V; o.pos = F.viewProj * vec4f(p, 1.0); o.rs = p; o.uv = s; o.w = I.x; o.y = I.y; o.nb = I.z; o.vox = vox; return o; }
struct M { alb: vec3f, h: f32, n: vec2f, rough: f32, ao: f32 };
fn sampleRaw(layer: u32, uv: vec2f, dx: vec2f, dy: vec2f) -> M { let y = vec2f(1.0, -1.0); let a = textureSampleGrad(matAlbedo, sampRep, uv * y, layer, dx * y, dy * y); let b = textureSampleGrad(matNormal, sampRep, uv * y, layer, dx * y, dy * y); return M(a.rgb, a.a, b.xy * 2.0 - 1.0, b.b, b.a); }
fn mixM(a: M, b: M, t: f32) -> M { return M(mix(a.alb, b.alb, t), mix(a.h, b.h, t), mix(a.n, b.n, t), mix(a.rough, b.rough, t), mix(a.ao, b.ao, t)); }
fn unrot(n: vec2f, k: u32) -> vec2f { if (k == 1u) { return vec2f(n.y, -n.x); } if (k == 2u) { return -n; } if (k == 3u) { return vec2f(-n.y, n.x); } return n; }
// continuous ground: two shifted copies of the texture chosen by low frequency noise, blended by height (no visible repeat)
fn sampleSoft(layer: u32, uv: vec2f, dx: vec2f, dy: vec2f, near: bool) -> M { let k = softK(uv); let i = floor(k); let f = k - i; let o1 = rnd4(hashu(u32(i32(i) + 91))).xy; let a = sampleRaw(layer, uv + o1, dx, dy); if (!near) { return a; } let o2 = rnd4(hashu(u32(i32(i) + 92))).xy; let b = sampleRaw(layer, uv + o2, dx, dy); return mixM(a, b, smoothstep(0.25, 0.75, f + 0.45 * (b.h - a.h))); }
fn cracks(p: vec3f, prog: f32) -> f32 { let q = p * 3.1; let i = vec3i(floor(q)); let f = fract(q); var d1 = 9.0; var d2 = 9.0; for (var z = -1; z < 2; z++) { for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) { let c = vec3i(x, y, z); let r = rnd4(hash3i(i + c)).xyz; let v = vec3f(c) + r - f; let d = dot(v, v); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; } } } } let e = sqrt(d2) - sqrt(d1); return 1.0 - smoothstep(0.0, 0.02 + 0.10 * prog, e); }
@fragment fn fs(i: V) -> GOut {
  let f = (i.w >> 15u) & 7u; let id = (i.w >> 18u) & 255u; let n = faceNormal(f); let T = faceT(f); let Bv = faceB(f); let info = blocks[id]; let E = ex[id]; let backing = (i.y & (1u << 20u)) != 0u;
  let flatP = vec3f(i.vox) + 0.5 + n * 0.5 + T * (i.uv.x - 0.5) + Bv * (i.uv.y - 0.5); let pw = flatP + F.originWrap; let dist = length(i.rs - F.camPos);
  let vel = velocityOf(i.rs, i.rs);
  let gx = dpdx(i.uv) * F.mipBias; let gy = dpdy(i.uv) * F.mipBias; let foot = max(length(dpdx(i.uv)), length(dpdy(i.uv)));
  let s = 1.0 / info.texScale; let layer = layerOf(id, f); var m: M; let mp = mapUV(id, i.vox, f, i.uv, pw);
  if (E.x > 0.42) { m = sampleSoft(layer, mp.uv, gx * s, gy * s, dist < 90.0); } else { var dx = gx; var dy = gy; if ((mp.rot & 1u) == 1u) { dx = dx.yx; dy = dy.yx; } m = sampleRaw(layer, mp.uv, dx * s, dy * s); m.n = unrot(m.n, mp.rot); }
  if (backing) { var g = gsurf(m.alb * 0.7, n, 1.0, n, CLASS_BLOCK); g.ao = 0.5; return packG(g, vel); }
  let hv = rnd4(hash3i(i.vox + F.origin)); let mac = fbm3(pw * 0.11, 3); let mid = vnoise3(pw * 0.9);
  // macro variation: broad patches, then a small per block shift for hard blocks
  m.alb *= mix(0.80, 1.20, mac) * mix(0.93, 1.07, mid); if (E.x < 0.5) { m.alb *= mix(vec3f(1.0), mix(vec3f(0.90, 0.90, 0.90), vec3f(1.10, 1.09, 1.07), hv.x), select(1.0, mix(0.4, 0.9, smoothstep(15.0, 70.0, dist)), E.x > 0.42 || isLog(id))); }
  // weathering of natural rock: bedding layers, run-off stains, lichen, dust on ledges
  if (E.x > 0.42 && E.x < 0.5) { let warp = (fbm3(pw * 0.045 + 3.0, 3) - 0.5) * 9.0; let bed = vnoise3(vec3f(pw.x * 0.018, (pw.y + warp) * 0.42, pw.z * 0.018)) * 0.65 + vnoise3(vec3f(pw.x * 0.05, (pw.y + warp) * 1.35, pw.z * 0.05)) * 0.35;
    var k = mix(0.80, 1.17, smoothstep(0.25, 0.75, bed)); var tint = mix(vec3f(0.97, 0.985, 1.03), vec3f(1.06, 1.0, 0.91), smoothstep(0.3, 0.7, vnoise3(pw * vec3f(0.06, 0.16, 0.06) + 17.0)));
    if (f != 2u) { let run = vnoise3(pw * vec3f(0.85, 0.045, 0.85) + 5.0) * 0.6 + vnoise3(pw * vec3f(2.6, 0.11, 2.6) + 8.0) * 0.4; let st = smoothstep(0.52, 0.74, run) * smoothstep(0.35, 0.65, vnoise3(pw * 0.07 + 21.0)); k *= 1.0 - 0.42 * st; m.rough = mix(m.rough, m.rough * 0.85, st); }
    let li = smoothstep(0.60, 0.74, vnoise3(pw * 1.9 + 40.0) * 0.45 + vnoise3(pw * 0.31 + 44.0) * 0.55) * smoothstep(0.35, 0.7, m.h + 0.15); m.alb = mix(m.alb * k * tint, vec3f(0.30, 0.31, 0.19) * (0.6 + 0.8 * m.h), li * 0.38 * step(0.1, lum(m.alb)));
    if (f == 2u) { let du = smoothstep(0.45, 0.7, vnoise3(pw * 0.6 + 60.0)) * (1.0 - smoothstep(0.35, 0.75, m.h)); m.alb = mix(m.alb, vec3f(0.17, 0.135, 0.09), du * 0.6); } }
  // the ground between grass blades is dark, earthy and shaded by them
  if ((info.flags & FLAG_TURF) != 0u && f == 2u && id != ${B.snowy_turf}u) { let k = 1.0 - smoothstep(35.0, 90.0, dist); let e = smoothstep(0.35, 0.7, vnoise3(pw * 1.3 + 2.0) * 0.6 + vnoise3(pw * 5.1) * 0.4); m.alb = mix(m.alb, mix(m.alb * vec3f(0.52, 0.55, 0.45), vec3f(0.060, 0.045, 0.028) * (0.6 + m.h), e * 0.55), k); m.ao *= mix(1.0, 0.65, k); }
  // turf and litter hanging over the top edge of side faces; far slopes read as grass because the blades that hide the step up close are not drawn there
  var hang = 0.0; if ((info.flags & FLAG_TURF) != 0u && f != 2u && f != 3u && stateOf(i.y, 2u) != 2u) { let d = 1.0 - i.uv.y; let sod = smoothstep(0.22, 0.72, vnoise3(pw * vec3f(0.55, 0.35, 0.55) + 12.0)); let edge = 0.14 + 0.62 * smoothstep(14.0, 70.0, dist) + sod * (0.34 + 0.75 * vnoise3(pw * vec3f(2.3, 0.7, 2.3))) + 0.16 * vnoise3(pw * vec3f(6.0, 2.0, 6.0)) + 0.09 * vnoise3(pw * 23.0); let fine = 1.0 - smoothstep(0.03, 0.12, foot); let bl = mix(0.5, 0.6 * vnoise3(vec3f(pw.x * 21.0, pw.y * 3.0, pw.z * 21.0)) + 0.4 * vnoise3(vec3f(pw.x * 53.0, pw.y * 7.0, pw.z * 53.0)), fine); let w = 1.0 - smoothstep(edge * 0.8, edge, d + 0.10 * (m.h - 0.5) + 0.75 * (bl - 0.5)); if (w > 0.001) { var t = sampleSoft(info.layerTop, vec2f(dot(pw, T), pw.y) * s, gx * s, gy * s, true); t.alb *= (0.30 + 1.40 * smoothstep(0.22, 0.78, bl)) * vec3f(1.10, 1.02, 0.86) * mix(1.42, 0.92, d) * (0.72 + 0.56 * vnoise3(pw * 0.9 + 4.0)); t.ao *= mix(1.0, 0.8, d); m = mixM(m, t, w); hang = w; } }
  // white birch: paper-white skin, black lenticel dashes, eye scars, dark cracked foot
  if (id == ${B.birch_log}u && f != 2u && f != 3u) { let u = dot(pw, T); let y = pw.y; let side = f32(f) * 13.7; let hard = 1.0 - smoothstep(0.02, 0.12, foot);
    let row = vnoise3(vec3f(u * 1.6 + side, y * 9.0, side)); let br = vnoise3(vec3f(u * 5.0 + side, y * 26.0, side + 3.0)); let dash = smoothstep(0.64, 0.76, row * 0.55 + br * 0.45 + 0.10 * (1.0 - m.h));
    let eye = smoothstep(0.70, 0.80, vnoise3(vec3f(u * 1.9 + side, y * 1.35, side + 9.0)) + 0.10 * (vnoise3(vec3f(u * 11.0, y * 15.0, side)) - 0.5)); let peel = smoothstep(0.55, 0.8, vnoise3(vec3f(u * 2.2 + side, y * 3.1, side + 27.0)));
    var bk = mix(vec3f(0.66, 0.63, 0.57), vec3f(0.60, 0.50, 0.40), peel * 0.55) * (0.78 + 0.44 * m.h); bk = mix(bk, vec3f(0.045, 0.038, 0.033), sat(dash * mix(0.45, 0.9, hard) + eye)); m.alb = bk * mix(0.86, 1.08, mac); m.rough = mix(m.rough, 0.85, eye); m.n = m.n * 0.8; }
  if (id == ${B.pine_log}u) { m.alb = mix(vec3f(lum(m.alb)), m.alb, 0.62) * 0.55; }
  // neighbours: soil and litter creep over the joint
  if (dist < 70.0) { var bw = 0.0; var bid = 0u; for (var e = 0u; e < 4u; e++) { let nid = (i.nb >> (e * 8u)) & 255u; if (nid == 0u || nid == id) { continue; } let st = stateOf(i.y, e); if (ex[nid].x < 0.5) { continue; } let d = select(select(select(i.uv.y, 1.0 - i.uv.y, e == 2u), i.uv.x, e == 1u), 1.0 - i.uv.x, e == 0u); var w = 0.0; if (E.x > 0.5 && st != 2u) { let sg = select(-1.0, 1.0, id > nid); let nz = (vnoise3(pw * 2.3 + 3.0) - 0.5) * 0.9 + (vnoise3(pw * 8.7) - 0.5) * 0.35; w = (sg * nz * 0.55 - d) * 6.0; } else { let reach = select(0.20, 0.10, st == 2u); w = 1.0 - d / (reach * 2.2 * vnoise3(pw * 2.7 + 3.0) * vnoise3(pw * 1.1 + 9.0) * 1.6 + reach * 0.5 * vnoise3(pw * 11.1) + 0.012); } if (w > bw) { bw = w; bid = nid; } }
    if (bw > 0.0) { let l2 = blocks[bid].layerTop; let s2 = 1.0 / blocks[bid].texScale; let o = sampleSoft(l2, vec2f(dot(pw, T), dot(pw, Bv)) * s2, gx * s2, gy * s2, false); m = mixM(m, o, smoothstep(0.0, 0.35, bw + 0.6 * (o.h - m.h) * step(0.01, bw))); } }
  // ore veins
  var emissive = 0.0; var metal = info.metal;
  if ((info.flags & FLAG_ORE) != 0u) { let q = pw + 0.25 * vec3f(vnoise3(pw * 3.1), vnoise3(pw * 3.1 + 7.0), vnoise3(pw * 3.1 + 13.0)) + 0.07 * vec3f(vnoise3(pw * 14.0), vnoise3(pw * 14.0 + 7.0), vnoise3(pw * 14.0 + 13.0)); let v2 = vnoise3(pw * 31.0); let ridge = 1.0 - abs(2.0 * fbm3(q * 3.4 + hv.xyz * 5.0, 3) - 1.0); let pocket = smoothstep(0.42, 0.62, vnoise3(pw * 2.1 + hv.xyz * 9.0)); let nug = smoothstep(0.62, 0.74, vnoise3(pw * 9.0) + 0.2 * (v2 - 0.5)); let w = sat(max(smoothstep(0.84, 0.95, ridge + 0.16 * (v2 - 0.5) + 0.16 * (m.h - 0.5) - 0.10 * vnoise3(pw * 1.7)), nug) * pocket + 0.0); let glint = 0.45 + 1.1 * v2 * vnoise3(pw * 67.0); m.alb = mix(m.alb, info.ore.rgb * glint, w); m.rough = mix(m.rough, 0.38, w); metal = max(metal, w * select(0.0, 0.85, info.ore.w > 0.5 && info.ore.w < 2.5)); if (info.ore.w > 2.5) { emissive = w * lum(info.emission) / max(lum(info.ore.rgb), 0.05) * glint; } }
  else if ((info.flags & FLAG_EMISSIVE) != 0u) { let e = info.emission; let el = max(lum(e), 1e-4) * select(1.0, 0.45, id == ${B.lamp}u); if (id == ${B.lava}u) { let q = pw + vec3f(F.time * 0.03, 0.0, F.time * 0.02); let k = fbm3(q * 1.7, 4); let crust = smoothstep(0.42, 0.62, k); m.alb = mix(e / el * 0.6, vec3f(0.02), crust); emissive = el * (1.0 - crust) * 1.6; m.rough = mix(0.5, 0.9, crust); } else { let glow = mix(0.75, 1.15, m.h); m.alb = clamp(e / el * 0.45, vec3f(0.0), vec3f(0.95)); emissive = el / 0.45 * glow; } }
  // rounded, worn edges and joints
  var N3 = vec3f(m.n * 1.0, 0.0); let r0 = radiusAt(id, pw); let rr = max(r0, foot * 0.8); let rj0 = jointAt(id, pw); let rj = max(rj0, foot * 0.8); let ed = edges(i.uv, i.y, rr, max(rj, 1e-4));
  let kr = sat(r0 / rr); let kj = sat(rj0 / max(rj, 1e-4)); let tilt = ed.xy * kr + ed.zw * kj * 0.9; let jt = max(abs(ed.z), abs(ed.w)) * kj;
  let edgeWear = max(abs(ed.x), abs(ed.y)) * kr; m.alb *= 1.0 + 0.16 * edgeWear * step(E.x, 0.5); m.ao *= 1.0 - 0.75 * jt * jt; m.alb *= 1.0 - 0.35 * jt;
  N3 = vec3f(m.n.x, m.n.y, sqrt(max(0.05, 1.0 - dot(m.n, m.n)))); var tn = normalize(vec3f(N3.xy + tilt, N3.z)); 
  // contact shade in the corners of far steps, where no short bounce rays are traced
  if (dist > 60.0) { let c4 = vec4f(select(0.0, sat(1.0 - (1.0 - i.uv.x) * 1.5), stateOf(i.y, 0u) == 2u), select(0.0, sat(1.0 - i.uv.x * 1.5), stateOf(i.y, 1u) == 2u), select(0.0, sat(1.0 - (1.0 - i.uv.y) * 1.5), stateOf(i.y, 2u) == 2u), select(0.0, sat(1.0 - i.uv.y * 1.5), stateOf(i.y, 3u) == 2u)); m.ao *= 1.0 - smoothstep(60.0, 95.0, dist) * 0.55 * max(max(c4.x, c4.y), max(c4.z, c4.w)); }
  // mining cracks
  if (D.mine.w > 0.0 && all(vec3f(i.vox) == D.mine.xyz)) { let c = cracks(pw, D.mine.w) * smoothstep(0.0, 0.1, D.mine.w); m.alb *= 1.0 - 0.8 * c; m.ao *= 1.0 - 0.8 * c; }
  // damp ground near water, rain wetness, puddles, settled snow
  let skyOpen = f32((i.y >> 16u) & 1u); let drip = max(skyOpen, 0.8 * f32((i.y >> 19u) & 1u)); let damp = f32((i.y >> 17u) & 3u) / 3.0; let up = step(0.5, n.y); let side = 1.0 - up;
  let poro = abs(E.w); var wet = damp * smoothstep(0.15, 0.6, 0.35 + 0.65 * damp + 0.5 * (mid - 0.5)); wet = max(wet, F.wetness * max(drip, 0.35 * step(0.5, f32(f != 3u))) * mix(0.75, 1.0, up));
  if (id == ${B.snow}u || id == ${B.lava}u) { wet *= 0.2; }
  m.alb = mix(m.alb, pow(m.alb, vec3f(1.0 + 0.16 * poro)) * mix(1.0, 0.70, poro), wet); m.rough = mix(m.rough, max(0.12, m.rough * mix(0.75, 0.38, 1.0 - m.h * 0.6)), wet);
  let pud = F.puddle * drip * up; if (pud > 0.01) { let lvl = fbm3(pw * 0.42 + 9.0, 3) * 0.75 + (1.0 - m.h) * 0.3; let w = smoothstep(0.62 - 0.22 * pud, 0.69 - 0.22 * pud, lvl) * step(edgeWear, 0.6); m.alb = mix(m.alb, m.alb * 0.55, w); m.rough = mix(m.rough, 0.03, w); m.ao = mix(m.ao, 1.0, w);
    var rip = vec2f(0.0); if (F.rain > 0.02 && dist < 40.0) { for (var k = 0; k < 3; k++) { let g = pw.xz * 3.2 + f32(k) * 17.3; let ci = vec2i(floor(g)); let hr = rnd4(hash2i(ci + k * 57)); let ph = fract(F.time * 1.4 + hr.z); let dv = fract(g) - 0.2 - 0.6 * hr.xy; let dl = length(dv); let ring = sin((dl - ph * 0.45) * 60.0) * exp(-abs(dl - ph * 0.45) * 26.0) * (1.0 - ph) * step(hr.w, F.rain); rip += dv / max(dl, 1e-3) * ring * 0.35; } }
    tn = normalize(mix(tn, vec3f(rip.x, -rip.y, 1.0), w)); }
  if (F.snow > 0.01 && skyOpen > 0.5) { let cov = F.snow * (up + side * 0.0); let w = smoothstep(0.0, 0.25, cov * 1.25 - 0.55 * vnoise3(pw * 1.3) - 0.35 * (1.0 - m.h) + 0.25 * edgeWear - 0.1); m.alb = mix(m.alb, vec3f(0.80, 0.83, 0.87), w); m.rough = mix(m.rough, 0.75, w); tn = normalize(mix(tn, vec3f(tn.xy * 0.3, 1.0), w)); metal *= 1.0 - w; m.ao = mix(m.ao, 1.0, w); }
  var N = normalize(T * tn.x + Bv * tn.y + n * tn.z); if (hang > 0.0) { N = normalize(N + vec3f(0.0, 0.85 * hang, 0.0)); } // hanging blades face the sky more than the soil behind them
  var g = gsurf(clamp(m.alb, vec3f(0.005), vec3f(0.92)), N, clamp(m.rough, 0.03, 1.0), n, CLASS_BLOCK); g.ao = m.ao; g.metal = metal; g.specCut = select(0.35, 0.85, E.x > 0.5) * (1.0 - wet) * step(0.12, m.rough) * (1.0 - metal); g.emissive = emissive; return packG(g, vel);
}`;
// softness (1 = continuous ground without joints, -1 = one image per face), joint depth m, chip size m, porosity (negative = vertical grain, never rotate)
const EX = {}; const soft = [B.turf, B.forest_floor, B.dirt, B.red_sand, B.sand, B.gravel, B.river_stones, B.clay, B.snow, B.snowy_turf, B.autumn_turf, B.mud];
for (const s of soft) EX[s] = [1, 0, 0.02, 0.9]; EX[B.snow] = [1, 0, 0, 0.1]; EX[B.lava] = [1, 0, 0, 0];
for (const s of [B.oak_log, B.birch_log, B.pine_log]) EX[s] = [0, 0.012, 0.01, -0.7];
for (const s of [B.oak_planks, B.birch_planks, B.pine_planks, B.thatch]) EX[s] = [0, 0.008, 0.008, -0.7]; for (const s of [B.stone, B.mossy_stone, B.limestone, B.granite, B.red_sandstone, B.basalt, B.chalk, B.coal_ore, B.copper_ore, B.iron_ore, B.lumen_ore, B.quartz]) EX[s] = [0.45, 0.006, 0.045, 0.45]; EX[B.banded_sandstone] = [0.45, 0.006, 0.045, 0.5]; for (const s of [B.clay_brick, B.stone_brick]) EX[s] = [0.4, 0, 0.03, 0.5];
for (const s of [B.workbench, B.furnace, B.furnace_lit, B.chest]) EX[s] = [-1, 0.01, 0.01, 0.4]; for (const s of [B.lamp, B.iron_block, B.copper_block]) EX[s] = [0, 0.012, 0.0, 0.05];
export class BlockRenderer {
  constructor({ gpu, scene }) {
    this.gpu = gpu; this.scene = scene; const S = GPUBufferUsage;
    this.faces = gpu.storage('faces', MAX_CLUSTERS * CL * 4); this.clusters = gpu.storage('clusters', MAX_CLUSTERS * 16); this.visible = gpu.storage('visClusters', MAX_CLUSTERS * 4);
    this.inst = gpu.storage('faceInst', CAP.reduce((a, b) => a + b, 0) * 16); this.args = gpu.buffer('faceArgs', 80, S.STORAGE | S.INDIRECT | S.COPY_SRC); this.cu = gpu.uniform('cullU', 16); this.du = gpu.uniform('drawU', 32);
    const ex = new Float32Array(1024); for (let i = 0; i < 256; i++) ex.set(EX[i] || [0, 0.018, 0.045, 0.45], i * 4); this.ex = gpu.storage('blockEx', 4096, ex);
    this.free = []; for (let i = MAX_CLUSTERS - 1; i >= 0; i--) this.free.push(i); this.sections = new Map(); this.visArr = new Uint32Array(MAX_CLUSTERS); this.lodN = 5.5; this.lod0 = 13; this.lod1 = 38; this.totalFaces = 0;
    const cl = gpu.layout('cullBlocks', [{ read: 1 }, { read: 1 }, { read: 1 }, { rw: 1 }, { rw: 1 }, { uniform: 1 }, { read: 1 }], GPUShaderStage.COMPUTE); const dl = gpu.layout('drawBlocks', [{ read: 1 }, { read: 1 }, { read: 1 }, { uniform: 1 }]);
    this.cullP = gpu.compute('cullBlocks', CULL, [scene.layout, cl]); this.cullG = gpu.group('cullBlocks', cl, [this.faces, this.clusters, this.visible, this.inst, this.args, this.cu, this.ex]);
    this.drawG = gpu.group('drawBlocks', dl, [this.clusters, this.inst, this.ex, this.du]); const mod = gpu.module('blocks', DRAW), d = gpu.device, layout = d.createPipelineLayout({ bindGroupLayouts: [scene.layout, dl] });
    this.grids = [48, 16, 6, 1].map(g => { const idx = []; for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) { const a = y * (g + 1) + x, b = a + 1, c = a + g + 1, e = c + 1; idx.push(a, b, e, a, e, c); } return { g, n: idx.length, ib: gpu.buffer('idx' + g, idx.length * 4, S.INDEX, new Uint32Array(idx)), p: d.createRenderPipeline({ label: 'blocks' + g, layout, vertex: { module: mod, entryPoint: 'vs', constants: { GRID: g } }, fragment: { module: mod, entryPoint: 'fs', targets: GB.targets.map(format => ({ format })) }, primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' }, depthStencil: GB.depthState }) }; });
  }
  setSection(cx, cy, cz, data) { const k = cx + ',' + cy + ',' + cz, old = this.sections.get(k); if (old) { for (const c of old.cl) this.free.push(c); this.totalFaces -= old.n; this.sections.delete(k); }
    const f = data && data.opaque; if (!f || !f.length) return; const n = f.length, sorted = new Uint32Array(n), cnt = new Uint32Array(9); for (let i = 0; i < n; i++) cnt[((f[i] >> 15) & 7) + 1]++; for (let i = 0; i < 8; i++) cnt[i + 1] += cnt[i]; for (let i = 0; i < n; i++) sorted[cnt[(f[i] >> 15) & 7]++] = f[i];
    const s = { x: cx * 32, y: cy * 32, z: cz * 32, n, cl: [], dirs: [] }; for (let o = 0; o < n; o += CL) { if (!this.free.length) { console.warn('block clusters exhausted'); break; } const c = this.free.pop(), m = Math.min(CL, n - o); this.gpu.queue.writeBuffer(this.faces, c * CL * 4, sorted, o, m); this.gpu.queue.writeBuffer(this.clusters, c * 16, new Int32Array([s.x, s.y, s.z, m])); s.cl.push(c); }
    this.totalFaces += n; this.sections.set(k, s); }
  // planes: [[a,b,c,d]...] in render space
  cull(enc, planes, origin) { let n = 0; const V = this.visArr; for (const s of this.sections.values()) { const x = s.x - origin[0], y = s.y, z = s.z - origin[2]; let ok = true; for (const p of planes) { const px = p[0] > 0 ? x + 32 : x, py = p[1] > 0 ? y + 32 : y, pz = p[2] > 0 ? z + 32 : z; if (p[0] * px + p[1] * py + p[2] * pz + p[3] < -0.5) { ok = false; break; } } if (ok) for (const c of s.cl) V[n++] = c; }
    const q = this.gpu.queue; this.visCount = n; if (n) q.writeBuffer(this.visible, 0, V, 0, n); q.writeBuffer(this.cu, 0, new Float32Array([0, this.lod0, this.lod1, this.lodN])); q.writeBuffer(this.args, 0, new Uint32Array(this.grids.flatMap((g, i) => [g.n, 0, 0, 0, BASE[i]])));
    const p = enc.beginComputePass({ label: 'cullBlocks', timestampWrites: this.gpu.timers.span('cull') }); if (n) { p.setPipeline(this.cullP); p.setBindGroup(0, this.scene.group); p.setBindGroup(1, this.cullG); p.dispatchWorkgroups(n); } p.end(); }
  setMining(m, origin, disp = 1) { this.gpu.queue.writeBuffer(this.du, 0, new Float32Array(m && m.progress > 0 ? [m.x - origin[0], m.y, m.z - origin[2], m.progress, disp, this.lod1, 1, this.lod0] : [0, 0, 0, 0, disp, this.lod1, 1, this.lod0])); }
  drawGBuffer(pass) { pass.setBindGroup(0, this.scene.group); pass.setBindGroup(1, this.drawG); this.grids.forEach((g, i) => { pass.setPipeline(g.p); pass.setIndexBuffer(g.ib, 'uint32'); pass.drawIndexedIndirect(this.args, i * 20); }); }
}
