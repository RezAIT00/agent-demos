// Group 0 bindings + shared WGSL. OWNER: lead. Every pipeline that wants scene data uses scene.layout as group 0 and prepends COMMON_WGSL.
import { FRAME_WGSL } from './frame.js';
import { SKY_WGSL } from '../sky/sky.wgsl.js';
import { FAR_WGSL } from '../world/far.wgsl.js';
export const COMMON_WGSL = /* wgsl */`
${FRAME_WGSL}
struct BlockInfo { albedo: vec3f, rough: f32, emission: vec3f, density: f32, layerTop: u32, layerSide: u32, layerBottom: u32, flags: u32, texScale: f32, dispAmp: f32, bevel: f32, metal: f32, ore: vec4f };
struct Light { pos: vec3f, radius: f32, color: vec3f, kind: f32 }; // render space; color = luminous intensity in hn*m2 (E = color / d2)
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var voxTex: texture_3d<u32>;     // 512x256x512 r8uint block ids, toroidal in x,z (world coord & 511)
@group(0) @binding(2) var voxL1: texture_3d<u32>;      // 128x64x128 r8uint: 0 = 4^3 brick holds only air
@group(0) @binding(3) var voxL2: texture_3d<u32>;      // 32x16x32 r8uint: 0 = 16^3 brick holds only air
@group(0) @binding(4) var<storage, read> blocks: array<BlockInfo>;
@group(0) @binding(5) var noiseTex: texture_2d<f32>;   // 128x128 rgba8unorm blue noise
@group(0) @binding(6) var sampLin: sampler;            // clamp, trilinear
@group(0) @binding(7) var sampRep: sampler;            // repeat, trilinear, anisotropic 8
@group(0) @binding(8) var sampNear: sampler;           // clamp, nearest (non-filtering use through textureSampleLevel is fine)
@group(0) @binding(9) var matAlbedo: texture_2d_array<f32>;  // rgba8unorm-srgb: rgb albedo, a = height 0..1 (linear)
@group(0) @binding(10) var matNormal: texture_2d_array<f32>; // rgba8unorm: r,g = tangent normal xy (OpenGL, +y up in texture), b = roughness, a = AO
@group(0) @binding(11) var skyViewTex: texture_2d<f32>;
@group(0) @binding(12) var transmittanceTex: texture_2d<f32>;
@group(0) @binding(13) var cloudShadowTex: texture_2d<f32>;  // r = sun transmittance through clouds
@group(0) @binding(14) var farHeightTex: texture_2d_array<f32>;
@group(0) @binding(15) var farColorTex: texture_2d_array<f32>;
@group(0) @binding(16) var foliageShadowTex: texture_depth_2d_array;
@group(0) @binding(17) var sampCmp: sampler_comparison;
@group(0) @binding(18) var<storage, read> lights: array<Light>;
@group(0) @binding(19) var<storage, read> skySH: array<vec4f>;      // [0] = mean sky radiance over the sphere, [1..3] = first moments x,y,z (rgb)
@group(0) @binding(20) var<storage, read> exposureBuf: array<f32>;  // [0] exposure multiplier for hn values, [1] average luminance
@group(0) @binding(21) var pr00: texture_3d<f32>; @group(0) @binding(22) var pr01: texture_3d<f32>; @group(0) @binding(23) var pr02: texture_3d<f32>; @group(0) @binding(24) var pr03: texture_3d<f32>;
@group(0) @binding(25) var pr10: texture_3d<f32>; @group(0) @binding(26) var pr11: texture_3d<f32>; @group(0) @binding(27) var pr12: texture_3d<f32>; @group(0) @binding(28) var pr13: texture_3d<f32>;
@group(0) @binding(29) var pr20: texture_3d<f32>; @group(0) @binding(30) var pr21: texture_3d<f32>; @group(0) @binding(31) var pr22: texture_3d<f32>; @group(0) @binding(32) var pr23: texture_3d<f32>;
@group(0) @binding(33) var pr30: texture_3d<f32>; @group(0) @binding(34) var pr31: texture_3d<f32>; @group(0) @binding(35) var pr32: texture_3d<f32>; @group(0) @binding(36) var pr33: texture_3d<f32>;

const PI = 3.14159265359;
const FLAG_SOLID = 1u; const FLAG_LEAF = 2u; const FLAG_TRANSLUCENT = 4u; const FLAG_SPECIAL = 8u; const FLAG_EMISSIVE = 16u; const FLAG_TURF = 32u; const FLAG_METAL = 64u; const FLAG_FLUID = 128u; const FLAG_ORE = 256u;
fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn octEncode(n: vec3f) -> vec2f { let a = n / (abs(n.x) + abs(n.y) + abs(n.z)); if (a.z >= 0.0) { return a.xy; } return (1.0 - abs(a.yx)) * select(vec2f(-1.0), vec2f(1.0), a.xy >= vec2f(0.0)); }
fn octDecode(e: vec2f) -> vec3f { var n = vec3f(e, 1.0 - abs(e.x) - abs(e.y)); let t = max(-n.z, 0.0); n.x += select(t, -t, n.x >= 0.0); n.y += select(t, -t, n.y >= 0.0); return normalize(n); }
fn hashu(x: u32) -> u32 { var h = x * 747796405u + 2891336453u; h = ((h >> ((h >> 28u) + 4u)) ^ h) * 277803737u; return (h >> 22u) ^ h; }
fn hash3i(p: vec3i) -> u32 { return hashu(u32(p.x) ^ hashu(u32(p.y) ^ hashu(u32(p.z)))); }
fn hash2i(p: vec2i) -> u32 { return hashu(u32(p.x) ^ hashu(u32(p.y))); }
fn h01(h: u32) -> f32 { return f32(h & 0xffffffu) / 16777216.0; }
fn rnd4(h: u32) -> vec4f { let a = hashu(h); let b = hashu(a); let c = hashu(b); return vec4f(h01(h), h01(a), h01(b), h01(c)); }
// value noise in world space (pass rs + F.originWrap); periodic every 4096 m
fn vnoise3(p: vec3f) -> f32 { let i = vec3i(floor(p)); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let a = mix(mix(mix(h01(hash3i(i)), h01(hash3i(i + vec3i(1,0,0))), u.x), mix(h01(hash3i(i + vec3i(0,1,0))), h01(hash3i(i + vec3i(1,1,0))), u.x), u.y), mix(mix(h01(hash3i(i + vec3i(0,0,1))), h01(hash3i(i + vec3i(1,0,1))), u.x), mix(h01(hash3i(i + vec3i(0,1,1))), h01(hash3i(i + vec3i(1,1,1))), u.x), u.y), u.z); return a; }
fn vnoise2(p: vec2f) -> f32 { let i = vec2i(floor(p)); let f = fract(p); let u = f * f * (3.0 - 2.0 * f); return mix(mix(h01(hash2i(i)), h01(hash2i(i + vec2i(1,0))), u.x), mix(h01(hash2i(i + vec2i(0,1))), h01(hash2i(i + vec2i(1,1))), u.x), u.y); }
fn fbm3(p0: vec3f, oct: i32) -> f32 { var p = p0; var a = 0.5; var s = 0.0; var w = 0.0; for (var i = 0; i < oct; i++) { s += a * vnoise3(p); w += a; p = p * 2.03 + 17.1; a *= 0.5; } return s / w; }
// animated blue noise, 4 independent channels in 0..1. dim selects a decorrelated set
fn blueNoise(px: vec2u, dim: u32) -> vec4f { let o = vec2u(dim * 37u, dim * 59u); let v = textureLoad(noiseTex, (px + o) & vec2u(127u), 0); return fract(v + f32((F.frame + F.accum * 7u) & 1023u) * vec4f(0.61803398875, 0.75487766625, 0.56984029099, 0.8191725134) + f32(dim) * 0.324717957); }
fn basis(n: vec3f) -> mat3x3f { let s = select(-1.0, 1.0, n.z >= 0.0); let a = -1.0 / (s + n.z); let b = n.x * n.y * a; return mat3x3f(vec3f(1.0 + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n); }
fn cosineDir(n: vec3f, u: vec2f) -> vec3f { let r = sqrt(u.x); let p = 2.0 * PI * u.y; return normalize(basis(n) * vec3f(r * cos(p), r * sin(p), sqrt(max(0.0, 1.0 - u.x)))); }
fn coneDir(d: vec3f, ang: f32, u: vec2f) -> vec3f { let r = sqrt(u.x) * tan(ang); let p = 2.0 * PI * u.y; return normalize(basis(d) * vec3f(r * cos(p), r * sin(p), 1.0)); }
fn rsFromDepth(uv: vec2f, depth: f32) -> vec3f { let h = F.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth, 1.0); return h.xyz / h.w; }
fn linearDepth(depth: f32) -> f32 { return F.near / max(depth, 1e-9); } // distance along camForward
fn viewDir(uv: vec2f) -> vec3f { let t = tan(F.fovY * 0.5); return normalize(F.camForward + F.camRight * ((uv.x * 2.0 - 1.0) * t * F.aspect) + F.camUp * ((1.0 - uv.y * 2.0) * t)); }
// ---- BRDF
fn D_GGX(nh: f32, a: f32) -> f32 { let a2 = a * a; let d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
fn V_Smith(nv: f32, nl: f32, a: f32) -> f32 { let a2 = a * a; return 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-6); }
fn F_Schlick(f0: vec3f, vh: f32) -> vec3f { return f0 + (1.0 - f0) * pow(1.0 - vh, 5.0); }
fn envBRDF(f0: vec3f, rough: f32, nv: f32) -> vec3f { let c0 = vec4f(-1.0, -0.0275, -0.572, 0.022); let c1 = vec4f(1.0, 0.0425, 1.04, -0.04); let r = rough * c0 + c1; let a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; let ab = vec2f(-1.04, 1.04) * a004 + r.zw; let e = f0 * ab.x + ab.y; let ems = 1.0 - (ab.x + ab.y); return e * (1.0 + f0 * ems / max(1e-3, ab.x + ab.y)); }
// ---- voxels (p = integer block position in render space)
fn voxelAt(p: vec3i) -> u32 { let w = p + F.origin; if (w.y < 0) { return 59u; } if (w.y > 255) { return 0u; } return textureLoad(voxTex, vec3i(w.x & 511, w.y, w.z & 511), 0).r; }
fn blockFlags(id: u32) -> u32 { return blocks[id].flags; }
fn isSolid(p: vec3i) -> bool { return (blocks[voxelAt(p)].flags & FLAG_SOLID) != 0u; }
struct Hit { t: f32, id: u32, face: u32, pos: vec3f, vox: vec3i }; // id 0 = miss; face: 0 +x 1 -x 2 +y 3 -y 4 +z 5 -z
fn faceNormal(f: u32) -> vec3f { let s = select(-1.0, 1.0, (f & 1u) == 0u); let a = f >> 1u; return vec3f(select(0.0, s, a == 0u), select(0.0, s, a == 1u), select(0.0, s, a == 2u)); }
// Walks the volume. mask: block flags that stop the ray. Leaves are porous: they stop it with probability 1-exp(-density*len) using rng (pass <0 to ignore leaves).
fn trace(ro: vec3f, rd0: vec3f, tMax: f32, mask: u32, rng: f32) -> Hit {
  var h: Hit; h.t = tMax; h.id = 0u; h.face = 2u;
  let rd = select(rd0, vec3f(1e-6), abs(rd0) < vec3f(1e-6)); let inv = 1.0 / rd; let pos = rd > vec3f(0.0);
  let bmin = F.voxMin; let bmax = F.voxMax;
  let ta = (bmin - ro) * inv; let tb = (bmax - ro) * inv; let tn = min(ta, tb); let tf = max(ta, tb);
  var t = max(0.0, max(tn.x, max(tn.y, tn.z))); let tEnd = min(tMax, min(tf.x, min(tf.y, tf.z)));
  if (t >= tEnd) { h.pos = ro + rd * tMax; return h; }
  var optical = 0.0; let limit = -log(max(1e-4, 1.0 - max(rng, 0.0)));
  var p = vec3i(floor(ro + rd * (t + 1e-4))); var axis = 1u; if (t > 0.0) { if (tn.x == t) { axis = 0u; } else if (tn.z == t) { axis = 2u; } }
  for (var i = 0; i < 384; i++) {
    let w = p + F.origin; if (w.y > 255 && pos.y) { break; } if (w.y < 0) { h.t = t; h.id = 59u; h.face = 2u; h.vox = p; h.pos = ro + rd * t; return h; }
    let m = vec3i(w.x & 511, clamp(w.y, 0, 255), w.z & 511); var s = 1i;
    if (textureLoad(voxL2, m >> vec3u(4u), 0).r == 0u) { s = 16; } else if (textureLoad(voxL1, m >> vec3u(2u), 0).r == 0u) { s = 4; }
    let cmin = ((w / s) * s) - select(vec3i(0), vec3i(s), (w < vec3i(0)) & ((w % s) != vec3i(0))) - F.origin;
    let tx = (vec3f(cmin) + select(vec3f(0.0), vec3f(f32(s)), pos) - ro) * inv; let tExit = min(tx.x, min(tx.y, tx.z));
    if (s == 1) { let id = textureLoad(voxTex, m, 0).r; if (id != 0u) { let fl = blocks[id].flags;
      if ((fl & mask & ~FLAG_LEAF) != 0u) { h.t = t; h.id = id; h.vox = p; h.pos = ro + rd * t; h.face = axis * 2u + select(0u, 1u, pos[axis]); return h; }
      if ((fl & FLAG_LEAF) != 0u && rng >= 0.0) { let len = max(0.0, min(tExit, tEnd) - t); let od = blocks[id].density * len; if (optical + od > limit) { h.t = t + (limit - optical) / blocks[id].density; h.id = id; h.vox = p; h.pos = ro + rd * h.t; h.face = axis * 2u + select(0u, 1u, pos[axis]); return h; } optical += od; } } }
    if (tExit >= tEnd) { break; }
    var np = vec3i(floor(ro + rd * tExit)); np = clamp(np, cmin, cmin + s - 1);
    if (tx.x <= tx.y && tx.x <= tx.z) { axis = 0u; np.x = select(cmin.x - 1, cmin.x + s, pos.x); } else if (tx.y <= tx.z) { axis = 1u; np.y = select(cmin.y - 1, cmin.y + s, pos.y); } else { axis = 2u; np.z = select(cmin.z - 1, cmin.z + s, pos.z); }
    p = np; t = max(t, tExit);
  }
  h.t = tMax; h.pos = ro + rd * tMax; return h; }
// ---- irradiance probes: SH L1, 4 cascades of 64^3 (1, 2, 4, 8 m). Returns E/PI: outgoing radiance of a white diffuse surface.
fn shEval(a: vec3f, x: vec3f, y: vec3f, z: vec3f, n: vec3f) -> vec3f { var r: vec3f; for (var i = 0; i < 3; i++) { let R0 = max(a[i], 1e-7); let R1 = vec3f(x[i], y[i], z[i]); let l = min(length(R1), R0 * 0.98); let q = 0.5 * (1.0 + dot(R1, n) / max(length(R1), 1e-9)); let p = 1.0 + 2.0 * l / R0; let k = (1.0 - l / R0) / (1.0 + l / R0); r[i] = R0 * (k + (1.0 - k) * (p + 1.0) * pow(sat(q), p)); } return r; }
struct SH4 { a: vec4f, x: vec3f, y: vec3f, z: vec3f };
fn probeCascade(p: vec3f) -> u32 { let d = abs(p - F.camPos); let m = max(d.x, max(d.y, d.z)); if (m < 28.0) { return 0u; } if (m < 58.0) { return 1u; } if (m < 118.0) { return 2u; } return 3u; }
fn probeFetch(p: vec3f, c: u32) -> SH4 { let uvw = (p + F.originWrap) / (64.0 * f32(1u << c)); var s: SH4;
  if (c == 0u) { s.a = textureSampleLevel(pr00, sampRep, uvw, 0.0); s.x = textureSampleLevel(pr01, sampRep, uvw, 0.0).rgb; s.y = textureSampleLevel(pr02, sampRep, uvw, 0.0).rgb; s.z = textureSampleLevel(pr03, sampRep, uvw, 0.0).rgb; }
  else if (c == 1u) { s.a = textureSampleLevel(pr10, sampRep, uvw, 0.0); s.x = textureSampleLevel(pr11, sampRep, uvw, 0.0).rgb; s.y = textureSampleLevel(pr12, sampRep, uvw, 0.0).rgb; s.z = textureSampleLevel(pr13, sampRep, uvw, 0.0).rgb; }
  else if (c == 2u) { s.a = textureSampleLevel(pr20, sampRep, uvw, 0.0); s.x = textureSampleLevel(pr21, sampRep, uvw, 0.0).rgb; s.y = textureSampleLevel(pr22, sampRep, uvw, 0.0).rgb; s.z = textureSampleLevel(pr23, sampRep, uvw, 0.0).rgb; }
  else { s.a = textureSampleLevel(pr30, sampRep, uvw, 0.0); s.x = textureSampleLevel(pr31, sampRep, uvw, 0.0).rgb; s.y = textureSampleLevel(pr32, sampRep, uvw, 0.0).rgb; s.z = textureSampleLevel(pr33, sampRep, uvw, 0.0).rgb; }
  let w = 1.0 / max(s.a.w, 1e-3); s.a = vec4f(s.a.rgb * w, s.a.w); s.x *= w; s.y *= w; s.z *= w; return s; }
fn skySHEval(n: vec3f) -> vec3f { return shEval(skySH[0].rgb, skySH[1].rgb, skySH[2].rgb, skySH[3].rgb, n); }
// diffuse GI at a surface point: geoN = geometric normal (offsets the lookup in front of the surface), n = shading normal
fn probeDiffuse(p: vec3f, geoN: vec3f, n: vec3f) -> vec3f { if (any(p < F.voxMin + 4.0) || any(p > F.voxMax - 4.0)) { return skySHEval(n); }
  let c = probeCascade(p); let sp = f32(1u << c); let s = probeFetch(p + geoN * (0.5 * sp), c); if (s.a.w < 0.004) { let s2 = probeFetch(p + geoN * sp, min(c + 1u, 3u)); if (s2.a.w < 0.004) { return vec3f(0.0); } return shEval(s2.a.rgb, s2.x, s2.y, s2.z, n); } return shEval(s.a.rgb, s.x, s.y, s.z, n); }
// mean radiance arriving at a point in the air (fog, particles); returns average radiance over the sphere
fn probeAmbient(p: vec3f) -> vec3f { if (any(p < F.voxMin + 4.0) || any(p > F.voxMax - 4.0)) { return skySH[0].rgb; } let s = probeFetch(p, probeCascade(p)); return s.a.rgb * sat(s.a.w * 4.0); }
${FAR_WGSL}
${SKY_WGSL}
// ---- key light (sun or moon) visibility. One ray in the light's cone. u = 2 random numbers for the cone, u3 for leaves
fn cloudShadow(p: vec3f) -> f32 { let hgt = 1500.0; let q = p + F.keyDir * ((hgt - p.y) / max(F.keyDir.y, 0.06)); let uv = (q.xz - F.camPos.xz) / F.cloudShadowScale + 0.5; let e = max(abs(uv.x - 0.5), abs(uv.y - 0.5)); return mix(textureSampleLevel(cloudShadowTex, sampLin, uv, 0.0).r, 1.0 - 0.6 * F.cloudCover, smoothstep(0.4, 0.5, e)); }
// keyVisibility: hard geometry (voxels + far terrain). withLeaves: treat leaf blocks as porous volumes (use for points outside the foliage shadow map, for GI and fog)
fn keyVisibility(p: vec3f, u: vec3f, withLeaves: bool) -> f32 { if (F.keyDir.y < -0.05) { return 0.0; } let d = coneDir(F.keyDir, F.keyAngle, u.xy); let h = trace(p, d, 600.0, FLAG_SOLID, select(-1.0, u.z, withLeaves)); if (h.id != 0u) { return 0.0; } return farShadow(p, d) * cloudShadow(p); }
// foliage shadow map lookup (leaves, grass, creatures). 1 = lit. px used for noise. Returns 1 outside its range
fn foliageShadow(p: vec3f, px: vec2u) -> f32 { let r = length(p - F.camPos); var c = 0u; if (r > F.shadowRange0 * 0.92) { c = 1u; } if (r > F.shadowRange1 * 0.96) { return 1.0; }
  let vp = select2m(c); let q = vp * vec4f(p, 1.0); let uv = q.xy * vec2f(0.5, -0.5) + 0.5; if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return 1.0; }
  let range = select(F.shadowRange0, F.shadowRange1, c == 1u); let depthSpan = 400.0; let sz = vec2f(textureDimensions(foliageShadowTex).xy); let bn = blueNoise(px, 11u); let bias = 0.02 + 0.05 * f32(c);
  var blk = 0.0; var nb = 0.0; let ang0 = bn.x * 6.2831853; // blocker search
  for (var i = 0; i < 4; i++) { let a = ang0 + f32(i) * 2.39996; let rr = sqrt((f32(i) + bn.y) / 4.0) * 0.12 / range; let d = textureLoad(foliageShadowTex, vec2i(clamp(uv + vec2f(cos(a), sin(a)) * rr * 0.5, vec2f(0.0), vec2f(0.9999)) * sz), c, 0); if (d < q.z - bias / depthSpan) { blk += q.z - d; nb += 1.0; } }
  let pen = select(0.0, blk / max(nb, 1.0) * depthSpan * tan(F.keyAngle) , nb > 0.0) + 0.006; var s = 0.0;
  for (var i = 0; i < 4; i++) { let a = ang0 + 1.3 + f32(i) * 2.39996; let rr = sqrt((f32(i) + bn.z) / 4.0) * pen / range; s += textureSampleCompareLevel(foliageShadowTex, sampCmp, uv + vec2f(cos(a), sin(a)) * rr * 0.5, c, q.z - bias / depthSpan); } return s * 0.25; }
fn select2m(c: u32) -> mat4x4f { if (c == 0u) { return F.shadowVP0; } return F.shadowVP1; }
`;
