// ---------------------------------------------------------------- resolve, bloom, tone map, lettering, YUV
struct P {
  res: vec4f,        // width, height, exposure, frame index
  bloom: vec4f,      // bloom, veil, grain, vignette
  glare0: vec4f,     // x px, y px, intensity, spike length (px)
  glare1: vec4f,
  gcol0: vec4f,
  gcol1: vec4f,
  grade: vec4f,      // saturation, contrast, splat gain, accum gain
  pad: vec4f,
}
@group(0) @binding(0) var<uniform> pu: P;
@group(0) @binding(1) var<storage, read> accum: array<vec4f>;
@group(0) @binding(2) var<storage, read> sbuf: array<u32>;
@group(0) @binding(3) var outHdr: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn resolve(@builtin(global_invocation_id) id: vec3u) {
  let W = u32(pu.res.x); let H = u32(pu.res.y);
  if (id.x >= W || id.y >= H) { return; }
  let i = id.y * W + id.x;
  var c = accum[i].rgb * pu.grade.w + vec3f(f32(sbuf[i * 3u]), f32(sbuf[i * 3u + 1u]), f32(sbuf[i * 3u + 2u])) * (pu.grade.z / 4096.0);
  c = max(c * pu.res.z, vec3f(0.0));
  c = min(c, vec3f(900.0));
  textureStore(outHdr, id.xy, vec4f(c, 1.0));
}

@group(0) @binding(4) var tSrc: texture_2d<f32>;
@group(0) @binding(5) var outMip: texture_storage_2d<rgba16float, write>;
@group(0) @binding(6) var sLin: sampler;
@group(0) @binding(7) var tAdd: texture_2d<f32>;

@compute @workgroup_size(8, 8)
fn down(@builtin(global_invocation_id) id: vec3u) {
  let d = textureDimensions(outMip);
  if (id.x >= d.x || id.y >= d.y) { return; }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(d);
  let t = 1.0 / vec2f(textureDimensions(tSrc));
  var c = vec3f(0.0);
  var w = 0.0;
  var offs = array<vec3f, 9>(vec3f(0, 0, 4), vec3f(-1, -1, 2), vec3f(1, -1, 2), vec3f(-1, 1, 2), vec3f(1, 1, 2), vec3f(-2, 0, 1), vec3f(2, 0, 1), vec3f(0, -2, 1), vec3f(0, 2, 1));
  for (var i = 0; i < 9; i++) {
    let s = textureSampleLevel(tSrc, sLin, uv + offs[i].xy * t, 0.0).rgb;
    // soft firefly weighting keeps single bright points from flickering
    let k = offs[i].z / (1.0 + dot(s, vec3f(0.02)));
    c += s * k; w += k;
  }
  textureStore(outMip, id.xy, vec4f(c / w, 1.0));
}
@compute @workgroup_size(8, 8)
fn up(@builtin(global_invocation_id) id: vec3u) {
  let d = textureDimensions(outMip);
  if (id.x >= d.x || id.y >= d.y) { return; }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(d);
  let t = 1.0 / vec2f(textureDimensions(tSrc));
  var c = vec3f(0.0);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let k = (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))) / 16.0;
    c += textureSampleLevel(tSrc, sLin, uv + vec2f(f32(x), f32(y)) * t * 1.2, 0.0).rgb * k;
  }}
  let base = textureSampleLevel(tAdd, sLin, uv, 0.0).rgb;
  textureStore(outMip, id.xy, vec4f(base + c * 0.82, 1.0));
}

@group(0) @binding(8) var tHdr: texture_2d<f32>;
@group(0) @binding(9) var tBloom: texture_2d<f32>;
@group(0) @binding(10) var tWide: texture_2d<f32>;
@group(0) @binding(11) var outLdr: texture_storage_2d<rgba8unorm, write>;

fn aces(x: vec3f) -> vec3f {
  let a = mat3x3f(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  let b = mat3x3f(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  var v = a * x;
  let n = v * (v + 0.0245786) - 0.000090537;
  let d = v * (0.983729 * v + 0.4329510) + 0.238081;
  v = b * (n / d);
  return clamp(v, vec3f(0.0), vec3f(1.0));
}
fn srgb(c: vec3f) -> vec3f { return select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c < vec3f(0.0031308)); }
fn hashf(p: vec3u) -> f32 {
  var v = p.x * 1664525u + p.y * 1013904223u + p.z * 374761393u;
  v ^= v >> 15u; v *= 2246822519u; v ^= v >> 13u; v *= 3266489917u; v ^= v >> 16u;
  return f32(v) / 4294967295.0;
}
fn glareAt(px: vec2f, g: vec4f, col: vec3f) -> vec3f {
  if (g.z <= 0.0) { return vec3f(0.0); }
  let d = px - g.xy;
  let r = length(d);
  let core = exp(-r * r / 28.0) * 9.0 + 1.0 / (1.0 + r * r / 90.0) * 0.55 + 0.045 / (1.0 + r / 60.0);
  // six diffraction spikes and one long anamorphic streak
  var sp = 0.0;
  for (var k = 0; k < 3; k++) {
    let a = 0.2618 + f32(k) * 1.0472;
    let dir = vec2f(cos(a), sin(a));
    let along = abs(dot(d, dir)); let across = abs(dot(d, vec2f(-dir.y, dir.x)));
    sp += exp(-across * across / (1.5 + along * 0.012)) * exp(-along / max(1.0, g.w * 0.7)) * 0.3;
  }
  sp += exp(-d.y * d.y / 3.0) * exp(-abs(d.x) / max(1.0, g.w * 2.4)) * 0.5;
  return col * (core + sp) * g.z;
}

// a lens and an eye blinded by a source far beyond their range (only while glare1's colour carries a veil in w)
fn needle(a: f32, n: f32, seed: u32) -> f32 {
  let x = a * n;
  let i = u32(floor(x)) % u32(n); let f = fract(x);
  return mix(hashf(vec3u(i, seed, 7u)), hashf(vec3u((i + 1u) % u32(n), seed, 7u)), f * f * (3.0 - 2.0 * f));
}
fn blindGlare(px: vec2f, g: vec4f, col: vec3f, V: f32) -> vec3f {
  let d = px - g.xy;
  let r = length(d);
  let k = pu.res.x / 1920.0;
  // veiling glare: scattered light lifts the whole frame, falling off away from the source; never uniform
  let veil = 7.0 / (1.0 + pow(r / (185.0 * k), 2.0)) + 1.05 / (1.0 + pow(r / (560.0 * k), 2.0)) + 0.055;
  // the fine needles of the ciliary corona
  let a = fract(atan2(d.y, d.x) * 0.159154943 + 1.0);
  let n1 = needle(a, 190.0, 3u); let n2 = needle(a, 71.0, 11u);
  let rays = pow(n1, 7.0) * exp(-r / (300.0 * k)) + pow(n2, 9.0) * exp(-r / (720.0 * k));
  var sum = col * mix(vec3f(1.0), vec3f(0.62, 0.78, 1.0), smoothstep(250.0 * k, 1300.0 * k, r)) * veil * V + mix(col, vec3f(1.0), 0.6) * rays * 3.4 * V * smoothstep(8.0, 60.0, r);
  // reflections between the elements, strung along the line through the middle of the frame
  let axis = pu.res.xy * 0.5 - g.xy;
  let ghostAt = array<f32, 5>(0.55, 1.38, 1.86, 2.34, 2.72);
  let ghostR = array<f32, 5>(22.0, 46.0, 108.0, 30.0, 150.0);
  var ghostTint = array<vec3f, 5>(vec3f(0.5, 1.0, 0.8), vec3f(0.5, 0.7, 1.0), vec3f(0.35, 0.55, 1.0), vec3f(1.0, 0.7, 0.45), vec3f(0.55, 0.40, 1.0));
  for (var i = 0; i < 5; i++) {
    let c = d - axis * ghostAt[i];
    // six-bladed iris
    let ang = atan2(c.y, c.x) + 0.3;
    let hex = length(c) * cos(ang - floor(ang / 1.04719755 + 0.5) * 1.04719755);
    let q = hex / (ghostR[i] * k);
    sum += ghostTint[i] * (smoothstep(1.04, 0.92, q) * (0.35 + 0.65 * smoothstep(0.45, 1.0, q))) * V * select(0.12, 0.20, i == 3 || i == 0);
  }
  return sum;
}

@compute @workgroup_size(8, 8)
fn tonemap(@builtin(global_invocation_id) id: vec3u) {
  let W = u32(pu.res.x); let H = u32(pu.res.y);
  if (id.x >= W || id.y >= H) { return; }
  let uv = (vec2f(id.xy) + 0.5) / pu.res.xy;
  var c = textureLoad(tHdr, vec2i(id.xy), 0).rgb;
  let bl = textureSampleLevel(tBloom, sLin, uv, 0.0).rgb * 0.22;
  let veil = textureSampleLevel(tWide, sLin, uv, 0.0).rgb;
  c = mix(c, bl, pu.bloom.x) + veil * pu.bloom.y;
  c += glareAt(vec2f(id.xy) + 0.5, pu.glare0, pu.gcol0.rgb) + glareAt(vec2f(id.xy) + 0.5, pu.glare1, pu.gcol1.rgb);
  if (pu.gcol1.w > 0.0) { c += blindGlare(vec2f(id.xy) + 0.5, pu.glare1, pu.gcol1.rgb, pu.gcol1.w); }
  let q = (uv - 0.5) * vec2f(1.0, 0.72);
  c *= 1.0 - pu.bloom.w * smoothstep(0.15, 0.75, dot(q, q) * 1.9);
  var o = aces(c * 0.92);
  let l = dot(o, vec3f(0.2126, 0.7152, 0.0722));
  o = clamp(mix(vec3f(l), o, pu.grade.x), vec3f(0.0), vec3f(1.0));
  o = clamp((o - 0.18) * pu.grade.y + 0.18, vec3f(0.0), vec3f(1.0));
  var s = srgb(o);
  let f = u32(pu.res.w);
  let g = hashf(vec3u(id.xy, f)) + hashf(vec3u(id.xy.yx + 71u, f + 13u)) - 1.0;
  // grain fades out on true black so that black stays black
  s += g * pu.bloom.z * smoothstep(0.004, 0.09, l) * (1.0 - l * 0.7);
  s += (hashf(vec3u(id.xy + 991u, f)) - 0.5) / 255.0 * step(0.0005, l);
  textureStore(outLdr, id.xy, vec4f(clamp(s, vec3f(0.0), vec3f(1.0)), 1.0));
}

// ---------------------------------------------------------------- BT.709 limited-range 4:2:0 for the encoder
@group(0) @binding(12) var tLdr: texture_2d<f32>;
@group(0) @binding(13) var<storage, read_write> yuv: array<u32>;
fn rgbAt(x: u32, y: u32) -> vec3f { return textureLoad(tLdr, vec2i(i32(x), i32(y)), 0).rgb; }
fn luma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn toByte(v: f32, x: u32, y: u32) -> u32 { return u32(clamp(floor(v + 0.5), 0.0, 255.0)); }
@compute @workgroup_size(8, 8)
fn toY(@builtin(global_invocation_id) id: vec3u) {
  let W = u32(pu.res.x); let H = u32(pu.res.y);
  let x = id.x * 4u; let y = id.y;
  if (x >= W || y >= H) { return; }
  var word = 0u;
  for (var k = 0u; k < 4u; k++) {
    let v = 16.0 + 219.0 * luma(rgbAt(x + k, y));
    word |= toByte(v, x + k, y) << (8u * k);
  }
  yuv[(y * W + x) / 4u] = word;
}
@compute @workgroup_size(8, 8)
fn toUV(@builtin(global_invocation_id) id: vec3u) {
  let W = u32(pu.res.x); let H = u32(pu.res.y);
  let cw = W / 2u; let ch = H / 2u;
  let x = id.x * 4u; let y = id.y;
  if (x >= cw || y >= ch) { return; }
  var wu = 0u; var wv = 0u;
  for (var k = 0u; k < 4u; k++) {
    let sx = (x + k) * 2u; let sy = y * 2u;
    // left-sited chroma, matching MPEG-2 style siting expected by H.264
    let l = max(sx, 1u) - 1u;
    let c = (rgbAt(l, sy) + rgbAt(l, sy + 1u) + 2.0 * (rgbAt(sx, sy) + rgbAt(sx, sy + 1u)) + rgbAt(sx + 1u, sy) + rgbAt(sx + 1u, sy + 1u)) / 8.0;
    let yy = luma(c);
    wu |= toByte(128.0 + 224.0 * (c.b - yy) / 1.8556, x, y) << (8u * k);
    wv |= toByte(128.0 + 224.0 * (c.r - yy) / 1.5748, x, y) << (8u * k);
  }
  let base = W * H / 4u;
  yuv[base + (y * cw + x) / 4u] = wu;
  yuv[base + (cw * ch) / 4u + (y * cw + x) / 4u] = wv;
}
