// Light transport: irradiance probes, per pixel tracing, spatiotemporal denoise, reflections, resolve. OWNER: lead.
import { COMMON_WGSL } from '../gpu/common.wgsl.js';
import { GBUF_WGSL } from './gbuffer.js';
export const SHADE_WGSL = /* wgsl */`
fn pickLight(p: vec3f, n: vec3f, r0: f32) -> vec2f { var ws = 0.0; var pick = -1.0; var pw = 0.0; var r = r0; for (var i = 0u; i < F.lightCount; i++) { let l = lights[i]; let d = l.pos - p; let d2 = dot(d, d); if (d2 > l.radius * l.radius) { continue; } let c = select(1.0, max(0.0, dot(n, d) / sqrt(max(d2, 1e-4))), dot(n, n) > 0.5); let win = sat(1.0 - d2 / (l.radius * l.radius)); let w = lum(l.color) * c * win * win / max(d2, 0.09) + 0.0; if (w <= 0.0) { continue; } ws += w; let t = w / ws; if (r < t) { r = r / t; pick = f32(i); pw = w; } else { r = (r - t) / max(1.0 - t, 1e-5); } } return vec2f(pick, ws / max(pw, 1e-9)); }
// one shadowed sample of the placed lights; returns E/PI. n = 0 -> no cosine (foliage, fog)
fn localLight(p: vec3f, n: vec3f, r: vec4f) -> vec3f { if (F.lightCount == 0u) { return vec3f(0.0); } let k = pickLight(p, n, r.x); if (k.x < 0.0) { return vec3f(0.0); } let l = lights[u32(k.x)]; let z = 1.0 - 2.0 * r.y; let q = sqrt(max(0.0, 1.0 - z * z)); let jit = vec3f(q * cos(r.z * 6.2831853), z, q * sin(r.z * 6.2831853)) * min(l.kind, 0.5);
  let d = l.pos + jit - p; let dist = length(d); let dir = d / dist; let stop = select(0.06, l.kind * 1.75, l.kind > 0.3); let h = trace(p, dir, max(0.01, dist - stop), FLAG_SOLID, r.w); if (h.id != 0u) { return vec3f(0.0); }
  let c = select(1.0, max(0.0, dot(n, dir)), dot(n, n) > 0.5); let win = sat(1.0 - dist * dist / (l.radius * l.radius)); return l.color * c * win * win / max(dist * dist, 0.09) * k.y / PI; }
fn missRadiance(p: vec3f, d: vec3f) -> vec3f { let f = farTrace(p, d); if (f.w > 0.0) { let up = normalize(vec3f(0.0, 1.0, 0.0) - d * 0.4); return f.rgb * (skySHEval(up) + F.keyColor * max(0.0, dot(up, F.keyDir)) * 0.8 / PI); } return skyRadiance(d); }
fn shadeHit(h: Hit, rd: vec3f, r: vec4f, spec: bool) -> vec3f { let b = blocks[h.id]; let leaf = (b.flags & FLAG_LEAF) != 0u; var n = faceNormal(h.face); if (leaf) { n = normalize(n * 0.3 - rd); } let p = h.pos + n * 0.015;
  var L = probeDiffuse(h.pos, select(n, vec3f(0.0), leaf), n) * select(1.0, 0.7, leaf); let c = dot(n, F.keyDir); let cc = select(max(c, 0.0), 0.35 + 0.3 * abs(c), leaf); if (cc > 0.0 && lum(F.keyColor) > 0.0) { L += F.keyColor * (cc / PI) * keyVisibility(p, r.xyz, true); } L += localLight(p, select(n, vec3f(0.0), leaf), r.yzwx);
  var o = b.albedo * L * select(1.0, 1.7, leaf); if ((b.flags & FLAG_EMISSIVE) != 0u && (spec || h.id == 32u)) { o += b.emission; } return o; }
`;
const PU_WGSL = /* wgsl */`struct PU { casc: u32, sub: u32, phase: u32, rays: u32, change: array<vec4f, 4> };`;
// step 1: choose the probes to refresh this frame (skips solid cells, visits open air less often) and pack them into a list
const PROBE_SELECT = COMMON_WGSL + PU_WGSL + /* wgsl */`
@group(1) @binding(0) var<storage, read_write> data: array<vec4f>;
@group(1) @binding(1) var<uniform> U: PU;
@group(1) @binding(2) var<storage, read_write> list: array<u32>;
@group(1) @binding(3) var<storage, read_write> args: array<atomic<u32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let li = (id.x + id.y * 65472u) * U.sub + U.phase; if (li >= 262144u) { return; } let tx = vec3i(vec3u(li & 63u, (li >> 6u) & 63u, li >> 12u)); let sp = i32(1u << U.casc);
  let camW = vec3i(floor(F.camPos)) + F.origin; let base = vec3i(floor(vec3f(camW) / f32(sp))) - 32; let cell = base + ((tx - base) & vec3i(63)); let bi = (U.casc * 262144u + li) * 4u;
  var vox = cell * sp + vec3i(sp / 2) - F.origin; if (sp == 1) { vox = cell - F.origin; } var valid = !isSolid(vox); var ox = 0u;
  if (!valid && sp > 1) { for (var k = 0u; k < 6u && !valid; k++) { let o = off(k) * max(1, sp / 2 - 1); if (!isSolid(vox + o)) { vox = vox + o; valid = true; ox = k + 1u; } } }
  let wy = cell.y * sp; if (!valid || wy < -sp || wy > 256) { data[bi] = vec4f(0.0); data[bi + 2u].w = 0.0; return; }
  if (data[bi + 1u].w > 6.0 && data[bi].w > 0.0) { let r = clamp(sp, 2, 4); let q = vox + F.origin; var near = false; for (var k = 0; k < 8 && !near; k++) { let m = q + vec3i(select(-r, r, (k & 1) != 0), select(-r, r, (k & 2) != 0), select(-r, r, (k & 4) != 0)); near = m.y < 256 && textureLoad(voxL1, vec3i(m.x & 511, clamp(m.y, 0, 255), m.z & 511) >> vec3u(2u), 0).r != 0u; } if (!near && ((li / U.sub + F.frame / U.sub) & select(3u, 1u, (U.rays >> 8u) > 60u)) != 0u) { return; } }
  let i = atomicAdd(&args[3], 1u); list[i] = li | (U.casc << 18u) | (ox << 20u); atomicMax(&args[0], i / 64u + 1u); }
fn off(k: u32) -> vec3i { switch k { case 0u: { return vec3i(0, 1, 0); } case 1u: { return vec3i(1, 0, 0); } case 2u: { return vec3i(-1, 0, 0); } case 3u: { return vec3i(0, 0, 1); } case 4u: { return vec3i(0, 0, -1); } default: { return vec3i(0, -1, 0); } } }`;
const PROBE = COMMON_WGSL + SHADE_WGSL + PU_WGSL + /* wgsl */`
@group(1) @binding(0) var<storage, read_write> data: array<vec4f>;
@group(1) @binding(1) var<uniform> U: PU;
@group(1) @binding(2) var<storage, read> list: array<u32>;
@group(1) @binding(3) var<storage, read> cnt: array<u32>;
fn fib(i: f32, n: f32) -> vec3f { let z = 1.0 - (2.0 * i + 1.0) / n; let r = sqrt(max(0.0, 1.0 - z * z)); let p = i * 2.39996323; return vec3f(r * cos(p), z, r * sin(p)); }
fn off(k: u32) -> vec3i { switch k { case 0u: { return vec3i(0, 1, 0); } case 1u: { return vec3i(1, 0, 0); } case 2u: { return vec3i(-1, 0, 0); } case 3u: { return vec3i(0, 0, 1); } case 4u: { return vec3i(0, 0, -1); } default: { return vec3i(0, -1, 0); } } }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= cnt[3]) { return; } let e0 = list[id.x]; let li = e0 & 0x3ffffu; let casc = (e0 >> 18u) & 3u; let ox = e0 >> 20u; let tx = vec3i(vec3u(li & 63u, (li >> 6u) & 63u, li >> 12u)); let sp = i32(1u << casc);
  let camW = vec3i(floor(F.camPos)) + F.origin; let base = vec3i(floor(vec3f(camW) / f32(sp))) - 32; let cell = base + ((tx - base) & vec3i(63)); let bi = (casc * 262144u + li) * 4u;
  var vox = cell * sp + vec3i(sp / 2) - F.origin; if (sp == 1) { vox = cell - F.origin; } if (ox > 0u) { vox += off(ox - 1u) * max(1, sp / 2 - 1); }
  let p = vec3f(vox) + 0.5; let key = f32(hash3i(cell) & 0x3fffffu) + 1.0; var n = data[bi + 1u].w; let fresh = data[bi + 2u].w != key || data[bi].w == 0.0;
  if (fresh) { n = 0.0; } for (var k = 0; k < 4; k++) { if (U.change[k].w > 0.0 && distance(U.change[k].xyz, p) < U.change[k].w) { n = min(n, select(3.0, 1.0, U.change[k].w > 9e4)); } }
  var a = vec3f(0.0); var x = vec3f(0.0); var y = vec3f(0.0); var z = vec3f(0.0); let h = rnd4(hashu(li * 31u + F.frame * 7919u + casc * 977u)); let nRays = U.rays & 255u; let nr = f32(nRays); let rot = basis(normalize(vec3f(h.x - 0.5, h.y - 0.5, h.z - 0.5 + 1e-4)));
  for (var r = 0u; r < nRays; r++) { let d = rot * fib(f32(r) + h.w * 0.999 - 0.0, nr + 1.0); let rn = rnd4(hashu(li * 131u + F.frame * 977u + r * 7841u)); let far = 48.0 * f32(sp); let ht = trace(p, d, far, FLAG_SOLID | FLAG_LEAF, rn.w); var L: vec3f; if (ht.id != 0u) { L = shadeHit(ht, d, rn, false); } else { let e = p + d * far; if (casc >= 2u || e.y > 200.0 || any(e < F.voxMin + 10.0) || any(e > F.voxMax - 10.0)) { L = missRadiance(p, d); } else { let s = probeFetch(e, 3u); if (s.a.w > 0.02) { L = max(vec3f(0.0), s.a.rgb + 2.4 * (s.x * d.x + s.y * d.y + s.z * d.z)); } else if (trace(e, d, 240.0, FLAG_SOLID, 0.5).id == 0u) { L = missRadiance(p, d); } /* no data there yet: only open air sees the sky, a cave does not */ } }
    a += L; x += L * d.x; y += L * d.y; z += L * d.z; }
  let k = 1.0 / nr; a *= k; x *= k; y *= k; z *= k; let dusk = 1.0 - exp2(-10.0 * f32(U.rays >> 8u) * 1e-6 * select(96.0, 128.0, casc > 0u)); let al = max(max(1.0 / (n + 1.0), select(1.0 / 40.0, 1.0 / 20.0, casc >= 2u)), dusk); /* at dusk daylight falls a millionfold in two minutes: forget it at least three times faster than it fades */ let o0 = data[bi]; let o1 = data[bi + 1u]; let o2 = data[bi + 2u]; let o3 = data[bi + 3u];
  if (n > 8.0) { let m = lum(o0.rgb) * 4.0 + 1e-4; let s = min(1.0, m / max(lum(a), 1e-6)); a *= s; x *= s; y *= s; z *= s; }
  data[bi] = vec4f(mix(o0.rgb, a, al), 1.0); data[bi + 1u] = vec4f(mix(o1.rgb, x, al), min(n + 1.0, 64.0)); data[bi + 2u] = vec4f(mix(o2.rgb, y, al), key); data[bi + 3u] = vec4f(mix(o3.rgb, z, al), 0.0);
}`;
const PROBE_COPY = /* wgsl */`
struct PU { casc: u32, sub: u32, phase: u32, rays: u32, change: array<vec4f, 4> };
@group(0) @binding(0) var<storage, read> data: array<vec4f>; @group(0) @binding(1) var<uniform> U: PU;
@group(0) @binding(2) var t0: texture_storage_3d<rgba16float, write>; @group(0) @binding(3) var t1: texture_storage_3d<rgba16float, write>; @group(0) @binding(4) var t2: texture_storage_3d<rgba16float, write>; @group(0) @binding(5) var t3: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) { let li = (id.x + id.y * 65472u) * U.sub + U.phase; if (li >= 262144u) { return; } let tx = vec3u(li & 63u, (li >> 6u) & 63u, li >> 12u); let b = (U.casc * 262144u + li) * 4u; let w = data[b].w; textureStore(t0, tx, data[b]); textureStore(t1, tx, vec4f(data[b + 1u].rgb * w, 0.0)); textureStore(t2, tx, vec4f(data[b + 2u].rgb * w, 0.0)); textureStore(t3, tx, vec4f(data[b + 3u].rgb * w, 0.0)); }`;
const GREAD = /* wgsl */`
@group(1) @binding(0) var gDepth: texture_depth_2d; @group(1) @binding(1) var g0: texture_2d<f32>; @group(1) @binding(2) var g1: texture_2d<f32>; @group(1) @binding(3) var g2: texture_2d<u32>; @group(1) @binding(4) var gVel: texture_2d<f32>;
struct Px { p: vec3f, z: f32, alb: vec3f, ao: f32, n: vec3f, rough: f32, geo: vec3f, cls: u32, metal: f32, trans: f32, emis: f32, face: u32, cut: f32 };
fn readPx(c: vec2i) -> Px { var o: Px; let d = textureLoad(gDepth, c, 0); let uv = (vec2f(c) + 0.5) / F.renderSize; o.z = linearDepth(d); o.p = rsFromDepth(uv, max(d, 1e-9)); let a = textureLoad(g0, c, 0); let b = textureLoad(g1, c, 0); let m = textureLoad(g2, c, 0); o.alb = a.rgb; o.ao = a.a; o.n = octDecode(b.xy); o.rough = b.z; o.cut = b.w; o.cls = select(m.r & 15u, 0u, d == 0.0); o.face = m.r >> 4u; o.geo = select(o.n, faceNormal(o.face), o.cls == 1u); o.metal = f32(m.g) / 255.0; o.trans = f32(m.b) / 255.0; o.emis = (exp2(f32(m.a) / 255.0 * 16.0) - 1.0) / 16.0; return o; }
`;
const TRACE = COMMON_WGSL + GBUF_WGSL + GREAD + SHADE_WGSL + /* wgsl */`
@group(1) @binding(5) var prevHdr: texture_2d<f32>;
@group(1) @binding(6) var outDiff: texture_storage_2d<rgba16float, write>;
@group(1) @binding(7) var outGeo: texture_storage_2d<r32uint, write>;
fn ssMarch(p: vec3f, d: vec3f, len: f32, j: f32, steps: i32, thick: f32) -> vec3f { // returns uv.xy, hit
  for (var i = 0; i < steps; i++) { let t = len * (f32(i) + j) / f32(steps); let q = F.viewProj * vec4f(p + d * t, 1.0); if (q.w < 0.05) { break; } let uv = q.xy / q.w * vec2f(0.5, -0.5) + 0.5; if (any(uv < vec2f(0.0)) || any(uv >= vec2f(1.0))) { break; } let c = vec2i(uv * F.renderSize); let sd = textureLoad(gDepth, c, 0); if (sd == 0.0) { continue; } let sz = F.near / sd; let dz = q.w - sz; if (dz > 0.012 + 0.004 * q.w && dz < thick + 0.01 * q.w) { return vec3f(uv, 1.0); } } return vec3f(0.0); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy); if (any(id.xy >= vec2u(F.renderSize))) { return; } let g = readPx(c); if (g.cls == 0u) { textureStore(outDiff, c, vec4f(0.0)); textureStore(outGeo, c, vec4u(pack2x16float(vec2f(60000.0, 0.0)), 0u, 0u, 0u)); return; }
  textureStore(outGeo, c, vec4u(pack2x16float(vec2f(min(g.z, 50000.0), f32(g.cls * 8u + select(0u, g.face, g.cls == 1u)))), 0u, 0u, 0u));
  let bn = blueNoise(id.xy, 0u); let b2 = blueNoise(id.xy, 1u); let b3 = blueNoise(id.xy, 2u); let fol = g.cls == CLASS_FOLIAGE; let far = g.cls == CLASS_FAR; let hand = g.cls == CLASS_HAND;
  // start point: block pixels are pushed back out of the cube (relief goes inward)
  var p = g.p; if (g.cls == 1u) { let ax = g.face >> 1u; let s = select(-1.0, 1.0, (g.face & 1u) == 0u); let cell = floor(p[ax] - s * 0.0 + select(0.25, -0.25, s > 0.0)); p[ax] = select(cell - 0.004, cell + 1.004, s > 0.0); } else if (!fol) { p += g.n * (0.01 + 0.002 * g.z); }
  // --- key light
  var vis = 0.0; let ndl = dot(g.n, F.keyDir); let gdl = dot(g.geo, F.keyDir); let lit = lum(F.keyColor) > 0.0 && F.keyDir.y > -0.05;
  if (lit && (fol || (ndl > 0.0 && gdl > -0.02))) { let d = coneDir(F.keyDir, F.keyAngle, bn.xy); let inMap = distance(p, F.camPos) < F.shadowRange1 * 0.94; 
    if (far) { vis = farShadow(p, d) * cloudShadow(p); } else { var sv = 1.0; if (inMap) { sv = foliageShadow(p, id.xy); } if (sv > 0.0) { let h = trace(p, d, 600.0, FLAG_SOLID, select(b2.w, -1.0, inMap)); if (h.id == 0u) { vis = farShadow(p, d) * cloudShadow(p) * sv; if (inMap) { if (vis > 0.0 && !hand && g.z < 40.0) { let q = ssMarch(p + g.n * 0.004 * g.z, d, 0.10 + 0.006 * g.z, b2.z, 5, 0.12); vis *= 1.0 - q.z; } } } } } }
  // --- diffuse indirect
  let skip = F.quality < 2u && F.photo == 0u && ((id.x + id.y + F.frame) & 1u) == 1u && !fol && !far && g.z <= 90.0; // half of the bounce rays per frame, alternating
  var L = vec3f(0.0); if (far) { L = skySHEval(g.n) * 0.9; }
  else if (fol) { let up = normalize(g.n + vec3f(0.0, 0.7, 0.0)); L = probeDiffuse(p, vec3f(0.0), up) * 0.65 + probeDiffuse(p, vec3f(0.0), -g.n) * 0.4; L += localLight(p, vec3f(0.0), b3) * 0.5; }
  else if (g.z > 90.0) { L = probeDiffuse(p, g.geo, g.n); }
  else if (skip) { textureStore(outDiff, c, vec4f(-1.0, -1.0, -1.0, vis)); return; }
  else { let nn = normalize(mix(g.geo, g.n, 0.85)); var d = cosineDir(nn, b2.xy); if (dot(d, g.geo) < 0.02) { d = normalize(d + g.geo * (0.05 - dot(d, g.geo) + 0.05)); }
    let q = ssMarch(p + g.geo * 0.004 * g.z, d, 0.55, bn.z, 6, 0.25); if (q.z > 0.5 && !hand) { let v = textureSampleLevel(gVel, sampNear, q.xy, 0.0).xy; L = min(textureSampleLevel(prevHdr, sampLin, q.xy + v, 0.0).rgb, vec3f(400.0)); }
    else { let reach = 18.0; let h = trace(p, d, reach, FLAG_SOLID | FLAG_LEAF, bn.w); if (h.id != 0u) { L = shadeHit(h, d, b3, false); } else { let e = p + d * reach; if (any(e < F.voxMin + 4.0) || any(e > F.voxMax - 4.0)) { L = missRadiance(p, d); } else { let s = probeFetch(e, probeCascade(e)); L = max(vec3f(0.0), s.a.rgb + 2.0 * (s.x * d.x + s.y * d.y + s.z * d.z)); if (s.a.w < 0.02) { L = probeDiffuse(p, g.geo, g.n); } } } }
    L += localLight(p, g.n, b3); }
  let ex = exposureBuf[0]; let m = 60.0 / max(ex, 1e-6); L *= min(1.0, m / max(lum(L), 1e-9)); if (!(lum(L) >= 0.0)) { L = vec3f(0.0); }
  textureStore(outDiff, c, vec4f(L, vis));
}`;
const TEMPORAL = COMMON_WGSL + /* wgsl */`
@group(1) @binding(0) var cur: texture_2d<f32>; @group(1) @binding(1) var geo: texture_2d<u32>; @group(1) @binding(2) var prevGeo: texture_2d<u32>; @group(1) @binding(3) var hist: texture_2d<f32>; @group(1) @binding(4) var histM: texture_2d<f32>; @group(1) @binding(5) var gVel: texture_2d<f32>;
@group(1) @binding(6) var outC: texture_storage_2d<rgba16float, write>; @group(1) @binding(7) var outM: texture_storage_2d<rgba16float, write>; @group(1) @binding(8) var outF: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy); if (any(id.xy >= vec2u(F.renderSize))) { return; } let g = unpack2x16float(textureLoad(geo, c, 0).r); var v = textureLoad(cur, c, 0); if (g.x > 55000.0) { textureStore(outC, c, vec4f(0.0)); textureStore(outM, c, vec4f(0.0)); textureStore(outF, c, vec4f(0.0)); return; }
  var sh = vec2i(0); let skip = v.r < 0.0; if (skip) { sh = vec2i(1, 0); var s = vec3f(0.0); var sw = 0.0; for (var k = 0; k < 4; k++) { let o = select(vec2i(0, (k & 1) * 2 - 1), vec2i((k & 1) * 2 - 1, 0), k > 1); let q = clamp(c + o, vec2i(0), vec2i(F.renderSize) - 1); let t = textureLoad(cur, q, 0); if (t.r < 0.0) { continue; } let gg = unpack2x16float(textureLoad(geo, q, 0).r); let w = select(0.001, 1.0, gg.y == g.y && abs(gg.x - g.x) < 0.04 * g.x); s += t.rgb * w; sw += w; } v = vec4f(s / max(sw, 1e-6), v.a); }
  let uv = (vec2f(c) + 0.5) / F.renderSize; let vel = textureLoad(gVel, c, 0).xy; let puv = uv + vel; let wp = F.camPos + viewDirZ(uv) * g.x; let pz = (F.prevViewProjNJ * vec4f(wp, 1.0)).w; let fol = g.y >= 16.0 && g.y < 24.0;
  var h = vec4f(0.0); var m = vec4f(0.0); var ws = 0.0; if (all(puv > vec2f(0.0)) && all(puv < vec2f(1.0)) && F.reset == 0u) { let q = puv * F.renderSize - 0.5; let b = floor(q); let f = q - b; let tol = select(0.02, 0.08, fol) * g.x + 0.05 + abs(pz - g.x) * 0.0;
    for (var k = 0; k < 4; k++) { let o = vec2i(k & 1, k >> 1); let t = vec2i(b) + o; if (any(t < vec2i(0)) || any(t >= vec2i(F.renderSize))) { continue; } let pg = unpack2x16float(textureLoad(prevGeo, t, 0).r); if (abs(pg.x - pz) > tol || pg.y != g.y) { continue; } let w = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1); h += textureLoad(hist, t, 0) * w; m += textureLoad(histM, t, 0) * w; ws += w; } }
  let l = lum(v.rgb); var n = 1.0; var out = v; var mo = vec2f(l, l * l);
  if (ws > 0.02) { h /= ws; m /= ws; n = min(m.z + select(1.0, 0.4, skip), 40.0); let maxV = select(14.0, 5.0, fol); // neighbourhood clamp keeps moving shadows from trailing
    var a = vec4f(0.0); var a2 = vec4f(0.0); for (var y = -2; y <= 2; y += 2) { for (var x = -2; x <= 2; x += 2) { let s = max(textureLoad(cur, clamp(c + vec2i(x, y) + sh, vec2i(0), vec2i(F.renderSize) - 1), 0), vec4f(0.0)); a += s; a2 += s * s; } } a /= 9.0; let sd = sqrt(max(vec4f(0.0), a2 / 9.0 - a * a)); let hc = clamp(h, a - sd * vec4f(3.0, 3.0, 3.0, 1.6) - vec4f(vec3f(l * 0.05), 0.04), a + sd * vec4f(3.0, 3.0, 3.0, 1.6) + vec4f(vec3f(l * 0.05), 0.04));
    let k = 1.0 / n; out = vec4f(mix(mix(h.rgb, hc.rgb, 0.25), v.rgb, k), mix(hc.a, v.a, max(1.0 / maxV, k))); mo = mix(m.xy, mo, k); }
  if (n < 4.0) { var s = vec4f(0.0); var sw = 0.0; for (var y = -3; y <= 3; y += 2) { for (var x = -3; x <= 3; x += 2) { let q = clamp(c + vec2i(x, y) + sh, vec2i(0), vec2i(F.renderSize) - 1); let gg = unpack2x16float(textureLoad(geo, q, 0).r); if (gg.y != g.y || abs(gg.x - g.x) > 0.05 * g.x) { continue; } let t = textureLoad(cur, q, 0); if (t.r < 0.0) { continue; } s += t; sw += 1.0; } } if (sw > 0.0) { out = mix(s / sw, out, (n - 1.0) / 4.0); } }
  let va = max(0.0, mo.y - mo.x * mo.x) / n; textureStore(outC, c, out); textureStore(outM, c, vec4f(mo, n, 0.0)); textureStore(outF, c, vec4f(sqrt(va) + select(0.0, mo.x * 0.5, n < 4.0), n, 0.0, 0.0));
}
fn viewDirZ(uv: vec2f) -> vec3f { let t = tan(F.fovY * 0.5); let j = F.jitter / F.renderSize; let u = uv + vec2f(-j.x, j.y); return F.camForward + F.camRight * ((u.x * 2.0 - 1.0) * t * F.aspect) + F.camUp * ((1.0 - u.y * 2.0) * t); }`;
const ATROUS = COMMON_WGSL + /* wgsl */`
@group(1) @binding(0) var src: texture_2d<f32>; @group(1) @binding(1) var geo: texture_2d<u32>; @group(1) @binding(2) var g1: texture_2d<f32>; @group(1) @binding(3) var sig: texture_2d<f32>; @group(1) @binding(4) var dst: texture_storage_2d<rgba16float, write>; @group(1) @binding(5) var<uniform> S: vec4f;
fn ray(uv: vec2f) -> vec3f { let t = tan(F.fovY * 0.5); return F.camForward + F.camRight * ((uv.x * 2.0 - 1.0) * t * F.aspect) + F.camUp * ((1.0 - uv.y * 2.0) * t); }
fn nrm(c: vec2i, id: f32) -> vec3f { if (id >= 8.0 && id < 16.0) { return faceNormal(u32(id) - 8u); } return octDecode(textureLoad(g1, c, 0).xy); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy); if (any(id.xy >= vec2u(F.renderSize))) { return; } let g = unpack2x16float(textureLoad(geo, c, 0).r); let v = textureLoad(src, c, 0); if (g.x > 55000.0) { textureStore(dst, c, v); return; }
  let fol = g.y >= 16.0 && g.y < 24.0; let st = i32(S.x); if (fol && st > 2) { textureStore(dst, c, v); return; } let inv = 1.0 / F.renderSize; let p = ray((vec2f(c) + 0.5) * inv) * g.x; let n = nrm(c, g.y); let sg = textureLoad(sig, c, 0).xy; let nh = max(sg.y, 1.0);
  let l0 = lum(v.rgb); let sl = 1.0 / (2.5 * sg.x + 0.02 * l0 + 1e-6); let sv = 1.0 / (1.6 * sqrt(max(v.a * (1.0 - v.a), 0.004) / min(nh, 14.0)) + 0.015); let sp = 1.0 / (0.004 * g.x + 0.004); let bn = blueNoise(id.xy, 20u + u32(st)).x;
  var s = v; var w3 = 1.0; var w1 = 1.0; let e = vec2i(F.renderSize) - 1; let ro = select(vec2i(0), vec2i(i32(bn * 3.0) - 1, i32(fract(bn * 7.0) * 3.0) - 1) * (st / 4), st >= 4);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { if (x == 0 && y == 0) { continue; } let q = c + vec2i(x, y) * st + ro; if (any(q < vec2i(0)) || any(q > e)) { continue; } let gq = unpack2x16float(textureLoad(geo, q, 0).r); if (gq.x > 55000.0) { continue; } let fq = gq.y >= 16.0 && gq.y < 24.0; if (fq != fol) { continue; }
      let t = textureLoad(src, q, 0); let pq = ray((vec2f(q) + 0.5) * inv) * gq.x; var w = select(0.5, 0.75, x == 0 || y == 0); if (fol) { w *= exp(-abs(gq.x - g.x) / (0.02 * g.x + 0.03)); } else { w *= exp(-abs(dot(pq - p, n)) * sp); let nq = nrm(q, gq.y); w *= pow(sat(dot(n, nq)), 24.0); }
      let a = w * exp(-abs(lum(t.rgb) - l0) * sl); let b = w * exp(-abs(t.a - v.a) * sv); s += vec4f(t.rgb * a, t.a * b); w3 += a; w1 += b; } }
  textureStore(dst, c, vec4f(s.rgb / w3, s.a / w1)); }`;
const REFLECT = COMMON_WGSL + GBUF_WGSL + GREAD + SHADE_WGSL + /* wgsl */`
@group(1) @binding(5) var prevHdr: texture_2d<f32>; @group(1) @binding(6) var histR: texture_2d<f32>; @group(1) @binding(7) var prevGeo: texture_2d<u32>; @group(1) @binding(8) var outR: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy); if (any(id.xy >= vec2u(F.renderSize))) { return; } let d0 = textureLoad(gDepth, c, 0); let m = textureLoad(g2, c, 0).r & 15u; let r0 = textureLoad(g1, c, 0).z; if (d0 == 0.0 || r0 > 0.42 || m == CLASS_FOLIAGE || m == CLASS_FAR) { textureStore(outR, c, vec4f(0.0)); return; }
  let g = readPx(c); let V = normalize(F.camPos - g.p); let bn = blueNoise(id.xy, 5u); let b2 = blueNoise(id.xy, 6u); let a = g.rough * g.rough; let ph = 6.2831853 * bn.y; let ct = sqrt((1.0 - bn.x * 0.85) / (1.0 + (a * a - 1.0) * bn.x * 0.85)); let st = sqrt(max(0.0, 1.0 - ct * ct)); let H = normalize(basis(g.n) * vec3f(st * cos(ph), st * sin(ph), ct)); var d = reflect(-V, H); let gd = dot(d, g.geo); if (gd < 0.01) { d = normalize(d + g.geo * (0.02 - gd)); }
  var p = g.p + g.geo * 0.03; if (g.cls == 1u) { let ax = g.face >> 1u; let s = select(-1.0, 1.0, (g.face & 1u) == 0u); let cell = floor(p[ax] + select(0.2, -0.25, s > 0.0)); p[ax] = select(cell - 0.004, cell + 1.004, s > 0.0); }
  var L = vec3f(0.0); var hit = false; var t = 0.05 + 0.01 * g.z; for (var i = 0; i < 24; i++) { let tt = t * (1.0 + (b2.x - 0.5) * 0.3); let q = F.viewProj * vec4f(g.p + d * tt, 1.0); if (q.w < 0.05) { break; } let uv = q.xy / q.w * vec2f(0.5, -0.5) + 0.5; if (any(uv < vec2f(0.0)) || any(uv >= vec2f(1.0))) { break; } let sd = textureLoad(gDepth, vec2i(uv * F.renderSize), 0); if (sd > 0.0) { let dz = q.w - F.near / sd; if (dz > 0.02 * q.w * 0.5 && dz < 0.3 + tt * 0.25) { let v = textureSampleLevel(gVel, sampNear, uv, 0.0).xy; L = textureSampleLevel(prevHdr, sampLin, uv + v, 0.0).rgb; hit = true; break; } } t *= 1.32; if (t > 90.0) { break; } }
  if (!hit) { let h = trace(p, d, 400.0, FLAG_SOLID | FLAG_LEAF, b2.y); if (h.id != 0u) { L = shadeHit(h, d, b2, true); } else { L = missRadiance(p, d); } }
  let mx = 40.0 / max(exposureBuf[0], 1e-6); L *= min(1.0, mx / max(lum(L), 1e-9));
  let uv = (vec2f(c) + 0.5) / F.renderSize; let pu = uv + textureLoad(gVel, c, 0).xy; var n = 1.0; if (all(pu > vec2f(0.0)) && all(pu < vec2f(1.0)) && F.reset == 0u) { let pg = unpack2x16float(textureLoad(prevGeo, vec2i(pu * F.renderSize), 0).r).x; if (abs(pg - g.z) < 0.04 * g.z + 0.1) { let h = textureSampleLevel(histR, sampLin, pu, 0.0); if (h.a > 0.0) { n = min(h.a + 1.0, mix(8.0, 24.0, sat(g.rough * 3.0))); L = mix(h.rgb, L, 1.0 / n); } } }
  textureStore(outR, c, vec4f(L, n)); }`;
const RESOLVE = COMMON_WGSL + GBUF_WGSL + GREAD + /* wgsl */`
@group(1) @binding(5) var diffT: texture_2d<f32>; @group(1) @binding(6) var reflT: texture_2d<f32>; @group(1) @binding(7) var outH: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy); if (any(id.xy >= vec2u(F.renderSize))) { return; } let uv = (vec2f(c) + 0.5) / F.renderSize; let d0 = textureLoad(gDepth, c, 0);
  if (d0 == 0.0) { let j = F.jitter / F.renderSize; textureStore(outH, c, vec4f(min(skyBackground(viewDir(uv + vec2f(-j.x, j.y))), vec3f(60000.0)), 1.0)); return; }
  let g = readPx(c); let D = textureLoad(diffT, c, 0); let V = normalize(F.camPos - g.p); var N = g.n; let fol = g.cls == CLASS_FOLIAGE; if (fol && dot(N, V) < 0.0) { N = N - 2.0 * dot(N, V) * V; } let nv = max(dot(N, V), 0.02); let Lk = F.keyDir; let nl = dot(N, Lk); let H = normalize(V + Lk); let f0 = mix(vec3f(select(0.04, 0.03, fol)), g.alb, g.metal); let sk = 1.0 - g.cut; let a = max(g.rough * g.rough, 0.002); let key = F.keyColor * D.a;
  let eb = envBRDF(f0, g.rough, nv) * sk; let kd = g.alb * (1.0 - g.metal) * (1.0 - eb); var ao = g.ao; let aoc = ao / (ao + (1.0 - ao) * vec3f(1.0 - 0.8 * g.alb)); // multi-bounce AO
  var o = kd * D.rgb * aoc;
  if (fol) { let t = g.trans; let wrap = sat((nl + 0.25) / 1.25); let back = sat(-nl * 0.8 + 0.2); let fwd = pow(sat(dot(-V, Lk)), 6.0); let tc = g.alb * vec3f(1.25, 1.25, 0.55); o += kd * key * wrap / PI + tc * key * t * (back * 0.75 + fwd * 0.9 * (0.4 + 0.6 * back)) / PI; o += tc * D.rgb * t * 0.6 * ao; if (nl > 0.0) { let nh = sat(dot(N, H)); o += key * nl * D_GGX(nh, max(a, 0.09)) * V_Smith(nv, nl, max(a, 0.09)) * F_Schlick(f0, sat(dot(V, H))) * 0.22; } o += eb * D.rgb * ao * 0.2; }
  else { if (nl > 0.0) { let nh = sat(dot(N, H)); let aa = max(a, 0.006); let sp = D_GGX(nh, aa) * V_Smith(nv, nl, aa) * F_Schlick(f0, sat(dot(V, H))); let ems = 1.0 + f0 * (1.0 / max(0.2, envBRDF(vec3f(1.0), g.rough, nv).x) - 1.0); o += key * nl * mix(1.0, ao, 0.4) * (kd / PI + min(sp * ems * sk, vec3f(200.0))); }
    let R = reflect(-V, N); var S = D.rgb; if (g.cls != CLASS_FAR && g.z < 90.0) { S = min(probeDiffuse(g.p, g.geo, R), D.rgb * 3.0 + 1e-4); } let so = sat(pow(nv + ao, exp2(-16.0 * g.rough - 1.0)) - 1.0 + ao); let r = textureLoad(reflT, c, 0); if (r.a > 0.0) { var rs = r.rgb; let k = smoothstep(0.02, 0.2, g.rough); if (k > 0.0) { var w = 1.0; let rad = i32(1.0 + 3.0 * k); for (var i = 0; i < 8; i++) { let q = c + vec2i(vec2f(cos(f32(i) * 0.785 + 0.3), sin(f32(i) * 0.785 + 0.3)) * f32(rad) * (1.0 + f32(i & 1))); let t = textureLoad(reflT, clamp(q, vec2i(0), vec2i(F.renderSize) - 1), 0); if (t.a > 0.0) { rs += t.rgb * k; w += k; } } rs /= w; } S = mix(rs, S, smoothstep(0.3, 0.42, g.rough)); }
    o += eb * S * so; }
  o += g.alb * g.emis; textureStore(outH, c, vec4f(min(o, vec3f(60000.0)), 1.0)); }`;
export class Light {
  constructor({ gpu, scene }) {
    this.gpu = gpu; this.scene = scene; const C = GPUShaderStage.COMPUTE, V3 = '3d', d = gpu.device; const N3 = 64 ** 3; this.probeBuf = gpu.storage('probes', N3 * 4 * 4 * 16); this.changes = [];
    this.pu = [0, 1, 2, 3].map(i => gpu.uniform('probeU' + i, 80)); this.sub = [24, 48, 64, 64]; this.rays = [12, 12, 12, 12];
    this.ptex = [0, 1, 2, 3].map(c => [0, 1, 2, 3].map(k => { const t = gpu.tex(`pr${c}${k}`, 'rgba16float', 64, 64, { d: 64, dim: V3 }); scene.set(`pr${c}${k}`, t); return t; }));
    this.pList = gpu.storage('probeList', 262144 * 4 * 2); this.pArgs = gpu.buffer('probeArgs', 32, GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_SRC); this.pCnt = gpu.storage('probeCnt', 32); const sl = gpu.layout('probeSel', [{ rw: 1 }, { uniform: 1 }, { rw: 1 }, { rw: 1 }], C), pl = gpu.layout('probe', [{ rw: 1 }, { uniform: 1 }, { read: 1 }, { read: 1 }], C), W3 = { storageTex: 'rgba16float', dim: V3 }, cl = gpu.layout('probeCopy', [{ read: 1 }, { uniform: 1 }, W3, W3, W3, W3], C);
    this.pP = gpu.compute('probes', PROBE, [scene.layout, pl]); this.cP = gpu.compute('probeCopy', PROBE_COPY, [cl]); this.sP = gpu.compute('probeSelect', PROBE_SELECT, [scene.layout, sl]); this.sG = this.pu.map(u => gpu.group('probeSel', sl, [this.probeBuf, u, this.pList, this.pArgs])); this.pG = gpu.group('probe', pl, [this.probeBuf, this.pu[0], this.pList, this.pCnt]); this.cG = this.pu.map((u, c) => gpu.group('probeCopy', cl, [this.probeBuf, u, ...this.ptex[c]]));
    const T = { tex: 'float' }, UF = { tex: 'uint' }, W = { storageTex: 'rgba16float' }, G = [{ tex: 'depth' }, T, T, { tex: 'uint' }, T];
    this.tL = gpu.layout('trace', [...G, T, W, { storageTex: 'r32uint' }], C); this.tP = gpu.compute('trace', TRACE, [scene.layout, this.tL]);
    this.mL = gpu.layout('temporal', [T, UF, UF, T, T, T, W, W, W], C); this.mP = gpu.compute('temporal', TEMPORAL, [scene.layout, this.mL]);
    this.aL = gpu.layout('atrous', [T, UF, T, T, W, { uniform: 1 }], C); this.aP = gpu.compute('atrous', ATROUS, [scene.layout, this.aL]); this.su = [1, 2, 4, 8, 16].map(s => gpu.uniform('step' + s, 16, new Float32Array([s, 0, 0, 0])));
    this.rL = gpu.layout('reflect', [...G, T, T, UF, W], C); this.rP = gpu.compute('reflect', REFLECT, [scene.layout, this.rL]);
    this.vL = gpu.layout('resolve', [...G, T, T, W], C); this.vP = gpu.compute('resolve', RESOLVE, [scene.layout, this.vL]); this.iters = 4; this.f = 0;
  }
  resize(w, h, T) { const g = this.gpu, t = (n, f = 'rgba16float') => g.tex(n, f, w, h); for (const x of this.own || []) x.destroy(); this.w = w; this.h = h; const o = this.t = { diff: t('diff'), geo: [t('geo0', 'r32uint'), t('geo1', 'r32uint')], hist: [t('hist0'), t('hist1')], mom: [t('mom0'), t('mom1')], sig: t('sig'), a: t('atA'), b: t('atB'), refl: [t('refl0'), t('refl1')] }; this.own = Object.values(o).flat(); this.T = T;
    const gb = [T.depth, T.gb0, T.gb1, T.gb2, T.velocity]; this.G = [0, 1].map(i => { const p = 1 - i; const at = []; let src = o.hist[i]; for (let k = 0; k < 5; k++) { const dst = k % 2 ? o.b : o.a; at.push(g.group('atrous', this.aL, [src, o.geo[i], T.gb1, o.sig, dst, this.su[k]])); src = dst; }
      return { trace: g.group('trace', this.tL, [...gb, T.opaque[p], o.diff, o.geo[i]]), temp: g.group('temporal', this.mL, [o.diff, o.geo[i], o.geo[p], o.hist[p], o.mom[p], T.velocity, o.hist[i], o.mom[i], o.sig]), at, refl: g.group('reflect', this.rL, [...gb, T.opaque[p], o.refl[p], o.geo[p], o.refl[i]]), res: [o.a, o.b].map(x => g.group('resolve', this.vL, [...gb, x, o.refl[i], T.opaque[i]])) }; }); }
  changed(x, y, z, r = 14, n = 40) { this.changes.unshift({ x, y, z, r, n }); this.changes.length = Math.min(4, this.changes.length); }
  // forget every stored probe at once (day turned into night in one step)
  clear() { const g = this.gpu; for (let c = 0; c < 4; c++) { const u = new Uint32Array(20); u[0] = c; u[1] = 1; u[3] = this.rays[c]; g.queue.writeBuffer(this.pu[c], 0, u); } const enc = g.device.createCommandEncoder(); enc.clearBuffer(this.probeBuf); const p = enc.beginComputePass({ label: 'probeClear' }); p.setPipeline(this.cP); for (let c = 0; c < 4; c++) { p.setBindGroup(0, this.cG[c]); this.disp(p, 4096); } p.end(); g.queue.submit([enc.finish()]); }
  probes(enc, origin, boost = 1) { const f = this.f, q = this.gpu.queue; const ch = new Float32Array(16); this.changes = this.changes.filter(c => c.n-- > 0); this.changes.forEach((c, i) => ch.set([c.x - origin[0], c.y, c.z - origin[2], c.r], i * 4)); const n = [];
    for (let c = 0; c < 4; c++) { const sub = Math.max(1, Math.round(this.sub[c] / boost)), b = new ArrayBuffer(80), u = new Uint32Array(b); u[0] = c; u[1] = sub; u[2] = (f * 5) % sub; if (sub % 5 === 0) u[2] = f % sub; u[3] = this.rays[c] | Math.min(1e6, Math.round((this.fade || 0) * 1e6)) << 8; new Float32Array(b).set(ch, 4); q.writeBuffer(this.pu[c], 0, b); n.push(Math.ceil(262144 / sub / 64)); }
    q.writeBuffer(this.pArgs, 0, new Uint32Array([0, 1, 1, 0])); let p = enc.beginComputePass({ label: 'probeSelect', timestampWrites: this.gpu.timers.span('probes') }); p.setPipeline(this.sP); p.setBindGroup(0, this.scene.group); for (let c = 0; c < 4; c++) { p.setBindGroup(1, this.sG[c]); this.disp(p, n[c]); } p.end(); enc.copyBufferToBuffer(this.pArgs, 0, this.pCnt, 0, 16);
    p = enc.beginComputePass({ label: 'probes', timestampWrites: this.gpu.timers.span('probes') }); p.setPipeline(this.pP); p.setBindGroup(0, this.scene.group); p.setBindGroup(1, this.pG); p.dispatchWorkgroupsIndirect(this.pArgs, 0); p.end();
    p = enc.beginComputePass({ label: 'probeCopy', timestampWrites: this.gpu.timers.span('probes') }); p.setPipeline(this.cP); for (let c = 0; c < 4; c++) { p.setBindGroup(0, this.cG[c]); this.disp(p, n[c]); } p.end(); }
  disp(p, n) { if (n <= 1023) p.dispatchWorkgroups(n); else p.dispatchWorkgroups(1023, Math.ceil(n / 1023)); }
  run(enc) { const G = this.G[this.f & 1], X = Math.ceil(this.w / 8), Y = Math.ceil(this.h / 8), T = this.gpu.timers; const pass = (name, P, g) => { const p = enc.beginComputePass({ label: name, timestampWrites: T.span(name) }); p.setPipeline(P); p.setBindGroup(0, this.scene.group); p.setBindGroup(1, g); p.dispatchWorkgroups(X, Y); p.end(); };
    pass('trace', this.tP, G.trace); pass('denoise', this.mP, G.temp); for (let i = 0; i < this.iters; i++) pass('denoise', this.aP, G.at[i]); pass('reflect', this.rP, G.refl); pass('resolve', this.vP, G.res[(this.iters - 1) % 2]); }
}
